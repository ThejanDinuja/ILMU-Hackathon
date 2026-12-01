"use client";

import React, { useState } from "react";
import { lookupBarcode } from "./openFoodFacts";
import type { ScanResult, ScannerProps } from "./types";

const LOW_CONFIDENCE_THRESHOLD = 0.75;

export function Scanner({ onResult, onCancel, initialResult }: ScannerProps) {
  const [barcode, setBarcode] = useState(initialResult?.barcode ?? "");
  const [name, setName] = useState(initialResult?.name ?? "");
  const [brand, setBrand] = useState(initialResult?.brand ?? "");
  const [categoryHint, setCategoryHint] = useState(
    initialResult?.categoryHint ?? ""
  );
  const [labelExpiryDate, setLabelExpiryDate] = useState(
    initialResult?.labelExpiryDate ?? ""
  );
  const [ocrRawText, setOcrRawText] = useState(
    initialResult?.ocrRawText ?? ""
  );
  const [ocrConfidence, setOcrConfidence] = useState<number | undefined>(
    initialResult?.ocrConfidence
  );
  const [dateConfirmed, setDateConfirmed] = useState(true);
  const [lookupStatus, setLookupStatus] = useState<string | null>(null);
  const [isLookingUp, setIsLookingUp] = useState(false);

  const needsDateConfirmation =
    typeof ocrConfidence === "number" &&
    ocrConfidence < LOW_CONFIDENCE_THRESHOLD &&
    Boolean(labelExpiryDate);

  async function handleBarcodeLookup(targetBarcode?: string) {
    const code = (targetBarcode ?? barcode).trim();
    if (!code) return;

    setIsLookingUp(true);
    setLookupStatus(null);
    const found = await lookupBarcode(code);
    setIsLookingUp(false);

    setBarcode(found.barcode ?? code);
    if (found.name) setName(found.name);
    if (found.brand) setBrand(found.brand);
    if (found.categoryHint) setCategoryHint(found.categoryHint);

    if (found.name) {
      setLookupStatus(`Found: ${found.name}`);
    } else {
      setLookupStatus(
        "Barcode not in Open Food Facts (common for local items). Enter name or use date OCR/manual date."
      );
    }
  }

  function handleSimulateOcr() {
    setOcrRawText("EXP 12 DEC 26");
    setLabelExpiryDate("2026-12-12");
    setOcrConfidence(0.62);
    setDateConfirmed(false);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    const result: ScanResult = {
      ...(name.trim() ? { name: name.trim() } : {}),
      ...(brand.trim() ? { brand: brand.trim() } : {}),
      ...(barcode.trim() ? { barcode: barcode.trim() } : {}),
      ...(categoryHint.trim() ? { categoryHint: categoryHint.trim() } : {}),
      ...(labelExpiryDate.trim()
        ? { labelExpiryDate: labelExpiryDate.trim() }
        : {}),
      ...(ocrRawText.trim() ? { ocrRawText: ocrRawText.trim() } : {}),
      ...(typeof ocrConfidence === "number" ? { ocrConfidence } : {}),
    };

    onResult(result);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Item &amp; Expiry Scanner</h2>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="text-sm underline opacity-80"
          >
            Cancel
          </button>
        )}
      </div>

      <div className="space-y-2">
        <label className="block text-sm font-medium">Barcode</label>
        <div className="flex gap-2">
          <input
            type="text"
            value={barcode}
            onChange={(e) => setBarcode(e.target.value)}
            placeholder="e.g. 9556001234567"
            className="flex-1 rounded border px-3 py-2 text-sm"
          />
          <button
            type="button"
            disabled={isLookingUp || !barcode.trim()}
            onClick={() => handleBarcodeLookup()}
            className="rounded border px-3 py-2 text-sm font-medium disabled:opacity-50"
          >
            {isLookingUp ? "Looking up..." : "Lookup"}
          </button>
        </div>
        {lookupStatus && <p className="text-xs opacity-80">{lookupStatus}</p>}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-medium">Item Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Fresh milk or Kangkung"
            className="mt-1 w-full rounded border px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium">Brand (optional)</label>
          <input
            type="text"
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            placeholder="e.g. Farm Fresh"
            className="mt-1 w-full rounded border px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium">
          Category Hint (optional)
        </label>
        <input
          type="text"
          value={categoryHint}
          onChange={(e) => setCategoryHint(e.target.value)}
          placeholder="e.g. dairy, leafy vegetables"
          className="mt-1 w-full rounded border px-3 py-2 text-sm"
        />
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="block text-sm font-medium">
            Printed Expiry Date (ISO YYYY-MM-DD)
          </label>
          <button
            type="button"
            onClick={handleSimulateOcr}
            className="text-xs underline"
          >
            Test low-confidence OCR
          </button>
        </div>
        <input
          type="date"
          value={labelExpiryDate}
          onChange={(e) => {
            setLabelExpiryDate(e.target.value);
            setDateConfirmed(true);
          }}
          className="w-full rounded border px-3 py-2 text-sm"
        />
        {ocrRawText && (
          <p className="text-xs opacity-75">
            OCR raw: &ldquo;{ocrRawText}&rdquo;
            {typeof ocrConfidence === "number"
              ? ` (confidence: ${Math.round(ocrConfidence * 100)}%)`
              : ""}
          </p>
        )}
        {needsDateConfirmation && !dateConfirmed && (
          <div className="rounded border border-amber-500 bg-amber-50 p-2 text-xs text-amber-900">
            <p className="font-medium">
              Low OCR confidence—please verify the date above.
            </p>
            <button
              type="button"
              onClick={() => setDateConfirmed(true)}
              className="mt-1 rounded border border-amber-700 px-2 py-1 font-medium"
            >
              Confirm date is correct
            </button>
          </div>
        )}
      </div>

      <button
        type="submit"
        disabled={needsDateConfirmation && !dateConfirmed}
        className="w-full rounded bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
      >
        Use ScanResult
      </button>
    </form>
  );
}
