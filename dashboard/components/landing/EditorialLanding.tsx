"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  ArrowDown,
  ArrowRight,
  ChevronDown,
  Compass,
  Flame,
  Leaf,
  Lock,
  ShieldCheck,
  Users,
} from "lucide-react";
import { MysteryPassShowcase } from "@/components/landing/MysteryPassShowcase";
import { SystemHealthCard } from "@/components/ui/SystemHealthCard";

interface TastingTier {
  id: "199" | "299" | "399";
  numeral: string;
  name: string;
  price: number;
  menuValue: number;
  badge?: string;
  tagline: string;
  vegCourse: string;
  nonVegCourse: string;
  pairing: string;
}

const TASTING_TIERS: TastingTier[] = [
  {
    id: "199",
    numeral: "I",
    name: "Chill Byte",
    price: 199,
    menuValue: 410,
    tagline: "Afternoon recharge between lectures—crisp small plates and craft pours.",
    vegCourse: "Artisanal Mushroom Crostini or Peri-Peri Cottage Cheese Bowl",
    nonVegCourse: "Chargrilled Chicken Slider Trio with Garlic Herb Aioli",
    pairing: "Single-origin House Cold Brew, Iced Matcha, or Peach Botanical Fizz",
  },
  {
    id: "299",
    numeral: "II",
    name: "Squad Feast",
    price: 299,
    menuValue: 580,
    badge: "Most Booked",
    tagline: "Our signature mid-afternoon table share built for squads of three to six.",
    vegCourse: "Wood-Fired Sourdough Flatbread + Loaded Truffle Parm Fries",
    nonVegCourse: "Smoky Chipotle Chicken Platter + Crispy Herb Potato Wedges",
    pairing: "Signature Espresso Shake, Belgian Dark Mocha, or Mango Yuzu Cooler",
  },
  {
    id: "399",
    numeral: "III",
    name: "Rooftop Social",
    price: 399,
    menuValue: 760,
    tagline: "Unhurried two-course afternoon social ending with a shared patisserie plate.",
    vegCourse: "Burrata & Roasted Tomato Pasta + Warm Focaccia Share Plate",
    nonVegCourse: "Slow-Roasted Peri Chicken Supreme + Herbed Butter Rice",
    pairing: "Specialty Mocktail Flight + Shared Burnt Basque Cheesecake",
  },
];

