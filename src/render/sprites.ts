import { Animal, BerryBush, DeathEvent, ForageEvent } from '../sim/entities';
import { SeededRng } from '../sim/rng';

const TWO_PI = Math.PI * 2;
const BIRTH_POP_TICKS = 16;
const FORAGE_EFFECT_TICKS = 18;

/**
 * Generates an offscreen twilight-meadow forest canvas with layered clearings,
 * subtle grass texture, and a delicate coordinate grid for crisp figure-ground contrast.
 */
export function createGroundCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // Rich forest-meadow radial gradient (slightly brighter center for clear silhouette contrast)
  const grad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.5,
    100,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.74,
  );
  grad.addColorStop(0, '#193524');
  grad.addColorStop(0.65, '#13281c');
  grad.addColorStop(1, '#0d1d14');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  const rng = new SeededRng(0x51a7c0de);

  // Soft sunlit meadow clearings & subtle shadow basins
  for (let i = 0; i < 110; i++) {
    const px = rng.range(0, width);
    const py = rng.range(0, height);
    const r = rng.range(36, 120);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(52, 130, 78, 0.09)' : 'rgba(8, 20, 13, 0.13)';
    ctx.beginPath();
    ctx.arc(px, py, r, 0, TWO_PI);
    ctx.fill();
  }

  // Subtle meadow grass speckles
  for (let i = 0; i < 2200; i++) {
    const px = rng.range(0, width);
    const py = rng.range(0, height);
    const size = rng.range(1, 2.2);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(134, 214, 158, 0.065)' : 'rgba(7, 17, 11, 0.16)';
    ctx.fillRect(px, py, size, size);
  }

  // Delicate scientific gridlines every 200 world units
  ctx.strokeStyle = 'rgba(167, 224, 186, 0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 200; x < width; x += 200) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, height);
  }
  for (let y = 200; y < height; y += 200) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(width, y + 0.5);
  }
  ctx.stroke();

  return canvas;
}

function getBirthPopScale(tick: number, birthTick: number): number {
  const age = tick - birthTick;
  if (age < 0 || age >= BIRTH_POP_TICKS) return 1;
  const t = age / BIRTH_POP_TICKS;
  if (t < 0.6) {
    const u = t / 0.6;
    return 0.35 + 0.85 * (1 - (1 - u) * (1 - u));
  }
  const u = (t - 0.6) / 0.4;
  return 1.2 - 0.2 * u;
}

/**
 * Draws a procedural leafy berry bush.
 * Ripe bushes have vibrant emerald foliage and glowing ruby berries;
 * depleted bushes visibly dim to muted olive until berries regrow.
 */
export function drawBerryBush(ctx: CanvasRenderingContext2D, bush: BerryBush): void {
  const x = bush.x;
  const y = bush.y;
  const v = bush.seedVariant;
  const angle = v * TWO_PI;
  const radiusScale = 0.92 + v * 0.24;
  const ripe = bush.available;

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.arc(x + 1.5, y + 2.2, 11.2 * radiusScale, 0, TWO_PI);
  ctx.fill();

  // Outer canopy
  ctx.fillStyle = ripe ? '#14532d' : '#1b2e22';
  ctx.beginPath();
  ctx.arc(x, y, 10.2 * radiusScale, 0, TWO_PI);
  ctx.fill();

  // Overlapping leaf lobes
  ctx.fillStyle = ripe ? '#166534' : '#233a2c';
  const rLobe = 5.8 * radiusScale;
  for (let i = 0; i < 4; i++) {
    const a = angle + (i * TWO_PI) / 4;
    ctx.beginPath();
    ctx.arc(
      x + Math.cos(a) * 4.4 * radiusScale,
      y + Math.sin(a) * 4.4 * radiusScale,
      rLobe,
      0,
      TWO_PI,
    );
    ctx.fill();
  }

  // Canopy top highlight
  ctx.fillStyle = ripe ? '#228b49' : '#2b4736';
  ctx.beginPath();
  ctx.arc(x - 1.2, y - 1.2, 4.9 * radiusScale, 0, TWO_PI);
  ctx.fill();

  // Berries (ripe or visibly regrowing buds)
  let growth = 1;
  if (!ripe) {
    growth =
      bush.regrowDuration > 0
        ? Math.max(0, Math.min(1, 1 - bush.regrowTimer / bush.regrowDuration))
        : 0;
  }

  if (ripe || growth > 0.35) {
    const berryScale = ripe ? 1 : (growth - 0.35) / 0.65;
    const br = (1.3 + 1.45 * berryScale) * radiusScale;
    ctx.fillStyle = ripe ? '#f43f5e' : '#9f4a54';

    for (let i = 0; i < 5; i++) {
      const ba = angle + 0.4 + i * 1.25;
      const dist = (2.6 + (i % 2) * 2.7) * radiusScale;
      const bx = x + Math.cos(ba) * dist;
      const by = y + Math.sin(ba) * dist;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, TWO_PI);
      ctx.fill();

      if (ripe) {
        ctx.fillStyle = '#ffe4e6';
        ctx.beginPath();
        ctx.arc(bx - 0.6, by - 0.6, br * 0.38, 0, TWO_PI);
        ctx.fill();
        ctx.fillStyle = '#f43f5e';
      }
    }
  }
}

