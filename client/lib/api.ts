import { getStoredChefToken } from './sessionStore';
import { API_BASE_URL } from './apiConfig';

export async function getAuthHeaders(): Promise<HeadersInit> {
  const token = await getStoredChefToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function apiRequest<T>(input: RequestInfo | URL, init: RequestInit = {}): Promise<T> {
  const response = await fetch(input, {
    ...init,
    headers: {
      ...(await getAuthHeaders()),
      ...init.headers,
    },
  });

  const body = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(body?.error || 'Une erreur est survenue');
  }

  return body as T;
}

/** Lecture de données via le serveur (le navigateur n'accède plus directement à la base). */
export async function fetchData<T>(path: string): Promise<T> {
  const body = await apiRequest<{ data: T }>(`${API_BASE_URL}/api/data${path}`);
  return body.data;
}

/**
 * Modification/suppression via le serveur (requireAuth + noStore côté
 * /api/data — voir server/routes/data.ts). Le token du chef est ajouté
 * automatiquement par apiRequest ; jamais d'accès direct à Supabase
 * depuis le navigateur.
 */
export async function mutateData<T>(
  path: string,
  method: 'PATCH' | 'DELETE',
  body?: unknown,
): Promise<T> {
  const result = await apiRequest<{ data: T }>(`${API_BASE_URL}/api/data${path}`, {
    method,
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return result.data;
}
