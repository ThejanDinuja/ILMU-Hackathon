import { createWorker } from "tesseract.js";
import { parseExpiryDateText, ParsedExpiryDate } from "./parseDate";

export interface OcrDateResult extends ParsedExpiryDate {
  ocrConfidence: number; // 0..1 combined confidence
}

async function createPreprocessedCanvas(
  file: File,
  cropMode: "full" | "center"
): Promise<HTMLCanvasElement | null> {
  if (typeof createImageBitmap !== "function" || typeof document === "undefined") {
    return null;
  }

  let bitmap: ImageBitmap | null = null;
  try {
    bitmap = await createImageBitmap(file);
    const { width: srcW, height: srcH } = bitmap;
    if (!srcW || !srcH) return null;

    let sx = 0;
    let sy = 0;
    let sw = srcW;
    let sh = srcH;

    if (cropMode === "center") {
      sw = Math.round(srcW * 0.75);
      sh = Math.round(srcH * 0.55);
      sx = Math.round((srcW - sw) / 2);
      sy = Math.round((srcH - sh) / 2);
    }

    const maxDim = 1600;
    const scale = Math.min(1, maxDim / Math.max(sw, sh));
    const dstW = Math.max(1, Math.round(sw * scale));
    const dstH = Math.max(1, Math.round(sh * scale));

    const canvas = document.createElement("canvas");
    canvas.width = dstW;
    canvas.height = dstH;

    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.filter = "grayscale(100%) contrast(145%)";
    ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, dstW, dstH);
    return canvas;
  } catch {
    return null;
  } finally {
    bitmap?.close();
  }
}

export async function recognizeExpiryDateFromFile(file: File): Promise<OcrDateResult> {
  if (typeof window === "undefined") {
    return {
      confidence: 0,
      ocrConfidence: 0,
      rawText: "",
      reason: "OCR is only supported in the browser",
    };
  }

  const worker = await createWorker("eng");

  try {
    const fullCanvas = await createPreprocessedCanvas(file, "full");
    const fullInput: File | HTMLCanvasElement = fullCanvas ?? file;
    const fullRes = await worker.recognize(fullInput);

    let bestText = (fullRes.data.text || "").trim();
    let bestParsed = parseExpiryDateText(bestText);
    let bestTesseractConf =
      typeof fullRes.data.confidence === "number" && !Number.isNaN(fullRes.data.confidence)
        ? Math.max(0, Math.min(1, fullRes.data.confidence / 100))
        : 0.5;

    if (!bestParsed.isoDate) {
      const centerCanvas = await createPreprocessedCanvas(file, "center");
      if (centerCanvas) {
        const centerRes = await worker.recognize(centerCanvas);
        const centerText = (centerRes.data.text || "").trim();
        const centerParsed = parseExpiryDateText(centerText);
        if (centerParsed.isoDate) {
          bestText = centerText;
          bestParsed = centerParsed;
          bestTesseractConf =
            typeof centerRes.data.confidence === "number" && !Number.isNaN(centerRes.data.confidence)
              ? Math.max(0, Math.min(1, centerRes.data.confidence / 100))
              : 0.5;
        }
      }
    }

    const combinedConfidence = bestParsed.isoDate
      ? Number(
          Math.min(0.99, Math.max(0, bestParsed.confidence * 0.7 + bestTesseractConf * 0.3)).toFixed(2)
        )
      : 0;

    return {
      ...bestParsed,
      rawText: bestText,
      confidence: combinedConfidence,
      ocrConfidence: combinedConfidence,
    };
  } catch (err) {
    return {
      confidence: 0,
      ocrConfidence: 0,
      rawText: "",
      reason: err instanceof Error ? err.message : "Failed to run OCR on image",
    };
  } finally {
    await worker.terminate();
  }
}
