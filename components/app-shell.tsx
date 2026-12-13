"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  BarChart3,
  Bell,
  CircleHelp,
  LayoutDashboard,
  Leaf,
  LogOut,
  ScanLine,
  Settings2,
  UserRound,
} from "lucide-react";
import { Logo } from "./ui";
import { profile } from "@/lib/mock-data";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { isSupabaseConfigured } from "@/lib/supabase/config";

const mainLinks = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/scan", label: "Scan a product", icon: ScanLine },
  { href: "/analysis", label: "Product analysis", icon: Leaf },
  { href: "/compare", label: "Compare products", icon: BarChart3 },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const remoteMode = isSupabaseConfigured();
  const [identity, setIdentity] = useState<{ name: string; email: string } | null>(null);
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    if (!remoteMode) return;
    const supabase = createSupabaseBrowserClient();
    let active = true;
    void supabase.auth.getUser().then(({ data, error }) => {
      if (!active) return;
      if (error) {
        setAuthError("Account details could not be refreshed.");
        return;
      }
      if (data.user) {
        setIdentity({
          name: typeof data.user.user_metadata.full_name === "string" ? data.user.user_metadata.full_name : "",
          email: data.user.email ?? "",
        });
      }
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setIdentity(session?.user ? {
        name: typeof session.user.user_metadata.full_name === "string" ? session.user.user_metadata.full_name : "",
        email: session.user.email ?? "",
      } : null);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [remoteMode]);

  async function signOut() {
    setAuthError("");
    try {
      const { error } = await createSupabaseBrowserClient().auth.signOut();
      if (error) throw error;
      router.replace("/login");
      router.refresh();
    } catch (error) {
      console.error("Could not sign out of LabelLens.", error instanceof Error ? error.name : "UnknownError");
      setAuthError("Sign out could not be completed. Please try again.");
    }
  }

  const displayName = identity?.name || (remoteMode ? "Your account" : profile.name);
  const displayEmail = identity?.email || (remoteMode ? "Signed-in account" : profile.email);
  const initials = displayName === "Your account" ? "LL" : displayName.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  return (
    <div className="min-h-screen bg-canvas">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col border-r border-[#e9ece8] bg-white px-5 py-6 lg:flex">
        <Logo />
        <p className="mb-3 mt-10 px-3 text-[10px] font-bold uppercase tracking-[0.15em] text-[#9aa39d]">Workspace</p>
        <nav className="space-y-1">
          {mainLinks.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || (href === "/analysis" && pathname.startsWith("/analysis/"));
            return (
              <Link key={href} href={href} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition ${active ? "bg-[#edf5ef] text-forest" : "text-[#647169] hover:bg-[#f6f8f5] hover:text-ink"}`}>
                <Icon size={17} strokeWidth={1.8} />{label}
                {href === "/scan" && <ArrowUpRight size={14} className="ml-auto opacity-60" />}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto">
          <div className="rounded-2xl bg-[#f2f7f1] p-4">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-white text-forest"><Leaf size={16} /></span>
            <p className="mt-3 text-sm font-semibold text-ink">Small choices add up.</p>
            <p className="mt-1 text-xs leading-5 text-muted">{remoteMode ? "Your scans are stored in your private account." : "Your scan history stays on this device. Keep learning what matters to you."}</p>
            <Link href="/profile" className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-forest">Your progress <ArrowUpRight size={13} /></Link>
          </div>
          <nav className="mt-5 space-y-1 border-t border-[#edf0ed] pt-4">
            <Link href="/profile#preferences" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium text-[#647169] hover:bg-[#f6f8f5]"><Settings2 size={17} />Settings</Link>
            <Link href="/profile#help" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium text-[#647169] hover:bg-[#f6f8f5]"><CircleHelp size={17} />Help & support</Link>
          </nav>
          <Link href="/profile" className="mt-4 flex items-center gap-3 border-t border-[#edf0ed] pt-4">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-[#e7eee8] text-xs font-semibold text-forest">{initials}</span>
            <span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold text-ink">{displayName}</span><span className="block truncate text-[11px] text-muted">{displayEmail}</span></span>
            {remoteMode ? <button type="button" onClick={() => void signOut()} aria-label="Sign out" className="rounded-lg p-2 text-muted hover:bg-[#f4f6f3] hover:text-ink"><LogOut size={15} /></button> : <UserRound size={15} className="text-muted" />}
          </Link>
        </div>
      </aside>
      <div className="lg:pl-[248px]">
        <header className="sticky top-0 z-20 flex h-[68px] items-center justify-between border-b border-[#e9ece8] bg-white/95 px-5 backdrop-blur sm:px-8">
          <div className="lg:hidden"><Logo /></div>
          <p className="hidden text-sm font-medium text-[#68756d] lg:block">Your personal food label companion</p>
          <div className="flex items-center gap-3">
            {authError && <span role="alert" className="hidden text-[10px] text-[#9a4337] sm:inline">{authError}</span>}
            <span className="hidden rounded-full bg-[#f1f5f1] px-3 py-1.5 text-[11px] font-medium text-[#65736a] sm:inline-flex"><span className="mr-1.5 mt-1 h-1.5 w-1.5 rounded-full bg-[#61a677]" />All caught up</span>
            <Link href="/profile#preferences" aria-label="Open preferences" className="grid h-9 w-9 place-items-center rounded-full text-[#708077] hover:bg-[#f4f6f3]"><Bell size={18} strokeWidth={1.8} /></Link>
            {remoteMode && <button type="button" onClick={() => void signOut()} aria-label="Sign out" className="grid h-9 w-9 place-items-center rounded-full text-[#708077] hover:bg-[#f4f6f3] lg:hidden"><LogOut size={17} /></button>}
            <Link href="/profile" className="grid h-8 w-8 place-items-center rounded-full bg-[#e7eee8] text-[11px] font-semibold text-forest lg:hidden">{initials}</Link>
          </div>
        </header>
        <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-[#e6eae5] bg-white/95 px-2 py-2 backdrop-blur lg:hidden">
          {mainLinks.slice(0, 4).map(({ href, label, icon: Icon }) => {
            const active = pathname === href || (href === "/analysis" && pathname.startsWith("/analysis/"));
            return <Link key={href} href={href} className={`flex flex-col items-center gap-1 py-1 text-[9px] font-medium ${active ? "text-forest" : "text-[#87928b]"}`}><Icon size={18} />{label === "Product analysis" ? "Analysis" : label === "Compare products" ? "Compare" : label.replace(" a product", "")}</Link>;
          })}
        </nav>
        <main className="page-enter mx-auto min-h-[calc(100vh-68px)] max-w-[1440px] px-5 pb-24 pt-7 sm:px-8 sm:pt-9 lg:px-10 lg:pb-10">{children}</main>
      </div>
    </div>
  );
}
