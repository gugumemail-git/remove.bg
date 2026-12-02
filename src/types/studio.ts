export type AiModelQuality = 'isnet_quint8' | 'isnet_fp16' | 'isnet';

export type EditorTool = 'compare' | 'erase' | 'restore' | 'wand';

export type WandMode = 'erase' | 'restore';

export type CanvasInspectMode = 'result' | 'rubylith' | 'matte';

export type CheckerboardTone = 'light' | 'dark';

export type BackgroundKind = 'transparent' | 'solid' | 'gradient' | 'image';

export type ExportFormat = 'image/png' | 'image/webp' | 'image/jpeg';

export type AspectPresetId = 'original' | '1:1' | '3:4' | '9:16' | '16:9';

export type ShadowStyle = 'none' | 'drop' | 'ground';

export type WorkflowPresetId = 'default' | 'pasfoto-red' | 'pasfoto-blue' | 'catalog' | 'sticker';

export interface StudioBackdrop {
  kind: BackgroundKind;
  solidColor: string;
  gradientId: string;
  customImageUrl: string | null;
  backdropBlur: number;
}

export interface StudioEffects {
  feather: number; // 0 to 6 px (color-guided edge refinement)
  edgeShift: number; // -3 to +3 px
  decontaminate: boolean; // interior foreground color replacement
  autoCenter: boolean; // optical bounding-box centering
  shadowStyle: ShadowStyle;
  shadowIntensity: number; // 0 to 100
  stickerOutlineWidth: number; // 0 to 18 px
  stickerOutlineColor: string;
  subjectScale: number; // 0.65 to 1.25
  aspectRatio: AspectPresetId;
  brightness: number; // -30 to +30
  contrast: number; // -30 to +30
  saturation: number; // -40 to +40
  warmth: number; // -30 to +30
}

export interface StudioJobItem {
  id: string;
  name: string;
  sourceUrl: string;
  width: number;
  height: number;
  status: 'pending' | 'processing' | 'done' | 'error';
  engineUsed?: 'neural-ai' | 'adaptive-fallback';
  progressPercent: number;
  progressLabel: string;
  processingMs?: number;
  errorMessage?: string;
  originalData: ImageData | null;
  baseAlpha: Uint8ClampedArray | null;
  editedAlpha: Uint8ClampedArray | null;
  undoStack: Uint8ClampedArray[];
  redoStack: Uint8ClampedArray[];
}

export interface GradientPreset {
  id: string;
  name: string;
  css: string;
  stops: [string, string];
  angleDeg: number;
}
