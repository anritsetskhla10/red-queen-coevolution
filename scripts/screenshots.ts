/**
 * Captures presentation screenshots into docs/screens/ using Playwright.
 *
 * Requires the Vite dev server (`npm run dev`) because it drives the app's Zustand
 * store through the dev module graph so every frame is reproducible (preset + tick).
 *
 *   npx tsx scripts/screenshots.ts                 # core shots + Experiments A and D
 *   npx tsx scripts/screenshots.ts --only=core     # main view, inspector, charts, GA view, CIAO
 *   npx tsx scripts/screenshots.ts --only=expA     # Experiment A panels (n=50 EVAL_SEEDS, ~6 min)
 *   npx tsx scripts/screenshots.ts --only=expD     # Experiment D panels (n=50 EVAL_SEEDS, ~2 min)
 *
 * Experiment panels show the canonical Node results (identical to RESULTS.md), computed here
 * and served to the real UI through a stubbed experiment worker; see captureExperiment.
 *   npx tsx scripts/screenshots.ts --url=http://localhost:5174
 */
import { mkdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium, type Browser, type Locator, type Page } from 'playwright';
import { ka } from '../src/i18n/ka';
import { DEFAULT_CONFIG } from '../src/sim/config';
import {
  EVAL_SEEDS,
  runExperimentBatch,
  type ExperimentId,
  type ExperimentResults,
} from '../src/sim/experiment';

type StoreModule = typeof import('../src/store/simStore');
type Part = 'core' | 'expA' | 'expD';

const OUT_DIR = resolve(import.meta.dirname, '..', 'docs', 'screens');
const STORE_MODULE_PATH = '/src/store/simStore.ts';
const VIEWPORT = { width: 1920, height: 1080 };
const STUB_RESPONSE_TIMEOUT_MS = 60_000;

function parseArgs(argv: readonly string[]): { url: string; parts: Part[] } {
  const get = (name: string) => argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1];
  const url = get('url') ?? 'http://localhost:5173';
  const only = get('only') ?? 'all';
  const all: Part[] = ['core', 'expA', 'expD'];
  if (only === 'all') return { url, parts: all };
  if (!all.includes(only as Part)) {
    throw new Error(`Unknown --only=${only}; expected one of: all, ${all.join(', ')}`);
  }
  return { url, parts: [only as Part] };
}

async function launchBrowser(): Promise<Browser> {
  // FAILURE: Playwright's bundled Chromium revision not downloaded → fall back to installed Chrome.
  if (existsSync(chromium.executablePath())) return chromium.launch();
  console.log('Bundled Chromium not found; using installed Google Chrome (channel: chrome).');
  return chromium.launch({ channel: 'chrome' });
}

async function openApp(browser: Browser, url: string): Promise<Page> {
  // Device scale 2: panel shots stay sharp on slides; full-window shots use scale 'css' (1920x1080).
  const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 2, locale: 'ka-GE' });
  // tsx/esbuild may wrap functions passed to page.evaluate with a __name helper that does not exist in the page.
  await context.addInitScript({ content: 'window.__name = (f) => f;' });
  await context.addInitScript({ content: "localStorage.setItem('red-queen-locale', 'ka');" });
  const page = await context.newPage();
  try {
    await page.goto(url, { waitUntil: 'networkidle' });
  } catch (err) {
    // FAILURE: dev server not running → halt with an actionable message.
    throw new Error(`Could not open ${url}. Start the dev server first (npm run dev).\n${String(err)}`);
  }
  await page.locator('.world-canvas').waitFor();
  await page.evaluate(() => document.fonts.ready);
  return page;
}

/** Applies a preset, pauses, and advances the world deterministically to `targetTick`. */
async function preparePreset(page: Page, presetId: string, targetTick: number): Promise<void> {
  await page.evaluate(
    async ({ modulePath, presetId, targetTick }) => {
      const { useSimStore } = (await import(/* @vite-ignore */ modulePath)) as StoreModule;
      const store = useSimStore.getState();
      store.setActiveTab('controls');
      store.setShowVisionCones(false);
      store.resetCamera();
      store.applyPreset(presetId);
      useSimStore.getState().setRunning(false);
      const world = useSimStore.getState().world;
      while (world.tick < targetTick) world.step();
      useSimStore.getState().bumpUiVersion();
    },
    { modulePath: STORE_MODULE_PATH, presetId, targetTick },
  );
}

async function settle(page: Page, ms = 700): Promise<void> {
  await page.waitForTimeout(ms);
}

async function shootPage(page: Page, name: string): Promise<void> {
  const path = resolve(OUT_DIR, `${name}.png`);
  await page.screenshot({ path, scale: 'css' });
  console.log(`  saved ${name}.png`);
}

