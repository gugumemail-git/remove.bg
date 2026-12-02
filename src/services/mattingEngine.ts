import {
  AiModelQuality,
  AspectPresetId,
  CanvasInspectMode,
  StudioBackdrop,
  StudioEffects,
} from '../types/studio';
import { GRADIENT_PRESETS } from '../data/studioPresets';

export interface LoadedImagePixels {
  width: number;
  height: number;
  imageData: ImageData;
  sourceBlob: Blob;
}

export async function loadImageFromUrl(url: string): Promise<LoadedImagePixels> {
  const res = await fetch(url);
  const blob = await res.blob();
  return loadImageFromBlob(blob);
}

export async function loadImageFromBlob(blob: Blob): Promise<LoadedImagePixels> {
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal memuat berkas gambar.'));
      el.src = objectUrl;
    });

    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Konteks Canvas 2D tidak tersedia.');

    ctx.drawImage(img, 0, 0, width, height);
    const imageData = ctx.getImageData(0, 0, width, height);

    return { width, height, imageData, sourceBlob: blob };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function translateProgressKey(key: string): string {
  if (key.includes('fetch')) return 'Memuat model neural AI...';
  if (key.includes('compute') || key.includes('inference')) {
    return 'Memisahkan subjek & latar belakang...';
  }
  return 'Menyempurnakan tepi objek...';
}

/**
 * Primary Neural AI Background Removal via @imgly/background-removal (ISNet ONNX).
 * Falls back cleanly to adaptive border-sampled matting if CDN model weights are unreachable.
 */
export async function extractAlphaMask(
  sourceBlob: Blob,
  originalData: ImageData,
  quality: AiModelQuality,
  onProgress: (percent: number, label: string) => void
): Promise<{
  alpha: Uint8ClampedArray;
  engineUsed: 'neural-ai' | 'adaptive-fallback';
}> {
  const { width, height } = originalData;

  try {
    onProgress(8, 'Menginisialisasi mesin AI neural...');
    const { removeBackground } = await import('@imgly/background-removal');

    const resultBlob = await removeBackground(sourceBlob, {
      model: quality,
      output: {
        format: 'image/png',
        quality: 1,
      },
      progress: (key, current, total) => {
        if (total > 0) {
          const pct = Math.min(94, Math.max(10, Math.round((current / total) * 85) + 10));
          onProgress(pct, translateProgressKey(key));
        }
      },
    });

    onProgress(96, 'Mengekstrak saluran alpha resolusi penuh...');
    const resultPixels = await loadImageFromBlob(resultBlob);

    const alpha = new Uint8ClampedArray(width * height);
    if (resultPixels.width === width && resultPixels.height === height) {
      const data = resultPixels.imageData.data;
      for (let i = 0; i < alpha.length; i++) {
        alpha[i] = data[i * 4 + 3];
      }
    } else {
      const tmpCanvas = document.createElement('canvas');
      tmpCanvas.width = resultPixels.width;
      tmpCanvas.height = resultPixels.height;
      tmpCanvas.getContext('2d')!.putImageData(resultPixels.imageData, 0, 0);

      const scaledCanvas = document.createElement('canvas');
      scaledCanvas.width = width;
      scaledCanvas.height = height;
      const scaledCtx = scaledCanvas.getContext('2d')!;
      scaledCtx.drawImage(tmpCanvas, 0, 0, width, height);
      const scaledData = scaledCtx.getImageData(0, 0, width, height).data;
      for (let i = 0; i < alpha.length; i++) {
        alpha[i] = scaledData[i * 4 + 3];
      }
    }

    onProgress(100, 'Selesai');
    return { alpha, engineUsed: 'neural-ai' };
  } catch (err) {
    console.warn('Neural AI fallback triggered:', err);
    onProgress(65, 'Menjalankan pemisahan adaptif lokal...');
    const fallbackAlpha = computeAdaptiveBorderMatte(originalData);
    onProgress(100, 'Selesai (Mode Adaptif)');
    return { alpha: fallbackAlpha, engineUsed: 'adaptive-fallback' };
  }
}

/**
 * Fallback local matting: samples outer border colors & flood-fills exterior background.
 */
