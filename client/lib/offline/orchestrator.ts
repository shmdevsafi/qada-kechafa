/**
 * Central offline orchestrator.
 *
 * v2 → v3 : ajout du cache des rapports (liste générale) au cycle
 * de sync initial et de reconnexion.
 */

import { downloadMembersForOffline, getMembersLastSyncedAt } from "./membersCache";
import { downloadRelevantSessionsForOffline, getSessionsLastSyncedAt } from "./sessionsCache";
import { downloadReportsForOffline, getReportsLastSyncedAt } from "./reportsCache";
import { flushQueue, type FlushSummary } from "./syncQueue";
import { flushScanQueue } from "./scanQueue";

const REFRESH_IF_OLDER_THAN_MS = 60 * 60 * 1000; // 1 heure

export interface InitialSyncResult {
  members: { count: number; error: string | null };
  sessions: { count: number; error: string | null };
  reports: { count: number; error: string | null };
  flush: FlushSummary;
}

export async function runInitialSync(): Promise<InitialSyncResult> {
  const [members, sessions, reports] = await Promise.all([
    downloadMembersForOffline(),
    downloadRelevantSessionsForOffline(),
    downloadReportsForOffline(),
  ]);

  await flushScanQueue();
  const flush = await flushQueue();

  return { members, sessions, reports, flush };
}

export interface ReconnectSyncResult {
  flush: FlushSummary;
  membersRefreshed: boolean;
  sessionsRefreshed: boolean;
  reportsRefreshed: boolean;
}

export async function runReconnectSync(): Promise<ReconnectSyncResult> {
  // Les présences en attente d'abord : priorité absolue dès le retour du réseau.
  await flushScanQueue();
  const flush = await flushQueue();

  const [membersLastSynced, sessionsLastSynced, reportsLastSynced] =
    await Promise.all([
      getMembersLastSyncedAt(),
      getSessionsLastSyncedAt(),
      getReportsLastSyncedAt(),
    ]);

  const now = Date.now();
  const isStale = (d: Date | null) =>
    !d || now - d.getTime() > REFRESH_IF_OLDER_THAN_MS;

  let membersRefreshed = false;
  let sessionsRefreshed = false;
  let reportsRefreshed = false;

  if (isStale(membersLastSynced)) {
    const result = await downloadMembersForOffline();
    membersRefreshed = !result.error;
  }
  if (isStale(sessionsLastSynced)) {
    const result = await downloadRelevantSessionsForOffline();
    sessionsRefreshed = !result.error;
  }
  if (isStale(reportsLastSynced)) {
    const result = await downloadReportsForOffline();
    reportsRefreshed = !result.error;
  }

  return { flush, membersRefreshed, sessionsRefreshed, reportsRefreshed };
}