/**
 * Draws a crisp, high-contrast ivory-white meadow rabbit with long pink-lined ears,
 * fluffy cotton tail, bounding hop animation, and a subtle flee ripple when evading foxes.
 */
export function drawRabbit(ctx: CanvasRenderingContext2D, animal: Animal, tick: number): void {
  const pop = getBirthPopScale(tick, animal.birthTick);
  const scale = animal.genome.size * pop * 1.16;
  const speed = animal.speedMag;
  const hopPhase = tick * 0.26 * Math.max(speed, 0.35) + animal.id * 1.73;
  const hop = Math.abs(Math.sin(hopPhase));
  const stretchX = 1 + 0.15 * hop * Math.min(speed / 1.5, 1);
  const squashY = 1 - 0.08 * hop * Math.min(speed / 1.5, 1);

  // Subtle flee motion halo when actively escaping a fox
  if (animal.behaviorState === 'flee') {
    const pulse = 0.45 + 0.35 * Math.sin(tick * 0.35 + animal.id);
    ctx.strokeStyle = `rgba(56, 189, 248, ${pulse * 0.55})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(animal.x, animal.y, 11.5 * animal.genome.size, animal.heading + 2.1, animal.heading + 4.18);
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(animal.x, animal.y);
  ctx.rotate(animal.heading);
  ctx.scale(scale * stretchX, scale * squashY);

  // Contact shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.beginPath();
  ctx.ellipse(-0.5, 1.8 + hop * 1.0, 8.2, 5.6, 0, 0, TWO_PI);
  ctx.fill();

  // Fluffy snow-white cotton tail
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.arc(-7.6, 0, 2.7, 0, TWO_PI);
  ctx.fill();
  ctx.stroke();

  // Rounded ivory body with crisp dark outline for instant readability
  ctx.fillStyle = '#e2e8f0';
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.ellipse(-0.6, 0, 7.1, 5.2, 0, 0, TWO_PI);
  ctx.fill();
  ctx.stroke();

  // Bright fur highlight
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.ellipse(-1.2, 0, 4.9, 3.4, 0, 0, TWO_PI);
  ctx.fill();

  // Rounded head
  ctx.fillStyle = '#f1f5f9';
  ctx.beginPath();
  ctx.ellipse(5.3, 0, 3.8, 3.3, 0, 0, TWO_PI);
  ctx.fill();
  ctx.stroke();

  // Long ears swept slightly back with rose-pink interiors
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.ellipse(1.9, -3.3, 4.8, 1.55, -0.42, 0, TWO_PI);
  ctx.ellipse(1.9, 3.3, 4.8, 1.55, 0.42, 0, TWO_PI);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fda4af';
  ctx.beginPath();
  ctx.ellipse(1.7, -3.3, 3.0, 0.75, -0.42, 0, TWO_PI);
  ctx.ellipse(1.7, 3.3, 3.0, 0.75, 0.42, 0, TWO_PI);
  ctx.fill();

  // Glossy dark eyes & tiny pink nose
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(6.6, -1.5, 0.85, 0, TWO_PI);
  ctx.arc(6.6, 1.5, 0.85, 0, TWO_PI);
  ctx.fill();

  ctx.fillStyle = '#f472b6';
  ctx.beginPath();
  ctx.arc(8.8, 0, 0.7, 0, TWO_PI);
  ctx.fill();

  ctx.restore();

  // Birth pop halo
  const birthAge = tick - animal.birthTick;
  if (birthAge >= 0 && birthAge < BIRTH_POP_TICKS) {
    const t = birthAge / BIRTH_POP_TICKS;
    ctx.strokeStyle = `rgba(56, 189, 248, ${(1 - t) * 0.75})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(animal.x, animal.y, (9 + t * 16) * animal.genome.size, 0, TWO_PI);
    ctx.stroke();
  }
}

