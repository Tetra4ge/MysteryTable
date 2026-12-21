"use client";

import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Check, Loader2, ShieldAlert, ShieldCheck, X } from "lucide-react";
import { ApiError, verifyCheckInQr } from "@/lib/apiClient";
import type { CheckInVerifyResponse, RevealedPass } from "@/types/squad";

interface QrRedemptionPassProps {
  pass: RevealedPass;
  roomCode: string;
  isCheckedIn?: boolean;
  onCheckedIn?: (result: CheckInVerifyResponse) => void;
}

export function QrRedemptionPass({
  pass,
  roomCode,
  isCheckedIn = false,
  onCheckedIn,
}: QrRedemptionPassProps) {
  const [copied, setCopied] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [verifyResult, setVerifyResult] = useState<CheckInVerifyResponse | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const payload = pass.qr_payload ?? "";
  if (!payload) return null;

  async function copyCode() {
    await navigator.clipboard.writeText(payload);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  async function runCheckIn(candidate: string) {
    setVerifying(true);
    setVerifyError(null);
    setVerifyResult(null);
    try {
      const res = await verifyCheckInQr(roomCode, candidate);
      setVerifyResult(res);
      onCheckedIn?.(res);
    } catch (err) {
      setVerifyError(
        err instanceof ApiError ? err.message : "Could not verify QR code."
      );
    } finally {
      setVerifying(false);
    }
  }

  const tamperedPayload =
    payload.slice(0, -1) + (payload.endsWith("0") ? "1" : "0");

  return (
    <div data-testid="qr-redemption-pass" className="space-y-4">
      <div className="flex flex-wrap items-center gap-5">
        <div className="rounded-[4px] bg-[#F3F1EC] p-3">
          <QRCodeSVG value={payload} size={140} level="M" bgColor="#F3F1EC" fgColor="#0A0A0C" />
        </div>

        <div className="space-y-2 text-xs text-[#D6D2CA]">
          <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-white/[0.14] bg-[#0A0A0C] px-2.5 py-1 text-[10px] font-semibold tracking-[0.14em] text-[#F3F1EC]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#E86A28]" />
            {isCheckedIn ? "CHECKED IN • TABLE CONFIRMED" : "PAID IN FULL • ₹0 DUE AT TABLE"}
          </span>
          <p className="text-sm font-semibold text-[#F3F1EC]">
            {roomCode} · {pass.veg_count + pass.non_veg_count} Friends
          </p>
          <p className="text-[#8F8B84] tabular-nums">
            {pass.veg_count} Veg · {pass.non_veg_count} Non-Veg · ₹{pass.paid_per_head_inr}/head
          </p>
          <p className="font-mono text-[11px] text-[#6E6B65]">sig_{pass.qr_signature}</p>
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => void copyCode()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[4px] border border-white/[0.14] px-3 py-1.5 text-[11px] font-medium text-[#F3F1EC] transition hover:border-white/[0.32]"
            >
              {copied && <Check className="h-3 w-3 text-[#E86A28]" />}
              {copied ? "Copied" : "Copy Check-In Code"}
            </button>

            <button
              type="button"
              data-testid="toggle-host-checkin-btn"
              onClick={() => setVerifyOpen((prev) => !prev)}
              className="cursor-pointer rounded-[4px] border border-white/[0.1] bg-[#0A0A0C] px-3 py-1.5 text-[11px] font-medium text-[#8F8B84] transition hover:border-white/[0.25] hover:text-[#F3F1EC]"
            >
              {verifyOpen ? "Hide Host Scan" : "Café Host Check-In"}
            </button>
          </div>
        </div>
      </div>

      {verifyOpen && (
        <div
          data-testid="host-checkin-panel"
          className="space-y-3 rounded-[4px] border border-white/[0.1] bg-[#0A0A0C] p-4 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-semibold tracking-[0.18em] text-[#8F8B84] uppercase">
                Café Host Scanner · HMAC Signature Check
              </p>
              <p className="mt-0.5 text-[11px] text-[#6E6B65]">
                Verify the signed QR payload server-side or test rejection of a modified code.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setVerifyOpen(false)}
              aria-label="Close host check-in panel"
              className="cursor-pointer text-[#6E6B65] hover:text-[#F3F1EC]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="verify-valid-qr-btn"
              disabled={verifying}
              onClick={() => void runCheckIn(payload)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[4px] bg-[#E86A28] px-3.5 py-1.5 text-[11px] font-semibold text-[#0A0A0C] transition hover:bg-[#f27a38] disabled:opacity-60"
            >
              {verifying && <Loader2 className="h-3 w-3 animate-spin" />}
              {isCheckedIn ? "Re-verify Pass" : "Simulate Valid Scan"}
            </button>

            <button
              type="button"
              data-testid="verify-tampered-qr-btn"
              disabled={verifying}
              onClick={() => void runCheckIn(tamperedPayload)}
              className="cursor-pointer rounded-[4px] border border-white/[0.12] px-3 py-1.5 text-[11px] font-medium text-[#D6D2CA] transition hover:border-rose-400/50 hover:text-rose-200 disabled:opacity-60"
            >
              Test Tampered QR
            </button>
          </div>

          {verifyResult && (
            <div
              data-testid="checkin-verify-success"
              className="flex items-start gap-2 rounded-[4px] border border-white/[0.14] bg-[#141417] p-3 text-[#F3F1EC]"
            >
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#E86A28]" />
              <span>{verifyResult.message}</span>
            </div>
          )}

          {verifyError && (
            <div
              role="alert"
              data-testid="checkin-verify-error"
              className="flex items-start gap-2 rounded-[4px] border border-rose-400/35 bg-[#171012] p-3 text-rose-200"
            >
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{verifyError}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
