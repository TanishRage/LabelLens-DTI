import assert from "node:assert/strict";
import test from "node:test";
import type { IndianLabelAnalysis, NutritionTable } from "./indian-label.ts";
import type { Scan } from "./app-model.ts";
import { getComparableNutrition } from "./product-comparison.ts";

function makeScan(basis: NutritionTable["basis"], servingSize: string | null, energy: number | null): Scan {
  const missingFact = { value: null, evidence: null, source: "unknown" as const };
  const missingNutrition = { value: null, unit: "g", evidence: null };
  const table: NutritionTable = {
    basis,
    servingSize,
    evidence: null,
    values: {
      energyKcal: { ...missingNutrition, value: energy, unit: "kcal" },
      proteinG: missingNutrition,
      carbohydratesG: missingNutrition,
      totalSugarsG: { ...missingNutrition, value: 6 },
      addedSugarsG: missingNutrition,
      totalFatG: missingNutrition,
      saturatedFatG: missingNutrition,
      transFatG: missingNutrition,
      dietaryFibreG: missingNutrition,
      sodiumMg: { ...missingNutrition, unit: "mg" },
    },
  };
  const analysis: IndianLabelAnalysis = {
    facts: {
      productName: missingFact,
      brand: missingFact,
      category: missingFact,
      vegetarian: { status: "uncertain", mark: "uncertain", evidence: [], source: "unknown", confidence: 0 },
      ingredients: [],
      nutritionTables: [table],
      allergens: { declared: [], precautionary: [] },
      fssai: { licenceNumber: null, evidence: null, verification: "not_verified" },
      packaging: { bestBefore: missingFact, manufacturedDate: missingFact, batchNumber: missingFact },
    },
    interpretation: { summary: "", ingredientsToExamine: [], dietaryCompatibility: [] },
    reliability: { ocrConfidence: 0, missingInformation: [], uncertainNotes: [] },
  };
  return {
    id: "test-scan",
    name: "Test food",
    brand: "Example",
    category: "Packaged food",
    date: "",
    score: null,
    icon: "📦",
    color: "",
    calories: energy,
    sugar: null,
    protein: null,
    sodium: null,
    note: "",
    ingredients: [],
    allergens: [],
    insights: [],
    concerns: [],
    labelAnalysis: analysis,
  };
}

test("normalizes serving values to an equivalent per-100 g basis", () => {
  const serving = makeScan("per_serving", "30 g", 150);
  const reference = makeScan("per_100g", null, 500);

  assert.deepEqual(getComparableNutrition(serving, "energyKcal"), {
    value: 500,
    basisKey: "per_100g",
    basisLabel: "normalized per 100 g",
  });
  assert.equal(getComparableNutrition(serving, "energyKcal")?.basisKey, getComparableNutrition(reference, "energyKcal")?.basisKey);
});

test("keeps mass and volume comparisons on distinct bases", () => {
  const solid = makeScan("per_100g", null, 200);
  const drink = makeScan("per_100ml", null, 80);

  assert.notEqual(getComparableNutrition(solid, "energyKcal")?.basisKey, getComparableNutrition(drink, "energyKcal")?.basisKey);
});

test("does not compare missing values or serving values with no declared quantity", () => {
  const missing = makeScan("per_100g", null, null);
  const unknownServing = makeScan("per_serving", null, 100);

  assert.equal(getComparableNutrition(missing, "energyKcal"), null);
  assert.equal(getComparableNutrition(unknownServing, "energyKcal"), null);
});
