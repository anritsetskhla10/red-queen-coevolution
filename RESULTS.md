# Experimental Results

All formal evaluations were executed headlessly using the deterministic simulation engine (`src/sim/experiment.ts` via `npx tsx scripts/run-experiments.ts`) on the held-out evaluation seed set **`EVAL_SEEDS = 10001..10050`** (`n = 50` paired seeds per condition, **20,000 ticks** per run). Parameters and pre-evolved pools (`src/sim/data/evolvedFoxPool.json`, `src/sim/data/evolvedRabbitPool.json`) were calibrated exclusively on **`TUNING_SEEDS = 1..30`** (`A1` tuning coexistence: 20/30 = 66.7%) and frozen prior to running any evaluation seed. Two independent re-runs on `EVAL_SEEDS[0..1]` confirmed bit-for-bit identical outputs across Experiments A, B, and C.

Statistical comparisons against each experiment's baseline use two-sided **Fisher's exact test** on extinction counts and two-sided tie-corrected **Mann–Whitney U tests** on continuous metrics, with **Holm–Bonferroni** step-down adjustment ($p_{\text{adj}}$) applied across conditions within each metric family ($\alpha = 0.05$). Diversity is computed exclusively over evolving species; frozen species are marked `n/a (frozen)`.

---

## Experiment A — Co-evolution vs One-Sided Evolution & Pre-Evolved Static Bots

**Hypothesis:** Mutual co-evolution (A1) sustains longer coexistence and lower oscillation amplitude than one-sided evolution (A2–A5), and replacing weak random frozen predators (A3) with pre-evolved static predators (A4) causes severe prey collapse.

**Design:** Paired `n = 50` (`10001..10050`, 20,000 ticks, steady-state GA, Tournament `k = 3`, throughput `5,444 ticks/s`):
- **A1:** Both species evolving (baseline).
- **A2:** Foxes evolving, rabbits frozen (uniform random initial pool).
- **A3:** Rabbits evolving, foxes frozen (uniform random initial pool).
- **A4:** Rabbits evolving, foxes frozen (pre-evolved tuning-seed pool — "strong static bot").
- **A5:** Foxes evolving, rabbits frozen (pre-evolved tuning-seed pool — mirror case).

### Summary Metrics

| Condition | Ext % (n) | Fox/Rab Ext | Coex Med (IQR) | Fox CV Med (IQR) | Rab CV Med (IQR) | MinFox Med (IQR) | MinRab Med (IQR) | Evolving Div (F / R) | Speed Slope /1k (F / R) | Vision Slope /1k (F / R) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **A1: Both Evolving** | 46.0% (23/50) | 23 / 15 | 20,000 (11,823) | 0.470 (0.184) | 0.612 (0.267) | 2 (7) | 3 (13) | 0.030 / 0.077 | +0.051 / +0.040 | +1.14 / +0.20 |
| **A2: Foxes Evolving / Rabbits Frozen (Random)** | 58.0% (29/50) | 29 / 29 | 16,400 (13,637) | 0.424 (0.182) | 0.788 (0.156) | 0 (6) | 0 (4) | 0.000 / n/a (frozen) | +0.023 / n/a (frozen) | +2.65 / n/a (frozen) |
| **A3: Rabbits Evolving / Foxes Frozen (Random)** | 6.0% (3/50) | 3 / 1 | 20,000 (0) | 0.262 (0.081) | 0.300 (0.089) | 20 (4) | 39 (23) | n/a (frozen) / 0.114 | n/a (frozen) / +0.009 | n/a (frozen) / −0.57 |
| **A4: Rabbits Evolving / Foxes Frozen (Pre-evolved)** | 66.0% (33/50) | 33 / 27 | 3,372 (18,615) | 0.393 (0.269) | 0.958 (0.500) | 0 (2) | 0 (2) | n/a (frozen) / 0.000 | n/a (frozen) / +0.022 | n/a (frozen) / +0.51 |
| **A5: Foxes Evolving / Rabbits Frozen (Pre-evolved)** | 8.0% (4/50) | 4 / 0 | 20,000 (0) | 0.214 (0.100) | 0.355 (0.172) | 14 (8) | 18 (24) | 0.075 / n/a (frozen) | +0.044 / n/a (frozen) | +0.47 / n/a (frozen) |

### Hypothesis Tests vs A1 (Raw $p$ / Holm-Adjusted $p_{\text{adj}}$)

