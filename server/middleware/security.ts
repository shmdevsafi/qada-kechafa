import type { NextFunction, Request, RequestHandler, Response } from "express";
import type { CorsOptions } from "cors";
import { consumeRateLimit, getClientIp } from "../lib/rateLimit";

// Origines autorisées à appeler l'API depuis un navigateur : l'application
// packagée (Capacitor) + les domaines déployés listés dans CORS_ORIGIN
// (séparés par des virgules). Les requêtes sans en-tête Origin (même origine,
// serveur à serveur) ne sont pas concernées par CORS.
const STATIC_ALLOWED_ORIGINS = ["capacitor://localhost", "https://localhost", "http://localhost"];

export function buildCorsOptions(): CorsOptions {
  const allowed = new Set([
    ...STATIC_ALLOWED_ORIGINS,
    ...(process.env.CORS_ORIGIN || "")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
  ]);

  return {
    origin(origin, callback) {
      // Pas d'Origin = pas une requête cross-origin de navigateur.
      if (!origin || allowed.has(origin)) return callback(null, true);
      return callback(null, false);
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-Device-Id",
      "X-Device-Token",
      "X-Field-Access",
    ],
    maxAge: 600,
  };
}

/** En-têtes de sécurité de base pour toutes les réponses de l'API. */
export const securityHeaders: RequestHandler = (_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  next();
};

/** Données privées : jamais mises en cache par un navigateur ou un proxy. */
export const noStore: RequestHandler = (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
};

interface LimiterOptions {
  /** Nom court, sert à séparer les compteurs entre limiteurs. */
  name: string;
  windowMs: number;
  max: number;
  /** Partie variable de la clé en plus de l'IP (ex. identifiant de connexion). */
  keyPart?: (req: Request) => string | undefined;
  /** `false` : compte sur la clé seule, sans l'IP (repli sur l'IP si la clé est absente). */
  perIp?: boolean;
}

export function createRateLimiter(options: LimiterOptions): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = getClientIp(req.headers as Record<string, unknown>, req.ip || "unknown");
    const extra = options.keyPart?.(req);
    const route = req.baseUrl || req.path || "";
    const subject = options.perIp === false && extra ? extra : `${ip}${extra ? `:${extra}` : ""}`;
    const key = `${options.name}:${route}:${subject}`;
    const result = consumeRateLimit(key, options.windowMs, options.max);

    res.setHeader("RateLimit-Remaining", String(result.remaining));
    if (!result.allowed) {
      res.setHeader("Retry-After", String(result.retryAfterSeconds));
      return res.status(429).json({
        error: "Trop de tentatives. Réessayez dans quelques minutes.",
        data: null,
      });
    }
    return next();
  };
}

const MINUTE = 60_000;

/** Plafond général par IP : large, pour ne gêner personne (camp = même Wi-Fi). */
export const apiLimiter = createRateLimiter({ name: "api", windowMs: MINUTE, max: 600 });

/** Anti force-brute : par IP + identifiant saisi. */
export const loginLimiter = createRateLimiter({
  name: "login",
  windowMs: 15 * MINUTE,
  max: 10,
  keyPart: (req) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const id = body.cin ?? body.generated_id ?? body.identifier ?? body.email;
    return typeof id === "string" ? id.trim().toLowerCase().slice(0, 80) : undefined;
  },
});

/** Vérification du PIN de confirmation : plafond par e-mail, quelle que soit l'IP. */
export const verifyEmailPinLimiter = createRateLimiter({
  name: "verify-email-pin",
  windowMs: 5 * MINUTE,
  max: 5,
  perIp: false,
  keyPart: (req) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const email = body.email;
    return typeof email === "string" ? email.trim().toLowerCase().slice(0, 254) : undefined;
  },
});

/** Plafond par IP sur les tentatives de connexion, tous identifiants confondus. */
export const loginIpLimiter = createRateLimiter({ name: "login-ip", windowMs: 15 * MINUTE, max: 60 });

/** Inscription, envoi de PIN / e-mail, réinitialisation de mot de passe (compteur par route). */
export const sensitiveActionLimiter = createRateLimiter({
  name: "sensitive",
  windowMs: 15 * MINUTE,
  max: 40,
});
