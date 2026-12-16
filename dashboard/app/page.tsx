import Link from "next/link";
import { ArrowRight, Clock, Lock, Sparkles, Users } from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { SystemHealthCard } from "@/components/ui/SystemHealthCard";

const TIERS = [
  {
    name: "Chill Byte",
    price: "₹199",
    desc: "Signature starter or bowl + craft beverage per student",
  },
  {
    name: "Squad Feast",
    price: "₹299",
    desc: "Platter share + side + cold brew or shake per student",
  },
  {
    name: "Rooftop Social",
    price: "₹399",
    desc: "Multi-course tasting combo + shared dessert",
  },
];

const STEPS = [
  {
    icon: Users,
    title: "1. Squad Lobby",
    detail: "Gather 2–8 friends, pick a weekday 2:30–6:30 PM slot, vote vibe & Veg/Non-Veg split.",
  },
  {
    icon: Lock,
    title: "2. Prepaid Mystery Lock",
    detail: "Everyone prepays a fixed all-inclusive per-head tier. Zero post-meal bill anxiety.",
  },
  {
    icon: Clock,
    title: "3. T-45 Reveal + Scenes",
    detail: "45 mins before dining, the cafe, QR pass, map pin & a nearby Swiggy Scenes gig unveil.",
  },
];

export default function HomePage() {
  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-3xl border border-[#232938] bg-gradient-to-br from-[#141821] via-[#121620] to-[#0B0D12] p-6 sm:p-10">
        <div className="flex flex-wrap items-center gap-2.5">
          <StatusBadge variant="mystery">Opaque Campus Yield Dining</StatusBadge>
          <StatusBadge variant="scenes">Swiggy Dineout + Scenes</StatusBadge>
        </div>

        <h1 className="mt-5 max-w-2xl text-3xl font-bold tracking-tight text-white sm:text-4xl">
          Zero bill anxiety. Secret campus cafes unveiled{" "}
          <span className="text-[#FC8019]">45 minutes</span> before you eat.
        </h1>

        <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-400 sm:text-base">
          Swiggy MysteryTable fills quiet weekday afternoon cafe tables (2:30 PM – 6:30 PM)
          with verified college squads at fixed, all-inclusive per-head combos. Venue identity
          stays sealed until T-45 so partners protect full-price dinner margins.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link
            href="/login"
            className="inline-flex items-center gap-2 rounded-xl bg-[#FC8019] px-5 py-3 text-sm font-semibold text-zinc-950 shadow-lg shadow-[#FC8019]/20 transition hover:bg-[#ff9138]"
          >
            Enter Campus Gate
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/lobby"
            className="inline-flex items-center gap-2 rounded-xl border border-[#232938] bg-[#0B0D12] px-5 py-3 text-sm font-semibold text-zinc-200 transition hover:border-zinc-600 hover:text-white"
          >
            Create / Join Squad
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {TIERS.map((tier) => (
            <div
              key={tier.name}
              className="rounded-2xl border border-[#232938] bg-[#0B0D12]/80 p-4"
            >
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  {tier.name}
                </span>
                <span className="text-lg font-bold text-[#FC8019]">{tier.price}</span>
              </div>
              <p className="mt-1.5 text-xs leading-5 text-zinc-400">{tier.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {STEPS.map((step) => {
          const Icon = step.icon;
          return (
            <div
              key={step.title}
              className="rounded-2xl border border-[#232938] bg-[#141821] p-5"
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#FC8019]/15 text-[#FC8019]">
                <Icon className="h-4 w-4" />
              </span>
              <h2 className="mt-3 text-sm font-semibold text-zinc-100">{step.title}</h2>
              <p className="mt-1.5 text-xs leading-5 text-zinc-400">{step.detail}</p>
            </div>
          );
        })}
      </section>

      <div className="flex items-center gap-2 text-xs text-zinc-500">
        <Sparkles className="h-3.5 w-3.5 text-violet-400" />
        <span>
          All tiers include GST &amp; taxes • Minimum 4.2★ rating • Within 5 km of campus
        </span>
      </div>

      <SystemHealthCard />
    </div>
  );
}
