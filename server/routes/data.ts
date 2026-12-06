import { Router, type Response } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/requireAuth";
import { noStore } from "../middleware/security";
import { getServerSupabase } from "../lib/supabase";

/**
 * Schémas stricts pour chaque PATCH ci-dessous : seuls les champs
 * listés sont acceptés (.strict() rejette toute clé inconnue), ce qui
 * empêche un client de modifier des colonnes non prévues (id,
 * created_at, user_id, pdf_url générés côté serveur/agent IA, etc.)
 * même si cette route est authentifiée. Même logique que
 * routes/members.ts pour la fiche membre.
 */
const updateSessionSchema = z
  .object({
    title: z.string().trim().min(1).optional(),
    date_time: z.string().trim().min(1).optional(),
    location: z.string().trim().min(1).optional(),
    target_audience: z.string().trim().nullable().optional(),
    objective: z.string().trim().nullable().optional(),
    methodology: z.string().trim().nullable().optional(),
  })
  .strict();

const updateReportSchema = z
  .object({
    title: z.string().trim().min(1).optional(),
    location: z.string().trim().nullable().optional(),
    time: z.string().trim().nullable().optional(),
    objective: z.string().trim().nullable().optional(),
    responsible: z.string().trim().nullable().optional(),
    category: z.string().trim().nullable().optional(),
    beneficiary: z.string().trim().nullable().optional(),
    description_original: z.string().trim().nullable().optional(),
    description_reformulated: z.string().trim().nullable().optional(),
  })
  .strict();

const updateIdeaSchema = z
  .object({
    title: z.string().trim().min(1).optional(),
    description: z.string().trim().nullable().optional(),
    status: z.enum(["new", "in_review", "approved", "rejected"]).optional(),
  })
  .strict();

/**
 * Lectures de données pour le portail des chefs.
 *
 * Le navigateur ne parle plus directement à la base : toutes les lectures
 * passent ici, derrière requireAuth, avec la clé service côté serveur
 * uniquement. Les colonnes sensibles (mots de passe, etc.) ne sortent jamais.
 */
const router = Router();
router.use(requireAuth, noStore);

const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

