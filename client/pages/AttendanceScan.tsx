import { useEffect, useMemo, useRef, useState } from 'react';
import QrScanner from 'qr-scanner';
import { Camera, CheckCircle2, XCircle, Loader2, WifiOff, AlertTriangle } from 'lucide-react';
import Header from '../components/Header';
import Sidebar from '../components/Sidebar';
import Footer from '../components/Footer';
import { isBadgeVerificationConfigured, parseMemberBadge } from '../lib/memberBadge';
import { getCachedMembers, type CachedMember } from '../lib/offline/membersCache';
import { queueScan, flushScanQueue } from '../lib/offline/scanQueue';

type ScanState = 'idle' | 'scanning' | 'confirming' | 'saving' | 'success' | 'error';

const DUPLICATE_COOLDOWN_MS = 2 * 60 * 1000;

/**
 * Chaque passage de badge est enregistré avec l'heure exacte du scan, sans
 * séance. Le badge est déchiffré hors-ligne (AES), puis mis en
 * file locale et envoyé dès que le réseau est disponible.
 */
export default function AttendanceScan() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [state, setState] = useState<ScanState>('idle');
  const [pendingToken, setPendingToken] = useState<string | null>(null);
  const [scannedAt, setScannedAt] = useState<string | null>(null);
  const [matchedMember, setMatchedMember] = useState<CachedMember | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastConfirmed, setLastConfirmed] = useState<{ name: string; time: string } | null>(null);
  const [wasQueuedOnly, setWasQueuedOnly] = useState(false);
  const [rejectedCount, setRejectedCount] = useState(0);
  const [scanHint, setScanHint] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const scannerRef = useRef<QrScanner | null>(null);
  const membersRef = useRef<CachedMember[]>([]);
  const busyRef = useRef(false);
  const lastScanByMemberRef = useRef(new Map<string, number>());

  useEffect(() => {
    getCachedMembers().then((cached) => {
      membersRef.current = cached;
    });
  }, []);

  const stopScanning = () => {
    scannerRef.current?.stop();
    scannerRef.current?.destroy();
    scannerRef.current = null;
  };

  const handleDecoded = async (raw: string) => {
    if (busyRef.current) return;
    busyRef.current = true;

    const detectedAt = new Date().toISOString();
    const parsed = await parseMemberBadge(raw);
    if (!parsed.valid || !parsed.generatedId) {
      busyRef.current = false;
      setScanHint("QR code non reconnu : ce n'est pas un badge valide.");
      return;
    }

    setScanHint(null);

    const member = membersRef.current.find(
      (m) => (m.generated_id || '').trim().toLowerCase() === parsed.generatedId!.trim().toLowerCase(),
    );

    stopScanning();

    if (!member) {
      busyRef.current = false;
      setError(
        "Ce badge ne correspond à aucun membre dans le cache local. Reconnectez-vous à internet une fois pour mettre à jour la liste des membres.",
      );
      setState('error');
      return;
    }

    setPendingToken(raw);
    setScannedAt(detectedAt);
    setMatchedMember(member);
    setState('confirming');
  };

  const startScanning = () => {
    setError(null);
    setPendingToken(null);
    setScannedAt(null);
    setMatchedMember(null);
    setWasQueuedOnly(false);
    setRejectedCount(0);
    setScanHint(null);
    busyRef.current = false;
    setState('scanning');
  };

  useEffect(() => {
    if (state !== 'scanning' || !videoRef.current) return;

    const scanner = new QrScanner(videoRef.current, (result) => handleDecoded(result.data), {
      preferredCamera: 'environment',
      highlightScanRegion: true,
      highlightCodeOutline: true,
    });
    scannerRef.current = scanner;

    scanner.start().catch((err) => {
      console.error('Camera error:', err);
      setError(
        "Impossible d'accéder à la caméra. Vérifiez que l'autorisation caméra est bien accordée à l'application dans les paramètres du téléphone.",
      );
      setState('error');
    });

    return () => {
      scanner.stop();
      scanner.destroy();
      if (scannerRef.current === scanner) scannerRef.current = null;
    };
  }, [state]);

  useEffect(() => {
    return () => stopScanning();
  }, []);

  const handleValidate = async () => {
    if (!matchedMember || !pendingToken || !scannedAt) return;
    setState('saving');
    setError(null);

    try {
      await queueScan(pendingToken, scannedAt);
      lastScanByMemberRef.current.set(matchedMember.id, Date.now());

      const summary = await flushScanQueue();
      setWasQueuedOnly(summary.networkFailure || summary.errors > 0);
      setRejectedCount(summary.rejected);
      setLastConfirmed({
        name: `${matchedMember.first_name} ${matchedMember.last_name}`,
        time: new Date(scannedAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
      });
      setState('success');
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible d'enregistrer le passage");
      setState('error');
    }
  };

  const genderLabel = useMemo(() => {
    if (matchedMember?.gender === 'male') return 'ذكر';
    if (matchedMember?.gender === 'female') return 'أنثى';
    return '';
  }, [matchedMember]);

  const recentlyScanned = matchedMember
    ? (() => {
        const last = lastScanByMemberRef.current.get(matchedMember.id);
        return last !== undefined && Date.now() - last < DUPLICATE_COOLDOWN_MS;
      })()
    : false;

  return (
    <div className="flex flex-col min-h-screen bg-gray-50">
      <Header onMenuClick={() => setSidebarOpen(!sidebarOpen)} />
      <div className="flex flex-1">
        <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        <main className="flex-1 container mx-auto px-4 py-8 max-w-xl">
          <div className="mb-6">
            <h1 className="section-title">Scanner la présence</h1>
            <p className="text-gray-600 text-sm">Scannez le badge personnel du membre. L'heure du scan est enregistrée automatiquement.</p>
          </div>

          {!isBadgeVerificationConfigured() && (
            <div className="mb-6 flex gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              <AlertTriangle size={18} className="shrink-0" />
              Clé publique des badges absente de ce build : les badges seront refusés.
            </div>
          )}

          <div className="bg-white rounded-lg shadow-md p-6">
            {state === 'idle' && (
              <button
                onClick={startScanning}
                className="w-full flex items-center justify-center gap-2 bg-shm-red text-white font-semibold py-4 rounded-lg"
              >
                <Camera size={20} />
                Démarrer le scan
              </button>
            )}

            {state === 'scanning' && (
              <div>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full rounded-lg bg-black aspect-square object-cover"
                />
                {scanHint && <p className="mt-3 text-sm text-amber-600">{scanHint}</p>}
                <button
                  onClick={() => {
                    stopScanning();
                    setState('idle');
                  }}
                  className="mt-4 w-full text-gray-600 font-medium py-2"
                >
                  Annuler
                </button>
              </div>
            )}

            {state === 'confirming' && matchedMember && (
              <div className="text-center">
                <p className="text-sm text-gray-500 mb-3">Voici la personne devant vous :</p>
                <div className="bg-gray-50 rounded-xl border border-gray-200 p-6 mb-5">
                  <h2 className="text-2xl font-bold text-gray-900">
                    {matchedMember.first_name} {matchedMember.last_name}
                  </h2>
                  <span className="inline-block mt-2 px-4 py-1 rounded-full bg-red-50 text-shm-red font-bold">
                    {matchedMember.generated_id}
                  </span>
                  {genderLabel && <p className="text-gray-500 text-sm mt-2">{genderLabel}</p>}
                  {scannedAt && (
                    <p className="text-gray-500 text-sm mt-2">
                      Scanné à {new Date(scannedAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  )}
                </div>
                {recentlyScanned && (
                  <p className="mb-4 text-xs text-amber-600">
                    Ce membre a déjà été scanné il y a moins de 2 minutes.
                  </p>
                )}
                <div className="flex gap-3">
                  <button
                    onClick={startScanning}
                    className="flex-1 flex items-center justify-center gap-2 border-2 border-gray-300 text-gray-700 font-semibold py-3 rounded-lg"
                  >
                    <XCircle size={18} />
                    Ce n'est pas la bonne personne
                  </button>
                  <button
                    onClick={handleValidate}
                    disabled={recentlyScanned}
                    className="flex-1 flex items-center justify-center gap-2 bg-shm-red text-white font-semibold py-3 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <CheckCircle2 size={18} />
                    Confirmer la présence
                  </button>
                </div>
              </div>
            )}

            {state === 'saving' && (
              <div className="flex flex-col items-center py-8 gap-3 text-gray-600">
                <Loader2 className="animate-spin" size={28} />
                Enregistrement en cours...
              </div>
            )}

            {state === 'success' && lastConfirmed && (
              <div className="text-center py-6">
                <CheckCircle2 className="mx-auto text-emerald-500 mb-3" size={48} />
                <p className="font-semibold text-gray-900">
                  Présence enregistrée pour {lastConfirmed.name} à {lastConfirmed.time}
                </p>
                {wasQueuedOnly && (
                  <p className="mt-2 flex items-center justify-center gap-1.5 text-xs text-amber-600">
                    <WifiOff size={14} />
                    Pas de connexion — sera envoyé automatiquement dès que possible.
                  </p>
                )}
                {rejectedCount > 0 && (
                  <p className="mt-2 text-xs text-red-600">
                    {rejectedCount} passage(s) refusé(s) par le serveur (badge ou membre inconnu).
                  </p>
                )}
                <button
                  onClick={startScanning}
                  className="mt-5 w-full bg-shm-red text-white font-semibold py-3 rounded-lg"
                >
                  Scanner un autre membre
                </button>
              </div>
            )}

            {state === 'error' && (
              <div className="text-center py-6">
                <XCircle className="mx-auto text-red-500 mb-3" size={40} />
                <p className="text-red-600 text-sm mb-5">{error}</p>
                <button onClick={startScanning} className="w-full bg-shm-red text-white font-semibold py-3 rounded-lg">
                  Réessayer
                </button>
              </div>
            )}
          </div>
        </main>
      </div>
      <Footer />
    </div>
  );
}
