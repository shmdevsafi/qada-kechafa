import { Router } from "express";
import { z } from "zod";
import { encryptBadgeToken } from "../../shared/badgeToken";
import { getServerSupabase } from "../lib/supabase";
import { requireAuth } from "../middleware/requireAuth";

const router = Router();

const issueSchema = z.object({
  generated_id: z.string().trim().min(1).max(64),
});

/**
 * POST /api/badges/token
 *
 * Chiffre le badge d'un membre (en attente ou déjà validé) avec la clé AES serveur.
 */
router.post("/token", requireAuth, async (req, res) => {
  const parsed = issueSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Identifiant de membre invalide" });

  const key = process.env.BADGE_ENCRYPTION_KEY;
  if (!key) return res.status(500).json({ error: "Chiffrement des badges non configuré sur le serveur" });

  const generatedId = parsed.data.generated_id;
  try {
    const supabase = getServerSupabase();
    const { data: pending, error: pendingError } = await supabase
      .from("pending_registrations")
      .select("id")
      .eq("generated_id", generatedId)
      .maybeSingle();
    if (pendingError) throw pendingError;

    let known = Boolean(pending);
    if (!known) {
      const { data: member, error: memberError } = await supabase
        .from("users")
        .select("id")
        .eq("generated_id", generatedId)
        .maybeSingle();
      if (memberError) throw memberError;
      known = Boolean(member);
    }
    if (!known) return res.status(404).json({ error: "Membre introuvable" });

    return res.json({ token: await encryptBadgeToken(generatedId, key) });
  } catch (error) {
    console.error("Badge token error:", error);
    return res.status(500).json({ error: "Impossible de générer le badge" });
  }
});

export default router;
