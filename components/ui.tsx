import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, Check, Leaf, Sparkles } from "lucide-react";

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label="LabelLens home">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-forest text-white">
        <Leaf size={19} strokeWidth={2.2} />
      </span>
      <span className={`text-[19px] font-semibold tracking-[-0.7px] ${light ? "text-white" : "text-ink"}`}>
        LabelLens
      </span>
    </Link>
  );
}

export function Button({
  href,
  children,
  variant = "primary",
  className = "",
}: {
  href: string;
  children: ReactNode;
  variant?: "primary" | "secondary" | "white";
  className?: string;
}) {
  const styles = {
    primary: "bg-forest text-white hover:bg-[#126541]",
    secondary: "border border-[#e4e9e4] bg-white text-ink hover:border-[#cbd8ce]",
    white: "bg-white text-forest hover:bg-[#f1f7f2]",
  };
  return (
    <Link
      href={href}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold transition duration-200 ${styles[variant]} ${className}`}
    >
      {children}
    </Link>
  );
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-[#dce9df] bg-[#f4f9f4] px-3 py-1.5 text-xs font-semibold tracking-[0.02em] text-forest">
      <Sparkles size={13} />
      {children}
    </span>
  );
}

export function PageTitle({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-forest">{eyebrow}</p>}
        <h1 className="text-[30px] font-semibold tracking-[-1.2px] text-ink sm:text-[34px]">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function ScoreBadge({ score, size = "normal" }: { score: number; size?: "normal" | "large" }) {
  return (
    <div className={`inline-flex items-center gap-2 rounded-full bg-[#edf6ef] font-semibold text-forest ${size === "large" ? "px-4 py-2.5 text-sm" : "px-3 py-1.5 text-xs"}`}>
      <span className="grid h-6 w-6 place-items-center rounded-full bg-white text-xs font-bold">{score}</span>
      Label snapshot
    </div>
  );
}

export function SectionHeading({ title, link }: { title: string; link?: string }) {
  return (
    <div className="mb-4 flex items-center justify-between">
      <h2 className="text-base font-semibold tracking-[-0.3px] text-ink">{title}</h2>
      {link && <Link href={link} className="inline-flex items-center gap-1 text-xs font-semibold text-forest hover:gap-1.5">{`See all`} <ArrowRight size={14} /></Link>}
    </div>
  );
}

export function CheckLine({ children }: { children: ReactNode }) {
  return <div className="flex items-center gap-2 text-sm text-[#526159]"><Check size={16} className="text-forest" />{children}</div>;
}
