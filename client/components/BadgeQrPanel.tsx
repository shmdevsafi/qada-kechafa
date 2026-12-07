import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import QrScanner from 'qr-scanner';
import { Camera, CheckCircle2, Download, QrCode, Upload, XCircle } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { API_BASE_URL } from '../lib/apiConfig';
import { isBadgeVerificationConfigured, parseMemberBadge } from '../lib/memberBadge';
import { getCachedMembers, type CachedMember } from '../lib/offline/membersCache';

type Check = { ok: boolean; message: string };

function memberLabel(member: CachedMember): string {
  const name = `${member.first_name ?? ''} ${member.last_name ?? ''}`.trim();
  return name || member.generated_id || member.id;
}

function findMemberByGeneratedId(members: CachedMember[], generatedId: string): CachedMember | undefined {
  const wanted = generatedId.trim().toLowerCase();
  return members.find((m) => (m.generated_id || '').trim().toLowerCase() === wanted);
}

function CheckLine({ check }: { check: Check | null }) {
  if (!check) return null;
  const Icon = check.ok ? CheckCircle2 : XCircle;
  return (
    <p className={`mt-4 flex items-start gap-2 text-sm ${check.ok ? 'text-emerald-700' : 'text-red-600'}`}>
      <Icon size={16} className="mt-0.5 shrink-0" />
      <span>{check.message}</span>
    </p>
  );
}

export default function BadgeQrPanel() {
  const [members, setMembers] = useState<CachedMember[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [writing, setWriting] = useState(false);
  const [writeError, setWriteError] = useState<string | null>(null);
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [writeCheck, setWriteCheck] = useState<Check | null>(null);
  const [reading, setReading] = useState(false);
  const [readCheck, setReadCheck] = useState<Check | null>(null);

  useEffect(() => {
    getCachedMembers().then((cached) => {
      const withId = cached
        .filter((m) => m.generated_id)
        .sort((a, b) => memberLabel(a).localeCompare(memberLabel(b), 'ar'));
      setMembers(withId);
    });
  }, []);

  const selectedMember = members.find((m) => m.id === selectedId);

  const handleWrite = async () => {
    if (!selectedMember?.generated_id) return;
    setWriting(true);
    setWriteError(null);
    setWriteCheck(null);
    setQrUrl(null);
    try {
      const { token } = await apiRequest<{ token: string }>(`${API_BASE_URL}/api/badges/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ generated_id: selectedMember.generated_id }),
      });
      setQrUrl(await QRCode.toDataURL(token, { width: 480, margin: 1 }));

      const parsed = await parseMemberBadge(token);
      setWriteCheck(
        parsed.valid && parsed.generatedId === selectedMember.generated_id
          ? { ok: true, message: `تمت إعادة القراءة بنجاح بمفتاح المتصفح: ${memberLabel(selectedMember)}.` }
          : {
              ok: false,
              message:
                "مفتاح المتصفح لا يقرأ رمز QR هذا: مفتاح الخادم يختلف عن VITE_BADGE_ENCRYPTION_KEY.",
            },
      );
    } catch (err) {
      setWriteError(err instanceof Error ? err.message : 'تعذر إنشاء رمز QR');
    } finally {
      setWriting(false);
    }
  };

  const handleImport = async (file: File) => {
    setReading(true);
    setReadCheck(null);
    let raw: string;
    try {
      raw = await QrScanner.scanImage(file);
    } catch {
      setReadCheck({ ok: false, message: 'لا يوجد رمز QR قابل للقراءة في هذه الصورة.' });
      setReading(false);
      return;
    }

    const parsed = await parseMemberBadge(raw);
    if (!parsed.valid || !parsed.generatedId) {
      setReadCheck({ ok: false, message: "تعذر فك تشفير رمز QR: صيغة قديمة (Q1) أو مفتاح مختلف." });
    } else {
      const member = findMemberByGeneratedId(members, parsed.generatedId);
      setReadCheck(
        member
          ? { ok: true, message: `البطاقة صالحة: ${memberLabel(member)} (${member.generated_id}).` }
          : { ok: false, message: `البطاقة صالحة (${parsed.generatedId}) لكنها غير موجودة في الذاكرة المحلية.` },
      );
    }
    setReading(false);
  };

  const keyConfigured = isBadgeVerificationConfigured();

  return (
    <section className="mb-8">
      <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-3">
        <div className="bg-shm-red/10 p-2 rounded-lg">
          <QrCode className="text-shm-red" size={24} />
        </div>
        بطاقات QR (AES-256)
      </h2>

      {!keyConfigured && (
        <p className="mb-4 text-sm text-red-600">
          مفتاح VITE_BADGE_ENCRYPTION_KEY غير موجود في هذا الإصدار: قراءة رموز QR معطلة.
        </p>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white rounded-lg shadow-md p-6">
          <h3 className="font-bold text-gray-900 mb-1">كتابة: إنشاء رمز QR لعضو</h3>
          <p className="text-sm text-gray-500 mb-4">مشفّر بواسطة الخادم باستخدام BADGE_ENCRYPTION_KEY.</p>

          {members.length === 0 ? (
            <p className="text-sm text-gray-500">
              لا يوجد أعضاء في الذاكرة المحلية. افتح قائمة الأعضاء وأنت متصل بالإنترنت لتحميلها.
            </p>
          ) : (
            <>
              <select
                value={selectedId}
                onChange={(e) => {
                  setSelectedId(e.target.value);
                  setQrUrl(null);
                  setWriteCheck(null);
                  setWriteError(null);
                }}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white"
              >
                <option value="">اختر عضوًا...</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {memberLabel(m)} — {m.generated_id}
                  </option>
                ))}
              </select>
              <button
                onClick={handleWrite}
                disabled={!selectedId || writing}
                className="mt-3 w-full bg-shm-red text-white font-semibold py-3 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {writing ? 'جارٍ الإنشاء...' : 'إنشاء رمز QR'}
              </button>
            </>
          )}

          {writeError && <p className="mt-3 text-sm text-red-600">{writeError}</p>}

          {qrUrl && selectedMember?.generated_id && (
            <div className="mt-4 text-center">
              <img src={qrUrl} alt={`رمز QR لـ ${memberLabel(selectedMember)}`} className="mx-auto w-56 h-56" />
              <a
                href={qrUrl}
                download={`badge-${selectedMember.generated_id}.png`}
                className="mt-3 inline-flex items-center gap-2 text-shm-red font-semibold text-sm"
              >
                <Download size={16} />
                تنزيل PNG
              </a>
            </div>
          )}

          <CheckLine check={writeCheck} />
        </div>

        <div className="bg-white rounded-lg shadow-md p-6">
          <h3 className="font-bold text-gray-900 mb-1">قراءة: مسح رمز QR أو استيراده</h3>
          <p className="text-sm text-gray-500 mb-4">يتم فك التشفير في المتصفح باستخدام VITE_BADGE_ENCRYPTION_KEY.</p>

          <div className="flex flex-col gap-3">
            <Link
              to="/attendance-scan"
              className="flex items-center justify-center gap-2 bg-shm-red text-white font-semibold py-3 rounded-lg"
            >
              <Camera size={18} />
              المسح بالكاميرا
            </Link>
            <label className="flex items-center justify-center gap-2 border-2 border-gray-300 text-gray-700 font-semibold py-3 rounded-lg cursor-pointer">
              <Upload size={18} />
              {reading ? 'جارٍ القراءة...' : 'استيراد صورة رمز QR'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={reading}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) void handleImport(file);
                }}
              />
            </label>
          </div>

          <CheckLine check={readCheck} />
        </div>
      </div>
    </section>
  );
}
