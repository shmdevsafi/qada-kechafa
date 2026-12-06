// Netlify's Lambda-compatible runtime, combined with Express 5 +
// serverless-http, has been observed to leave req.body empty even
// when the client sends a well-formed JSON body (symptom: "All
// login fields are required" despite filled fields — see
// server/routes/auth.ts). Rather than rely on express.json() to
// parse the body correctly inside that stack, we parse the raw
// Lambda event body ourselves — decoding base64 if present — and
// hand the already-parsed object to Express via serverless-http's
// `request` hook, which runs before routing.
export function parseEventBody(event: any): any {
  if (!event || typeof event.body !== "string" || event.body.length === 0) {
    return undefined;
  }
  const raw = event.isBase64Encoded
    ? Buffer.from(event.body, "base64").toString("utf8")
    : event.body;
  try {
    return JSON.parse(raw);
  } catch {
    // Not JSON (e.g. form-encoded) — let Express's own parsers handle it.
    return undefined;
  }
}
