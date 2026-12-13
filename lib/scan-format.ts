import type { IndianLabelAnalysis, NutritionTable } from "@/lib/indian-label";
import type { Scan } from "@/lib/mock-data";

export function scanFromAnalysis(
  analysis: IndianLabelAnalysis,
  labelText: string,
  fileName: string,
  id = "",
  createdAt?: string,
  originalLabelText?: string,
): Scan {
  const nutritionTable = analysis.facts.nutritionTables.find((table) => table.basis === "per_100g" || table.basis === "per_100ml") ??
    analysis.facts.nutritionTables[0];
  const nutritionValue = (key: keyof NutritionTable["values"]) => nutritionTable?.values[key].value ?? null;
  const sugar = nutritionValue("totalSugarsG");
  const protein = nutritionValue("proteinG");
  const categoryMap = {
    base: "base",
    oil_fat: "oil_fat",
    dairy: "dairy",
    sweetener: "sweetener",
    preservative: "other",
    acidity_regulator: "other",
    emulsifier: "other",
    leavening_agent: "other",
    flavour_enhancer: "other",
    other: "other",
    unknown: "other",
  } as const;
  const precautionaryPrefix = (type: string) => type === "facility"
    ? "Facility warning"
    : type === "may_contain"
      ? "May contain"
      : "Allergen statement";

  return {
    id,
    name: analysis.facts.productName.value ?? "Unidentified packaged product",
    brand: analysis.facts.brand.value ?? "Brand not identified",
    category: analysis.facts.category.value ?? "Packaged food",
    date: createdAt && Number.isFinite(Date.parse(createdAt))
      ? new Date(createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
      : "Just now",
    score: null,
    icon: "📦",
    color: "bg-[#f1f3f0]",
    calories: nutritionValue("energyKcal"),
    sugar: sugar === null ? null : `${sugar}g`,
    protein: protein === null ? null : `${protein}g`,
    sodium: nutritionValue("sodiumMg"),
    nutritionBasis: nutritionTable?.basis ?? "unknown",
    note: analysis.interpretation.summary,
    ingredients: analysis.facts.ingredients.map((ingredient) => ({
      name: ingredient.name,
      detail: ingredient.explanation,
      evidence: ingredient.evidence,
      tone: analysis.interpretation.ingredientsToExamine.some((name) => name.toLocaleLowerCase() === ingredient.name.toLocaleLowerCase()) ? "watch" : "neutral",
      category: categoryMap[ingredient.category],
    })),
    allergens: [
      ...analysis.facts.allergens.declared.map((item) => `Contains: ${item.name}`),
      ...analysis.facts.allergens.precautionary.map((item) => `${precautionaryPrefix(item.statementType)}: ${item.name}`),
    ],
    insights: analysis.interpretation.ingredientsToExamine,
    concerns: analysis.facts.allergens.precautionary.map((item) => `${precautionaryPrefix(item.statementType)}: ${item.name}`),
    uploadedFileName: fileName,
    labelText,
    originalLabelText,
    labelAnalysis: analysis,
  };
}
