"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Scanner from "@/scanner/Scanner";
import type { ScanResult } from "@/scanner/types";
import { api } from "@/lib/api";
import type {
  Category,
  DateSource,
  EstimateResponse,
  Item,
} from "@/shared/types";
import { isISODate, todayKL } from "@/shared/dates";

type StorageType = Item["storage"];

const CATEGORIES: Category[] = [
  "produce",
  "dairy",
  "meat",
  "poultry",
  "fish",
  "eggs",
  "deli",
  "leftovers",
  "bread",
  "pantry",
  "frozen",
  "beverage",
  "other",
];

const STORAGES: StorageType[] = ["fridge", "freezer", "pantry", "counter"];
const UNITS = ["pcs", "g", "kg", "ml", "L", "pack", "box", "bottle"];

export default function AddItemPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"manual" | "scan">("manual");

  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [unit, setUnit] = useState("pcs");
  const [storage, setStorage] = useState<StorageType>("fridge");
  const [category, setCategory] = useState<Category>("produce");
  const [expiryDate, setExpiryDate] = useState("");

  useEffect(() => {
    setExpiryDate((prev) => prev || todayKL());
  }, []);

  const [dateSource, setDateSource] = useState<DateSource>("manual");
  const [barcode, setBarcode] = useState<string | undefined>();
  const [categoryHint, setCategoryHint] = useState<string | undefined>();
  const [labelExpiryDate, setLabelExpiryDate] = useState<string | undefined>();
  const [estimate, setEstimate] = useState<EstimateResponse | null>(null);
  const [scanBanner, setScanBanner] = useState<string | null>(null);

  const [estimating, setEstimating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function runEstimate(params: {
    itemName: string;
    itemStorage: StorageType;
    hint?: string;
    labelDate?: string;
  }) {
    if (!params.itemName.trim()) {
      setError("Enter an item name first to estimate its expiry.");
      return;
    }

    setEstimating(true);
    setError(null);
    try {
      const { estimate: res } = await api.estimateExpiry({
        name: params.itemName.trim(),
        storage: params.itemStorage,
        categoryHint: params.hint,
        labelExpiryDate: params.labelDate,
      });
      setEstimate(res);
      setCategory(res.category);
      setExpiryDate(res.expiryDate);
      setDateSource(res.dateSource);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to estimate expiry"
      );
    } finally {
      setEstimating(false);
    }
  }

  async function handleScanResult(result: ScanResult) {
    const scannedName = result.name?.trim() || result.brand?.trim() || "";
    const hint = result.categoryHint ?? undefined;
    const validLabelDate =
      result.labelExpiryDate && isISODate(result.labelExpiryDate)
        ? result.labelExpiryDate
        : undefined;

    if (scannedName) setName(scannedName);
    if (result.barcode) setBarcode(result.barcode);
    setCategoryHint(hint);
    setLabelExpiryDate(validLabelDate);
    setScanBanner(
      scannedName
        ? `Scanned: ${scannedName}${validLabelDate ? ` (label date: ${validLabelDate})` : ""}`
        : "Scan complete — please fill in any missing fields."
    );
    setMode("manual");

    if (scannedName) {
      await runEstimate({
        itemName: scannedName,
        itemStorage: storage,
        hint,
        labelDate: validLabelDate,
      });
    } else if (validLabelDate) {
      setExpiryDate(validLabelDate);
      setDateSource("label");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("Item name is required.");
      return;
    }
    if (!isISODate(expiryDate)) {
      setError("Please enter a valid expiry date (YYYY-MM-DD).");
      return;
    }

    const parsedQty = Number(quantity);
    if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
      setError("Quantity must be greater than 0.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await api.createItem({
        name: name.trim(),
        category,
        quantity: parsedQty,
        unit,
        storage,
        expiryDate,
        dateSource,
        barcode,
      });
      router.push("/");
      setTimeout(() => {
        if (window.location.pathname === "/add") window.location.assign("/");
      }, 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save item");
      setSaving(false);
    }
  }

  const fieldClass =
    "w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-emerald-500 focus:outline-none dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100";

  return (
    <section className="mx-auto max-w-xl space-y-4">
      <div>
        <h1 className="text-xl font-bold md:text-2xl">Add Item</h1>
        <p className="text-xs text-neutral-500 dark:text-neutral-400">
          Scan a barcode/label or enter details manually
        </p>
      </div>

      {/* Mode toggle */}
      <div className="grid grid-cols-2 gap-2 rounded-xl border border-neutral-200 bg-white p-1.5 dark:border-neutral-800 dark:bg-neutral-900">
        <button
          type="button"
          onClick={() => setMode("manual")}
          className={`rounded-lg py-2 text-xs font-medium transition-colors ${
            mode === "manual"
              ? "bg-emerald-600 text-white"
              : "text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
          }`}
        >
          Manual Form
        </button>
        <button
          type="button"
          onClick={() => setMode("scan")}
          className={`rounded-lg py-2 text-xs font-medium transition-colors ${
            mode === "scan"
              ? "bg-emerald-600 text-white"
              : "text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
          }`}
        >
          Scan Barcode / Label
        </button>
      </div>

      {mode === "scan" ? (
        <div className="scanner-surface rounded-xl border border-neutral-200 bg-white p-3 text-neutral-900 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100">
          <Scanner onResult={handleScanResult} />
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900"
        >
          {scanBanner && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300">
              {scanBanner}
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
              {error}
            </div>
          )}

          {/* Name */}
          <div className="space-y-1">
            <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
              Item name
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Chicken breast, Whole milk, Spinach"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={fieldClass}
            />
          </div>

          {/* Quantity & Unit */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
                Quantity
              </label>
              <input
                type="number"
                min="0.1"
                step="any"
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className={fieldClass}
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
                Unit
              </label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className={fieldClass}
              >
                {UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Storage & Category */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
                Storage
              </label>
              <select
                value={storage}
                onChange={(e) => setStorage(e.target.value as StorageType)}
                className={`${fieldClass} capitalize`}
              >
                {STORAGES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as Category)}
                className={`${fieldClass} capitalize`}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Estimate button */}
          <button
            type="button"
            disabled={estimating || !name.trim()}
            onClick={() =>
              runEstimate({
                itemName: name,
                itemStorage: storage,
                hint: categoryHint,
                labelDate: labelExpiryDate,
              })
            }
            className="w-full rounded-lg border border-emerald-200 bg-emerald-50 py-2 text-xs font-medium text-emerald-700 hover:bg-emerald-100 disabled:opacity-50 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-950"
          >
            {estimating ? "Estimating..." : "Auto-estimate category & expiry"}
          </button>

          {/* Estimate warning banner */}
          {estimate?.needsUserDate && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-300">
              <p className="font-medium">Please verify the printed date</p>
              <p className="mt-0.5">
                {estimate.note ??
                  "This category is food-safety sensitive. Check the Use By date on the package."}
              </p>
            </div>
          )}

          {/* Expiry date */}
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-medium text-neutral-700 dark:text-neutral-300">
                Expiry date
              </label>
              <span className="text-[11px] capitalize text-neutral-500 dark:text-neutral-400">
                Source: {dateSource}
              </span>
            </div>
            <input
              type="date"
              required
              value={expiryDate}
              onChange={(e) => {
                setExpiryDate(e.target.value);
                setDateSource("manual");
              }}
              className={fieldClass}
            />
          </div>

          {barcode && (
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Barcode: {barcode}
            </p>
          )}

          {/* Submit */}
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-lg bg-emerald-600 py-2.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save to Pantry"}
          </button>
        </form>
      )}
    </section>
  );
}