import { decryptBadgeToken } from "../../shared/badgeToken";

export interface ParsedMemberBadge {
  valid: boolean;
  generatedId?: string;
}

export function isBadgeVerificationConfigured(): boolean {
  return Boolean(import.meta.env.VITE_BADGE_ENCRYPTION_KEY);
}

export async function parseMemberBadge(raw: string): Promise<ParsedMemberBadge> {
  const key = import.meta.env.VITE_BADGE_ENCRYPTION_KEY;
  if (!key) return { valid: false };

  const result = await decryptBadgeToken(raw, key);
  return result.valid ? { valid: true, generatedId: result.generatedId } : { valid: false };
}
