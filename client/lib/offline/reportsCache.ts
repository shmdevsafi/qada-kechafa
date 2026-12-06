/**
 * Reports offline cache — liste générale des rapports uniquement.
 * Pas de détail de rapport (pdf, contenu complet) : juste ce qu'il
 * faut pour afficher la liste Reports.tsx en mode hors-ligne.
 *
 * Même pattern que membersCache.ts : remplacement complet à chaque
 * sync, lecture IndexedDB locale en toutes circonstances.
 */

import { fetchData } from "../api";
import { idbGetAll, idbReplaceAll, idbPut, STORES } from "./db";

export interface CachedReport {
  id: string;
  title: string | null;
  location: string | null;
  time: string | null;
  objective: string | null;
  responsible: string | null;
  category: string | null;
  beneficiary: string | null;
  created_at: string;
}

const LAST_REPORTS_SYNC_KEY = "reports_last_synced_at";

export async function downloadReportsForOffline(): Promise<{
  count: number;
  error: string | null;
}> {
  try {
    const data = await fetchData<CachedReport[]>("/reports");
    const reports = (data ?? []).map((r) => ({
      id: r.id,
      title: r.title,
      location: r.location,
      time: r.time,
      objective: r.objective,
      responsible: r.responsible,
      category: r.category,
      beneficiary: r.beneficiary,
      created_at: r.created_at,
    }));

    await idbReplaceAll(STORES.reports, reports);
    await idbPut(STORES.meta, {
      key: LAST_REPORTS_SYNC_KEY,
      value: new Date().toISOString(),
    });

    return { count: reports.length, error: null };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erreur inconnue";
    return { count: 0, error: message };
  }
}

export async function getCachedReports(): Promise<CachedReport[]> {
  const reports = await idbGetAll<CachedReport>(STORES.reports);
  return reports.sort(
    (a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );
}

export async function getReportsLastSyncedAt(): Promise<Date | null> {
  const { idbGet } = await import("./db");
  const meta = await idbGet<{ key: string; value: string }>(
    STORES.meta,
    LAST_REPORTS_SYNC_KEY,
  );
  if (!meta?.value) return null;
  const date = new Date(meta.value);
  return Number.isNaN(date.getTime()) ? null : date;
}