/**
 * Draws a vibrant procedural top-down red fox with a fiery russet coat,
 * white-tipped bushy swaying tail, black-tipped pointed ears, cream cheek ruffs,
 * and 4 dark-socked animated paws.
 */
export function drawFox(ctx: CanvasRenderingContext2D, animal: Animal, tick: number): void {
  const pop = getBirthPopScale(tick, animal.birthTick);
  const scale = animal.genome.size * pop * 1.22;
  const speed = animal.speedMag;
  const gaitPhase = tick * 0.3 * Math.max(speed, 0.3) + animal.id * 2.17;
  const stride = Math.sin(gaitPhase) * 3.2 * Math.min(speed / 1.4, 1.15);
  const tailSway = Math.sin(tick * 0.24 * Math.max(speed, 0.4) + animal.id) * 3.4;

  // Subtle warm hunting aura when fox has spotted prey
  if (animal.behaviorState === 'food') {
    ctx.fillStyle = 'rgba(251, 146, 60, 0.14)';
    ctx.beginPath();
    ctx.arc(animal.x, animal.y, 17 * animal.genome.size, 0, TWO_PI);
    ctx.fill();
  }

  ctx.save();
  ctx.translate(animal.x, animal.y);
  ctx.rotate(animal.heading);
  ctx.scale(scale, scale);

  // Soft ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
  ctx.beginPath();
  ctx.ellipse(-1.5, 2.2, 13.8, 6.2, 0, 0, TWO_PI);
  ctx.fill();

  // 4 animated dark-socked fox paws (diagonal gait pairs)
  ctx.fillStyle = '#1c1917';
  ctx.beginPath();
  ctx.ellipse(4.8 + stride, -4.6, 2.8, 1.35, 0.15, 0, TWO_PI);
  ctx.ellipse(-5.2 + stride, 4.6, 2.8, 1.35, -0.15, 0, TWO_PI);
  ctx.ellipse(4.8 - stride, 4.6, 2.8, 1.35, -0.15, 0, TWO_PI);
  ctx.ellipse(-5.2 - stride, -4.6, 2.8, 1.35, 0.15, 0, TWO_PI);
  ctx.fill();

  // Iconic bushy red-orange tail with bright snow-white tip
  ctx.save();
  ctx.fillStyle = '#ea580c';
  ctx.strokeStyle = 'rgba(24, 12, 6, 0.72)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-8.2, -1.6);
  ctx.quadraticCurveTo(-14.5, tailSway * 0.5 - 4.0, -20.5, tailSway);
  ctx.quadraticCurveTo(-14.5, tailSway * 0.5 + 4.0, -8.2, 1.6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Bright white bushy tail tip
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.ellipse(-18.6, tailSway * 0.92, 3.3, 2.1, tailSway * 0.08, 0, TWO_PI);
  ctx.fill();
  ctx.restore();

  // Sleek russet-orange torso with crisp dark outline
  ctx.fillStyle = '#ea580c';
  ctx.strokeStyle = 'rgba(24, 12, 6, 0.78)';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.ellipse(-0.6, 0, 10.2, 4.9, 0, 0, TWO_PI);
  ctx.fill();
  ctx.stroke();

  // Bright fiery-orange back highlight
  ctx.fillStyle = '#fb923c';
  ctx.beginPath();
  ctx.ellipse(-0.2, 0, 7.6, 2.9, 0, 0, TWO_PI);
  ctx.fill();

  // Warm cream chest / shoulder ruff
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.ellipse(4.6, 0, 3.6, 4.1, 0, 0, TWO_PI);
  ctx.fill();

  // Fox head (distinctive triangular wedge)
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.moveTo(6.2, -4.3);
  ctx.quadraticCurveTo(10.8, -3.5, 15.8, 0);
  ctx.quadraticCurveTo(10.8, 3.5, 6.2, 4.3);
  ctx.quadraticCurveTo(4.6, 0, 6.2, -4.3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cream cheek tufts
  ctx.fillStyle = '#fffbeb';
  ctx.beginPath();
  ctx.ellipse(8.2, -2.7, 2.3, 1.2, -0.35, 0, TWO_PI);
  ctx.ellipse(8.2, 2.7, 2.3, 1.2, 0.35, 0, TWO_PI);
  ctx.fill();

  // Pointed fox ears with unmistakable dark black tips
  ctx.fillStyle = '#c2410c';
  ctx.beginPath();
  ctx.moveTo(7.0, -2.6);
  ctx.lineTo(4.4, -6.4);
  ctx.lineTo(9.8, -3.3);
  ctx.closePath();
  ctx.moveTo(7.0, 2.6);
  ctx.lineTo(4.4, 6.4);
  ctx.lineTo(9.8, 3.3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Black ear tips
  ctx.fillStyle = '#18181b';
  ctx.beginPath();
  ctx.moveTo(5.5, -4.8);
  ctx.lineTo(4.4, -6.4);
  ctx.lineTo(6.9, -5.0);
  ctx.closePath();
  ctx.moveTo(5.5, 4.8);
  ctx.lineTo(4.4, 6.4);
  ctx.lineTo(6.9, 5.0);
  ctx.closePath();
  ctx.fill();

  // Sharp black nose tip
  ctx.fillStyle = '#09090b';
  ctx.beginPath();
  ctx.arc(15.6, 0, 1.25, 0, TWO_PI);
  ctx.fill();

  // Crisp bright golden eyes with dark pupils
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(10.6, -1.5, 1.05, 0, TWO_PI);
  ctx.arc(10.6, 1.5, 1.05, 0, TWO_PI);
  ctx.fill();

  ctx.fillStyle = '#18181b';
  ctx.beginPath();
  ctx.arc(10.9, -1.5, 0.5, 0, TWO_PI);
  ctx.arc(10.9, 1.5, 0.5, 0, TWO_PI);
  ctx.fill();

  ctx.restore();

  // Birth pop halo
  const birthAge = tick - animal.birthTick;
  if (birthAge >= 0 && birthAge < BIRTH_POP_TICKS) {
    const t = birthAge / BIRTH_POP_TICKS;
    ctx.strokeStyle = `rgba(251, 146, 60, ${(1 - t) * 0.8})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(animal.x, animal.y, (11 + t * 20) * animal.genome.size, 0, TWO_PI);
    ctx.stroke();
  }
}

/** Draws a crisp compact floating energy pill above an animal. */
export function drawEnergyBar(ctx: CanvasRenderingContext2D, animal: Animal): void {
  const ratio = Math.max(0, Math.min(1, animal.energy / Math.max(1, animal.maxEnergy)));
  const barW = animal.species === 'fox' ? 24 : 18;
  const barH = 3.2;
  const yOff = (animal.species === 'fox' ? 15 : 11.5) * animal.genome.size;
  const x = animal.x - barW * 0.5;
  const y = animal.y - yOff;

  ctx.fillStyle = 'rgba(9, 15, 20, 0.78)';
  ctx.fillRect(x - 0.5, y - 0.5, barW + 1, barH + 1);

  ctx.fillStyle = ratio > 0.55 ? '#22c55e' : ratio > 0.28 ? '#f59e0b' : '#ef4444';
  ctx.fillRect(x, y, barW * ratio, barH);
}

/** Draws a subtle emerald ring sparkle when a rabbit eats a berry. */
export function drawForageSparkle(
  ctx: CanvasRenderingContext2D,
  ev: ForageEvent,
  tick: number,
): void {
  const age = tick - ev.tick;
  if (age < 0 || age >= FORAGE_EFFECT_TICKS) return;
  const t = age / FORAGE_EFFECT_TICKS;
  const alpha = (1 - t) * 0.65;
  ctx.strokeStyle = `rgba(74, 222, 128, ${alpha})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ev.x, ev.y, 7 + t * 13, 0, TWO_PI);
  ctx.stroke();
}

/** Draws a clear predation burst or soft natural death fade-out marker. */
export function drawDeathFade(
  ctx: CanvasRenderingContext2D,
  death: DeathEvent,
  tick: number,
  fadeDuration: number,
): void {
  const age = tick - death.tick;
  if (age < 0 || age >= fadeDuration) return;
  const progress = age / fadeDuration;
  const alpha = (1 - progress) * 0.75;
  const radius = (death.species === 'fox' ? 12 : 8.5) * death.size * (1 + progress * 1.15);

  ctx.save();
  if (death.cause === 'predation') {
    // Dramatic crimson-amber burst for fox catch events
    ctx.strokeStyle = `rgba(248, 113, 113, ${alpha})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(death.x, death.y, radius, 0, TWO_PI);
    ctx.stroke();

    ctx.fillStyle = `rgba(239, 68, 68, ${alpha * 0.35})`;
    ctx.beginPath();
    ctx.arc(death.x, death.y, radius * 0.55, 0, TWO_PI);
    ctx.fill();
  } else {
    ctx.strokeStyle =
      death.species === 'fox'
        ? `rgba(251, 146, 60, ${alpha * 0.7})`
        : `rgba(203, 213, 225, ${alpha * 0.6})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(death.x, death.y, radius, 0, TWO_PI);
    ctx.stroke();
  }
  ctx.restore();
}
