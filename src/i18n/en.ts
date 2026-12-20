import { GeneName } from '../sim/config';
import { DeathCause, GaEventType } from '../sim/gaEvents';

export interface I18nStrings {
  appTitle: string;
  appSubtitle: string;
  languageLabel: string;

  // Header & HUD
  tickLabel: string;
  foxesLabel: string;
  rabbitsLabel: string;
  berriesLabel: string;
  diversityLabel: string;
  meanGenLabel: string;
  aboutButton: string;
  extinctBadge: string;
  canvasAriaLabel: string;
  tabsAriaLabel: string;

  // Canvas Legend, Zoom & Behavior States
  legendAriaLabel: string;
  legendFox: string;
  legendRabbit: string;
  legendBerryRipe: string;
  legendBerryEmpty: string;
  legendHint: string;
  resetView: string;
  zoomInTitle: string;
  zoomOutTitle: string;
  energyShort: string;
  stateHunting: string;
  stateFleeing: string;
  stateForaging: string;
  stateMating: string;
  stateWandering: string;
  behaviorLabel: string;

  // Tabs
  tabControls: string;
  tabCharts: string;
  tabInspector: string;
  tabGaView: string;
  tabExperiments: string;

  // Playback & Seed
  sectionPlayback: string;
  play: string;
  pause: string;
  step: string;
  reset: string;
  apply: string;
  seedLabel: string;
  randomSeed: string;
  speedLabel: string;

  // Presets
  sectionPresets: string;
  presetDefault: string;
  presetOneSided: string;
  presetRoulette: string;

  // GA parameters
  sectionGa: string;
  gaModeLabel: string;
  gaModeSteadyState: string;
  gaModeGenerational: string;
  selectionOperatorLabel: string;
  selectionTournament: string;
  selectionRoulette: string;
  mutationRateLabel: string;
  mutationSigmaLabel: string;
  crossoverLabel: string;
  foxModeLabel: string;
  rabbitModeLabel: string;
  modeEvolving: string;
  modeFrozen: string;

  // Display toggles
  sectionDisplay: string;
  visionConesLabel: string;
  energyBarsLabel: string;
  fpsOverlayLabel: string;
  selectionTrailLabel: string;

  // Initial counts
  sectionInitialCounts: string;
  initialRabbitsLabel: string;
  initialFoxesLabel: string;
  initialBerriesLabel: string;

  // Export
  sectionExport: string;
  exportCsv: string;
  exportConfigJson: string;

  // Charts
  populationChartTitle: string;
  phasePlotTitle: string;
  phaseXAxis: string;
  phaseYAxis: string;
  geneChartTitle: string;
  selectGeneLabel: string;
  seriesRabbitMean: string;
  seriesFoxMean: string;
  seriesRabbitHi: string;
  seriesRabbitLo: string;
  seriesFoxHi: string;
  seriesFoxLo: string;

  // Gene display names & short abbreviations
  genes: Record<GeneName, string>;
  geneAbbr: Record<GeneName, string>;

  // Inspector
  inspectorEmptyTitle: string;
  inspectorEmptyHint: string;
  inspectorDeadNotice: string;
  speciesFox: string;
  speciesRabbit: string;
  followCamera: string;
  unfollowCamera: string;
  clearSelection: string;
  idLabel: string;
  generationLabel: string;
  ageLabel: string;
  energyLabel: string;
  fitnessLabel: string;
  parentsLabel: string;
  offspringLabel: string;
  asexualParent: string;
  founderParent: string;
  genomeBreakdownTitle: string;
  speciesMeanLegend: string;
  speciesMeanTooltip: string;
  ignoredByFoxes: string;

  // GA View Event Log
  gaLogTitle: string;
  gaClearLog: string;
  gaPauseOnNextSelection: string;
  gaWaitingForSelection: string;
  gaLogEmpty: string;
  gaEventTypes: Record<GaEventType, string>;
  gaWinnerLabel: string;
  gaBitStripAria: string;
  gaParentLabel: string;
  gaChildLabel: string;
  gaBirthFrozen: string;
  gaBirthAsexual: string;
  gaBirthSexual: string;
  gaCauseLabel: string;
  gaDeathCauses: Record<DeathCause, string>;
  operatorNames: Record<'tournament' | 'roulette', string>;

