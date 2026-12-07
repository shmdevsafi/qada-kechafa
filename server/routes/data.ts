import { Router, type Response } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/requireAuth";
import { noStore } from "../middleware/security";
import { getServerSupabase } from "../lib/supabase";

/**
 * Schémas stricts pour chaque PATCH ci-dessous : seuls les champs
 * listés sont acceptés (.strict() rejette toute clé inconnue), ce qui
 * empêche un client de modifier des colonnes non prévues (id,
 * created_at, user_id, pdf_url générés côté serveur, etc.)
 * même si cette route est authentifiée.
 */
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

function fail(res: Response, label: string, error: unknown, status = 500) {
  console.error(`[data] ${label}:`, error);
  return res.status(status).json({ error: "تعذّر تحميل البيانات.", data: null });
}

// Tableau de bord : compteur + dernier rapport en un seul appel.
router.get("/dashboard", async (_req, res) => {
  try {
    const sb = getServerSupabase();
    const [reports, lastReports] = await Promise.all([
      sb.from("reports").select("*", { count: "exact", head: true }),
      sb.from("reports").select("id, title, created_at").order("created_at", { ascending: false }).limit(2),
    ]);

    const firstError = [reports, lastReports].find((r) => r.error)?.error;
    if (firstError) return fail(res, "dashboard", firstError);

    return res.json({
      data: {
        counts: {
          reports: reports.count ?? 0,
        },
        latestReports: lastReports.data ?? [],
      },
    });
  } catch (error) {
    return fail(res, "dashboard", error);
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
  if (!ID_PATTERN.test(id)) return res.status(400).json({ error: "معرّف غير صالح", data: null });
  try {
    const { data, error } = await getServerSupabase().from("reports").select("*").eq("id", id).maybeSingle();
    if (error) return fail(res, "report", error);
    if (!data) return res.status(404).json({ error: "التقرير غير موجود", data: null });
    return res.json({ data });
  } catch (error) {
    return fail(res, "report", error);
  }
});

router.patch("/reports/:id", async (req, res) => {
  const { id } = req.params;
  if (!ID_PATTERN.test(id)) return res.status(400).json({ error: "معرّف غير صالح", data: null });
  const parsed = updateReportSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "حقول غير صالحة", details: parsed.error.flatten(), data: null });
  }
  if (Object.keys(parsed.data).length === 0) {
    return res.status(400).json({ error: "لا توجد تعديلات للحفظ", data: null });
  }
  try {
    const { data, error } = await getServerSupabase()
      .from("reports")
      .update(parsed.data)
      .eq("id", id)
      .select()
      .maybeSingle();
    if (error) return fail(res, "report-update", error);
    if (!data) return res.status(404).json({ error: "التقرير غير موجود", data: null });
    return res.json({ data });
  } catch (error) {
    return fail(res, "report-update", error);
  }
});

router.delete("/reports/:id", async (req, res) => {
  const { id } = req.params;
  if (!ID_PATTERN.test(id)) return res.status(400).json({ error: "معرّف غير صالح", data: null });
  try {
    const { data, error } = await getServerSupabase().from("reports").delete().eq("id", id).select("id");
    if (error) return fail(res, "report-delete", error);
    if (!data?.length) return res.status(404).json({ error: "التقرير غير موجود", data: null });
    return res.json({ data: { success: true } });
  } catch (error) {
    return fail(res, "report-delete", error);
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
    if (!data) return res.status(404).json({ error: "الملف الشخصي غير موجود", data: null });
    return res.json({ data });
  } catch (error) {
    return fail(res, "account", error);
  }
});

const updateAccountSchema = z
  .object({
    cin: z.string().trim().min(1).optional(),
    first_name: z.string().trim().min(1).optional(),
    last_name: z.string().trim().min(1).optional(),
    date_of_birth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    phone: z.string().trim().min(1).optional(),
    email: z.string().trim().email().optional(),
  })
  .strict();

router.patch("/account", async (req, res) => {
  const parsed = updateAccountSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "حقول غير صالحة", details: parsed.error.flatten(), data: null });
  }
  if (Object.keys(parsed.data).length === 0) {
    return res.status(400).json({ error: "لا توجد تعديلات للحفظ", data: null });
  }
  try {
    const { data, error } = await getServerSupabase()
      .from("user_chefs")
      .update({ ...parsed.data, updated_at: new Date().toISOString() })
      .eq("id", req.user_id as string)
      .select("id, cin, first_name, last_name, date_of_birth, phone, role, email, created_at, updated_at, email_verified_at")
      .maybeSingle();
    if (error) return fail(res, "account-update", error);
    if (!data) return res.status(404).json({ error: "الملف الشخصي غير موجود", data: null });
    return res.json({ data });
  } catch (error) {
    return fail(res, "account-update", error);
  }
});

export default router;