/** Element shots keep the 2x device scale so sidebar panels stay sharp on slides. */
async function shootElement(page: Page, locator: Locator, name: string): Promise<void> {
  const count = await locator.count();
  // FAILURE: expected panel missing → halt instead of silently skipping a slide asset.
  if (count !== 1) throw new Error(`Expected exactly one element for ${name}, found ${count}`);
  await locator.scrollIntoViewIfNeeded();
  await settle(page, 500);
  await locator.screenshot({ path: resolve(OUT_DIR, `${name}.png`) });
  console.log(`  saved ${name}.png`);
}

function panel(page: Page, title: string): Locator {
  return page.locator('section.panel-card', { has: page.locator('.panel-card-title', { hasText: title }) });
}

async function setTab(page: Page, tab: 'controls' | 'charts' | 'inspector' | 'gaView' | 'experiments'): Promise<void> {
  await page.evaluate(
    async ({ modulePath, tab }) => {
      const { useSimStore } = (await import(/* @vite-ignore */ modulePath)) as StoreModule;
      useSimStore.getState().setActiveTab(tab);
    },
    { modulePath: STORE_MODULE_PATH, tab },
  );
}

async function captureCore(page: Page): Promise<void> {
  console.log('Core screenshots (preset "default", seed 606):');

  await preparePreset(page, 'default', 3000);
  await settle(page);
  await shootPage(page, '01-main-view');

  await page.evaluate(async (modulePath) => {
    const { useSimStore } = (await import(/* @vite-ignore */ modulePath)) as StoreModule;
    useSimStore.getState().setShowVisionCones(true);
    useSimStore.getState().setCamera(1.8, 800, 500);
  }, STORE_MODULE_PATH);
  await settle(page);
  await shootPage(page, '02-main-view-vision-cones');

  // Inspector: the fox with the highest generation at tick 3000, followed by the camera.
  await page.evaluate(async (modulePath) => {
    const { useSimStore } = (await import(/* @vite-ignore */ modulePath)) as StoreModule;
    const s = useSimStore.getState();
    s.setShowVisionCones(false);
    s.resetCamera();
    const foxes = s.world.animals.filter((a) => a.species === 'fox');
    if (foxes.length === 0) throw new Error('No foxes alive at the inspector tick');
    const pick = foxes.reduce((best, a) => (a.generation > best.generation ? a : best));
    s.selectAnimal(pick.id);
    useSimStore.getState().setActiveTab('inspector');
    useSimStore.getState().setFollowSelected(true);
    useSimStore.getState().setCamera(2.2);
  }, STORE_MODULE_PATH);
  await settle(page);
  await shootPage(page, '03-genome-inspector');

  // Charts after several predator–prey fluctuations.
  await preparePreset(page, 'default', 12000);
  await setTab(page, 'charts');
  await settle(page, 1200);
  await shootPage(page, '04-charts-tab');
  await shootElement(page, panel(page, ka.populationChartTitle), '04a-population-chart');
  await shootElement(page, panel(page, ka.phasePlotTitle), '04b-phase-plot');
  await shootElement(page, panel(page, ka.geneChartTitle), '04c-gene-chart');

  // GA view: the event log only records while the tab is open, so open it before stepping.
  // Stop on the first tick (after +300) whose last event is a sexual birth, so the newest
  // log entries read birth → mutation → crossover → selection for one offspring.
  await preparePreset(page, 'default', 2000);
  await setTab(page, 'gaView');
  await page.evaluate(async (modulePath) => {
    const { useSimStore } = (await import(/* @vite-ignore */ modulePath)) as StoreModule;
    const world = useSimStore.getState().world;
    const minTick = world.tick + 300;
    const maxTick = world.tick + 3000;
    for (;;) {
      world.step();
      const last = world.eventLog[world.eventLog.length - 1];
      const sexualBirth = last !== undefined && last.type === 'birth' && !last.asexual;
      if ((world.tick >= minTick && sexualBirth) || world.tick >= maxTick) break;
    }
    useSimStore.getState().bumpUiVersion();
  }, STORE_MODULE_PATH);
  await settle(page, 1200);
  await shootPage(page, '05-ga-view');
  await shootElement(page, page.locator('section.ga-log-card'), '05a-ga-event-log');

  // CIAO averaged heatmap (bundled n=27 eval-seed average, shown by default).
  await setTab(page, 'experiments');
  await settle(page, 1200);
  await shootElement(page, panel(page, ka.ciaoAvgHeatmapTitle), '06-ciao-heatmap');
}

const EVAL_TICK_LIMIT = 20_000;

/**
 * Runs the experiment in Node exactly as scripts/run-experiments.ts does. RESULTS.md is produced
 * this way; the browser's V8 can differ in the last bit of Math.atan2 & co., so an in-browser run
 * would not reproduce RESULTS.md exactly (see DECISIONS.md, M12.3).
 */