  // Experiments
  experimentsTitle: string;
  experimentsSubtitle: string;
  expTabA: string;
  expTabB: string;
  expTabC: string;
  expTabD: string;
  experimentADesc: string;
  experimentBDesc: string;
  experimentCDesc: string;
  experimentDDesc: string;
  seedsCountLabel: string;
  baseSeedLabel: string;
  tickLimitLabel: string;
  runExperiment: string;
  cancelExperiment: string;
  ticksPerSecUnit: string;
  seedShort: string;
  errorPrefix: string;
  resultsSummaryTitle: string;
  colCondition: string;
  colExtinctionPct: string;
  colCoexMedianIqr: string;
  colCvFR: string;
  colMinPopFR: string;
  colDivFR: string;
  frozenNaShort: string;
  frozenNaFull: string;
  selectionGradientTitle: string;
  rouletteRefLabel: string;
  statsTestsTitle: string;
  statExtinctionFisher: string;
  statCoexistence: string;
  statCvLabel: string;
  statMinPopLabel: string;
  statDiversityLabel: string;
  boxPlotCoexTitle: string;
  boxPlotDivTitle: string;
  medianCurvesTitle: string;
  medianCurvesLegend: string;
  exportResultsJson: string;
  exportResultsCsv: string;
  experimentRunning: string;
  experimentCancelled: string;
  conditionsShort: Record<string, string>;

  // CIAO
  ciaoSectionTitle: string;
  ciaoRunButton: string;
  ciaoShowAvgButton: string;
  ciaoAvgHeatmapTitle: string;
  ciaoCeilingNote: string;
  ciaoSignTestLabel: string;
  ciaoHint: string;
  ciaoHeatmapTitle: string;
  ciaoFoxAxis: string;
  ciaoRabbitAxis: string;
  ciaoScoreUnit: string;
  ciaoFoxTrend: string;
  ciaoRabbitTrend: string;
  ciaoPer1kTicks: string;
  ciaoHoverVs: string;

  // About / Guide Modal
  aboutTitle: string;
  aboutClose: string;
  aboutStoryTitle: string;
  aboutStoryBody: string;
  aboutGenesTitle: string;
  aboutGenesItems: readonly string[];
  aboutOperatorsTitle: string;
  aboutOperatorsItems: readonly string[];
}

