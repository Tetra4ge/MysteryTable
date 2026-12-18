"use client";

import { useState } from "react";
import type { McpTraceLog } from "@/types/squad";

export function ToolCallStepCard({ step }: { step: McpTraceLog }) {
  const [open, setOpen] = useState(false);
  const isScenes = step.mcp_server === "swiggy-scenes";

  return (
    <li data-testid="mcp-trace-step" className="rounded-[4px] border border-white/[0.1] bg-[#101013]">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full cursor-pointer flex-wrap items-center gap-2 px-3 py-2.5 text-left text-xs"
      >
        <span className="font-mono text-[#6E6B65]">#{step.step_index}</span>
        <span
          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
            isScenes ? "bg-[#7C3AED]/20 text-[#C4B5FD]" : "bg-[#FC8019]/20 text-[#FDBA74]"
          }`}
        >
          {isScenes ? "Scenes MCP" : "Dineout MCP"}
        </span>
        <span className="font-mono text-[#F3F1EC]">{step.tool_name}</span>
        <span className="ml-auto text-[#8F8B84] tabular-nums">{step.latency_ms} ms</span>
        <span className={step.is_cached_replay ? "font-semibold text-amber-300" : "font-semibold text-emerald-300"}>
          {step.is_cached_replay ? "REPLAY" : "LIVE"}
        </span>
      </button>

      {open && (
        <div className="space-y-2 border-t border-white/[0.08] p-3">
          {(
            [
              ["Request", step.request_payload],
              ["Response", step.response_payload],
            ] as const
          ).map(([label, payload]) => (
            <div key={label}>
              <div className="flex items-center justify-between text-[10px] tracking-[0.14em] text-[#8F8B84] uppercase">
                {label}
                <button
                  type="button"
                  onClick={() => void navigator.clipboard.writeText(JSON.stringify(payload, null, 2))}
                  className="cursor-pointer hover:text-[#F3F1EC]"
                >
                  Copy JSON
                </button>
              </div>
              <pre
                data-lenis-prevent
                className="mt-1 max-h-56 overflow-auto rounded-[4px] bg-[#0A0A0C] p-2 text-[11px] text-[#D6D2CA]"
              >
                {JSON.stringify(payload, null, 2)}
              </pre>
            </div>
          ))}
        </div>
      )}
    </li>
  );
}