| Comparison | Fisher Ext (OR, $p$ / $p_{\text{adj}}$) | Coex $U$ ($p$ / $p_{\text{adj}}$) | Fox CV $U$ ($p$ / $p_{\text{adj}}$) | Rab CV $U$ ($p$ / $p_{\text{adj}}$) | MinFox $U$ ($p$ / $p_{\text{adj}}$) | MinRab $U$ ($p$ / $p_{\text{adj}}$) | Evolving Div $U$ ($p$ / $p_{\text{adj}}$) |
|---|---:|---:|---:|---:|---:|---:|---:|
| **A1 vs A2 (R-Rand)** | OR=0.62, 0.3170 / 0.3170 | 1133.5 (0.3965 / 0.3965) | 1052.0 (0.1733 / 0.1733) | 597.0 (<0.0001 / <0.0001) | 1093.5 (0.2458 / 0.2458) | 827.0 (0.0023 / 0.0023) | 895.5 (0.0107 / 0.0215) |
| **A1 vs A3 (F-Rand)** | OR=13.35, <0.0001 / <0.0001 | 749.5 (<0.0001 / <0.0001) | 385.0 (<0.0001 / <0.0001) | 87.0 (<0.0001 / <0.0001) | 173.0 (<0.0001 / <0.0001) | 113.0 (<0.0001 / <0.0001) | 66.5 (<0.0001 / <0.0001) |
| **A1 vs A4 (F-Evol)** | OR=0.44, 0.0693 / 0.1385 | 693.5 (0.0001 / 0.0001) | 937.0 (0.0312 / 0.0624) | 575.0 (<0.0001 / <0.0001) | 915.0 (0.0110 / 0.0221) | 735.5 (0.0002 / 0.0005) | 1138.5 (0.4265 / 0.4265) |
| **A1 vs A5 (R-Evol)** | OR=9.80, <0.0001 / 0.0001 | 758.0 (<0.0001 / <0.0001) | 316.0 (<0.0001 / <0.0001) | 118.0 (<0.0001 / <0.0001) | 343.5 (<0.0001 / <0.0001) | 375.0 (<0.0001 / <0.0001) | 760.0 (0.0007 / 0.0021) |

**Verdict:** **Partially supported / mixed** — the general claim that *all* one-sided evolution destabilizes the system is **Not supported** (A3 and A5 are significantly more stable than A1), whereas the game-AI hypothesis that **unadapted prey vs optimized static predators collapses (A4 vs A1)** is **Supported** ($p_{\text{adj}} = 0.0001$ on coexistence time), and **A2 vs A1** shows significantly higher prey oscillation amplitude ($p_{\text{adj}} < 0.0001$) and lower minimum prey population ($p_{\text{adj}} = 0.0023$) despite non-significant extinction-rate differences ($p_{\text{adj}} = 0.317$).

**Interpretation:** Freezing random foxes (A3) produces the highest coexistence rate (94%, $p_{\text{adj}} < 0.0001$) specifically because uniform random predators carry poor foraging/wander weights and never generate lethal predation surges, causing rabbits to relax selection on vision (`−0.57/1k`). When those weak static predators are replaced by pre-evolved static bots (A4), the effect reverses dramatically: median coexistence drops from `20,000` to `3,372` ticks ($p_{\text{adj}} = 0.0001$) and rabbit CV rises to `0.958` ($p_{\text{adj}} < 0.0001$), demonstrating why dropping an already-optimized static bot against a naive adapting population causes immediate collapse. Conversely, pre-evolved static rabbits (A5) buffer early predator overshoot (0/50 rabbit extinctions, 92% coexistence, $p_{\text{adj}} = 0.0001$), showing that ecological instability in this model is driven asymmetrically by **predator-over-prey advantage** (A2, A4) rather than one-sidedness per se. Under mutual co-evolution (A1), both species maintain positive arms-race slopes (`+0.051` and `+0.040` speed/1k ticks) without the immediate catastrophic collapse of A4, though finite-population spatial troughs (`MinFox = 2, MinRab = 3`) still cause 46% extinction on held-out seeds compared to 33% on the 30 tuning seeds.

---

## Experiment B — Selection Operator & Selection-Pressure Gradient

**Hypothesis:** Tournament selection (`k = 3`) and fitness-proportional Roulette selection produce measurably different extinction rates, coexistence durations, and genetic diversity; varying tournament size (`k = 2, 3, 5`) produces a monotonic selection-pressure gradient.

**Design:** Paired `n = 50` (`10001..10050`, 20,000 ticks, both species evolving, steady-state GA, throughput `6,009 ticks/s`).

### Summary Metrics

