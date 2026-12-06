import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type RouteId =
  | "overview"
  | "simulation"
  | "experiments"
  | "performance"
  | "concurrency"
  | "results"
  | "settings";

const ROUTE_IDS: RouteId[] = [
  "overview",
  "simulation",
  "experiments",
  "performance",
  "concurrency",
  "results",
  "settings",
];

export function isRouteId(value: string): value is RouteId {
  return (ROUTE_IDS as string[]).includes(value);
}

function parseHash(): RouteId {
  const raw = window.location.hash.replace(/^#\/?/, "").trim();
  return isRouteId(raw) ? raw : "overview";
}

interface RouterContextValue {
  route: RouteId;
  navigate: (route: RouteId) => void;
}

const RouterContext = createContext<RouterContextValue | null>(null);

export function RouterProvider({ children }: { children: ReactNode }) {
  const [route, setRoute] = useState<RouteId>(parseHash);

  useEffect(() => {
    const onHashChange = () => setRoute(parseHash());
    window.addEventListener("hashchange", onHashChange);
    if (!window.location.hash) {
      window.history.replaceState(null, "", "#/overview");
    }
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [route]);

  const navigate = useCallback((next: RouteId) => {
    const target = `#/${next}`;
    if (window.location.hash !== target) {
      window.location.hash = `/${next}`;
    }
    setRoute(next);
  }, []);

  const value = useMemo<RouterContextValue>(() => ({ route, navigate }), [route, navigate]);

  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
}

export function useRouter(): RouterContextValue {
  const context = useContext(RouterContext);
  if (!context) {
    throw new Error("useRouter must be used within RouterProvider");
  }
  return context;
}
