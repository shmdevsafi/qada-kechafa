/**
 * Export PDF — repris de SHM Rapport, simplifié pour App-qada : le
 * dépôt qada n'a pas les paquets @capacitor/filesystem ni
 * @capacitor/share (voir package.json), donc on garde uniquement le
 * chemin navigateur (téléchargement direct + partage Web Share API
 * quand disponible), identique à ce que fait déjà
 * PendingRegistrations.tsx pour les PDF carte/fiche.
 */

export const blobToBase64 = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve((reader.result as string).split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });

const makeFileName = () => `document-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-")}.pdf`;

const isCancel = (e: unknown) => {
  const msg = e instanceof Error ? e.message : String(e);
  return (e as { name?: string })?.name === "AbortError" || /cancel/i.test(msg);
};

export async function downloadPdf(blob: Blob): Promise<string> {
  const fileName = makeFileName();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return "✓ Fichier téléchargé";
}

export async function sharePdf(blob: Blob, title: string): Promise<void> {
  const fileName = makeFileName();
  try {
    const file = new File([blob], fileName, { type: "application/pdf" });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ title, files: [file] });
      return;
    }
    await downloadPdf(blob);
  } catch (e) {
    if (!isCancel(e)) throw e;
  }
}