function computeAdaptiveBorderMatte(imageData: ImageData): Uint8ClampedArray {
  const { width, height, data } = imageData;
  const total = width * height;
  const alpha = new Uint8ClampedArray(total);
  alpha.fill(255);

  const samples: Array<[number, number, number]> = [];
  const stepX = Math.max(1, Math.floor(width / 24));
  const stepY = Math.max(1, Math.floor(height / 24));

  for (let x = 0; x < width; x += stepX) {
    const topIdx = x * 4;
    const botIdx = ((height - 1) * width + x) * 4;
    samples.push([data[topIdx], data[topIdx + 1], data[topIdx + 2]]);
    samples.push([data[botIdx], data[botIdx + 1], data[botIdx + 2]]);
  }
  for (let y = 0; y < height; y += stepY) {
    const leftIdx = y * width * 4;
    const rightIdx = (y * width + (width - 1)) * 4;
    samples.push([data[leftIdx], data[leftIdx + 1], data[leftIdx + 2]]);
    samples.push([data[rightIdx], data[rightIdx + 1], data[rightIdx + 2]]);
  }

  let avgR = 0;
  let avgG = 0;
  let avgB = 0;
  for (const s of samples) {
    avgR += s[0];
    avgG += s[1];
    avgB += s[2];
  }
  avgR /= samples.length;
  avgG /= samples.length;
  avgB /= samples.length;

  const thresholdLow = 34;
  const thresholdHigh = 68;

  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const tryEnqueue = (x: number, y: number) => {
    const p = y * width + x;
    if (visited[p]) return;
    const i = p * 4;
    const dist = Math.hypot(
      data[i] - avgR,
      data[i + 1] - avgG,
      data[i + 2] - avgB
    );
    if (dist < thresholdHigh) {
      visited[p] = 1;
      queue[tail++] = p;
    }
  };

  for (let x = 0; x < width; x++) {
    tryEnqueue(x, 0);
    tryEnqueue(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    tryEnqueue(0, y);
    tryEnqueue(width - 1, y);
  }

  while (head < tail) {
    const p = queue[head++];
    const i = p * 4;
    const dist = Math.hypot(
      data[i] - avgR,
      data[i + 1] - avgG,
      data[i + 2] - avgB
    );
    if (dist <= thresholdLow) {
      alpha[p] = 0;
    } else {
      const t = (dist - thresholdLow) / (thresholdHigh - thresholdLow);
      alpha[p] = Math.round(Math.min(1, Math.max(0, t)) * 255);
    }

    const px = p % width;
    const py = (p - px) / width;
    if (px > 0) tryEnqueue(px - 1, py);
    if (px < width - 1) tryEnqueue(px + 1, py);
    if (py > 0) tryEnqueue(px, py - 1);
    if (py < height - 1) tryEnqueue(px, py + 1);
  }

  return alpha;
}

/**
 * Interactive Magic Wand flood-fill on alpha mask at clicked pixel (cx, cy).
 */
export function applyMagicWand(
  imageData: ImageData,
  currentAlpha: Uint8ClampedArray,
  cx: number,
  cy: number,
  tolerance = 38,
  mode: 'erase' | 'restore' = 'erase'
): Uint8ClampedArray {
  const { width, height, data } = imageData;
  const x0 = Math.max(0, Math.min(width - 1, Math.round(cx)));
  const y0 = Math.max(0, Math.min(height - 1, Math.round(cy)));
  const startP = y0 * width + x0;
  const targetR = data[startP * 4];
  const targetG = data[startP * 4 + 1];
  const targetB = data[startP * 4 + 2];

  const nextAlpha = new Uint8ClampedArray(currentAlpha);
  const visited = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let head = 0;
  let tail = 0;

  visited[startP] = 1;
  queue[tail++] = startP;

  while (head < tail) {
    const p = queue[head++];
    const i = p * 4;
    const dist = Math.hypot(
      data[i] - targetR,
      data[i + 1] - targetG,
      data[i + 2] - targetB
    );
    if (dist <= tolerance) {
      nextAlpha[p] = mode === 'erase' ? 0 : 255;

      const px = p % width;
      const py = (p - px) / width;
      if (px > 0 && !visited[p - 1]) {
        visited[p - 1] = 1;
        queue[tail++] = p - 1;
      }
      if (px < width - 1 && !visited[p + 1]) {
        visited[p + 1] = 1;
        queue[tail++] = p + 1;
      }
      if (py > 0 && !visited[p - width]) {
        visited[p - width] = 1;
        queue[tail++] = p - width;
      }
      if (py < height - 1 && !visited[p + width]) {
        visited[p + width] = 1;
        queue[tail++] = p + width;
      }
    }
  }

  return nextAlpha;
}

/**
 * Paint circular brush stroke directly onto an alpha mask copy.
 */
export function paintBrushStroke(
  alpha: Uint8ClampedArray,
  width: number,
  height: number,
  cx: number,
  cy: number,
  radius: number,
  hardness: number,
  mode: 'erase' | 'restore'
): void {
  const minX = Math.max(0, Math.floor(cx - radius));
  const maxX = Math.min(width - 1, Math.ceil(cx + radius));
  const minY = Math.max(0, Math.floor(cy - radius));
  const maxY = Math.min(height - 1, Math.ceil(cy + radius));
  const hardRatio = Math.max(0.05, Math.min(0.99, hardness));

  for (let y = minY; y <= maxY; y++) {
    const dy = y - cy;
    for (let x = minX; x <= maxX; x++) {
      const dx = x - cx;
      const dist = Math.hypot(dx, dy);
      if (dist > radius) continue;

      const norm = dist / radius;
      let strength = 1;
      if (norm > hardRatio) {
        strength = 1 - (norm - hardRatio) / (1 - hardRatio);
      }
      const idx = y * width + x;
      const current = alpha[idx];
      const target = mode === 'erase' ? 0 : 255;
      alpha[idx] = Math.round(current + (target - current) * strength);
    }
  }
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

/**
 * Computes color-guided bilateral alpha refinement, interior foreground edge color replacement,
 * and studio subject color grading (brightness, contrast, saturation, warmth).
 */
function buildProcessedSubjectCanvas(
  originalData: ImageData,
  alphaMask: Uint8ClampedArray,
  effects: StudioEffects
): {
  canvas: HTMLCanvasElement;
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
} {
  const { width, height, data } = originalData;
  let workingAlpha = new Uint8ClampedArray(alphaMask);

  // 1. Morphological edge shift (-3..+3)
  if (effects.edgeShift !== 0) {
    const steps = Math.abs(Math.round(effects.edgeShift));
    const isErode = effects.edgeShift < 0;
    for (let s = 0; s < steps; s++) {
      const next = new Uint8ClampedArray(workingAlpha);
      for (let y = 1; y < height - 1; y++) {
        for (let x = 1; x < width - 1; x++) {
          const p = y * width + x;
          let extreme = workingAlpha[p];
          const n1 = workingAlpha[p - 1];
          const n2 = workingAlpha[p + 1];
          const n3 = workingAlpha[p - width];
          const n4 = workingAlpha[p + width];
          extreme = isErode
            ? Math.min(extreme, n1, n2, n3, n4)
            : Math.max(extreme, n1, n2, n3, n4);
          next[p] = extreme;
        }
      }
      workingAlpha = next;
    }
  }

  // 2. Color-Guided Joint Bilateral Alpha Smoothing on transition band
  if (effects.feather > 0) {
    const r = Math.min(4, Math.max(1, Math.round(effects.feather)));
    const next = new Uint8ClampedArray(workingAlpha);
    const invSigmaColorSq = 1 / (2 * 34 * 34);

    for (let y = r; y < height - r; y++) {
      for (let x = r; x < width - r; x++) {
        const p = y * width + x;
        const aCenter = workingAlpha[p];
        // Only refine transition band pixels & immediate border for speed + crispness
        if (aCenter === 0 || aCenter === 255) {
          const hasNeighborDiff =
            workingAlpha[p - 1] !== aCenter ||
            workingAlpha[p + 1] !== aCenter ||
            workingAlpha[p - width] !== aCenter ||
            workingAlpha[p + width] !== aCenter;
          if (!hasNeighborDiff) continue;
        }

        const cIdx = p * 4;
        const cr = data[cIdx];
        const cg = data[cIdx + 1];
        const cb = data[cIdx + 2];

        let weightSum = 0;
        let alphaSum = 0;

        for (let dy = -r; dy <= r; dy++) {
          const ny = y + dy;
          for (let dx = -r; dx <= r; dx++) {
            const nx = x + dx;
            const np = ny * width + nx;
            const nIdx = np * 4;
            const dr = data[nIdx] - cr;
            const dg = data[nIdx + 1] - cg;
            const db = data[nIdx + 2] - cb;
            const colorDistSq = dr * dr + dg * dg + db * db;
            const w = Math.exp(-colorDistSq * invSigmaColorSq);
            weightSum += w;
            alphaSum += workingAlpha[np] * w;
          }
        }
        if (weightSum > 0) {
          next[p] = Math.round(alphaSum / weightSum);
        }
      }
    }
    workingAlpha = next;
  }

  const subjectCanvas = document.createElement('canvas');
  subjectCanvas.width = width;
  subjectCanvas.height = height;
  const ctx = subjectCanvas.getContext('2d')!;
  const outImage = ctx.createImageData(width, height);
  const outData = outImage.data;

  const hasColorGrading =
    effects.brightness !== 0 ||
    effects.contrast !== 0 ||
    effects.saturation !== 0 ||
    effects.warmth !== 0;

  const contrastFactor =
    (259 * (effects.contrast * 2.55 + 255)) /
    (255 * (259 - effects.contrast * 2.55));
  const satFactor = 1 + effects.saturation / 100;
  const brightOffset = effects.brightness * 2.2;
  const warmthOffset = effects.warmth * 1.4;

  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const p = i * 4;
      const a = workingAlpha[i];

      if (a > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }

      let r = data[p];
      let g = data[p + 1];
      let b = data[p + 2];

      // 3. Interior-Sampled Foreground Edge Color Replacement (Anti-Halo)
      if (effects.decontaminate && a > 8 && a < 235) {
        let fgR = 0;
        let fgG = 0;
        let fgB = 0;
        let fgWeight = 0;

        for (let dy = -3; dy <= 3; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= height) continue;
          for (let dx = -3; dx <= 3; dx++) {
            const nx = x + dx;
            if (nx < 0 || nx >= width) continue;
            const np = ny * width + nx;
            if (workingAlpha[np] >= 240) {
              const nIdx = np * 4;
              const distWeight = 1 / (1 + dx * dx + dy * dy);
              fgR += data[nIdx] * distWeight;
              fgG += data[nIdx + 1] * distWeight;
              fgB += data[nIdx + 2] * distWeight;
              fgWeight += distWeight;
            }
          }
        }

        if (fgWeight > 0) {
          const pureR = fgR / fgWeight;
          const pureG = fgG / fgWeight;
          const pureB = fgB / fgWeight;
          const blend = Math.min(1, ((235 - a) / 225) * 0.88);
          r = r + (pureR - r) * blend;
          g = g + (pureG - g) * blend;
          b = b + (pureB - b) * blend;
        }
      }

      // 4. Studio Subject Color Grading
      if (hasColorGrading && a > 0) {
        r += brightOffset + warmthOffset;
        g += brightOffset;
        b += brightOffset - warmthOffset;

        if (effects.contrast !== 0) {
          r = contrastFactor * (r - 128) + 128;
          g = contrastFactor * (g - 128) + 128;
          b = contrastFactor * (b - 128) + 128;
        }

        if (effects.saturation !== 0) {
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          r = lum + (r - lum) * satFactor;
          g = lum + (g - lum) * satFactor;
          b = lum + (b - lum) * satFactor;
        }
      }

      outData[p] = clampByte(r);
      outData[p + 1] = clampByte(g);
      outData[p + 2] = clampByte(b);
      outData[p + 3] = a;
    }
  }

  ctx.putImageData(outImage, 0, 0);

  if (maxX < minX || maxY < minY) {
    return {
      canvas: subjectCanvas,
      bounds: { minX: 0, minY: 0, maxX: width - 1, maxY: height - 1 },
    };
  }

  return {
    canvas: subjectCanvas,
    bounds: { minX, minY, maxX, maxY },
  };
}