function ageFromBirthDate(birthDate: string | null): number | null {
  if (!birthDate) return null;
  const birth = new Date(birthDate);
  if (Number.isNaN(birth.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const beforeBirthday =
    now.getMonth() < birth.getMonth() ||
    (now.getMonth() === birth.getMonth() && now.getDate() < birth.getDate());
  if (beforeBirthday) age--;
  return age;
}

async function withMemberLabels<T extends { patrol_id: number | null; role_id: number | null; birth_date: string | null }>(
  members: T[],
) {
  const sb = getServerSupabase();
  const [patrols, roles] = await Promise.all([
    sb.from("patrols").select("id, name"),
    sb.from("roles").select("id, name"),
  ]);
  if (patrols.error) console.error("Patrols lookup error:", patrols.error);
  if (roles.error) console.error("Roles lookup error:", roles.error);

  const patrolNames = new Map((patrols.data ?? []).map((p) => [p.id, p.name]));
  const roleNames = new Map((roles.data ?? []).map((r) => [r.id, r.name]));

  return members.map((member) => ({
    ...member,
    patrol_name: member.patrol_id == null ? null : patrolNames.get(member.patrol_id) ?? null,
    role_name: member.role_id == null ? null : roleNames.get(member.role_id) ?? null,
    age: ageFromBirthDate(member.birth_date),
  }));
}

function fail(res: Response, label: string, error: unknown, status = 500) {
  console.error(`[data] ${label}:`, error);
  return res.status(status).json({ error: "Impossible de charger les données.", data: null });
}

// Tableau de bord : compteurs + activité récente en un seul appel.
router.get("/dashboard", async (_req, res) => {
  try {
    const sb = getServerSupabase();
    const count = (table: string) => sb.from(table).select("*", { count: "exact", head: true });

    const [members, reports, sessions, ideas, lastReports, lastSessions, lastIdeas, lastMembers] =
      await Promise.all([
        count("users"),
        count("reports"),
        count("sessions"),
        count("ideas"),
        sb.from("reports").select("id, title, created_at").order("created_at", { ascending: false }).limit(2),
        sb.from("sessions").select("id, title, created_at").order("created_at", { ascending: false }).limit(1),
        sb.from("ideas").select("id, title, submitted_at").order("submitted_at", { ascending: false }).limit(1),
        sb
          .from("users")
          .select("id, first_name, last_name, created_at")
          .order("created_at", { ascending: false })
          .limit(1),
      ]);

    const firstError = [members, reports, sessions, ideas, lastReports, lastSessions, lastIdeas, lastMembers].find(
      (r) => r.error,
    )?.error;
    if (firstError) return fail(res, "dashboard", firstError);

    return res.json({
      data: {
        counts: {
          members: members.count ?? 0,
          reports: reports.count ?? 0,
          sessions: sessions.count ?? 0,
          ideas: ideas.count ?? 0,
        },
        latestReports: lastReports.data ?? [],
        latestSessions: lastSessions.data ?? [],
        latestIdeas: lastIdeas.data ?? [],
        latestMembers: lastMembers.data ?? [],
      },
    });
  } catch (error) {
    return fail(res, "dashboard", error);
  }
});

// Liste des membres (vue users : sans mot de passe).
router.get("/members", async (_req, res) => {
  try {
    const { data, error } = await getServerSupabase()
      .from("users")
      .select(
        "id, generated_id, first_name, last_name, birth_date, gender, patrol_id, role_id, is_high_patrol, user_phone, guardian_first_name, guardian_last_name, guardian_relationship, guardian_relationship_other, guardian_cin, father_phone, mother_phone, home_phone, additional_info, pdf_url, qr_code_url, documents_generated_at, created_at, updated_at, payment_completed, documents_completed, email",
      )
      .order("first_name", { ascending: true })
      .order("last_name", { ascending: true });
    if (error) return fail(res, "members", error);
    return res.json({ data: await withMemberLabels(data ?? []) });
  } catch (error) {
    return fail(res, "members", error);
  }
});

// Statuts de cotisation / documents (cache hors-ligne).
router.get("/members-status", async (_req, res) => {
  try {
    const { data, error } = await getServerSupabase()
      .from("users")
      .select("id, payment_completed, documents_completed");
    if (error) return fail(res, "members-status", error);
    return res.json({ data: data ?? [] });
  } catch (error) {
    return fail(res, "members-status", error);
  }
});

router.get("/members/:id", async (req, res) => {
  const { id } = req.params;
  if (!ID_PATTERN.test(id)) return res.status(400).json({ error: "Identifiant invalide", data: null });
  try {
    const { data, error } = await getServerSupabase()
      .from("users")
      .select(
        "id, generated_id, first_name, last_name, birth_date, gender, patrol_id, role_id, is_high_patrol, user_phone, guardian_first_name, guardian_last_name, guardian_relationship, guardian_relationship_other, guardian_cin, father_phone, mother_phone, home_phone, additional_info, pdf_url, qr_code_url, documents_generated_at, created_at, updated_at, payment_completed, documents_completed, email",
      )
      .eq("id", id)
      .maybeSingle();
    if (error) return fail(res, "member", error);
    if (!data) return res.status(404).json({ error: "Membre introuvable", data: null });
    const [member] = await withMemberLabels([data]);
    return res.json({ data: member });
  } catch (error) {
    return fail(res, "member", error);
  }
});

router.get("/reports", async (_req, res) => {
  try {
    const { data, error } = await getServerSupabase()
      .from("reports")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) return fail(res, "reports", error);
    return res.json({ data: data ?? [] });
  } catch (error) {
    return fail(res, "reports", error);
  }
});

router.get("/reports/:id", async (req, res) => {
  const { id } = req.params;
  if (!ID_PATTERN.test(id)) return res.status(400).json({ error: "Identifiant invalide", data: null });
  try {
    const { data, error } = await getServerSupabase().from("reports").select("*").eq("id", id).maybeSingle();
    if (error) return fail(res, "report", error);
    if (!data) return res.status(404).json({ error: "Rapport introuvable", data: null });
    return res.json({ data });
  } catch (error) {
    return fail(res, "report", error);
  }
});

router.patch("/reports/:id", async (req, res) => {
  const { id } = req.params;
  if (!ID_PATTERN.test(id)) return res.status(400).json({ error: "Identifiant invalide", data: null });
  const parsed = updateReportSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Champs invalides", details: parsed.error.flatten(), data: null });
  }
  if (Object.keys(parsed.data).length === 0) {
    return res.status(400).json({ error: "Aucune modification à enregistrer", data: null });
  }
  try {
    const { data, error } = await getServerSupabase()
      .from("reports")
      .update(parsed.data)
      .eq("id", id)
      .select()
      .maybeSingle();
    if (error) return fail(res, "report-update", error);
    if (!data) return res.status(404).json({ error: "Rapport introuvable", data: null });
    return res.json({ data });
  } catch (error) {
    return fail(res, "report-update", error);
  }
});

