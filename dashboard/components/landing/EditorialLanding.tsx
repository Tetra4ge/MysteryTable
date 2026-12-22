"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Check, ChevronDown, X } from "lucide-react";
import { MorphingJourneyShowcase } from "@/components/landing/MorphingJourneyShowcase";
import type { MonolithTier } from "@/components/landing/MealMonolithScene";
import { MealMonolithShowcase } from "@/components/landing/MealMonolithShowcase";
import { MysteryCityShowcase } from "@/components/landing/MysteryCityShowcase";
import { SystemHealthCard } from "@/components/ui/SystemHealthCard";

interface TastingTier {
  id: "199" | "299" | "399";
  numeral: string;
  name: string;
  price: number;
  menuValue: number;
  note?: string;
  tagline: string;
  vegCourse: string;
  nonVegCourse: string;
  pairing: string;
}

const TASTING_TIERS: TastingTier[] = [
  {
    id: "199",
    numeral: "01",
    name: "Chill Byte",
    price: 199,
    menuValue: 410,
    tagline: "Afternoon break — light bites and cold coffee.",
    vegCourse: "Warm Mushroom Crostini or Peri-Peri Paneer Bowl",
    nonVegCourse: "Grilled Chicken Sliders with Garlic Herb Sauce",
    pairing: "House Cold Brew, Iced Matcha, or Peach Fizz",
  },
  {
    id: "299",
    numeral: "02",
    name: "Squad Feast",
    price: 299,
    menuValue: 580,
    note: "Most Popular",
    tagline: "Signature shared meal for squads of three to six.",
    vegCourse: "Wood-Fired Sourdough Flatbread & Truffle Parm Fries",
    nonVegCourse: "Smoky Chipotle Chicken Platter & Herb Potato Wedges",
    pairing: "Espresso Shake, Belgian Dark Mocha, or Mango Cooler",
  },
  {
    id: "399",
    numeral: "03",
    name: "Rooftop Social",
    price: 399,
    menuValue: 760,
    tagline: "Two-course hangout ending with shared dessert.",
    vegCourse: "Burrata & Roasted Tomato Pasta with Garlic Focaccia",
    nonVegCourse: "Slow-Roasted Peri Chicken with Herbed Butter Rice",
    pairing: "Craft Mocktail Flight & Shared Burnt Cheesecake",
  },
];

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function EditorialLanding() {
  const [selectedTierId, setSelectedTierId] = useState<"199" | "299" | "399">("299");
  const [compareSize, setCompareSize] = useState<2 | 4 | 6 | 8>(4);
  const [showDiagnostics, setShowDiagnostics] = useState(false);

  const activeTier =
    TASTING_TIERS.find((tier) => tier.id === selectedTierId) ?? TASTING_TIERS[1];

  const normalGroupTotal = compareSize * activeTier.menuValue;
  const mysteryGroupTotal = compareSize * activeTier.price;
  const groupSavings = normalGroupTotal - mysteryGroupTotal;

  return (
    <div data-landing-root className="bg-[#0A0A0C] text-[#F3F1EC]">
      {/* =====================================================================
          HERO: CLEAR STORYTELLING + AUTO-ANIMATED PASS PREVIEW
      ====================================================================== */}
      <section className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-6xl items-center gap-14 px-4 pt-10 pb-16 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:py-14">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, ease: EASE_OUT }}
          className="lg:col-span-7"
        >
          <div className="flex items-center gap-3 text-[11px] font-medium tracking-[0.2em] text-[#8F8B84] uppercase">
            <span className="h-px w-6 bg-[#E86A28]" />
            <span>College Hangouts · Bengaluru · Coimbatore · Hyderabad · Erode</span>
          </div>

          <h1 className="font-display mt-7 text-5xl leading-[1.03] font-normal tracking-[-0.03em] text-[#F3F1EC] sm:text-6xl lg:text-[4.4rem]">
            Dine blindly.
            <br />
            Arrive <span className="text-[#E86A28] italic">together.</span>
          </h1>

          <p className="mt-6 max-w-xl text-base leading-relaxed text-[#8F8B84] sm:text-lg">
            Stop wasting 30 minutes deciding where to eat or splitting awkward bills.
            Pick a fixed <span className="text-[#F3F1EC]">₹199–₹399</span> meal per friend,
            and we reveal a top-rated <span className="text-[#F3F1EC]">4.2★+ café</span>{" "}
            forty-five minutes before you walk in.
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-3.5">
            <Link
              href="/login"
              className="group inline-flex items-center gap-2.5 rounded-[4px] bg-[#F3F1EC] px-6 py-3 text-sm font-semibold text-[#0A0A0C] transition-colors duration-200 hover:bg-[#E86A28]"
            >
              <span>Enter with College Email</span>
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>

            <Link
              href="/lobby"
              className="inline-flex items-center rounded-[4px] border border-white/[0.14] px-6 py-3 text-sm font-medium text-[#F3F1EC] transition-colors duration-200 hover:border-white/[0.35]"
            >
              Create or Join Squad
            </Link>
          </div>

          {/* Plain-English At-a-Glance Strip */}
          <dl className="mt-12 grid grid-cols-3 border-t border-white/[0.08] pt-6">
            <div className="pr-4">
              <dt className="text-[10px] font-medium tracking-[0.18em] text-[#6E6B65] uppercase">
                Afternoon Slots
              </dt>
              <dd className="mt-1.5 text-lg font-medium text-[#F3F1EC] tabular-nums sm:text-2xl">
                2:30 – 6:30 PM
              </dd>
            </div>
            <div className="border-l border-white/[0.08] px-5">
              <dt className="text-[10px] font-medium tracking-[0.18em] text-[#6E6B65] uppercase">
                All-In Price
              </dt>
              <dd className="mt-1.5 text-lg font-medium text-[#F3F1EC] tabular-nums sm:text-2xl">
                ₹199 – ₹399
              </dd>
            </div>
            <div className="border-l border-white/[0.08] pl-5">
              <dt className="text-[10px] font-medium tracking-[0.18em] text-[#6E6B65] uppercase">
                Name Revealed
              </dt>
              <dd className="mt-1.5 text-lg font-medium text-[#E86A28] tabular-nums sm:text-2xl">
                45 Mins Before
              </dd>
            </div>
          </dl>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, delay: 0.08, ease: EASE_OUT }}
          className="lg:col-span-5"
        >
          <MealMonolithShowcase
            tier={activeTier.price as MonolithTier}
            onTierChange={(next) =>
              setSelectedTierId(String(next) as "199" | "299" | "399")
            }
          />
        </motion.div>
      </section>

      {/* =====================================================================
          RULE STRIP: SIMPLE PROMISES
      ====================================================================== */}
      <div className="border-y border-white/[0.08] bg-[#0D0D10]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 text-[10px] font-medium tracking-[0.2em] text-[#8F8B84] uppercase sm:px-6">
          <span>Students Only</span>
          <span className="hidden text-[#5A5752] sm:inline">/</span>
          <span>Rated 4.2★ or Higher</span>
          <span className="hidden text-[#5A5752] sm:inline">/</span>
          <span>No Extra Taxes at Café</span>
          <span className="hidden text-[#5A5752] sm:inline">/</span>
          <span>Within 5 km of Campus</span>
        </div>
      </div>

      {/* =====================================================================
          BAND 01: INTERACTIVE 3D ARCHITECTURAL CITY SLICE
      ====================================================================== */}
      <section
        id="interactive-city"
        className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24"
      >
        <div className="mb-10 flex flex-col justify-between gap-6 border-b border-white/[0.08] pb-8 lg:flex-row lg:items-end">
          <div>
            <p className="text-[11px] font-medium tracking-[0.22em] text-[#8F8B84] uppercase">
              01 · Interactive 3D Map Reveal
            </p>
            <h2 className="font-display mt-3 text-4xl leading-tight font-normal tracking-[-0.025em] text-[#F3F1EC] sm:text-5xl">
              Drag the neighborhood.{" "}
              <span className="text-[#E86A28] italic">Watch it unlock.</span>
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-[#8F8B84] lg:shrink-0 lg:text-right lg:whitespace-nowrap">
            Drag to orbit, then unlock to reveal the café and QR.
          </p>
        </div>

        <MysteryCityShowcase />
      </section>

      {/* =====================================================================
          BAND 02: ANIMATED 4-STEP VISUAL WALKTHROUGH (PLAIN LANGUAGE)
      ====================================================================== */}
      <section
        id="how-it-works"
        className="mx-auto max-w-6xl border-t border-white/[0.08] px-4 py-20 sm:px-6 sm:py-24"
      >
        <div className="mb-8 border-b border-white/[0.08] pb-6">
          <p className="text-[11px] font-medium tracking-[0.22em] text-[#8F8B84] uppercase">
            02 · How It Works
          </p>
          <h2 className="font-display mt-3 text-4xl leading-tight font-normal tracking-[-0.025em] text-[#F3F1EC] sm:text-5xl">
            Four moves to your{" "}
            <span className="text-[#E86A28] italic">table.</span>
          </h2>
        </div>

        <MorphingJourneyShowcase />
      </section>

      {/* =====================================================================
          BAND 02: FIXED MEAL TIERS (WHAT YOU ACTUALLY GET TO EAT)
      ====================================================================== */}
      <section
        id="ritual"
        className="border-t border-white/[0.08] bg-[#0D0D10]"
      >
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
          <div className="flex flex-col justify-between gap-6 border-b border-white/[0.08] pb-8 lg:flex-row lg:items-end">
            <div>
              <p className="text-[11px] font-medium tracking-[0.22em] text-[#8F8B84] uppercase">
                03 · What&apos;s Included
              </p>
              <h2 className="font-display mt-3 text-4xl leading-tight font-normal tracking-[-0.025em] text-[#F3F1EC] sm:text-5xl">
                Three fixed prices.{" "}
                <span className="text-[#8F8B84] italic">Zero surprises on the bill.</span>
              </h2>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-[#8F8B84] lg:shrink-0 lg:text-right lg:whitespace-nowrap">
              Veg and Non-Veg included. Zero bill surprises.
            </p>
          </div>

          <div className="mt-10 grid gap-10 lg:grid-cols-12">
            {/* Left Tier Selector */}
            <div className="divide-y divide-white/[0.08] border-y border-white/[0.08] lg:col-span-5">
              {TASTING_TIERS.map((tier) => {
                const selected = tier.id === selectedTierId;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => setSelectedTierId(tier.id)}
                    className={`group flex w-full cursor-pointer items-start justify-between gap-4 border-l-2 py-5 pr-3 pl-5 text-left transition-colors duration-200 ${
                      selected
                        ? "border-l-[#E86A28]"
                        : "border-l-transparent hover:border-l-white/[0.2]"
                    }`}
                  >
                    <div>
                      <div className="flex items-baseline gap-3">
                        <span className="font-mono text-[11px] text-[#6E6B65]">
                          {tier.numeral}
                        </span>
                        <span
                          className={`font-display text-2xl transition-colors ${
                            selected
                              ? "text-[#F3F1EC]"
                              : "text-[#9E9A93] group-hover:text-[#F3F1EC]"
                          }`}
                        >
                          {tier.name}
                        </span>
                        {tier.note && (
                          <span className="text-[10px] font-medium tracking-[0.14em] text-[#E86A28] uppercase">
                            {tier.note}
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-[#8F8B84]">
                        {tier.tagline}
                      </p>
                    </div>

                    <span
                      className={`text-xl font-semibold tabular-nums transition-colors ${
                        selected ? "text-[#F3F1EC]" : "text-[#8F8B84]"
                      }`}
                    >
                      ₹{tier.price}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Right Plate Breakdown */}
            <div className="lg:col-span-7">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTier.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.25, ease: EASE_OUT }}
                  className="divide-y divide-white/[0.08] border-y border-white/[0.08]"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-4 py-6 sm:px-2">
                    <div>
                      <span className="text-[10px] font-medium tracking-[0.2em] text-[#8F8B84] uppercase">
                        Tier {activeTier.numeral} · Per Person
                      </span>
                      <h3 className="font-display mt-1.5 text-3xl font-medium text-[#F3F1EC] sm:text-4xl">
                        {activeTier.name} Meal
                      </h3>
                    </div>
                    <div className="text-right">
                      <span className="text-3xl font-semibold text-[#E86A28] tabular-nums">
                        ₹{activeTier.price}
                      </span>
                      <p className="mt-0.5 text-xs text-[#8F8B84] tabular-nums">
                        Usually ~₹{activeTier.menuValue} on regular menu
                      </p>
                    </div>
                  </div>

                  <div className="grid divide-y divide-white/[0.08] sm:grid-cols-2 sm:divide-x sm:divide-y-0">
                    <div className="py-6 sm:px-2 sm:pr-6">
                      <span className="text-[10px] font-semibold tracking-[0.18em] text-[#8F8B84] uppercase">
                        If You Pick Veg
                      </span>
                      <p className="mt-2.5 text-sm leading-relaxed text-[#E6E3DC]">
                        {activeTier.vegCourse}
                      </p>
                    </div>

                    <div className="py-6 sm:px-2 sm:pl-6">
                      <span className="text-[10px] font-semibold tracking-[0.18em] text-[#E86A28] uppercase">
                        If You Pick Non-Veg
                      </span>
                      <p className="mt-2.5 text-sm leading-relaxed text-[#E6E3DC]">
                        {activeTier.nonVegCourse}
                      </p>
                    </div>
                  </div>

                  <div className="py-5 sm:px-2">
                    <span className="text-[10px] font-semibold tracking-[0.18em] text-[#8F8B84] uppercase">
                      Drink Included
                    </span>
                    <p className="mt-1.5 text-sm text-[#D6D2CA]">{activeTier.pairing}</p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 py-4 text-xs text-[#8F8B84] sm:px-2">
                    <span>GST &amp; café service already included — ₹0 left to pay.</span>
                    <Link
                      href="/lobby"
                      className="inline-flex items-center gap-1.5 border-b border-transparent pb-0.5 font-medium text-[#F3F1EC] transition hover:border-[#E86A28] hover:text-[#E86A28]"
                    >
                      <span>Start a Room</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          BAND 03: INTERACTIVE GROUP COMPARISON (WHY THE SURPRISE WORKS)
      ====================================================================== */}
      <section className="border-t border-white/[0.08]">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-5">
              <p className="text-[11px] font-medium tracking-[0.22em] text-[#8F8B84] uppercase">
                04 · Why It&apos;s Half the Price
              </p>
              <h2 className="font-display mt-3 text-4xl leading-tight font-normal tracking-[-0.025em] text-[#F3F1EC] sm:text-5xl">
                Quiet afternoon seats,{" "}
                <span className="italic text-[#8F8B84]">student prices.</span>
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-[#8F8B84]">
                Good cafés have empty tables between lunch and dinner (2:30 – 6:30 PM).
                They don&apos;t advertise public discounts — so keeping the café name a
                surprise until 45 minutes before lets them give your group 50% off.
              </p>

              {/* Interactive Squad Size Toggle */}
              <div className="mt-7 space-y-3">
                <span className="block text-[10px] font-semibold tracking-[0.18em] text-[#8F8B84] uppercase">
                  Try with your group size ({activeTier.name} · ₹{activeTier.price}/friend)
                </span>
                <div
                  role="tablist"
                  aria-label="Select group size"
                  className="flex flex-wrap items-center gap-5 border-b border-white/[0.08]"
                >
                  {([2, 4, 6, 8] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      role="tab"
                      aria-selected={compareSize === sz}
                      onClick={() => setCompareSize(sz)}
                      className={`-mb-px cursor-pointer border-b-2 pb-2 text-xs font-medium tabular-nums transition-colors ${
                        compareSize === sz
                          ? "border-[#E86A28] text-[#F3F1EC]"
                          : "border-transparent text-[#6E6B65] hover:text-[#D6D2CA]"
                      }`}
                    >
                      {sz} Friends
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid gap-10 sm:grid-cols-2 lg:col-span-7">
              <div className="border-t border-white/[0.12] pt-6">
                <span className="text-[10px] font-semibold tracking-[0.18em] text-[#6E6B65] uppercase">
                  Normal Café Outing
                </span>
                <div className="mt-3 text-4xl font-normal text-[#8F8B84] line-through tabular-nums">
                  ₹{normalGroupTotal.toLocaleString("en-IN")}
                </div>
                <p className="mt-1.5 text-xs text-[#6E6B65]">
                  Total for {compareSize} friends + GST later
                </p>

                <ul className="mt-6 space-y-3 border-t border-white/[0.08] pt-5 text-xs text-[#8F8B84]">
                  <li className="flex items-start gap-2.5">
                    <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6E6B65]" />
                    <span>30 mins spent arguing over where to go</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6E6B65]" />
                    <span>Awkward calculator math splitting the bill</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6E6B65]" />
                    <span>One friend always stuck collecting UPI</span>
                  </li>
                </ul>
              </div>

              <motion.div
                key={`${compareSize}-${activeTier.id}`}
                initial={{ opacity: 0.7, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, ease: EASE_OUT }}
                className="border-t-2 border-[#E86A28] pt-6"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-semibold tracking-[0.18em] text-[#E86A28] uppercase">
                    With MysteryTable
                  </span>
                  <span className="font-mono text-[11px] font-medium text-[#E86A28] tabular-nums">
                    Save ₹{groupSavings.toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="mt-3 text-4xl font-semibold text-[#F3F1EC] tabular-nums">
                  ₹{mysteryGroupTotal.toLocaleString("en-IN")}
                </div>
                <p className="mt-1.5 text-xs text-[#A8A49C] tabular-nums">
                  ₹{activeTier.price} per friend · Paid upfront
                </p>

                <ul className="mt-6 space-y-3 border-t border-white/[0.08] pt-5 text-xs text-[#E6E3DC]">
                  <li className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E86A28]" />
                    <span>Café picked in seconds (1 free re-roll if unsure)</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E86A28]" />
                    <span>Veg &amp; Non-Veg plates ready before you sit</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E86A28]" />
                    <span>Walk in, scan 1 QR, and eat — ₹0 bill at exit</span>
                  </li>
                </ul>
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          CLOSING INVITATION & DIAGNOSTICS FOOTER
      ====================================================================== */}
      <footer className="border-t border-white/[0.08] bg-[#0D0D10]">
        <div className="mx-auto max-w-6xl px-4 py-20 text-center sm:px-6 sm:py-24">
          <p className="text-[11px] font-medium tracking-[0.22em] text-[#8F8B84] uppercase">
            Swiggy MysteryTable · Campus Edition
          </p>
          <h2 className="font-display mx-auto mt-4 max-w-3xl text-4xl leading-tight font-normal tracking-[-0.025em] text-[#F3F1EC] sm:text-5xl">
            Pick a budget. Bring your friends.{" "}
            <span className="text-[#E86A28] italic">Enjoy the surprise.</span>
          </h2>
          <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed text-[#8F8B84]">
            Verify your college email once, share a 4-letter code in WhatsApp, and let
            us handle the café, menu, and bill.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
            <Link
              href="/login"
              className="group inline-flex items-center gap-2 rounded-[4px] bg-[#E86A28] px-7 py-3 text-sm font-semibold text-[#0A0A0C] transition hover:bg-[#f27a38]"
            >
              <span>Get Started with College Email</span>
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
            <Link
              href="/lobby"
              className="inline-flex items-center rounded-[4px] border border-white/[0.14] px-6 py-3 text-sm font-medium text-[#F3F1EC] transition hover:border-white/[0.35]"
            >
              Open Squad Lobby
            </Link>
          </div>
        </div>

        <div className="border-t border-white/[0.07] px-4 py-6 sm:px-6">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 text-xs text-[#6E6B65]">
            <div className="flex items-center gap-3">
              <span className="font-display text-base font-medium text-[#D6D2CA]">
                Swiggy MysteryTable
              </span>
              <span>·</span>
              <span>Surprise Campus Café Dining</span>
            </div>

            <div className="flex flex-wrap items-center gap-5">
              <Link href="/login" className="transition hover:text-[#F3F1EC]">
                Campus Gate
              </Link>
              <Link href="/lobby" className="transition hover:text-[#F3F1EC]">
                Squad Lobby
              </Link>
              <button
                type="button"
                onClick={() => setShowDiagnostics((prev) => !prev)}
                className="inline-flex cursor-pointer items-center gap-1.5 border-b border-transparent pb-0.5 text-[11px] font-medium text-[#8F8B84] transition hover:border-white/[0.25] hover:text-[#F3F1EC]"
              >
                <span>System Diagnostics</span>
                <ChevronDown
                  className={`h-3 w-3 transition-transform duration-200 ${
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
                transition={{ duration: 0.25, ease: EASE_OUT }}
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
