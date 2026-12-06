/**
 * Limiteur de débit en mémoire, sans dépendance externe.
 *
 * Limite connue : sur Netlify Functions chaque instance "chaude" a son propre
 * compteur (la mémoire n'est pas partagée entre instances, ni conservée après
 * un redémarrage à froid). Cela freine les attaques par force brute et le
 * spam, mais ne remplace pas une limite centrale (WAF / couche de sécurité
 * centralisée) pour une protection stricte.
 */

interface Bucket {
  count: number;
  resetAt: number;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
  remaining: number;
}

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 10_000;
let lastSweep = 0;

function sweep(now: number) {
  if (now - lastSweep < 60_000 && buckets.size < MAX_BUCKETS) return;
  lastSweep = now;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
  // Garde-fou mémoire : si l'attaquant varie les clés, on repart de zéro.
  if (buckets.size >= MAX_BUCKETS) buckets.clear();
}

/** Compte une tentative pour `key` et dit si elle est autorisée. */
export function consumeRateLimit(key: string, windowMs: number, max: number, now = Date.now()): RateLimitResult {
  sweep(now);

  let bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + windowMs };
    buckets.set(key, bucket);
  }

  bucket.count += 1;
  const allowed = bucket.count <= max;
  return {
    allowed,
    retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    remaining: Math.max(0, max - bucket.count),
  };
}

/** Adresse IP du client derrière Netlify / un proxy. */
export function getClientIp(
  headers: { get(name: string): string | null | undefined } | Record<string, unknown>,
  fallback = "unknown",
): string {
  const read = (name: string): string => {
    if (typeof (headers as { get?: unknown }).get === "function") {
      return String((headers as { get(name: string): string | null | undefined }).get(name) ?? "");
    }
    const value = (headers as Record<string, unknown>)[name];
    return Array.isArray(value) ? String(value[0] ?? "") : String(value ?? "");
  };

  const netlify = read("x-nf-client-connection-ip").trim();
  if (netlify) return netlify;

  const forwarded = read("x-forwarded-for").split(",")[0]?.trim();
  if (forwarded) return forwarded;

  return fallback;
}

/** Réservé aux tests. */
export function __resetRateLimitsForTests() {
  buckets.clear();
  lastSweep = 0;
}