const RITUAL_STEPS = [
  {
    step: "01",
    label: "Assemble",
    title: "The Campus Lobby",
    description:
      "Sign in with your verified academic email, spin up a private room code, and gather 2–8 friends across Koramangala, HSR, or North Campus.",
    meta: "Live Veg / Non-Veg & Vibe Tally",
  },
  {
    step: "02",
    label: "Curate",
    title: "Off-Peak Table Matching",
    description:
      "Between 2:30 PM and 6:30 PM, partner cafés hold quiet sunlit corners. Autonomous yield matching pairs your squad with a vetted 4.2★+ venue within 5 km.",
    meta: "Private Afternoon Yield Inventory",
  },
  {
    step: "03",
    label: "Seal",
    title: "Zero-Spoiler Clue Vault",
    description:
      "Every guest prepays one fixed per-head share up front. Until reveal time, you see only three sensory clues and an offset 950m neighborhood circle.",
    meta: "15-Min Priority Hold Window",
  },
  {
    step: "04",
    label: "Unveil",
    title: "Forty-Five Minute Pin Drop",
    description:
      "At T-45 before seating, your café identity, exact coordinates, prepaid QR boarding pass, and a curated nearby evening scene unlock simultaneously.",
    meta: "Zero Bill Splitting at the Table",
  },
];

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function EditorialLanding() {
  const [selectedTierId, setSelectedTierId] = useState<"199" | "299" | "399">("299");
  const [showDiagnostics, setShowDiagnostics] = useState(false);

  const activeTier =
    TASTING_TIERS.find((tier) => tier.id === selectedTierId) ?? TASTING_TIERS[1];

  return (
    <div data-landing-root className="relative overflow-hidden bg-[#080709] text-[#F5EFE6]">
      {/* Subtle atmospheric candlelight ambiance */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-48 right-[-8%] h-[620px] w-[620px] rounded-full bg-[#FC8019]/[0.08] blur-[150px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[38%] left-[-10%] h-[520px] w-[520px] rounded-full bg-[#E5C185]/[0.055] blur-[150px]"
      />

      {/* =====================================================================
          HERO: ARCHITECTURAL SPLIT SUPPER CLUB SHOWCASE
      ====================================================================== */}
      <section className="relative z-10 mx-auto grid min-h-[calc(100vh-4rem)] max-w-6xl items-center gap-14 px-4 pt-12 pb-20 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:py-16">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, ease: EASE_OUT_EXPO }}
          className="lg:col-span-7"
        >
          <div className="inline-flex items-center gap-2.5 rounded-[4px] border border-white/[0.1] bg-white/[0.03] px-3.5 py-1.5 backdrop-blur-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-[#FC8019]" />
            <span className="text-[10px] font-semibold tracking-[0.24em] text-[#E5C185] uppercase">
              Koramangala · HSR Layout · North Campus
            </span>
          </div>

          <h1 className="font-display mt-7 text-5xl leading-[0.98] font-medium tracking-[-0.015em] text-[#F5EFE6] sm:text-6xl lg:text-[4.65rem]">
            Dine <span className="text-[#E5C185] italic">blindly.</span>
            <br />
            Arrive <span className="text-[#FC8019] italic">together.</span>
          </h1>

          <p className="mt-6 max-w-xl text-base leading-relaxed font-normal text-[#A89F94] sm:text-lg">
            Quiet weekday afternoons deserve better than stale coupons and awkward bill
            math. Gather your campus squad, lock one all-inclusive price, and let our
            concierge reveal a vetted{" "}
            <span className="text-[#F5EFE6]">4.2★+ neighborhood café</span> forty-five
            minutes before your table is ready.
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-3.5">
            <Link
              href="/login"
              className="group inline-flex items-center gap-2.5 rounded-[4px] bg-[#F5EFE6] px-7 py-3.5 text-sm font-semibold text-[#080709] shadow-[0_12px_36px_rgba(245,239,230,0.14)] transition-all duration-300 hover:bg-[#E5C185]"
            >
              <span>Enter Campus Gate</span>
              <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
            </Link>

            <Link
              href="/lobby"
              className="inline-flex items-center gap-2 rounded-[4px] border border-white/[0.14] bg-white/[0.02] px-6 py-3.5 text-sm font-medium text-[#F5EFE6] transition-all duration-300 hover:border-[#E5C185]/60 hover:bg-white/[0.05]"
            >
              <Users className="h-4 w-4 text-[#E5C185]" />
              Create or Join Squad
            </Link>

            <a
              href="#ritual"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium tracking-[0.16em] text-[#A89F94] uppercase transition hover:text-[#E5C185]"
            >
              <span>Explore Tiers</span>
              <ArrowDown className="h-3.5 w-3.5" />
            </a>
          </div>

          {/* Typographic Architectural Metrics Strip (no boxy cards) */}
          <dl className="mt-14 grid grid-cols-3 gap-6 border-t border-white/[0.08] pt-7">
            <div>
              <dt className="text-[10px] font-semibold tracking-[0.2em] text-[#6E665E] uppercase">
                Quiet Window
              </dt>
              <dd className="font-display mt-1 text-2xl font-semibold text-[#F5EFE6] sm:text-3xl">
                2:30 – 6:30 PM
              </dd>
            </div>
            <div className="border-l border-white/[0.08] pl-6">
              <dt className="text-[10px] font-semibold tracking-[0.2em] text-[#6E665E] uppercase">
                All-Inclusive
              </dt>
              <dd className="font-display mt-1 text-2xl font-semibold text-[#E5C185] sm:text-3xl">
                ₹199 – ₹399
              </dd>
            </div>
            <div className="border-l border-white/[0.08] pl-6">
              <dt className="text-[10px] font-semibold tracking-[0.2em] text-[#6E665E] uppercase">
                Pin Reveal
              </dt>
              <dd className="font-display mt-1 text-2xl font-semibold text-[#FC8019] italic sm:text-3xl">
                T-45 Mins
              </dd>
            </div>
          </dl>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.85, delay: 0.12, ease: EASE_OUT_EXPO }}
          className="lg:col-span-5"
        >
          <MysteryPassShowcase />
        </motion.div>
      </section>

      {/* =====================================================================
          BAND 01: EDITORIAL PHILOSOPHY RULE
      ====================================================================== */}
      <div className="relative z-10 border-y border-white/[0.08] bg-[#0D0B0F]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 text-[11px] font-medium tracking-[0.22em] text-[#A89F94] uppercase sm:px-6">
          <span>Verified Campus Domains Only</span>
          <span className="hidden text-[#E5C185] sm:inline">•</span>
          <span>4.2★ Minimum Hospitality Standard</span>
          <span className="hidden text-[#E5C185] sm:inline">•</span>
          <span>All Taxes &amp; Service Included</span>
          <span className="hidden text-[#E5C185] sm:inline">•</span>
          <span>Within 5 km of Campus</span>
        </div>
      </div>

      {/* =====================================================================
          BAND 02: INTERACTIVE PRIX-FIXE TASTING FOLIO
      ====================================================================== */}
      <section
        id="ritual"
        className="relative z-10 mx-auto max-w-6xl px-4 py-24 sm:px-6 sm:py-32"
      >
        <motion.div
          initial={{ opacity: 0, y: 22 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.7, ease: EASE_OUT_EXPO }}
          className="flex flex-col justify-between gap-6 border-b border-white/[0.08] pb-10 lg:flex-row lg:items-end"
        >
          <div>
            <p className="text-[11px] font-semibold tracking-[0.24em] text-[#E5C185] uppercase">
              01 · Prix-Fixe Tasting Folio
            </p>
            <h2 className="font-display mt-3 text-4xl leading-tight font-medium text-[#F5EFE6] sm:text-5xl">
              Three unpretentious tiers.{" "}
              <span className="text-[#A89F94] italic">Zero surprise checks.</span>
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-[#A89F94]">
            Every guest pays one transparent per-head fare before arriving. Vegetarian and
            non-vegetarian spreads are balanced automatically from your squad&apos;s live
            lobby votes.
          </p>
        </motion.div>

        <div className="mt-12 grid gap-10 lg:grid-cols-12">
          {/* Interactive Folio Selector */}
          <div className="space-y-3 lg:col-span-5">
            {TASTING_TIERS.map((tier) => {
              const selected = tier.id === selectedTierId;
              return (
                <button
                  key={tier.id}
                  type="button"
                  onClick={() => setSelectedTierId(tier.id)}
                  className={`group relative w-full cursor-pointer rounded-[5px] border p-5 text-left transition-all duration-300 ${
                    selected
                      ? "border-[#E5C185]/45 bg-gradient-to-r from-[#18141A] to-[#110F14] shadow-[0_20px_50px_rgba(0,0,0,0.45)]"
                      : "border-white/[0.07] bg-white/[0.015] hover:border-white/[0.16] hover:bg-white/[0.03]"
                  }`}
                >
                  <div className="flex items-baseline justify-between">
                    <div className="flex items-baseline gap-3">
                      <span className="font-display text-lg text-[#E5C185] italic">
                        {tier.numeral}.
                      </span>
                      <span className="font-display text-2xl font-semibold text-[#F5EFE6]">
                        {tier.name}
                      </span>
                      {tier.badge && (
                        <span className="rounded-[3px] border border-[#FC8019]/40 bg-[#FC8019]/10 px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.12em] text-[#FC8019] uppercase">
                          {tier.badge}
                        </span>
                      )}
                    </div>

                    <span className="font-display text-3xl font-semibold text-[#F5EFE6] tabular-nums">
                      ₹{tier.price}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#A89F94]">
                    {tier.tagline}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Active Menu Detail Sheet */}
          <div className="lg:col-span-7">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTier.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.3, ease: EASE_OUT_EXPO }}
                className="flex h-full flex-col justify-between rounded-[6px] border border-white/[0.1] bg-gradient-to-br from-[#141117] via-[#0F0D12] to-[#0A090C] p-7 sm:p-9"
              >
                <div>
                  <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-white/[0.08] pb-6">
                    <div>
                      <span className="text-[10px] font-semibold tracking-[0.24em] text-[#E5C185] uppercase">
                        Tier {activeTier.numeral} · All-Inclusive Per Guest
                      </span>
                      <h3 className="font-display mt-1.5 text-4xl font-semibold text-[#F5EFE6]">
                        {activeTier.name} Spread
                      </h3>
                    </div>
                    <div className="text-right">
                      <span className="font-display text-4xl font-semibold text-[#FC8019] tabular-nums">
                        ₹{activeTier.price}
                      </span>
                      <p className="mt-0.5 text-xs text-[#A89F94]">
                        ~₹{activeTier.menuValue} typical à la carte value
                      </p>
                    </div>
                  </div>

                  <div className="mt-7 grid gap-6 sm:grid-cols-2">
                    <div className="rounded-[5px] border border-emerald-400/15 bg-emerald-500/[0.04] p-5">
                      <div className="inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.16em] text-emerald-300 uppercase">
                        <Leaf className="h-3.5 w-3.5" />
                        Pure Veg Selection
                      </div>
                      <p className="mt-3 text-sm leading-relaxed text-[#E7E0D7]">
                        {activeTier.vegCourse}
                      </p>
                    </div>

                    <div className="rounded-[5px] border border-[#FC8019]/20 bg-[#FC8019]/[0.04] p-5">
                      <div className="inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.16em] text-[#FC8019] uppercase">
                        <Flame className="h-3.5 w-3.5" />
                        Non-Veg Selection
                      </div>
                      <p className="mt-3 text-sm leading-relaxed text-[#E7E0D7]">
                        {activeTier.nonVegCourse}
                      </p>
                    </div>
                  </div>

                  <div className="mt-6 rounded-[5px] border border-white/[0.08] bg-black/30 px-5 py-4">
                    <span className="text-[10px] font-semibold tracking-[0.2em] text-[#E5C185] uppercase">
                      Craft Beverage &amp; Finish
                    </span>
                    <p className="mt-1.5 text-sm text-[#D7CFC5]">{activeTier.pairing}</p>
                  </div>
                </div>

                <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.08] pt-6 text-xs text-[#A89F94]">
                  <span className="inline-flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-emerald-400" />
                    GST, packaging &amp; café service included—nothing extra at checkout.
                  </span>
                  <Link
                    href="/lobby"
                    className="inline-flex items-center gap-1.5 font-semibold text-[#E5C185] transition hover:text-[#F5EFE6]"
                  >
                    <span>Open Squad Lobby</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </section>

      {/* =====================================================================
          BAND 03: THE UNVEIL CHOREOGRAPHY (01 → 04)
      ====================================================================== */}
      <section className="relative z-10 border-t border-white/[0.08] bg-[#0B090D]">
        <div className="mx-auto max-w-6xl px-4 py-24 sm:px-6 sm:py-32">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.7, ease: EASE_OUT_EXPO }}
            className="max-w-2xl"
          >
            <p className="text-[11px] font-semibold tracking-[0.24em] text-[#E5C185] uppercase">
              02 · The Unveil Choreography
            </p>
            <h2 className="font-display mt-3 text-4xl leading-tight font-medium text-[#F5EFE6] sm:text-5xl">
              From a four-letter squad code to a{" "}
              <span className="text-[#FC8019] italic">secret table</span> in four steps.
            </h2>
          </motion.div>

          <div className="mt-14 grid gap-px overflow-hidden rounded-[6px] border border-white/[0.08] bg-white/[0.08] md:grid-cols-2 lg:grid-cols-4">
            {RITUAL_STEPS.map((item, idx) => (
              <motion.article
                key={item.step}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.6, delay: idx * 0.08, ease: EASE_OUT_EXPO }}
                className="flex flex-col justify-between bg-[#0B090D] p-7 transition-colors duration-300 hover:bg-[#120F15]"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-display text-4xl font-medium text-[#E5C185] italic">
                      {item.step}
                    </span>
                    <span className="text-[10px] font-semibold tracking-[0.2em] text-[#6E665E] uppercase">
                      {item.label}
                    </span>
                  </div>
                  <h3 className="font-display mt-6 text-2xl font-semibold text-[#F5EFE6]">
                    {item.title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-[#A89F94]">
                    {item.description}
                  </p>
                </div>

                <div className="mt-8 border-t border-white/[0.07] pt-4 text-[11px] font-medium text-[#D7CFC5]">
                  {item.meta}
                </div>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      {/* =====================================================================
          BAND 04: ASYMMETRIC EQUILIBRIUM MANIFESTO
      ====================================================================== */}
      <section className="relative z-10 border-t border-white/[0.08]">
        <div className="mx-auto max-w-6xl px-4 py-24 sm:px-6 sm:py-32">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-start">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.7, ease: EASE_OUT_EXPO }}
              className="lg:col-span-5"
            >
              <p className="text-[11px] font-semibold tracking-[0.24em] text-[#E5C185] uppercase">
                03 · Why Blind Booking Works
              </p>
              <h2 className="font-display mt-3 text-4xl leading-tight font-medium text-[#F5EFE6] sm:text-5xl">
                Protected dinner equity.{" "}
                <span className="text-[#E5C185] italic">Unlocked afternoon craft.</span>
              </h2>
              <p className="mt-5 text-sm leading-relaxed text-[#A89F94]">
                Top neighborhood cafés never discount openly because public markdowns
                erode full-price evening dining. By sealing the venue name until forty-five
                minutes prior, both students and restaurateurs win quietly.
              </p>
            </motion.div>

            <div className="grid gap-6 sm:grid-cols-2 lg:col-span-7">
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.65, ease: EASE_OUT_EXPO }}
                className="rounded-[6px] border border-white/[0.09] bg-[#120F15] p-7"
              >
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-[4px] border border-[#E5C185]/25 bg-[#E5C185]/10 text-[#E5C185]">
                  <Compass className="h-4 w-4" />
                </span>
                <h3 className="font-display mt-5 text-2xl font-semibold text-[#F5EFE6]">
                  For Verified Squads
                </h3>
                <ul className="mt-4 space-y-3 text-sm leading-relaxed text-[#A89F94]">
                  <li>• Fixed ₹199–₹399 shares paid up front—zero end-of-meal math.</li>
                  <li>• Automatic Veg &amp; Non-Veg course balancing per seat.</li>
                  <li>• Guaranteed 4.2★+ aesthetic venues with one monthly safety re-roll.</li>
                </ul>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.65, delay: 0.1, ease: EASE_OUT_EXPO }}
                className="rounded-[6px] border border-white/[0.09] bg-[#120F15] p-7"
              >
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-[4px] border border-[#FC8019]/30 bg-[#FC8019]/10 text-[#FC8019]">
                  <Lock className="h-4 w-4" />
                </span>
                <h3 className="font-display mt-5 text-2xl font-semibold text-[#F5EFE6]">
                  For Partner Cafés
                </h3>
                <ul className="mt-4 space-y-3 text-sm leading-relaxed text-[#A89F94]">
                  <li>• Converts idle 2:30 PM – 6:30 PM seating into predictable group yield.</li>
                  <li>• Zero public coupon dilution of full-margin weekend dinner menus.</li>
                  <li>• Single pre-paid QR check-in eliminates student table turnover lag.</li>
                </ul>
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          BAND 05: SCULPTURAL CLOSING INVITATION & SUBTLE INFRASTRUCTURE FOOTER
      ====================================================================== */}
      <footer className="relative z-10 border-t border-white/[0.08] bg-gradient-to-b from-[#0C0A0E] to-[#060507]">
        <div className="mx-auto max-w-6xl px-4 py-24 text-center sm:px-6 sm:py-28">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.75, ease: EASE_OUT_EXPO }}
          >
            <p className="text-[11px] font-semibold tracking-[0.26em] text-[#E5C185] uppercase">
              Swiggy MysteryTable · Campus Edition
            </p>
            <h2 className="font-display mx-auto mt-4 max-w-3xl text-4xl leading-tight font-medium text-[#F5EFE6] sm:text-6xl">
              Your quiet afternoon table is{" "}
              <span className="text-[#FC8019] italic">already set.</span>
            </h2>
            <p className="mx-auto mt-5 max-w-lg text-sm leading-relaxed text-[#A89F94]">
              Verify your student pass in ten seconds, share your room code, and let us
              handle the neighborhood discovery.
            </p>

            <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
              <Link
                href="/login"
                className="group inline-flex items-center gap-2.5 rounded-[4px] bg-[#FC8019] px-8 py-3.5 text-sm font-semibold text-[#080709] shadow-[0_14px_40px_rgba(252,128,25,0.28)] transition-all duration-300 hover:bg-[#ff9138]"
              >
                <span>Reserve With Your Squad</span>
                <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
              </Link>
              <Link
                href="/lobby"
                className="inline-flex items-center gap-2 rounded-[4px] border border-white/[0.14] px-7 py-3.5 text-sm font-medium text-[#F5EFE6] transition hover:border-[#E5C185]/60"
              >
                Open Existing Room
              </Link>
            </div>
          </motion.div>
        </div>

        {/* Understated Editorial Bottom Bar + Discreet Telemetry Toggle */}
        <div className="border-t border-white/[0.07] px-4 py-6 sm:px-6">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 text-xs text-[#6E665E]">
            <div className="flex items-center gap-3">
              <span className="font-display text-base font-medium text-[#D7CFC5]">
                Swiggy MysteryTable
              </span>
              <span>•</span>
              <span>Opaque Campus Yield Dining</span>
            </div>

            <div className="flex flex-wrap items-center gap-5">
              <Link href="/login" className="transition hover:text-[#F5EFE6]">
                Campus Gate
              </Link>
              <Link href="/lobby" className="transition hover:text-[#F5EFE6]">
                Squad Lobby
              </Link>
              <button
                type="button"
                onClick={() => setShowDiagnostics((prev) => !prev)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[4px] border border-white/[0.09] bg-white/[0.02] px-3 py-1 text-[11px] font-medium text-[#A89F94] transition hover:border-[#E5C185]/40 hover:text-[#F5EFE6]"
              >
                <Activity className="h-3 w-3 text-[#FC8019]" />
                <span>System Diagnostics</span>
                <ChevronDown
                  className={`h-3 w-3 transition-transform duration-300 ${
                    showDiagnostics ? "rotate-180" : ""
                  }`}
                />
              </button>
            </div>
          </div>

          <AnimatePresence>
            {showDiagnostics && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
                className="mx-auto max-w-6xl overflow-hidden pt-5"
              >
                <SystemHealthCard />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </footer>
    </div>
  );
}
