import { useEffect, useRef, useState } from 'react';
import { en } from '../i18n/en';
import { WorldRenderer } from '../render/renderer';
import { wrapCoord } from '../sim/spatialHash';
import { useSimStore } from '../store/simStore';

const MAX_TICKS_PER_FRAME = 12;
const UI_SYNC_INTERVAL_MS = 100;

interface HoverInfo {
  id: number;
  x: number;
  y: number;
}

export function WorldCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<WorldRenderer | null>(null);
  const hoveredIdRef = useRef<number | null>(null);
  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    startCamX: number;
    startCamY: number;
  }>({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    startCamX: 0,
    startCamY: 0,
  });

  const [hoverInfo, setHoverInfo] = useState<HoverInfo | null>(null);
  useSimStore((s) => s.uiVersion);
  const cameraZoom = useSimStore((s) => s.cameraZoom);
  const followSelected = useSimStore((s) => s.followSelected);
  const setCamera = useSimStore((s) => s.setCamera);
  const resetCamera = useSimStore((s) => s.resetCamera);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const renderer = new WorldRenderer();
    rendererRef.current = renderer;

    let rafId = 0;
    let tickAccumulator = 0;
    let lastUiSync = 0;

    const frame = (now: number) => {
      const state = useSimStore.getState();
      const { world, running, speed } = state;

      if (running) {
        tickAccumulator += speed;
        let steps = Math.floor(tickAccumulator);
        if (steps > MAX_TICKS_PER_FRAME) {
          steps = MAX_TICKS_PER_FRAME;
          tickAccumulator = 0;
        } else {
          tickAccumulator -= steps;
        }
        let pausedBySelection = false;
        for (let i = 0; i < steps; i++) {
          world.step();
          if (state.pauseOnNextSelection && world.hadSelectionThisTick) {
            state.setRunning(false);
            state.setPauseOnNextSelection(false);
            state.bumpUiVersion();
            pausedBySelection = true;
            break;
          }
        }
        if (!pausedBySelection && steps > 0 && now - lastUiSync >= UI_SYNC_INTERVAL_MS) {
          lastUiSync = now;
          state.bumpUiVersion();
        }
      } else {
        tickAccumulator = 0;
      }

      renderer.render(
        ctx,
        canvas,
        world,
        {
          showVisionCones: state.showVisionCones,
          showFps: state.showFps,
          showTrail: state.showTrail,
          showEnergyBars: state.showEnergyBars,
          selectedAnimalId: state.selectedAnimalId,
          hoveredAnimalId: hoveredIdRef.current,
          followSelected: state.followSelected,
          cameraZoom: state.cameraZoom,
          cameraCenterX: state.cameraCenterX,
          cameraCenterY: state.cameraCenterY,
        },
        now,
      );

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    const renderer = rendererRef.current;
    if (!canvas || !renderer) return;

    const rect = canvas.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;
    const state = useSimStore.getState();
    const { world, cameraZoom: prevZoom } = state;

    const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
    const nextZoom = Math.max(1, Math.min(4.5, prevZoom * factor));

    if (nextZoom <= 1.01) {
      state.setCamera(1, null, null);
      return;
    }

    // Zoom smoothly toward cursor position in world space
    const anchor = renderer.canvasToWorld(cx, cy, world.config.worldWidth, world.config.worldHeight);
    const curX = state.cameraCenterX ?? world.config.worldWidth * 0.5;
    const curY = state.cameraCenterY ?? world.config.worldHeight * 0.5;
    const blend = prevZoom <= 1.01 ? 0.6 : 0.25;
    const nextX = wrapCoord(curX + (anchor.x - curX) * blend, world.config.worldWidth);
    const nextY = wrapCoord(curY + (anchor.y - curY) * blend, world.config.worldHeight);
    state.setCamera(nextZoom, nextX, nextY);
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const state = useSimStore.getState();
    const { world } = state;
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      startCamX: state.cameraCenterX ?? world.config.worldWidth * 0.5,
      startCamY: state.cameraCenterY ?? world.config.worldHeight * 0.5,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const renderer = rendererRef.current;
    if (!canvas || !renderer) return;

    const state = useSimStore.getState();
    const { world } = state;

    if (dragRef.current.active && state.cameraZoom > 1.01 && !state.followSelected) {
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      if (Math.hypot(dx, dy) > 4) {
        dragRef.current.moved = true;
        const scale = Math.max(renderer.getScale(), 0.2);
        const nx = wrapCoord(dragRef.current.startCamX - dx / scale, world.config.worldWidth);
        const ny = wrapCoord(dragRef.current.startCamY - dy / scale, world.config.worldHeight);
        state.setCamera(state.cameraZoom, nx, ny);
      }
      return;
    }

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const hovered = renderer.pickAtCanvasPos(x, y, world);
    hoveredIdRef.current = hovered ? hovered.id : null;
    if (hovered) {
      setHoverInfo({ id: hovered.id, x, y });
    } else if (hoverInfo !== null) {
      setHoverInfo(null);
    }
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const wasMoved = dragRef.current.moved;
    dragRef.current.active = false;
    dragRef.current.moved = false;
    if (wasMoved) return;

    const canvas = canvasRef.current;
    const renderer = rendererRef.current;
    if (!canvas || !renderer) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const { world, selectAnimal } = useSimStore.getState();
    const picked = renderer.pickAtCanvasPos(x, y, world);
    selectAnimal(picked ? picked.id : null);
  };

  const handleMouseLeave = () => {
    dragRef.current.active = false;
    hoveredIdRef.current = null;
    setHoverInfo(null);
  };

  const world = useSimStore.getState().world;
  const hoveredAnimal = hoverInfo ? world.getAnimalById(hoverInfo.id) : undefined;

  const getStateLabel = (species: 'fox' | 'rabbit', state: string): string => {
    if (state === 'flee') return en.stateFleeing;
    if (state === 'food') return species === 'fox' ? en.stateHunting : en.stateForaging;
    if (state === 'mate') return en.stateMating;
    return en.stateWandering;
  };

  return (
    <div className="canvas-stage">
      <canvas
        ref={canvasRef}
        className={`world-canvas ${cameraZoom > 1.01 && !followSelected ? 'zoomed' : ''}`}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseLeave}
        aria-label="Predator-prey co-evolution ecosystem canvas"
      />

      {/* Interactive hover tooltip */}
      {hoverInfo && hoveredAnimal && (
        <div
          className="canvas-tooltip"
          style={{
            left: Math.min(hoverInfo.x + 14, (canvasRef.current?.clientWidth ?? 600) - 185),
            top: Math.max(12, hoverInfo.y - 46),
          }}
        >
          <div className="canvas-tooltip-title">
            <span className={`dot ${hoveredAnimal.species}`} />
            {hoveredAnimal.species === 'fox' ? en.speciesFox : en.speciesRabbit} #{hoveredAnimal.id}
            <span className="canvas-tooltip-gen">Gen {hoveredAnimal.generation}</span>
          </div>
          <div className="canvas-tooltip-sub">
            <span>{getStateLabel(hoveredAnimal.species, hoveredAnimal.behaviorState)}</span>
            <span>
              {Math.round((hoveredAnimal.energy / Math.max(1, hoveredAnimal.maxEnergy)) * 100)}% E
            </span>
          </div>
        </div>
      )}

      {/* Visual clarity legend (bottom-left) */}
      <div className="canvas-legend" aria-label="Ecosystem legend">
        <span className="legend-item">
          <span className="legend-swatch fox" /> {en.legendFox}
        </span>
        <span className="legend-item">
          <span className="legend-swatch rabbit" /> {en.legendRabbit}
        </span>
        <span className="legend-item">
          <span className="legend-swatch berry-ripe" /> {en.legendBerryRipe}
        </span>
        <span className="legend-item">
          <span className="legend-swatch berry-empty" /> {en.legendBerryEmpty}
        </span>
        <span className="legend-hint">{en.legendHint}</span>
      </div>

      {/* Zoom / Reset View controls (bottom-right) */}
      <div className="canvas-zoom-controls">
        <button
          type="button"
          className="zoom-btn"
          title="Zoom in"
          onClick={() => setCamera(cameraZoom * 1.35)}
        >
          +
        </button>
        <button
          type="button"
          className="zoom-btn"
          title="Zoom out"
          onClick={() => setCamera(cameraZoom / 1.35)}
        >
          −
        </button>
        {(cameraZoom > 1.01 || followSelected) && (
          <button type="button" className="zoom-btn fit" onClick={resetCamera}>
            {en.resetView}
          </button>
        )}
      </div>
    </div>
  );
}
