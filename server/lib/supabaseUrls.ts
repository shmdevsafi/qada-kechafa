export function isSupabaseHttpsUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.origin === new URL(process.env.SUPABASE_URL ?? "").origin;
  } catch {
    return false;
  }
}
