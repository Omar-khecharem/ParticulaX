import type {
  BenchmarkResults,
  BenchmarkStartRequest,
  BenchmarkStatus,
  HealthResponse,
  SimulationResults,
  SimulationSnapshot,
  SimulationStartRequest,
  SimulationStatus,
  ValidationReport,
} from "../types/api";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "/api";

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status: number, code = "unknown_error") {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

async function toApiError(response: Response): Promise<ApiError> {
  let code = "http_error";
  let message = `Requête refusée (${response.status})`;
  try {
    const body = (await response.json()) as { error?: { code?: string; message?: string } };
    if (body?.error?.message) {
      message = body.error.message;
      code = body.error.code ?? code;
    }
  } catch {
    // keep default message
  }
  return new ApiError(message, response.status, code);
}

async function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  const hasBody = init?.body !== undefined && init?.body !== null;
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: {
        Accept: "application/json",
        ...(hasBody ? { "Content-Type": "application/json" } : {}),
        ...(init?.headers ?? {}),
      },
    });
  } catch {
    throw new ApiError(
      "Backend injoignable. Vérifiez que le serveur Java est démarré sur le port 8080.",
      0,
      "network_error",
    );
  }
  return response;
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await apiFetch(path, init);
  if (!response.ok) {
    throw await toApiError(response);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = window.setTimeout(() => {
      cleanup();
      resolve();
    }, ms);
    const onAbort = () => {
      cleanup();
      reject(new DOMException("Aborted", "AbortError"));
    };
    const cleanup = () => {
      window.clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export function getHealth(signal?: AbortSignal): Promise<HealthResponse> {
  return requestJson<HealthResponse>("/health", { signal });
}

export function startSimulation(payload: SimulationStartRequest): Promise<SimulationStatus> {
  return requestJson<SimulationStatus>("/simulation/start", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function getSimulationStatus(id: string): Promise<SimulationStatus> {
  return requestJson<SimulationStatus>(`/simulation/${id}`);
}

export function getSimulationResults(id: string): Promise<SimulationResults> {
  return requestJson<SimulationResults>(`/simulation/${id}/results`);
}

export async function getSimulationSnapshot(id: string): Promise<SimulationSnapshot | null> {
  const response = await apiFetch(`/simulation/${id}/snapshot`);
  if (response.status === 202 || response.status === 404) {
    return null;
  }
  if (!response.ok) {
    return null;
  }
  return (await response.json()) as SimulationSnapshot;
}

export function startBenchmark(payload: BenchmarkStartRequest): Promise<BenchmarkStatus> {
  return requestJson<BenchmarkStatus>("/benchmark/run", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function getBenchmarkStatus(id: string): Promise<BenchmarkStatus> {
  return requestJson<BenchmarkStatus>(`/benchmark/${id}`);
}

export function getBenchmarkResults(id: string): Promise<BenchmarkResults> {
  return requestJson<BenchmarkResults>(`/benchmark/${id}/results`);
}

export async function getValidation(id: string): Promise<ValidationReport | null> {
  try {
    const response = await apiFetch(`/validation/${id}`);
    if (response.status === 202 || response.status === 404 || response.status === 409) {
      return null;
    }
    if (!response.ok) {
      return null;
    }
    return (await response.json()) as ValidationReport;
  } catch {
    return null;
  }
}

interface WaitOptions {
  signal?: AbortSignal;
  intervalMs?: number;
  onStatus?: (status: SimulationStatus) => void;
  onSnapshot?: (snapshot: SimulationSnapshot) => void;
}

export async function waitForSimulation(
  id: string,
  options: WaitOptions = {},
): Promise<SimulationResults> {
  const interval = options.intervalMs ?? 200;
  for (;;) {
    if (options.signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }
    const status = await getSimulationStatus(id);
    options.onStatus?.(status);
    if (options.onSnapshot && status.status === "running") {
      try {
        const snapshot = await getSimulationSnapshot(id);
        if (snapshot) {
          options.onSnapshot(snapshot);
        }
      } catch {
        // snapshot polling must never interrupt the simulation tracking
      }
    }
    if (status.status === "completed") {
      return getSimulationResults(id);
    }
    if (status.status === "failed" || status.status === "cancelled") {
      throw new ApiError(status.error ?? "La simulation a échoué.", 409, status.status);
    }
    await delay(interval, options.signal);
  }
}

interface BenchmarkWaitOptions {
  signal?: AbortSignal;
  intervalMs?: number;
  onStatus?: (status: BenchmarkStatus) => void;
}

export async function waitForBenchmark(
  id: string,
  options: BenchmarkWaitOptions = {},
): Promise<BenchmarkResults> {
  const interval = options.intervalMs ?? 400;
  for (;;) {
    if (options.signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }
    const status = await getBenchmarkStatus(id);
    options.onStatus?.(status);
    if (status.status === "completed") {
      return getBenchmarkResults(id);
    }
    if (status.status === "failed" || status.status === "cancelled") {
      throw new ApiError(status.error ?? "Le benchmark a échoué.", 409, status.status);
    }
    await delay(interval, options.signal);
  }
}

export { API_BASE_URL };
