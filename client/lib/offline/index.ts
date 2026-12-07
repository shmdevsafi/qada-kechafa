/**
 * Public surface of the offline module. Pages/components should
 * import from here rather than reaching into individual files.
 */

export {
  getOrCreateDeviceId,
  isDeviceTrusted,
  getDeviceTrustExpiry,
  clearDeviceTrust,
} from "./deviceTrust";

export {
  unlockFieldAccess,
  hasFieldAccess,
  clearFieldAccess,
  getFieldAccessHeaders,
} from "./teamAccess";

export {
  getOfflineAccessMode,
  hasAnyOfflineAccess,
  getOfflineAuthHeaders,
  getOfflineChefId,
  type OfflineAccessMode,
} from "./accessMode";

export {
  downloadReportsForOffline,
  getCachedReports,
  getReportsLastSyncedAt,
  type CachedReport,
} from "./reportsCache";

export { runInitialSync, runReconnectSync } from "./orchestrator";
export type { InitialSyncResult, ReconnectSyncResult } from "./orchestrator";