export const en: I18nStrings = {
  appTitle: 'Red Queen Co-evolution',
  appSubtitle: 'Fox–Rabbit Genetic Algorithm Simulator',
  languageLabel: 'Language',

  // Header & HUD
  tickLabel: 'Tick',
  foxesLabel: 'Foxes',
  rabbitsLabel: 'Rabbits',
  berriesLabel: 'Berry Bushes',
  diversityLabel: 'Diversity',
  meanGenLabel: 'Gen',
  aboutButton: 'Guide',
  extinctBadge: 'EXTINCT',
  canvasAriaLabel: 'Predator-prey co-evolution ecosystem canvas',
  tabsAriaLabel: 'Simulation and analysis tabs',

  // Canvas Legend, Zoom & Behavior States
  legendAriaLabel: 'Ecosystem legend',
  legendFox: 'Fox (Predator)',
  legendRabbit: 'Rabbit (Prey)',
  legendBerryRipe: 'Ripe Bush',
  legendBerryEmpty: 'Regrowing',
  legendHint: 'Click to inspect · Scroll to zoom',
  resetView: 'Fit View',
  zoomInTitle: 'Zoom in',
  zoomOutTitle: 'Zoom out',
  energyShort: 'E',
  stateHunting: 'Hunting',
  stateFleeing: 'Fleeing',
  stateForaging: 'Foraging',
  stateMating: 'Seeking Mate',
  stateWandering: 'Wandering',
  behaviorLabel: 'Activity',

  // Tabs
  tabControls: 'Settings',
  tabCharts: 'Charts',
  tabInspector: 'Inspector',
  tabGaView: 'GA View',
  tabExperiments: 'Experiments',

  // Playback & Seed
  sectionPlayback: 'Simulation Control',
  play: 'Play',
  pause: 'Pause',
  step: 'Step',
  reset: 'Reset',
  apply: 'Apply',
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
  gaModeLabel: 'GA Mode',
  gaModeSteadyState: 'Steady-State',
  gaModeGenerational: 'Generational',
  selectionOperatorLabel: 'Selection Operator',
  selectionTournament: 'Tournament (k=3)',
  selectionRoulette: 'Roulette',
  mutationRateLabel: 'Mutation Rate',
  mutationSigmaLabel: 'Mutation σ (Range Fraction)',
  crossoverLabel: 'Crossover',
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
  sectionInitialCounts: 'Initial Population (Reset to Apply)',
  initialRabbitsLabel: 'Initial Rabbits',
  initialFoxesLabel: 'Initial Foxes',
  initialBerriesLabel: 'Berry Bushes',

  // Export
  sectionExport: 'Export',
  exportCsv: 'Download Metrics CSV',
  exportConfigJson: 'Download Config JSON',

  // Charts
  populationChartTitle: 'Population Dynamics (Lotka–Volterra)',
  phasePlotTitle: 'Phase Space Trajectory (Rabbits vs Foxes)',
  phaseXAxis: 'Rabbits (Prey)',
  phaseYAxis: 'Foxes (Predators)',
  geneChartTitle: 'Trait Evolution (Mean ± 1σ)',
  selectGeneLabel: 'Gene',
  seriesRabbitMean: 'Rabbit μ',
  seriesFoxMean: 'Fox μ',
  seriesRabbitHi: 'R +σ',
  seriesRabbitLo: 'R −σ',
  seriesFoxHi: 'F +σ',
  seriesFoxLo: 'F −σ',

  // Gene display names
  genes: {
    speed: 'Speed',
    visionRadius: 'Vision Radius',
    size: 'Size',
    fleeWeight: 'Flee Weight',
    foodWeight: 'Food Weight',
    mateWeight: 'Mate Weight',
    wanderWeight: 'Wander Weight',
  },
  geneAbbr: {
    speed: 'Sp',
    visionRadius: 'Vi',
    size: 'Sz',
    fleeWeight: 'Fl',
    foodWeight: 'Fo',
    mateWeight: 'Ma',
    wanderWeight: 'Wa',
  },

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
  speciesMeanTooltip: 'Species mean',
  ignoredByFoxes: '(inherited, unused by foxes)',

  // GA View Event Log
  gaLogTitle: 'GA Event Log (last 200)',
  gaClearLog: 'Clear',
  gaPauseOnNextSelection: 'Pause on next selection',
  gaWaitingForSelection: 'Waiting for next selection…',
  gaLogEmpty:
    'No GA events captured yet. Run the simulation to watch live selection, crossover, mutation, birth, and death events.',
  gaEventTypes: {
    selection: 'Selection',
    crossover: 'Crossover',
    mutation: 'Mutation',
    birth: 'Birth',
    death: 'Death',
  },
  gaWinnerLabel: 'winner',
  gaBitStripAria: 'Uniform crossover gene inheritance strip',
  gaParentLabel: 'Parent',
  gaChildLabel: 'Child',
  gaBirthFrozen: 'frozen pool',
  gaBirthAsexual: 'asexual',
  gaBirthSexual: 'sexual',
  gaCauseLabel: 'cause',
  gaDeathCauses: {
    starvation: 'starvation',
    predation: 'predation',
    oldAge: 'old age',
  },
  operatorNames: {
    tournament: 'Tournament',
    roulette: 'Roulette',
  },

  // Experiments
  experimentsTitle: 'Headless Batch Experiments',
  experimentsSubtitle: 'Paired-seed simulations running in a dedicated Web Worker',
  expTabA: 'Exp A',
  expTabB: 'Exp B',
  expTabC: 'Exp C',
  expTabD: 'Exp D',
  experimentADesc:
    'A1 (both evolving) vs A2 (random frozen rabbits) vs A3 (random frozen foxes) vs A4 (pre-evolved static foxes) vs A5 (pre-evolved static rabbits).',
  experimentBDesc:
    'Selection pressure comparison: Tournament (k=2, 3, 5) vs Roulette Wheel with both species evolving.',
  experimentCDesc:
    'Steady-State GA vs Classic Generational GA (1,500-tick epochs, elitism = 2, tournament k = 3).',
  experimentDDesc:
    'Generational Tournament (k = 3) vs Generational Roulette Wheel (whole-population selection, 1,500-tick epochs, elitism = 2).',
  seedsCountLabel: 'Seeds (Paired)',
  baseSeedLabel: 'Base Seed',
  tickLimitLabel: 'Tick Limit',
  runExperiment: 'Run Experiment',
  cancelExperiment: 'Cancel',
  ticksPerSecUnit: 'ticks/s',
  seedShort: 'seed',
  errorPrefix: 'Error',
  resultsSummaryTitle: 'Results Summary',
  colCondition: 'Condition',
  colExtinctionPct: 'Extinction %',
  colCoexMedianIqr: 'Coex Med (IQR)',
  colCvFR: 'CV (F/R)',
  colMinPopFR: 'MinPop (F/R)',
  colDivFR: 'Diversity (F/R)',
  frozenNaShort: 'n/a (frozen)',
  frozenNaFull: 'n/a (frozen)',
  selectionGradientTitle: 'Selection Pressure Gradient (Extinction % vs k)',
  rouletteRefLabel: 'Roulette',
  statsTestsTitle: 'Hypothesis Tests vs Baseline (Holm-Adjusted)',
  statExtinctionFisher: 'Extinction (Fisher)',
  statCoexistence: 'Coexistence time',
  statCvLabel: 'CV (F/R) p_adj',
  statMinPopLabel: 'MinPop (F/R) p_adj',
  statDiversityLabel: 'Diversity p_adj',
  boxPlotCoexTitle: 'Coexistence Time (Ticks)',
  boxPlotDivTitle: 'Final Diversity (Evolving Species Only)',
  medianCurvesTitle: 'Overlaid Median Population Curves',
  medianCurvesLegend: 'Solid = Median Rabbits, Dashed = Median Foxes',
  exportResultsJson: 'Export Results JSON',
  exportResultsCsv: 'Export Results CSV',
  experimentRunning: 'Running paired simulations…',
  experimentCancelled: 'Experiment cancelled.',
  conditionsShort: {
    A1_both_evolving: 'A1 Both',
    A2_rabbits_frozen: 'A2 R-Rand',
    A3_foxes_frozen: 'A3 F-Rand',
    A4_evolved_foxes_frozen: 'A4 F-Evol',
    A5_evolved_rabbits_frozen: 'A5 R-Evol',
    B1_tournament_k3: 'Tourn k=3',
    B2_roulette: 'Roulette',
    B3_tournament_k2: 'Tourn k=2',
    B4_tournament_k5: 'Tourn k=5',
    C1_steady_state: 'Steady-State',
    C2_generational: 'Generational',
    D1_gen_tournament_k3: 'Gen Tourn k=3',
    D2_gen_roulette: 'Gen Roulette',
  },

  // CIAO
  ciaoSectionTitle: 'CIAO Cross-Generation Arena',
  ciaoRunButton: 'Run Live CIAO',
  ciaoShowAvgButton: 'Eval Avg Heatmap',
  ciaoAvgHeatmapTitle: 'Averaged CIAO Matrix (All Surviving Eval Seeds)',
  ciaoCeilingNote: 'Max observed / ceiling',
  ciaoSignTestLabel: 'Sign test',
  ciaoHint:
    'Archives top 20 genomes every 1,000 ticks during live runs. Requires ≥ 2 archives per species.',
  ciaoHeatmapTitle: 'CIAO Matrix (Fox vs Ancestral Rabbits)',
  ciaoFoxAxis: 'Fox Archive Tick',
  ciaoRabbitAxis: 'Rabbit Archive Tick',
  ciaoScoreUnit: 'Rabbits caught / fox',
  ciaoFoxTrend: 'Fox progress',
  ciaoRabbitTrend: 'Rabbit defense',
  ciaoPer1kTicks: '/ 1k ticks',
  ciaoHoverVs: 'vs',

  // About / Guide Modal
  aboutTitle: 'Scientific & Genetic Algorithm Guide',
  aboutClose: 'Close',
  aboutStoryTitle: 'The Red Queen Effect',
  aboutStoryBody:
    'In evolutionary biology, the Red Queen hypothesis states that species must continuously adapt simply to maintain relative fitness against co-evolving adversaries. Here red foxes and rabbits co-evolve via either a steady-state or classic generational genetic algorithm with elitism.',
  aboutGenesTitle: 'Chromosome (7 Continuous Genes)',
  aboutGenesItems: [
    'Speed: Desired maximum velocity; effective speed is speed / √size, traded against quadratic movement cost (kMove · size · |v|²).',
    'Vision Radius: Forward sensory range (fox 120°, rabbit 240°), traded against continuous sensory cost (kVision · visionRadius).',
    'Size: Increases energy capacity and capture/resistance odds, traded against higher metabolism and slower acceleration.',
    'Flee / Food / Mate / Wander Weight: Normalized steering weights controlling evasion, foraging/pursuit, mate seeking, and exploration.',
  ],
  aboutOperatorsTitle: 'Fitness, Selection & GA Modes',
  aboutOperatorsItems: [
    'Fitness: α·(energy/capacity) + β·(age/maxAge) + γ·offspringCount (defaults 0.5 / 0.2 / 0.3). Used strictly for selection.',
    'Tournament (k=3) vs Roulette: Tournament applies scale-invariant rank pressure among k sampled mates; Roulette selects proportionally to fitness.',
    'Crossover & Mutation: Uniform crossover (50/50 per gene) + Gaussian mutation N(0, (σ·range)²) at probability p, clamped to valid gene bounds.',
    'Steady-State vs Generational (Elitism): Steady-state breeds continuously when energy ≥ threshold; generational evolves in 1,500-tick epochs copying the top 2 elites unchanged.',
    'Frozen Mode: Offspring sample from a fixed pool (initial random pool or pre-evolved tuning archive) with no crossover or mutation.',
  ],
};
