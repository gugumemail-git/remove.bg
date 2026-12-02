import React from 'react';
import { Upload, Download, Trash2, ArrowRight, Play } from 'lucide-react';
import {
  StudioBackdrop,
  StudioEffects,
  StudioJobItem,
} from '../types/studio';
import { renderCompositeCanvas } from '../services/mattingEngine';

interface BatchQueueViewProps {
  jobs: StudioJobItem[];
  activeJobId: string | null;
  backdrop: StudioBackdrop;
  effects: StudioEffects;
  onAddFiles: (files: FileList | File[]) => void;
  onSelectJobInStudio: (jobId: string) => void;
  onProcessAllPending: () => void;
  onRemoveJob: (jobId: string) => void;
  onRequestClearAll: () => void;
}

export const BatchQueueView: React.FC<BatchQueueViewProps> = ({
  jobs,
  activeJobId,
  backdrop,
  effects,
  onAddFiles,
  onSelectJobInStudio,
  onProcessAllPending,
  onRemoveJob,
  onRequestClearAll,
}) => {
  const pendingCount = jobs.filter((j) => j.status === 'pending').length;
  const doneJobs = jobs.filter((j) => j.status === 'done');

  const handleDownloadSingle = async (job: StudioJobItem) => {
    if (!job.originalData || !job.editedAlpha) return;
    const canvas = await renderCompositeCanvas(
      job.originalData,
      job.editedAlpha,
      backdrop,
      effects
    );
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/png', 1)
    );
    if (!blob) return;
    const baseName = job.name.replace(/\.[^.]+$/, '');
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${baseName}-kilascut.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadAll = async () => {
    for (const job of doneJobs) {
      await handleDownloadSingle(job);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Pemrosesan Massal / Antrean Multi-Foto
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Antrean Penghapusan Latar Batch
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            Tambah Foto ke Antrean
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              multiple
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  onAddFiles(e.target.files);
                }
              }}
              className="hidden"
            />
          </label>

          {pendingCount > 0 && (
            <button
              type="button"
              onClick={onProcessAllPending}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-900 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              Proses ({pendingCount})
            </button>
          )}

          {doneJobs.length > 1 && (
            <button
              type="button"
              onClick={() => void handleDownloadAll()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Unduh Semua ({doneJobs.length})
            </button>
          )}

          {jobs.length > 0 && (
            <button
              type="button"
              onClick={onRequestClearAll}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 bg-white hover:bg-red-50 border border-red-200 rounded-lg cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Bersihkan
            </button>
          )}
        </div>
      </div>

      {jobs.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
          <p className="text-base font-semibold text-slate-900">
            Belum ada foto di antrean batch
          </p>
          <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto">
            Tambahkan beberapa foto produk atau potret sekaligus untuk memproses dan mengunduh semuanya dalam resolusi penuh.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Pratinjau</th>
                  <th className="py-3 px-4">Nama Berkas</th>
                  <th className="py-3 px-4 text-right">Dimensi</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {jobs.map((job) => (
                  <tr
                    key={job.id}
                    className={`hover:bg-slate-50/70 ${
                      job.id === activeJobId ? 'bg-sky-50/30' : ''
                    }`}
                  >
                    <td className="py-2.5 px-4">
                      <img
                        src={job.sourceUrl}
                        alt={job.name}
                        className="w-12 h-12 rounded-lg object-cover border border-slate-200"
                      />
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-900 max-w-[260px] truncate">
                      {job.name}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-right text-slate-600 whitespace-nowrap">
                      {job.width > 0 ? `${job.width} × ${job.height}` : '-'}
                    </td>
                    <td className="py-2.5 px-4 text-xs whitespace-nowrap">
                      {job.status === 'done' && (
                        <span className="font-semibold text-emerald-700">
                          Selesai ·{' '}
                          {job.processingMs
                            ? `${(job.processingMs / 1000).toFixed(1)} dtk`
                            : 'Siap'}
                        </span>
                      )}
                      {job.status === 'processing' && (
                        <span className="font-mono tabular-nums text-sky-700 font-semibold">
                          Memproses {job.progressPercent}%
                        </span>
                      )}
                      {job.status === 'pending' && (
                        <span className="text-slate-500">Menunggu antrean</span>
                      )}
                      {job.status === 'error' && (
                        <span className="text-red-700 font-medium">Gagal</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-2">
                      {job.status === 'done' && (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleDownloadSingle(job)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Unduh
                          </button>
                          <button
                            type="button"
                            onClick={() => onSelectJobInStudio(job.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-sky-800 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-md cursor-pointer"
                          >
                            Edit
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => onRemoveJob(job.id)}
                        aria-label="Hapus dari antrean"
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded-md cursor-pointer align-middle"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
