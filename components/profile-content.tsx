"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { ArrowRight, Bell, Check, ChevronRight, CircleHelp, Leaf, LockKeyhole, Plus, ScanLine, UserRound, X } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { ScanList } from "@/components/scan-list";
import { PageTitle, SectionHeading } from "@/components/ui";
import { useAppState } from "@/lib/app-state";
import { defaultPreferences, profile, type UserPreferences } from "@/lib/mock-data";

const preferenceOptions = [
  "Plant-forward",
  "Vegan",
  "Jain-friendly",
  "No added sugar",
  "Gluten-free",
  "Lactose-free",
  "High-protein",
  "Low-sodium",
  "Dairy-free",
  "Nut-free",
];
const dashboardOptions: { key: keyof NonNullable<UserPreferences["dashboardSections"]>; label: string }[] = [
  { key: "statistics", label: "Product statistics" },
  { key: "history", label: "Product history and search" },
  { key: "scanShelf", label: "Scan shelf" },
  { key: "suggestions", label: "Quick actions" },
];

export function ProfileContent() {
  const { scans, preferences, updatePreferences, account, remoteMode, syncError } = useAppState();
  const dashboardSections = preferences.dashboardSections ?? defaultPreferences.dashboardSections;
  const [ingredientInput, setIngredientInput] = useState("");
  const [ingredientError, setIngredientError] = useState("");

  function toggleDietaryPreference(option: string) {
    const dietaryPreferences = preferences.dietaryPreferences.includes(option)
      ? preferences.dietaryPreferences.filter((item) => item !== option)
      : [...preferences.dietaryPreferences, option];
    updatePreferences({ ...preferences, dietaryPreferences });
  }

  function toggleFlag(key: "vegetarian" | "vegan" | "avoidGluten" | "avoidLactose") {
    updatePreferences({ ...preferences, [key]: !preferences[key] });
  }

  function toggleDashboardSection(key: keyof NonNullable<UserPreferences["dashboardSections"]>) {
    updatePreferences({
      ...preferences,
      dashboardSections: { ...dashboardSections, [key]: !dashboardSections[key] },
    });
  }

  function addMonitoredIngredient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = ingredientInput.trim();
    if (!name) {
      setIngredientError("Enter an ingredient name.");
      return;
    }
    if (name.length > 40) {
      setIngredientError("Use 40 characters or fewer.");
      return;
    }
    if (preferences.monitoredIngredients.some((item) => item.toLocaleLowerCase() === name.toLocaleLowerCase())) {
      setIngredientError("That ingredient is already on your list.");
      return;
    }
    updatePreferences({ ...preferences, monitoredIngredients: [...preferences.monitoredIngredients, name] });
    setIngredientInput("");
    setIngredientError("");
  }

  return (
    <AppShell>
      <PageTitle eyebrow="Your account" title="Your profile." description="Set the preferences that help you focus on the food details that matter to you." />
      <div className="grid min-w-0 gap-6 xl:grid-cols-[.8fr_1.2fr]">
        <div className="min-w-0 space-y-5">
          <section id="account" className="scroll-mt-24 rounded-2xl border border-[#e8ece7] bg-white p-5 sm:p-6">
            <div className="flex items-center gap-4"><span className="grid h-[58px] w-[58px] place-items-center rounded-full bg-[#e7eee8] text-lg font-semibold text-forest">{account?.fullName ? account.fullName.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() : profile.initials}</span><div><h2 className="text-base font-semibold text-ink">{account?.fullName || (remoteMode ? "Your account" : profile.name)}</h2><p className="mt-1 text-xs text-muted">{account?.email || (remoteMode ? "" : profile.email)}</p></div></div>
            <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[#eef0ec] pt-5"><div><p className="text-[10px] font-medium uppercase tracking-[.1em] text-[#929d95]">Scans in history</p><p className="mt-1.5 text-xl font-semibold text-ink">{scans.length}</p></div><div><p className="text-[10px] font-medium uppercase tracking-[.1em] text-[#929d95]">Preferences set</p><p className="mt-1.5 text-xl font-semibold text-ink">{preferences.dietaryPreferences.length + [preferences.vegetarian, preferences.vegan, preferences.avoidGluten, preferences.avoidLactose].filter(Boolean).length}</p></div></div>
          </section>
          <section id="preferences" className="scroll-mt-24 rounded-2xl border border-[#e8ece7] bg-white p-5 sm:p-6">
            <div className="flex items-center gap-2"><Leaf size={17} className="text-forest" /><div><h2 className="text-sm font-semibold text-ink">Dietary preferences</h2><p className="mt-1 text-xs text-muted">Choose preferences to include as context in your label analysis.</p></div></div>
            <div className="mt-4 flex flex-wrap gap-2">{preferenceOptions.map((option) => {
              const selected = preferences.dietaryPreferences.includes(option);
              return <button key={option} type="button" aria-pressed={selected} onClick={() => toggleDietaryPreference(option)} className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${selected ? "border-[#cfe0d1] bg-[#edf5ef] text-forest" : "border-[#e5e9e4] bg-white text-[#657168] hover:border-[#c5d5c8]"}`}>{selected && <Check size={12} />}{option}</button>;
            })}</div>
            <div className="mt-6 border-t border-[#eff1ee] pt-5"><h3 className="text-xs font-semibold text-ink">Foods you avoid</h3><div className="mt-3 grid gap-2 sm:grid-cols-2">{[{ key: "vegetarian", label: "Vegetarian", help: "Avoid meat and fish" }, { key: "vegan", label: "Vegan", help: "Avoid animal-derived foods" }, { key: "avoidGluten", label: "Avoid gluten", help: "Flag ingredients that may contain gluten" }, { key: "avoidLactose", label: "Avoid lactose", help: "Flag dairy ingredients to review" }].map(({ key, label, help }) => {
              const selected = preferences[key as keyof typeof preferences] as boolean;
              return <button key={key} type="button" role="switch" aria-checked={selected} onClick={() => toggleFlag(key as "vegetarian" | "vegan" | "avoidGluten" | "avoidLactose")} className={`flex items-center gap-3 rounded-xl border p-3 text-left transition ${selected ? "border-[#cfe0d1] bg-[#f3f8f2]" : "border-[#edf0ec] bg-white hover:bg-[#fafbf9]"}`}><span className={`relative h-5 w-9 shrink-0 rounded-full transition ${selected ? "bg-forest" : "bg-[#d9dfd9]"}`}><span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition ${selected ? "left-[18px]" : "left-0.5"}`} /></span><span><span className="block text-xs font-semibold text-ink">{label}</span><span className="mt-0.5 block text-[10px] text-muted">{help}</span></span></button>;
            })}</div><p className="mt-3 text-[10px] leading-4 text-[#89948c]">Preferences are reminders, not allergy checks or medical advice. Confirm details on the package.</p></div>
          </section>
          <section className="rounded-2xl border border-[#e8ece7] bg-white p-5 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div><h2 className="text-sm font-semibold text-ink">Allergen alert emphasis</h2><p className="mt-1 text-xs leading-5 text-muted">Choose whether preference matches receive extra emphasis in analysis.</p></div>
              <button type="button" role="switch" aria-label="Allergen alert emphasis" aria-checked={preferences.allergenAlerts !== false} onClick={() => updatePreferences({ ...preferences, allergenAlerts: preferences.allergenAlerts === false })} className={`relative h-6 w-11 shrink-0 rounded-full transition ${preferences.allergenAlerts !== false ? "bg-forest" : "bg-[#d9dfd9]"}`}><span className={`absolute top-1 h-4 w-4 rounded-full bg-white transition ${preferences.allergenAlerts !== false ? "left-6" : "left-1"}`} /></button>
            </div>
            <p className="mt-3 text-[10px] leading-4 text-[#89948c]">Full allergen details remain visible either way. Always verify the package.</p>
          </section>
          <section className="rounded-2xl border border-[#e8ece7] bg-white p-5 sm:p-6">
            <h2 className="text-sm font-semibold text-ink">Your dashboard</h2>
            <p className="mt-1 text-xs text-muted">Choose which sections appear on your overview.</p>
            <div className="mt-4 space-y-2">
              {dashboardOptions.map(({ key, label }) => <button key={key} type="button" role="switch" aria-checked={dashboardSections[key]} onClick={() => toggleDashboardSection(key)} className="flex w-full items-center justify-between rounded-xl border border-[#edf0ec] px-3 py-3 text-left transition hover:bg-[#fafbf9]">
                <span className="text-xs font-medium text-[#46554b]">{label}</span>
                <span className="flex items-center gap-2 text-[10px] font-medium text-muted">{dashboardSections[key] ? "Shown" : "Hidden"}<span className={`relative h-5 w-9 rounded-full transition ${dashboardSections[key] ? "bg-forest" : "bg-[#d9dfd9]"}`}><span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition ${dashboardSections[key] ? "left-[18px]" : "left-0.5"}`} /></span></span>
              </button>)}
            </div>
          </section>
          <section className="rounded-2xl border border-[#e8ece7] bg-white p-5 sm:p-6">
            <h2 className="text-sm font-semibold text-ink">Ingredients to monitor</h2>
            <p className="mt-1 text-xs leading-5 text-muted">Add ingredient terms you’d like the analysis to help you notice.</p>
            <form onSubmit={addMonitoredIngredient} className="mt-4 flex gap-2"><label className="sr-only" htmlFor="monitor-ingredient">Ingredient name</label><input id="monitor-ingredient" value={ingredientInput} onChange={(event) => { setIngredientInput(event.target.value); setIngredientError(""); }} maxLength={40} placeholder="e.g. cane sugar" className="min-w-0 flex-1 rounded-xl border border-[#e4e9e4] px-3 py-2.5 text-xs text-ink outline-none placeholder:text-[#9aa39c] focus:border-[#9bbca3]" /><button type="submit" className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-3.5 text-xs font-semibold text-white hover:bg-[#126541]"><Plus size={14} />Add</button></form>
            {ingredientError && <p role="alert" className="mt-2 text-[11px] text-[#a14536]">{ingredientError}</p>}
            <div className="mt-3 flex flex-wrap gap-2">{preferences.monitoredIngredients.map((item) => <span key={item} className="inline-flex items-center gap-1 rounded-full bg-[#f4f6f2] px-3 py-1.5 text-xs text-[#56645a]">{item}<button type="button" aria-label={`Remove ${item} from monitored ingredients`} onClick={() => updatePreferences({ ...preferences, monitoredIngredients: preferences.monitoredIngredients.filter((name) => name !== item) })} className="ml-1 rounded-full text-[#829087] hover:text-[#a14536]"><X size={12} /></button></span>)}</div>
          </section>
          <section className="overflow-hidden rounded-2xl border border-[#e8ece7] bg-white">
            {[{ label: "Account details", icon: UserRound, href: "#account" }, { label: "Privacy & local data", icon: LockKeyhole, href: "#privacy" }, { label: "Preferences", icon: Bell, href: "#preferences" }, { label: "Help & support", icon: CircleHelp, href: "#help" }].map(({ label, icon: Icon, href }, index) => <a key={label} href={href} className={`flex w-full items-center gap-3 px-5 py-4 text-left transition hover:bg-[#fafbf9] ${index ? "border-t border-[#eff1ee]" : ""}`}><Icon size={16} className="text-[#718078]" /><span className="flex-1 text-xs font-medium text-[#46554b]">{label}</span><ChevronRight size={15} className="text-[#9ca69e]" /></a>)}
          </section>
        </div>
        <section className="min-w-0"><SectionHeading title="Your scan history" /><ScanList scans={scans} /><Link href="/scan" className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-dashed border-[#d9e1d9] bg-white py-3.5 text-xs font-semibold text-forest transition hover:bg-[#f6faf5]"><ScanLine size={15} />Explore another product <ArrowRight size={14} /></Link></section>
      </div>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {syncError && <p role="alert" className="rounded-xl border border-[#f1d8d2] bg-[#fff4f1] p-4 text-xs leading-5 text-[#914538] md:col-span-2">{syncError}</p>}
        <section id="privacy" className="scroll-mt-24 rounded-2xl border border-[#e8ece7] bg-white p-5"><h2 className="text-xs font-semibold text-ink">Privacy & data</h2><p className="mt-2 text-xs leading-5 text-muted">{remoteMode ? "Your scan history, extracted label text, analysis, preferences, and uploaded label images are stored in your private account. Images are private and available only through short-lived signed links." : "Scan history and preferences are stored in this browser. When you request analysis, the compressed label image and OCR text are sent to Gemini through LabelLens and are not saved to an account. Review your AI provider’s data terms before uploading sensitive labels."}</p></section>
        <section id="help" className="scroll-mt-24 rounded-2xl border border-[#e8ece7] bg-white p-5"><h2 className="text-xs font-semibold text-ink">Help & support</h2><p className="mt-2 text-xs leading-5 text-muted">OCR and AI interpretation can miss details or be uncertain. Always check product packaging for accurate ingredient and allergen information; this is not medical advice.</p></section>
      </div>
    </AppShell>
  );
}
