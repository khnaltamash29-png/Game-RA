import React, { useEffect, useRef, useState } from 'react';
import { getProcessedSprite, subscribeSprites } from '../game/sprites';
import { renderShowroomVehicle } from '../game/renderer';
import { LiveryOption, VehicleSpec } from '../game/types';

interface VehiclePreviewProps {
  spec: VehicleSpec;
  livery: LiveryOption;
  mode?: 'hero' | 'thumb';
  className?: string;
}

/**
 * Displays any vehicle seamlessly on dark motorsport showroom surfaces:
 * - For white-background cutout hypercars: strips white via BFS cutout and paints
 *   over a dark moody spotlight + subtle glossy floor reflection (no white boxes!).
 * - For legacy dark-studio JPG vehicles: renders the crisp studio <img>.
 * - For remaining world vehicles: draws a live reflective showroom <canvas>.
 */
export const VehiclePreview: React.FC<VehiclePreviewProps> = ({
  spec,
  livery,
  mode = 'hero',
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [imgError, setImgError] = useState(false);
  const [spriteTick, setSpriteTick] = useState(0);

  useEffect(() => {
    setImgError(false);
  }, [spec.id]);

  // Re-render once async white-background cutout finishes processing
  useEffect(() => {
    if (spec.cutoutMode !== 'white') return;
    return subscribeSprites(() => setSpriteTick((t) => t + 1));
  }, [spec.cutoutMode]);

  useEffect(() => {
    const useCutoutCanvas = spec.cutoutMode === 'white' && !!spec.image && !imgError;
    const useProceduralCanvas = !spec.image || imgError;
    if (!useCutoutCanvas && !useProceduralCanvas) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = mode === 'hero' ? 640 : 240;
    const h = mode === 'hero' ? 320 : 135;
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (useCutoutCanvas && spec.image) {
      const sprite = getProcessedSprite(spec.image, !!spec.flipImageX);
      ctx.clearRect(0, 0, w, h);

      // Dark studio backdrop with accent glow
      const bg = ctx.createRadialGradient(
        w * 0.5,
        h * 0.58,
        12,
        w * 0.5,
        h * 0.58,
        Math.max(w, h) * 0.62
      );
      bg.addColorStop(0, `${livery.accent}34`);
      bg.addColorStop(0.55, '#11161f');
      bg.addColorStop(1, '#090b10');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const floorY = h * (mode === 'hero' ? 0.77 : 0.8);
      const floorGrad = ctx.createLinearGradient(0, floorY, 0, h);
      floorGrad.addColorStop(0, 'rgba(255,255,255,0.08)');
      floorGrad.addColorStop(1, 'rgba(0,0,0,0.55)');
      ctx.fillStyle = floorGrad;
      ctx.fillRect(0, floorY, w, h - floorY);

      if (sprite) {
        const padX = mode === 'hero' ? 0.88 : 0.9;
        const padY = mode === 'hero' ? 0.62 : 0.66;
        const drawScale = Math.min((w * padX) / sprite.width, (h * padY) / sprite.height);
        const dw = sprite.width * drawScale;
        const dh = sprite.height * drawScale;
        const dx = (w - dw) * 0.5;
        const dy = floorY - dh;

        // Ground ambient shadow directly beneath real tires
        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.beginPath();
        ctx.ellipse(w * 0.5, floorY + 2, dw * 0.44, mode === 'hero' ? 9 : 4.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Subtle inverted floor reflection for genuine showroom polish
        if (mode === 'hero') {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, floorY, w, h - floorY);
          ctx.clip();
          ctx.translate(0, floorY * 2);
          ctx.scale(1, -0.32);
          ctx.globalAlpha = 0.22;
          ctx.drawImage(sprite.canvas, dx, dy, dw, dh);
          ctx.restore();
        }

        // Crisp photorealistic car sprite
        ctx.save();
        ctx.drawImage(sprite.canvas, dx, dy, dw, dh);
        if (livery.id !== spec.liveries[0].id) {
          ctx.globalCompositeOperation = 'color';
          ctx.globalAlpha = 0.28;
          ctx.fillStyle = livery.primary;
          ctx.fillRect(dx + dw * 0.04, dy + dh * 0.06, dw * 0.92, dh * 0.68);
        }
        ctx.restore();
      } else {
        // Brief loading placeholder while BFS cutout decodes
        renderShowroomVehicle(ctx, w, h, spec, livery);
      }
      return;
    }

    renderShowroomVehicle(ctx, w, h, spec, livery);
  }, [spec, livery, mode, imgError, spriteTick]);

  const useCanvas = spec.cutoutMode === 'white' || !spec.image || imgError;

  if (useCanvas) {
    return (
      <canvas
        ref={canvasRef}
        className={`block h-full w-full object-contain ${className}`}
        aria-label={`${spec.brand} ${spec.name}`}
      />
    );
  }

  return (
    <img
      src={spec.image}
      alt={`${spec.brand} ${spec.name}`}
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
      className={`block h-full w-full object-contain transition-transform duration-300 ${
        spec.flipImageX ? '-scale-x-100' : ''
      } ${className}`}
    />
  );
};
