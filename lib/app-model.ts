import type { IndianLabelAnalysis, NutritionBasis } from "@/lib/indian-label";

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
  nutritionBasis?: NutritionBasis;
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
  dietaryPreferences: [],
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
