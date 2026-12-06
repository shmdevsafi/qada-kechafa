// Jeton de badge : "A1.<base64url(iv + ciphertext + tag)>".
// Le contenu chiffré ne contient que l'identifiant du membre.
// Web Crypto est disponible dans le navigateur, la WebView et Node.

const PREFIX = "A1";
const IV_BYTES = 12;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function base64UrlToBytes(base64url: string): Uint8Array {
  const base64 = base64url.replace(/-/g, "+").replace(/_/g, "/");
  return base64ToBytes(base64 + "===".slice((base64.length + 3) % 4));
}

function importKey(keyBase64: string): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", base64ToBytes(keyBase64) as BufferSource, { name: "AES-GCM" }, false, [
    "encrypt",
    "decrypt",
  ]);
}

export async function encryptBadgeToken(generatedId: string, keyBase64: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const plaintext = encoder.encode(JSON.stringify({ m: generatedId }));
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv, additionalData: encoder.encode(PREFIX) },
      await importKey(keyBase64),
      plaintext,
    ),
  );
  const packed = new Uint8Array(IV_BYTES + ciphertext.length);
  packed.set(iv);
  packed.set(ciphertext, IV_BYTES);
  return `${PREFIX}.${bytesToBase64Url(packed)}`;
}

export type VerifiedBadge = { valid: true; generatedId: string } | { valid: false };

export async function decryptBadgeToken(token: string, keyBase64: string): Promise<VerifiedBadge> {
  const invalid: VerifiedBadge = { valid: false };
  const parts = token.split(".");
  if (parts.length !== 2 || parts[0] !== PREFIX) return invalid;

  try {
    const packed = base64UrlToBytes(parts[1]);
    if (packed.length <= IV_BYTES) return invalid;
    const plaintext = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: packed.slice(0, IV_BYTES), additionalData: encoder.encode(PREFIX) },
      await importKey(keyBase64),
      packed.slice(IV_BYTES),
    );
    const payload = JSON.parse(decoder.decode(plaintext)) as { m?: unknown };
    if (typeof payload.m !== "string" || payload.m.length === 0) return invalid;
    return { valid: true, generatedId: payload.m };
  } catch {
    return invalid;
  }
}