| Condition | Ext % (n) | Fox/Rab Ext | Coex Med (IQR) | Fox CV Med (IQR) | Rab CV Med (IQR) | MinFox Med (IQR) | MinRab Med (IQR) | Evolving Div (F / R) | Speed Slope /1k (F / R) | Vision Slope /1k (F / R) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **B1: Tournament (k = 3)** | 46.0% (23/50) | 23 / 15 | 20,000 (11,823) | 0.470 (0.184) | 0.612 (0.267) | 2 (7) | 3 (13) | 0.030 / 0.077 | +0.051 / +0.040 | +1.14 / +0.20 |
| **B2: Roulette Wheel** | 32.0% (16/50) | 16 / 14 | 20,000 (10,023) | 0.464 (0.211) | 0.548 (0.189) | 3 (9) | 5 (9) | 0.044 / 0.087 | +0.049 / +0.037 | +1.10 / +0.38 |
| **B3: Tournament (k = 2)** | 38.0% (19/50) | 19 / 11 | 20,000 (9,135) | 0.457 (0.186) | 0.576 (0.190) | 5 (9) | 5 (12) | 0.049 / 0.091 | +0.044 / +0.043 | +0.99 / +0.21 |
| **B4: Tournament (k = 5)** | 34.0% (17/50) | 17 / 13 | 20,000 (7,905) | 0.453 (0.189) | 0.543 (0.190) | 4 (7) | 6 (13) | 0.049 / 0.091 | +0.050 / +0.028 | +1.10 / +0.17 |

### Hypothesis Tests vs B1 (Raw $p$ / Holm-Adjusted $p_{\text{adj}}$)

| Comparison | Fisher Ext (OR, $p$ / $p_{\text{adj}}$) | Coex $U$ ($p$ / $p_{\text{adj}}$) | Fox CV $U$ ($p$ / $p_{\text{adj}}$) | Rab CV $U$ ($p$ / $p_{\text{adj}}$) | MinFox $U$ ($p$ / $p_{\text{adj}}$) | MinRab $U$ ($p$ / $p_{\text{adj}}$) | Evolving Div $U$ ($p$ / $p_{\text{adj}}$) |
|---|---:|---:|---:|---:|---:|---:|---:|
| **B1 (k=3) vs B2 (Roulette)** | OR=1.81, 0.2184 / 0.6553 | 1087.0 (0.2026 / 0.6079) | 1236.0 (0.9259 / 1.0000) | 1068.0 (0.2109 / 0.4217) | 1080.5 (0.2293 / 0.4459) | 1228.5 (0.8834 / 1.0000) | 1055.0 (0.1746 / 0.1746) |
| **B1 (k=3) vs B3 (k=2)** | OR=1.39, 0.5436 / 0.6553 | 1127.5 (0.3485 / 0.6971) | 1151.0 (0.4971 / 1.0000) | 1069.0 (0.2134 / 0.4217) | 1048.0 (0.1486 / 0.4459) | 1163.5 (0.5493 / 1.0000) | 971.5 (0.0532 / 0.1077) |
| **B1 (k=3) vs B4 (k=5)** | OR=1.65, 0.3074 / 0.6553 | 1139.5 (0.3918 / 0.6971) | 1133.0 (0.4219 / 1.0000) | 1025.0 (0.1217 / 0.3651) | 1054.5 (0.1644 / 0.4459) | 1185.5 (0.6553 / 1.0000) | 948.5 (0.0359 / 0.1077) |

**Verdict:** **Not supported.**

**Interpretation:** Across 50 paired held-out seeds, no comparison between Tournament (`k = 2, 3, 5`) and Roulette reaches statistical significance after Holm–Bonferroni correction (all $p_{\text{adj}} \ge 0.1077$), and extinction rates (`38%`, `46%`, `34%` across `k = 2, 3, 5`; `32%` for Roulette) show no monotonic gradient. In a spatial steady-state ecosystem, **ecological viability selection**—surviving starvation and predation long enough to reach `reproThreshold`—acts as a far stronger evolutionary filter than mate selection within the small local set of eligible neighbors inside `visionRadius`. Moreover, whenever an animal reproduces with 0 or 1 nearby mate candidates, Tournament and Roulette produce identical offspring, further attenuating operator differences. The apparent Tournament advantage observed earlier at `n = 20` did not replicate at `n = 50` on held-out seeds and was attributable to small-sample variance.

---

## Experiment C — Steady-State GA vs Classic Generational GA

**Hypothesis:** Classic generational evolution (1,500-tick epochs, population reset to fixed initial sizes, top-2 elitism) produces different extinction risk, population oscillation dynamics, and evolutionary rates than continuous steady-state reproduction.

**Design:** Paired `n = 50` (`10001..10050`, 20,000 ticks, Tournament `k = 3`, both species evolving, throughput `6,247 ticks/s`).

### Summary Metrics

