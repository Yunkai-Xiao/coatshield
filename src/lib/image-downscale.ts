// Browser-only helpers: shrink photos before they are sent to the server.
// Phone photos are often 3–12 MB; the API caps bodies at about 1 MB (see BODY_LIMITS).

export interface DownscaleOptions {
  /** Longest edge of the output, in pixels (never upscales). */
  maxEdge: number;
  /** Initial JPEG quality, 0–1. */
  quality: number;
  /** Hard ceiling on the resulting data URL length, in characters. */
  maxChars: number;
}

export const COAT_PHOTO_OPTS: DownscaleOptions = { maxEdge: 1280, quality: 0.8, maxChars: 600_000 };
export const VACCINE_DOC_OPTS: DownscaleOptions = { maxEdge: 1600, quality: 0.8, maxChars: 800_000 };

const FALLBACK_QUALITIES = [0.7, 0.6, 0.5];
const MAX_ATTEMPTS = 8;

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Unreadable file"));
    reader.onerror = () => reject(reader.error ?? new Error("Unreadable file"));
    reader.readAsDataURL(file);
  });
}

async function decodeImage(file: File): Promise<{ source: CanvasImageSource; width: number; height: number; close: () => void }> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
    } catch {
      // Fall through to the <img> decoder (older Safari, unusual formats).
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("Could not decode image"));
      img.src = url;
    });
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => {} };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function render(source: CanvasImageSource, width: number, height: number, edge: number, quality: number): string {
  const scale = Math.min(1, edge / Math.max(width, height));
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available");
  ctx.fillStyle = "#ffffff"; // JPEG has no alpha: flatten transparent PNGs onto white
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(source, 0, 0, w, h);
  return canvas.toDataURL("image/jpeg", quality);
}

/**
 * Decodes an image file and re-encodes it as a JPEG data URL no longer than
 * `opts.maxChars`, lowering quality and then size until it fits.
 * Rejects if the file is not a decodable image or cannot be made small enough.
 */
export async function downscaleImageFile(file: File, opts: DownscaleOptions): Promise<string> {
  const image = await decodeImage(file);
  try {
    if (!image.width || !image.height) throw new Error("Empty image");
    let edge = opts.maxEdge;
    let qualities = [opts.quality, ...FALLBACK_QUALITIES];
    let q = 0;
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      const dataUrl = render(image.source, image.width, image.height, edge, qualities[q]);
      if (dataUrl.length <= opts.maxChars) return dataUrl;
      q++;
      if (q >= qualities.length) {
        edge = Math.round(edge * 0.75);
        qualities = FALLBACK_QUALITIES;
        q = 0;
      }
    }
    throw new Error("Image could not be made small enough");
  } finally {
    image.close();
  }
}
