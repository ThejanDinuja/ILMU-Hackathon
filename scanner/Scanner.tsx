"use client";

import React, { useEffect, useRef, useState } from "react";
import type { ScanResult, ScannerProps } from "./types";
import {
  CameraScanSession,
  decodeBarcodeFromFile,
  listVideoInputDevices,
  startBarcodeCamera,
} from "./barcode";
import { lookupBarcode } from "./openFoodFacts";
import { recognizeExpiryDateFromFile } from "./ocrDate";

const LOW_CONFIDENCE_THRESHOLD = 0.75;

export default function Scanner({
  onResult,
  onCancel,
  initialResult,
}: ScannerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cameraSessionRef = useRef<CameraScanSession | null>(null);

  const [barcode, setBarcode] = useState(initialResult?.barcode ?? "");
  const [name, setName] = useState(initialResult?.name ?? "");
  const [brand, setBrand] = useState(initialResult?.brand ?? "");
  const [categoryHint, setCategoryHint] = useState(initialResult?.categoryHint ?? "");
  const [labelExpiryDate, setLabelExpiryDate] = useState(
    initialResult?.labelExpiryDate ?? ""
  );
  const [ocrRawText, setOcrRawText] = useState(initialResult?.ocrRawText ?? "");
  const [ocrConfidence, setOcrConfidence] = useState<number | undefined>(
    initialResult?.ocrConfidence
  );
  const [ocrAmbiguous, setOcrAmbiguous] = useState(false);
  const [ocrNotice, setOcrNotice] = useState<string | null>(null);

  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>("");
  const [isCameraRunning, setIsCameraRunning] = useState(false);
  const [isLookingUpBarcode, setIsLookingUpBarcode] = useState(false);
  const [isRunningOcr, setIsRunningOcr] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listVideoInputDevices()
      .then((devices) => {
        if (!active) return;
        setCameras(devices);
        const backCamera = devices.find((d) =>
          /back|rear|environment/i.test(d.label)
        );
        if (backCamera) {
          setSelectedCameraId(backCamera.deviceId);
        } else if (devices[0]) {
          setSelectedCameraId(devices[0].deviceId);
        }
      })
      .catch(() => {
        // Ignore camera enumeration errors until user triggers camera
      });

    return () => {
      active = false;
      cameraSessionRef.current?.stop();
      cameraSessionRef.current = null;
    };
  }, []);

  async function runBarcodeLookup(code: string) {
    const cleaned = code.trim();
    if (!cleaned) {
      setErrorMessage("Enter or scan a barcode first.");
      return;
    }

    setErrorMessage(null);
    setStatusMessage(`Looking up barcode ${cleaned}...`);
    setIsLookingUpBarcode(true);

    try {
      const found = await lookupBarcode(cleaned);
      setBarcode(found.barcode ?? cleaned);
      if (found.name) setName(found.name);
      if (found.brand) setBrand(found.brand);
      if (found.categoryHint) setCategoryHint(found.categoryHint);

      if (found.name || found.brand || found.categoryHint) {
        setStatusMessage("Product details loaded from Open Food Facts.");
      } else {
        setStatusMessage(
          "Barcode recorded, but no product match was found — enter details manually."
        );
      }
    } catch {
      setErrorMessage("Could not look up barcode right now. You can still enter details manually.");
    } finally {
      setIsLookingUpBarcode(false);
    }
  }

  async function handleStartCamera() {
    if (!videoRef.current) return;
    setErrorMessage(null);
    setStatusMessage("Starting camera...");

    cameraSessionRef.current?.stop();
    cameraSessionRef.current = null;

    try {
      setIsCameraRunning(true);
      const session = await startBarcodeCamera({
        videoElement: videoRef.current,
        deviceId: selectedCameraId || undefined,
        onDetected: (detectedCode) => {
          cameraSessionRef.current = null;
          setIsCameraRunning(false);
          setBarcode(detectedCode);
          setStatusMessage(`Barcode detected: ${detectedCode}`);
          void runBarcodeLookup(detectedCode);
        },
        onError: () => {
          // Continuous frame scanning emits transient errors when no code is in view
        },
      });
      cameraSessionRef.current = session;
      setStatusMessage("Point the camera at a barcode.");
    } catch (err) {
      setIsCameraRunning(false);
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Unable to access camera. Try uploading a barcode image instead."
      );
    }
  }

  function handleStopCamera() {
    cameraSessionRef.current?.stop();
    cameraSessionRef.current = null;
    setIsCameraRunning(false);
    setStatusMessage("Camera stopped.");
  }

  async function handleBarcodeImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setErrorMessage(null);
    setStatusMessage("Decoding barcode from image...");

    const decoded = await decodeBarcodeFromFile(file);
    if (!decoded) {
      setErrorMessage("No barcode detected in that image. Try a clearer photo or type it manually.");
      setStatusMessage(null);
      return;
    }

    setBarcode(decoded);
    await runBarcodeLookup(decoded);
  }

  async function handleExpiryImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setErrorMessage(null);
    setOcrNotice(null);
    setStatusMessage("Reading expiry date from label photo...");
    setIsRunningOcr(true);

    try {
      const result = await recognizeExpiryDateFromFile(file);
      setOcrRawText(result.rawText);
      setOcrConfidence(result.ocrConfidence);
      setOcrAmbiguous(Boolean(result.ambiguous));

      if (result.isoDate) {
        setLabelExpiryDate(result.isoDate);
        if (result.ambiguous || result.ocrConfidence < LOW_CONFIDENCE_THRESHOLD) {
          setOcrNotice(
            result.reason ||
              `Low OCR confidence (${Math.round(result.ocrConfidence * 100)}%). Please confirm or edit the date below.`
          );
        } else {
          setOcrNotice(
            `Detected expiry date (${Math.round(result.ocrConfidence * 100)}% confidence).`
          );
        }
        setStatusMessage("Expiry OCR complete.");
      } else {
        setOcrNotice(
          result.reason ||
            "Could not clearly parse a date from the photo — please select or type the expiry date manually."
        );
        setStatusMessage(null);
      }
    } catch {
      setErrorMessage("OCR failed on that image. Please enter the expiry date manually.");
    } finally {
      setIsRunningOcr(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    handleStopCamera();

    const payload: ScanResult = {
      name: name.trim() || undefined,
      brand: brand.trim() || undefined,
      barcode: barcode.trim() || undefined,
      categoryHint: categoryHint.trim() || undefined,
      labelExpiryDate: labelExpiryDate.trim() || undefined,
      ocrRawText: ocrRawText.trim() || undefined,
      ocrConfidence,
    };

    onResult(payload);
  }

  const needsDateConfirmation =
    Boolean(labelExpiryDate) &&
    (ocrAmbiguous ||
      (typeof ocrConfidence === "number" && ocrConfidence < LOW_CONFIDENCE_THRESHOLD));

  return (
    <form onSubmit={handleSubmit} className="space-y-6 rounded-lg border p-4">
      <div className="space-y-3 border-b pb-4">
        <h2 className="text-base font-semibold">1. Barcode Scan or Lookup</h2>

        {cameras.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="camera-select" className="text-sm">
              Camera:
            </label>
            <select
              id="camera-select"
              value={selectedCameraId}
              onChange={(e) => setSelectedCameraId(e.target.value)}
              className="rounded border px-2 py-1 text-sm"
            >
              {cameras.map((cam, idx) => (
                <option key={cam.deviceId || idx} value={cam.deviceId}>
                  {cam.label || `Camera ${idx + 1}`}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {!isCameraRunning ? (
            <button
              type="button"
              onClick={handleStartCamera}
              className="rounded border px-3 py-1.5 text-sm font-medium"
            >
              Start Camera
            </button>
          ) : (
            <button
              type="button"
              onClick={handleStopCamera}
              className="rounded border px-3 py-1.5 text-sm font-medium"
            >
              Stop Camera
            </button>
          )}

          <label className="cursor-pointer rounded border px-3 py-1.5 text-sm font-medium">
            Upload Barcode Image
            <input
              type="file"
              accept="image/*"
              onChange={handleBarcodeImageChange}
              className="hidden"
            />
          </label>
        </div>

        <video
          ref={videoRef}
          playsInline
          muted
          className={`max-h-60 w-full rounded border bg-black object-contain ${
            isCameraRunning ? "block" : "hidden"
          }`}
        />

        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            value={barcode}
            onChange={(e) => setBarcode(e.target.value)}
            placeholder="Barcode (e.g. 9556001234567)"
            className="min-w-[200px] flex-1 rounded border px-3 py-1.5 text-sm"
          />
          <button
            type="button"
            disabled={isLookingUpBarcode}
            onClick={() => void runBarcodeLookup(barcode)}
            className="rounded border px-3 py-1.5 text-sm font-medium disabled:opacity-50"
          >
            {isLookingUpBarcode ? "Looking up..." : "Lookup"}
          </button>
        </div>
      </div>

      <div className="space-y-3 border-b pb-4">
        <h2 className="text-base font-semibold">2. Expiry Date OCR</h2>

        <div className="flex flex-wrap items-center gap-3">
          <label className="cursor-pointer rounded border px-3 py-1.5 text-sm font-medium">
            {isRunningOcr ? "Scanning Label..." : "Upload / Capture Expiry Photo"}
            <input
              type="file"
              accept="image/*"
              capture="environment"
              disabled={isRunningOcr}
              onChange={handleExpiryImageChange}
              className="hidden"
            />
          </label>

          {typeof ocrConfidence === "number" && (
            <span className="text-xs">
              OCR Confidence: {Math.round(ocrConfidence * 100)}%
            </span>
          )}
        </div>

        {ocrNotice && (
          <div
            role="status"
            className={`rounded border p-2.5 text-sm ${
              needsDateConfirmation ? "border-amber-500 bg-amber-50/50" : ""
            }`}
          >
            <p className="font-medium">
              {needsDateConfirmation ? "Please confirm expiry date:" : "OCR update:"}
            </p>
            <p>{ocrNotice}</p>
            {ocrRawText && (
              <p className="mt-1 text-xs opacity-80">Raw text: {ocrRawText}</p>
            )}
          </div>
        )}

        <div>
          <label htmlFor="expiry-date-input" className="block text-sm font-medium">
            Expiry Date (YYYY-MM-DD)
          </label>
          <input
            id="expiry-date-input"
            type="date"
            value={labelExpiryDate}
            onChange={(e) => setLabelExpiryDate(e.target.value)}
            className="mt-1 rounded border px-3 py-1.5 text-sm"
          />
        </div>
      </div>

      <div className="space-y-3">
        <h2 className="text-base font-semibold">3. Item Details</h2>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="item-name-input" className="block text-sm font-medium">
              Product Name
            </label>
            <input
              id="item-name-input"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Fresh Milk"
              className="mt-1 w-full rounded border px-3 py-1.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="item-brand-input" className="block text-sm font-medium">
              Brand
            </label>
            <input
              id="item-brand-input"
              type="text"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              placeholder="e.g. Dutch Lady"
              className="mt-1 w-full rounded border px-3 py-1.5 text-sm"
            />
          </div>
        </div>

        <div>
          <label htmlFor="item-category-input" className="block text-sm font-medium">
            Category Hint
          </label>
          <input
            id="item-category-input"
            type="text"
            value={categoryHint}
            onChange={(e) => setCategoryHint(e.target.value)}
            placeholder="e.g. Dairy, Pantry, Produce"
            className="mt-1 w-full rounded border px-3 py-1.5 text-sm"
          />
        </div>
      </div>

      {statusMessage && <p className="text-sm">{statusMessage}</p>}
      {errorMessage && (
        <p role="alert" className="text-sm font-medium text-red-600">
          {errorMessage}
        </p>
      )}

      <div className="flex flex-wrap gap-2 pt-2">
        <button
          type="submit"
          className="rounded border bg-black px-4 py-1.5 text-sm font-medium text-white"
        >
          Use Scan Result
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={() => {
              handleStopCamera();
              onCancel();
            }}
            className="rounded border px-4 py-1.5 text-sm font-medium"
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
