import type { NutritionTable } from "@/lib/indian-label";
import type { Scan } from "@/lib/app-model";

export const comparisonMetrics = [
  { label: "Energy", key: "energyKcal", unit: "kcal" },
  { label: "Protein", key: "proteinG", unit: "g" },
  { label: "Total sugars", key: "totalSugarsG", unit: "g" },
  { label: "Added sugars", key: "addedSugarsG", unit: "g" },
  { label: "Saturated fat", key: "saturatedFatG", unit: "g" },
  { label: "Trans fat", key: "transFatG", unit: "g" },
  { label: "Sodium", key: "sodiumMg", unit: "mg" },
] as const;

export type ComparisonMetricKey = (typeof comparisonMetrics)[number]["key"];
export type ComparableNutrition = {
  value: number;
  basisKey: string;
  basisLabel: string;
};

function parseServingQuantity(value: string | null) {
  if (!value) return null;
  const parsed = /^\s*(\d+(?:\.\d+)?)\s*(g|gm|grams?|ml|millilit(?:er|re)s?)\s*$/i.exec(value);
  if (!parsed) return null;
  const quantity = Number(parsed[1]);
  if (!Number.isFinite(quantity) || quantity <= 0) return null;
  const unit = parsed[2].toLocaleLowerCase();
  const basis = unit === "ml" || unit.startsWith("milliliter") || unit.startsWith("millilitre") ? "per_100ml" : "per_100g";
  return { quantity, basis };
}

function getScanFallbackValue(scan: Scan, key: ComparisonMetricKey) {
  if (key === "energyKcal") return scan.calories;
  if (key === "sodiumMg") return scan.sodium;
  if (key === "totalSugarsG") {
    if (scan.sugar === null) return null;
    const value = Number.parseFloat(scan.sugar.replace(/[^\d.]/g, ""));
    return Number.isFinite(value) ? value : null;
  }
  if (key === "proteinG") {
    if (scan.protein === null) return null;
    const value = Number.parseFloat(scan.protein.replace(/[^\d.]/g, ""));
    return Number.isFinite(value) ? value : null;
  }
  return null;
}

function getTableMetric(table: NutritionTable, key: ComparisonMetricKey): ComparableNutrition | null {
  const value = table.values[key].value;
  if (value === null || !Number.isFinite(value)) return null;
  if (table.basis === "per_100g" || table.basis === "per_100ml") {
    return { value, basisKey: table.basis, basisLabel: table.basis === "per_100g" ? "per 100 g" : "per 100 ml" };
  }
  if (table.basis === "per_serving") {
    const serving = parseServingQuantity(table.servingSize);
    if (serving) {
      return {
        value: value * (100 / serving.quantity),
        basisKey: serving.basis,
        basisLabel: serving.basis === "per_100g" ? "normalized per 100 g" : "normalized per 100 ml",
      };
    }
    const servingLabel = table.servingSize?.trim().toLocaleLowerCase().replace(/\s+/g, " ");
    return servingLabel
      ? { value, basisKey: `per_serving:${servingLabel}`, basisLabel: `per serving (${table.servingSize})` }
      : null;
  }
  return null;
}

export function getComparableNutrition(scan: Scan, key: ComparisonMetricKey): ComparableNutrition | null {
  const tables = scan.labelAnalysis?.facts.nutritionTables ?? [];
  const available = tables
    .map((table) => getTableMetric(table, key))
    .filter((metric): metric is ComparableNutrition => metric !== null);
  if (available.length) {
    return available.sort((first, second) => {
      const priority = (basis: string) => basis === "per_100g" || basis === "per_100ml" ? 0 : basis.startsWith("per_serving:") ? 1 : 2;
      return priority(first.basisKey) - priority(second.basisKey);
    })[0];
  }

  const value = getScanFallbackValue(scan, key);
  if (value === null || !Number.isFinite(value)) return null;
  if (scan.nutritionBasis === "per_100g" || scan.nutritionBasis === "per_100ml") {
    return {
      value,
      basisKey: scan.nutritionBasis,
      basisLabel: scan.nutritionBasis === "per_100g" ? "per 100 g" : "per 100 ml",
    };
  }
  return null;
}

export function formatComparisonValue(value: number | null, unit: string) {
  if (value === null) return "Not identified";
  const formatted = Number.isInteger(value) ? String(value) : Number(value.toFixed(2)).toString();
  return `${formatted} ${unit}`;
}