export function getTargetDimensions(
  srcWidth: number,
  srcHeight: number,
  aspect: AspectPresetId
): { width: number; height: number } {
  if (aspect === 'original') return { width: srcWidth, height: srcHeight };
  const base = Math.max(srcWidth, srcHeight, 1080);
  if (aspect === '1:1') {
    const s = Math.min(2048, base);
    return { width: s, height: s };
  }
  if (aspect === '3:4') {
    const h = Math.min(2000, Math.max(1200, base));
    return { width: Math.round((h * 3) / 4), height: h };
  }
  if (aspect === '9:16') {
    const h = Math.min(2160, Math.max(1440, base));
    return { width: Math.round((h * 9) / 16), height: h };
  }
  const w = Math.min(2160, Math.max(1440, base));
  return { width: w, height: Math.round((w * 9) / 16) };
}

/**
 * Renders Mask Inspection modes ('rubylith' overlay or 'matte' B&W alpha).
 */
export function renderMaskInspectionCanvas(
  originalData: ImageData,
  alphaMask: Uint8ClampedArray,
  mode: Exclude<CanvasInspectMode, 'result'>,
  targetCanvas: HTMLCanvasElement
): void {
  const { width, height, data } = originalData;
  targetCanvas.width = width;
  targetCanvas.height = height;
  const ctx = targetCanvas.getContext('2d')!;
  const out = ctx.createImageData(width, height);
  const outData = out.data;

  for (let i = 0; i < alphaMask.length; i++) {
    const p = i * 4;
    const a = alphaMask[i];
    if (mode === 'matte') {
      outData[p] = a;
      outData[p + 1] = a;
      outData[p + 2] = a;
      outData[p + 3] = 255;
    } else {
      // Rubylith: blend crimson red over erased pixels (1 - a/255)
      const maskWeight = (1 - a / 255) * 0.62;
      outData[p] = Math.round(data[p] * (1 - maskWeight) + 220 * maskWeight);
      outData[p + 1] = Math.round(data[p + 1] * (1 - maskWeight) + 24 * maskWeight);
      outData[p + 2] = Math.round(data[p + 2] * (1 - maskWeight) + 38 * maskWeight);
      outData[p + 3] = 255;
    }
  }

  ctx.putImageData(out, 0, 0);
}

