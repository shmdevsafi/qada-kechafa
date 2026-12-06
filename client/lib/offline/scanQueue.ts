/**
 * File locale des passages de badge (sans séance).
 *
 * Chaque scan est gardé en IndexedDB avec son horodatage d'origine et le jeton
 * signé brut. Le serveur revérifie la signature et retrouve le membre lui-même :
 * rien n'est accepté sur la seule parole de l'appareil.
 */

import { idbDelete, idbGetAll, idbPut, STORES } from "./db";
import { getOrCreateDeviceId } from "./deviceTrust";
import { getOfflineAuthHeaders, getOfflineChefId } from "./accessMode";
import { getAuthHeaders } from "../api";
import { API_BASE_URL } from "../apiConfig";

export interface QueuedScan {
  client_op_id: string;
  badge_token: string;
  scanned_at: string;
  queued_at: string;
  attempt_count: number;
}

export interface ScanFlushSummary {
  attempted: number;
  accepted: number;
  duplicates: number;
  rejected: number;
  errors: number;
  networkFailure: boolean;
}

interface ScanSyncResponse {
  results: Array<{ client_op_id: string; outcome: "accepted" | "duplicate" | "rejected" | "error" }>;
}

function newClientOpId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `scan_${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

export async function queueScan(badgeToken: string, scannedAt: string): Promise<void> {
  const scan: QueuedScan = {
    client_op_id: newClientOpId(),
    badge_token: badgeToken,
    scanned_at: scannedAt,
    queued_at: new Date().toISOString(),
    attempt_count: 0,
  };
  await idbPut(STORES.scanQueue, scan);
}

export async function getScanQueueLength(): Promise<number> {
  const all = await idbGetAll<QueuedScan>(STORES.scanQueue);
  return all.length;
}

const EMPTY_SUMMARY: ScanFlushSummary = {
  attempted: 0,
  accepted: 0,
  duplicates: 0,
  rejected: 0,
  errors: 0,
  networkFailure: false,
};

async function bumpAttempts(scans: QueuedScan[]): Promise<void> {
  await Promise.all(
    scans.map((scan) => idbPut(STORES.scanQueue, { ...scan, attempt_count: scan.attempt_count + 1 })),
  );
}

/**
 * Envoie tous les scans en attente. Les scans acceptés, déjà connus ou
 * rejetés définitivement sont retirés ; les erreurs réseau restent en file.
 */
export async function flushScanQueue(): Promise<ScanFlushSummary> {
  const queued = await idbGetAll<QueuedScan>(STORES.scanQueue);
  if (queued.length === 0) return EMPTY_SUMMARY;

  const sorted = [...queued].sort(
    (a, b) => new Date(a.scanned_at).getTime() - new Date(b.scanned_at).getTime(),
  );

  const deviceId = await getOrCreateDeviceId();
  const offlineChefId = await getOfflineChefId();

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/attendance/scans/sync`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(await getAuthHeaders()),
        ...(await getOfflineAuthHeaders()),
      },
      body: JSON.stringify({
        device_id: deviceId,
        ...(offlineChefId ? { chef_id: offlineChefId } : {}),
        scans: sorted.map((scan) => ({
          client_op_id: scan.client_op_id,
          badge_token: scan.badge_token,
          scanned_at: scan.scanned_at,
        })),
      }),
    });
  } catch {
    await bumpAttempts(sorted);
    return { ...EMPTY_SUMMARY, attempted: sorted.length, networkFailure: true };
  }

  if (!response.ok) {
    await bumpAttempts(sorted);
    return { ...EMPTY_SUMMARY, attempted: sorted.length, errors: sorted.length };
  }

  const body: ScanSyncResponse = await response.json();
  const outcomeById = new Map(body.results.map((r) => [r.client_op_id, r.outcome]));

  const summary: ScanFlushSummary = { ...EMPTY_SUMMARY, attempted: sorted.length };

  for (const scan of sorted) {
    const outcome = outcomeById.get(scan.client_op_id);

    if (outcome === "accepted") {
      summary.accepted += 1;
      await idbDelete(STORES.scanQueue, scan.client_op_id);
    } else if (outcome === "duplicate") {
      summary.duplicates += 1;
      await idbDelete(STORES.scanQueue, scan.client_op_id);
    } else if (outcome === "rejected") {
      summary.rejected += 1;
      await idbDelete(STORES.scanQueue, scan.client_op_id);
    } else {
      summary.errors += 1;
      await idbPut(STORES.scanQueue, { ...scan, attempt_count: scan.attempt_count + 1 });
    }
  }

  return summary;
}
