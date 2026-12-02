import React, { useState } from 'react';
import {
  Download,
  Copy,
  Check,
  RefreshCw,
  Upload,
  Trash2,
} from 'lucide-react';
import {
  AiModelQuality,
  ExportFormat,
  ShadowStyle,
  StudioBackdrop,
  StudioEffects,
  StudioJobItem,
  WorkflowPresetId,
} from '../types/studio';
import {
  ASPECT_PRESETS,
  GRADIENT_PRESETS,
  SOLID_BACKDROP_PRESETS,
  WORKFLOW_PRESETS,
} from '../data/studioPresets';
import {
  getTargetDimensions,
  renderCompositeCanvas,
} from '../services/mattingEngine';

interface StudioSidebarProps {
  job: StudioJobItem;
  quality: AiModelQuality;
  backdrop: StudioBackdrop;
  effects: StudioEffects;
  onChangeQuality: (q: AiModelQuality) => void;
  onReprocessAi: () => void;
  onChangeBackdrop: (patch: Partial<StudioBackdrop>) => void;
  onChangeEffects: (patch: Partial<StudioEffects>) => void;
  onApplyWorkflow: (id: WorkflowPresetId) => void;
  onResetEffects: () => void;
}

type InspectorTab = 'backdrop' | 'refine' | 'export';

