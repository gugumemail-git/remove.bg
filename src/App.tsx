import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Layers, ArrowLeft } from 'lucide-react';
import { StudioRoute, TopNav } from './components/TopNav';
import { HeroDropzone } from './components/HeroDropzone';
import { StudioCanvasStage } from './components/StudioCanvasStage';
import { StudioSidebar } from './components/StudioSidebar';
import { BatchQueueView } from './components/BatchQueueView';
import { ComparisonSection } from './components/ComparisonSection';
import { ConfirmDialog } from './components/ConfirmDialog';
import {
  AiModelQuality,
  EditorTool,
  StudioBackdrop,
  StudioEffects,
  StudioJobItem,
  WorkflowPresetId,
} from './types/studio';
import { WORKFLOW_PRESETS } from './data/studioPresets';
import {
  extractAlphaMask,
  loadImageFromBlob,
  loadImageFromUrl,
} from './services/mattingEngine';

const DEFAULT_BACKDROP: StudioBackdrop = {
  kind: 'transparent',
  solidColor: '#DB1514',
  gradientId: 'studio-daylight',
  customImageUrl: null,
  backdropBlur: 0,
};

const DEFAULT_EFFECTS: StudioEffects = {
  feather: 1,
  edgeShift: 0,
  decontaminate: true,
  autoCenter: false,
  shadowStyle: 'none',
  shadowIntensity: 50,
  stickerOutlineWidth: 0,
  stickerOutlineColor: '#FFFFFF',
  subjectScale: 1,
  aspectRatio: 'original',
  brightness: 0,
  contrast: 0,
  saturation: 0,
  warmth: 0,
};

