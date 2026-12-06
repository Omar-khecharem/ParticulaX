import { lazy, Suspense, type ReactNode } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { useSettings, SettingsProvider } from "../context/SettingsContext";
import { ToastProvider } from "../context/ToastContext";
import { BackendProvider } from "../context/BackendContext";
import { HistoryProvider } from "../context/HistoryContext";
import { RouterProvider, useRouter, type RouteId } from "./router";
import { AppLayout } from "../layouts/AppLayout";
import { Skeleton } from "../components/Skeleton";
import { OverviewPage } from "../pages/OverviewPage";

const LiveSimulationPage = lazy(() =>
  import("../pages/LiveSimulationPage").then((module) => ({ default: module.LiveSimulationPage })),
);
const ExperimentsPage = lazy(() =>
  import("../pages/ExperimentsPage").then((module) => ({ default: module.ExperimentsPage })),
);
const PerformanceLabPage = lazy(() =>
  import("../pages/PerformanceLabPage").then((module) => ({ default: module.PerformanceLabPage })),
);
const ConcurrencyLabPage = lazy(() =>
  import("../pages/ConcurrencyLabPage").then((module) => ({ default: module.ConcurrencyLabPage })),
);
const ResultsPage = lazy(() =>
  import("../pages/ResultsPage").then((module) => ({ default: module.ResultsPage })),
);
const SettingsPage = lazy(() =>
  import("../pages/SettingsPage").then((module) => ({ default: module.SettingsPage })),
);

function PageFallback() {
  return (
    <div className="page-stack" role="status" aria-live="polite">
      <span className="sr-only">Chargement de la page…</span>
      <div className="flex items-end justify-between gap-4 border-b border-white/[0.06] pb-5">
        <div className="w-full max-w-md space-y-2.5">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-7 w-72 max-w-full" />
          <Skeleton className="h-3.5 w-full" />
        </div>
        <Skeleton className="hidden h-8 w-28 sm:block" />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-60" />
        <Skeleton className="h-60" />
      </div>
    </div>
  );
}

function renderPage(route: RouteId): ReactNode {
  switch (route) {
    case "overview":
      return <OverviewPage />;
    case "simulation":
      return <LiveSimulationPage />;
    case "experiments":
      return <ExperimentsPage />;
    case "performance":
      return <PerformanceLabPage />;
    case "concurrency":
      return <ConcurrencyLabPage />;
    case "results":
      return <ResultsPage />;
    case "settings":
      return <SettingsPage />;
    default:
      return <OverviewPage />;
  }
}

function Workspace() {
  const { settings } = useSettings();
  const { route } = useRouter();

  return (
    <MotionConfig reducedMotion={settings.reduceMotion ? "always" : "user"}>
      <AppLayout>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={route}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
          >
            <Suspense fallback={<PageFallback />}>{renderPage(route)}</Suspense>
          </motion.div>
        </AnimatePresence>
      </AppLayout>
    </MotionConfig>
  );
}

export function App() {
  return (
    <SettingsProvider>
      <ToastProvider>
        <BackendProvider>
          <HistoryProvider>
            <RouterProvider>
              <Workspace />
            </RouterProvider>
          </HistoryProvider>
        </BackendProvider>
      </ToastProvider>
    </SettingsProvider>
  );
}
