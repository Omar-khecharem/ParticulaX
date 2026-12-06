import { Menu, Play } from "lucide-react";
import { useRouter } from "../app/router";
import { BackendPill } from "../components/BackendPill";
import { Button } from "../components/Button";
import { getNavGroup, getNavItem } from "./navConfig";

export function Topbar({ onOpenMenu }: { onOpenMenu: () => void }) {
  const { route, navigate } = useRouter();
  const item = getNavItem(route);
  const group = getNavGroup(route);

  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#050a13]/85 backdrop-blur-md">
      <div className="flex h-14 items-center gap-3 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Ouvrir la navigation"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-slate-300 transition hover:bg-white/[0.06] lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>

        <div className="min-w-0 flex-1">
          <p className="hidden text-[10px] font-mono uppercase tracking-[0.16em] text-slate-500 sm:block">
            {group.label}
          </p>
          <h1 className="truncate text-sm font-semibold tracking-tight text-slate-100">{item.label}</h1>
        </div>

        <BackendPill className="hidden sm:inline-flex" />

        <Button
          variant="primary"
          size="sm"
          leftIcon={<Play className="h-3.5 w-3.5" />}
          onClick={() => navigate("simulation")}
          className="hidden sm:inline-flex"
        >
          Nouvelle simulation
        </Button>
        <Button
          variant="primary"
          size="sm"
          onClick={() => navigate("simulation")}
          aria-label="Nouvelle simulation"
          className="sm:hidden"
        >
          <Play className="h-3.5 w-3.5" />
        </Button>
      </div>
    </header>
  );
}
