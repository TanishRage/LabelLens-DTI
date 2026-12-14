import assert from "node:assert/strict";
import test from "node:test";
import {
  applyLabelSignals,
  extractLabelSignals,
  isIndianLabelAnalysis,
  type IndianLabelAnalysis,
} from "./indian-label.ts";

const indianLabelSamples = [
  {
    name: "biscuits",
    text: "Ingredients: Refined wheat flour (maida), sugar, palm oil, milk solids, INS 322\nNutritional Information (per 100 g): Energy 450 kcal\nContains wheat and milk\nFSSAI Lic. No. 12345678901234",
    basis: "per_100g",
    allergen: "Wheat and gluten-containing cereals",
  },
  {
    name: "namkeen",
    text: "Composition: Gram flour, peanuts, edible vegetable oil, spices\nNutrition Facts per serving (30 g): Energy 160 kcal\nMay contain tree nuts and sesame",
    basis: "per_serving",
    allergen: "Tree nuts",
  },
  {
    name: "instant noodles",
    text: "Ingredients: Wheat flour, palm oil, salt, INS 621\nNutritional Information per 100 g: Protein 8 g\nContains wheat. May contain soy.",
    basis: "per_100g",
    allergen: "Soy",
  },
  {
    name: "dairy",
    text: "सामग्री: दूध, चीनी, INS 330\nपोषण संबंधी जानकारी प्रति 100 मिलीलीटर\nContains milk",
    basis: "per_100ml",
    allergen: "Milk and milk products",
  },
  {
    name: "beverage",
    text: "Ingredients: Water, mango pulp, sugar\nNutrition Information per 100 ml: Total Sugars 12 g, Added Sugars 10 g",
    basis: "per_100ml",
    allergen: null,
  },
  {
    name: "ready-to-eat food",
    text: "Ingredients: Rice, spices, mustard oil\nManufactured in a facility that also processes peanuts and sesame.",
    basis: null,
    allergen: "Peanuts",
  },
];

function validAnalysis(): IndianLabelAnalysis {
  const missingFact = { value: null, evidence: null, source: "unknown" as const };
  const missingNutrition = { value: null, unit: "g", evidence: null };
  return {
    facts: {
      productName: missingFact,
      brand: missingFact,
      category: missingFact,
      vegetarian: { status: "uncertain", mark: "uncertain", evidence: [], source: "unknown", confidence: 0 },
      ingredients: [],
      nutritionTables: [{
        basis: "unknown",
        servingSize: null,
        evidence: null,
        values: {
          energyKcal: { ...missingNutrition, unit: "kcal" },
          proteinG: missingNutrition,
          carbohydratesG: missingNutrition,
          totalSugarsG: missingNutrition,
          addedSugarsG: missingNutrition,
          totalFatG: missingNutrition,
          saturatedFatG: missingNutrition,
          transFatG: missingNutrition,
          dietaryFibreG: missingNutrition,
          sodiumMg: { ...missingNutrition, unit: "mg" },
        },
      }],
      allergens: { declared: [], precautionary: [] },
      fssai: { licenceNumber: null, evidence: null, verification: "not_verified" },
      packaging: {
        bestBefore: missingFact,
        manufacturedDate: missingFact,
        batchNumber: missingFact,
      },
    },
    interpretation: { summary: "Insufficient label evidence.", ingredientsToExamine: [], dietaryCompatibility: [] },
    reliability: { ocrConfidence: 0, missingInformation: ["Nutrition values"], uncertainNotes: [] },
  };
}

for (const sample of indianLabelSamples) {
  test(`extracts Indian label signals from ${sample.name}`, () => {
    const signals = extractLabelSignals(sample.text);
    if (sample.basis) assert.ok(signals.nutritionBasisHints.includes(sample.basis as typeof signals.nutritionBasisHints[number]));
    else assert.equal(signals.nutritionBasisHints.length, 0);
    if (sample.allergen) {
      assert.ok(signals.allergenStatements.some((statement) => statement.allergens.includes(sample.allergen!)));
    } else {
      assert.equal(signals.allergenStatements.length, 0);
    }
  });
}

