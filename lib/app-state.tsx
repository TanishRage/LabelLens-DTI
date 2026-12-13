"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { defaultPreferences, recentScans, type DashboardSections, type Scan, type UserPreferences } from "@/lib/mock-data";
import { isIndianLabelAnalysis } from "@/lib/indian-label";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

type AppStateValue = {
  scans: Scan[];
  preferences: UserPreferences;
  savedProductIds: string[];
  account: { fullName: string; email: string } | null;
  remoteMode: boolean;
  syncError: string;
  isReady: boolean;
  addScan: (scan: Scan, id?: string) => Scan;
  deleteScan: (id: string) => Promise<void>;
  updatePreferences: (preferences: UserPreferences) => void;
  clearSyncError: () => void;
  toggleSaved: (id: string) => void;
};

type PersistedPreferences = Omit<UserPreferences, "allergenAlerts" | "dashboardSections"> & {
  allergenAlerts?: boolean;
  dashboardSections?: Partial<DashboardSections>;
};

type PersistedState = {
  scans?: Scan[];
  preferences?: PersistedPreferences;
  savedProductIds?: string[];
};

const STORAGE_KEY = "labellens.app-state.v1";
const AppStateContext = createContext<AppStateValue | null>(null);

function isIngredient(value: unknown) {
  if (typeof value !== "object" || value === null) return false;
  const ingredient = value as Record<string, unknown>;
  return typeof ingredient.name === "string" &&
    typeof ingredient.detail === "string" &&
    (ingredient.tone === "good" || ingredient.tone === "watch" || ingredient.tone === "neutral") &&
    (ingredient.category === undefined ||
      ingredient.category === "base" ||
      ingredient.category === "fat" ||
      ingredient.category === "sweetener" ||
      ingredient.category === "oil_fat" ||
      ingredient.category === "dairy" ||
      ingredient.category === "preservative" ||
      ingredient.category === "acidity_regulator" ||
      ingredient.category === "emulsifier" ||
      ingredient.category === "leavening_agent" ||
      ingredient.category === "flavour_enhancer" ||
      ingredient.category === "mineral" ||
      ingredient.category === "cocoa" ||
      ingredient.category === "other" ||
      ingredient.category === "unknown") &&
    (ingredient.evidence === undefined || typeof ingredient.evidence === "string");
}

function isScan(value: unknown): value is Scan {
  if (typeof value !== "object" || value === null) return false;
  const scan = value as Record<string, unknown>;
  return typeof scan.id === "string" &&
    typeof scan.name === "string" &&
    typeof scan.brand === "string" &&
    typeof scan.category === "string" &&
    typeof scan.date === "string" &&
    (scan.score === null || typeof scan.score === "number") &&
    typeof scan.icon === "string" &&
    typeof scan.color === "string" &&
    (scan.calories === null || typeof scan.calories === "number") &&
    (scan.sugar === null || typeof scan.sugar === "string") &&
    (scan.protein === null || typeof scan.protein === "string") &&
    (scan.sodium === null || typeof scan.sodium === "number") &&
    typeof scan.note === "string" &&
    Array.isArray(scan.ingredients) &&
    scan.ingredients.every(isIngredient) &&
    Array.isArray(scan.allergens) &&
    scan.allergens.every((item) => typeof item === "string") &&
    Array.isArray(scan.insights) &&
    scan.insights.every((item) => typeof item === "string") &&
    Array.isArray(scan.concerns) &&
    scan.concerns.every((item) => typeof item === "string") &&
    (scan.uploadedFileName === undefined || typeof scan.uploadedFileName === "string") &&
    (scan.labelText === undefined || typeof scan.labelText === "string") &&
    (scan.originalLabelText === undefined || typeof scan.originalLabelText === "string") &&
    (scan.labelAnalysis === undefined || isIndianLabelAnalysis(scan.labelAnalysis)) &&
    (scan.nutritionBasis === undefined || ["per_100g", "per_100ml", "per_serving", "unknown"].includes(String(scan.nutritionBasis)));
}

function isScanList(value: unknown): value is Scan[] {
  return Array.isArray(value) && value.every(isScan);
}

