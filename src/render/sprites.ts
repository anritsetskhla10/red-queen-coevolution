import { Animal, BerryBush, DeathEvent } from '../sim/entities';
import { SeededRng } from '../sim/rng';

const TWO_PI = Math.PI * 2;
const BIRTH_POP_TICKS = 14;

/**
 * Generates an offscreen deep forest green ground canvas with subtle organic noise
 * and a faint scientific coordinate grid. Drawn once per world size.
 */
export function createGroundCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // Base forest gradient
  const grad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.5,
    80,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.72,
  );
  grad.addColorStop(0, '#14291d');
  grad.addColorStop(0.65, '#0f2017');
  grad.addColorStop(1, '#0b1710');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  const rng = new SeededRng(0x51a7c0de);

  // Soft moss / undergrowth patches
  for (let i = 0; i < 140; i++) {
    const px = rng.range(0, width);
    const py = rng.range(0, height);
    const r = rng.range(24, 95);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(34, 84, 52, 0.08)' : 'rgba(10, 22, 15, 0.14)';
    ctx.beginPath();
    ctx.arc(px, py, r, 0, TWO_PI);
    ctx.fill();
  }

  // Subtle organic grain speckles
  for (let i = 0; i < 2400; i++) {
    const px = rng.range(0, width);
    const py = rng.range(0, height);
    const size = rng.range(1, 2.4);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(134, 197, 150, 0.05)' : 'rgba(6, 14, 9, 0.18)';
    ctx.fillRect(px, py, size, size);
  }

  // Faint scientific gridlines every 200 world units
  ctx.strokeStyle = 'rgba(148, 210, 170, 0.045)';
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
  // Elastic ease-out pop: 0.35 -> 1.18 -> 1.0
  if (t < 0.6) {
    const u = t / 0.6;
    return 0.35 + 0.83 * (1 - (1 - u) * (1 - u));
  }
  const u = (t - 0.6) / 0.4;
  return 1.18 - 0.18 * u;
}

/** Draws a procedural leafy berry bush with ripe or regrowing berries. */
export function drawBerryBush(ctx: CanvasRenderingContext2D, bush: BerryBush): void {
  const x = bush.x;
  const y = bush.y;
  const v = bush.seedVariant;
  const angle = v * TWO_PI;
  const radiusScale = 0.88 + v * 0.24;

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.arc(x + 1.5, y + 2, 10.5 * radiusScale, 0, TWO_PI);
  ctx.fill();

  // Outer leafy lobes
  ctx.fillStyle = '#1b432b';
  ctx.beginPath();
  ctx.arc(x, y, 9.2 * radiusScale, 0, TWO_PI);
  ctx.fill();

  ctx.fillStyle = '#255c3a';
  const rLobe = 5.4 * radiusScale;
  for (let i = 0; i < 3; i++) {
    const a = angle + (i * TWO_PI) / 3;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * 4.2 * radiusScale, y + Math.sin(a) * 4.2 * radiusScale, rLobe, 0, TWO_PI);
    ctx.fill();
  }

  // Highlight canopy center
  ctx.fillStyle = '#2f7247';
  ctx.beginPath();
  ctx.arc(x - 1, y - 1, 4.6 * radiusScale, 0, TWO_PI);
  ctx.fill();

  // Berries (ripe or regrowing buds)
  let growth = 1;
  if (!bush.available) {
    growth =
      bush.regrowDuration > 0
        ? Math.max(0, Math.min(1, 1 - bush.regrowTimer / bush.regrowDuration))
        : 0;
  }

  if (bush.available || growth > 0.35) {
    const berryScale = bush.available ? 1 : (growth - 0.35) / 0.65;
    const br = (1.1 + 1.15 * berryScale) * radiusScale;
    ctx.fillStyle = bush.available ? '#ef4444' : '#b4535a';

    for (let i = 0; i < 4; i++) {
      const ba = angle + 0.5 + i * 1.52;
      const dist = (3.0 + (i % 2) * 2.1) * radiusScale;
      const bx = x + Math.cos(ba) * dist;
      const by = y + Math.sin(ba) * dist;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, TWO_PI);
      ctx.fill();

      if (bush.available) {
        ctx.fillStyle = '#fecaca';
        ctx.beginPath();
        ctx.arc(bx - 0.5, by - 0.5, br * 0.36, 0, TWO_PI);
        ctx.fill();
        ctx.fillStyle = '#ef4444';
      }
    }
  }
}

