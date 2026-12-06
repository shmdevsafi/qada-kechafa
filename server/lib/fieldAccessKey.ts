import { timingSafeEqual } from "node:crypto";

export function matchesFieldAccessKey(submitted: string): boolean {
  const key = process.env.FIELD_ACCESS_KEY ?? "";
  if (!key) return false;

  const expectedBytes = Buffer.from(key, "utf8");
  const submittedBytes = Buffer.from(submitted, "utf8");
  return expectedBytes.length === submittedBytes.length && timingSafeEqual(expectedBytes, submittedBytes);
}
