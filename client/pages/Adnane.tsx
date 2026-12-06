import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Bot, FileText } from 'lucide-react';
import Header from '../components/Header';
import Sidebar from '../components/Sidebar';
import Footer from '../components/Footer';
import { apiRequest } from '../lib/api';
import { API_BASE_URL } from '../lib/apiConfig';

interface SequenceReportResponse {
  pdf: string;
  fileName: string;
  meta: { dateFrom: string; dateTo: string; pdfCount: number; skippedCount: number };
}

const DATE_PATTERN = /^(\d{2})-(\d{2})-(\d{4})$/;
const INPUT_CLASS =
  'w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-shm-red/40';

function formatDateInput(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 8);
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean).join('-');
}

function toIsoDate(value: string): string | null {
  const match = DATE_PATTERN.exec(value);
  if (!match) return null;
  const [, day, month, year] = match;
  const iso = `${year}-${month}-${day}`;
  const date = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso ? null : iso;
}

function toDisplayDate(iso: string): string {
  return iso.split('-').reverse().join('-');
}

function base64ToPdfBlob(base64: string): Blob {
  const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
  return new Blob([bytes], { type: 'application/pdf' });
}

function DateField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-gray-700 mb-1">
        {label} <span className="text-shm-red">*</span>
      </label>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        placeholder="JJ-MM-AAAA"
        maxLength={10}
        required
        value={value}
        onChange={(e) => onChange(formatDateInput(e.target.value))}
        className={INPUT_CLASS}
      />
    </div>
  );
}

export default function Adnane() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [question, setQuestion] = useState('');
  const [remark, setRemark] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SequenceReportResponse | null>(null);
  const pdfUrl = useMemo(
    () => (result ? URL.createObjectURL(base64ToPdfBlob(result.pdf)) : null),
    [result],
  );

  useEffect(() => {
    return () => {
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    };
  }, [pdfUrl]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const dateFrom = toIsoDate(startDate);
    const dateTo = toIsoDate(endDate);
    if (!dateFrom || !dateTo) {
      setError('Entrez les deux dates au format JJ-MM-AAAA.');
      return;
    }
    if (dateTo < dateFrom) {
      setError('La date de fin doit être après la date de début.');
      return;
    }
    if (!question.trim()) {
      setError('La question centrale est requise.');
      return;
    }

    setError(null);
    setResult(null);
    setIsLoading(true);
    try {
      const data = await apiRequest<SequenceReportResponse>(`${API_BASE_URL}/api/ai/sequence-report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dateFrom, dateTo, question: question.trim(), remark: remark.trim() }),
      });
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Une erreur est survenue.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-gray-50">
      <Header onMenuClick={() => setSidebarOpen(!sidebarOpen)} userName="Chef Principal" />

      <div className="flex flex-1">
        <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

        <main className="flex-1 container mx-auto px-4 py-8 space-y-6">
          <div className="bg-white rounded-2xl shadow-md p-6 md:p-8 max-w-2xl mx-auto">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-shm-red to-shm-purple flex items-center justify-center shrink-0">
                <Bot className="text-white" size={22} />
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900">Adnane.ai</h1>
                <p className="text-sm text-gray-500">Rapport de séquence à partir des PDF des rapports</p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <DateField id="date-debut" label="Date de début" value={startDate} onChange={setStartDate} />
                <DateField id="date-fin" label="Date de fin" value={endDate} onChange={setEndDate} />
              </div>

              <div>
                <label htmlFor="question" className="block text-sm font-medium text-gray-700 mb-1">
                  Question centrale <span className="text-shm-red">*</span>
                </label>
                <textarea
                  id="question"
                  rows={3}
                  required
                  maxLength={2000}
                  placeholder="Ex. Quels objectifs ont été atteints pendant cette séquence ?"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label htmlFor="remarque" className="block text-sm font-medium text-gray-700 mb-1">
                  Remarque <span className="text-gray-400 font-normal">(facultatif)</span>
                </label>
                <textarea
                  id="remarque"
                  rows={2}
                  maxLength={2000}
                  value={remark}
                  onChange={(e) => setRemark(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              {error && (
                <p role="alert" className="text-sm text-red-700 bg-red-50 rounded-lg p-3">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="w-full bg-shm-red text-white py-2.5 rounded-lg font-medium hover:bg-red-700 disabled:opacity-60"
              >
                {isLoading ? 'Analyse en cours…' : 'Générer le rapport'}
              </button>
            </form>
          </div>

          {result && (
            <div className="bg-white rounded-2xl shadow-md p-6 md:p-8 max-w-2xl mx-auto">
              <div className="flex items-center gap-2 text-gray-900">
                <FileText size={18} className="text-shm-red" />
                <h2 className="text-lg font-semibold">Rapport de séquence</h2>
              </div>
              <p className="text-xs text-gray-500 mt-1 mb-4">
                Du {toDisplayDate(result.meta.dateFrom)} au {toDisplayDate(result.meta.dateTo)} ·{' '}
                {result.meta.pdfCount} PDF analysé{result.meta.pdfCount > 1 ? 's' : ''}
                {result.meta.skippedCount > 0 && ` · ${result.meta.skippedCount} ignoré${result.meta.skippedCount > 1 ? 's' : ''}`}
              </p>
              {pdfUrl && (
                <div className="flex flex-wrap gap-3">
                  <a
                    href={pdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bg-shm-red text-white px-4 py-2 rounded-lg font-medium hover:bg-red-700"
                  >
                    Ouvrir le PDF
                  </a>
                  <a
                    href={pdfUrl}
                    download={result.fileName}
                    className="border border-gray-300 text-gray-800 px-4 py-2 rounded-lg font-medium hover:bg-gray-50"
                  >
                    Télécharger
                  </a>
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      <Footer />
    </div>
  );
}
