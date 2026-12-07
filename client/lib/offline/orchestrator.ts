import { downloadReportsForOffline, getReportsLastSyncedAt } from "./reportsCache";

const REFRESH_IF_OLDER_THAN_MS = 60 * 60 * 1000; // 1 heure

export interface InitialSyncResult {
  reports: { count: number; error: string | null };
}

export async function runInitialSync(): Promise<InitialSyncResult> {
  const reports = await downloadReportsForOffline();
  return { reports };
}

export interface ReconnectSyncResult {
  reportsRefreshed: boolean;
}

export async function runReconnectSync(): Promise<ReconnectSyncResult> {
  const lastSynced = await getReportsLastSyncedAt();
  const isStale = !lastSynced || Date.now() - lastSynced.getTime() > REFRESH_IF_OLDER_THAN_MS;
  if (!isStale) return { reportsRefreshed: false };

  const result = await downloadReportsForOffline();
  return { reportsRefreshed: !result.error };
}