function computeCanonicalResults(experimentId: ExperimentId): ExperimentResults {
  const started = Date.now();
  const results = runExperimentBatch({
    experimentId,
    baseConfig: DEFAULT_CONFIG,
    seedCount: EVAL_SEEDS.length,
    baseSeed: EVAL_SEEDS[0],
    seeds: EVAL_SEEDS,
    tickLimit: EVAL_TICK_LIMIT,
  });
  // FAILURE: batch returned null (cancelled) → halt; there is nothing honest to render.
  if (!results) throw new Error(`${experimentId} returned no results`);
  console.log(`  computed in Node in ${Math.round((Date.now() - started) / 1000)}s`);
  return results;
}

/**
 * Replaces the app's experiment worker module with one that answers `start` with the canonical
 * Node results, so the real UI (tables, box plots, tests) renders exactly the RESULTS.md data.
 * The stub refuses any request that does not match the canonical EVAL setup.
 */
async function installCanonicalWorker(page: Page, results: ExperimentResults): Promise<void> {
  // JSON drops Infinity/NaN (e.g. Fisher odds ratios), so encode them and revive in the worker.
  const encoded = JSON.stringify(results, (_key, value: unknown) =>
    typeof value === 'number' && !Number.isFinite(value) ? `__num__${String(value)}` : value,
  );
  const expected = {
    experimentId: results.experimentId,
    seedCount: EVAL_SEEDS.length,
    baseSeed: EVAL_SEEDS[0],
    tickLimit: EVAL_TICK_LIMIT,
  };
  const body = `
const results = JSON.parse(${JSON.stringify(encoded)}, (k, v) =>
  typeof v === 'string' && v.startsWith('__num__') ? Number(v.slice(7)) : v);
const expected = ${JSON.stringify(expected)};
self.onmessage = (event) => {
  const msg = event.data;
  if (msg.type !== 'start') return;
  const r = msg.request;
  const ok = r.experimentId === expected.experimentId && r.seedCount === expected.seedCount &&
    r.baseSeed === expected.baseSeed && r.tickLimit === expected.tickLimit;
  self.postMessage(ok
    ? { type: 'complete', results }
    : { type: 'error', message: 'screenshot stub: request does not match canonical EVAL setup' });
};
export {};
`;
  // Context-level route so the dedicated worker's module request is intercepted too.
  const context = page.context();
  await context.unrouteAll();
  await context.route('**/src/worker/experiment.worker.ts*', (route) =>
    route.fulfill({ status: 200, contentType: 'text/javascript', body }),
  );
}

async function captureExperiment(
  page: Page,
  experimentId: ExperimentId,
  tabLabel: string,
  prefix: string,
): Promise<void> {
  console.log(`${tabLabel}: computing canonical results in Node on EVAL_SEEDS (n=50, 20,000 ticks)...`);
  const results = computeCanonicalResults(experimentId);
  await installCanonicalWorker(page, results);
  await preparePreset(page, 'default', 0);
  await setTab(page, 'experiments');
  await page.getByRole('button', { name: tabLabel, exact: true }).click();
  await page.getByRole('button', { name: ka.runExperiment, exact: true }).click();

  const summary = panel(page, ka.resultsSummaryTitle);
  const stubError = page.getByText('screenshot stub:');
  // FAILURE: stub rejected the request (UI settings drifted from the EVAL setup) → halt.
  await summary.or(stubError).first().waitFor({ timeout: STUB_RESPONSE_TIMEOUT_MS });
  if (await stubError.isVisible()) {
    throw new Error(`${experimentId}: ${await stubError.textContent()}`);
  }
  await settle(page, 1200);

  await shootElement(page, summary, `${prefix}-summary-table`);
  await shootElement(page, panel(page, ka.boxPlotCoexTitle), `${prefix}-boxplot-coexistence`);
  await shootElement(page, panel(page, ka.boxPlotDivTitle), `${prefix}-boxplot-diversity`);
  await shootElement(page, panel(page, ka.statsTestsTitle), `${prefix}-stat-tests`);
}

async function main(): Promise<void> {
  const { url, parts } = parseArgs(process.argv.slice(2));
  mkdirSync(OUT_DIR, { recursive: true });
  const browser = await launchBrowser();
  try {
    const page = await openApp(browser, url);
    if (parts.includes('core')) await captureCore(page);
    if (parts.includes('expA')) await captureExperiment(page, 'experimentA', ka.expTabA, '07-exp-a');
    if (parts.includes('expD')) await captureExperiment(page, 'experimentD', ka.expTabD, '08-exp-d');
  } finally {
    await browser.close();
  }
  console.log(`Done. Screenshots are in ${OUT_DIR}`);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