export const StudioSidebar: React.FC<StudioSidebarProps> = ({
  job,
  quality,
  backdrop,
  effects,
  onChangeQuality,
  onReprocessAi,
  onChangeBackdrop,
  onChangeEffects,
  onApplyWorkflow,
  onResetEffects,
}) => {
  const [tab, setTab] = useState<InspectorTab>('backdrop');
  const [exportFormat, setExportFormat] = useState<ExportFormat>('image/png');
  const [exportQuality, setExportQuality] = useState(95);
  const [isExporting, setIsExporting] = useState(false);
  const [copiedClipboard, setCopiedClipboard] = useState(false);

  const outDims = getTargetDimensions(
    job.width || 1000,
    job.height || 1000,
    effects.aspectRatio
  );

  const handleUploadCustomBackdrop = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    onChangeBackdrop({
      kind: 'image',
      customImageUrl: url,
    });
  };

  const handleDownload = async () => {
    if (!job.originalData || !job.editedAlpha) return;
    setIsExporting(true);
    try {
      const effectiveBackdrop: StudioBackdrop =
        exportFormat === 'image/jpeg' && backdrop.kind === 'transparent'
          ? { ...backdrop, kind: 'solid', solidColor: '#FFFFFF' }
          : backdrop;

      const canvas = await renderCompositeCanvas(
        job.originalData,
        job.editedAlpha,
        effectiveBackdrop,
        effects
      );

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, exportFormat, exportQuality / 100)
      );
      if (!blob) return;

      const ext =
        exportFormat === 'image/png'
          ? 'png'
          : exportFormat === 'image/webp'
            ? 'webp'
            : 'jpg';
      const baseName = job.name.replace(/\.[^.]+$/, '');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${baseName}-kilascut.${ext}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopyClipboard = async () => {
    if (!job.originalData || !job.editedAlpha) return;
    try {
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
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': blob }),
      ]);
      setCopiedClipboard(true);
      setTimeout(() => setCopiedClipboard(false), 2000);
    } catch {
      setCopiedClipboard(false);
    }
  };

  return (
    <aside className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between space-y-5">
      <div className="space-y-5">
        {/* Segmented Inspector Tabs */}
        <div
          role="tablist"
          aria-label="Panel pengaturan studio"
          className="grid grid-cols-3 gap-1 p-1 bg-slate-100 border border-slate-200 rounded-xl"
        >
          {(
            [
              { id: 'backdrop', label: 'Latar' },
              { id: 'refine', label: 'Studio & Tepi' },
              { id: 'export', label: 'Ekspor' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                tab === t.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* TAB 1: BACKDROP & QUICK WORKFLOWS */}
        {tab === 'backdrop' && (
          <div className="space-y-5">
            {/* 1-Click Quick Workflows */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-700">
                Alur Kerja Cepat (1-Klik)
              </p>
              <div className="grid grid-cols-2 gap-2">
                {WORKFLOW_PRESETS.map((wf) => (
                  <button
                    key={wf.id}
                    type="button"
                    title={wf.description}
                    onClick={() => onApplyWorkflow(wf.id)}
                    className="p-2.5 rounded-lg border border-slate-200 hover:border-sky-700 hover:bg-sky-50/40 text-left transition-colors cursor-pointer"
                  >
                    <span className="block text-[11px] font-semibold text-slate-900 truncate">
                      {wf.title}
                    </span>
                    <span className="block text-[10px] text-slate-500 truncate mt-0.5">
                      {wf.description}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Transparent */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <p className="text-xs font-semibold text-slate-700">
                Mode Latar Belakang
              </p>
              <button
                type="button"
                onClick={() => onChangeBackdrop({ kind: 'transparent' })}
                className={`w-full h-11 px-3.5 rounded-lg border text-xs font-semibold flex items-center justify-between cursor-pointer transition-colors ${
                  backdrop.kind === 'transparent'
                    ? 'border-sky-700 bg-sky-50/50 text-sky-900'
                    : 'border-slate-200 hover:border-slate-300 text-slate-800'
                }`}
              >
                <span>Transparan Murni (Alpha PNG)</span>
                <span className="w-6 h-6 rounded alpha-checkerboard border border-slate-300" />
              </button>
            </div>

            {/* Solid Colors */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-700">
                  Warna Solid & Pas Foto Indonesia
                </p>
                <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 cursor-pointer">
                  <span>Kustom</span>
                  <input
                    type="color"
                    value={backdrop.solidColor}
                    onChange={(e) =>
                      onChangeBackdrop({
                        kind: 'solid',
                        solidColor: e.target.value,
                      })
                    }
                    className="w-6 h-6 rounded border border-slate-300 cursor-pointer bg-transparent"
                  />
                </label>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {SOLID_BACKDROP_PRESETS.map((preset) => {
                  const selected =
                    backdrop.kind === 'solid' &&
                    backdrop.solidColor.toLowerCase() ===
                      preset.color.toLowerCase();
                  return (
                    <button
                      key={preset.name}
                      type="button"
                      title={preset.name}
                      onClick={() =>
                        onChangeBackdrop({
                          kind: 'solid',
                          solidColor: preset.color,
                        })
                      }
                      className={`group flex flex-col items-center gap-1 p-1.5 rounded-lg border transition-colors cursor-pointer ${
                        selected
                          ? 'border-sky-700 bg-sky-50/60'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <span
                        className="w-full h-7 rounded border border-slate-200"
                        style={{ backgroundColor: preset.color }}
                      />
                      <span className="text-[10px] font-medium text-slate-600 truncate w-full text-center">
                        {preset.name.replace('Pas Foto ', '')}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Gradients */}
            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-slate-700">
                Gradien Studio
              </p>
              <div className="grid grid-cols-3 gap-2">
                {GRADIENT_PRESETS.map((g) => {
                  const selected =
                    backdrop.kind === 'gradient' &&
                    backdrop.gradientId === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() =>
                        onChangeBackdrop({
                          kind: 'gradient',
                          gradientId: g.id,
                        })
                      }
                      className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                        selected
                          ? 'border-sky-700 bg-sky-50/60'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <span
                        className="block w-full h-8 rounded border border-slate-200"
                        style={{ background: g.css }}
                      />
                      <span className="mt-1 block text-[10px] font-medium text-slate-600 truncate text-center">
                        {g.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Backdrop Image + Blur */}
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-700">
                  Gambar Latar Kustom
                </p>
                {backdrop.customImageUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      onChangeBackdrop({
                        kind: 'transparent',
                        customImageUrl: null,
                      })
                    }
                    className="inline-flex items-center gap-1 text-[11px] text-red-600 hover:underline cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    Hapus
                  </button>
                )}
              </div>

              <label className="w-full h-10 px-3 rounded-lg border border-dashed border-slate-300 hover:border-slate-400 text-xs font-medium text-slate-700 flex items-center justify-center gap-2 cursor-pointer transition-colors">
                <Upload className="w-3.5 h-3.5" />
                {backdrop.customImageUrl
                  ? 'Ganti Foto Latar'
                  : 'Unggah Foto Latar Sendiri'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleUploadCustomBackdrop}
                  className="hidden"
                />
              </label>

              {backdrop.kind === 'image' && backdrop.customImageUrl && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-600">Blur Latar (Bokeh)</span>
                    <span className="font-mono tabular-nums text-slate-700">
                      {backdrop.backdropBlur}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={24}
                    value={backdrop.backdropBlur}
                    onChange={(e) =>
                      onChangeBackdrop({ backdropBlur: Number(e.target.value) })
                    }
                    className="w-full accent-sky-700"
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: STUDIO, EDGE REFINEMENT & COLOR GRADING */}
        {tab === 'refine' && (
          <div className="space-y-5 max-h-[540px] overflow-y-auto pr-1">
            {/* Re-run AI Model Quality */}
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800">
                  Kualitas Model AI
                </span>
                <button
                  type="button"
                  onClick={onReprocessAi}
                  disabled={job.status === 'processing'}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-sky-800 hover:underline disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  Proses Ulang
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'isnet_quint8', label: 'Kilat' },
                    { id: 'isnet_fp16', label: 'Seimbang' },
                    { id: 'isnet', label: 'Ultra HD' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onChangeQuality(m.id)}
                    className={`py-1.5 text-xs font-medium rounded-md border cursor-pointer transition-colors ${
                      quality === m.id
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Edge Refinement */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-700">
                  Penyempurnaan Tepi Subjek
                </p>
                <button
                  type="button"
                  onClick={onResetEffects}
                  className="text-[11px] font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  Reset Efek
                </button>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-600">Penghalus Tepi Adaptif</span>
                  <span className="font-mono tabular-nums text-slate-700">
                    {effects.feather}px
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={4}
                  step={1}
                  value={effects.feather}
                  onChange={(e) =>
                    onChangeEffects({ feather: Number(e.target.value) })
                  }
                  className="w-full accent-sky-700"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-600">Geser Tepi (Kikis / Perluas)</span>
                  <span className="font-mono tabular-nums text-slate-700">
                    {effects.edgeShift > 0
                      ? `+${effects.edgeShift}`
                      : effects.edgeShift}
                    px
                  </span>
                </div>
                <input
                  type="range"
                  min={-3}
                  max={3}
                  step={1}
                  value={effects.edgeShift}
                  onChange={(e) =>
                    onChangeEffects({ edgeShift: Number(e.target.value) })
                  }
                  className="w-full accent-sky-700"
                />
              </div>

              <label className="flex items-center justify-between py-1 cursor-pointer">
                <div>
                  <span className="block text-xs font-semibold text-slate-800">
                    Anti-Halo (Dekontaminasi Tepi)
                  </span>
                  <span className="block text-[11px] text-slate-500">
                    Ganti pantulan warna latar pada helai tepi
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={effects.decontaminate}
                  onChange={(e) =>
                    onChangeEffects({ decontaminate: e.target.checked })
                  }
                  className="w-4 h-4 rounded border-slate-300 text-sky-700 focus:ring-sky-700"
                />
              </label>

              <label className="flex items-center justify-between py-1 cursor-pointer">
                <div>
                  <span className="block text-xs font-semibold text-slate-800">
                    Pusatkan Subjek Otomatis
                  </span>
                  <span className="block text-[11px] text-slate-500">
                    Rapikan posisi objek tepat di tengah kanvas
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={effects.autoCenter}
                  onChange={(e) =>
                    onChangeEffects({ autoCenter: e.target.checked })
                  }
                  className="w-4 h-4 rounded border-slate-300 text-sky-700 focus:ring-sky-700"
                />
              </label>
            </div>

            {/* Subject Color Grading */}
            <div className="space-y-3 pt-3 border-t border-slate-100">
              <p className="text-xs font-semibold text-slate-700">
                Pencahayaan & Warna Subjek
              </p>

              {(
                [
                  {
                    key: 'brightness',
                    label: 'Kecerahan',
                    min: -30,
                    max: 30,
                  },
                  { key: 'contrast', label: 'Kontras', min: -30, max: 30 },
                  {
                    key: 'saturation',
                    label: 'Saturasi',
                    min: -40,
                    max: 40,
                  },
                  {
                    key: 'warmth',
                    label: 'Suhu Warna (Warmth)',
                    min: -30,
                    max: 30,
                  },
                ] as const
              ).map((c) => (
                <div key={c.key} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-600">{c.label}</span>
                    <span className="font-mono tabular-nums text-slate-700">
                      {effects[c.key] > 0 ? `+${effects[c.key]}` : effects[c.key]}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={c.min}
                    max={c.max}
                    step={2}
                    value={effects[c.key]}
                    onChange={(e) =>
                      onChangeEffects({ [c.key]: Number(e.target.value) })
                    }
                    className="w-full accent-sky-700"
                  />
                </div>
              ))}
            </div>

            {/* Studio Shadows & Sticker Outline */}
            <div className="space-y-3 pt-3 border-t border-slate-100">
              <p className="text-xs font-semibold text-slate-700">
                Bayangan & Garis Tepi Stiker
              </p>

              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'none', label: 'Tanpa' },
                    { id: 'ground', label: 'Bayangan Lantai' },
                    { id: 'drop', label: 'Drop Shadow' },
                  ] as Array<{ id: ShadowStyle; label: string }>
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() =>
                      onChangeEffects({
                        shadowStyle: s.id,
                        shadowIntensity:
                          s.id !== 'none' && effects.shadowIntensity === 0
                            ? 55
                            : effects.shadowIntensity,
                      })
                    }
                    className={`py-1.5 px-2 text-[11px] font-medium rounded-md border cursor-pointer ${
                      effects.shadowStyle === s.id
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              {effects.shadowStyle !== 'none' && (
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-600">Intensitas Bayangan</span>
                    <span className="font-mono tabular-nums text-slate-700">
                      {effects.shadowIntensity}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    step={5}
                    value={effects.shadowIntensity}
                    onChange={(e) =>
                      onChangeEffects({
                        shadowIntensity: Number(e.target.value),
                      })
                    }
                    className="w-full accent-sky-700"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600">Garis Tepi Stiker (Outline)</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={effects.stickerOutlineColor}
                      onChange={(e) =>
                        onChangeEffects({ stickerOutlineColor: e.target.value })
                      }
                      aria-label="Warna garis stiker"
                      className="w-5 h-5 rounded border border-slate-300 cursor-pointer"
                    />
                    <span className="font-mono tabular-nums text-slate-700">
                      {effects.stickerOutlineWidth}px
                    </span>
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={18}
                  step={1}
                  value={effects.stickerOutlineWidth}
                  onChange={(e) =>
                    onChangeEffects({
                      stickerOutlineWidth: Number(e.target.value),
                    })
                  }
                  className="w-full accent-sky-700"
                />
              </div>
            </div>

            {/* Aspect Ratio & Subject Scale */}
            <div className="space-y-3 pt-3 border-t border-slate-100">
              <p className="text-xs font-semibold text-slate-700">
                Rasio & Ukuran Subjek
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {ASPECT_PRESETS.map((ap) => (
                  <button
                    key={ap.id}
                    type="button"
                    onClick={() => onChangeEffects({ aspectRatio: ap.id })}
                    className={`px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                      effects.aspectRatio === ap.id
                        ? 'border-sky-700 bg-sky-50/60 text-sky-950'
                        : 'border-slate-200 hover:border-slate-300 text-slate-700'
                    }`}
                  >
                    <span className="block text-xs font-semibold">
                      {ap.label}
                    </span>
                    <span className="block text-[10px] text-slate-500 truncate">
                      {ap.hint}
                    </span>
                  </button>
                ))}
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-600">Skala Subjek</span>
                  <span className="font-mono tabular-nums text-slate-700">
                    {Math.round(effects.subjectScale * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={65}
                  max={125}
                  step={5}
                  value={Math.round(effects.subjectScale * 100)}
                  onChange={(e) =>
                    onChangeEffects({
                      subjectScale: Number(e.target.value) / 100,
                    })
                  }
                  className="w-full accent-sky-700"
                />
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: EXPORT */}
        {tab === 'export' && (
          <div className="space-y-4">
            <div>
              <p className="text-xs font-semibold text-slate-700 mb-2">
                Format Berkas Ekspor
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'image/png', label: 'PNG', sub: 'Transparan' },
                    { id: 'image/webp', label: 'WEBP', sub: 'Ringan HD' },
                    { id: 'image/jpeg', label: 'JPG', sub: 'Pas Foto' },
                  ] as const
                ).map((fmt) => (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => setExportFormat(fmt.id)}
                    className={`p-2.5 rounded-lg border text-center transition-colors cursor-pointer ${
                      exportFormat === fmt.id
                        ? 'border-sky-700 bg-sky-50/60 text-sky-950'
                        : 'border-slate-200 hover:border-slate-300 text-slate-700'
                    }`}
                  >
                    <span className="block text-xs font-bold">{fmt.label}</span>
                    <span className="block text-[10px] text-slate-500">
                      {fmt.sub}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {exportFormat !== 'image/png' && (
              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-600">Kualitas Kompresi</span>
                  <span className="font-mono tabular-nums text-slate-700">
                    {exportQuality}%
                  </span>
                </div>
                <input
                  type="range"
                  min={60}
                  max={100}
                  value={exportQuality}
                  onChange={(e) => setExportQuality(Number(e.target.value))}
                  className="w-full accent-sky-700"
                />
              </div>
            )}

            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Dimensi Output</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {outDims.width} × {outDims.height} px
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Biaya / Kredit</span>
                <span className="font-semibold text-emerald-700">
                  Gratis · Tanpa Watermark
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Persistent Primary Export Buttons */}
      <div className="pt-4 border-t border-slate-200 space-y-2.5">
        <button
          type="button"
          onClick={() => void handleDownload()}
          disabled={job.status !== 'done' || isExporting}
          className="w-full py-3 px-4 inline-flex items-center justify-center gap-2 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          {isExporting
            ? 'Menyiapkan Berkas HD...'
            : `Unduh HD (${outDims.width}×${outDims.height})`}
        </button>

        <button
          type="button"
          onClick={() => void handleCopyClipboard()}
          disabled={job.status !== 'done'}
          className="w-full py-2.5 px-4 inline-flex items-center justify-center gap-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
        >
          {copiedClipboard ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-700" />
              Disalin ke Clipboard
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              Salin Gambar ke Clipboard
            </>
          )}
        </button>
      </div>
    </aside>
  );
};
