import { create } from 'zustand';
import {
  DEFAULT_CONFIG,
  EvolutionMode,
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
    seed: 101,
    apply: () => cloneConfig(DEFAULT_CONFIG),
  },
  {
    id: 'one-sided',
    nameKey: 'presetOneSided',
    seed: 101,
    apply: () => {
      const cfg = cloneConfig(DEFAULT_CONFIG);
      cfg.wolf.evolutionMode = 'evolving';
      cfg.rabbit.evolutionMode = 'frozen';
      cfg.selectionOperator = 'tournament';
      return cfg;
    },
  },
  {
    id: 'roulette-collapse',
    nameKey: 'presetRoulette',
    seed: 303,
    apply: () => {
      const cfg = cloneConfig(DEFAULT_CONFIG);
      cfg.selectionOperator = 'roulette';
      cfg.wolf.evolutionMode = 'evolving';
      cfg.rabbit.evolutionMode = 'evolving';
      return cfg;
    },
  },
];

export type ActiveTab = 'controls' | 'charts' | 'inspector' | 'experiments';

interface SimState {
  world: World;
  config: SimConfig;
  seed: number;
  running: boolean;
  speed: SpeedMultiplier;

  // Rendering toggles
  showVisionCones: boolean;
  showFps: boolean;
  showTrail: boolean;
  selectedAnimalId: number | null;
  followSelected: boolean;

  // UI view state
  activeTab: ActiveTab;
  selectedGene: GeneName;
  showAboutModal: boolean;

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

  // Live GA & mode controls (apply immediately to running world)
  setSelectionOperator: (op: SelectionOperator) => void;
  setMutationRate: (rate: number) => void;
  setMutationSigma: (sigma: number) => void;
  setCrossoverEnabled: (enabled: boolean) => void;
  setSpeciesMode: (species: Species, mode: EvolutionMode) => void;

  // Initial population controls (staged until Reset)
  setInitialCounts: (counts: { rabbits?: number; wolves?: number; berries?: number }) => void;

  // Render & selection actions
  setShowVisionCones: (show: boolean) => void;
  setShowFps: (show: boolean) => void;
  setShowTrail: (show: boolean) => void;
  selectAnimal: (id: number | null) => void;
  setFollowSelected: (follow: boolean) => void;

  // UI actions
  setActiveTab: (tab: ActiveTab) => void;
  setSelectedGene: (gene: GeneName) => void;
  setShowAboutModal: (show: boolean) => void;
  applyPreset: (presetId: string) => void;
  bumpUiVersion: () => void;
}

const initialSeed = 101;
const initialConfig = cloneConfig(DEFAULT_CONFIG);
const initialWorld = new World(initialConfig, initialSeed);

export const useSimStore = create<SimState>((set, get) => ({
  world: initialWorld,
  config: initialConfig,
  seed: initialSeed,
  running: true,
  speed: 1,

  showVisionCones: false,
  showFps: true,
  showTrail: true,
  selectedAnimalId: null,
  followSelected: false,

  activeTab: 'controls',
  selectedGene: 'speed',
  showAboutModal: false,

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
    const nextWorld = new World(nextConfig, nextSeed);
    set((s) => ({
      world: nextWorld,
      config: nextConfig,
      seed: nextSeed,
      selectedAnimalId: null,
      followSelected: false,
      uiVersion: s.uiVersion + 1,
    }));
  },

  setSeed: (seed) => set({ seed: Math.max(0, Math.floor(seed)) >>> 0 }),

  randomizeSeed: () => {
    // Non-simulation UI convenience seed generator
    const nextSeed = Math.floor(Math.random() * 999_999) + 1;
    get().reset(nextSeed);
  },

  setSpeed: (speed) => set({ speed }),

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
    if (counts.wolves !== undefined) {
      nextConfig.initialWolves = Math.max(0, Math.min(150, Math.round(counts.wolves)));
    }
    if (counts.berries !== undefined) {
      nextConfig.initialBerries = Math.max(10, Math.min(400, Math.round(counts.berries)));
    }
    set((s) => ({ config: nextConfig, uiVersion: s.uiVersion + 1 }));
  },

  setShowVisionCones: (showVisionCones) => set({ showVisionCones }),
  setShowFps: (showFps) => set({ showFps }),
  setShowTrail: (showTrail) => set({ showTrail }),

  selectAnimal: (id) =>
    set((s) => ({
      selectedAnimalId: id,
      followSelected: id === null ? false : s.followSelected,
      activeTab: id !== null && s.activeTab === 'controls' ? 'inspector' : s.activeTab,
      uiVersion: s.uiVersion + 1,
    })),

  setFollowSelected: (followSelected) => set({ followSelected }),
  setActiveTab: (activeTab) => set({ activeTab }),
  setSelectedGene: (selectedGene) => set({ selectedGene }),
  setShowAboutModal: (showAboutModal) => set({ showAboutModal }),

  applyPreset: (presetId) => {
    const preset = PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const cfg = preset.apply(get().config);
    get().reset(preset.seed, cfg);
    set({ running: true });
  },

  bumpUiVersion: () => set((s) => ({ uiVersion: s.uiVersion + 1 })),
}));
