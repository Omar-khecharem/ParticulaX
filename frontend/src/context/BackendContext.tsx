import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { getHealth } from "../services/api";
import type { HealthResponse } from "../types/api";
import { useSettings } from "./SettingsContext";

export type BackendStatus = "loading" | "online" | "offline";

interface BackendState {
  status: BackendStatus;
  data: HealthResponse | null;
  error: string | null;
  lastChecked: number | null;
}

interface BackendContextValue extends BackendState {
  refresh: () => void;
}

const BackendContext = createContext<BackendContextValue | null>(null);

export function BackendProvider({ children }: { children: ReactNode }) {
  const { settings } = useSettings();
  const [state, setState] = useState<BackendState>({
    status: "loading",
    data: null,
    error: null,
    lastChecked: null,
  });
  const [nonce, setNonce] = useState(0);

  const refresh = useCallback(() => {
    setNonce((value) => value + 1);
  }, []);

  useEffect(() => {
    let active = true;
    let controller = new AbortController();

    const check = async () => {
      controller.abort();
      controller = new AbortController();
      try {
        const data = await getHealth(controller.signal);
        if (!active) return;
        setState({ status: "online", data, error: null, lastChecked: Date.now() });
      } catch (error: unknown) {
        if (!active || controller.signal.aborted) return;
        setState({
          status: "offline",
          data: null,
          error: error instanceof Error ? error.message : "Backend injoignable",
          lastChecked: Date.now(),
        });
      }
    };

    void check();
    const timer = window.setInterval(() => void check(), Math.max(5, settings.healthPollSeconds) * 1000);
    return () => {
      active = false;
      window.clearInterval(timer);
      controller.abort();
    };
  }, [settings.healthPollSeconds, nonce]);

  const value = useMemo<BackendContextValue>(
    () => ({ ...state, refresh }),
    [state, refresh],
  );

  return <BackendContext.Provider value={value}>{children}</BackendContext.Provider>;
}

export function useBackend(): BackendContextValue {
  const context = useContext(BackendContext);
  if (!context) {
    throw new Error("useBackend must be used within BackendProvider");
  }
  return context;
}
