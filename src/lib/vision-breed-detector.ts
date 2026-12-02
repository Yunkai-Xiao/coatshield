"use client";

import {
  getBreedById,
  mapClassificationsToBreedCandidates,
} from "./breeds";
import { apiPaths } from "@/shared/api/paths";

export interface VisionBreedDetectionResult {
  petFound: boolean;
  primaryBreedId: string;
  candidateBreedIds: string[];
  estimatedWeightLbs: number;
  /** 0..1, or null when the provider gave none: the page then shows no percentage. */
  confidence: number | null;
  petCropDataUrl?: string;
  engine: "llm-vision" | "neural-vision";
}

type CocoModel = Awaited<
  ReturnType<typeof import("@tensorflow-models/coco-ssd")["load"]>
>;
type MobileNetModel = Awaited<
  ReturnType<typeof import("@tensorflow-models/mobilenet")["load"]>
>;

let modelsPromise: Promise<{
  detector: CocoModel;
  classifier: MobileNetModel;
}> | null = null;

/**
 * Pre-warms COCO-SSD (object detector) + MobileNetV2 (1000-class breed classifier)
 * on WebGL GPU in the browser so user photo uploads classify in ~250ms with zero API keys.
 */
export function warmUpVisionModels(): Promise<{
  detector: CocoModel;
  classifier: MobileNetModel;
}> {
  if (!modelsPromise) {
    modelsPromise = (async () => {
      const tf = await import("@tensorflow/tfjs");
      await tf.ready();
      const [cocoSsd, mobilenet] = await Promise.all([
        import("@tensorflow-models/coco-ssd"),
        import("@tensorflow-models/mobilenet"),
      ]);
      const [detector, classifier] = await Promise.all([
        cocoSsd.load({ base: "lite_mobilenet_v2" }),
        mobilenet.load({ version: 2, alpha: 1.0 }),
      ]);
      return { detector, classifier };
    })().catch((err) => {
      modelsPromise = null;
      throw err;
    });
  }
  return modelsPromise;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
}

function renderResizedCanvas(
  img: HTMLImageElement,
  maxDim = 640
): HTMLCanvasElement {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const scale = Math.min(1, maxDim / Math.max(w, h));
  const cw = Math.max(1, Math.round(w * scale));
  const ch = Math.max(1, Math.round(h * scale));
  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, 0, 0, cw, ch);
  return canvas;
}

function cropRegionToCanvas(
  source: HTMLCanvasElement,
  bbox: [number, number, number, number],
  padRatio = 0.12
): HTMLCanvasElement {
  const [x, y, w, h] = bbox;
  const sw = source.width;
  const sh = source.height;
  const padX = w * padRatio;
  const padY = h * padRatio;
  const x0 = Math.max(0, Math.floor(x - padX));
  const y0 = Math.max(0, Math.floor(y - padY));
  const x1 = Math.min(sw, Math.ceil(x + w + padX));
  const y1 = Math.min(sh, Math.ceil(y + h + padY));
  const cw = Math.max(32, x1 - x0);
  const ch = Math.max(32, y1 - y0);

  const out = document.createElement("canvas");
  out.width = 256;
  out.height = 256;
  const ctx = out.getContext("2d")!;

  // Preserve aspect ratio with edge-extended padding on a square 256x256 canvas
  const side = Math.max(cw, ch);
  const cx = x0 + cw / 2;
  const cy = y0 + ch / 2;
  const sx = Math.max(0, Math.min(sw - side, Math.round(cx - side / 2)));
  const sy = Math.max(0, Math.min(sh - side, Math.round(cy - side / 2)));
  const sSide = Math.min(side, sw - sx, sh - sy);

  ctx.drawImage(source, sx, sy, sSide, sSide, 0, 0, 256, 256);
  return out;
}

const INDOOR_SCALE_OBJECTS = new Set([
  "oven",
  "refrigerator",
  "chair",
  "couch",
  "dining table",
  "bed",
  "person",
  "toilet",
  "sink",
  "tv",
]);

