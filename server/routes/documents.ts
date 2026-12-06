import { Router } from "express";
import { randomUUID } from "node:crypto";
import { requireAuth } from "../middleware/requireAuth";
import { noStore } from "../middleware/security";
import { getServerSupabase } from "../lib/supabase";

/**
 * Documents générés (carte "Nouveau document", repris de SHM Rapport).
 *
 * Sécurité : même logique que le reste de l'app — requireAuth sur
 * toute la route, et chaque lecture/écriture/suppression est filtrée
 * par user_id = req.user_id (le chef connecté), pour qu'un chef ne
 * puisse jamais voir ou toucher les documents générés par un autre.
 * Mêmes validations strictes que la version SHM Rapport d'origine :
 * template whitelisté, en-tête PDF vérifié (%PDF-), taille de nom
 * bornée, code de catégorie restreint à un format précis.
 */
const router = Router();
router.use(requireAuth, noStore);

const TEMPLATE_IDS = ["hierarchy", "technical", "proposals", "custom"];
const MAX_NAME_LENGTH = 200;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DOCUMENT_COLUMNS = "id, template_type, name, content, category_code, url, created_at";
const CATEGORY_CODE_PATTERN = /^[a-z-]{1,40}$/;
const STORAGE_BUCKET = "generated-documents";
const MAX_PDF_BYTES = 15 * 1024 * 1024;
const SIGNED_URL_TTL = 3600; // 1h — le bucket est privé, jamais d'URL publique permanente.

const storagePath = (userId: string, id: string) => `${userId}/${id}.pdf`;

/** Génère une URL signée à la demande ; ne stocke jamais d'URL publique en base. */
async function signedUrlFor(userId: string, id: string): Promise<string | null> {
  const { data, error } = await getServerSupabase()
    .storage.from(STORAGE_BUCKET)
    .createSignedUrl(storagePath(userId, id), SIGNED_URL_TTL);
  if (error) {
    console.error("Document signed URL error:", error);
    return null;
  }
  return data.signedUrl;
}

async function withSignedUrls<T extends { id: string }>(userId: string, rows: T[]): Promise<(T & { url: string | null })[]> {
  return Promise.all(
    rows.map(async (row) => ({ ...row, url: await signedUrlFor(userId, row.id) })),
  );
}

const isStringRecord = (value: unknown): value is Record<string, string> =>
  typeof value === "object" &&
  value !== null &&
  !Array.isArray(value) &&
  Object.values(value).every((item) => typeof item === "string");

const isStringGrid = (value: unknown): value is string[][] =>
  Array.isArray(value) &&
  value.every((row) => Array.isArray(row) && row.every((cell) => typeof cell === "string"));

router.get("/", async (req, res) => {
  const userId = req.user_id as string;
  const { data, error } = await getServerSupabase()
    .from("generated_documents")
    .select(DOCUMENT_COLUMNS)
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Documents list error:", error);
    return res.status(500).json({ error: "Impossible de charger les documents." });
  }

  return res.json({ documents: await withSignedUrls(userId, data ?? []) });
});

router.post("/", async (req, res) => {
  const body = (req.body ?? {}) as {
    template_type?: unknown;
    name?: unknown;
    content?: unknown;
    category_code?: unknown;
    pdf?: unknown;
  };
  const templateType = body.template_type;
  const categoryCode = body.category_code ?? null;
  const name = typeof body.name === "string" ? body.name.trim().slice(0, MAX_NAME_LENGTH) : "";
  const content = body.content as { values?: unknown; rows?: unknown } | undefined;
  const pdf = typeof body.pdf === "string" ? Buffer.from(body.pdf, "base64") : null;

  if (
    typeof templateType !== "string" ||
    !TEMPLATE_IDS.includes(templateType) ||
    !name ||
    !isStringRecord(content?.values) ||
    !isStringGrid(content?.rows) ||
    (categoryCode !== null && (typeof categoryCode !== "string" || !CATEGORY_CODE_PATTERN.test(categoryCode))) ||
    !pdf ||
    pdf.length === 0 ||
    pdf.length > MAX_PDF_BYTES ||
    pdf.subarray(0, 5).toString("latin1") !== "%PDF-"
  ) {
    return res.status(400).json({ error: "Données du document invalides." });
  }

  const userId = req.user_id as string;
  const id = randomUUID();
  const bucket = getServerSupabase().storage.from(STORAGE_BUCKET);

  const { error: uploadError } = await bucket.upload(storagePath(userId, id), pdf, {
    contentType: "application/pdf",
    upsert: false,
  });
  if (uploadError) {
    console.error("Document upload error:", uploadError);
    return res.status(500).json({ error: "Impossible d'enregistrer le fichier PDF." });
  }

  const { data, error } = await getServerSupabase()
    .from("generated_documents")
    .insert({
      id,
      user_id: userId,
      template_type: templateType,
      name,
      category_code: categoryCode,
      url: null,
      content: { values: content!.values, rows: content!.rows },
    })
    .select(DOCUMENT_COLUMNS)
    .single();

  if (error) {
    console.error("Document insert error:", error);
    await bucket.remove([storagePath(userId, id)]);
    return res.status(500).json({ error: "Impossible d'enregistrer le document." });
  }

  return res.status(201).json({ document: { ...data, url: await signedUrlFor(userId, id) } });
});

router.patch("/:id", async (req, res) => {
  const id = req.params.id;
  const categoryCode = (req.body as { category_code?: unknown } | undefined)?.category_code;
  if (!UUID_PATTERN.test(id) || typeof categoryCode !== "string" || !CATEGORY_CODE_PATTERN.test(categoryCode)) {
    return res.status(400).json({ error: "Données de catégorie invalides." });
  }

  const { data, error } = await getServerSupabase()
    .from("generated_documents")
    .update({ category_code: categoryCode })
    .eq("id", id)
    .eq("user_id", req.user_id as string)
    .select(DOCUMENT_COLUMNS);

  if (error) {
    console.error("Document category update error:", error);
    return res.status(500).json({ error: "Impossible de mettre à jour la catégorie." });
  }
  if (!data?.length) {
    return res.status(404).json({ error: "Document introuvable." });
  }

  return res.json({ document: { ...data[0], url: await signedUrlFor(req.user_id as string, id) } });
});

router.delete("/:id", async (req, res) => {
  const id = req.params.id;
  if (!UUID_PATTERN.test(id)) {
    return res.status(400).json({ error: "Identifiant de document invalide." });
  }

  const userId = req.user_id as string;
  const { data, error } = await getServerSupabase()
    .from("generated_documents")
    .delete()
    .eq("id", id)
    .eq("user_id", userId)
    .select("id");

  if (error) {
    console.error("Document delete error:", error);
    return res.status(500).json({ error: "Impossible de supprimer le document." });
  }
  if (!data?.length) {
    return res.status(404).json({ error: "Document introuvable." });
  }

  const { error: removeError } = await getServerSupabase().storage.from(STORAGE_BUCKET).remove([storagePath(userId, id)]);
  if (removeError) console.error("Document file delete error:", removeError);

  return res.status(204).end();
});

export default router;
