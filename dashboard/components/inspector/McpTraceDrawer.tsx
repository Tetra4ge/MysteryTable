"use client";

import { useEffect, useState } from "react";
import { fetchMcpTrace } from "@/lib/apiClient";
import type { McpTraceBundle } from "@/types/squad";
import { ToolCallStepCard } from "./ToolCallStepCard";

const STAGES = [
  "search_restaurants_dineout",
  "get_restaurant_details",
  "get_available_slots",
  "discover_events",
];
const POLL_MS = 2500;

export function McpTraceDrawer({ roomCode, onClose }: { roomCode: string; onClose: () => void }) {
  const [bundle, setBundle] = useState<McpTraceBundle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<"calls" | "diff">("calls");

  // Poll while open so calls appear as the backend records them.
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;

    async function load() {
      try {
        const next = await fetchMcpTrace(roomCode);
        if (!cancelled) {
          setBundle(next);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Unable to load traces.");
      }
      if (!cancelled) timer = setTimeout(load, POLL_MS);
    }

    void load();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [roomCode]);

  const seen = new Set(bundle?.steps.map((step) => step.tool_name));
  const diff = bundle?.redaction_diff;

  return (
    <aside
      data-testid="mcp-trace-drawer"
      data-lenis-prevent
      className="fixed inset-0 z-[1100] space-y-4 overflow-y-auto bg-[#0A0A0C] p-4 lg:sticky lg:inset-auto lg:top-4 lg:z-auto lg:max-h-[calc(100vh-2rem)] lg:rounded-[4px] lg:border lg:border-white/[0.1]"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl text-[#F3F1EC]">Under the Hood: Swiggy MCP Agent</h2>
          <p className="text-[11px] text-amber-300">
            Developer / Judge Inspector — hidden from students in production
          </p>
        </div>
        <button type="button" onClick={onClose} className="cursor-pointer text-xs text-[#8F8B84] hover:text-[#F3F1EC]">
          Close
        </button>
      </div>

      <p data-testid="mcp-trace-summary" className="text-xs text-[#D6D2CA] tabular-nums">
        {bundle?.total_calls ?? 0} Tool Calls · {bundle?.total_latency_ms ?? 0} ms · Live{" "}
        {bundle?.live_calls_count ?? 0} / Replay {bundle?.replay_calls_count ?? 0}
      </p>

      <ul className="flex flex-wrap gap-1.5">
        {STAGES.map((stage) => (
          <li
            key={stage}
            className={`rounded-full border px-2 py-0.5 font-mono text-[10px] ${
              seen.has(stage) ? "border-emerald-500/50 text-emerald-300" : "border-white/[0.1] text-[#6E6B65]"
            }`}
          >
            {stage}
          </li>
        ))}
      </ul>

      <div className="flex gap-2 text-xs">
        {(
          [
            ["calls", "Live Tool Calls"],
            ["diff", "Zero-Spoiler Redaction Diff"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            data-testid={`trace-tab-${key}`}
            onClick={() => setTab(key)}
            className={`cursor-pointer rounded-[4px] border px-3 py-1.5 ${
              tab === key ? "border-[#F3F1EC] text-[#F3F1EC]" : "border-white/[0.1] text-[#8F8B84]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}

      {tab === "calls" ? (
        <ol className="space-y-2">
          {bundle?.steps.map((step) => <ToolCallStepCard key={step.trace_id} step={step} />)}
        </ol>
      ) : (
        <div data-testid="redaction-diff-panel" className="grid gap-3 text-xs sm:grid-cols-2">
          {diff ? (
            <>
              <div className="rounded-[4px] border border-white/[0.1] p-3">
                <h3 className="mb-2 font-semibold text-rose-300">
                  Sealed{diff.is_revealed ? " (now unveiled)" : ""}
                </h3>
                <ul className="space-y-1 font-mono text-[11px] text-[#8F8B84]">
                  {diff.sealed_fields.map((field) => (
                    <li key={field}>{field}</li>
                  ))}
                </ul>
                <p className="mt-2 break-all font-mono text-[11px] text-[#6E6B65]">{diff.mystery_token}</p>
              </div>
              <div className="rounded-[4px] border border-white/[0.1] p-3">
                <h3 className="mb-2 font-semibold text-emerald-300">Sent to students</h3>
                <ul className="space-y-1.5 text-[#D6D2CA]">
                  {diff.exposed_student_clues.map((clue) => (
                    <li key={clue}>{clue}</li>
                  ))}
                </ul>
                <p className="mt-2 text-[#8F8B84]">Map zone: {diff.blurred_radius_meters} m radius</p>
              </div>
            </>
          ) : (
            <p className="text-[#8F8B84]">Run a match to see what gets sealed.</p>
          )}
        </div>
      )}
    </aside>
  );
}
