import { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Atom, X } from "lucide-react";
import { useRouter } from "../app/router";
import { BackendPill } from "../components/BackendPill";
import { NAV_GROUPS } from "./navConfig";
import { cn } from "../utils/cn";

interface MobileNavProps {
  open: boolean;
  onClose: () => void;
  onNavigate: () => void;
}

export function MobileNav({ open, onClose, onNavigate }: MobileNavProps) {
  const { route, navigate } = useRouter();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-[70] lg:hidden">
          <motion.button
            type="button"
            aria-label="Fermer la navigation"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-night-950/80 backdrop-blur-sm"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
            initial={{ x: -320 }}
            animate={{ x: 0 }}
            exit={{ x: -320 }}
            transition={{ type: "tween", duration: 0.22, ease: "easeOut" }}
            className="relative flex h-full w-[84%] max-w-[310px] flex-col border-r border-white/10 bg-[#060c16] shadow-2xl"
          >
            <div className="flex items-center justify-between px-4 py-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-cyan-400/25 bg-cyan-400/10 text-cyan-300">
                  <Atom className="h-4 w-4" aria-hidden />
                </span>
                <div>
                  <p className="text-sm font-semibold text-white">ParticulaX</p>
                  <p className="text-[10px] uppercase tracking-[0.16em] text-slate-500">Workspace</p>
                </div>
              </div>
              <button
                ref={closeRef}
                type="button"
                onClick={onClose}
                aria-label="Fermer la navigation"
                className="rounded-lg border border-white/10 p-1.5 text-slate-400 transition hover:bg-white/5 hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <nav aria-label="Navigation mobile" className="flex-1 overflow-y-auto scrollbar-slim px-3 pb-4">
              {NAV_GROUPS.map((group) => (
                <div key={group.id} className="mb-5 last:mb-0">
                  <p className="mono-label px-3 pb-2">{group.label}</p>
                  <ul className="space-y-0.5">
                    {group.items.map((item) => {
                      const active = item.id === route;
                      const Icon = item.icon;
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => {
                              navigate(item.id);
                              onNavigate();
                              onClose();
                            }}
                            aria-current={active ? "page" : undefined}
                            className={cn(
                              "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors",
                              active
                                ? "bg-cyan-400/[0.08] text-white"
                                : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-200",
                            )}
                          >
                            <Icon
                              className={cn("h-4 w-4", active ? "text-cyan-300" : "text-slate-500")}
                              aria-hidden
                            />
                            <span className="text-sm">{item.label}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </nav>

            <div className="border-t border-white/[0.06] p-4">
              <BackendPill className="w-full justify-start" />
              <p className="mt-3 font-mono text-[10px] text-slate-600">v0.1.0 · Java SE · React</p>
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
