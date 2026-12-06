import {
  clearFieldAccessToken,
  getFieldAccessToken,
  setFieldAccessToken,
  isJwtStillValid,
} from "../sessionStore";
import { API_BASE_URL } from "../apiConfig";
import { getAuthHeaders } from "../api";
import { getOrCreateDeviceId } from "./deviceTrust";

interface FieldAccessResponse {
  ok: boolean;
  token?: string;
}

export async function unlockFieldAccess(enteredKey: string): Promise<boolean> {
  try {
    const deviceId = await getOrCreateDeviceId();
    const headers = await getAuthHeaders() as Record<string, string>;
    headers["Content-Type"] = "application/json";
    const res = await fetch(`${API_BASE_URL}/api/offline/verify-field-key`, {
      method: "POST",
      headers,
      body: JSON.stringify({ key: enteredKey.trim(), device_id: deviceId }),
    });
    if (!res.ok) return false;
    const data = await res.json() as FieldAccessResponse;
    if (!data.ok || typeof data.token !== "string" || !data.token) return false;
    await setFieldAccessToken(data.token);
    return true;
  } catch {
    return false;
  }
}

export async function hasFieldAccess(): Promise<boolean> {
  const token = await getFieldAccessToken();
  if (!token) return false;
  if (!isJwtStillValid(token)) {
    await clearFieldAccessToken();
    return false;
  }
  return true;
}

export async function clearFieldAccess(): Promise<void> {
  await clearFieldAccessToken();
}

export async function getFieldAccessHeaders(): Promise<Record<string, string>> {
  if (!(await hasFieldAccess())) return {};
  const token = await getFieldAccessToken();
  return token ? { "X-Field-Access": token } : {};
}
