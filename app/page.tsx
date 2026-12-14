import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronRight,
  CircleHelp,
  Leaf,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Star,
} from "lucide-react";
import { Button, Eyebrow, Logo } from "@/components/ui";

const benefits = [
  { title: "Ingredients, decoded", description: "Get the plain-English version of what’s in your food, one ingredient at a time.", icon: Leaf, tone: "bg-[#edf5eb] text-forest" },
  { title: "Nutrition in context", description: "See the numbers that matter, with helpful context for everyday decisions.", icon: ScanLine, tone: "bg-[#f5f1e8] text-[#92754a]" },
  { title: "Your needs, considered", description: "Keep your preferences in mind and spot things you may want to look twice at.", icon: ShieldCheck, tone: "bg-[#f1edf5] text-[#77628c]" },
];

export default function HomePage() {
  return (
    <main className="overflow-hidden bg-white">
      <header className="mx-auto flex h-[76px] max-w-7xl items-center justify-between px-5 sm:px-8">
        <Logo />
        <nav className="hidden items-center gap-8 text-[13px] font-medium text-[#68756d] md:flex">
          <a href="#how-it-works" className="transition hover:text-forest">How it works</a>
          <a href="#features" className="transition hover:text-forest">Why LabelLens</a>
          <Link href="/dashboard" className="transition hover:text-forest">Explore the app</Link>
        </nav>
        <div className="flex items-center gap-3">
          <Link href="/login" className="inline-flex min-h-10 items-center rounded-[10px] px-3 text-[13px] font-semibold text-[#55645b] hover:text-forest">Login</Link>
          <Button href="/register" className="!min-h-10 !rounded-[10px] !px-4 !text-xs sm:!px-5 sm:!text-sm">Get Started <ArrowRight size={15} /></Button>
        </div>
      </header>

      <section className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 pb-20 pt-14 sm:px-8 sm:pb-24 sm:pt-20 lg:grid-cols-[1.05fr_.95fr] lg:gap-16 lg:pb-28 lg:pt-24">
        <div className="relative z-10">
          <Eyebrow>Know a little more about what you eat</Eyebrow>
          <h1 className="mt-7 max-w-[650px] text-[48px] font-semibold leading-[1.06] tracking-[-2.8px] text-ink sm:text-[64px] lg:text-[70px]">
            A clearer view of <span className="font-serif font-normal italic text-forest">what’s</span> on your plate.
          </h1>
          <p className="mt-6 max-w-[500px] text-base leading-7 text-[#6d7971] sm:text-[17px] sm:leading-8">
            Food labels weren’t made to be easy. LabelLens turns the fine print into useful, human answers—so you can choose what feels right for you.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button href="/register" className="!min-h-12 !px-6">Get Started <ArrowRight size={16} /></Button>
            <a href="#how-it-works" className="inline-flex min-h-12 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-[#516057] hover:bg-[#f5f7f4]">See how it works <ArrowDown size={15} /></a>
          </div>
          <div className="mt-9 flex items-center gap-3 text-xs text-[#7b867f]">
            <div className="flex -space-x-2">{["A", "J", "M", "S"].map((letter, i) => <span key={letter} className={`grid h-7 w-7 place-items-center rounded-full border-2 border-white text-[9px] font-bold text-white ${["bg-[#8da995]", "bg-[#be9a80]", "bg-[#8899a6]", "bg-[#a792b2]"][i]}`}>{letter}</span>)}</div>
            <span>Thoughtful choices, made a little easier</span>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[520px]">
          <div className="absolute -left-8 top-12 h-52 w-52 rounded-full bg-[#e7f2e7] blur-3xl" />
          <div className="absolute -right-4 bottom-5 h-48 w-48 rounded-full bg-[#f5f0e5] blur-3xl" />
          <div className="relative rounded-[30px] border border-[#edf0eb] bg-[#f7f8f4] p-3 shadow-[0_30px_90px_rgba(27,57,38,0.12)] sm:p-5">
            <div className="flex items-center justify-between px-2 pb-4 pt-1">
              <span className="text-[11px] font-semibold text-[#607067]">YOUR PRODUCT SNAPSHOT</span>
              <span className="flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[10px] font-medium text-forest"><span className="h-1.5 w-1.5 rounded-full bg-[#64a879]" />Just scanned</span>
            </div>
            <div className="rounded-[22px] border border-[#e9ede7] bg-white p-5 sm:p-6">
              <div className="flex items-center gap-4">
                <div className="grid h-[72px] w-[72px] place-items-center rounded-2xl bg-[#f4eee3] text-[36px]">🥛</div>
                <div><p className="text-[10px] font-medium uppercase tracking-[.13em] text-[#9aa39b]">Minor Figures</p><h2 className="mt-1 text-lg font-semibold tracking-[-.6px] text-ink">Oat Milk Original</h2><p className="mt-1 text-xs text-muted">Plant-based milk</p></div>
              </div>
              <div className="mt-6 flex items-center gap-4 rounded-2xl bg-[#f5f8f3] p-4">
                <div className="relative grid h-[76px] w-[76px] shrink-0 place-items-center rounded-full bg-white">
                  <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full -rotate-90"><circle cx="50" cy="50" r="42" fill="none" stroke="#e7eee6" strokeWidth="7" /><circle cx="50" cy="50" r="42" fill="none" stroke="#32865c" strokeWidth="7" strokeLinecap="round" strokeDasharray="221 264" /></svg>
                  <span className="text-[23px] font-semibold text-ink">86</span>
                </div>
                <div><p className="text-sm font-semibold text-ink">A good everyday pick</p><p className="mt-1 text-xs leading-5 text-[#748078]">A short ingredient list, with no added sugar.</p></div>
              </div>
              <div className="mt-5 grid grid-cols-3 gap-2">
                {[["46", "calories"], ["3.2g", "sugars"], ["1.1g", "protein"]].map(([value, name]) => <div key={name} className="rounded-xl border border-[#edf0eb] px-3 py-3"><p className="text-sm font-semibold text-ink">{value}</p><p className="mt-1 text-[10px] text-muted">{name} <span className="text-[#a5ada6]">/ 100ml</span></p></div>)}
              </div>
              <div className="mt-5 flex items-center gap-2 border-t border-[#eff1ed] pt-4 text-xs text-[#627168]"><Sparkles size={14} className="text-forest" /><span>Here’s what the ingredients mean</span><ChevronRight size={14} className="ml-auto" /></div>
            </div>
            <div className="absolute -right-3 top-[120px] hidden items-center gap-2 rounded-xl border border-[#edf0eb] bg-white px-3 py-2.5 shadow-soft sm:flex"><span className="grid h-7 w-7 place-items-center rounded-lg bg-[#edf6ef] text-forest"><Check size={15} /></span><span className="text-[11px] font-semibold text-ink">No added sugar</span></div>
            <div className="absolute -bottom-4 -left-4 hidden items-center gap-2 rounded-xl border border-[#edf0eb] bg-white px-3 py-2.5 shadow-soft sm:flex"><span className="grid h-7 w-7 place-items-center rounded-lg bg-[#f5f1e8] text-[#92754a]"><Star size={15} /></span><span className="text-[11px] font-semibold text-ink">86 / 100 · Your insight</span></div>
          </div>
        </div>
      </section>

      <section className="border-y border-[#eef0ec] bg-[#fbfcfa] py-5">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-8 gap-y-3 px-5 text-center sm:px-8 md:justify-between">
          <p className="text-xs font-medium text-[#89938c]">Made to help you feel more informed, never judged.</p>
          <div className="flex items-center gap-6 text-[11px] font-medium text-[#758078]"><span className="flex items-center gap-1.5"><ShieldCheck size={14} className="text-forest" />Your choices, your way</span><span className="hidden items-center gap-1.5 sm:flex"><CircleHelp size={14} className="text-forest" />Clear, helpful context</span></div>
        </div>
      </section>

      <section id="features" className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24">
        <div className="max-w-[620px]"><p className="text-xs font-bold uppercase tracking-[.15em] text-forest">More than a list of ingredients</p><h2 className="mt-4 text-3xl font-semibold leading-tight tracking-[-1.4px] text-ink sm:text-[42px]">The small print deserves a little more clarity.</h2><p className="mt-4 text-sm leading-7 text-muted sm:text-base">Skip the confusing jargon. Get a thoughtful, easy-to-understand picture of the food you’re picking up.</p></div>
        <div className="mt-10 grid gap-4 md:grid-cols-3">{benefits.map(({ title, description, icon: Icon, tone }, index) => <article key={title} className="rounded-2xl border border-[#eaede8] bg-white p-6 transition duration-200 hover:-translate-y-1 hover:shadow-soft sm:p-7"><span className={`grid h-11 w-11 place-items-center rounded-xl ${tone}`}><Icon size={20} /></span><p className="mt-8 text-[11px] font-semibold uppercase tracking-[.12em] text-[#99a29b]">0{index + 1}</p><h3 className="mt-2 text-lg font-semibold tracking-[-.4px] text-ink">{title}</h3><p className="mt-2 text-sm leading-6 text-muted">{description}</p></article>)}</div>
      </section>

      <section id="how-it-works" className="bg-[#f6f8f4] py-20 sm:py-24">
        <div className="mx-auto grid max-w-7xl gap-12 px-5 sm:px-8 lg:grid-cols-[.8fr_1.2fr] lg:gap-20">
          <div><p className="text-xs font-bold uppercase tracking-[.15em] text-forest">How LabelLens works</p><h2 className="mt-4 text-3xl font-semibold leading-tight tracking-[-1.4px] text-ink sm:text-[42px]">From label to “oh, I get it.”</h2><p className="mt-4 max-w-md text-sm leading-7 text-muted sm:text-base">A few seconds is all it takes to bring the details into focus. No nutrition degree required.</p><Button href="/register" className="mt-7">Get started <ArrowUpRight size={15} /></Button></div>
          <div className="space-y-0">{[{ n: "01", title: "Point your camera", text: "Snap a photo of the ingredients or nutrition panel. We’ll take it from there." }, { n: "02", title: "Get the useful bits", text: "See ingredients in plain language, nutrition at a glance, and allergens to know about." }, { n: "03", title: "Choose with confidence", text: "Use clear, balanced insights to decide if it’s right for you. No grades, no guilt." }].map((step, index) => <div key={step.n} className={`flex gap-5 py-6 ${index ? "border-t border-[#e5eae3]" : "pt-1"}`}><span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[#dce7dc] bg-white text-xs font-semibold text-forest">{step.n}</span><div><h3 className="text-base font-semibold text-ink">{step.title}</h3><p className="mt-1.5 max-w-lg text-sm leading-6 text-muted">{step.text}</p></div></div>)}</div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24">
        <div className="relative overflow-hidden rounded-[28px] bg-[#176c49] px-7 py-12 text-white sm:px-12 sm:py-16">
          <div className="absolute -right-12 -top-32 h-80 w-80 rounded-full border border-white/10" /><div className="absolute -right-2 -top-20 h-60 w-60 rounded-full border border-white/10" />
          <div className="relative max-w-[600px]"><span className="text-xs font-semibold uppercase tracking-[.15em] text-[#c5e0ca]">A little more informed. Every day.</span><h2 className="mt-4 text-3xl font-semibold leading-tight tracking-[-1.2px] sm:text-[42px]">Curiosity looks good on you.</h2><p className="mt-4 text-sm leading-7 text-[#d6e8db] sm:text-base">Start with something in your kitchen. Your next label might make a little more sense.</p><Button href="/register" variant="white" className="mt-7">Get started <ArrowRight size={15} /></Button></div>
        </div>
      </section>

      <footer className="border-t border-[#eef0ec]">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-7 text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-8"><Logo /><p>Made for curious minds and everyday choices.</p><Link href="/dashboard" className="inline-flex items-center gap-1 font-semibold text-forest">Explore LabelLens <ArrowUpRight size={13} /></Link></div>
      </footer>
    </main>
  );
}
