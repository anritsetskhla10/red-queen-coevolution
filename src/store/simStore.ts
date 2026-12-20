import { create } from 'zustand';
import { Locale, getStrings, loadSavedLocale, saveLocale } from '../i18n';
import {
  DEFAULT_CONFIG,
  EvolutionMode,
  GaMode,
  GeneName,
  SelectionOperator,
  SimConfig,
  Species,
  cloneConfig,
} from '../sim/config';
import { World } from '../sim/world';

export type SpeedMultiplier = 0.25 | 0.5 | 1 | 2 | 4 | 8;

export interface PresetDefinition {
  id: string;
  nameKey: 'presetDefault' | 'presetOneSided' | 'presetRoulette';
  seed: number;
  apply: (config: SimConfig) => SimConfig;
}

export const PRESETS: readonly PresetDefinition[] = [
  {
    id: 'default',
    nameKey: 'presetDefault',
    seed: 606,
    apply: () => cloneConfig(DEFAULT_CONFIG),
  },
  {
    id: 'one-sided',
    nameKey: 'presetOneSided',
    seed: 606,
    apply: () => {
      const cfg = cloneConfig(DEFAULT_CONFIG);
      cfg.fox.evolutionMode = 'evolving';
      cfg.rabbit.evolutionMode = 'frozen';
      cfg.selectionOperator = 'tournament';
      return cfg;
    },
  },
  {
    id: 'roulette-collapse',
    nameKey: 'presetRoulette',
    seed: 808,
    apply: () => {
      const cfg = cloneConfig(DEFAULT_CONFIG);
      cfg.selectionOperator = 'roulette';
      cfg.fox.evolutionMode = 'evolving';
      cfg.rabbit.evolutionMode = 'evolving';
      return cfg;
    },
  },
];

export type ActiveTab = 'controls' | 'charts' | 'inspector' | 'gaView' | 'experiments';

interface SimState {
  world: World;
  config: SimConfig;
  seed: number;
  running: boolean;
  speed: SpeedMultiplier;

  // Rendering & camera toggles
  showVisionCones: boolean;
  showFps: boolean;
  showTrail: boolean;
  showEnergyBars: boolean;
  selectedAnimalId: number | null;
  followSelected: boolean;
  cameraZoom: number;
  cameraCenterX: number | null;
  cameraCenterY: number | null;

  // UI view state
  locale: Locale;
  activeTab: ActiveTab;
  selectedGene: GeneName;
  showAboutModal: boolean;
  pauseOnNextSelection: boolean;

  // Monotonic UI sync counter (bumped at ~10 Hz or on explicit actions)
  uiVersion: number;

  // Actions
  toggleRunning: () => void;
  setRunning: (running: boolean) => void;
  stepOnce: () => void;
  reset: (newSeed?: number, newConfig?: SimConfig) => void;
  setSeed: (seed: number) => void;
  randomizeSeed: () => void;
  setSpeed: (speed: SpeedMultiplier) => void;

  // Live GA & mode controls
  setGaMode: (mode: GaMode) => void;
  setSelectionOperator: (op: SelectionOperator) => void;
  setMutationRate: (rate: number) => void;
  setMutationSigma: (sigma: number) => void;
  setCrossoverEnabled: (enabled: boolean) => void;
  setSpeciesMode: (species: Species, mode: EvolutionMode) => void;

  // Initial population controls (staged until Reset)
  setInitialCounts: (counts: { rabbits?: number; foxes?: number; berries?: number }) => void;

  // Render, camera & selection actions
  setShowVisionCones: (show: boolean) => void;
  setShowFps: (show: boolean) => void;
  setShowTrail: (show: boolean) => void;
  setShowEnergyBars: (show: boolean) => void;
  selectAnimal: (id: number | null) => void;
  setFollowSelected: (follow: boolean) => void;
  setCamera: (zoom: number, centerX?: number | null, centerY?: number | null) => void;
  resetCamera: () => void;

  // UI actions
  setLocale: (locale: Locale) => void;
  setActiveTab: (tab: ActiveTab) => void;
  setSelectedGene: (gene: GeneName) => void;
  setShowAboutModal: (show: boolean) => void;
  setPauseOnNextSelection: (pause: boolean) => void;
  clearGaEventLog: () => void;
  applyPreset: (presetId: string) => void;
  bumpUiVersion: () => void;
}

const initialSeed = 606;
const initialConfig = cloneConfig(DEFAULT_CONFIG);
const initialWorld = new World(initialConfig, initialSeed, { archiveInterval: 1000 });

