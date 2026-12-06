import { useRef, useState, type ReactNode } from "react";
import { useSettings } from "../context/SettingsContext";
import { Sidebar } from "../navigation/Sidebar";
import { Topbar } from "../navigation/Topbar";
import { MobileNav } from "../navigation/MobileNav";

function AppFooter() {
  const { settings } = useSettings();
  const defaults = settings.defaults;
  return (
    <footer className="border-t border-white/[0.06] px-4 py-4 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-[1560px] flex-col gap-1.5 font-mono text-[10px] text-slate-600 sm:flex-row sm:items-center sm:justify-between">
        <span>ParticulaX · moteur Java SE</span>
        <span>
          N={defaults.particleCount} · {defaults.steps} pas · graine {defaults.seed}
        </span>
        <span>Le calcul et les mesures restent côté Java</span>
      </div>
    </footer>
  );
}

export function AppLayout({ children }: { children: ReactNode }) {
  const { settings } = useSettings();
  const [menuOpen, setMenuOpen] = useState(false);
  const mainRef = useRef<HTMLElement | null>(null);

  return (
    <div className="relative min-h-screen">
      {settings.showGrid ? (
        <div
          aria-hidden
          className="pointer-events-none fixed inset-0 z-0 workspace-grid opacity-70"
        />
      ) : null}

      <a
        href="#main"
        onClick={(event) => {
          event.preventDefault();
          mainRef.current?.focus();
        }}
        className="skip-link"
      >
        Aller au contenu
      </a>

      <div className="relative z-10 flex min-h-screen">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar onOpenMenu={() => setMenuOpen(true)} />
          <main id="main" ref={mainRef} tabIndex={-1} className="flex-1 focus:outline-none">
            <div className="mx-auto w-full max-w-[1560px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
              {children}
            </div>
          </main>
          <AppFooter />
        </div>
      </div>

      <MobileNav open={menuOpen} onClose={() => setMenuOpen(false)} onNavigate={() => setMenuOpen(false)} />
    </div>
  );
}
