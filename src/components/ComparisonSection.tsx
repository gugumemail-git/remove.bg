import React from 'react';
import { Check, Minus, ArrowRight } from 'lucide-react';

interface ComparisonSectionProps {
  onStartStudio: () => void;
}

const COMPARISON_ROWS = [
  {
    feature: 'Resolusi Ekspor Gratis',
    kilascut: 'Resolusi Asli Penuh (HD hingga 4K)',
    standard: 'Terbatas pratinjau kecil (~500px), HD berbayar',
    kilascutOk: true,
    standardOk: false,
  },
  {
    feature: 'Batas Kuota Harian & Kredit',
    kilascut: 'Tanpa batas kredit · Tanpa watermark',
    standard: '1 kredit gratis per akun, sisanya berbayar',
    kilascutOk: true,
    standardOk: false,
  },
  {
    feature: 'Privasi Dokumen & Foto Pribadi',
    kilascut: '100% diproses lokal di browser perangkat',
    standard: 'Foto wajib diunggah ke server eksternal',
    kilascutOk: true,
    standardOk: false,
  },
  {
    feature: 'Kuas Manual, Magic Wand & Anti-Halo',
    kilascut: 'Lengkap dengan Undo/Redo, Feather & Edge Shift',
    standard: 'Terbatas pada kuas dasar tanpa dekontaminasi warna',
    kilascutOk: true,
    standardOk: true,
  },
  {
    feature: 'Studio Pas Foto Indonesia & Efek Stiker',
    kilascut: 'Merah/Biru resmi 3×4, Shadow, Outline & Bokeh DSLR',
    standard: 'Hanya ganti warna & latar dasar',
    kilascutOk: true,
    standardOk: true,
  },
  {
    feature: 'Antrean Batch Multi-Foto di Web',
    kilascut: 'Proses banyak foto & unduh HD langsung',
    standard: 'Memerlukan aplikasi desktop & paket berbayar',
    kilascutOk: true,
    standardOk: false,
  },
];

export const ComparisonSection: React.FC<ComparisonSectionProps> = ({
  onStartStudio,
}) => {
  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Perbandingan Fungsional / Arsitektur Studio
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Mengapa KilasCut Lebih Unggul dari Layanan Standar
          </h1>
        </div>
        <button
          type="button"
          onClick={onStartStudio}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Buka Studio Editor
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700">
                <th className="py-3.5 px-5">Kemampuan</th>
                <th className="py-3.5 px-5 text-sky-900">KilasCut Studio</th>
                <th className="py-3.5 px-5 text-slate-500">
                  Layanan Penghapus Latar Standar
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {COMPARISON_ROWS.map((row) => (
                <tr key={row.feature} className="hover:bg-slate-50/70">
                  <td className="py-3.5 px-5 font-semibold text-slate-900">
                    {row.feature}
                  </td>
                  <td className="py-3.5 px-5 text-slate-800">
                    <span className="inline-flex items-start gap-2">
                      <Check className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                      <span>{row.kilascut}</span>
                    </span>
                  </td>
                  <td className="py-3.5 px-5 text-slate-500">
                    <span className="inline-flex items-start gap-2">
                      {row.standardOk ? (
                        <Check className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      ) : (
                        <Minus className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      )}
                      <span>{row.standard}</span>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
