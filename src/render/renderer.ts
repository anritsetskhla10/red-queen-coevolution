import { getSpeciesConfig } from '../sim/config';
import { Animal } from '../sim/entities';
import { toroidalDelta } from '../sim/spatialHash';
import { World } from '../sim/world';
import {
  createGroundCanvas,
  drawBerryBush,
  drawDeathFade,
  drawRabbit,
  drawWolf,
} from './sprites';

export interface RenderOptions {
  showVisionCones: boolean;
  showFps: boolean;
  showTrail: boolean;
  selectedAnimalId: number | null;
  followSelected: boolean;
}

interface CameraTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
  camX: number;
  camY: number;
  following: boolean;
}

const MAX_TRAIL_POINTS = 70;
const FOLLOW_ZOOM_MULTIPLIER = 2.35;

export class WorldRenderer {
  private groundCanvas: HTMLCanvasElement | null = null;
  private groundWidth = 0;
  private groundHeight = 0;

  private lastTransform: CameraTransform = {
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    camX: 0,
    camY: 0,
    following: false,
  };

  // Trail buffer for selected animal (no allocations per tick)
  private trackedAnimalId: number | null = null;
  private trailX = new Float64Array(MAX_TRAIL_POINTS);
  private trailY = new Float64Array(MAX_TRAIL_POINTS);
  private trailCount = 0;
  private trailHead = 0;
  private lastTrailTick = -1;

  // Smoothed FPS tracker
  private fpsFrameCount = 0;
  private fpsLastTime = 0;
  private currentFps = 60;