function isPreferences(value: unknown): value is PersistedPreferences {
  if (typeof value !== "object" || value === null) return false;
  const preferences = value as Record<string, unknown>;
  const sections = preferences.dashboardSections;
  const validSections = sections === undefined || (
    typeof sections === "object" &&
    sections !== null &&
    (["statistics", "history", "scanShelf", "suggestions"] as const).every((key) => {
      const sectionValue = (sections as Record<string, unknown>)[key];
      return sectionValue === undefined || typeof sectionValue === "boolean";
    })
  );
  return Array.isArray(preferences.dietaryPreferences) &&
    preferences.dietaryPreferences.every((item) => typeof item === "string") &&
    typeof preferences.vegetarian === "boolean" &&
    typeof preferences.vegan === "boolean" &&
    typeof preferences.avoidGluten === "boolean" &&
    typeof preferences.avoidLactose === "boolean" &&
    Array.isArray(preferences.monitoredIngredients) &&
    preferences.monitoredIngredients.every((item) => typeof item === "string") &&
    (preferences.allergenAlerts === undefined || typeof preferences.allergenAlerts === "boolean") &&
    validSections;
}

export function AppStateProvider({ children }: { children: ReactNode }) {
  const remoteMode = isSupabaseConfigured();
  const [scans, setScans] = useState(() => remoteMode ? [] : recentScans);
  const [preferences, setPreferences] = useState(defaultPreferences);
  const [savedProductIds, setSavedProductIds] = useState<string[]>([]);
  const [account, setAccount] = useState<AppStateValue["account"]>(null);
  const [syncError, setSyncError] = useState("");
  const [isReady, setIsReady] = useState(false);
  const preferenceSaveQueue = useRef(Promise.resolve());

  useEffect(() => {
    if (remoteMode) {
      let active = true;
      let requestGeneration = 0;
      const supabase = createSupabaseBrowserClient();
      async function loadRemoteState() {
        const generation = ++requestGeneration;
        try {
          const profileResponse = await fetch("/api/profile", { cache: "no-store" });
          if (profileResponse.status === 401) {
            if (active && generation === requestGeneration) setIsReady(true);
            return;
          }
          if (!profileResponse.ok) throw new Error("Your account preferences could not be loaded.");
          const profilePayload: unknown = await profileResponse.json();
          const scansResponse = await fetch("/api/scans", { cache: "no-store" });
          if (!scansResponse.ok) throw new Error("Your scan history could not be loaded.");
          const scansPayload: unknown = await scansResponse.json();
          if (typeof profilePayload !== "object" || profilePayload === null ||
            typeof scansPayload !== "object" || scansPayload === null ||
            !("scans" in scansPayload) || !isScanList(scansPayload.scans)) {
            throw new Error("Your saved account data has an invalid format.");
          }
          const profileData = profilePayload as Record<string, unknown>;
          if (active && generation === requestGeneration) {
            setScans(scansPayload.scans);
            setAccount({
              fullName: typeof profileData.fullName === "string" ? profileData.fullName : "",
              email: typeof profileData.email === "string" ? profileData.email : "",
            });
            if (profileData.preferences !== null && profileData.preferences !== undefined) {
              if (!isPreferences(profileData.preferences)) throw new Error("Saved dietary preferences have an invalid format.");
              const savedPreferences = profileData.preferences as PersistedPreferences;
              setPreferences({
                ...defaultPreferences,
                ...savedPreferences,
                dashboardSections: {
                  ...defaultPreferences.dashboardSections,
                  ...savedPreferences.dashboardSections,
                },
              });
            }
            setSyncError("");
            setIsReady(true);
          }
        } catch (error) {
          console.error("Could not load remote LabelLens data.", error instanceof Error ? error.message : "UnknownError");
          if (active && generation === requestGeneration) {
            setSyncError("Your saved account data could not be loaded. Refresh to try again.");
            setIsReady(true);
          }
        }
      }
      const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
        window.setTimeout(() => {
          if (!active) return;
          if (session?.user) {
            if (event === "SIGNED_IN" || event === "INITIAL_SESSION" || event === "USER_UPDATED") {
              setScans([]);
              setPreferences(defaultPreferences);
              setAccount(null);
              setIsReady(false);
              void loadRemoteState();
            }
          } else if (event === "SIGNED_OUT" || event === "INITIAL_SESSION") {
            requestGeneration += 1;
            setScans([]);
            setPreferences(defaultPreferences);
            setAccount(null);
            setIsReady(true);
          }
        }, 0);
      });
      return () => {
        active = false;
        subscription.unsubscribe();
      };
    }

    let restoredState: PersistedState | null = null;
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (typeof parsed === "object" && parsed !== null) {
          const state = parsed as PersistedState;
          if (state.scans !== undefined && !isScanList(state.scans)) {
            throw new Error("Saved scan history has an invalid format.");
          }
          if (state.preferences !== undefined && !isPreferences(state.preferences)) {
            throw new Error("Saved preferences have an invalid format.");
          }
          if (state.savedProductIds !== undefined && (!Array.isArray(state.savedProductIds) || !state.savedProductIds.every((id) => typeof id === "string"))) {
            throw new Error("Saved product list has an invalid format.");
          }
          restoredState = state;
        } else {
          throw new Error("Saved LabelLens data has an invalid format.");
        }
      }
    } catch (error) {
      console.error("Could not load local LabelLens data.", error);
    }
    const timer = window.setTimeout(() => {
      if (restoredState?.scans) setScans(restoredState.scans);
      if (restoredState?.preferences) {
        setPreferences({
          ...defaultPreferences,
          ...restoredState.preferences,
          dashboardSections: {
            ...defaultPreferences.dashboardSections,
            ...restoredState.preferences.dashboardSections,
          },
        });
      }
      if (restoredState?.savedProductIds) setSavedProductIds(restoredState.savedProductIds);
      setIsReady(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [remoteMode]);

  useEffect(() => {
    if (!isReady || remoteMode) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ scans, preferences, savedProductIds }));
    } catch (error) {
      console.error("Could not save local LabelLens data.", error);
    }
  }, [isReady, remoteMode, scans, preferences, savedProductIds]);

  const addScan = useCallback((scan: Scan, id?: string) => {
    const savedScan = { ...scan, id: id ?? crypto.randomUUID() };
    setScans((current) => [savedScan, ...current]);
    return savedScan;
  }, []);

  const updatePreferences = useCallback((nextPreferences: UserPreferences) => {
    setPreferences(nextPreferences);
    setSyncError("");
    if (remoteMode) {
      preferenceSaveQueue.current = preferenceSaveQueue.current.then(async () => {
        const response = await fetch("/api/profile", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ preferences: nextPreferences }),
        });
        if (!response.ok) {
          const payload: unknown = await response.json().catch(() => null);
          const message = typeof payload === "object" && payload !== null && "error" in payload && typeof payload.error === "string"
            ? payload.error
            : "Your preferences could not be saved.";
          throw new Error(message);
        }
        setSyncError("");
      }).catch((error: unknown) => {
        console.error("Could not save remote LabelLens preferences.", error instanceof Error ? error.message : "UnknownError");
        setSyncError(error instanceof Error ? error.message : "Your preferences could not be saved.");
      });
    }
  }, [remoteMode]);

  const deleteScan = useCallback(async (id: string) => {
    let responsePayload: unknown = null;
    if (remoteMode) {
      const response = await fetch(`/api/scans/${encodeURIComponent(id)}`, { method: "DELETE" });
      responsePayload = await response.json().catch(() => null);
      if (!response.ok) {
        const message = typeof responsePayload === "object" && responsePayload !== null && "error" in responsePayload && typeof responsePayload.error === "string"
          ? responsePayload.error
          : "The scan could not be deleted.";
        throw new Error(message);
      }
    }
    setScans((current) => current.filter((scan) => scan.id !== id));
    if (typeof responsePayload === "object" && responsePayload !== null && "warning" in responsePayload && typeof responsePayload.warning === "string") {
      throw new Error(responsePayload.warning);
    }
  }, [remoteMode]);

  const clearSyncError = useCallback(() => setSyncError(""), []);
  const toggleSaved = useCallback((id: string) => {
    setSavedProductIds((current) => current.includes(id) ? current.filter((savedId) => savedId !== id) : [...current, id]);
  }, []);

  const value = useMemo(() => ({
    scans, preferences, savedProductIds, account, remoteMode, syncError, isReady,
    addScan, deleteScan, updatePreferences, clearSyncError, toggleSaved,
  }), [scans, preferences, savedProductIds, account, remoteMode, syncError, isReady, addScan, deleteScan, updatePreferences, clearSyncError, toggleSaved]);
  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState() {
  const value = useContext(AppStateContext);
  if (!value) throw new Error("useAppState must be used within AppStateProvider.");
  return value;
}
