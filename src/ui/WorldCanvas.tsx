import { useEffect, useRef } from 'react';
import { WorldRenderer } from '../render/renderer';
import { useSimStore } from '../store/simStore';

const MAX_TICKS_PER_FRAME = 12;
const UI_SYNC_INTERVAL_MS = 100;

export function WorldCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<WorldRenderer | null>(null);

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
        for (let i = 0; i < steps; i++) {
          world.step();
        }
        if (steps > 0 && now - lastUiSync >= UI_SYNC_INTERVAL_MS) {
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
          selectedAnimalId: state.selectedAnimalId,
          followSelected: state.followSelected,
        },
        now,
      );

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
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

  return (
    <canvas
      ref={canvasRef}
      className="world-canvas"
      onClick={handleClick}
      aria-label="Predator-prey co-evolution ecosystem canvas"
    />
  );
}