  render(
    ctx: CanvasRenderingContext2D,
    canvas: HTMLCanvasElement,
    world: World,
    options: RenderOptions,
    nowMs = performance.now(),
  ): void {
    this.updateFps(nowMs);

    const worldW = world.config.worldWidth;
    const worldH = world.config.worldHeight;
    if (!this.groundCanvas || this.groundWidth !== worldW || this.groundHeight !== worldH) {
      this.groundCanvas = createGroundCanvas(worldW, worldH);
      this.groundWidth = worldW;
      this.groundHeight = worldH;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = canvas.clientWidth || canvas.width;
    const cssH = canvas.clientHeight || canvas.height;
    const targetW = Math.max(1, Math.round(cssW * dpr));
    const targetH = Math.max(1, Math.round(cssH * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Clear letterbox background
    ctx.fillStyle = '#070e0a';
    ctx.fillRect(0, 0, cssW, cssH);

    const selected =
      options.selectedAnimalId !== null ? world.getAnimalById(options.selectedAnimalId) : undefined;
    this.updateTrail(selected, world.tick);

    // Compute camera transform
    const fitScale = Math.min(cssW / worldW, cssH / worldH);
    const following = Boolean(options.followSelected && selected);

    if (following && selected) {
      const zoomScale = fitScale * FOLLOW_ZOOM_MULTIPLIER;
      const offsetX = cssW * 0.5 - selected.x * zoomScale;
      const offsetY = cssH * 0.5 - selected.y * zoomScale;
      this.lastTransform = {
        scale: zoomScale,
        offsetX,
        offsetY,
        camX: selected.x,
        camY: selected.y,
        following: true,
      };
    } else {
      const offsetX = (cssW - worldW * fitScale) * 0.5;
      const offsetY = (cssH - worldH * fitScale) * 0.5;
      this.lastTransform = {
        scale: fitScale,
        offsetX,
        offsetY,
        camX: worldW * 0.5,
        camY: worldH * 0.5,
        following: false,
      };
    }

    const { scale, offsetX, offsetY } = this.lastTransform;

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    // When following near toroidal edges, tile adjacent wrapped world copies so camera stays seamless
    if (following && selected) {
      const viewHalfW = cssW / (2 * scale);
      const viewHalfH = cssH / (2 * scale);
      const minTx = selected.x - viewHalfW < 0 ? -1 : 0;
      const maxTx = selected.x + viewHalfW > worldW ? 1 : 0;
      const minTy = selected.y - viewHalfH < 0 ? -1 : 0;
      const maxTy = selected.y + viewHalfH > worldH ? 1 : 0;

      for (let ty = minTy; ty <= maxTy; ty++) {
        for (let tx = minTx; tx <= maxTx; tx++) {
          ctx.save();
          ctx.translate(tx * worldW, ty * worldH);
          this.drawWorldLayer(ctx, world, options, selected);
          ctx.restore();
        }
      }
    } else {
      // Clip overview tightly to the world rectangle
      ctx.beginPath();
      ctx.rect(0, 0, worldW, worldH);
      ctx.clip();
      this.drawWorldLayer(ctx, world, options, selected);

      // Subtle world border frame
      ctx.strokeStyle = 'rgba(148, 197, 165, 0.22)';
      ctx.lineWidth = 1.5 / scale;
      ctx.strokeRect(0, 0, worldW, worldH);
    }

    ctx.restore();

    // Optional FPS & status overlay
    if (options.showFps) {
      this.drawFpsOverlay(ctx, world);
    }

    ctx.restore();
  }

  private drawWorldLayer(
    ctx: CanvasRenderingContext2D,
    world: World,
    options: RenderOptions,
    selected: Animal | undefined,
  ): void {
    const worldW = world.config.worldWidth;
    const worldH = world.config.worldHeight;

    // 1. Cached forest ground
    if (this.groundCanvas) {
      ctx.drawImage(this.groundCanvas, 0, 0, worldW, worldH);
    }

    // 2. Berry bushes (batched)
    const berries = world.berries;
    for (let i = 0; i < berries.length; i++) {
      drawBerryBush(ctx, berries[i]);
    }

    // 3. Vision cones (batched if enabled, or always for selected animal)
    const animals = world.animals;
    if (options.showVisionCones) {
      this.drawVisionCones(ctx, animals, world, selected?.id ?? null);
    } else if (selected) {
      this.drawSingleVisionCone(ctx, selected, world, true);
    }

    // 4. Death fade-out effects
    const deaths = world.recentDeaths;
    const fadeTicks = world.config.deathFadeTicks;
    for (let i = 0; i < deaths.length; i++) {
      drawDeathFade(ctx, deaths[i], world.tick, fadeTicks);
    }

    // 5. Selected animal trail
    if (selected && options.showTrail && this.trailCount > 1) {
      this.drawTrail(ctx, selected, worldW, worldH);
    }

    // 6. Rabbits (batched)
    for (let i = 0; i < animals.length; i++) {
      const a = animals[i];
      if (a.species === 'rabbit') {
        drawRabbit(ctx, a, world.tick);
      }
    }

    // 7. Wolves (batched on top of rabbits)
    for (let i = 0; i < animals.length; i++) {
      const a = animals[i];
      if (a.species === 'wolf') {
        drawWolf(ctx, a, world.tick);
      }
    }

    // 8. Selected animal highlight ring
    if (selected) {
      this.drawSelectionRing(ctx, selected, world.tick);
    }
  }

  private drawVisionCones(
    ctx: CanvasRenderingContext2D,
    animals: readonly Animal[],
    world: World,
    selectedId: number | null,
  ): void {
    // Batch rabbits
    ctx.fillStyle = 'rgba(56, 189, 248, 0.055)';
    const rabbitHalfAngle = world.config.rabbit.visionAngleRad * 0.5;
    ctx.beginPath();
    for (let i = 0; i < animals.length; i++) {
      const a = animals[i];
      if (a.species !== 'rabbit' || a.id === selectedId) continue;
      ctx.moveTo(a.x, a.y);
      ctx.arc(a.x, a.y, a.genome.visionRadius, a.heading - rabbitHalfAngle, a.heading + rabbitHalfAngle);
      ctx.closePath();
    }
    ctx.fill();

    // Batch wolves
    ctx.fillStyle = 'rgba(249, 115, 22, 0.075)';
    const wolfHalfAngle = world.config.wolf.visionAngleRad * 0.5;
    ctx.beginPath();
    for (let i = 0; i < animals.length; i++) {
      const a = animals[i];
      if (a.species !== 'wolf' || a.id === selectedId) continue;
      ctx.moveTo(a.x, a.y);
      ctx.arc(a.x, a.y, a.genome.visionRadius, a.heading - wolfHalfAngle, a.heading + wolfHalfAngle);
      ctx.closePath();
    }
    ctx.fill();

    // Draw selected cone with brighter stroke
    if (selectedId !== null) {
      const sel = world.getAnimalById(selectedId);
      if (sel) {
        this.drawSingleVisionCone(ctx, sel, world, true);
      }
    }
  }

  private drawSingleVisionCone(
    ctx: CanvasRenderingContext2D,
    animal: Animal,
    world: World,
    highlighted: boolean,
  ): void {
    const halfAngle = getSpeciesConfig(world.config, animal.species).visionAngleRad * 0.5;
    const isWolf = animal.species === 'wolf';
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(animal.x, animal.y);
    ctx.arc(
      animal.x,
      animal.y,
      animal.genome.visionRadius,
      animal.heading - halfAngle,
      animal.heading + halfAngle,
    );
    ctx.closePath();
    ctx.fillStyle = isWolf
      ? highlighted
        ? 'rgba(249, 115, 22, 0.16)'
        : 'rgba(249, 115, 22, 0.075)'
      : highlighted
        ? 'rgba(56, 189, 248, 0.15)'
        : 'rgba(56, 189, 248, 0.055)';
    ctx.fill();
    if (highlighted) {
      ctx.strokeStyle = isWolf ? 'rgba(249, 115, 22, 0.55)' : 'rgba(56, 189, 248, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawSelectionRing(ctx: CanvasRenderingContext2D, animal: Animal, tick: number): void {
    const baseR = (animal.species === 'wolf' ? 17 : 12) * animal.genome.size;
    const pulse = Math.sin(tick * 0.18) * 1.8;
    const color = animal.species === 'wolf' ? '#fb923c' : '#38bdf8';

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(animal.x, animal.y, baseR + pulse, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(animal.x, animal.y, baseR + 5 + pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private updateTrail(selected: Animal | undefined, tick: number): void {
    if (!selected) {
      this.trackedAnimalId = null;
      this.trailCount = 0;
      this.trailHead = 0;
      this.lastTrailTick = -1;
      return;
    }

    if (selected.id !== this.trackedAnimalId) {
      this.trackedAnimalId = selected.id;
      this.trailCount = 0;
      this.trailHead = 0;
      this.lastTrailTick = -1;
    }

    if (tick !== this.lastTrailTick) {
      this.trailX[this.trailHead] = selected.x;
      this.trailY[this.trailHead] = selected.y;
      this.trailHead = (this.trailHead + 1) % MAX_TRAIL_POINTS;
      if (this.trailCount < MAX_TRAIL_POINTS) {
        this.trailCount++;
      }
      this.lastTrailTick = tick;
    }
  }

  private drawTrail(
    ctx: CanvasRenderingContext2D,
    selected: Animal,
    worldW: number,
    worldH: number,
  ): void {
    const startIdx =
      this.trailCount < MAX_TRAIL_POINTS ? 0 : this.trailHead;
    const color = selected.species === 'wolf' ? '251, 146, 60' : '56, 189, 248';
    const maxStepDist = Math.min(worldW, worldH) * 0.25;

    ctx.save();
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';

    for (let i = 1; i < this.trailCount; i++) {
      const prevIdx = (startIdx + i - 1) % MAX_TRAIL_POINTS;
      const currIdx = (startIdx + i) % MAX_TRAIL_POINTS;
      const x1 = this.trailX[prevIdx];
      const y1 = this.trailY[prevIdx];
      const x2 = this.trailX[currIdx];
      const y2 = this.trailY[currIdx];

      // Break trail segment if animal wrapped across toroidal boundary
      if (Math.abs(x2 - x1) > maxStepDist || Math.abs(y2 - y1) > maxStepDist) continue;

      const alpha = (i / this.trailCount) * 0.65;
      ctx.strokeStyle = `rgba(${color}, ${alpha})`;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawFpsOverlay(ctx: CanvasRenderingContext2D, world: World): void {
    const { wolves, rabbits } = world.getSpeciesCounts();
    const label = `${Math.round(this.currentFps)} FPS  |  Tick ${world.tick}  |  W:${wolves} R:${rabbits}`;
    ctx.save();
    ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    const textW = ctx.measureText(label).width;
    ctx.fillStyle = 'rgba(11, 17, 23, 0.78)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(12, 12, textW + 20, 26, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#e6edf3';
    ctx.fillText(label, 22, 29);
    ctx.restore();
  }

  private updateFps(nowMs: number): void {
    this.fpsFrameCount++;
    if (this.fpsLastTime === 0) {
      this.fpsLastTime = nowMs;
      return;
    }
    const elapsed = nowMs - this.fpsLastTime;
    if (elapsed >= 400) {
      this.currentFps = (this.fpsFrameCount * 1000) / elapsed;
      this.fpsFrameCount = 0;
      this.fpsLastTime = nowMs;
    }
  }

  /** Converts canvas-local CSS coordinates into toroidal world coordinates. */
  canvasToWorld(
    canvasX: number,
    canvasY: number,
    worldWidth: number,
    worldHeight: number,
  ): { x: number; y: number } {
    const { scale, offsetX, offsetY } = this.lastTransform;
    const rawX = (canvasX - offsetX) / scale;
    const rawY = (canvasY - offsetY) / scale;
    const x = ((rawX % worldWidth) + worldWidth) % worldWidth;
    const y = ((rawY % worldHeight) + worldHeight) % worldHeight;
    return { x, y };
  }

  /** Picks an animal near canvas CSS coordinates using the world's spatial hash. */
  pickAtCanvasPos(canvasX: number, canvasY: number, world: World): Animal | null {
    const { x, y } = this.canvasToWorld(
      canvasX,
      canvasY,
      world.config.worldWidth,
      world.config.worldHeight,
    );
    const pickRadius = Math.max(18, 22 / Math.max(this.lastTransform.scale, 0.25));
    const found = world.pickAnimalAt(x, y, pickRadius);
    if (!found) return null;

    // Confirm click is reasonably close in toroidal space
    const dx = toroidalDelta(x, found.x, world.config.worldWidth);
    const dy = toroidalDelta(y, found.y, world.config.worldHeight);
    return Math.hypot(dx, dy) <= pickRadius ? found : null;
  }

  getFps(): number {
    return this.currentFps;
  }
}