/** Draws a procedural top-down rabbit with bounding hop animation, long ears, and white tail. */
export function drawRabbit(ctx: CanvasRenderingContext2D, animal: Animal, tick: number): void {
  const pop = getBirthPopScale(tick, animal.birthTick);
  const scale = animal.genome.size * pop;
  const speed = animal.speedMag;
  const hopPhase = tick * 0.25 * Math.max(speed, 0.35) + animal.id * 1.73;
  const hop = Math.abs(Math.sin(hopPhase));
  const stretchX = 1 + 0.14 * hop * Math.min(speed / 1.5, 1);
  const squashY = 1 - 0.08 * hop * Math.min(speed / 1.5, 1);

  ctx.save();
  ctx.translate(animal.x, animal.y);
  ctx.rotate(animal.heading);
  ctx.scale(scale * stretchX, scale * squashY);

  // Subtle shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(-0.5, 1.5 + hop * 0.9, 7.6, 5.2, 0, 0, TWO_PI);
  ctx.fill();

  // Fluffy white tail dot
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(-7.2, 0, 2.3, 0, TWO_PI);
  ctx.fill();

  // Rounded body
  ctx.fillStyle = '#d4c3aa';
  ctx.beginPath();
  ctx.ellipse(-0.5, 0, 6.8, 4.9, 0, 0, TWO_PI);
  ctx.fill();

  // Lighter back highlight
  ctx.fillStyle = '#ece2d0';
  ctx.beginPath();
  ctx.ellipse(-1.1, 0, 4.4, 3.0, 0, 0, TWO_PI);
  ctx.fill();

  // Head
  ctx.fillStyle = '#dfd0b8';
  ctx.beginPath();
  ctx.ellipse(5.1, 0, 3.5, 3.1, 0, 0, TWO_PI);
  ctx.fill();

  // Long ears swept slightly back
  ctx.fillStyle = '#c4ae91';
  ctx.beginPath();
  ctx.ellipse(2.2, -3.0, 4.2, 1.35, -0.42, 0, TWO_PI);
  ctx.ellipse(2.2, 3.0, 4.2, 1.35, 0.42, 0, TWO_PI);
  ctx.fill();

  ctx.fillStyle = '#e8b6bc';
  ctx.beginPath();
  ctx.ellipse(2.0, -3.0, 2.5, 0.6, -0.42, 0, TWO_PI);
  ctx.ellipse(2.0, 3.0, 2.5, 0.6, 0.42, 0, TWO_PI);
  ctx.fill();

  // Tiny dark eyes + nose
  ctx.fillStyle = '#18181b';
  ctx.beginPath();
  ctx.arc(6.5, -1.4, 0.75, 0, TWO_PI);
  ctx.arc(6.5, 1.4, 0.75, 0, TWO_PI);
  ctx.fill();

  ctx.restore();

  // Birth pop ring
  const birthAge = tick - animal.birthTick;
  if (birthAge >= 0 && birthAge < BIRTH_POP_TICKS) {
    const t = birthAge / BIRTH_POP_TICKS;
    ctx.strokeStyle = `rgba(56, 189, 248, ${(1 - t) * 0.65})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(animal.x, animal.y, (8 + t * 14) * animal.genome.size, 0, TWO_PI);
    ctx.stroke();
  }
}

/** Draws a procedural top-down wolf with 4-leg gait cycle, swaying tail, and pointed ears. */
export function drawWolf(ctx: CanvasRenderingContext2D, animal: Animal, tick: number): void {
  const pop = getBirthPopScale(tick, animal.birthTick);
  const scale = animal.genome.size * pop;
  const speed = animal.speedMag;
  const gaitPhase = tick * 0.28 * Math.max(speed, 0.3) + animal.id * 2.17;
  const stride = Math.sin(gaitPhase) * 3.1 * Math.min(speed / 1.4, 1.15);
  const tailSway = Math.sin(tick * 0.22 * Math.max(speed, 0.4) + animal.id) * 2.8;

  ctx.save();
  ctx.translate(animal.x, animal.y);
  ctx.rotate(animal.heading);
  ctx.scale(scale, scale);

  // Soft ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.beginPath();
  ctx.ellipse(-0.5, 2.0, 12.2, 6.2, 0, 0, TWO_PI);
  ctx.fill();

  // 4 animated legs (diagonal gait pairs)
  ctx.fillStyle = '#525d6b';
  // Front-left & back-right move together
  ctx.beginPath();
  ctx.ellipse(4.5 + stride, -4.8, 2.9, 1.35, 0.15, 0, TWO_PI);
  ctx.ellipse(-5.5 + stride, 4.8, 2.9, 1.35, -0.15, 0, TWO_PI);
  // Front-right & back-left move opposite
  ctx.ellipse(4.5 - stride, 4.8, 2.9, 1.35, -0.15, 0, TWO_PI);
  ctx.ellipse(-5.5 - stride, -4.8, 2.9, 1.35, 0.15, 0, TWO_PI);
  ctx.fill();

  // Swaying bushy tail
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 3.1;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-9.5, 0);
  ctx.quadraticCurveTo(-13.8, tailSway * 0.55, -17.2, tailSway);
  ctx.stroke();

  // Dark tail tip
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.arc(-17.2, tailSway, 1.6, 0, TWO_PI);
  ctx.fill();

  // Elongated torso
  ctx.fillStyle = '#7c8999';
  ctx.beginPath();
  ctx.ellipse(-0.8, 0, 10.6, 5.1, 0, 0, TWO_PI);
  ctx.fill();

  // Chest ruff
  ctx.fillStyle = '#9aa6b5';
  ctx.beginPath();
  ctx.ellipse(3.6, 0, 4.8, 4.6, 0, 0, TWO_PI);
  ctx.fill();

  // Darker dorsal spine stripe
  ctx.fillStyle = '#475569';
  ctx.beginPath();
  ctx.ellipse(-1.8, 0, 7.6, 2.1, 0, 0, TWO_PI);
  ctx.fill();

  // Head & tapered snout
  ctx.fillStyle = '#8b98a8';
  ctx.beginPath();
  ctx.ellipse(9.5, 0, 4.8, 3.4, 0, 0, TWO_PI);
  ctx.fill();

  ctx.fillStyle = '#6b7787';
  ctx.beginPath();
  ctx.ellipse(13.2, 0, 2.5, 1.7, 0, 0, TWO_PI);
  ctx.fill();

  // Pointed ears
  ctx.fillStyle = '#4b5563';
  ctx.beginPath();
  ctx.moveTo(7.4, -2.5);
  ctx.lineTo(5.6, -5.6);
  ctx.lineTo(9.8, -3.1);
  ctx.closePath();
  ctx.moveTo(7.4, 2.5);
  ctx.lineTo(5.6, 5.6);
  ctx.lineTo(9.8, 3.1);
  ctx.closePath();
  ctx.fill();

  // Nose tip & glowing amber predator eyes
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(15.2, 0, 1.1, 0, TWO_PI);
  ctx.fill();

  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(10.8, -1.5, 0.85, 0, TWO_PI);
  ctx.arc(10.8, 1.5, 0.85, 0, TWO_PI);
  ctx.fill();

  ctx.restore();

  // Birth pop ring
  const birthAge = tick - animal.birthTick;
  if (birthAge >= 0 && birthAge < BIRTH_POP_TICKS) {
    const t = birthAge / BIRTH_POP_TICKS;
    ctx.strokeStyle = `rgba(249, 115, 22, ${(1 - t) * 0.7})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(animal.x, animal.y, (10 + t * 18) * animal.genome.size, 0, TWO_PI);
    ctx.stroke();
  }
}

/** Draws a fading marker for recently deceased animals. */
export function drawDeathFade(
  ctx: CanvasRenderingContext2D,
  death: DeathEvent,
  tick: number,
  fadeDuration: number,
): void {
  const age = tick - death.tick;
  if (age < 0 || age >= fadeDuration) return;
  const progress = age / fadeDuration;
  const alpha = (1 - progress) * 0.55;
  const radius = (death.species === 'wolf' ? 10 : 7) * death.size * (1 + progress * 0.9);

  ctx.save();
  ctx.strokeStyle =
    death.species === 'wolf'
      ? `rgba(249, 115, 22, ${alpha})`
      : `rgba(248, 113, 113, ${alpha})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(death.x, death.y, radius, 0, TWO_PI);
  ctx.stroke();

  ctx.fillStyle =
    death.species === 'wolf'
      ? `rgba(148, 163, 184, ${alpha * 0.5})`
      : `rgba(226, 209, 184, ${alpha * 0.5})`;
  ctx.beginPath();
  ctx.arc(death.x, death.y, radius * 0.45, 0, TWO_PI);
  ctx.fill();
  ctx.restore();
}