export async function detectBreedFromPhoto(
  imageDataUrl: string,
  options: { useServerVision?: boolean } = {}
): Promise<VisionBreedDetectionResult> {
  const img = await loadImageElement(imageDataUrl);
  const workCanvas = renderResizedCanvas(img, 640);

  // 1. Server-side Multimodal Vision LLM (Gemini / OpenAI / Claude), only when the caller
  //    knows a live provider is configured. Otherwise the photo never leaves the browser.
  if (options.useServerVision) {
    try {
      const compressedDataUrl = workCanvas.toDataURL("image/jpeg", 0.78);
      const res = await fetch(apiPaths.detectBreed, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageDataUrl: compressedDataUrl }),
      });
      if (res.ok) {
        const llm = await res.json();
        if (llm.providerUsed && llm.providerUsed !== "demo" && llm.primaryBreedId) {
          const b = getBreedById(llm.primaryBreedId);
          return {
            petFound: Boolean(llm.petFound),
            primaryBreedId: llm.primaryBreedId,
            candidateBreedIds: llm.candidateBreedIds || [llm.primaryBreedId],
            estimatedWeightLbs: llm.estimatedWeightLbs || b.defaultWeightLbs,
            // Never invent a figure: keep a valid 0, drop a missing or out-of-range value.
            confidence:
              typeof llm.confidence === "number" && llm.confidence >= 0 && llm.confidence <= 1 ? llm.confidence : null,
            engine: "llm-vision",
          };
        }
      }
    } catch {
      // Fall through to local WebGL neural vision
    }
  }

  // 2. Run genuine pixel-level WebGL neural vision:
  //    Step A: COCO-SSD locates the dog/cat in the room (ignoring kitchen ovens, furniture, etc.)
  //    Step B: MobileNetV2 classifies the tightly cropped pet across 120 Stanford dog & cat breeds
  const { detector, classifier } = await warmUpVisionModels();
  const detections = await detector.detect(workCanvas, 12, 0.25);

  const petDetections = detections
    .filter((d) => d.class === "dog" || d.class === "cat")
    .sort(
      (a, b) =>
        b.score * Math.sqrt(b.bbox[2] * b.bbox[3]) -
        a.score * Math.sqrt(a.bbox[2] * a.bbox[3])
    );

  const bestPet = petDetections[0];
  let detectedSpecies: "dog" | "cat" | null = null;
  let isSmallIndoorPet = false;
  let petCropDataUrl: string | undefined;
  let classifyTarget: HTMLCanvasElement = workCanvas;

  if (bestPet) {
    detectedSpecies = bestPet.class === "cat" ? "cat" : "dog";
    const [, , pw, ph] = bestPet.bbox;
    const imgArea = workCanvas.width * workCanvas.height;
    const petAreaRatio = (pw * ph) / imgArea;

    const refObjects = detections.filter((d) =>
      INDOOR_SCALE_OBJECTS.has(d.class)
    );
    const hasTallerIndoorObject = refObjects.some((r) => r.bbox[3] > ph * 1.2);
    if (
      (hasTallerIndoorObject && petAreaRatio < 0.22) ||
      (refObjects.length > 0 && petAreaRatio < 0.12)
    ) {
      isSmallIndoorPet = true;
    }

    const cropCanvas = cropRegionToCanvas(
      workCanvas,
      bestPet.bbox as [number, number, number, number],
      0.12
    );
    classifyTarget = cropCanvas;
    if (petAreaRatio < 0.45) {
      petCropDataUrl = cropCanvas.toDataURL("image/jpeg", 0.82);
    }
  } else {
    // Fallback center crop if extreme close-up where full body isn't visible
    const cw = workCanvas.width;
    const ch = workCanvas.height;
    classifyTarget = cropRegionToCanvas(
      workCanvas,
      [cw * 0.12, ch * 0.12, cw * 0.76, ch * 0.76],
      0
    );
  }

  const preds = await classifier.classify(classifyTarget, 20);
  const matched = mapClassificationsToBreedCandidates(preds, {
    detectedSpecies,
    isSmallIndoorPet,
  });

  const primaryBreed = getBreedById(matched.primaryBreedId);

  return {
    petFound: matched.petFound,
    primaryBreedId: matched.primaryBreedId,
    candidateBreedIds: matched.candidateBreedIds,
    estimatedWeightLbs: primaryBreed.defaultWeightLbs,
    // A breed figure only: the "there is a dog" score is not a breed match, and the mixed-breed
    // fallback means no breed class matched, so it gets no percentage.
    confidence: matched.primaryBreedId.startsWith("mixed_") ? null : matched.confidence,
    petCropDataUrl,
    engine: "neural-vision",
  };
}
