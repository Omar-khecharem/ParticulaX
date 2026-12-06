import {
  Activity,
  Gauge,
  GitCompareArrows,
  History,
  LayoutDashboard,
  Settings2,
  Waypoints,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { RouteId } from "../app/router";

export interface NavItem {
  id: RouteId;
  label: string;
  description: string;
  icon: LucideIcon;
}

export interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    id: "workspace",
    label: "Espace de travail",
    items: [
      {
        id: "overview",
        label: "Vue d'ensemble",
        description: "État du moteur et activité récente",
        icon: LayoutDashboard,
      },
      {
        id: "simulation",
        label: "Simulation live",
        description: "Configurer et visualiser une exécution",
        icon: Activity,
      },
    ],
  },
  {
    id: "analysis",
    label: "Analyse",
    items: [
      {
        id: "experiments",
        label: "Expériences",
        description: "Comparer les stratégies de parallélisation",
        icon: GitCompareArrows,
      },
      {
        id: "performance",
        label: "Performance Lab",
        description: "Speedup, efficacité et temps réels",
        icon: Gauge,
      },
      {
        id: "concurrency",
        label: "Concurrency Lab",
        description: "Barrières et conditions de course",
        icon: Waypoints,
      },
    ],
  },
  {
    id: "data",
    label: "Données",
    items: [
      {
        id: "results",
        label: "Résultats & historique",
        description: "Exécutions réelles et rapports",
        icon: History,
      },
    ],
  },
  {
    id: "system",
    label: "Système",
    items: [
      {
        id: "settings",
        label: "Paramètres",
        description: "Affichage, valeurs par défaut, technique",
        icon: Settings2,
      },
    ],
  },
];

export const NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((group) => group.items);

export function getNavItem(route: RouteId): NavItem {
  return NAV_ITEMS.find((item) => item.id === route) ?? NAV_ITEMS[0];
}

export function getNavGroup(route: RouteId): NavGroup {
  return NAV_GROUPS.find((group) => group.items.some((item) => item.id === route)) ?? NAV_GROUPS[0];
}
