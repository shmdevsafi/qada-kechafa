import { useEffect, useRef } from "react";
import { runReconnectSync, hasAnyOfflineAccess } from "../lib/offline";
import { isChefLoggedIn } from "../lib/authService";

/**
 * Mounted once at the app root (see App.tsx). Renders nothing —
 * it listens for the browser's 'online' event and refreshes the
 * offline reports cache via runReconnectSync().
 *
 * Fires for EITHER a normally logged-in chef (isChefLoggedIn) OR a
 * device holding valid team-passphrase access (hasAnyOfflineAccess).
 *
 * A ref-based in-flight guard prevents overlapping syncs if the
 * browser fires multiple 'online' events in quick succession.
 */
export default function OfflineSyncProvider() {
  const syncInFlight = useRef(false);

  useEffect(() => {
    async function handleOnline() {
      if (syncInFlight.current) return;

      const eligible = (await isChefLoggedIn()) || (await hasAnyOfflineAccess());
      if (!eligible) return;

      syncInFlight.current = true;
      try {
        await runReconnectSync();
      } catch (error) {
        console.warn("[offline] Reconnect sync failed:", error);
      } finally {
        syncInFlight.current = false;
      }
    }

    window.addEventListener("online", handleOnline);

    if (typeof navigator === "undefined" || navigator.onLine) {
      handleOnline();
    }

    return () => window.removeEventListener("online", handleOnline);
  }, []);

  return null;
}
