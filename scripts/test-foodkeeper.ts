// Tests for the FoodKeeper parser, the loader and the estimate endpoint logic with real data.
//   npx tsx scripts/test-foodkeeper.ts
// No test framework in this repo, so this is a plain script: exits non-zero on the first failure.

import assert from "node:assert/strict";
import { parseFoodKeeperSource, toDays, type RawFoodKeeperFile } from "../lib/foodkeeperParse";
import { getFoodKeeperEntries, getShelfLifeDays } from "../lib/foodkeeper";
import { estimateExpiry, NOTES, type Matcher } from "../lib/estimate";
import { addDays } from "../shared/dates";
import type { Category } from "../shared/types";

let passed = 0;
function test(name: string, fn: () => void | Promise<void>) {
  return Promise.resolve(fn()).then(
    () => { passed++; console.log(`  ok  ${name}`); },
    (err) => { console.error(`FAIL  ${name}\n`, err); process.exit(1); },
  );
}

// Builds a raw file in the USDA shape (rows are lists of one-key objects) from plain objects.
function raw(products: Record<string, string | number | null>[]): RawFoodKeeperFile {
  return { fileName: "test.xlsx", sheets: [{ name: "Product", data: products.map((p) => Object.entries(p).map(([k, v]) => ({ [k]: v }))) }] };
}