router.delete("/reports/:id", async (req, res) => {
  const { id } = req.params;
  if (!ID_PATTERN.test(id)) return res.status(400).json({ error: "Identifiant invalide", data: null });
  try {
    const { data, error } = await getServerSupabase().from("reports").delete().eq("id", id).select("id");
    if (error) return fail(res, "report-delete", error);
    if (!data?.length) return res.status(404).json({ error: "Rapport introuvable", data: null });
    return res.json({ data: { success: true } });
  } catch (error) {
    return fail(res, "report-delete", error);
  }
});

router.patch("/ideas/:id", async (req, res) => {
  const { id } = req.params;
  if (!ID_PATTERN.test(id)) return res.status(400).json({ error: "Identifiant invalide", data: null });
  const parsed = updateIdeaSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Champs invalides", details: parsed.error.flatten(), data: null });
  }
  if (Object.keys(parsed.data).length === 0) {
    return res.status(400).json({ error: "Aucune modification à enregistrer", data: null });
  }
  try {
    const { data, error } = await getServerSupabase()
      .from("ideas")
      .update(parsed.data)
      .eq("id", id)
      .select()
      .maybeSingle();
    if (error) return fail(res, "idea-update", error);
    if (!data) return res.status(404).json({ error: "Idée introuvable", data: null });
    return res.json({ data });
  } catch (error) {
    return fail(res, "idea-update", error);
  }
});

router.delete("/ideas/:id", async (req, res) => {
  const { id } = req.params;
  if (!ID_PATTERN.test(id)) return res.status(400).json({ error: "Identifiant invalide", data: null });
  try {
    const { data, error } = await getServerSupabase().from("ideas").delete().eq("id", id).select("id");
    if (error) return fail(res, "idea-delete", error);
    if (!data?.length) return res.status(404).json({ error: "Idée introuvable", data: null });
    return res.json({ data: { success: true } });
  } catch (error) {
    return fail(res, "idea-delete", error);
  }
});

router.get("/sessions", async (_req, res) => {
  try {
    const { data, error } = await getServerSupabase()
      .from("sessions")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) return fail(res, "sessions", error);
    return res.json({ data: data ?? [] });
  } catch (error) {
    return fail(res, "sessions", error);
  }
});

router.patch("/sessions/:id", async (req, res) => {
  const { id } = req.params;
  if (!ID_PATTERN.test(id)) return res.status(400).json({ error: "Identifiant invalide", data: null });
  const parsed = updateSessionSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Champs invalides", details: parsed.error.flatten(), data: null });
  }
  if (Object.keys(parsed.data).length === 0) {
    return res.status(400).json({ error: "Aucune modification à enregistrer", data: null });
  }
  try {
    const { data, error } = await getServerSupabase()
      .from("sessions")
      .update(parsed.data)
      .eq("id", id)
      .select()
      .maybeSingle();
    if (error) return fail(res, "session-update", error);
    if (!data) return res.status(404).json({ error: "Séance introuvable", data: null });
    return res.json({ data });
  } catch (error) {
    return fail(res, "session-update", error);
  }
});

