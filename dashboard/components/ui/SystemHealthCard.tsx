"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Server, Database, Cpu } from "lucide-react";
import { fetchHealth } from "@/lib/apiClient";
import { LoadingPulse } from "@/components/ui/LoadingPulse";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { HealthResponse } from "@/types/squad";

export function SystemHealthCard() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadHealth = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchHealth();
      setHealth(data);
    } catch (err) {
      setHealth(null);
      setError(err instanceof Error ? err.message : "Unable to reach FastAPI /health");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void fetchHealth()
      .then((data) => {
        if (active) {
          setHealth(data);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setHealth(null);
          setError(
            err instanceof Error ? err.message : "Unable to reach FastAPI /health"
          );
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <section
      aria-label="Live System Connectivity"
      className="rounded-[4px] border border-white/[0.09] bg-[#101013] p-5"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-zinc-100">
            Live System Diagnostics
          </h2>
          <p className="text-xs text-zinc-400">
            Next.js Dashboard -&gt; FastAPI /health -&gt; Supabase PostgreSQL
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadHealth()}
          disabled={loading}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-[4px] border border-white/[0.1] bg-[#0A0A0C] px-3 py-1.5 text-xs font-medium text-[#D6D2CA] transition hover:border-white/[0.24] hover:text-[#F3F1EC] disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Re-check
        </button>
      </div>

      {loading && !health ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <LoadingPulse className="h-16" />
          <LoadingPulse className="h-16" />
          <LoadingPulse className="h-16" />
          <LoadingPulse className="h-16" />
        </div>
      ) : error ? (
        <div className="rounded-[4px] border border-rose-500/30 bg-rose-500/10 p-4">
          <div className="flex items-center justify-between gap-2">
            <StatusBadge variant="offline">FastAPI Unreachable</StatusBadge>
            <span className="text-xs text-rose-200/80">localhost:8000</span>
          </div>
          <p className="mt-2 text-xs text-rose-200/90">{error}</p>
        </div>
      ) : health ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-[4px] border border-white/[0.08] bg-[#0C0C0F] p-3.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400">
                <Server className="h-3.5 w-3.5 text-[#E86A28]" />
                FastAPI Service
              </span>
              <StatusBadge variant={health.status === "ok" ? "healthy" : "degraded"}>
                {health.status.toUpperCase()}
              </StatusBadge>
            </div>
            <p className="mt-2 font-mono text-xs text-zinc-300">
              {health.service} ({health.environment})
            </p>
          </div>

          <div className="rounded-[4px] border border-white/[0.08] bg-[#0C0C0F] p-3.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400">
                <Database className="h-3.5 w-3.5 text-emerald-400" />
                Supabase DB
              </span>
              <StatusBadge
                data-testid="system-health-badge"
                variant={
                  health.checks.supabase_db.status === "connected"
                    ? "healthy"
                    : "degraded"
                }
              >
                {health.checks.supabase_db.status}
              </StatusBadge>
            </div>
            <p className="mt-2 font-mono text-xs text-zinc-300">
              {typeof health.checks.supabase_db.latency_ms === "number"
                ? `squad_rooms probe: ${health.checks.supabase_db.latency_ms} ms`
                : health.checks.supabase_db.detail || "Pending connection"}
            </p>
          </div>

          <div className="rounded-[4px] border border-white/[0.08] bg-[#0C0C0F] p-3.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400">
                <Cpu className="h-3.5 w-3.5 text-violet-400" />
                Swiggy MCP
              </span>
              <StatusBadge
                variant={
                  health.checks.mcp_config.dineout_configured &&
                  health.checks.mcp_config.scenes_configured
                    ? "scenes"
                    : "neutral"
                }
              >
                {health.checks.mcp_config.transport}
              </StatusBadge>
            </div>
            <p className="mt-2 font-mono text-xs text-zinc-300">
              Dineout: {health.checks.mcp_config.dineout_configured ? "ready" : "unset"} |
              Scenes: {health.checks.mcp_config.scenes_configured ? "ready" : "unset"}
            </p>
          </div>

          <div className="rounded-[4px] border border-white/[0.08] bg-[#0C0C0F] p-3.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400">
                <Cpu className="h-3.5 w-3.5 text-[#8F8B84]" />
                Yield Synthesizer
              </span>
              <StatusBadge
                variant={health.checks.llm_config.configured ? "mystery" : "neutral"}
              >
                {health.checks.llm_config.configured ? "Configured" : "Fallback"}
              </StatusBadge>
            </div>
            <p className="mt-2 font-mono text-xs text-zinc-300">
              {health.checks.llm_config.model}
            </p>
          </div>
        </div>
      ) : null}
    </section>
  );
}
