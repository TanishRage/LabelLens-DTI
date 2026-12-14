export type EvidenceSource = "ocr" | "image" | "both" | "unknown";
export type NutritionBasis = "per_100g" | "per_100ml" | "per_serving" | "unknown";
export type IngredientCategory =
  | "base"
  | "oil_fat"
  | "dairy"
  | "sweetener"
  | "preservative"
  | "acidity_regulator"
  | "emulsifier"
  | "leavening_agent"
  | "flavour_enhancer"
  | "other"
  | "unknown";

export type EvidenceValue = {
  value: string | null;
  evidence: string | null;
  source: EvidenceSource;
};

export type NutritionValue = {
  value: number | null;
  unit: string;
  evidence: string | null;
};

export type NutritionTable = {
  basis: NutritionBasis;
  servingSize: string | null;
  evidence: string | null;
  values: {
    energyKcal: NutritionValue;
    proteinG: NutritionValue;
    carbohydratesG: NutritionValue;
    totalSugarsG: NutritionValue;
    addedSugarsG: NutritionValue;
    totalFatG: NutritionValue;
    saturatedFatG: NutritionValue;
    transFatG: NutritionValue;
    dietaryFibreG: NutritionValue;
    sodiumMg: NutritionValue;
  };
};

export type AllergenStatementType = "contains" | "may_contain" | "facility" | "unknown";

export type IndianLabelAnalysis = {
  facts: {
    productName: EvidenceValue;
    brand: EvidenceValue;
    category: EvidenceValue;
    vegetarian: {
      status: "vegetarian" | "non_vegetarian" | "uncertain";
      mark: "green" | "brown" | "not_detected" | "uncertain";
      evidence: string[];
      source: EvidenceSource;
      confidence: number;
    };
    ingredients: {
      name: string;
      evidence: string;
      explanation: string;
      function: string | null;
      category: IngredientCategory;
      considerations: string[];
      additiveCode: string | null;
      additiveCommonName: string | null;
    }[];
    nutritionTables: NutritionTable[];
    allergens: {
      declared: { name: string; evidence: string }[];
      precautionary: {
        name: string;
        evidence: string;
        statementType: AllergenStatementType;
      }[];
    };
    fssai: {
      licenceNumber: string | null;
      evidence: string | null;
      verification: "not_verified";
    };
    packaging: {
      bestBefore: EvidenceValue;
      manufacturedDate: EvidenceValue;
      batchNumber: EvidenceValue;
    };
  };
  interpretation: {
    summary: string;
    ingredientsToExamine: string[];
    dietaryCompatibility: {
      preference: string;
      status: "compatible" | "potential_conflict" | "not_indicated" | "uncertain";
      evidence: string[];
    }[];
  };
  reliability: {
    ocrConfidence: number;
    missingInformation: string[];
    uncertainNotes: string[];
  };
};

export type LabelSignals = {
  ingredientsSection: string | null;
  nutritionBasisHints: NutritionBasis[];
  fssaiLicenceNumbers: string[];
  allergenStatements: {
    statementType: AllergenStatementType;
    allergens: string[];
    evidence: string;
  }[];
  vegetarianTextMarker: "vegetarian" | "non_vegetarian" | null;
  additives: { code: string; commonName: string | null; evidence: string }[];
};

const allergenPatterns: { name: string; pattern: RegExp }[] = [
  { name: "Milk and milk products", pattern: /\b(?:milk|dairy|casein|whey|lactose)\b|दूध|दुग्ध/i },
  { name: "Peanuts", pattern: /\b(?:peanuts?|groundnuts?)\b|मूंगफली/i },
  { name: "Tree nuts", pattern: /\b(?:tree nuts?|almond|cashew|pistachio|walnut|hazelnut|pecan)\b|बादाम|काजू|अखरोट/i },
  { name: "Soy", pattern: /\b(?:soy|soya|soybean)\b|सोया/i },
  { name: "Wheat and gluten-containing cereals", pattern: /\b(?:wheat|gluten|barley|rye|oats?)\b|गेहूं|ग्लूटेन|जौ/i },
  { name: "Mustard", pattern: /\bmustard\b|सरसों|राई/i },
  { name: "Sesame", pattern: /\b(?:sesame|til)\b|तिल/i },
  { name: "Eggs", pattern: /\beggs?\b|अंडा|अंडे/i },
  { name: "Fish", pattern: /\bfish\b|मछली/i },
  { name: "Crustaceans", pattern: /\b(?:crustaceans?|shrimp|prawn|crab|lobster)\b|झींगा/i },
];

