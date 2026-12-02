import { createWorker } from "tesseract.js";
import { parseExpiryDateText, ParsedExpiryDate } from "./parseDate";

export interface OcrDateResult extends ParsedExpiryDate {
  ocrConfidence: number; // 0..1 combined confidence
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
    const { data } = await worker.recognize(file);
    const rawText = (data.text || "").trim();
    const parsed = parseExpiryDateText(rawText);

    // Tesseract confidence is typically 0..100
    const rawTesseractConf =
      typeof data.confidence === "number" && !Number.isNaN(data.confidence)
        ? Math.max(0, Math.min(1, data.confidence / 100))
        : 0.5;

    const combinedConfidence = parsed.isoDate
      ? Number(Math.min(0.99, Math.max(0, parsed.confidence * 0.7 + rawTesseractConf * 0.3)).toFixed(2))
      : 0;

    return {
      ...parsed,
      rawText,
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
