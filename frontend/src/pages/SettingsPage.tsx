import { useState, type ChangeEvent } from "react";
import {
  BookOpen,
  Database,
  Monitor,
  RefreshCw,
  RotateCcw,
  Server,
  Settings,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { DataGrid } from "../components/DataDisplay";
import { Field, NumberInput, SegmentedControl, Select, Switch } from "../components/Field";
import { PageHeader } from "../components/PageHeader";
import { ErrorState } from "../components/States";
import { Surface, SurfaceHeader } from "../components/Surface";
import { API_BASE_URL } from "../services/api";
import { useBackend } from "../context/BackendContext";
import { useHistory } from "../context/HistoryContext";
import { useSettings } from "../context/SettingsContext";
import { useToast } from "../context/ToastContext";
import { formatInteger, formatRelative, pluralize } from "../lib/format";
import { MODE_META, MODE_ORDER } from "../lib/modes";
import { SUBJECT_CONFIG } from "../lib/subject";
import type { SimulationMode } from "../types/api";

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function SettingsPage() {
  const { settings, update, updateDefaults, reset } = useSettings();
  const backend = useBackend();
  const { entries, clear } = useHistory();
  const { push } = useToast();
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const defaults = settings.defaults;
  const sequential = defaults.mode === "sequential";

  const handleNumber =
    (apply: (value: number) => void) => (event: ChangeEvent<HTMLInputElement>) => {
      const raw = event.target.value;
      if (raw.trim() === "") return;
      const parsed = Number(raw);
      if (!Number.isFinite(parsed)) return;
      apply(parsed);
    };

  const statusTone =
    backend.status === "online" ? "emerald" : backend.status === "offline" ? "rose" : "neutral";
  const statusLabel =
    backend.status === "online"
      ? "Moteur en ligne"
      : backend.status === "offline"
        ? "Moteur hors ligne"
        : "Connexion…";

  const handleReset = () => {
    reset();
    setConfirmReset(false);
    push({
      tone: "success",
      title: "Réglages réinitialisés",
      description: "Les préférences et les valeurs par défaut du sujet ont été restaurées.",
    });
  };

  const handleClearHistory = () => {
    const count = entries.length;
    clear();
    setConfirmClear(false);
    push({
      tone: "info",
      title: "Historique local vidé",
      description: `${count} ${pluralize(count, "entrée supprimée", "entrées supprimées")}. Les préférences sont conservées.`,
    });
  };

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Settings"
        title="Réglages de l'espace de travail"
        icon={Settings}
        description="Préférences d'affichage, valeurs par défaut des formulaires et état de la connexion au moteur."
        meta={
          <>
            <Badge tone="neutral" dot>
              Préférences locales
            </Badge>
            <Badge tone="neutral">
              Densité {settings.density === "compact" ? "compacte" : "confortable"}
            </Badge>
            <Badge tone="neutral">Précision {settings.precision}</Badge>
            <Badge tone={statusTone} dot>
              {statusLabel}
            </Badge>
          </>
        }
      />

      <Surface>
        <SurfaceHeader
          title="Apparence et confort"
          subtitle="Les changements s'appliquent immédiatement et sont conservés"
          icon={Monitor}
        />
        <div className="grid gap-5 p-4 sm:grid-cols-2 sm:p-5">
          <Field label="Densité de l'interface" hint="Compacte réduit les espacements verticaux.">
            <SegmentedControl
              fullWidth
              ariaLabel="Densité de l'interface"
              value={settings.density}
              onChange={(density) => update({ density })}
              options={[
                { value: "comfortable", label: "Confortable" },
                { value: "compact", label: "Compacte" },
              ]}
            />
          </Field>

          <Field
            label="Précision d'affichage"
            hint="Nombre de décimales pour les valeurs numériques."
            htmlFor="settings-precision"
          >
            <Select
              id="settings-precision"
              value={String(settings.precision)}
              onChange={(event) => update({ precision: Number(event.target.value) })}
            >
              {[0, 1, 2, 3, 4].map((precision) => (
                <option key={precision} value={precision}>
                  {precision} décimale{precision > 1 ? "s" : ""}
                </option>
              ))}
            </Select>
          </Field>

          <Field
            label="Vérification du backend"
            hint="Intervalle de contrôle de /api/health."
            htmlFor="settings-health-poll"
          >
            <Select
              id="settings-health-poll"
              value={String(settings.healthPollSeconds)}
              onChange={(event) => update({ healthPollSeconds: Number(event.target.value) })}
            >
              {[10, 20, 30, 60, 120].map((seconds) => (
                <option key={seconds} value={seconds}>
                  Toutes les {seconds} s
                </option>
              ))}
            </Select>
          </Field>

          <div className="rounded-lg border border-white/[0.06] bg-white/[0.015] p-3 text-[11px] leading-5 text-slate-500">
            La grille de fond et la réduction des animations suivent vos préférences système et
            restent enregistrées dans ce navigateur.
          </div>

          <div className="space-y-2 sm:col-span-2">
            <Switch
              checked={settings.showGrid}
              onChange={(showGrid) => update({ showGrid })}
              label="Grille de fond"
              description="Affiche la trame discrète du plan de travail derrière les pages."
            />
            <Switch
              checked={settings.reduceMotion}
              onChange={(reduceMotion) => update({ reduceMotion })}
              label="Réduire les animations"
              description="Limite les transitions et les effets de mouvement dans toute l'interface."
            />
          </div>
        </div>
      </Surface>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        <Surface className="overflow-hidden">
          <SurfaceHeader
            title="Valeurs par défaut"
            subtitle="Préremplies dans les formulaires de simulation"
            icon={SlidersHorizontal}
            actions={
              <Button
                variant="ghost"
                size="sm"
                leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                onClick={() => setConfirmReset(true)}
              >
                Réinitialiser
              </Button>
            }
          />
          <div className="space-y-4 p-4 sm:p-5">
            <Field
              label="Mode par défaut"
              hint={
                sequential
                  ? "Le mode séquentiel impose un seul thread."
                  : "Les formulaires de simulation démarreront avec ce mode."
              }
              htmlFor="settings-mode"
            >
              <Select
                id="settings-mode"
                value={defaults.mode}
                onChange={(event) =>
                  updateDefaults({ mode: event.target.value as SimulationMode })
                }
              >
                {MODE_ORDER.map((mode) => (
                  <option key={mode} value={mode}>
                    {MODE_META[mode].label}
                  </option>
                ))}
              </Select>
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Threads" hint={sequential ? "Imposé à 1." : "Entre 1 et 64."} htmlFor="settings-threads">
                <NumberInput
                  id="settings-threads"
                  min={1}
                  max={64}
                  value={defaults.threads}
                  disabled={sequential}
                  onChange={handleNumber((value) =>
                    updateDefaults({ threads: clamp(Math.trunc(value), 1, 64) }),
                  )}
                />
              </Field>
              <Field label="Particules" hint="Entre 1 et 200 000." htmlFor="settings-particles">
                <NumberInput
                  id="settings-particles"
                  min={1}
                  max={200_000}
                  value={defaults.particleCount}
                  onChange={handleNumber((value) =>
                    updateDefaults({ particleCount: clamp(Math.trunc(value), 1, 200_000) }),
                  )}
                />
              </Field>
              <Field label="Pas de simulation" hint="Entre 1 et 100 000." htmlFor="settings-steps">
                <NumberInput
                  id="settings-steps"
                  min={1}
                  max={100_000}
                  value={defaults.steps}
                  onChange={handleNumber((value) =>
                    updateDefaults({ steps: clamp(Math.trunc(value), 1, 100_000) }),
                  )}
                />
              </Field>
              <Field label="Graine" hint="Même graine, mêmes conditions initiales." htmlFor="settings-seed">
                <NumberInput
                  id="settings-seed"
                  value={defaults.seed}
                  onChange={handleNumber((value) => updateDefaults({ seed: Math.trunc(value) }))}
                />
              </Field>
              <Field label="Pas de temps (DT)" hint="Supérieur à zéro." htmlFor="settings-dt">
                <NumberInput
                  id="settings-dt"
                  min={0.000001}
                  step={0.001}
                  value={defaults.dt}
                  onChange={handleNumber((value) => updateDefaults({ dt: Math.max(1e-6, value) }))}
                />
              </Field>
              <Field label="Adoucissement (EPS²)" hint="Évite les forces divergentes." htmlFor="settings-eps">
                <NumberInput
                  id="settings-eps"
                  min={0.000001}
                  step={0.001}
                  value={defaults.softeningSquared}
                  onChange={handleNumber((value) =>
                    updateDefaults({ softeningSquared: Math.max(1e-6, value) }),
                  )}
                />
              </Field>
              <Field
                label="Seuil de voisinage"
                hint="Distance d'interaction retenue par le sujet."
                htmlFor="settings-threshold"
                className="sm:col-span-2"
              >
                <NumberInput
                  id="settings-threshold"
                  min={0.000001}
                  step={0.01}
                  value={defaults.neighborThreshold}
                  onChange={handleNumber((value) =>
                    updateDefaults({ neighborThreshold: Math.max(1e-6, value) }),
                  )}
                />
              </Field>
            </div>

            <div className="rounded-lg border border-white/[0.06] bg-white/[0.015] px-3 py-2.5 text-[11px] leading-5 text-slate-500">
              Ces valeurs correspondent au protocole du sujet : n = 2 000 particules, 100 pas,
              graine 42, deux barrières par pas. Elles restent modifiables pour l'exploration.
            </div>

            {confirmReset ? (
              <div className="flex flex-col gap-2 rounded-lg border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-amber-100/90">
                  Restaurer toutes les préférences et les valeurs du sujet ?
                </p>
                <div className="flex items-center gap-2">
                  <Button variant="danger" size="sm" onClick={handleReset}>
                    Confirmer
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setConfirmReset(false)}>
                    Annuler
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        </Surface>

        <div className="flex flex-col gap-6">
          <Surface className="overflow-hidden">
            <SurfaceHeader
              title="Connexion backend"
              subtitle="État du moteur Java local"
              icon={Server}
              actions={
                <Badge tone={statusTone} dot>
                  {statusLabel}
                </Badge>
              }
            />
            <div className="space-y-4 p-4 sm:p-5">
              <DataGrid
                columns={2}
                items={[
                  { label: "Service", value: backend.data?.service ?? "—" },
                  { label: "Version", value: backend.data?.version ?? "—", mono: true },
                  { label: "Java", value: backend.data?.javaVersion ?? "—", mono: true },
                  {
                    label: "Dernier contrôle",
                    value: backend.lastChecked
                      ? formatRelative(new Date(backend.lastChecked).toISOString())
                      : "—",
                  },
                  { label: "URL de l'API", value: API_BASE_URL, mono: true, hint: "Proxy Vite en développement" },
                ]}
              />

              {backend.status === "offline" && backend.error ? (
                <ErrorState
                  compact
                  title="Moteur injoignable"
                  message={`${backend.error} — vérifiez que le backend écoute sur le port 8080.`}
                  onRetry={backend.refresh}
                />
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[11px] leading-5 text-slate-500">
                    Le frontend interroge /api/health toutes les {settings.healthPollSeconds} s.
                  </p>
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                    onClick={backend.refresh}
                  >
                    Revérifier
                  </Button>
                </div>
              )}
            </div>
          </Surface>

          <Surface className="overflow-hidden">
            <SurfaceHeader
              title="Données locales"
              subtitle="Historique et préférences de ce navigateur"
              icon={Database}
              actions={<Badge tone="neutral">{entries.length}/30</Badge>}
            />
            <div className="space-y-4 p-4 sm:p-5">
              <p className="text-xs leading-5 text-slate-400">
                L'historique contient les exécutions réellement terminées. Il est plafonné à 30
                entrées et les particules y sont conservées sous forme d'échantillon.
              </p>
              <div className="rounded-lg border border-white/[0.06] bg-night-900/60 p-3 font-mono text-[10px] leading-5 text-slate-500">
                <p>particulax.settings.v1</p>
                <p>particulax.history.v1</p>
              </div>

              {confirmClear ? (
                <div className="flex flex-col gap-2 rounded-lg border border-rose-400/20 bg-rose-500/[0.07] px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs text-rose-100/90">
                    Supprimer les {entries.length} entrées de l'historique ?
                  </p>
                  <div className="flex items-center gap-2">
                    <Button variant="danger" size="sm" onClick={handleClearHistory}>
                      Confirmer
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setConfirmClear(false)}>
                      Annuler
                    </Button>
                  </div>
                </div>
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                  disabled={entries.length === 0}
                  onClick={() => setConfirmClear(true)}
                >
                  Vider l'historique local
                </Button>
              )}
            </div>
          </Surface>

          <Surface className="overflow-hidden">
            <SurfaceHeader
              title="Référence du sujet"
              subtitle="Paramètres et contrats du moteur"
              icon={BookOpen}
            />
            <div className="space-y-4 p-4 sm:p-5">
              <DataGrid
                columns={2}
                items={[
                  { label: "Particules", value: formatInteger(SUBJECT_CONFIG.particleCount), mono: true },
                  { label: "Pas", value: formatInteger(SUBJECT_CONFIG.steps), mono: true },
                  { label: "Graine", value: String(SUBJECT_CONFIG.seed), mono: true },
                  { label: "DT", value: String(SUBJECT_CONFIG.dt), mono: true },
                  { label: "EPS²", value: String(SUBJECT_CONFIG.softeningSquared), mono: true },
                  { label: "Seuil", value: String(SUBJECT_CONFIG.neighborThreshold), mono: true },
                ]}
              />
              <pre className="overflow-x-auto rounded-lg border border-white/[0.06] bg-night-900/70 p-3 font-mono text-[10px] leading-5 text-slate-500">
                <code>{`modes : sequential · simple-parallel ·
        persistent-monitor · persistent-lock
API   : POST /api/simulation/start
        POST /api/benchmark/run`}</code>
              </pre>
              <p className="text-[11px] leading-5 text-slate-500">
                Documentation de référence : <span className="font-mono">docs/technical/api.md</span>{" "}
                et <span className="font-mono">docs/technical/engine.md</span>.
              </p>
            </div>
          </Surface>
        </div>
      </div>
    </div>
  );
}
