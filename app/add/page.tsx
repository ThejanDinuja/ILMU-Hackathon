"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Scanner from "@/scanner/Scanner";
import type { ScanResult } from "@/scanner/types";
import { api } from "@/lib/api";
import {
  CATEGORIES,
  STORAGES,
  type Category,
  type DateSource,
  type Storage,
} from "@/shared/types";
import { daysFromToday, isISODate } from "@/shared/dates";

export default function AddItemPage() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [category, setCategory] = useState<Category>("other");
  const [quantity, setQuantity] = useState<number>(1);
  const [unit, setUnit] = useState<string>("pack");
  const [storage, setStorage] = useState<Storage>("fridge");
  const [expiryDate, setExpiryDate] = useState<string>(daysFromToday(7));
  const [dateSource, setDateSource] = useState<DateSource>("estimated");
  const [barcode, setBarcode] = useState<string | undefined>(undefined);
  const [foodkeeperId, setFoodkeeperId] = useState<number | undefined>(
    undefined
  );
  const [estimateNote, setEstimateNote] = useState<string | undefined>(
    undefined
  );
  const [needsUserDate, setNeedsUserDate] = useState<boolean>(false);

  const [estimating, setEstimating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function runEstimate(params: {
    itemName: string;
    itemStorage: Storage;
    categoryHint?: string;
    labelExpiryDate?: string;
  }) {
    const trimmedName = params.itemName.trim();
    if (!trimmedName) return;

    setEstimating(true);
    setError(null);
    try {
      const { estimate } = await api.estimateExpiry({
        name: trimmedName,
        storage: params.itemStorage,
        categoryHint: params.categoryHint,
        labelExpiryDate: params.labelExpiryDate,
      });

      setCategory(estimate.category);
      setExpiryDate(estimate.expiryDate);
      setDateSource(estimate.dateSource);
      setFoodkeeperId(estimate.foodkeeperId);
      setEstimateNote(estimate.note);
      setNeedsUserDate(estimate.needsUserDate);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not estimate expiry date"
      );
    } finally {
      setEstimating(false);
    }
  }

  async function handleScanResult(result: ScanResult) {
    const nextName = result.name?.trim() || name.trim();
    if (result.name?.trim()) {
      setName(result.name.trim());
    }
    if (result.barcode) {
      setBarcode(result.barcode);
    }

    const validLabelDate =
      result.labelExpiryDate && isISODate(result.labelExpiryDate)
        ? result.labelExpiryDate
        : undefined;

    if (validLabelDate) {
      setExpiryDate(validLabelDate);
      setDateSource("label");
    }

    if (nextName) {
      await runEstimate({
        itemName: nextName,
        itemStorage: storage,
        categoryHint: result.categoryHint,
        labelExpiryDate: validLabelDate,
      });
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Please enter an item name.");
      return;
    }
    if (!isISODate(expiryDate)) {
      setError("Please enter a valid expiry date (YYYY-MM-DD).");
      return;
    }
    if (!Number.isFinite(quantity) || quantity <= 0) {
      setError("Quantity must be greater than 0.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await api.createItem({
        name: trimmedName,
        category,
        quantity,
        unit: unit.trim() || "pcs",
        storage,
        expiryDate,
        dateSource,
        barcode,
        foodkeeperId,
      });
      router.push("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save item");
      setSaving(false);
    }
  }

  return (
    <section className="space-y-6 pb-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Add Grocery Item</h1>
          <p className="text-xs text-neutral-500">
            Scan a barcode or expiry label, or enter details manually.
          </p>
        </div>
        <Link
          href="/"
          className="text-xs font-medium text-neutral-600 hover:text-neutral-900"
        >
          Cancel
        </Link>
      </div>

      <Scanner onResult={handleScanResult} />

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-xl border border-neutral-200 bg-white p-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Item Details</h2>
          <button
            type="button"
            disabled={estimating || !name.trim()}
            onClick={() =>
              runEstimate({
                itemName: name,
                itemStorage: storage,
                labelExpiryDate:
                  dateSource === "label" && isISODate(expiryDate)
                    ? expiryDate
                    : undefined,
              })
            }
            className="rounded-lg border border-neutral-300 px-2.5 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-50"
          >
            {estimating ? "Estimating..." : "Re-estimate Expiry"}
          </button>
        </div>

        {estimateNote && (
          <div className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
            {estimateNote}
          </div>
        )}

        {needsUserDate && dateSource !== "label" && (
          <div className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
            Please double-check or scan the printed expiry date for this item.
          </div>
        )}

        {error && (
          <div className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-neutral-700">
            Name
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Dutch Lady UHT Milk"
            className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-neutral-700">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as Category)}
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700">
              Storage
            </label>
            <select
              value={storage}
              onChange={(e) => setStorage(e.target.value as Storage)}
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            >
              {STORAGES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-neutral-700">
              Quantity
            </label>
            <input
              type="number"
              min={0.1}
              step="any"
              required
              value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700">
              Unit
            </label>
            <input
              type="text"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder="pack, L, g, pcs"
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-neutral-700">
              Expiry Date
            </label>
            <input
              type="date"
              required
              value={expiryDate}
              onChange={(e) => {
                setExpiryDate(e.target.value);
                setDateSource("manual");
              }}
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700">
              Date Source
            </label>
            <select
              value={dateSource}
              onChange={(e) => setDateSource(e.target.value as DateSource)}
              className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            >
              <option value="label">label</option>
              <option value="estimated">estimated</option>
              <option value="manual">manual</option>
            </select>
          </div>
        </div>

        {barcode && (
          <p className="text-xs text-neutral-500">Barcode: {barcode}</p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save to Inventory"}
        </button>
      </form>
    </section>
  );
}
