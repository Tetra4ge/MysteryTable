import { getSupabaseBrowserClient, isSupabaseBrowserConfigured } from "@/lib/supabaseClient";
import type {
  CancelDineCashResponse,
  CheckInVerifyResponse,
  HealthResponse,
  LockPassResponse,
  McpTraceBundle,
  ReRollResponse,
  RevealStatusResponse,
  SquadStateOut,
  StudentProfile,
} from "@/types/squad";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000"
).replace(/\/$/, "");

export class ApiError extends Error {
  status: number;
  code: string;
  suggestions?: string[];

  constructor(message: string, status: number, code = "API_ERROR", suggestions?: string[]) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.suggestions = suggestions;
  }
}

async function resolveAccessToken(): Promise<string | null> {
  if (typeof window === "undefined" || !isSupabaseBrowserConfigured()) {
    return null;
  }
  try {
    const supabase = getSupabaseBrowserClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    return session?.access_token ?? null;
  } catch {
    return null;
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { requireAuth?: boolean; timeoutMs?: number } = {}
): Promise<T> {
  const { requireAuth = false, timeoutMs = 8000, headers, ...rest } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const requestHeaders = new Headers(headers);
    if (!requestHeaders.has("Content-Type") && rest.body) {
      requestHeaders.set("Content-Type", "application/json");
    }

    if (requireAuth) {
      const token = await resolveAccessToken();
      if (!token) {
        throw new ApiError("Authentication required.", 401, "UNAUTHENTICATED");
      }
      requestHeaders.set("Authorization", `Bearer ${token}`);
    }

    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...rest,
      headers: requestHeaders,
      cache: "no-store",
      signal: controller.signal,
    });

    const contentType = response.headers.get("content-type") ?? "";
    const payload = contentType.includes("application/json")
      ? await response.json()
      : null;

    if (!response.ok) {
      const errCode = payload?.error?.code ?? "HTTP_ERROR";
      const errMessage =
        payload?.error?.message ?? `Request failed with HTTP ${response.status}`;
      const suggestions = Array.isArray(payload?.error?.suggestions)
        ? (payload.error.suggestions as string[])
        : undefined;
      throw new ApiError(errMessage, response.status, errCode, suggestions);
    }

    return payload as T;
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ApiError("Backend request timed out.", 504, "REQUEST_TIMEOUT");
    }
    throw new ApiError(
      err instanceof Error ? err.message : "Failed to reach backend API.",
      503,
      "NETWORK_ERROR"
    );
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchHealth(): Promise<HealthResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const response = await fetch(`${API_BASE_URL}/health`, {
      cache: "no-store",
      signal: controller.signal,
    });

    const body = (await response.json()) as HealthResponse;
    if (!response.ok && body?.checks) {
      return body;
    }
    if (!response.ok) {
      throw new ApiError(`Health check returned HTTP ${response.status}`, response.status);
    }
    return body;
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }
    throw new ApiError(
      err instanceof Error ? err.message : "FastAPI backend unreachable.",
      503,
      "BACKEND_UNREACHABLE"
    );
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchCurrentStudent(): Promise<StudentProfile> {
  return apiFetch<StudentProfile>("/auth/me", { requireAuth: true });
}

export async function updateMyCampus(campusId: string): Promise<StudentProfile> {
  return apiFetch<StudentProfile>("/auth/me", {
    method: "PATCH",
    body: JSON.stringify({ campus_id: campusId }),
    requireAuth: true,
  });
}

export async function updateMyProfile(payload: {
  campus_id?: string;
  display_name?: string;
}): Promise<StudentProfile> {
  return apiFetch<StudentProfile>("/auth/me", {
    method: "PATCH",
    body: JSON.stringify(payload),
    requireAuth: true,
  });
}

export async function fetchSquadState(roomCode: string): Promise<SquadStateOut> {
  return apiFetch<SquadStateOut>(`/api/squads/${encodeURIComponent(roomCode)}`, {
    requireAuth: true,
    timeoutMs: 10000,
  });
}

export interface MatchRetryOptions {
  radius_km?: number;
  upgrade_tier_inr?: 299 | 399;
}

export async function triggerYieldMatch(
  roomCode: string,
  options: MatchRetryOptions = {}
): Promise<SquadStateOut> {
  return apiFetch<SquadStateOut>(`/api/squads/${encodeURIComponent(roomCode)}/match`, {
    method: "POST",
    body: JSON.stringify(options),
    requireAuth: true,
    timeoutMs: 25000,
  });
}

export const matchMysteryTable = triggerYieldMatch;

export async function lockSquadPass(
  roomCode: string,
  paymentMethod: "SWIGGY_UPI" | "SIMULATED_UPI" = "SIMULATED_UPI"
): Promise<LockPassResponse> {
  return apiFetch<LockPassResponse>(`/api/squads/${encodeURIComponent(roomCode)}/lock-pass`, {
    method: "POST",
    body: JSON.stringify({ payment_method: paymentMethod }),
    requireAuth: true,
    timeoutMs: 10000,
  });
}

export async function rerollMysteryMatch(roomCode: string): Promise<ReRollResponse> {
  return apiFetch<ReRollResponse>(`/api/squads/${encodeURIComponent(roomCode)}/reroll`, {
    method: "POST",
    requireAuth: true,
    timeoutMs: 25000,
  });
}

export async function resizeSquadToPaid(roomCode: string): Promise<LockPassResponse> {
  return apiFetch<LockPassResponse>(`/api/squads/${encodeURIComponent(roomCode)}/resize`, {
    method: "POST",
    requireAuth: true,
    timeoutMs: 10000,
  });
}

export async function releaseSquadHold(roomCode: string): Promise<void> {
  await apiFetch<void>(`/api/squads/${encodeURIComponent(roomCode)}/release`, {
    method: "POST",
    requireAuth: true,
    timeoutMs: 10000,
  });
}

export async function cancelToDineCash(roomCode: string): Promise<CancelDineCashResponse> {
  return apiFetch<CancelDineCashResponse>(`/api/squads/${encodeURIComponent(roomCode)}/cancel`, {
    method: "POST",
    requireAuth: true,
    timeoutMs: 10000,
  });
}

export async function fetchRevealStatus(roomCode: string): Promise<RevealStatusResponse> {
  return apiFetch<RevealStatusResponse>(`/api/reveals/${encodeURIComponent(roomCode)}/status`, {
    requireAuth: true,
    timeoutMs: 15000,
  });
}

export async function triggerDemoFastForward(roomCode: string): Promise<RevealStatusResponse> {
  return apiFetch<RevealStatusResponse>(
    `/api/reveals/${encodeURIComponent(roomCode)}/demo-fast-forward`,
    {
      method: "POST",
      requireAuth: true,
      timeoutMs: 25000,
    }
  );
}

export async function fetchMcpTrace(roomCode: string): Promise<McpTraceBundle> {
  return apiFetch<McpTraceBundle>(`/api/mcp-trace/${encodeURIComponent(roomCode)}`, {
    requireAuth: true,
    timeoutMs: 10000,
  });
}

export async function verifyCheckInQr(
  roomCode: string,
  qrPayload: string
): Promise<CheckInVerifyResponse> {
  return apiFetch<CheckInVerifyResponse>(
    `/api/reveals/${encodeURIComponent(roomCode)}/check-in`,
    {
      method: "POST",
      body: JSON.stringify({ qr_payload: qrPayload }),
      requireAuth: true,
      timeoutMs: 10000,
    }
  );
}
