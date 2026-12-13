import type { IndianLabelAnalysis } from "@/lib/indian-label";

export type Scan = {
  id: string;
  name: string;
  brand: string;
  category: string;
  date: string;
  score: number | null;
  icon: string;
  color: string;
  calories: number | null;
  sugar: string | null;
  protein: string | null;
  sodium: number | null;
  note: string;
  ingredients: {
    name: string;
    detail: string;
    tone: "good" | "watch" | "neutral";
    category?: "base" | "fat" | "oil_fat" | "sweetener" | "dairy" | "preservative" | "acidity_regulator" | "emulsifier" | "leavening_agent" | "flavour_enhancer" | "mineral" | "cocoa" | "other" | "unknown";
    evidence?: string;
  }[];
  allergens: string[];
  insights: string[];
  concerns: string[];
  uploadedFileName?: string;
  labelText?: string;
  originalLabelText?: string;
  labelAnalysis?: IndianLabelAnalysis;
  nutritionBasis?: import("@/lib/indian-label").NutritionBasis;
};

export const recentScans: Scan[] = [
  {
    id: "oat-milk-original",
    name: "Oat Milk Original",
    brand: "Minor Figures",
    category: "Plant-based milk",
    date: "Today, 10:42 AM",
    score: 86,
    icon: "🥛",
    color: "bg-[#f3eee4]",
    calories: 46,
    sugar: "3.2g",
    protein: "1.1g",
    sodium: 42,
    nutritionBasis: "per_100ml",
    note: "This oat drink lists a short ingredient list and 3.2g of sugars per 100ml. Consider how it fits your preferences and portion size.",
    ingredients: [
      { name: "Oat base", detail: "Wholegrain oats and water", tone: "good", category: "base" },
      { name: "Sunflower oil", detail: "Adds a smooth, creamy texture", tone: "neutral", category: "fat" },
      { name: "Sea salt", detail: "A small amount for balance", tone: "neutral", category: "mineral" },
    ],
    allergens: ["Oats (gluten may be present depending on processing)"],
    insights: ["The label lists no added sugar.", "Oats contribute most of the carbohydrates in this drink."],
    concerns: ["Contains oats; check the package if you avoid gluten, as cross-contact practices vary."],
  },
  {
    id: "greek-style-yogurt",
    name: "Greek Style Yogurt",
    brand: "The Collective",
    category: "Dairy",
    date: "Yesterday",
    score: 72,
    icon: "🥣",
    color: "bg-[#f4e9e9]",
    calories: 128,
    sugar: "5.4g",
    protein: "8.9g",
    sodium: 52,
    nutritionBasis: "per_100g",
    note: "This yogurt provides 8.9g of protein and 5.4g of sugars per 100g. Its ingredient list includes cane sugar.",
    ingredients: [
      { name: "Cultured milk", detail: "Provides protein and calcium", tone: "good", category: "dairy" },
      { name: "Cream", detail: "Contributes to the rich texture", tone: "neutral", category: "dairy" },
      { name: "Cane sugar", detail: "Added for sweetness", tone: "watch", category: "sweetener" },
    ],
    allergens: ["Milk"],
    insights: ["Cultured milk is the first listed ingredient.", "The label lists 8.9g of protein per 100g."],
    concerns: ["Contains milk and cream.", "Cane sugar is included in the ingredients."],
  },
  {
    id: "almond-butter",
    name: "Almond Butter",
    brand: "Pip & Nut",
    category: "Spreads",
    date: "Mon, 4:18 PM",
    score: 94,
    icon: "🥜",
    color: "bg-[#f3eee2]",
    calories: 614,
    sugar: "4.2g",
    protein: "21.2g",
    sodium: 15,
    nutritionBasis: "per_100g",
    note: "The listed ingredients are roasted almonds and sea salt. Per 100g, this spread is energy-dense and contains 21.2g of protein.",
    ingredients: [
      { name: "Roasted almonds", detail: "A source of fats and protein", tone: "good", category: "base" },
      { name: "Sea salt", detail: "A small amount for flavour", tone: "neutral", category: "mineral" },
    ],
    allergens: ["Almonds (tree nut)"],
    insights: ["The ingredient list contains two items.", "Almonds are the first listed ingredient."],
    concerns: ["Contains almonds, a tree nut."],
  },
  {
    id: "dark-chocolate-70",
    name: "Dark Chocolate 70%",
    brand: "Tony's Chocolonely",
    category: "Treats",
    date: "Sun, 1:05 PM",
    score: 68,
    icon: "🍫",
    color: "bg-[#efe9e5]",
    calories: 579,
    sugar: "29g",
    protein: "7.8g",
    sodium: 12,
    nutritionBasis: "per_100g",
    note: "This 70% dark chocolate lists cocoa mass, cane sugar, and cocoa butter. Per 100g, it contains 29g of sugars.",
    ingredients: [
      { name: "Cocoa mass", detail: "The base of dark chocolate", tone: "good", category: "cocoa" },
      { name: "Cane sugar", detail: "Balances the natural bitterness", tone: "watch", category: "sweetener" },
      { name: "Cocoa butter", detail: "Naturally present in cocoa beans", tone: "neutral", category: "fat" },
    ],
    allergens: ["May contain milk, soy, and nuts (check package statement)"],
    insights: ["Cocoa mass is the first listed ingredient.", "The label lists 29g of sugars per 100g."],
    concerns: ["Cane sugar is included in the ingredients.", "Check the package for its full allergen and cross-contact statement."],
  },
];

export const profile = {
  name: "Alex Morgan",
  email: "alex.morgan@email.com",
  initials: "AM",
  dietaryPreferences: ["Plant-forward", "Low added sugar"],
  scansThisMonth: 24,
  savedProducts: 8,
};

export type DashboardSections = {
  statistics: boolean;
  history: boolean;
  scanShelf: boolean;
  suggestions: boolean;
};

export type UserPreferences = {
  dietaryPreferences: string[];
  vegetarian: boolean;
  vegan: boolean;
  avoidGluten: boolean;
  avoidLactose: boolean;
  monitoredIngredients: string[];
  allergenAlerts: boolean;
  dashboardSections: DashboardSections;
};

export const defaultPreferences: UserPreferences = {
  dietaryPreferences: profile.dietaryPreferences,
  vegetarian: false,
  vegan: false,
  avoidGluten: false,
  avoidLactose: false,
  monitoredIngredients: [],
  allergenAlerts: true,
  dashboardSections: {
    statistics: true,
    history: true,
    scanShelf: true,
    suggestions: true,
  },
};