async function main() {
  console.log("toDays");
  await test("units convert to whole days", () => {
    assert.equal(toDays(3, "Days"), 3);
    assert.equal(toDays(2, "Weeks"), 14);
    assert.equal(toDays(2, "Months"), 60);
    assert.equal(toDays(1, "Year"), 365);
    assert.equal(toDays(2, "Years"), 730);
    assert.equal(toDays(2, "Hours"), 0);
    assert.equal(toDays(36, "Hours"), 1);
  });
  await test("non-time metrics give null", () => {
    for (const m of ["When Ripe", "Indefinitely", "Not Recommended", "Package use-by date", ""]) assert.equal(toDays(1, m), null);
  });

  console.log("parseFoodKeeperSource (synthetic)");
  await test("DOP range wins over the plain range, plain is the fallback", () => {
    const [e] = parseFoodKeeperSource(raw([{
      ID: 7, Name: "Thing", Keywords: "Thing",
      DOP_Refrigerate_Min: 1, DOP_Refrigerate_Max: 2, DOP_Refrigerate_Metric: "Weeks",
      Refrigerate_Min: 9, Refrigerate_Max: 9, Refrigerate_Metric: "Days",
      Pantry_Min: 3, Pantry_Max: 5, Pantry_Metric: "Days",
    }]));
    assert.deepEqual(e.fridge, { minDays: 7, maxDays: 14 });
    assert.deepEqual(e.pantry, { minDays: 3, maxDays: 5 });
    assert.equal(e.freezer, undefined);
  });
  await test("non-numeric metrics and missing numbers give no range", () => {
    const [e] = parseFoodKeeperSource(raw([{
      ID: 8, Name: "Odd", Keywords: null,
      Pantry_Min: null, Pantry_Max: null, Pantry_Metric: "When Ripe",
      Refrigerate_Min: null, Refrigerate_Max: null, Refrigerate_Metric: "Package use-by date",
      Freeze_Min: null, Freeze_Max: null, Freeze_Metric: "Not Recommended",
    }]));
    assert.equal(e.pantry, undefined); assert.equal(e.fridge, undefined); assert.equal(e.freezer, undefined);
  });
  await test("min without max uses min for both; max below min is lifted to min", () => {
    const [a, b] = parseFoodKeeperSource(raw([
      { ID: 1, Name: "A", DOP_Pantry_Min: 2, DOP_Pantry_Max: null, DOP_Pantry_Metric: "Days" },
      { ID: 2, Name: "B", DOP_Pantry_Min: 5, DOP_Pantry_Max: 3, DOP_Pantry_Metric: "Days" },
    ]));
    assert.deepEqual(a.pantry, { minDays: 2, maxDays: 2 });
    assert.deepEqual(b.pantry, { minDays: 5, maxDays: 5 });
  });
  await test("keywords are split, trimmed, lowercased, deduped; empty falls back to the name", () => {
    const [a, b] = parseFoodKeeperSource(raw([
      { ID: 1, Name: "Apples", Keywords: "Apples, apple ,APPLES,," },
      { ID: 2, Name: "Plain Rice", Keywords: null },
    ]));
    assert.deepEqual(a.keywords, ["apples", "apple"]);
    assert.deepEqual(b.keywords, ["plain rice"]);
  });
  await test("ids become integers, subtitle only when present, malformed rows are skipped", () => {
    const out = parseFoodKeeperSource(raw([
      { ID: 3.0, Name: " Spinach ", Name_subtitle: "  ", Keywords: "spinach" },
      { ID: 4, Name: "Kale", Name_subtitle: "fresh", Keywords: "kale" },
      { ID: null, Name: "No id" },
      { ID: 5, Name: null },
    ]));
    assert.equal(out.length, 2);
    assert.equal(out[0].name, "Spinach"); assert.equal("subtitle" in out[0], false);
    assert.equal(out[1].subtitle, "fresh");
  });
  await test("a source without a Product sheet throws", () => {
    assert.throws(() => parseFoodKeeperSource({ sheets: [{ name: "Category", data: [] }] }), /Product/);
  });

  console.log("data/foodkeeper.json (real data)");
  const entries = getFoodKeeperEntries();
  await test("loads 661 unique entries, each with a name and keywords", () => {
    assert.equal(entries.length, 661);
    assert.equal(new Set(entries.map((e) => e.id)).size, 661);
    for (const e of entries) {
      assert.ok(Number.isInteger(e.id) && e.id > 0);
      assert.ok(e.name.length > 0 && e.keywords.length > 0);
    }
  });
  await test("every range is whole non-negative days with min <= max", () => {
    for (const e of entries) {
      for (const r of [e.pantry, e.fridge, e.freezer]) {
        if (!r) continue;
        assert.ok(Number.isInteger(r.minDays) && Number.isInteger(r.maxDays), `integers: ${e.id}`);
        assert.ok(r.minDays >= 0 && r.minDays <= r.maxDays, `order: ${e.id}`);
      }
    }
  });
  await test("612 entries have at least one range", () => {
    assert.equal(entries.filter((e) => e.pantry || e.fridge || e.freezer).length, 612);
  });
  await test("known products, by hand from the source (Apples 248, Chicken 113, Rice 338, Eggs 21, Milk 27, Butter 1, bread 460)", () => {
    const by = (id: number) => entries.find((e) => e.id === id)!;
    assert.deepEqual(by(248).pantry, { minDays: 21, maxDays: 21 });     // 3 weeks
    assert.deepEqual(by(248).fridge, { minDays: 28, maxDays: 42 });     // 4-6 weeks
    assert.deepEqual(by(248).freezer, { minDays: 240, maxDays: 240 });  // 8 months
    assert.deepEqual(by(113).fridge, { minDays: 1, maxDays: 2 });       // whole chicken 1-2 days
    assert.equal(by(113).pantry, undefined);
    assert.deepEqual(by(338).pantry, { minDays: 730, maxDays: 730 });   // white rice 2 years
    assert.deepEqual(by(21).fridge, { minDays: 21, maxDays: 35 });      // eggs in shell 3-5 weeks
    assert.equal(by(21).freezer, undefined);                            // "Not Recommended"
    assert.equal(by(27).fridge, undefined);                             // milk: "Package use-by date"
    assert.deepEqual(by(27).freezer, { minDays: 90, maxDays: 90 });
    assert.deepEqual(by(1).fridge, { minDays: 30, maxDays: 60 });       // butter 1-2 months
    assert.equal(by(1).pantry, undefined);                              // butter pantry has a tip only
    assert.deepEqual(by(460).pantry, { minDays: 3, maxDays: 5 });       // homemade bread: plain column fallback
  });

  console.log("getShelfLifeDays");
  await test("fridge, freezer, pantry; counter reads pantry", () => {
    assert.equal(getShelfLifeDays(248, "fridge"), 28);
    assert.equal(getShelfLifeDays(248, "freezer"), 240);
    assert.equal(getShelfLifeDays(248, "pantry"), 21);
    assert.equal(getShelfLifeDays(248, "counter"), 21);
  });
  await test("null for unknown id, id 0, and storages with no numeric range", () => {
    assert.equal(getShelfLifeDays(999999, "fridge"), null);
    assert.equal(getShelfLifeDays(0, "fridge"), null);
    assert.equal(getShelfLifeDays(27, "fridge"), null);
    assert.equal(getShelfLifeDays(21, "freezer"), null);
    assert.equal(getShelfLifeDays(113, "counter"), null);
  });

  console.log("estimateExpiry with real data");
  const purchase = "2026-12-07";
  const match = (foodkeeperId: number, category: Category, confidence: number): Matcher =>
    async () => ({ foodkeeperId, category, confidence });
  await test("estimated tier, confident match: purchase + FoodKeeper minimum, no question for the user", async () => {
    const r = await estimateExpiry({ name: "Gala apples", storage: "fridge", purchaseDate: purchase }, match(248, "produce", 0.9));
    assert.equal(r.expiryDate, addDays(purchase, 28));
    assert.equal(r.dateSource, "estimated"); assert.equal(r.needsUserDate, false);
    assert.equal(r.foodkeeperId, 248); assert.equal(r.note, undefined);
    const p = await estimateExpiry({ name: "Gala apples", storage: "pantry", purchaseDate: purchase }, match(248, "produce", 0.9));
    assert.equal(p.expiryDate, addDays(purchase, 21));
  });
  await test("strict tier: real shelf life is used but the user is still asked for the printed date", async () => {
    const r = await estimateExpiry({ name: "Whole chicken", storage: "fridge", purchaseDate: purchase }, match(113, "poultry", 0.95));
    assert.equal(r.expiryDate, addDays(purchase, 1));
    assert.equal(r.tier, "strict"); assert.equal(r.needsUserDate, true); assert.equal(r.note, NOTES.strictNeedsLabel);
  });
  await test("entry without a range for that storage: conservative default and a question", async () => {
    const r = await estimateExpiry({ name: "Milk", storage: "fridge", purchaseDate: purchase }, match(27, "dairy", 0.9));
    assert.equal(r.expiryDate, addDays(purchase, 2));
    assert.equal(r.needsUserDate, true); assert.equal(r.note, NOTES.noShelfLife);
  });
  await test("low confidence never goes above the conservative default", async () => {
    const r = await estimateExpiry({ name: "apples?", storage: "pantry", purchaseDate: purchase }, match(248, "produce", 0.4));
    assert.equal(r.expiryDate, addDays(purchase, 2));
    assert.equal(r.needsUserDate, true); assert.equal(r.note, NOTES.lowConfidence);
  });
  await test("an id that is not in the dataset (an AI guess) gets no shelf life", async () => {
    const r = await estimateExpiry({ name: "Mystery", storage: "fridge", purchaseDate: purchase }, match(424242, "produce", 0.9));
    assert.equal(r.expiryDate, addDays(purchase, 2)); assert.equal(r.needsUserDate, true);
  });
  await test("a printed label date still wins over FoodKeeper", async () => {
    const r = await estimateExpiry({ name: "Gala apples", storage: "fridge", purchaseDate: purchase, labelExpiryDate: "2026-12-20" }, match(248, "produce", 0.9));
    assert.equal(r.expiryDate, "2026-12-20"); assert.equal(r.dateSource, "label"); assert.equal(r.needsUserDate, false);
  });

  console.log(`\n${passed} tests passed`);
}

main();
