import express, { type Express } from "express";
import cors from "cors";
import { apiLimiter, buildCorsOptions, securityHeaders } from "./middleware/security";

export function createBaseApp(): Express {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", true);
  app.use(cors(buildCorsOptions()));
  app.use(securityHeaders);
  app.use("/api", apiLimiter);
  // Limite relevée pour les images de séance en base64 et les PDF de
  // documents générés (le défaut Express 100kb bloquerait ces uploads
  // avant même d'atteindre le handler de la route).
  app.use(express.json({ type: () => true, limit: "20mb" }));
  app.use(express.urlencoded({ extended: true }));
  return app;
}
