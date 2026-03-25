import React, { useRef, useEffect } from 'react';
import { NestResult } from '@/lib/nesting';

interface NestingCanvasProps {
  result: NestResult | null;
  sheetWidthPx: number;
  sheetHeightPx: number;
  imageLocks?: Map<string, boolean>;
}

const NestingCanvas: React.FC<NestingCanvasProps> = ({ result, sheetWidthPx, sheetHeightPx, imageLocks }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d')!;
    const aspect = sheetWidthPx / sheetHeightPx;
    const containerW = container.clientWidth;

    let displayW = containerW;
    let displayH = containerW / aspect;

    if (displayH > 600) {
      displayH = 600;
      displayW = displayH * aspect;
    }

    const dpr = window.devicePixelRatio || 1;
    canvas.width = displayW * dpr;
    canvas.height = displayH * dpr;
    canvas.style.width = `${displayW}px`;
    canvas.style.height = `${displayH}px`;
    ctx.scale(dpr, dpr);

    const scale = displayW / sheetWidthPx;

    ctx.fillStyle = 'hsl(220, 13%, 18%)';
    ctx.fillRect(0, 0, displayW, displayH);

    ctx.strokeStyle = 'hsl(217, 91%, 60%)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, displayW - 2, displayH - 2);

    ctx.strokeStyle = 'hsla(215, 25%, 27%, 0.4)';
    ctx.lineWidth = 0.5;
    const gridSize = 40;
    for (let x = gridSize; x < displayW; x += gridSize) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, displayH); ctx.stroke();
    }
    for (let y = gridSize; y < displayH; y += gridSize) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(displayW, y); ctx.stroke();
    }

    if (!result || result.boxes.length === 0) {
      ctx.fillStyle = 'hsl(215, 20%, 65%)';
      ctx.font = '14px Cairo, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('اضغط Auto Nest بعد رفع الصور', displayW / 2, displayH / 2);
      return;
    }

    // compute content bounding box (in display coords) to center preview inside the sheet
    const boxes = result.boxes;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const b of boxes) {
      const x = b.x * scale;
      const y = b.y * scale;
      const w = b.w * scale;
      const h = b.h * scale;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x + w);
      maxY = Math.max(maxY, y + h);
    }

    if (!isFinite(minX)) { minX = 0; minY = 0; maxX = 0; maxY = 0; }
    const contentW = Math.max(0, maxX - minX);
    const contentH = Math.max(0, maxY - minY);
    const offsetX = Math.max(0, (displayW - contentW) / 2 - minX);
    const offsetY = Math.max(0, (displayH - contentH) / 2 - minY);

    // draw boxes translated to center the used area
    ctx.save();
    ctx.translate(offsetX, offsetY);
    for (const box of boxes) {
      const x = box.x * scale;
      const y = box.y * scale;
      const w = box.w * scale;
      const h = box.h * scale;

      ctx.save();
      const rotDeg = (box as any).rotationDeg || 0;
      const cx = x + w / 2;
      const cy = y + h / 2;
      ctx.translate(cx, cy);
      ctx.rotate((rotDeg * Math.PI) / 180);
      
      // Add subtle shadow for depth
      ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
      ctx.shadowBlur = 4;
      ctx.shadowOffsetX = 2;
      ctx.shadowOffsetY = 2;
      
      // For rotated images, use original dimensions to prevent distortion
      let drawW = w;
      let drawH = h;
      
      if (rotDeg % 180 === 90) {
        // If image is rotated 90°, swap dimensions for drawing
        drawW = h;
        drawH = w;
      }
      
      ctx.drawImage(box.img, -drawW / 2, -drawH / 2, drawW, drawH);
      
      // Reset shadow for border
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;

      ctx.strokeStyle = 'hsla(217, 91%, 60%, 0.6)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();

      // draw lock indicator if needed (check original image id)
      const baseId = box.id.split('_')[0];
      const locked = imageLocks?.get(baseId) || false;
      if (locked) {
        // draw a small lock icon (rounded rect body + shackle) for clarity
        const lx = x + 6;
        const ly = y + 6;
        const s = Math.max(10, Math.min(18, Math.min(w, h) * 0.18));
        const r = 2;
        // rounded rect function
        const drawRoundedRect = (cx: number, cy: number, wC: number, hC: number, rad: number) => {
          ctx.beginPath();
          ctx.moveTo(cx + rad, cy);
          ctx.lineTo(cx + wC - rad, cy);
          ctx.quadraticCurveTo(cx + wC, cy, cx + wC, cy + rad);
          ctx.lineTo(cx + wC, cy + hC - rad);
          ctx.quadraticCurveTo(cx + wC, cy + hC, cx + wC - rad, cy + hC);
          ctx.lineTo(cx + rad, cy + hC);
          ctx.quadraticCurveTo(cx, cy + hC, cx, cy + hC - rad);
          ctx.lineTo(cx, cy + rad);
          ctx.quadraticCurveTo(cx, cy, cx + rad, cy);
          ctx.closePath();
        };

        // body
        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.strokeStyle = 'rgba(0,0,0,0.65)';
        ctx.lineWidth = 1;
        drawRoundedRect(lx, ly + s * 0.35, s, s * 0.6, r);
        ctx.fill();
        ctx.stroke();

        // shackle
        ctx.beginPath();
        const shackleCx = lx + s / 2;
        const shackleCy = ly + s * 0.35;
        const shackleR = s * 0.35;
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = 'rgba(255,255,255,0.95)';
        ctx.beginPath();
        ctx.arc(shackleCx, shackleCy, shackleR, Math.PI, 2 * Math.PI, false);
        ctx.stroke();

        // inner shackle (dark) to give depth
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(0,0,0,0.6)';
        ctx.lineWidth = 0.9;
        ctx.arc(shackleCx, shackleCy, shackleR - 1, Math.PI, 2 * Math.PI, false);
        ctx.stroke();

        // keyhole
        ctx.beginPath();
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.arc(lx + s / 2, ly + s * 0.7, Math.max(1.2, s * 0.09), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }, [result, sheetWidthPx, sheetHeightPx, imageLocks]);

  return (
    <div ref={containerRef} className="w-full flex items-center justify-center">
      <canvas ref={canvasRef} className="rounded" />
    </div>
  );
};

export default NestingCanvas;
