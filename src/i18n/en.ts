import { GeneName } from '../sim/config';

export const en = {
  appTitle: 'Red Queen Co-evolution',
  appSubtitle: 'Fox–Rabbit Steady-State Genetic Algorithm Simulator',

  // Header & HUD
  tickLabel: 'Tick',
  foxesLabel: 'Foxes',
  rabbitsLabel: 'Rabbits',
  berriesLabel: 'Berries',
  diversityLabel: 'Diversity',
  meanGenLabel: 'Gen',
  aboutButton: 'Guide',
  extinctBadge: 'EXTINCT',

  // Canvas Legend, Zoom & Behavior States
  legendFox: 'Fox (Predator)',
  legendRabbit: 'Rabbit (Prey)',
  legendBerryRipe: 'Ripe Bush',
  legendBerryEmpty: 'Regrowing',
  legendHint: 'Click to inspect · Scroll to zoom',
  resetView: 'Fit View',
  stateHunting: 'Hunting',
  stateFleeing: 'Fleeing',
  stateForaging: 'Foraging',
  stateMating: 'Seeking Mate',
  stateWandering: 'Wandering',
  behaviorLabel: 'Activity',

  // Tabs
  tabControls: 'Controls',
  tabCharts: 'Charts',
  tabInspector: 'Inspector',
  tabExperiments: 'Experiments',

  // Playback & Seed
  sectionPlayback: 'Simulation Control',
  play: 'Play',
  pause: 'Pause',
  step: 'Step',
  reset: 'Reset',
  seedLabel: 'Seed',
  randomSeed: 'Random',
  speedLabel: 'Speed',

  // Presets
  sectionPresets: 'Demo Presets',
  presetDefault: 'Default (Co-evolution)',
  presetOneSided: 'One-Sided Collapse (Frozen Prey)',
  presetRoulette: 'Roulette Collapse Demo',

  // GA parameters
  sectionGa: 'Genetic Algorithm (Live)',
  selectionOperatorLabel: 'Mate Selection',
  selectionTournament: 'Tournament (k=3)',
  selectionRoulette: 'Roulette Wheel',
  mutationRateLabel: 'Mutation Rate',
  mutationSigmaLabel: 'Mutation σ (Range Fraction)',
  crossoverLabel: 'Uniform Crossover',
  foxModeLabel: 'Fox Mode',
  rabbitModeLabel: 'Rabbit Mode',
  modeEvolving: 'Evolving',
  modeFrozen: 'Frozen',

  // Display toggles
  sectionDisplay: 'Display Overlays',
  visionConesLabel: 'Vision Cones',
  energyBarsLabel: 'Energy Bars',
  fpsOverlayLabel: 'FPS Overlay',
  selectionTrailLabel: 'Selected Trail',

  // Initial counts
  sectionInitialCounts: 'Initial Ecosystem (Reset to Apply)',
  initialRabbitsLabel: 'Initial Rabbits',
  initialFoxesLabel: 'Initial Foxes',
  initialBerriesLabel: 'Berry Bushes',

  // Export
  sectionExport: 'Export Data',
  exportCsv: 'Download Metrics CSV',
  exportConfigJson: 'Download Config JSON',

  // Charts
  populationChartTitle: 'Population Dynamics (Lotka–Volterra)',
  phasePlotTitle: 'Phase Space Trajectory (Rabbits vs Foxes)',
  phaseXAxis: 'Rabbits (Prey)',
  phaseYAxis: 'Foxes (Predators)',
  geneChartTitle: 'Trait Evolution (Mean ± 1σ)',
  selectGeneLabel: 'Gene',

  // Gene display names
  genes: {
    speed: 'Speed',
    visionRadius: 'Vision Radius',
    size: 'Body Size',
    fleeWeight: 'Flee Weight',
    foodWeight: 'Food Weight',
    mateWeight: 'Mate Weight',
    wanderWeight: 'Wander Weight',
  } as Record<GeneName, string>,

  // Inspector
  inspectorEmptyTitle: 'No Animal Selected',
  inspectorEmptyHint:
    'Click any fox or rabbit on the canvas to inspect its genome, fitness, lineage, and trait values relative to its species mean.',
  inspectorDeadNotice: 'This animal is no longer alive. Click another animal to inspect.',
  speciesFox: 'Fox',
  speciesRabbit: 'Rabbit',
  followCamera: 'Follow Camera',
  unfollowCamera: 'Unfollow',
  clearSelection: 'Clear',
  idLabel: 'ID',
  generationLabel: 'Generation',
  ageLabel: 'Age',
  energyLabel: 'Energy',
  fitnessLabel: 'Fitness',
  parentsLabel: 'Parent IDs',
  offspringLabel: 'Offspring',
  asexualParent: 'Asexual',
  founderParent: 'Founder',
  genomeBreakdownTitle: 'Genome vs Species Mean',
  speciesMeanLegend: 'Vertical tick = species mean',
  ignoredByFoxes: '(inherited, unused by foxes)',

  // Experiments
  experimentsTitle: 'Headless Batch Experiments',
  experimentsSubtitle: 'Paired-seed simulations running in a dedicated Web Worker',
  experimentTypeLabel: 'Experiment Design',
  experimentAName: 'Exp A: Co-evolution vs One-Sided',
  experimentADesc:
    'Compares Both Evolving (A1) vs Foxes Evolving / Rabbits Frozen (A2) vs Rabbits Evolving / Foxes Frozen (A3) on identical seeds.',
  experimentBName: 'Exp B: Tournament vs Roulette',
  experimentBDesc:
    'Compares Tournament (k=3) vs Fitness-Proportional Roulette selection with both species evolving on identical seeds.',
  seedsCountLabel: 'Seeds (Paired)',
  baseSeedLabel: 'Base Seed',
  tickLimitLabel: 'Tick Limit',
  includeConditionA3Label: 'Include A3 (Rabbits evolving, Foxes frozen)',
  runExperiment: 'Run Experiment',
  cancelExperiment: 'Cancel',
  progressLabel: 'Progress',
  throughputLabel: 'Throughput',
  ticksPerSecUnit: 'ticks/s',
  resultsSummaryTitle: 'Condition Summary',
  colCondition: 'Condition',
  colExtinctionPct: 'Extinction %',
  colCoexMedianIqr: 'Coexistence (Med / IQR)',
  colDivMedian: 'Final Diversity (Med)',
  boxPlotCoexTitle: 'Coexistence Time (Ticks)',
  boxPlotDivTitle: 'Final Combined Diversity Index',
  medianCurvesTitle: 'Overlaid Median Population Curves',
  mannWhitneyTitle: 'Mann–Whitney U Test (Two-Sided)',
  exportResultsJson: 'Export Results JSON',
  exportResultsCsv: 'Export Results CSV',
  experimentRunning: 'Running paired simulations…',
  experimentCancelled: 'Experiment cancelled.',

  // About / Guide Modal
  aboutTitle: 'Scientific & Genetic Algorithm Guide',
  aboutClose: 'Close',
  aboutStoryTitle: 'The Red Queen Effect',
  aboutStoryBody:
    'In evolutionary biology, the Red Queen hypothesis states that species must continuously adapt simply to maintain relative fitness against co-evolving adversaries. In this simulator, red foxes and rabbits co-evolve via a steady-state genetic algorithm: mutual adaptation yields balanced predator–prey oscillations, whereas freezing one species destabilizes the ecosystem.',
  aboutGenesTitle: 'Chromosome (7 Continuous Genes)',
  aboutGenesItems: [
    'Speed: Desired maximum velocity; effective speed is speed / √size, traded against quadratic movement cost (kMove · size · |v|²).',
    'Vision Radius: Forward sensory range (fox 120°, rabbit 240°), traded against continuous sensory cost (kVision · visionRadius).',
    'Body Size: Increases energy capacity and capture/resistance odds, traded against higher metabolism and slower acceleration.',
    'Flee / Food / Mate / Wander Weights: Normalized steering weights controlling evasion, foraging/pursuit, mate seeking, and exploration.',
  ],
  aboutOperatorsTitle: 'Fitness & Genetic Operators',
  aboutOperatorsItems: [
    'Fitness: α·(energy/capacity) + β·(age/maxAge) + γ·offspringCount (defaults 0.5 / 0.2 / 0.3). Used strictly for mate selection.',
    'Tournament (k=3): Samples 3 nearby eligible mates and picks the fittest—invariant to fitness scaling with steady selection pressure.',
    'Roulette Wheel: Fitness-proportional probability (shifted above zero when needed)—sensitive to fitness variance and high-offspring dominance.',
    'Uniform Crossover & Gaussian Mutation: Each gene is inherited 50/50 from parents, then perturbed with N(0, (σ·range)²) at rate p and clamped.',
    'Frozen Mode: Offspring copy a random genome from the species initial pool with no crossover or mutation, isolating one-sided evolution.',
  ],
} as const;

export type I18nStrings = typeof en;