const additiveNames: Record<string, string> = {
  "211": "Sodium benzoate",
  "322": "Lecithins",
  "330": "Citric acid",
  "471": "Mono- and diglycerides of fatty acids",
  "500": "Sodium carbonates",
  "621": "Monosodium glutamate",
};

const additiveDetails: Record<string, { category: IngredientCategory; explanation: string; function: string }> = {
  "211": { category: "preservative", explanation: "Sodium benzoate is a preservative used to help limit spoilage in some foods.", function: "Preservative.", },
  "322": { category: "emulsifier", explanation: "Lecithins help ingredients such as oil and water mix and remain evenly distributed.", function: "Emulsifier.", },
  "330": { category: "acidity_regulator", explanation: "Citric acid is used to adjust acidity and can contribute a tart taste.", function: "Acidity regulator.", },
  "471": { category: "emulsifier", explanation: "Mono- and diglycerides of fatty acids help fats mix with other ingredients.", function: "Emulsifier.", },
  "500": { category: "leavening_agent", explanation: "Sodium carbonates are used for raising or acidity-control functions, depending on the product.", function: "Raising agent or acidity regulator.", },
  "621": { category: "flavour_enhancer", explanation: "Monosodium glutamate is a flavour enhancer used to add or intensify savoury taste.", function: "Flavour enhancer.", },
};

const ingredientHeadings = /^(?:ingredients?(?:\s+list)?|composition|सामग्री|अवयव|संघटन)\s*[:：-]?\s*/i;
const nextSectionHeading = /^(?:nutrition(?:al)?\s+information|nutrition(?:\s+facts)?|allergen(?:s| advice)?|contains\b|may\s+contain\b|manufactured\b|storage\b|directions\b|पोषण|एलर्जी|भंडारण)\b/i;

function extractIngredientsSection(lines: string[]) {
  const start = lines.findIndex((line) => ingredientHeadings.test(line));
  if (start < 0) return null;

  const firstLine = lines[start].replace(ingredientHeadings, "").trim();
  const section = firstLine ? [firstLine] : [];
  for (let index = start + 1; index < lines.length && index <= start + 15; index += 1) {
    if (nextSectionHeading.test(lines[index])) break;
    section.push(lines[index]);
    if (section.join(" ").length > 1600) break;
  }
  const result = section.join(" ").trim();
  return result || null;
}

function extractAllergenStatements(text: string) {
  const statements: LabelSignals["allergenStatements"] = [];
  const expression = /(?:may\s+(?:also\s+)?contain|manufactured\s+in[^.\n;]{0,80}(?:facility|factory|premises)|processed\s+in[^.\n;]{0,80}(?:facility|factory|premises)|shared\s+(?:equipment|facility)|contains|allergen\s+advice|इसमें\s+हो\s+सकता\s+है|निर्मित\s+कारखाने)[^\n.;]{0,180}/gi;
  for (const match of text.matchAll(expression)) {
    const evidence = match[0].trim();
    const lower = evidence.toLocaleLowerCase();
    const statementType: AllergenStatementType = /may\s+(?:also\s+)?contain|हो\s+सकता\s+है/.test(lower)
      ? "may_contain"
      : /manufactured|processed|shared|कारखाने/.test(lower)
        ? "facility"
        : /\bcontains\b|allergen\s+advice/.test(lower)
          ? "contains"
          : "unknown";
    const allergens = allergenPatterns.filter(({ pattern }) => pattern.test(evidence)).map(({ name }) => name);
    if (allergens.length) statements.push({ statementType, allergens, evidence });
  }
  return statements;
}

