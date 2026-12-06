import { useState } from "react";
import {
  AlertTriangle,
  GitBranch,
  Hash,
  LockKeyhole,
  ShieldCheck,
  Terminal,
  Waypoints,
} from "lucide-react";
import { Badge } from "../components/Badge";
import { SegmentedControl } from "../components/Field";
import { PageHeader } from "../components/PageHeader";
import { Surface, SurfaceHeader } from "../components/Surface";
import { BarrierDemo, type BarrierKind } from "../features/concurrency/BarrierDemo";
import { RaceConditionDemo } from "../features/concurrency/RaceConditionDemo";

const monitorCode = `synchronized void await():
  if (broken) throw
  int gen = generation
  count++
  if (count == parties):
      count = 0
      generation++
      notifyAll()
      return
  while (generation == gen && !broken):
      wait()`;

const lockCode = `lock.lockInterruptibly()
try:
  int gen = generation
  count++
  if (count == parties):
      count = 0
      generation++
      condition.signalAll()
      return
  while (generation == gen && !broken):
      condition.await()
finally:
  lock.unlock()`;

const raceCode = `// opération non atomique
int v = valeur   // read
v = v + 1        // modify
valeur = v       // write

// deux threads peuvent lire la même
// valeur avant que l'un écrive :
// une mise à jour est perdue`;

const mechanisms = [
  {
    name: "MonitorBarrier",
    primitive: "synchronized · wait / notifyAll",
    guarantee: "Rendez-vous de N parties par génération",
    note: "Verrou associé à l'objet ; attente dans un moniteur.",
  },
  {
    name: "LockBarrier",
    primitive: "ReentrantLock · Condition",
    guarantee: "Rendez-vous de N parties par génération",
    note: "Interruption contrôlée via lockInterruptibly.",
  },
  {
    name: "UnsafeCounter",
    primitive: "int++",
    guarantee: "Aucune garantie",
    note: "Sert uniquement à exposer les mises à jour perdues.",
  },
  {
    name: "Compteur",
    primitive: "ReentrantLock",
    guarantee: "Incréments exacts sous plusieurs threads",
    note: "Agrégation locale puis ajout unique par worker.",
  },
];

function CodeBlock({ code }: { code: string }) {
  return (
    <pre className="overflow-x-auto rounded-lg border border-white/[0.06] bg-night-900/70 p-3 font-mono text-[11px] leading-5 text-slate-400">
      <code>{code}</code>
    </pre>
  );
}