export const useSimStore = create<SimState>((set, get) => ({
  world: initialWorld,
  config: initialConfig,
  seed: initialSeed,
  running: true,
  speed: 1,

  showVisionCones: false,
  showFps: true,
  showTrail: true,
  showEnergyBars: false,
  selectedAnimalId: null,
  followSelected: false,
  cameraZoom: 1,
  cameraCenterX: null,
  cameraCenterY: null,

  locale: loadSavedLocale(),
  activeTab: 'controls',
  selectedGene: 'speed',
  showAboutModal: false,
  pauseOnNextSelection: false,

  uiVersion: 0,

  toggleRunning: () => set((s) => ({ running: !s.running })),
  setRunning: (running) => set({ running }),

  stepOnce: () => {
    const { world } = get();
    world.step();
    set((s) => ({ running: false, uiVersion: s.uiVersion + 1 }));
  },

  reset: (newSeed, newConfig) => {
    const state = get();
    const nextSeed = (newSeed !== undefined ? newSeed : state.seed) >>> 0;
    const nextConfig = cloneConfig(newConfig ?? state.config);
    const nextWorld = new World(nextConfig, nextSeed, { archiveInterval: 1000 });
    nextWorld.eventLogEnabled = state.activeTab === 'gaView';
    set((s) => ({
      world: nextWorld,
      config: nextConfig,
      seed: nextSeed,
      selectedAnimalId: null,
      followSelected: false,
      pauseOnNextSelection: false,
      uiVersion: s.uiVersion + 1,
    }));
  },

  setSeed: (seed) => set({ seed: Math.max(0, Math.floor(seed)) >>> 0 }),

  randomizeSeed: () => {
    const nextSeed = Math.floor(Math.random() * 999_999) + 1;
    get().reset(nextSeed);
  },

  setSpeed: (speed) => set({ speed }),

  setGaMode: (mode) => {
    const { world, config } = get();
    const nextConfig = cloneConfig(config);
    nextConfig.gaMode = mode;
    world.config.gaMode = mode;
    set((s) => ({ config: nextConfig, uiVersion: s.uiVersion + 1 }));
  },

  setSelectionOperator: (op) => {
    const { world, config } = get();
    const nextConfig = cloneConfig(config);
    nextConfig.selectionOperator = op;
    world.config.selectionOperator = op;
    set((s) => ({ config: nextConfig, uiVersion: s.uiVersion + 1 }));
  },

  setMutationRate: (rate) => {
    const { world, config } = get();
    const clamped = Math.max(0, Math.min(0.3, rate));
    const nextConfig = cloneConfig(config);
    nextConfig.mutationRate = clamped;
    world.config.mutationRate = clamped;
    set((s) => ({ config: nextConfig, uiVersion: s.uiVersion + 1 }));
  },

  setMutationSigma: (sigma) => {
    const { world, config } = get();
    const clamped = Math.max(0.01, Math.min(0.35, sigma));
    const nextConfig = cloneConfig(config);
    nextConfig.mutationSigma = clamped;
    world.config.mutationSigma = clamped;
    set((s) => ({ config: nextConfig, uiVersion: s.uiVersion + 1 }));
  },

  setCrossoverEnabled: (enabled) => {
    const { world, config } = get();
    const nextConfig = cloneConfig(config);
    nextConfig.crossoverEnabled = enabled;
    world.config.crossoverEnabled = enabled;
    set((s) => ({ config: nextConfig, uiVersion: s.uiVersion + 1 }));
  },

  setSpeciesMode: (species, mode) => {
    const { world, config } = get();
    const nextConfig = cloneConfig(config);
    nextConfig[species].evolutionMode = mode;
    world.config[species].evolutionMode = mode;
    set((s) => ({ config: nextConfig, uiVersion: s.uiVersion + 1 }));
  },

  setInitialCounts: (counts) => {
    const { config } = get();
    const nextConfig = cloneConfig(config);
    if (counts.rabbits !== undefined) {
      nextConfig.initialRabbits = Math.max(0, Math.min(400, Math.round(counts.rabbits)));
    }
    if (counts.foxes !== undefined) {
      nextConfig.initialFoxes = Math.max(0, Math.min(150, Math.round(counts.foxes)));
    }
    if (counts.berries !== undefined) {
      nextConfig.initialBerries = Math.max(10, Math.min(400, Math.round(counts.berries)));
    }
    set((s) => ({ config: nextConfig, uiVersion: s.uiVersion + 1 }));
  },

  setShowVisionCones: (showVisionCones) => set({ showVisionCones }),
  setShowFps: (showFps) => set({ showFps }),
  setShowTrail: (showTrail) => set({ showTrail }),
  setShowEnergyBars: (showEnergyBars) => set({ showEnergyBars }),

  selectAnimal: (id) =>
    set((s) => ({
      selectedAnimalId: id,
      followSelected: id === null ? false : s.followSelected,
      activeTab: id !== null && s.activeTab === 'controls' ? 'inspector' : s.activeTab,
      uiVersion: s.uiVersion + 1,
    })),

  setFollowSelected: (followSelected) => set({ followSelected }),

  setCamera: (zoom, centerX, centerY) =>
    set((s) => {
      const clampedZoom = Math.max(1, Math.min(4.5, zoom));
      if (clampedZoom <= 1.01) {
        return { cameraZoom: 1, cameraCenterX: null, cameraCenterY: null };
      }
      return {
        cameraZoom: clampedZoom,
        cameraCenterX: centerX !== undefined ? centerX : s.cameraCenterX,
        cameraCenterY: centerY !== undefined ? centerY : s.cameraCenterY,
      };
    }),

  resetCamera: () =>
    set({
      cameraZoom: 1,
      cameraCenterX: null,
      cameraCenterY: null,
      followSelected: false,
    }),

  setLocale: (locale) => {
    saveLocale(locale);
    set({ locale });
  },

  setActiveTab: (activeTab) => {
    const { world } = get();
    world.eventLogEnabled = activeTab === 'gaView';
    set((s) => ({ activeTab, uiVersion: s.uiVersion + 1 }));
  },
  setSelectedGene: (selectedGene) => set({ selectedGene }),
  setShowAboutModal: (showAboutModal) => set({ showAboutModal }),
  setPauseOnNextSelection: (pauseOnNextSelection) => set({ pauseOnNextSelection }),
  clearGaEventLog: () => {
    get().world.clearEventLog();
    set((s) => ({ uiVersion: s.uiVersion + 1 }));
  },

  applyPreset: (presetId) => {
    const preset = PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const cfg = preset.apply(get().config);
    get().reset(preset.seed, cfg);
    set({ running: true });
  },

  bumpUiVersion: () => set((s) => ({ uiVersion: s.uiVersion + 1 })),
}));

export function useStrings() {
  const locale = useSimStore((s) => s.locale);
  return getStrings(locale);
}
