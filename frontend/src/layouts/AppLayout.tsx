import type { ReactNode } from "react";
import { Atom, CircuitBoard, Terminal } from "lucide-react";
import { StatusBadge } from "../components/StatusBadge";

interface AppLayoutProps {
  children: ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="pointer-events-none absolute inset-0 grid-overlay opacity-[0.05]" />
      <div className="relative z-10 flex min-h-screen flex-col">
        <header className="border-b border-white/5 bg-slate-950/40 backdrop-blur-xl">
          <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-6 py-5">
            <a href="/" className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-400/30 bg-cyan-400/10 text-cyan-300 shadow-glow">
                <Atom className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold tracking-wide text-white">ParticulaX</p>
                <p className="text-xs text-slate-400">Simulation de particules et concurrence</p>
              </div>
            </a>
            <div className="flex items-center gap-3">
              <StatusBadge tone="neutral">Phase 1 · Fondations</StatusBadge>
              <span className="hidden items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-300 sm:inline-flex">
                <Terminal className="h-3.5 w-3.5 text-cyan-300" />
                v0.1.0
              </span>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-6 pb-20">{children}</main>

        <footer className="border-t border-white/5 bg-slate-950/40">
          <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-6 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
            <span className="inline-flex items-center gap-2">
              <CircuitBoard className="h-4 w-4 text-cyan-400/70" />
              Java SE · React · Vite · Tailwind
            </span>
            <span>ParticulaX · 2 000 particules · 100 pas · graine 42</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
