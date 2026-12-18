"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDown, ArrowRight, ChevronDown } from "lucide-react";
import { MysteryPassShowcase } from "@/components/landing/MysteryPassShowcase";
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
    tagline: "Afternoon pause between lectures—crisp small plates and craft cold brews.",
    vegCourse: "Artisanal Mushroom Crostini or Peri-Peri Cottage Cheese Bowl",
    nonVegCourse: "Chargrilled Chicken Slider Trio with Garlic Herb Aioli",
    pairing: "Single-origin House Cold Brew, Iced Matcha, or Peach Botanical Fizz",
  },
  {
    id: "299",
    numeral: "02",
    name: "Squad Feast",
    price: 299,
    menuValue: 580,
    note: "Signature",
    tagline: "Our staple afternoon table share curated for squads of three to six.",
    vegCourse: "Wood-Fired Sourdough Flatbread & Loaded Truffle Parm Fries",
    nonVegCourse: "Smoky Chipotle Chicken Platter & Crispy Herb Wedges",
    pairing: "Espresso Shake, Belgian Dark Mocha, or Mango Yuzu Cooler",
  },
  {
    id: "399",
    numeral: "03",
    name: "Rooftop Social",
    price: 399,
    menuValue: 760,
    tagline: "Unhurried two-course afternoon social ending with shared patisserie.",
    vegCourse: "Burrata & Roasted Tomato Pasta with Warm Focaccia Share Plate",
    nonVegCourse: "Slow-Roasted Peri Chicken Supreme with Herbed Butter Rice",
    pairing: "Zero-Proof Craft Flight & Shared Burnt Basque Cheesecake",
  },
];