test("keeps declared and precautionary allergen statements separate", () => {
  const signals = extractLabelSignals("Contains milk.\nMay contain peanuts.\nManufactured in a facility that also processes sesame.");
  assert.deepEqual(signals.allergenStatements.map((item) => item.statementType), ["contains", "may_contain", "facility"]);
  const analysis = applyLabelSignals(validAnalysis(), signals, 82);
  assert.deepEqual(analysis.facts.allergens.declared.map((item) => item.name), ["Milk and milk products"]);
  assert.deepEqual(analysis.facts.allergens.precautionary.map((item) => item.name), ["Peanuts", "Sesame"]);
});

test("detects INS names and only extracts FSSAI numbers with nearby label context", () => {
  const signals = extractLabelSignals("FSSAI Licence No 12345678901234\nINS 621, INS 330, INS 211, INS 322, INS 500, INS 471\nRegistration 1234567890123");
  assert.deepEqual(signals.fssaiLicenceNumbers, ["12345678901234"]);
  assert.deepEqual(signals.additives.map((item) => item.commonName), [
    "Monosodium glutamate",
    "Citric acid",
    "Sodium benzoate",
    "Lecithins",
    "Sodium carbonates",
    "Mono- and diglycerides of fatty acids",
  ]);
  const analysis = applyLabelSignals(validAnalysis(), signals, 91);
  assert.equal(analysis.facts.fssai.licenceNumber, "12345678901234");
  assert.equal(analysis.facts.fssai.verification, "not_verified");
  assert.equal(analysis.facts.ingredients.length, 6);
  assert.ok(analysis.facts.ingredients.some((item) => item.name === "Monosodium glutamate" && item.additiveCode === "INS 621"));
  assert.deepEqual(extractLabelSignals("Lic. No. 98765432109876 FSSAI").fssaiLicenceNumbers, ["98765432109876"]);
  assert.deepEqual(extractLabelSignals("Unrelated number 98765432109876").fssaiLicenceNumbers, []);
});

test("recognizes Hindi ingredient and allergen text without treating absent nutrition as zero", () => {
  const signals = extractLabelSignals("Ingredients: दूध, चीनी\nContains दूध\nपोषण संबंधी जानकारी प्रति 100 मिलीलीटर");
  assert.ok(signals.ingredientsSection?.includes("दूध"));
  assert.ok(signals.allergenStatements.some((statement) => statement.allergens.includes("Milk and milk products")));
  assert.deepEqual(signals.nutritionBasisHints, ["per_100ml"]);
  const analysis = applyLabelSignals(validAnalysis(), signals, 54);
  assert.equal(analysis.facts.nutritionTables[0].values.energyKcal.value, null);
});

test("does not invent nutrition basis or values when the label omits them", () => {
  const signals = extractLabelSignals("Ingredients: Rice, salt\nBest Before 6 months from packing");
  assert.deepEqual(signals.nutritionBasisHints, []);
  const analysis = validAnalysis();
  assert.equal(analysis.facts.nutritionTables[0].values.energyKcal.value, null);
  assert.equal(isIndianLabelAnalysis(analysis), true);
});

test("rejects malformed or out-of-range Gemini output", () => {
  assert.equal(isIndianLabelAnalysis({ facts: {}, interpretation: {}, reliability: {} }), false);
  const analysis = validAnalysis();
  analysis.reliability.ocrConfidence = 140;
  assert.equal(isIndianLabelAnalysis(analysis), false);
  analysis.reliability.ocrConfidence = Number.NaN;
  assert.equal(isIndianLabelAnalysis(analysis), false);
  analysis.reliability.ocrConfidence = 0;
  analysis.facts.vegetarian.confidence = Number.NaN;
  assert.equal(isIndianLabelAnalysis(analysis), false);
});

test("does not infer vegetarian status from OCR text signals alone", () => {
  const signals = extractLabelSignals("Brand name: Veggie Snack\nIngredients: Rice, spices");
  assert.equal(signals.vegetarianTextMarker, null);
  assert.equal(validAnalysis().facts.vegetarian.status, "uncertain");
});