| Condition | Ext % (n) | Fox/Rab Ext | Coex Med (IQR) | Fox CV Med (IQR) | Rab CV Med (IQR) | MinFox Med (IQR) | MinRab Med (IQR) | Evolving Div (F / R) | Speed Slope /1k (F / R) | Vision Slope /1k (F / R) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **C1: Steady-State GA** | 46.0% (23/50) | 23 / 15 | 20,000 (11,823) | 0.470 (0.184) | 0.612 (0.267) | 2 (7) | 3 (13) | 0.030 / 0.077 | +0.051 / +0.040 | +1.14 / +0.20 |
| **C2: Generational GA (1500-tick epochs, elitism=2)** | 32.0% (16/50) | 9 / 16 | 20,000 (3,818) | 0.045 (0.034) | 0.634 (0.224) | 13 (9) | 4 (10) | 0.084 / 0.052 | +0.015 / +0.039 | +0.66 / −0.05 |

### Hypothesis Tests (C1 vs C2)

| Comparison | Fisher Ext (OR, $p$) | Coex $U$ ($p$) | Fox CV $U$ ($p$) | Rab CV $U$ ($p$) | MinFox $U$ ($p$) | MinRab $U$ ($p$) | Evolving Div $U$ ($p$) |
|---|---:|---:|---:|---:|---:|---:|---:|
| **C1 vs C2** | OR=1.81, 0.2184 | 969.0 (**0.0279**) | 0.0 (**<0.0001**) | 1235.0 (0.9204) | 547.0 (**<0.0001**) | 1235.0 (0.9191) | 1001.5 (0.0851) |

**Verdict:** **Supported** on coexistence duration ($p = 0.0279$), predator oscillation amplitude ($p < 0.0001$), and minimum predator population ($p < 0.0001$); **Inconclusive** on binary extinction counts ($p = 0.2184$).

**Interpretation:** Generational GA yields significantly longer coexistence distribution (IQR shrinks from `11,823` to `3,818`, $p = 0.0279$) and dramatically dampens fox population volatility (Fox CV drops from `0.470` to `0.045`, MinFox rises from `2` to `13`, both $p < 0.0001$) because fox counts reset to 20 every 1,500 ticks rather than undergoing multi-cycle Lotka–Volterra booms. Because generational mode runs only 13 synchronized epochs over 20,000 ticks, predator trait adaptation is slower (`+0.015` vs `+0.051` fox speed/1k ticks) and retains higher fox diversity (`0.084` vs `0.030`). Extinctions in generational mode still occur in 32% of runs when foxes consume all 120 rabbits within a single 1,500-tick epoch before repopulation occurs (`16/50` rabbit extinctions).

---

## CIAO — Current Individual vs Ancestral Opponents

**Hypothesis:** Under mutual co-evolution (A1), newer archived foxes catch more ancestral rabbits than older foxes (`foxProgressSlope > 0`), while newer archived rabbits evade foxes better than older rabbits (`rabbitDefenseSlope < 0`).

**Design:** Top-20 fitness-ranked genomes archived every 1,000 ticks (`21 × 21` archive matrix, ticks `0..20,000`) across the first 3 surviving held-out evaluation seeds (`10003`, `10005`, `10006`). Each `(k, j)` pair played in a deterministic `800 × 500` headless arena (20 foxes vs 60 rabbits, 1,500 ticks, no reproduction; score = rabbits caught per fox).

| Eval Seed | Matrix Size | Score Min / Max | Fox(0) vs Rab(0) | Fox(20k) vs Rab(0) | Fox(0) vs Rab(20k) | Fox(20k) vs Rab(20k) | Fox Progress Slope (/1k) | Rabbit Defense Slope (/1k) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| **10003** | 21 × 21 | 1.35 / 3.00 | 2.30 | 2.85 | 2.55 | 2.85 | **+0.0129** | **−0.0163** |
| **10005** | 21 × 21 | 1.30 / 3.00 | 2.50 | 2.90 | 1.85 | 2.45 | **+0.0245** | **−0.0065** |
| **10006** | 21 × 21 | 1.45 / 3.00 | 2.65 | 3.00 | 1.70 | 2.25 | **+0.0212** | **−0.0300** |

**Verdict:** **Supported.**

**Interpretation:** All three held-out surviving runs exhibit the directional Red Queen arms-race signature: positive fox progress slopes (`+0.0129` to `+0.0245` catches/fox per 1k ticks) paired with negative rabbit defense slopes (`−0.0065` to `−0.0300`). In seeds `10005` and `10006`, evolved foxes at tick 20,000 nearly sweep ancestral tick-0 rabbits (`2.90–3.00` catches/fox), ancestral tick-0 foxes struggle against evolved tick-20,000 rabbits (`1.70–1.85`), and contemporary tick-20,000 matchups return near the initial balance (`2.25–2.45`). Even though extinction rates remain non-zero under finite spatial populations, the CIAO arena confirms genuine reciprocal co-adaptation between both species.
