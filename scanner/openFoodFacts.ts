import type { ScanResult } from "./types";

interface OpenFoodFactsProduct {
  product_name?: string;
  product_name_en?: string;
  brands?: string;
  categories?: string;
}

interface OpenFoodFactsResponse {
  status?: number;
  product?: OpenFoodFactsProduct;
}

export async function lookupBarcode(barcode: string): Promise<ScanResult> {
  const cleaned = barcode.trim();
  if (!cleaned) {
    return { barcode: "" };
  }

  try {
    const res = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(cleaned)}.json`,
      { headers: { Accept: "application/json" } }
    );

    if (!res.ok) {
      return { barcode: cleaned };
    }

    const data: OpenFoodFactsResponse = await res.json();
    if (data.status !== 1 || !data.product) {
      return { barcode: cleaned };
    }

    const name =
      data.product.product_name?.trim() ||
      data.product.product_name_en?.trim() ||
      undefined;
    const brand = data.product.brands?.split(",")[0]?.trim() || undefined;
    const categoryHint =
      data.product.categories?.split(",")[0]?.trim() || undefined;

    return {
      barcode: cleaned,
      name,
      brand,
      categoryHint,
    };
  } catch {
    return { barcode: cleaned };
  }
}