export function extractLabelSignals(text: string): LabelSignals {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const lower = text.toLocaleLowerCase();
  const nutritionBasisHints: NutritionBasis[] = [];
  if (/\bper\s*100\s*(?:g|gm|grams?)\b|प्रति\s*100\s*(?:ग्राम|g)/i.test(text)) nutritionBasisHints.push("per_100g");
  if (/\bper\s*100\s*(?:ml|millilit(?:er|re)s?)\b|प्रति\s*100\s*(?:मिलीलीटर|ml)/i.test(text)) nutritionBasisHints.push("per_100ml");
  if (/\bper\s+(?:serving|serve)\b|\bserving\s+size\b|प्रति\s+(?:सर्विंग|खुराक)\b|सेवारत\s+आकार/i.test(text)) nutritionBasisHints.push("per_serving");

  const fssaiLicenceNumbers = [...text.matchAll(/\bfssai\b[^\d]{0,80}(\d{14})|(?:\blic(?:ence|ense)?\.?\s*(?:no\.?|number)?)[^\d]{0,40}(\d{14})[^\n]{0,40}\bfssai\b|(\d{14})[^\n]{0,40}\bfssai\b/gi)]
    .map((match) => match[1] ?? match[2] ?? match[3])
    .filter((number): number is string => typeof number === "string");
  const allergenStatements = extractAllergenStatements(text);
  const additives: LabelSignals["additives"] = [];
  for (const match of text.matchAll(/\b(?:ins|e)\s*[-.:]?\s*(\d{3,4})(?:\s*\([ivx]+\))?/gi)) {
    const code = match[1];
    const evidence = match[0].trim();
    if (!additives.some((item) => item.code === code)) {
      additives.push({ code, commonName: additiveNames[code] ?? null, evidence });
    }
  }

  let vegetarianTextMarker: LabelSignals["vegetarianTextMarker"] = null;
  if (/\bnon[\s-]?veg(?:etarian)?\b|\bnon[\s-]?vegetarian\b|मांसाहारी/i.test(lower)) {
    vegetarianTextMarker = "non_vegetarian";
  } else if (/\bvegetarian\b|\bveg(?:etarian)?\b|शाकाहारी/i.test(lower)) {
    vegetarianTextMarker = "vegetarian";
  }

  return {
    ingredientsSection: extractIngredientsSection(lines),
    nutritionBasisHints: [...new Set(nutritionBasisHints)],
    fssaiLicenceNumbers: [...new Set(fssaiLicenceNumbers)],
    allergenStatements,
    vegetarianTextMarker,
    additives,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function isEvidenceValue(value: unknown): value is EvidenceValue {
  if (!isRecord(value)) return false;
  return isNullableString(value.value) &&
    isNullableString(value.evidence) &&
    ["ocr", "image", "both", "unknown"].includes(String(value.source));
}

function isNutritionValue(value: unknown): value is NutritionValue {
  if (!isRecord(value)) return false;
  return (value.value === null || (typeof value.value === "number" && Number.isFinite(value.value) && value.value >= 0)) &&
    typeof value.unit === "string" &&
    isNullableString(value.evidence);
}

const nutritionValueKeys = [
  "energyKcal",
  "proteinG",
  "carbohydratesG",
  "totalSugarsG",
  "addedSugarsG",
  "totalFatG",
  "saturatedFatG",
  "transFatG",
  "dietaryFibreG",
  "sodiumMg",
] as const;

function isNutritionValues(value: unknown) {
  return isRecord(value) && nutritionValueKeys.every((key) => isNutritionValue(value[key]));
}

export function isIndianLabelAnalysis(value: unknown): value is IndianLabelAnalysis {
  if (!isRecord(value) || !isRecord(value.facts) || !isRecord(value.interpretation) || !isRecord(value.reliability)) return false;
  const facts = value.facts;
  const vegetarian = facts.vegetarian;
  const ingredients = facts.ingredients;
  const tables = facts.nutritionTables;
  const allergens = facts.allergens;
  const fssai = facts.fssai;
  const packaging = facts.packaging;
  const dietary = value.interpretation.dietaryCompatibility;
  if (!isEvidenceValue(facts.productName) || !isEvidenceValue(facts.brand) || !isEvidenceValue(facts.category)) return false;
  if (!isRecord(vegetarian) || !["vegetarian", "non_vegetarian", "uncertain"].includes(String(vegetarian.status)) ||
    !["green", "brown", "not_detected", "uncertain"].includes(String(vegetarian.mark)) ||
    !Array.isArray(vegetarian.evidence) || !vegetarian.evidence.every((item) => typeof item === "string") ||
    !["ocr", "image", "both", "unknown"].includes(String(vegetarian.source)) ||
    typeof vegetarian.confidence !== "number" || !Number.isFinite(vegetarian.confidence) ||
    vegetarian.confidence < 0 || vegetarian.confidence > 100) return false;
  if (!Array.isArray(ingredients) || !ingredients.every((ingredient) =>
    isRecord(ingredient) &&
    typeof ingredient.name === "string" &&
    typeof ingredient.evidence === "string" &&
    typeof ingredient.explanation === "string" &&
    isNullableString(ingredient.function) &&
    ["base", "oil_fat", "dairy", "sweetener", "preservative", "acidity_regulator", "emulsifier", "leavening_agent", "flavour_enhancer", "other", "unknown"].includes(String(ingredient.category)) &&
    Array.isArray(ingredient.considerations) && ingredient.considerations.every((item) => typeof item === "string") &&
    isNullableString(ingredient.additiveCode) && isNullableString(ingredient.additiveCommonName))) return false;
  if (!Array.isArray(tables) || !tables.every((table) =>
    isRecord(table) &&
    ["per_100g", "per_100ml", "per_serving", "unknown"].includes(String(table.basis)) &&
    isNullableString(table.servingSize) &&
    isNullableString(table.evidence) &&
    isNutritionValues(table.values))) return false;
  if (!isRecord(allergens) || !Array.isArray(allergens.declared) || !Array.isArray(allergens.precautionary)) return false;
  if (!allergens.declared.every((item) => isRecord(item) && typeof item.name === "string" && typeof item.evidence === "string")) return false;
  if (!allergens.precautionary.every((item) => isRecord(item) && typeof item.name === "string" && typeof item.evidence === "string" &&
    ["contains", "may_contain", "facility", "unknown"].includes(String(item.statementType)))) return false;
  if (!isRecord(fssai) ||
    !isNullableString(fssai.licenceNumber) ||
    (fssai.licenceNumber !== null && (!/^\d{14}$/.test(fssai.licenceNumber) || typeof fssai.evidence !== "string")) ||
    !isNullableString(fssai.evidence) ||
    fssai.verification !== "not_verified") return false;
  if (!isRecord(packaging) || !isEvidenceValue(packaging.bestBefore) || !isEvidenceValue(packaging.manufacturedDate) || !isEvidenceValue(packaging.batchNumber)) return false;
  if (typeof value.interpretation.summary !== "string" || !Array.isArray(value.interpretation.ingredientsToExamine) ||
    !value.interpretation.ingredientsToExamine.every((item) => typeof item === "string") || !Array.isArray(dietary)) return false;
  if (!dietary.every((item) => isRecord(item) && typeof item.preference === "string" &&
    ["compatible", "potential_conflict", "not_indicated", "uncertain"].includes(String(item.status)) &&
    Array.isArray(item.evidence) && item.evidence.every((evidence) => typeof evidence === "string"))) return false;
  return typeof value.reliability.ocrConfidence === "number" &&
    Number.isFinite(value.reliability.ocrConfidence) &&
    value.reliability.ocrConfidence >= 0 && value.reliability.ocrConfidence <= 100 &&
    Array.isArray(value.reliability.missingInformation) && value.reliability.missingInformation.every((item) => typeof item === "string") &&
    Array.isArray(value.reliability.uncertainNotes) && value.reliability.uncertainNotes.every((item) => typeof item === "string");
}

export function applyLabelSignals(analysis: IndianLabelAnalysis, signals: LabelSignals, ocrConfidence: number): IndianLabelAnalysis {
  const ingredientByCode = new Map(signals.additives.map((additive) => [additive.code, additive]));
  const ingredients = analysis.facts.ingredients.map((ingredient) => {
    const matched = ingredient.additiveCode
      ? ingredientByCode.get(ingredient.additiveCode.replace(/^INS\s*/i, "").replace(/^E/i, ""))
      : signals.additives.find((additive) => ingredient.evidence.toLocaleLowerCase().includes(additive.evidence.toLocaleLowerCase()));
    return matched
      ? { ...ingredient, additiveCode: `INS ${matched.code}`, additiveCommonName: matched.commonName ?? ingredient.additiveCommonName }
      : ingredient;
  });
  for (const additive of signals.additives) {
    const commonName = additive.commonName ?? `Food additive INS ${additive.code}`;
    const alreadyListed = ingredients.some((ingredient) =>
      ingredient.additiveCode?.replace(/^INS\s*/i, "").replace(/^E/i, "") === additive.code ||
      ingredient.name.toLocaleLowerCase().includes(commonName.toLocaleLowerCase()),
    );
    if (alreadyListed) continue;
    const details = additiveDetails[additive.code];
    ingredients.push({
      name: commonName,
      evidence: additive.evidence,
      explanation: details?.explanation ?? "This additive number appears in the ingredient text. Its specific function is not identified from the available label.",
      function: details?.function ?? null,
      category: details?.category ?? "unknown",
      considerations: ["An INS number alone does not indicate a safety concern."],
      additiveCode: `INS ${additive.code}`,
      additiveCommonName: additive.commonName,
    });
  }
  const numberFromOcr = signals.fssaiLicenceNumbers[0] ?? null;
  const fssaiEvidence = numberFromOcr
    ? `FSSAI ${numberFromOcr}`
    : null;
  const allergenStatements = signals.allergenStatements;
  const declaredAllergens = allergenStatements
    .filter((statement) => statement.statementType === "contains")
    .flatMap((statement) => statement.allergens.map((name) => ({ name, evidence: statement.evidence })));
  const precautionaryAllergens = allergenStatements
    .filter((statement) => statement.statementType !== "contains")
    .flatMap((statement) => statement.allergens.map((name) => ({
      name,
      evidence: statement.evidence,
      statementType: statement.statementType,
    })));
  return {
    ...analysis,
    facts: {
      ...analysis.facts,
      ingredients,
      allergens: {
        declared: [...analysis.facts.allergens.declared, ...declaredAllergens]
          .filter((item, index, list) => list.findIndex((other) => other.name.toLocaleLowerCase() === item.name.toLocaleLowerCase()) === index),
        precautionary: [...analysis.facts.allergens.precautionary, ...precautionaryAllergens]
          .filter((item, index, list) => list.findIndex((other) =>
            other.name.toLocaleLowerCase() === item.name.toLocaleLowerCase() && other.statementType === item.statementType,
          ) === index),
      },
      fssai: {
        licenceNumber: numberFromOcr ?? analysis.facts.fssai.licenceNumber,
        evidence: fssaiEvidence ?? analysis.facts.fssai.evidence,
        verification: "not_verified",
      },
    },
    reliability: {
      ...analysis.reliability,
      ocrConfidence,
      uncertainNotes: [
        ...new Set([
          ...analysis.reliability.uncertainNotes,
          ...(signals.fssaiLicenceNumbers.length ? ["FSSAI licence number detected in OCR; validity has not been checked."] : []),
        ]),
      ],
    },
  };
}

export function additiveNameFor(code: string) {
  return additiveNames[code.replace(/^INS\s*/i, "").replace(/^E/i, "")] ?? null;
}
