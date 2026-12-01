"use client";

import React, { useState } from "react";
import { Scanner } from "../../../scanner/Scanner";
import type { ScanResult } from "../../../scanner/types";

export default function DevScanPage() {
  const [lastResult, setLastResult] = useState<ScanResult | null>(null);

  return (
    <main className="mx-auto max-w-xl space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold">/dev/scan — Scanner Harness</h1>
        <p className="text-sm opacity-75">
          Standalone test page for barcode lookup, date entry/OCR, and
          ScanResult output.
        </p>
      </div>

      <Scanner onResult={(result) => setLastResult(result)} />

      <section className="space-y-2">
        <h2 className="text-sm font-semibold">Latest ScanResult JSON</h2>
        <pre className="overflow-x-auto rounded-xl border p-4 text-xs">
          {lastResult ? JSON.stringify(lastResult, null, 2) : "No result yet."}
        </pre>
      </section>
    </main>
  );
}
