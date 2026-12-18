"use client";

import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import type { RevealedPass } from "@/types/squad";

export function QrRedemptionPass({ pass, roomCode }: { pass: RevealedPass; roomCode: string }) {
  const [copied, setCopied] = useState(false);
  const payload = pass.qr_payload ?? "";
  if (!payload) return null;

  async function copyCode() {
    await navigator.clipboard.writeText(payload);
    setCopied(true);
  }

  return (
    <div data-testid="qr-redemption-pass" className="flex flex-wrap items-center gap-5">
      <div className="rounded-[8px] bg-white p-3">
        <QRCodeSVG value={payload} size={148} level="M" />
      </div>

      <div className="space-y-1.5 text-xs text-[#D6D2CA]">
        <span className="inline-block rounded-[4px] border border-emerald-500/40 bg-emerald-500/10 px-2 py-1 text-[10px] font-semibold tracking-[0.14em] text-emerald-300">
          PAID IN FULL • ₹0 DUE AT TABLE
        </span>
        <p className="font-semibold text-[#F3F1EC]">
          {roomCode} • {pass.veg_count + pass.non_veg_count} Friends
        </p>
        <p>
          {pass.veg_count} Veg • {pass.non_veg_count} Non-Veg • ₹{pass.paid_per_head_inr}/head
        </p>
        <p className="font-mono text-[11px] text-[#6E6B65]">sig_{pass.qr_signature}</p>
        <button
          type="button"
          onClick={() => void copyCode()}
          className="cursor-pointer rounded-[4px] border border-white/[0.14] px-3 py-1.5 text-[11px] font-semibold text-[#F3F1EC] hover:border-[#E86A28]"
        >
          {copied ? "Copied" : "Copy Check-In Code"}
        </button>
      </div>
    </div>
  );
}
