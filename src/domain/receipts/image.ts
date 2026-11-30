import { ExtractorError } from "./extractor";

/** Largest side, in pixels, of the grayscale copy used to estimate skew. */
const SKEW_SAMPLE_SIZE = 500;
/** Search range and step for the skew angle, in degrees. */
const MAX_SKEW_DEG = 15;
const COARSE_STEP_DEG = 1;
const FINE_STEP_DEG = 0.25;
/** Angles smaller than this are not worth a rotation. */
const MIN_ROTATE_DEG = 0.5;

type Canvas2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type AnyCanvas = HTMLCanvasElement | OffscreenCanvas;

function makeCanvas(width: number, height: number): AnyCanvas {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  if (typeof document !== "undefined") {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    return canvas;
  }
  return new OffscreenCanvas(w, h);
}

function context2d(canvas: AnyCanvas): Canvas2D {
  const ctx = canvas.getContext("2d", { willReadFrequently: true }) as Canvas2D | null;
  if (!ctx) throw new ExtractorError("decode", "Canvas is not available.");
  return ctx;
}

function loadViaImgElement(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("img decode failed"));
    };
    img.src = url;
  });
}

/**
 * Decode a Blob into a full-resolution canvas. Uses createImageBitmap and falls back to
 * an <img> element. Throws ExtractorError("decode") when the blob is not a readable image.
 */
export async function decodeToCanvas(blob: Blob): Promise<AnyCanvas> {
  let source: ImageBitmap | HTMLImageElement | null = null;
  try {
    if (typeof createImageBitmap === "function") {
      try {
        source = await createImageBitmap(blob);
      } catch {
        source = null;
      }
    }
    if (!source) {
      if (typeof Image === "undefined") throw new Error("no decoder");
      source = await loadViaImgElement(blob);
    }
    const width = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
    const height = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
    if (!width || !height) throw new Error("empty image");
    const canvas = makeCanvas(width, height);
    context2d(canvas).drawImage(source, 0, 0);
    return canvas;
  } catch (err) {
    if (err instanceof ExtractorError) throw err;
    throw new ExtractorError("decode", "Hangori couldn't decode this file as an image.");
  } finally {
    if (source && "close" in source) source.close();
  }
}

/** Dark-pixel coordinates from a downscaled grayscale copy of the canvas. */
function darkPixels(canvas: AnyCanvas): { xs: number[]; ys: number[]; size: number } {
  const scale = Math.min(1, SKEW_SAMPLE_SIZE / Math.max(canvas.width, canvas.height));
  const w = Math.max(1, Math.round(canvas.width * scale));
  const h = Math.max(1, Math.round(canvas.height * scale));
  const small = makeCanvas(w, h);
  const ctx = context2d(small);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(canvas, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);

  const lum = new Float32Array(w * h);
  let sum = 0;
  for (let i = 0; i < w * h; i++) {
    const v = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
    lum[i] = v;
    sum += v;
  }
  const threshold = (sum / (w * h)) * 0.75;
  const xs: number[] = [];
  const ys: number[] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (lum[y * w + x] < threshold) {
        xs.push(x);
        ys.push(y);
      }
    }
  }
  return { xs, ys, size: Math.hypot(w, h) };
}

/** Variance of the row histogram when dark pixels are projected at the given angle. */
function profileScore(xs: number[], ys: number[], size: number, deg: number): number {
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const bins = Math.ceil(size) + 2;
  const hist = new Float64Array(bins);
  const offset = size / 2;
  for (let i = 0; i < xs.length; i++) {
    const row = Math.round(ys[i] * cos - xs[i] * sin + offset);
    if (row >= 0 && row < bins) hist[row]++;
  }
  let mean = 0;
  for (let i = 0; i < bins; i++) mean += hist[i];
  mean /= bins;
  let variance = 0;
  for (let i = 0; i < bins; i++) variance += (hist[i] - mean) ** 2;
  return variance;
}

/**
 * Estimate how far the text lines are rotated clockwise, in degrees, using a
 * projection-profile search: the angle whose row histogram is sharpest wins.
 */
export function estimateSkewDegrees(canvas: AnyCanvas): number {
  const { xs, ys, size } = darkPixels(canvas);
  if (xs.length < 50) return 0;

  const search = (from: number, to: number, step: number) => {
    let best = 0;
    let bestScore = -1;
    for (let a = from; a <= to + 1e-9; a += step) {
      const score = profileScore(xs, ys, size, a);
      if (score > bestScore) {
        bestScore = score;
        best = a;
      }
    }
    return best;
  };

  const coarse = search(-MAX_SKEW_DEG, MAX_SKEW_DEG, COARSE_STEP_DEG);
  return search(coarse - COARSE_STEP_DEG, coarse + COARSE_STEP_DEG, FINE_STEP_DEG);
}

/** Rotate the full-resolution canvas by the negative of the estimated skew. */
export function deskewCanvas(canvas: AnyCanvas, skewDeg = estimateSkewDegrees(canvas)): AnyCanvas {
  if (Math.abs(skewDeg) < MIN_ROTATE_DEG) return canvas;
  const rad = (-skewDeg * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  const width = canvas.width * cos + canvas.height * sin;
  const height = canvas.width * sin + canvas.height * cos;
  const out = makeCanvas(width, height);
  const ctx = context2d(out);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.translate(out.width / 2, out.height / 2);
  ctx.rotate(rad);
  ctx.drawImage(canvas, -canvas.width / 2, -canvas.height / 2);
  return out;
}

/** Decode a Blob and return an upright canvas ready for text recognition. */
export async function prepareImage(blob: Blob): Promise<AnyCanvas> {
  const decoded = await decodeToCanvas(blob);
  return deskewCanvas(decoded);
}
