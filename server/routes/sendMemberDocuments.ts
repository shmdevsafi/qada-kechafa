import { Router } from "express";
import nodemailer from "nodemailer";
import { requireAuth } from "../middleware/requireAuth";
import { isSupabaseHttpsUrl } from "../lib/supabaseUrls";

const router = Router();

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 587),
  secure: process.env.SMTP_SECURE === "true",
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
});

function escapeHtml(value: unknown) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

router.post("/send-documents", requireAuth, async (req, res) => {
  const { to, firstName, lastName, birthDate, generatedId, qrDataUrl, cardUrl, sheetUrl } = req.body ?? {};

  if (typeof to !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    return res.status(400).json({ error: "Adresse e-mail destinataire invalide" });
  }
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    return res.status(500).json({ error: "Envoi d'e-mail non configure cote serveur" });
  }

  const safeFirst = escapeHtml(firstName);
  const safeLast  = escapeHtml(lastName);
  const safeId    = escapeHtml(generatedId);
  const safeBirth = escapeHtml(birthDate);

  if ((cardUrl && !isSupabaseHttpsUrl(cardUrl)) || (sheetUrl && !isSupabaseHttpsUrl(sheetUrl))) {
    return res.status(400).json({ error: "Lien de document invalide" });
  }

  const qrSection = qrDataUrl
    ? "<div style='text-align:center;margin:16px 0'>"
      + "<img src='" + escapeHtml(qrDataUrl) + "' alt='QR' width='180' height='180' style='border:4px solid #14143f;border-radius:8px;padding:6px;background:#fff'/>"
      + "<p style='font-size:11px;color:#888;margin-top:4px'>Presentez ce QR code lors des seances</p>"
      + "</div>"
    : "";

  const cardLink  = cardUrl  ? "<p style='margin:8px 0'><a href='" + escapeHtml(cardUrl)  + "' style='color:#8b1a1a;font-weight:bold'>Telecharger ma carte d adhesion (PDF)</a></p>" : "";
  const sheetLink = sheetUrl ? "<p style='margin:8px 0'><a href='" + escapeHtml(sheetUrl) + "' style='color:#8b1a1a;font-weight:bold'>Telecharger ma fiche d adhesion (PDF)</a></p>" : "";

  const html = [
    "<!DOCTYPE html>",
    "<html lang='fr'><head><meta charset='UTF-8'><style>",
    "body{font-family:Arial,sans-serif;background:#f4f4f7;padding:20px}",
    ".card{max-width:600px;margin:auto;background:#fff;border-radius:8px;padding:28px;box-shadow:0 2px 8px rgba(0,0,0,.08)}",
    "h1{color:#14143f;font-size:20px;border-bottom:2px solid #0e6b3a;padding-bottom:8px}",
    "p{color:#444;line-height:1.6}",
    ".id{display:inline-block;margin:4px 0;padding:6px 16px;font-weight:bold;color:#fff;background:#14143f;border-radius:4px;letter-spacing:1px}",
    ".section{background:#f9f9f9;border-left:4px solid #0e6b3a;padding:12px 16px;border-radius:4px;margin:16px 0}",
    ".links{background:#fff8f0;border:1px solid #f0d9c0;border-radius:8px;padding:14px 18px;margin:16px 0}",
    "</style></head><body><div class='card'>",
    "<h1>Votre compte a ete authentifie</h1>",
    "<p>Bonjour <strong>" + safeFirst + " " + safeLast + "</strong>,</p>",
    "<p>Votre inscription au <strong>SHM Al Amal</strong> a ete validee par un chef. Vous pouvez maintenant vous connecter normalement.</p>",
    "<div class='section'>",
    "<p style='margin:0'><strong>Votre identifiant :</strong></p>",
    "<span class='id'>" + safeId + "</span>",
    "<p style='margin:6px 0 0'><strong>Date de naissance :</strong> " + safeBirth + "</p>",
    "</div>",
    qrSection,
    "<p>Vos documents sont disponibles ci-dessous (liens valables 7 jours) :</p>",
    "<div class='links'>",
    cardLink,
    sheetLink,
    "</div>",
    "<p>Si cet e-mail n'apparaît pas dans votre boîte de réception, vérifiez votre dossier spam ou courrier indésirable.</p>",
    "<p style='font-size:12px;color:#888;margin-top:24px;border-top:1px solid #eee;padding-top:12px'>",
    "Ce message a ete envoye automatiquement par le portail SHM Al Amal.",
    "</p>",
    "</div></body></html>",
  ].join("\n");

  try {
    await transporter.sendMail({
      from: "\"SHM Portail Membres\" <" + process.env.SMTP_USER + ">",
      to,
      subject: "Bienvenue " + String(firstName ?? "") + " - Votre compte SHM Al Amal est active",
      html,
    });
    res.json({ success: true });
  } catch (error) {
    console.error("send-documents error:", error);
    res.status(500).json({ error: "Impossible d envoyer les documents" });
  }
});

export default router;
