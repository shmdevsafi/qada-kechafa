// Génère la clé AES-256 des badges. À lancer une seule fois, sur une machine de confiance :
//   node scripts/generate-badge-keys.mjs
// La même valeur doit être définie comme BADGE_ENCRYPTION_KEY (serveur) et
// VITE_BADGE_ENCRYPTION_KEY (secret GitHub Actions pour l'APK et le web).
import { randomBytes } from "node:crypto";

console.log(`BADGE_ENCRYPTION_KEY=${randomBytes(32).toString("base64")}`);