router.delete("/sessions/:id", async (req, res) => {
  const { id } = req.params;
  if (!ID_PATTERN.test(id)) return res.status(400).json({ error: "Identifiant invalide", data: null });
  try {
    const { data, error } = await getServerSupabase().from("sessions").delete().eq("id", id).select("id");
    if (error) return fail(res, "session-delete", error);
    if (!data?.length) return res.status(404).json({ error: "Séance introuvable", data: null });
    return res.json({ data: { success: true } });
  } catch (error) {
    return fail(res, "session-delete", error);
  }
});

router.get("/ideas", async (_req, res) => {
  try {
    const { data, error } = await getServerSupabase()
      .from("ideas")
      .select("*")
      .order("submitted_at", { ascending: false });
    if (error) return fail(res, "ideas", error);
    return res.json({ data: data ?? [] });
  } catch (error) {
    return fail(res, "ideas", error);
  }
});

// Profil du chef connecté (jamais le hash du mot de passe).
router.get("/account", async (req, res) => {
  try {
    const { data, error } = await getServerSupabase()
      .from("user_chefs")
      .select("id, cin, first_name, last_name, date_of_birth, phone, role, email, created_at, updated_at, email_verified_at")
      .eq("id", req.user_id as string)
      .maybeSingle();
    if (error) return fail(res, "account", error);
    if (!data) return res.status(404).json({ error: "Profil introuvable", data: null });
    return res.json({ data });
  } catch (error) {
    return fail(res, "account", error);
  }
});

const updateAccountSchema = z
  .object({
    phone: z.string().trim().min(1).optional(),
    email: z.string().trim().email().optional(),
  })
  .strict();

router.patch("/account", async (req, res) => {
  const parsed = updateAccountSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Champs invalides", details: parsed.error.flatten(), data: null });
  }
  if (Object.keys(parsed.data).length === 0) {
    return res.status(400).json({ error: "Aucune modification à enregistrer", data: null });
  }
  try {
    const { data, error } = await getServerSupabase()
      .from("user_chefs")
      .update({ ...parsed.data, updated_at: new Date().toISOString() })
      .eq("id", req.user_id as string)
      .select("id, cin, first_name, last_name, date_of_birth, phone, role, email, created_at, updated_at, email_verified_at")
      .maybeSingle();
    if (error) return fail(res, "account-update", error);
    if (!data) return res.status(404).json({ error: "Profil introuvable", data: null });
    return res.json({ data });
  } catch (error) {
    return fail(res, "account-update", error);
  }
});

const SESSION_IMAGE_BUCKET = "session-images";
const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

// Image d'une séance (envoyée en base64 ; le navigateur n'écrit plus dans le stockage).
router.post("/session-image", async (req, res) => {
  const contentType = typeof req.body?.contentType === "string" ? req.body.contentType : "";
  const dataBase64 = typeof req.body?.dataBase64 === "string" ? req.body.dataBase64 : "";
  const extension = IMAGE_TYPES[contentType];

  if (!extension || !dataBase64) {
    return res.status(400).json({ error: "Image invalide (JPEG, PNG, WebP ou GIF).", data: null });
  }

  const buffer = Buffer.from(dataBase64, "base64");
  if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) {
    return res.status(413).json({ error: "Image trop volumineuse (8 Mo maximum).", data: null });
  }

  try {
    const sb = getServerSupabase();
    const path = `sessions/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${extension}`;
    const { error: uploadError } = await sb.storage
      .from(SESSION_IMAGE_BUCKET)
      .upload(path, buffer, { contentType, upsert: false });
    if (uploadError) return fail(res, "session-image", uploadError);

    const { data } = sb.storage.from(SESSION_IMAGE_BUCKET).getPublicUrl(path);
    return res.json({ data: { url: data.publicUrl } });
  } catch (error) {
    return fail(res, "session-image", error);
  }
});

export default router;
