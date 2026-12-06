import { motion } from "framer-motion";
import {
  ArrowRight,
  BadgeCheck,
  Boxes,
  Braces,
  Cpu,
  FlaskConical,
  Gauge,
  GitBranch,
  Hash,
  Layers3,
  LineChart,
  LockKeyhole,
  Radio,
  ShieldCheck,
  Sparkles,
  Timer,
  Waves,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { ModuleCard } from "../components/ModuleCard";
import { Panel } from "../components/Panel";
import { HealthPanel } from "../features/health/HealthPanel";

interface ConfigurationItem {
  label: string;
  value: string;
  detail: string;
  icon: LucideIcon;
}

interface ModuleItem {
  name: string;
  description: string;
  state: string;
  icon: LucideIcon;
}

const configuration: ConfigurationItem[] = [
  { label: "Particules", value: "2 000", detail: "N fixe du sujet", icon: Boxes },
  { label: "Pas", value: "100", detail: "phases par itération", icon: Timer },
  { label: "Graine", value: "42", detail: "déterministe", icon: GitBranch },
  { label: "Barrières / pas", value: "2", detail: "lecture puis écriture", icon: ShieldCheck },
];

const modules: ModuleItem[] = [
  {
    name: "simulation",
    description:
      "Moteur de référence fourni : positions, vitesses, accélérations et deux phases physiques.",
    icon: Cpu,
    state: "Reference",
  },
  {
    name: "synchronization",
    description:
      "MonitorBarrier, LockBarrier et variante à sémaphores pour les rendez-vous entre workers.",
    icon: LockKeyhole,
    state: "A implementer",
  },
  {
    name: "counter",
    description:
      "Compteur de rencontres et démonstration de la condition de concurrence non sécurisée.",
    icon: Hash,
    state: "A implementer",
  },
  {
    name: "benchmark",
    description:
      "Exécution avec T = 1, 2 et 4 threads, répétitions et collecte des temps.",
    icon: Gauge,
    state: "A implementer",
  },
  {
    name: "validation",
    description:
      "Comparaison avec la référence et contrôles de reproductibilité à chaque exécution.",
    icon: BadgeCheck,
    state: "A implementer",
  },
  {
    name: "analysis",
    description:
      "Speedup, efficacité et lecture des limites réelles de la parallélisation.",
    icon: LineChart,
    state: "A implementer",
  },
  {
    name: "server",
    description:
      "API HTTP native du JDK pour exposer les expériences au frontend.",
    icon: Radio,
    state: "Base active",
  },
  {
    name: "dto",
    description:
      "Contrats de transfert JSON entre le backend Java et l'interface React.",
    icon: Braces,
    state: "Base active",
  },
];

const pipeline = [
  {
    step: "01",
    title: "computeAccelerations",
    text: "Chaque worker lit toutes les positions et écrit ses accélérations.",
  },
  {
    step: "02",
    title: "Barrière A",
    text: "Tous les workers ont terminé la lecture avant tout déplacement.",
  },
  {
    step: "03",
    title: "updatePositions",
    text: "Chaque worker met à jour les vitesses puis les positions de son bloc.",
  },
  {
    step: "04",
    title: "Barrière B",
    text: "Tous les workers ont terminé l'écriture avant le pas suivant.",
  },
];

const nextSteps = [
  "Exposer la simulation de référence via une route dédiée.",
  "Implémenter MonitorBarrier puis LockBarrier.",
  "Ajouter le compteur de rencontres sécurisé.",
  "Produire les courbes de speedup avec Recharts.",
];

export function DashboardPage() {
  return (
    <div className="pt-12">
      <section className="grid gap-10 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55 }}
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-400/10 px-3 py-1 text-xs font-medium text-cyan-200">
            <FlaskConical className="h-3.5 w-3.5" />
            Phase 1 · Base exécutable
          </span>
          <h1 className="mt-6 max-w-3xl text-balance text-4xl font-semibold tracking-tight text-white sm:text-5xl lg:text-6xl">
            Mesurer, comparer et expliquer la concurrence.
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-slate-400 sm:text-lg">
            ParticulaX réunit un moteur de simulation Java SE, des barrières de
            synchronisation et un tableau de bord React pour analyser les performances
            sans jamais déplacer la physique côté interface.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a
              href="#modules"
              className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-300"
            >
              Explorer les modules
              <ArrowRight className="h-4 w-4" />
            </a>
            <a
              href="#status"
              className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:border-cyan-400/30 hover:bg-white/10"
            >
              État du backend
            </a>
          </div>
        </motion.div>

        <motion.div
          id="status"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.12 }}
        >
          <HealthPanel />
        </motion.div>
      </section>

      <section className="mt-12 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {configuration.map(({ label, value, detail, icon: Icon }, index) => (
          <motion.div
            key={label}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.08 * index }}
          >
            <Panel className="group h-full transition duration-300 hover:-translate-y-0.5 hover:border-cyan-400/30 hover:bg-white/[0.06]">
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm text-slate-400">{label}</p>
                <Icon className="h-4 w-4 text-cyan-300/70 transition group-hover:text-cyan-200" />
              </div>
              <p className="mt-4 text-3xl font-semibold tracking-tight text-white">{value}</p>
              <p className="mt-1 text-xs text-slate-500">{detail}</p>
            </Panel>
          </motion.div>
        ))}
      </section>

      <section id="modules" className="mt-16 scroll-mt-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-cyan-300/80">
              <Layers3 className="h-3.5 w-3.5" />
              Architecture
            </p>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Modules prêts pour la phase scientifique
            </h2>
          </div>
          <p className="max-w-md text-sm text-slate-400">
            Les responsabilités sont séparées : le backend Java garde la physique, les
            mesures et la synchronisation ; React ne fait que présenter les contrats.
          </p>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {modules.map(({ name, description, state, icon }) => (
            <ModuleCard
              key={name}
              name={name}
              description={description}
              state={state}
              icon={icon}
            />
          ))}
        </div>
      </section>

      <section className="mt-16 grid gap-6 lg:grid-cols-[0.85fr_1.15fr] lg:items-start">
        <div>
          <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-cyan-300/80">
            <Waves className="h-3.5 w-3.5" />
            Pipeline
          </p>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Deux phases, deux rendez-vous.
          </h2>
          <p className="mt-4 max-w-xl text-sm leading-6 text-slate-400">
            Chaque pas sépare strictement la lecture des positions de l'écriture des
            nouvelles positions. Les barrières rendent cette séparation explicite,
            vérifiable et reproductible.
          </p>
          <div className="mt-6 space-y-3 text-sm leading-6 text-slate-400">
            <p className="flex gap-3">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-400" />
              <span>
                <span className="font-mono text-slate-200">computeAccelerations()</span> lit
                toutes les positions et produit les tableaux ax et ay.
              </span>
            </p>
            <p className="flex gap-3">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-violet-400" />
              <span>
                <span className="font-mono text-slate-200">updatePositions()</span> consomme
                uniquement les accélérations du bloc courant.
              </span>
            </p>
            <p className="flex gap-3">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
              <span>
                Les appels <span className="font-mono text-slate-200">await()</span> imposent
                un ordre total entre les deux phases.
              </span>
            </p>
          </div>
        </div>

        <Panel className="p-5">
          <ol className="space-y-3">
            {pipeline.map(({ step, title, text }) => (
              <li
                key={step}
                className="flex gap-4 rounded-xl border border-white/5 bg-slate-950/30 p-4"
              >
                <span className="font-mono text-xs font-semibold text-cyan-300">{step}</span>
                <div>
                  <p className="font-mono text-sm text-slate-200">{title}</p>
                  <p className="mt-1 text-sm leading-6 text-slate-400">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </Panel>
      </section>

      <section className="mt-16">
        <Panel className="relative overflow-hidden border-cyan-400/10 bg-gradient-to-br from-cyan-400/[0.07] via-white/[0.03] to-violet-400/[0.07] p-8">
          <div className="absolute -right-24 -top-24 h-64 w-64 rounded-full bg-cyan-400/10 blur-3xl" />
          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-cyan-300/80">
                <Sparkles className="h-3.5 w-3.5" />
                Prochaine étape
              </p>
              <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white">
                Brancher la science sans casser l'architecture.
              </h2>
              <p className="mt-3 text-sm leading-6 text-slate-400">
                Cette base est volontairement limitée au socle exécutable. Les versions
                parallèles, les barrières, le compteur et les benchmarks seront ajoutés
                dans les modules prévus, puis exposés par l'API.
              </p>
            </div>
            <ul className="grid gap-2 text-sm text-slate-300 sm:grid-cols-2 lg:min-w-[28rem]">
              {nextSteps.map((step) => (
                <li
                  key={step}
                  className="flex items-start gap-2 rounded-lg border border-white/5 bg-slate-950/30 px-3 py-2"
                >
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-400" />
                  {step}
                </li>
              ))}
            </ul>
          </div>
        </Panel>
      </section>
    </div>
  );
}
