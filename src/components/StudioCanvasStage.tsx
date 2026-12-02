import React, { useEffect, useRef, useState } from 'react';
import {
  Undo2,
  Redo2,
  RotateCcw,
  SplitSquareHorizontal,
  Eraser,
  Paintbrush,
  Wand2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  CanvasInspectMode,
  CheckerboardTone,
  EditorTool,
  StudioBackdrop,
  StudioEffects,
  StudioJobItem,
  WandMode,
} from '../types/studio';
import {
  applyMagicWand,
  paintBrushStroke,
  renderCompositeCanvas,
  renderMaskInspectionCanvas,
} from '../services/mattingEngine';

interface StudioCanvasStageProps {
  job: StudioJobItem;
  backdrop: StudioBackdrop;
  effects: StudioEffects;
  activeTool: EditorTool;
  onChangeTool: (tool: EditorTool) => void;
  onUpdateMask: (
    nextAlpha: Uint8ClampedArray,
    pushHistory: boolean
  ) => void;
  onUndo: () => void;
  onRedo: () => void;
  onResetMask: () => void;
}

export const StudioCanvasStage: React.FC<StudioCanvasStageProps> = ({
  job,
  backdrop,
  effects,
  activeTool,
  onChangeTool,
  onUpdateMask,
  onUndo,
  onRedo,
  onResetMask,
}) => {
  const compositeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const originalCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageContainerRef = useRef<HTMLDivElement | null>(null);

  const [splitPercent, setSplitPercent] = useState(50);
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);
  const [brushSize, setBrushSize] = useState(28);
  const [brushHardness, setBrushHardness] = useState(0.75);
  const [wandTolerance, setWandTolerance] = useState(36);
  const [wandMode, setWandMode] = useState<WandMode>('erase');
  const [inspectMode, setInspectMode] = useState<CanvasInspectMode>('result');
  const [checkerTone, setCheckerTone] = useState<CheckerboardTone>('light');
  const [zoom, setZoom] = useState<number>(1);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(
    null
  );

  const strokeAlphaRef = useRef<Uint8ClampedArray | null>(null);
  const isPaintingRef = useRef(false);

  // Global Undo / Redo keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          onRedo();
        } else {
          onUndo();
        }
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        onRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onUndo, onRedo]);

  useEffect(() => {
    const canvas = originalCanvasRef.current;
    if (!canvas || !job.originalData) return;
    canvas.width = job.originalData.width;
    canvas.height = job.originalData.height;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.putImageData(job.originalData, 0, 0);
    }
  }, [job.id, job.originalData]);

  useEffect(() => {
    const canvas = compositeCanvasRef.current;
    if (!canvas || !job.originalData || !job.editedAlpha) return;

    if (inspectMode !== 'result') {
      renderMaskInspectionCanvas(
        job.originalData,
        job.editedAlpha,
        inspectMode,
        canvas
      );
      return;
    }

    let cancelled = false;
    const effectiveEffects: StudioEffects =
      activeTool === 'compare'
        ? effects
        : {
            ...effects,
            aspectRatio: 'original',
            autoCenter: false,
            subjectScale: 1,
          };

    void renderCompositeCanvas(
      job.originalData,
      job.editedAlpha,
      backdrop,
      effectiveEffects,
      canvas
    ).then(() => {
      if (cancelled) return;
    });

    return () => {
      cancelled = true;
    };
  }, [job.originalData, job.editedAlpha, backdrop, effects, activeTool, inspectMode]);

  const mapPointerToImageCoords = (
    clientX: number,
    clientY: number
  ): { x: number; y: number } | null => {
    const canvas = compositeCanvasRef.current;
    if (!canvas || !job.originalData) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const x = ((clientX - rect.left) / rect.width) * job.originalData.width;
    const y = ((clientY - rect.top) / rect.height) * job.originalData.height;
    return { x, y };
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (job.status !== 'done' || !job.originalData || !job.editedAlpha) return;

    if (activeTool === 'compare') {
      setIsDraggingSplit(true);
      const rect = e.currentTarget.getBoundingClientRect();
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      setSplitPercent(Math.max(4, Math.min(96, pct)));
      return;
    }

    const pt = mapPointerToImageCoords(e.clientX, e.clientY);
    if (!pt) return;

    if (activeTool === 'wand') {
      const nextAlpha = applyMagicWand(
        job.originalData,
        job.editedAlpha,
        pt.x,
        pt.y,
        wandTolerance,
        wandMode
      );
      onUpdateMask(nextAlpha, true);
      return;
    }

    if (activeTool === 'erase' || activeTool === 'restore') {
      isPaintingRef.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      const working = new Uint8ClampedArray(job.editedAlpha);
      strokeAlphaRef.current = working;

      const rect = compositeCanvasRef.current!.getBoundingClientRect();
      const scaleFactor = job.originalData.width / Math.max(1, rect.width);
      const imgRadius = Math.max(2, (brushSize / 2) * scaleFactor);

      paintBrushStroke(
        working,
        job.originalData.width,
        job.originalData.height,
        pt.x,
        pt.y,
        imgRadius,
        brushHardness,
        activeTool
      );
      onUpdateMask(new Uint8ClampedArray(working), false);
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const stageRect = stageContainerRef.current?.getBoundingClientRect();
    if (stageRect) {
      setCursorPos({
        x: e.clientX - stageRect.left,
        y: e.clientY - stageRect.top,
      });
    }

    if (activeTool === 'compare' && isDraggingSplit) {
      const rect = e.currentTarget.getBoundingClientRect();
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      setSplitPercent(Math.max(4, Math.min(96, pct)));
      return;
    }

    if (
      !isPaintingRef.current ||
      !strokeAlphaRef.current ||
      !job.originalData ||
      (activeTool !== 'erase' && activeTool !== 'restore')
    ) {
      return;
    }

    const pt = mapPointerToImageCoords(e.clientX, e.clientY);
    if (!pt) return;
    const rect = compositeCanvasRef.current!.getBoundingClientRect();
    const scaleFactor = job.originalData.width / Math.max(1, rect.width);
    const imgRadius = Math.max(2, (brushSize / 2) * scaleFactor);

    paintBrushStroke(
      strokeAlphaRef.current,
      job.originalData.width,
      job.originalData.height,
      pt.x,
      pt.y,
      imgRadius,
      brushHardness,
      activeTool
    );
    onUpdateMask(new Uint8ClampedArray(strokeAlphaRef.current), false);
  };

  const handleCanvasPointerUp = () => {
    if (isDraggingSplit) setIsDraggingSplit(false);
    if (isPaintingRef.current && strokeAlphaRef.current) {
      isPaintingRef.current = false;
      onUpdateMask(strokeAlphaRef.current, true);
      strokeAlphaRef.current = null;
    }
  };

  return (
    <div className="flex flex-col space-y-3">
      {/* Studio Tool Control Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Alat penyunting masker"
          className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg overflow-x-auto"
        >
          {(
            [
              {
                id: 'compare',
                label: 'Bandingkan',
                icon: SplitSquareHorizontal,
              },
              { id: 'erase', label: 'Kuas Hapus', icon: Eraser },
              { id: 'restore', label: 'Kuas Pulihkan', icon: Paintbrush },
              { id: 'wand', label: 'Magic Wand', icon: Wand2 },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = activeTool === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onChangeTool(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Mask Inspection Mode */}
          <div className="flex items-center p-1 bg-slate-100 border border-slate-200 rounded-lg">
            {(
              [
                { id: 'result', label: 'Hasil' },
                { id: 'rubylith', label: 'Overlay' },
                { id: 'matte', label: 'Alpha' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setInspectMode(m.id)}
                className={`px-2 py-1 text-[11px] font-medium rounded transition-colors cursor-pointer ${
                  inspectMode === m.id
                    ? 'bg-white text-slate-900 shadow-xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="flex items-center border border-slate-200 rounded-lg overflow-hidden bg-white">
            <button
              type="button"
              onClick={onUndo}
              disabled={job.undoStack.length === 0}
              title="Urungkan (Ctrl+Z)"
              className="p-2 text-slate-700 hover:bg-slate-50 disabled:opacity-35 cursor-pointer"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={job.redoStack.length === 0}
              title="Ulangi (Ctrl+Shift+Z)"
              className="p-2 text-slate-700 hover:bg-slate-50 border-l border-slate-200 disabled:opacity-35 cursor-pointer"
            >
              <Redo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onResetMask}
              disabled={!job.baseAlpha}
              title="Kembalikan potongan AI awal"
              className="p-2 text-slate-700 hover:bg-slate-50 border-l border-slate-200 disabled:opacity-35 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center border border-slate-200 rounded-lg overflow-hidden bg-white">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.25).toFixed(2)))}
              title="Perkecil tampilan"
              className="p-2 text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="px-2 text-xs font-mono tabular-nums text-slate-700">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.5, +(z + 0.25).toFixed(2)))}
              title="Perbesar tampilan"
              className="p-2 text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Contextual Brush / Wand Sub-toolbar */}
      {(activeTool === 'erase' || activeTool === 'restore') && (
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center gap-6 text-xs">
          <div className="flex items-center gap-3 flex-1 min-w-[180px]">
            <span className="font-semibold text-slate-700 whitespace-nowrap">
              Ukuran Kuas
            </span>
            <input
              type="range"
              min={6}
              max={80}
              value={brushSize}
              onChange={(e) => setBrushSize(Number(e.target.value))}
              className="flex-1 accent-sky-700"
            />
            <span className="font-mono tabular-nums text-slate-600 w-10 text-right">
              {brushSize}px
            </span>
          </div>

          <div className="flex items-center gap-3 flex-1 min-w-[180px]">
            <span className="font-semibold text-slate-700 whitespace-nowrap">
              Kekerasan Tepi
            </span>
            <input
              type="range"
              min={10}
              max={95}
              value={Math.round(brushHardness * 100)}
              onChange={(e) => setBrushHardness(Number(e.target.value) / 100)}
              className="flex-1 accent-sky-700"
            />
            <span className="font-mono tabular-nums text-slate-600 w-10 text-right">
              {Math.round(brushHardness * 100)}%
            </span>
          </div>
        </div>
      )}

      {activeTool === 'wand' && (
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-700">Aksi Klik:</span>
            <div className="flex items-center p-0.5 bg-slate-100 rounded-md border border-slate-200">
              <button
                type="button"
                onClick={() => setWandMode('erase')}
                className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer ${
                  wandMode === 'erase'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                Hapus Area
              </button>
              <button
                type="button"
                onClick={() => setWandMode('restore')}
                className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer ${
                  wandMode === 'restore'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                Pulihkan Area
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3 min-w-[210px]">
            <span className="font-semibold text-slate-700 whitespace-nowrap">
              Toleransi Warna
            </span>
            <input
              type="range"
              min={10}
              max={90}
              value={wandTolerance}
              onChange={(e) => setWandTolerance(Number(e.target.value))}
              className="flex-1 accent-sky-700"
            />
            <span className="font-mono tabular-nums text-slate-600 w-8 text-right">
              {wandTolerance}
            </span>
          </div>
        </div>
      )}

      {/* Main Canvas Stage */}
      <div className="relative bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden flex items-center justify-center min-h-[420px] sm:min-h-[540px] p-4 sm:p-8 overflow-auto">
        {/* Checkerboard Grid Contrast Toggle */}
        <div className="absolute top-3 right-3 z-10 flex items-center gap-1 p-1 bg-slate-900/90 border border-slate-700 rounded-lg text-[11px]">
          <button
            type="button"
            onClick={() => setCheckerTone('light')}
            className={`px-2 py-0.5 rounded font-medium cursor-pointer ${
              checkerTone === 'light'
                ? 'bg-white text-slate-900'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Grid Terang
          </button>
          <button
            type="button"
            onClick={() => setCheckerTone('dark')}
            className={`px-2 py-0.5 rounded font-medium cursor-pointer ${
              checkerTone === 'dark'
                ? 'bg-slate-700 text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Grid Gelap
          </button>
        </div>

        <div
          ref={stageContainerRef}
          onPointerDown={handleCanvasPointerDown}
          onPointerMove={handleCanvasPointerMove}
          onPointerUp={handleCanvasPointerUp}
          onPointerLeave={() => {
            setCursorPos(null);
            handleCanvasPointerUp();
          }}
          style={{
            transform: `scale(${zoom})`,
            transformOrigin: 'center center',
          }}
          className={`relative inline-flex items-center justify-center select-none touch-none transition-transform duration-150 ${
            activeTool === 'compare'
              ? 'cursor-ew-resize'
              : activeTool === 'wand'
                ? 'cursor-crosshair'
                : 'cursor-none'
          }`}
        >
          <div
            className={`relative rounded-lg overflow-hidden shadow-xl max-w-full ${
              checkerTone === 'dark'
                ? 'alpha-checkerboard-dark'
                : 'alpha-checkerboard'
            }`}
          >
            <canvas
              ref={compositeCanvasRef}
              className="block max-h-[520px] max-w-full w-auto h-auto object-contain"
            />

            {/* Original Image Overlay Clipped for Compare Mode */}
            <div
              className={`absolute inset-0 overflow-hidden pointer-events-none ${
                activeTool === 'compare' &&
                inspectMode === 'result' &&
                job.status === 'done'
                  ? 'block'
                  : 'hidden'
              }`}
              style={{
                clipPath: `inset(0 ${100 - splitPercent}% 0 0)`,
              }}
            >
              <canvas
                ref={originalCanvasRef}
                className="block w-full h-full object-contain"
              />
            </div>

            {/* Split Divider Line */}
            {activeTool === 'compare' &&
              inspectMode === 'result' &&
              job.status === 'done' && (
                <div
                  aria-hidden="true"
                  className="absolute inset-y-0 w-0.5 bg-white shadow-[0_0_8px_rgba(0,0,0,0.6)] pointer-events-none"
                  style={{ left: `${splitPercent}%` }}
                >
                  <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-7 h-7 rounded-full bg-white text-slate-900 border border-slate-300 shadow-md flex items-center justify-center text-[10px] font-bold">
                    ⇄
                  </div>
                </div>
              )}
          </div>

          {(activeTool === 'erase' || activeTool === 'restore') &&
            cursorPos &&
            job.status === 'done' && (
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute rounded-full border-2 ${
                  activeTool === 'erase'
                    ? 'border-red-500 bg-red-500/15'
                    : 'border-emerald-500 bg-emerald-500/15'
                }`}
                style={{
                  width: brushSize,
                  height: brushSize,
                  left: cursorPos.x - brushSize / 2,
                  top: cursorPos.y - brushSize / 2,
                }}
              />
            )}
        </div>

        {job.status === 'processing' && (
          <div className="absolute inset-0 z-20 bg-slate-950/75 backdrop-blur-xs flex flex-col items-center justify-center p-6 text-center text-white">
            <p className="text-3xl font-bold font-mono tabular-nums">
              {job.progressPercent}%
            </p>
            <p className="mt-2 text-sm font-medium text-slate-200">
              {job.progressLabel || 'Memproses gambar...'}
            </p>
            <div className="mt-4 w-56 h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-sky-500 transition-all duration-200"
                style={{ width: `${job.progressPercent}%` }}
              />
            </div>
          </div>
        )}

        {job.status === 'error' && (
          <div className="absolute inset-0 z-20 bg-slate-950/85 flex flex-col items-center justify-center p-6 text-center text-white">
            <p className="text-sm font-semibold text-red-400">
              Gagal memproses gambar
            </p>
            <p className="mt-1 text-xs text-slate-300 max-w-sm">
              {job.errorMessage}
            </p>
          </div>
        )}
      </div>

      {/* Stage Metadata Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 px-1">
        <div className="flex items-center gap-2">
          <span className="font-medium text-slate-800 truncate max-w-[220px]">
            {job.name}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            {job.width} × {job.height} px
          </span>
          {job.processingMs !== undefined && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {(job.processingMs / 1000).toFixed(2)} dtk
              </span>
            </>
          )}
        </div>

        <span>
          {job.engineUsed === 'neural-ai'
            ? 'Mesin: AI Neural ISNet · Dekontaminasi Tepi Aktif'
            : job.engineUsed === 'adaptive-fallback'
              ? 'Mesin: Pemisahan Adaptif · Gunakan Kuas / Magic Wand'
              : 'Menyiapkan...'}
        </span>
      </div>
    </div>
  );
};