export default function App() {
  const [activeRoute, setActiveRoute] = useState<StudioRoute>('studio');
  const [quality, setQuality] = useState<AiModelQuality>('isnet_fp16');
  const [jobs, setJobs] = useState<StudioJobItem[]>([]);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [activeTool, setActiveTool] = useState<EditorTool>('compare');
  const [backdrop, setBackdrop] = useState<StudioBackdrop>(DEFAULT_BACKDROP);
  const [effects, setEffects] = useState<StudioEffects>(DEFAULT_EFFECTS);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const blobCacheRef = useRef<Map<string, Blob>>(new Map());

  const activeJob = useMemo(
    () => jobs.find((j) => j.id === activeJobId) || null,
    [jobs, activeJobId]
  );

  const updateJob = useCallback(
    (jobId: string, updater: (prev: StudioJobItem) => StudioJobItem) => {
      setJobs((prev) => prev.map((j) => (j.id === jobId ? updater(j) : j)));
    },
    []
  );

  const runMattingForJob = useCallback(
    async (jobId: string, sourceBlob: Blob, selectedQuality: AiModelQuality) => {
      const startTime = performance.now();
      updateJob(jobId, (prev) => ({
        ...prev,
        status: 'processing',
        progressPercent: 5,
        progressLabel: 'Memuat piksel gambar...',
        errorMessage: undefined,
      }));

      try {
        const loaded = await loadImageFromBlob(sourceBlob);
        updateJob(jobId, (prev) => ({
          ...prev,
          width: loaded.width,
          height: loaded.height,
          originalData: loaded.imageData,
        }));

        const { alpha, engineUsed } = await extractAlphaMask(
          loaded.sourceBlob,
          loaded.imageData,
          selectedQuality,
          (percent, label) => {
            updateJob(jobId, (prev) => ({
              ...prev,
              progressPercent: percent,
              progressLabel: label,
            }));
          }
        );

        const elapsed = Math.round(performance.now() - startTime);
        updateJob(jobId, (prev) => ({
          ...prev,
          status: 'done',
          engineUsed,
          progressPercent: 100,
          progressLabel: 'Selesai',
          processingMs: elapsed,
          baseAlpha: new Uint8ClampedArray(alpha),
          editedAlpha: new Uint8ClampedArray(alpha),
          undoStack: [],
          redoStack: [],
        }));
      } catch (err) {
        updateJob(jobId, (prev) => ({
          ...prev,
          status: 'error',
          errorMessage:
            err instanceof Error
              ? err.message
              : 'Terjadi kesalahan saat memproses gambar.',
        }));
      }
    },
    [updateJob]
  );

  const handleFilesAdded = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList).filter((f) =>
        f.type.startsWith('image/')
      );
      if (files.length === 0) return;

      const newJobs: StudioJobItem[] = files.map((file, idx) => {
        const id = `job-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`;
        const sourceUrl = URL.createObjectURL(file);
        blobCacheRef.current.set(id, file);
        return {
          id,
          name: file.name,
          sourceUrl,
          width: 0,
          height: 0,
          status: 'pending',
          progressPercent: 0,
          progressLabel: 'Menunggu...',
          originalData: null,
          baseAlpha: null,
          editedAlpha: null,
          undoStack: [],
          redoStack: [],
        };
      });

      setJobs((prev) => [...prev, ...newJobs]);
      setActiveJobId(newJobs[0].id);
      if (newJobs.length > 1) {
        setActiveRoute('batch');
      } else {
        setActiveRoute('studio');
      }

      for (const job of newJobs) {
        const blob = blobCacheRef.current.get(job.id);
        if (blob) {
          await runMattingForJob(job.id, blob, quality);
        }
      }
    },
    [quality, runMattingForJob]
  );

  const handleSelectDemo = useCallback(
    async (url: string, title: string) => {
      const id = `demo-${Date.now()}`;
      const placeholderJob: StudioJobItem = {
        id,
        name: `${title.replace(/\s+/g, '-').toLowerCase()}.jpg`,
        sourceUrl: url,
        width: 0,
        height: 0,
        status: 'processing',
        progressPercent: 5,
        progressLabel: 'Mengambil foto demo studio...',
        originalData: null,
        baseAlpha: null,
        editedAlpha: null,
        undoStack: [],
        redoStack: [],
      };

      setJobs((prev) => [...prev, placeholderJob]);
      setActiveJobId(id);
      setActiveRoute('studio');

      try {
        const loaded = await loadImageFromUrl(url);
        blobCacheRef.current.set(id, loaded.sourceBlob);
        await runMattingForJob(id, loaded.sourceBlob, quality);
      } catch (err) {
        updateJob(id, (prev) => ({
          ...prev,
          status: 'error',
          errorMessage:
            err instanceof Error ? err.message : 'Gagal memuat foto demo.',
        }));
      }
    },
    [quality, runMattingForJob, updateJob]
  );

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      const pastedFiles: File[] = [];
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const f = item.getAsFile();
          if (f) pastedFiles.push(f);
        }
      }
      if (pastedFiles.length > 0) {
        void handleFilesAdded(pastedFiles);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [handleFilesAdded]);

  const handleUpdateMask = useCallback(
    (nextAlpha: Uint8ClampedArray, pushHistory: boolean) => {
      if (!activeJobId) return;
      updateJob(activeJobId, (prev) => {
        if (!prev.editedAlpha) return prev;
        if (!pushHistory) {
          return { ...prev, editedAlpha: nextAlpha };
        }
        const nextUndo = [...prev.undoStack.slice(-19), prev.editedAlpha];
        return {
          ...prev,
          editedAlpha: nextAlpha,
          undoStack: nextUndo,
          redoStack: [],
        };
      });
    },
    [activeJobId, updateJob]
  );

  const handleUndo = useCallback(() => {
    if (!activeJobId) return;
    updateJob(activeJobId, (prev) => {
      if (prev.undoStack.length === 0 || !prev.editedAlpha) return prev;
      const previousMask = prev.undoStack[prev.undoStack.length - 1];
      return {
        ...prev,
        editedAlpha: previousMask,
        undoStack: prev.undoStack.slice(0, -1),
        redoStack: [...prev.redoStack, prev.editedAlpha],
      };
    });
  }, [activeJobId, updateJob]);

  const handleRedo = useCallback(() => {
    if (!activeJobId) return;
    updateJob(activeJobId, (prev) => {
      if (prev.redoStack.length === 0 || !prev.editedAlpha) return prev;
      const nextMask = prev.redoStack[prev.redoStack.length - 1];
      return {
        ...prev,
        editedAlpha: nextMask,
        undoStack: [...prev.undoStack, prev.editedAlpha],
        redoStack: prev.redoStack.slice(0, -1),
      };
    });
  }, [activeJobId, updateJob]);

  const handleResetMask = useCallback(() => {
    if (!activeJobId) return;
    updateJob(activeJobId, (prev) => {
      if (!prev.baseAlpha || !prev.editedAlpha) return prev;
      return {
        ...prev,
        editedAlpha: new Uint8ClampedArray(prev.baseAlpha),
        undoStack: [...prev.undoStack.slice(-19), prev.editedAlpha],
        redoStack: [],
      };
    });
  }, [activeJobId, updateJob]);

  const handleReprocessAi = useCallback(() => {
    if (!activeJobId) return;
    const blob = blobCacheRef.current.get(activeJobId);
    if (blob) {
      void runMattingForJob(activeJobId, blob, quality);
    }
  }, [activeJobId, quality, runMattingForJob]);

  const handleApplyWorkflow = useCallback((id: WorkflowPresetId) => {
    const preset = WORKFLOW_PRESETS.find((w) => w.id === id);
    if (!preset) return;
    setBackdrop((prev) => ({ ...prev, ...preset.backdrop }));
    setEffects((prev) => ({ ...prev, ...preset.effects }));
    setActiveTool('compare');
  }, []);

  const handleProcessAllPending = async () => {
    const pending = jobs.filter((j) => j.status === 'pending');
    for (const job of pending) {
      const blob = blobCacheRef.current.get(job.id);
      if (blob) {
        await runMattingForJob(job.id, blob, quality);
      }
    }
  };

  const handleRemoveJob = (jobId: string) => {
    blobCacheRef.current.delete(jobId);
    setJobs((prev) => {
      const next = prev.filter((j) => j.id !== jobId);
      if (activeJobId === jobId) {
        setActiveJobId(next[0]?.id || null);
      }
      return next;
    });
  };

  const handleClearAllJobs = () => {
    blobCacheRef.current.clear();
    setJobs([]);
    setActiveJobId(null);
    setConfirmClearAll(false);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        multiple
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            void handleFilesAdded(e.target.files);
          }
          e.target.value = '';
        }}
        className="hidden"
      />

      <TopNav
        activeRoute={activeRoute}
        onSelectRoute={setActiveRoute}
        onTriggerUpload={() => fileInputRef.current?.click()}
      />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {activeRoute === 'studio' && !activeJob && (
          <HeroDropzone
            quality={quality}
            onChangeQuality={setQuality}
            onFilesSelected={(files) => void handleFilesAdded(files)}
            onSelectDemo={(url, title) => void handleSelectDemo(url, title)}
          />
        )}

        {activeRoute === 'studio' && activeJob && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setActiveJobId(null)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Beranda
                </button>
                <span className="text-xs text-slate-500">
                  Studio / Penyuntingan Subjek
                </span>
              </div>

              <div className="flex items-center gap-2">
                {jobs.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setActiveRoute('batch')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg cursor-pointer"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    Antrean ({jobs.length})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-sky-800 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Foto Baru
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-8">
                <StudioCanvasStage
                  job={activeJob}
                  backdrop={backdrop}
                  effects={effects}
                  activeTool={activeTool}
                  onChangeTool={setActiveTool}
                  onUpdateMask={handleUpdateMask}
                  onUndo={handleUndo}
                  onRedo={handleRedo}
                  onResetMask={handleResetMask}
                />
              </div>

              <div className="lg:col-span-4">
                <StudioSidebar
                  job={activeJob}
                  quality={quality}
                  backdrop={backdrop}
                  effects={effects}
                  onChangeQuality={setQuality}
                  onReprocessAi={handleReprocessAi}
                  onChangeBackdrop={(patch) =>
                    setBackdrop((prev) => ({ ...prev, ...patch }))
                  }
                  onChangeEffects={(patch) =>
                    setEffects((prev) => ({ ...prev, ...patch }))
                  }
                  onApplyWorkflow={handleApplyWorkflow}
                  onResetEffects={() => setEffects(DEFAULT_EFFECTS)}
                />
              </div>
            </div>

            {jobs.length > 1 && (
              <div className="bg-white border border-slate-200 rounded-xl p-3 flex items-center gap-3 overflow-x-auto">
                <span className="text-xs font-semibold text-slate-500 whitespace-nowrap shrink-0 pl-1">
                  Foto di Sesi Ini:
                </span>
                {jobs.map((j) => (
                  <button
                    key={j.id}
                    type="button"
                    onClick={() => setActiveJobId(j.id)}
                    className={`flex items-center gap-2 p-1.5 pr-3 rounded-lg border text-left transition-colors shrink-0 cursor-pointer ${
                      j.id === activeJob.id
                        ? 'border-sky-700 bg-sky-50/50'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <img
                      src={j.sourceUrl}
                      alt={j.name}
                      className="w-8 h-8 rounded object-cover"
                    />
                    <span className="text-xs font-medium text-slate-800 max-w-[110px] truncate">
                      {j.name}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {activeRoute === 'batch' && (
          <BatchQueueView
            jobs={jobs}
            activeJobId={activeJobId}
            backdrop={backdrop}
            effects={effects}
            onAddFiles={(files) => void handleFilesAdded(files)}
            onSelectJobInStudio={(id) => {
              setActiveJobId(id);
              setActiveRoute('studio');
            }}
            onProcessAllPending={() => void handleProcessAllPending()}
            onRemoveJob={handleRemoveJob}
            onRequestClearAll={() => setConfirmClearAll(true)}
          />
        )}

        {activeRoute === 'advantages' && (
          <ComparisonSection onStartStudio={() => setActiveRoute('studio')} />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <p>
            KilasCut · Studio Penghapus Background AI Resolusi Penuh di Browser
          </p>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setActiveRoute('studio')}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              Studio Editor
            </button>
            <button
              type="button"
              onClick={() => setActiveRoute('batch')}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              Antrean Batch
            </button>
            <button
              type="button"
              onClick={() => setActiveRoute('advantages')}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              Keunggulan
            </button>
          </div>
        </div>
      </footer>

      <ConfirmDialog
        open={confirmClearAll}
        title="Hapus seluruh foto dari antrean?"
        description={`Sebanyak ${jobs.length} foto beserta hasil suntingan masker di sesi ini akan dihapus. Pastikan Anda sudah mengunduh hasil yang dibutuhkan.`}
        confirmLabel="Hapus Semua"
        tone="danger"
        onConfirm={handleClearAllJobs}
        onCancel={() => setConfirmClearAll(false)}
      />
    </div>
  );
}