/**
 * Full-resolution studio compositor: backdrop + blur + optical auto-center + ground/drop shadow + sticker outline + subject.
 */
export async function renderCompositeCanvas(
  originalData: ImageData,
  alphaMask: Uint8ClampedArray,
  backdrop: StudioBackdrop,
  effects: StudioEffects,
  targetCanvas?: HTMLCanvasElement
): Promise<HTMLCanvasElement> {
  const { width: srcW, height: srcH } = originalData;
  const { width: outW, height: outH } = getTargetDimensions(
    srcW,
    srcH,
    effects.aspectRatio
  );

  const canvas = targetCanvas || document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, outW, outH);

  // 1. Render Backdrop
  if (backdrop.kind === 'solid') {
    ctx.fillStyle = backdrop.solidColor;
    ctx.fillRect(0, 0, outW, outH);
  } else if (backdrop.kind === 'gradient') {
    const preset =
      GRADIENT_PRESETS.find((g) => g.id === backdrop.gradientId) ||
      GRADIENT_PRESETS[0];
    const rad = (preset.angleDeg * Math.PI) / 180;
    const x1 = outW / 2 - (Math.cos(rad) * outW) / 2;
    const y1 = outH / 2 - (Math.sin(rad) * outH) / 2;
    const x2 = outW / 2 + (Math.cos(rad) * outW) / 2;
    const y2 = outH / 2 + (Math.sin(rad) * outH) / 2;
    const grad = ctx.createLinearGradient(x1, y1, x2, y2);
    grad.addColorStop(0, preset.stops[0]);
    grad.addColorStop(1, preset.stops[1]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, outW, outH);
  } else if (backdrop.kind === 'image' && backdrop.customImageUrl) {
    try {
      const bgImg = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.crossOrigin = 'anonymous';
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Backdrop load failed'));
        el.src = backdrop.customImageUrl!;
      });
      const coverScale = Math.max(outW / bgImg.width, outH / bgImg.height);
      const drawW = bgImg.width * coverScale;
      const drawH = bgImg.height * coverScale;
      const drawX = (outW - drawW) / 2;
      const drawY = (outH - drawH) / 2;

      ctx.save();
      if (backdrop.backdropBlur > 0) {
        ctx.filter = `blur(${backdrop.backdropBlur}px)`;
      }
      ctx.drawImage(bgImg, drawX, drawY, drawW, drawH);
      ctx.restore();
    } catch {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, outW, outH);
    }
  }

  // 2. Build processed subject & tight bounding box
  const { canvas: subjectCanvas, bounds } = buildProcessedSubjectCanvas(
    originalData,
    alphaMask,
    effects
  );

  let cropX = 0;
  let cropY = 0;
  let cropW = srcW;
  let cropH = srcH;

  if (effects.autoCenter) {
    cropX = bounds.minX;
    cropY = bounds.minY;
    cropW = Math.max(1, bounds.maxX - bounds.minX + 1);
    cropH = Math.max(1, bounds.maxY - bounds.minY + 1);
  }

  const paddingFactor = effects.autoCenter ? 0.88 : 1;
  const fitScale =
    Math.min(outW / cropW, outH / cropH) * paddingFactor * effects.subjectScale;
  const drawSubW = cropW * fitScale;
  const drawSubH = cropH * fitScale;
  const drawSubX = (outW - drawSubW) / 2;
  const drawSubY = (outH - drawSubH) / 2;

  // 3. Ground Contact Shadow (realistic elliptical shadow under object base)
  if (effects.shadowStyle === 'ground' && effects.shadowIntensity > 0) {
    const shadowAlpha = (effects.shadowIntensity / 100) * 0.42;
    const shadowCx = outW / 2;
    const shadowCy = drawSubY + drawSubH * 0.98;
    const rx = Math.max(20, drawSubW * 0.42);
    const ry = Math.max(8, drawSubH * 0.065);

    ctx.save();
    ctx.translate(shadowCx, shadowCy);
    ctx.scale(1, ry / rx);
    const radGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    radGrad.addColorStop(0, `rgba(15, 23, 42, ${shadowAlpha})`);
    radGrad.addColorStop(0.55, `rgba(15, 23, 42, ${shadowAlpha * 0.45})`);
    radGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = radGrad;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 4. Optional Sticker Outline + Directional Drop Shadow
  if (effects.stickerOutlineWidth > 0) {
    const outlineCanvas = document.createElement('canvas');
    outlineCanvas.width = outW;
    outlineCanvas.height = outH;
    const oCtx = outlineCanvas.getContext('2d')!;

    const r = effects.stickerOutlineWidth * (outW / 800);
    const steps = 16;
    for (let i = 0; i < steps; i++) {
      const angle = (i / steps) * Math.PI * 2;
      oCtx.drawImage(
        subjectCanvas,
        cropX,
        cropY,
        cropW,
        cropH,
        drawSubX + Math.cos(angle) * r,
        drawSubY + Math.sin(angle) * r,
        drawSubW,
        drawSubH
      );
    }
    oCtx.globalCompositeOperation = 'source-in';
    oCtx.fillStyle = effects.stickerOutlineColor;
    oCtx.fillRect(0, 0, outW, outH);

    ctx.save();
    if (effects.shadowStyle === 'drop' && effects.shadowIntensity > 0) {
      ctx.shadowColor = `rgba(15, 23, 42, ${(effects.shadowIntensity / 100) * 0.45})`;
      ctx.shadowBlur = Math.round(outW * 0.025);
      ctx.shadowOffsetY = Math.round(outH * 0.015);
    }
    ctx.drawImage(outlineCanvas, 0, 0);
    ctx.restore();
  } else if (effects.shadowStyle === 'drop' && effects.shadowIntensity > 0) {
    ctx.save();
    ctx.shadowColor = `rgba(15, 23, 42, ${(effects.shadowIntensity / 100) * 0.5})`;
    ctx.shadowBlur = Math.round(outW * 0.03);
    ctx.shadowOffsetY = Math.round(outH * 0.018);
    ctx.drawImage(
      subjectCanvas,
      cropX,
      cropY,
      cropW,
      cropH,
      drawSubX,
      drawSubY,
      drawSubW,
      drawSubH
    );
    ctx.restore();
  }

  // 5. Draw crisp foreground subject
  ctx.drawImage(
    subjectCanvas,
    cropX,
    cropY,
    cropW,
    cropH,
    drawSubX,
    drawSubY,
    drawSubW,
    drawSubH
  );

  return canvas;
}
