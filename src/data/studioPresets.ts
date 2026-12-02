import {
  AspectPresetId,
  GradientPreset,
  StudioBackdrop,
  StudioEffects,
  WorkflowPresetId,
} from '../types/studio';

export const DEMO_PHOTOS = [
  {
    id: 'portrait',
    title: 'Potret Studio',
    subtitle: 'Rambut & tepi halus · 4:3',
    url: '/src/assets/images/demo_portrait_studio_1796194515890.jpg',
  },
  {
    id: 'sneaker',
    title: 'Produk Sepatu',
    subtitle: 'Katalog UMKM · 4:3',
    url: '/src/assets/images/demo_sneaker_product_1796194517781.jpg',
  },
  {
    id: 'coffee',
    title: 'Botol Kaca Kopi',
    subtitle: 'Refleksi & latar kafe · 4:3',
    url: '/src/assets/images/demo_coffee_bottle_1796194516940.jpg',
  },
] as const;

export const SOLID_BACKDROP_PRESETS = [
  { name: 'Pas Foto Merah', color: '#DB1514' },
  { name: 'Pas Foto Biru', color: '#0047AB' },
  { name: 'Putih Katalog', color: '#FFFFFF' },
  { name: 'Abu Studio', color: '#F1F5F9' },
  { name: 'Hitam Matte', color: '#0F172A' },
  { name: 'Krem Hangat', color: '#F5EFE6' },
  { name: 'Teal Studio', color: '#0F766E' },
  { name: 'Sky Soft', color: '#E0F2FE' },
];

export const GRADIENT_PRESETS: GradientPreset[] = [
  {
    id: 'studio-daylight',
    name: 'Studio Terang',
    css: 'linear-gradient(135deg, #f8fafc 0%, #cbd5e1 100%)',
    stops: ['#f8fafc', '#cbd5e1'],
    angleDeg: 135,
  },
  {
    id: 'obsidian-depth',
    name: 'Obsidian Gelap',
    css: 'linear-gradient(145deg, #1e293b 0%, #090d16 100%)',
    stops: ['#1e293b', '#090d16'],
    angleDeg: 145,
  },
  {
    id: 'azure-mist',
    name: 'Langit Biru',
    css: 'linear-gradient(135deg, #e0f2fe 0%, #7dd3fc 100%)',
    stops: ['#e0f2fe', '#7dd3fc'],
    angleDeg: 135,
  },
  {
    id: 'emerald-editorial',
    name: 'Zamrud Halus',
    css: 'linear-gradient(135deg, #064e3b 0%, #0f766e 100%)',
    stops: ['#064e3b', '#0f766e'],
    angleDeg: 135,
  },
  {
    id: 'warm-amber',
    name: 'Senja Hangat',
    css: 'linear-gradient(135deg, #fef3c7 0%, #f59e0b 100%)',
    stops: ['#fef3c7', '#f59e0b'],
    angleDeg: 135,
  },
  {
    id: 'rose-studio',
    name: 'Merah Korporat',
    css: 'linear-gradient(135deg, #991b1b 0%, #dc2626 100%)',
    stops: ['#991b1b', '#dc2626'],
    angleDeg: 135,
  },
];

export const ASPECT_PRESETS: Array<{
  id: AspectPresetId;
  label: string;
  hint: string;
}> = [
  { id: 'original', label: 'Asli (HD)', hint: 'Resolusi penuh asli' },
  { id: '1:1', label: '1:1 Katalog', hint: 'Shopee / Tokopedia' },
  { id: '3:4', label: '3:4 Pas Foto', hint: 'Pas Foto / CPNS / CV' },
  { id: '9:16', label: '9:16 Story', hint: 'Reels / TikTok / Status' },
  { id: '16:9', label: '16:9 Banner', hint: 'YouTube / Presentasi' },
];

export const WORKFLOW_PRESETS: Array<{
  id: WorkflowPresetId;
  title: string;
  description: string;
  backdrop: Partial<StudioBackdrop>;
  effects: Partial<StudioEffects>;
}> = [
  {
    id: 'catalog',
    title: 'Katalog E-Commerce 1:1',
    description: 'Latar putih bersih, posisi terpusat otomatis, dan bayangan lantai natural.',
    backdrop: { kind: 'solid', solidColor: '#FFFFFF' },
    effects: {
      aspectRatio: '1:1',
      autoCenter: true,
      subjectScale: 0.88,
      shadowStyle: 'ground',
      shadowIntensity: 55,
      stickerOutlineWidth: 0,
    },
  },
  {
    id: 'pasfoto-red',
    title: 'Pas Foto Merah 3×4',
    description: 'Latar merah resmi Indonesia (#DB1514) dengan perataan tepi rapi.',
    backdrop: { kind: 'solid', solidColor: '#DB1514' },
    effects: {
      aspectRatio: '3:4',
      autoCenter: true,
      subjectScale: 1,
      shadowStyle: 'none',
      stickerOutlineWidth: 0,
    },
  },
  {
    id: 'pasfoto-blue',
    title: 'Pas Foto Biru 3×4',
    description: 'Latar biru resmi (#0047AB) siap cetak atau unggah portal lamaran.',
    backdrop: { kind: 'solid', solidColor: '#0047AB' },
    effects: {
      aspectRatio: '3:4',
      autoCenter: true,
      subjectScale: 1,
      shadowStyle: 'none',
      stickerOutlineWidth: 0,
    },
  },
  {
    id: 'sticker',
    title: 'Stiker & Thumbnail',
    description: 'Transparan dengan garis tepi putih tegas dan bayangan lembut.',
    backdrop: { kind: 'transparent' },
    effects: {
      aspectRatio: 'original',
      autoCenter: false,
      subjectScale: 0.94,
      shadowStyle: 'drop',
      shadowIntensity: 45,
      stickerOutlineWidth: 10,
      stickerOutlineColor: '#FFFFFF',
    },
  },
];
