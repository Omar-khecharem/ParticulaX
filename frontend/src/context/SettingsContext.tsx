import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { SimulationConfig, SimulationMode } from "../types/api";
import { SUBJECT_CONFIG, type DefaultConfig } from "../lib/subject";
import { setDefaultPrecision } from "../lib/format";

export type Density = "comfortable" | "compact";

export interface AppSettings {
  density: Density;
  reduceMotion: boolean;
  showGrid: boolean;
  precision: number;
  healthPollSeconds: number;
  defaults: DefaultConfig;
}

const STORAGE_KEY = "particulax.settings.v1";

const DEFAULT_SETTINGS: AppSettings = {
  density: "comfortable",
  reduceMotion: false,
  showGrid: true,
  precision: 2,
  healthPollSeconds: 20,
  defaults: { ...SUBJECT_CONFIG },
};

interface SettingsContextValue {
  settings: AppSettings;
  update: (patch: Partial<Omit<AppSettings, "defaults">>) => void;
  updateDefaults: (patch: Partial<DefaultConfig>) => void;
  setDefaultConfig: (config: Partial<DefaultConfig> & SimulationConfig) => void;
  reset: () => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function readNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function loadSettings(): AppSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS, defaults: { ...SUBJECT_CONFIG } };
    const parsed = JSON.parse(raw) as Partial<AppSettings> & { defaults?: Partial<DefaultConfig> };
    const defaults: Partial<DefaultConfig> = parsed.defaults ?? {};
    const mode = (defaults.mode ?? SUBJECT_CONFIG.mode) as SimulationMode;
    const validMode =
      mode === "sequential" ||
      mode === "simple-parallel" ||
      mode === "persistent-monitor" ||
      mode === "persistent-lock"
        ? mode
        : SUBJECT_CONFIG.mode;
    return {
      density: parsed.density === "compact" ? "compact" : "comfortable",
      reduceMotion: typeof parsed.reduceMotion === "boolean" ? parsed.reduceMotion : false,
      showGrid: typeof parsed.showGrid === "boolean" ? parsed.showGrid : true,
      precision: clamp(Math.trunc(readNumber(parsed.precision, 2)), 0, 4),
      healthPollSeconds: clamp(Math.trunc(readNumber(parsed.healthPollSeconds, 20)), 5, 120),
      defaults: {
        mode: validMode,
        threads: clamp(Math.trunc(readNumber(defaults.threads, SUBJECT_CONFIG.threads)), 1, 64),
        particleCount: clamp(
          Math.trunc(readNumber(defaults.particleCount, SUBJECT_CONFIG.particleCount)),
          1,
          200_000,
        ),
        steps: clamp(Math.trunc(readNumber(defaults.steps, SUBJECT_CONFIG.steps)), 1, 100_000),
        seed: Math.trunc(readNumber(defaults.seed, SUBJECT_CONFIG.seed)),
        dt: Math.max(1e-6, readNumber(defaults.dt, SUBJECT_CONFIG.dt)),
        softeningSquared: Math.max(
          1e-6,
          readNumber(defaults.softeningSquared, SUBJECT_CONFIG.softeningSquared),
        ),
        neighborThreshold: Math.max(
          1e-6,
          readNumber(defaults.neighborThreshold, SUBJECT_CONFIG.neighborThreshold),
        ),
      },
    };
  } catch {
    return { ...DEFAULT_SETTINGS, defaults: { ...SUBJECT_CONFIG } };
  }
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(loadSettings);

  const update = useCallback((patch: Partial<Omit<AppSettings, "defaults">>) => {
    setSettings((current) => ({ ...current, ...patch }));
  }, []);

  const updateDefaults = useCallback((patch: Partial<DefaultConfig>) => {
    setSettings((current) => ({
      ...current,
      defaults: {
        ...current.defaults,
        ...patch,
        threads:
          patch.mode === "sequential"
            ? 1
            : clamp(Math.trunc(patch.threads ?? current.defaults.threads), 1, 64),
      },
    }));
  }, []);

  const setDefaultConfig = useCallback((config: Partial<DefaultConfig> & SimulationConfig) => {
    setSettings((current) => ({
      ...current,
      defaults: {
        ...current.defaults,
        ...config,
        threads:
          config.mode === "sequential"
            ? 1
            : clamp(Math.trunc(config.threads ?? current.defaults.threads), 1, 64),
      },
    }));
  }, []);

  const reset = useCallback(() => {
    setSettings({ ...DEFAULT_SETTINGS, defaults: { ...SUBJECT_CONFIG } });
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // preferences stay in memory when storage is unavailable
    }
    document.documentElement.dataset.density = settings.density;
    setDefaultPrecision(settings.precision);
  }, [settings]);

  const value = useMemo(
    () => ({ settings, update, updateDefaults, setDefaultConfig, reset }),
    [settings, update, updateDefaults, setDefaultConfig, reset],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error("useSettings must be used within SettingsProvider");
  }
  return context;
}
