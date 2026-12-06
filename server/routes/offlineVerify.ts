import jwt from "jsonwebtoken";
import { Router } from "express";
import { sensitiveActionLimiter } from "../middleware/security";
import { matchesFieldAccessKey } from "../lib/fieldAccessKey";

const router = Router();

router.post("/verify-field-key", sensitiveActionLimiter, (req, res) => {
  const key = process.env.FIELD_ACCESS_KEY ?? "";
  if (!key) {
    return res.status(503).json({ ok: false, error: "Accès terrain non configuré." });
  }

  const submitted = typeof req.body?.key === "string" ? req.body.key.trim() : "";
  const deviceId = typeof req.body?.device_id === "string" ? req.body.device_id.trim() : "";
  if (!submitted || !deviceId || deviceId.length > 200) {
    return res.status(400).json({ ok: false, error: "Requête invalide." });
  }

  if (!matchesFieldAccessKey(submitted)) {
    return res.status(403).json({ ok: false, error: "Clé incorrecte." });
  }

  const token = jwt.sign(
    { auth_mode: "team_token", device_id: deviceId },
    key,
    { algorithm: "HS256", audience: "qada-field-access", issuer: "qada-api", expiresIn: "30d" },
  );
  return res.json({ ok: true, token });
});

export default router;
