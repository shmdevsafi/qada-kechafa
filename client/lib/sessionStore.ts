import { Capacitor } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";

const SESSION_KEY = "shm_chef_session_v1";
const TOKEN_KEY = "chef_token";

export interface ChefSessionData {
  id: string;
  cin: string;
  firstName: string;
  lastName: string;
  role?: string;
}

export interface StoredChefSession {
  session: ChefSessionData;
  loginAt: string;
}

const isNative = Capacitor.isNativePlatform();

async function storageGet(key: string): Promise<string | null> {
  if (isNative) {
    const { value } = await Preferences.get({ key });
    return value ?? null;
  }
  return localStorage.getItem(key);
}

async function storageSet(key: string, value: string): Promise<void> {
  if (isNative) {
    await Preferences.set({ key, value });
    return;
  }
  localStorage.setItem(key, value);
}

async function storageRemove(key: string): Promise<void> {
  if (isNative) {
    await Preferences.remove({ key });
    return;
  }
  localStorage.removeItem(key);
}

export async function saveChefSession(session: ChefSessionData, token: string | null): Promise<void> {
  const stored: StoredChefSession = { session, loginAt: new Date().toISOString() };
  await storageSet(SESSION_KEY, JSON.stringify(stored));
  if (token) await storageSet(TOKEN_KEY, token);
}

export async function loadChefSession(): Promise<StoredChefSession | null> {
  try {
    const raw = await storageGet(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredChefSession;
    if (!parsed?.session) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function getStoredChefToken(): Promise<string | null> {
  return storageGet(TOKEN_KEY);
}

export async function clearChefSession(): Promise<void> {
  await storageRemove(SESSION_KEY);
  await storageRemove(TOKEN_KEY);
}

export function isJwtStillValid(token: string): boolean {
  try {
    const payloadB64 = token.split(".")[1];
    if (!payloadB64) return false;
    const normalized = payloadB64.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized + "===".slice((normalized.length + 3) % 4);
    const payload = JSON.parse(atob(padded)) as { exp?: number };
    if (!payload.exp) return false;
    return payload.exp * 1000 > Date.now();
  } catch {
    return false;
  }
}

export async function restoreChefSession(): Promise<ChefSessionData | null> {
  const stored = await loadChefSession();
  if (!stored) return null;

  const token = await getStoredChefToken();
  if (!token || !isJwtStillValid(token)) {
    await clearChefSession();
    return null;
  }

  return stored.session;
}

const FIELD_ACCESS_TOKEN_STORAGE = "shm_field_access_token_v2";

export async function setFieldAccessToken(token: string): Promise<void> {
  await storageSet(FIELD_ACCESS_TOKEN_STORAGE, token);
}

export async function getFieldAccessToken(): Promise<string | null> {
  return storageGet(FIELD_ACCESS_TOKEN_STORAGE);
}

export async function clearFieldAccessToken(): Promise<void> {
  await storageRemove(FIELD_ACCESS_TOKEN_STORAGE);
}