const RITUAL_STEPS = [
  {
    step: "01",
    label: "Assemble",
    title: "The Campus Lobby",
    description:
      "Authenticate once with your college email, open a four-letter room code, and gather 2–8 friends across Koramangala, HSR, or North Campus.",
    meta: "Live dietary & vibe votes",
  },
  {
    step: "02",
    label: "Curate",
    title: "Off-Peak Curation",
    description:
      "Between 2:30 PM and 6:30 PM, neighborhood cafés hold quiet sunlit corners. One 4.2★+ venue within 5 km is matched specifically to your squad.",
    meta: "Private afternoon inventory",
  },
  {
    step: "03",
    label: "Seal",
    title: "Zero-Spoiler Hold",
    description:
      "Each member prepays one transparent per-head fare up front. Until unveil time, the identity stays sealed behind an offset 950m map zone.",
    meta: "15-min group hold window",
  },
  {
    step: "04",
    label: "Unveil",
    title: "T-45 Pin Drop",
    description:
      "Forty-five minutes prior to seating, your café address, single-scan host pass, and a nearby evening gig unlock cleanly across every phone.",
    meta: "Zero check splitting",
  },
];

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function EditorialLanding() {
  const [selectedTierId, setSelectedTierId] = useState<"199" | "299" | "399">("299");
  const [showDiagnostics, setShowDiagnostics] = useState(false);

  const activeTier =
    TASTING_TIERS.find((tier) => tier.id === selectedTierId) ?? TASTING_TIERS[1];

  return (
    <div data-landing-root className="bg-[#0A0A0C] text-[#F3F1EC]">
      {/* =====================================================================
          HERO: CLEAN ARCHITECTURAL EDITORIAL SPLIT
      ====================================================================== */}
      <section className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-6xl items-center gap-16 px-4 pt-12 pb-20 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:py-16">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, ease: EASE_OUT }}
          className="lg:col-span-7"
        >
          <div className="flex items-center gap-3 text-[11px] font-medium tracking-[0.22em] text-[#8F8B84] uppercase">
            <span className="h-px w-6 bg-[#E86A28]" />
            <span>Koramangala · HSR Layout · North Campus</span>
          </div>

          <h1 className="font-display mt-8 text-5xl leading-[1.01] font-normal tracking-[-0.03em] text-[#F3F1EC] sm:text-6xl lg:text-[4.6rem]">
            Dine blindly.
            <br />
            Arrive <span className="text-[#E86A28] italic">together.</span>
          </h1>

          <p className="mt-6 max-w-xl text-base leading-relaxed text-[#8F8B84] sm:text-lg">
            Quiet weekday afternoons deserve better than coupon apps and awkward split
            checks. Lock one fixed per-head share with your squad and let our concierge
            reveal a vetted <span className="text-[#F3F1EC]">4.2★+ café</span> forty-five
            minutes before seating.
          </p>

          <div className="mt-10 flex flex-wrap items-center gap-3.5">
            <Link
              href="/login"
              className="group inline-flex items-center gap-2.5 rounded-[4px] bg-[#F3F1EC] px-6 py-3 text-sm font-semibold text-[#0A0A0C] transition-colors duration-200 hover:bg-[#E86A28]"
            >
              <span>Enter Campus Gate</span>
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>

            <Link
              href="/lobby"
              className="inline-flex items-center rounded-[4px] border border-white/[0.14] px-6 py-3 text-sm font-medium text-[#F3F1EC] transition-colors duration-200 hover:border-white/[0.35]"
            >
              Create or Join Squad
            </Link>

            <a
              href="#ritual"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-[11px] font-medium tracking-[0.18em] text-[#8F8B84] uppercase transition hover:text-[#F3F1EC]"
            >
              <span>Menus</span>
              <ArrowDown className="h-3.5 w-3.5" />
            </a>
          </div>

          {/* Minimal Hairline Spec Ledger (Lining Tabular Figures) */}
          <dl className="mt-14 grid grid-cols-3 border-t border-white/[0.08] pt-7">
            <div className="pr-4">
              <dt className="text-[10px] font-medium tracking-[0.2em] text-[#6E6B65] uppercase">
                Quiet Hours
              </dt>
              <dd className="mt-1.5 text-xl font-medium text-[#F3F1EC] tabular-nums sm:text-2xl">
                2:30 – 6:30 PM
              </dd>
            </div>
            <div className="border-l border-white/[0.08] px-5">
              <dt className="text-[10px] font-medium tracking-[0.2em] text-[#6E6B65] uppercase">
                Fixed Tariff
              </dt>
              <dd className="mt-1.5 text-xl font-medium text-[#F3F1EC] tabular-nums sm:text-2xl">
                ₹199 – ₹399
              </dd>
            </div>
            <div className="border-l border-white/[0.08] pl-5">
              <dt className="text-[10px] font-medium tracking-[0.2em] text-[#6E6B65] uppercase">
                Unveil Lead
              </dt>
              <dd className="mt-1.5 text-xl font-medium text-[#E86A28] tabular-nums sm:text-2xl">
                T-45 Mins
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
          <MysteryPassShowcase />
        </motion.div>
      </section>

      {/* =====================================================================
          BAND 01: QUIET HAIRLINE RULE STRIP
      ====================================================================== */}
      <div className="border-y border-white/[0.08] bg-[#0D0D10]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 text-[10px] font-medium tracking-[0.22em] text-[#8F8B84] uppercase sm:px-6">
          <span>Verified Campus Domains Only</span>
          <span className="hidden text-[#5A5752] sm:inline">/</span>
          <span>4.2★ Hospitality Standard</span>
          <span className="hidden text-[#5A5752] sm:inline">/</span>
          <span>All Taxes &amp; Service Included</span>
          <span className="hidden text-[#5A5752] sm:inline">/</span>
          <span>Within 5 km of Campus</span>
        </div>
      </div>

      {/* =====================================================================
          BAND 02: PRINTED-STYLE PRIX-FIXE TASTING FOLIO
      ====================================================================== */}
      <section
        id="ritual"
        className="mx-auto max-w-6xl px-4 py-24 sm:px-6 sm:py-32"
      >
        <div className="flex flex-col justify-between gap-6 border-b border-white/[0.08] pb-10 lg:flex-row lg:items-end">
          <div>
            <p className="text-[11px] font-medium tracking-[0.22em] text-[#8F8B84] uppercase">
              01 · Prix-Fixe Tasting Folio
            </p>
            <h2 className="font-display mt-3 text-4xl leading-tight font-normal tracking-[-0.025em] text-[#F3F1EC] sm:text-5xl">
              Three transparent tiers.{" "}
              <span className="text-[#8F8B84] italic">Zero surprise checks.</span>
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-[#8F8B84]">
            Each guest settles a single per-head fare before arrival. Vegetarian and
            non-vegetarian platters balance automatically from your lobby votes.
          </p>
        </div>

        <div className="mt-10 grid gap-12 lg:grid-cols-12">
          {/* Left Menu Index: Hairline Rows (no nested cards) */}
          <div className="divide-y divide-white/[0.08] border-y border-white/[0.08] lg:col-span-5">
            {TASTING_TIERS.map((tier) => {
              const selected = tier.id === selectedTierId;
              return (
                <button
                  key={tier.id}
                  type="button"
                  onClick={() => setSelectedTierId(tier.id)}
                  className={`group flex w-full cursor-pointer items-start justify-between gap-4 border-l-2 py-6 pr-2 pl-5 text-left transition-colors duration-200 ${
                    selected
                      ? "border-l-[#E86A28] bg-[#101013]"
                      : "border-l-transparent hover:bg-[#0D0D10]"
                  }`}
                >
                  <div>
                    <div className="flex items-baseline gap-3">
                      <span className="font-mono text-[11px] text-[#6E6B65]">
                        {tier.numeral}
                      </span>
                      <span
                        className={`font-display text-2xl transition-colors ${
                          selected ? "text-[#F3F1EC]" : "text-[#9E9A93] group-hover:text-[#F3F1EC]"
                        }`}
                      >
                        {tier.name}
                      </span>
                      {tier.note && (
                        <span className="text-[10px] font-medium tracking-[0.16em] text-[#E86A28] uppercase">
                          {tier.note}
                        </span>
                      )}
                    </div>
                    <p className="mt-2 max-w-xs text-xs leading-relaxed text-[#8F8B84]">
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

          {/* Right Menu Sheet */}
          <div className="lg:col-span-7">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTier.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.25, ease: EASE_OUT }}
                className="divide-y divide-white/[0.08] rounded-[4px] border border-white/[0.1] bg-[#101013]"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-4 px-7 py-6 sm:px-8">
                  <div>
                    <span className="text-[10px] font-medium tracking-[0.22em] text-[#8F8B84] uppercase">
                      Tier {activeTier.numeral} · All-Inclusive Per Guest
                    </span>
                    <h3 className="font-display mt-1.5 text-3xl font-medium text-[#F3F1EC] sm:text-4xl">
                      {activeTier.name} Spread
                    </h3>
                  </div>
                  <div className="text-right">
                    <span className="text-3xl font-semibold text-[#E86A28] tabular-nums">
                      ₹{activeTier.price}
                    </span>
                    <p className="mt-0.5 text-xs text-[#8F8B84] tabular-nums">
                      ~₹{activeTier.menuValue} typical café value
                    </p>
                  </div>
                </div>

                <div className="grid divide-y divide-white/[0.08] sm:grid-cols-2 sm:divide-x sm:divide-y-0">
                  <div className="p-7 sm:p-8">
                    <span className="text-[10px] font-semibold tracking-[0.2em] text-[#8F8B84] uppercase">
                      Pure Vegetarian Course
                    </span>
                    <p className="mt-3 text-sm leading-relaxed text-[#E6E3DC]">
                      {activeTier.vegCourse}
                    </p>
                  </div>

                  <div className="p-7 sm:p-8">
                    <span className="text-[10px] font-semibold tracking-[0.2em] text-[#8F8B84] uppercase">
                      Non-Vegetarian Course
                    </span>
                    <p className="mt-3 text-sm leading-relaxed text-[#E6E3DC]">
                      {activeTier.nonVegCourse}
                    </p>
                  </div>
                </div>

                <div className="px-7 py-5 sm:px-8">
                  <span className="text-[10px] font-semibold tracking-[0.2em] text-[#8F8B84] uppercase">
                    Craft Beverage &amp; Finish
                  </span>
                  <p className="mt-1.5 text-sm text-[#D6D2CA]">{activeTier.pairing}</p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 bg-[#0C0C0F] px-7 py-4 text-xs text-[#8F8B84] sm:px-8">
                  <span>GST &amp; café service included—nothing due upon arrival.</span>
                  <Link
                    href="/lobby"
                    className="inline-flex items-center gap-1.5 font-medium text-[#F3F1EC] transition hover:text-[#E86A28]"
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
          BAND 03: ARCHITECTURAL 4-COLUMN CHOREOGRAPHY (UNBOXED HAIRLINE GRID)
      ====================================================================== */}
      <section className="border-t border-white/[0.08] bg-[#0D0D10]">
        <div className="mx-auto max-w-6xl px-4 py-24 sm:px-6 sm:py-32">
          <div className="max-w-2xl">
            <p className="text-[11px] font-medium tracking-[0.22em] text-[#8F8B84] uppercase">
              02 · The Unveil Choreography
            </p>
            <h2 className="font-display mt-3 text-4xl leading-tight font-normal tracking-[-0.025em] text-[#F3F1EC] sm:text-5xl">
              Four deliberate steps from{" "}
              <span className="italic text-[#E86A28]">room code</span> to table seating.
            </h2>
          </div>

          <div className="mt-14 grid divide-y divide-white/[0.08] border-y border-white/[0.08] md:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-y-0">
            {RITUAL_STEPS.map((item) => (
              <article
                key={item.step}
                className="flex flex-col justify-between py-8 lg:px-7 lg:first:pl-0 lg:last:pr-0"
              >
                <div>
                  <div className="flex items-baseline justify-between">
                    <span className="font-mono text-xs text-[#E86A28] tabular-nums">
                      {item.step}
                    </span>
                    <span className="text-[10px] font-medium tracking-[0.2em] text-[#6E6B65] uppercase">
                      {item.label}
                    </span>
                  </div>
                  <h3 className="font-display mt-6 text-2xl font-medium text-[#F3F1EC]">
                    {item.title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-[#8F8B84]">
                    {item.description}
                  </p>
                </div>

                <p className="mt-8 border-t border-white/[0.07] pt-4 text-[11px] font-medium text-[#D6D2CA]">
                  {item.meta}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* =====================================================================
          BAND 04: TWO-SIDED MANIFESTO (SQUAD × CAFÉ)
      ====================================================================== */}
      <section className="border-t border-white/[0.08]">
        <div className="mx-auto max-w-6xl px-4 py-24 sm:px-6 sm:py-32">
          <div className="grid gap-12 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="text-[11px] font-medium tracking-[0.22em] text-[#8F8B84] uppercase">
                03 · The Opaque Advantage
              </p>
              <h2 className="font-display mt-3 text-4xl leading-tight font-normal tracking-[-0.025em] text-[#F3F1EC] sm:text-5xl">
                Protected dinner equity.{" "}
                <span className="italic text-[#8F8B84]">Accessible craft.</span>
              </h2>
              <p className="mt-5 text-sm leading-relaxed text-[#8F8B84]">
                Independent cafés rarely post public weekday discounts because visible
                markdowns dilute prime evening pricing. By keeping the table sealed until
                forty-five minutes before seating, both sides gain without compromise.
              </p>
            </div>

            <div className="grid divide-y divide-white/[0.08] border-y border-white/[0.08] sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:col-span-7">
              <div className="py-6 sm:pr-8">
                <h3 className="font-display text-2xl font-medium text-[#F3F1EC]">
                  For Verified Squads
                </h3>
                <ul className="mt-4 space-y-3 text-sm leading-relaxed text-[#8F8B84]">
                  <li>Flat ₹199–₹399 per seat paid up front—zero check splitting.</li>
                  <li>Automatic Veg &amp; Non-Veg spread balancing across the table.</li>
                  <li>Curated 4.2★+ venues plus one complimentary monthly re-roll.</li>
                </ul>
              </div>

              <div className="py-6 sm:pl-8">
                <h3 className="font-display text-2xl font-medium text-[#F3F1EC]">
                  For Partner Cafés
                </h3>
                <ul className="mt-4 space-y-3 text-sm leading-relaxed text-[#8F8B84]">
                  <li>Fills quiet 2:30 PM – 6:30 PM tables with guaranteed prepaid yield.</li>
                  <li>Zero public coupon erosion of weekend dinner menu margins.</li>
                  <li>Single prepaid QR check-in keeps afternoon service effortless.</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          BAND 05: CLOSING INVITATION & SUBTLE FOOTER TELEMETRY
      ====================================================================== */}
      <footer className="border-t border-white/[0.08] bg-[#0D0D10]">
        <div className="mx-auto max-w-6xl px-4 py-24 text-center sm:px-6 sm:py-28">
          <p className="text-[11px] font-medium tracking-[0.24em] text-[#8F8B84] uppercase">
            Swiggy MysteryTable · Campus Edition
          </p>
          <h2 className="font-display mx-auto mt-4 max-w-3xl text-4xl leading-tight font-normal tracking-[-0.025em] text-[#F3F1EC] sm:text-6xl">
            Your afternoon table is{" "}
            <span className="text-[#E86A28] italic">already set.</span>
          </h2>
          <p className="mx-auto mt-5 max-w-lg text-sm leading-relaxed text-[#8F8B84]">
            Verify your campus email in seconds, share your room code, and arrive ready
            to dine.
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
            <Link
              href="/login"
              className="group inline-flex items-center gap-2 rounded-[4px] bg-[#E86A28] px-7 py-3 text-sm font-semibold text-[#0A0A0C] transition hover:bg-[#f27a38]"
            >
              <span>Reserve With Your Squad</span>
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
            <Link
              href="/lobby"
              className="inline-flex items-center rounded-[4px] border border-white/[0.14] px-6 py-3 text-sm font-medium text-[#F3F1EC] transition hover:border-white/[0.35]"
            >
              Open Existing Room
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
              <span>Opaque Campus Yield Dining</span>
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
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[4px] border border-white/[0.09] px-3 py-1 text-[11px] font-medium text-[#8F8B84] transition hover:border-white/[0.2] hover:text-[#F3F1EC]"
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
