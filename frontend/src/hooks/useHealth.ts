import { useCallback, useEffect, useState } from "react";
import { getHealth } from "../services/api";
import type { HealthResponse } from "../types/api";

export type HealthStatus = "loading" | "online" | "offline";

interface HealthState {
  status: HealthStatus;
  data: HealthResponse | null;
  error: string | null;
}

const initialState: HealthState = {
  status: "loading",
  data: null,
  error: null,
};

export function useHealth() {
  const [state, setState] = useState<HealthState>(initialState);
  const [refreshToken, setRefreshToken] = useState(0);

  const refresh = useCallback(() => {
    setRefreshToken((token) => token + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setState((current) => ({ ...current, status: "loading", error: null }));

    getHealth(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setState({ status: "online", data, error: null });
        }
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) {
          return;
        }
        setState({
          status: "offline",
          data: null,
          error: error instanceof Error ? error.message : "Unknown error",
        });
      });

    return () => controller.abort();
  }, [refreshToken]);

  return { ...state, refresh };
}