export function ConcurrencyLabPage() {
  const [barrier, setBarrier] = useState<BarrierKind>("monitor");

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Concurrency Lab"
        title="Synchronisation et conditions de course"
        icon={Waypoints}
        description="Comprendre comment les workers se rencontrent aux barrières et pourquoi un compteur partagé non protégé peut perdre des incréments."
        meta={
          <>
            <Badge tone="violet" dot>
              MonitorBarrier · LockBarrier
            </Badge>
            <Badge tone="neutral">Compteur partagé</Badge>
            <Badge tone="amber">Démonstrations pédagogiques</Badge>
          </>
        }
      />

      <Surface flat className="flex flex-col gap-2 border-amber-400/20 bg-amber-400/[0.04] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden />
          <p className="text-xs leading-5 text-amber-100/80">
            Les animations de cette page illustrent les mécanismes. Elles ne sont pas des mesures
            de performance. Les compteurs réels sont exécutés par le moteur Java.
          </p>
        </div>
        <code className="shrink-0 rounded-md border border-white/10 bg-night-900/70 px-2 py-1 font-mono text-[10px] text-amber-200">
          CounterDemonstration
        </code>
      </Surface>

      <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <Surface className="overflow-hidden">
          <SurfaceHeader
            title="Barrière de rendez-vous"
            subtitle="Deux implémentations, un même contrat"
            icon={LockKeyhole}
            actions={
              <SegmentedControl
                ariaLabel="Implémentation de la barrière"
                value={barrier}
                onChange={setBarrier}
                options={[
                  { value: "monitor", label: "Monitor" },
                  { value: "lock", label: "Lock" },
                ]}
              />
            }
          />
          <div className="space-y-4 p-4 sm:p-5">
            <p className="text-sm leading-6 text-slate-400">
              Chaque worker exécute <span className="font-mono text-slate-200">computeAccelerations</span>,
              puis attend que toutes les parties soient arrivées avant de passer à{" "}
              <span className="font-mono text-slate-200">updatePositions</span>. La seconde barrière
              garantit que toutes les écritures sont terminées avant le pas suivant.
            </p>
            <CodeBlock code={barrier === "monitor" ? monitorCode : lockCode} />
            <ul className="space-y-2 text-xs leading-5 text-slate-400">
              <li className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-400" />
                <span>
                  <span className="font-mono text-slate-200">generation</span> distingue les tours :
                  un worker ne peut pas confondre deux rendez-vous successifs.
                </span>
              </li>
              <li className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                <span>
                  <span className="font-mono text-slate-200">abort()</span> réveille tous les
                  participants et refuse les nouveaux appels.
                </span>
              </li>
              <li className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                <span>
                  Deux rendez-vous par pas : lecture protégée, puis écriture protégée.
                </span>
              </li>
            </ul>
          </div>
        </Surface>

        <Surface className="overflow-hidden">
          <SurfaceHeader
            title={barrier === "monitor" ? "MonitorBarrier en action" : "LockBarrier en action"}
            subtitle="Quatre workers, deux phases, deux barrières"
            icon={Waypoints}
            actions={<Badge tone="neutral">illustration</Badge>}
          />
          <div className="p-4 sm:p-5">
            <BarrierDemo key={barrier} barrier={barrier} />
            <div className="mt-3 flex flex-wrap gap-3 text-[10px] text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full border border-slate-500/50 bg-slate-500/20" />
                calcul
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-amber-400/70" />
                en attente
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-400/70" />
                barrière franchie
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-cyan-400/70" />
                mise à jour
              </span>
            </div>
          </div>
        </Surface>
      </section>

      <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <Surface className="overflow-hidden">
          <SurfaceHeader
            title="Condition de course"
            subtitle="Pourquoi un compteur non protégé perd des mises à jour"
            icon={Hash}
            actions={<Badge tone="rose">read · modify · write</Badge>}
          />
          <div className="space-y-4 p-4 sm:p-5">
            <p className="text-sm leading-6 text-slate-400">
              L'incrément d'un entier n'est pas atomique. Deux threads peuvent lire la même valeur,
              calculer chacun leur successeur et écraser mutuellement leur écriture. Le total final
              devient inférieur au nombre d'incréments réellement demandés.
            </p>
            <CodeBlock code={raceCode} />
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="rounded-lg border border-rose-400/20 bg-rose-500/[0.06] px-3 py-2.5">
                <p className="text-xs font-medium text-rose-200">Sans verrou</p>
                <p className="mt-0.5 text-[11px] leading-5 text-slate-400">
                  Les incréments concurrents peuvent être perdus. Aucune garantie d'exactitude.
                </p>
              </div>
              <div className="rounded-lg border border-emerald-400/20 bg-emerald-500/[0.06] px-3 py-2.5">
                <p className="text-xs font-medium text-emerald-200">Avec ReentrantLock</p>
                <p className="mt-0.5 text-[11px] leading-5 text-slate-400">
                  Les incréments sont sérialisés ; le total est exactement celui attendu.
                </p>
              </div>
            </div>
          </div>
        </Surface>

        <Surface className="overflow-hidden">
          <SurfaceHeader
            title="Compteur partagé"
            subtitle="Scénario illustratif reproductible"
            icon={Hash}
            actions={<Badge tone="amber">non mesuré</Badge>}
          />
          <div className="p-4 sm:p-5">
            <RaceConditionDemo />
            <p className="mt-3 text-[11px] leading-5 text-slate-500">
              Le scénario montre un entrelacement qui perd une mise à jour. La perte réelle n'est
              pas garantie à chaque exécution : elle dépend de l'ordonnancement des threads.
            </p>
          </div>
        </Surface>
      </section>

      <Surface className="overflow-hidden">
        <SurfaceHeader
          title="Mécanismes du moteur"
          subtitle="Implémentations disponibles côté Java"
          icon={GitBranch}
          actions={<Badge tone="emerald" dot>Implémenté</Badge>}
        />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <caption className="sr-only">Comparaison des mécanismes de synchronisation du moteur.</caption>
            <thead>
              <tr className="border-b border-white/[0.08] text-left text-[10px] uppercase tracking-[0.12em] text-slate-500">
                <th scope="col" className="px-4 py-2.5 font-medium">Mécanisme</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Primitives</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Garantie</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Point d'attention</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {mechanisms.map((mechanism) => (
                <tr key={mechanism.name} className="transition hover:bg-white/[0.02]">
                  <td className="px-4 py-3 font-mono text-xs text-cyan-200">{mechanism.name}</td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-400">{mechanism.primitive}</td>
                  <td className="px-4 py-3 text-xs text-slate-300">{mechanism.guarantee}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">{mechanism.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Surface>

      <Surface className="overflow-hidden">
        <SurfaceHeader
          title="Mesures réelles"
          subtitle="Démonstration exécutée par le backend Java"
          icon={Terminal}
          actions={<Badge tone="cyan" dot>Commande réelle</Badge>}
        />
        <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          <pre className="overflow-x-auto rounded-lg border border-white/[0.06] bg-night-900/70 p-3 font-mono text-[11px] leading-6 text-slate-400">
            <code>{`cd backend
.\\scripts\\build.ps1 -Clean
& "$env:JAVA_HOME\\bin\\java.exe" -cp out particulax.counter.CounterDemonstration`}</code>
          </pre>
          <div className="space-y-2 text-xs leading-5 text-slate-400">
            <p>
              Le programme lance quatre threads et un million d'incréments par thread. Le compteur
              non sécurisé est exécuté plusieurs fois ; le compteur sûr doit atteindre exactement
              le total attendu.
            </p>
            <ul className="space-y-1.5 font-mono text-[11px] text-slate-500">
              <li className="flex items-center gap-2">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
                Compteur sûr : total exact garanti
              </li>
              <li className="flex items-center gap-2">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-300" />
                Compteur non sûr : perte possible selon l'ordonnancement
              </li>
            </ul>
            <p className="border-t border-white/[0.06] pt-2 text-[11px] text-slate-500">
              Aucun résultat de cette page n'est présenté comme une mesure officielle.
            </p>
          </div>
        </div>
      </Surface>
    </div>
  );
}
