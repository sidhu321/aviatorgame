import React, { useRef, useEffect } from "react";
import { GameStatus } from "../types";

interface AviationCanvasProps {
  status: GameStatus;
  multiplier: number;
  countdown: number;
}

export const AviationCanvas: React.FC<AviationCanvasProps> = ({ status, multiplier, countdown }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particleOffsetRef = useRef<number>(0);
  const explosionProgress = useRef<number>(0);
  const starsRef = useRef<{ x: number; y: number; speed: number; size: number }[]>([]);

  // Seed starry/speed field lines
  useEffect(() => {
    const stars = [];
    for (let i = 0; i < 40; i++) {
      stars.push({
        x: Math.random() * 800,
        y: Math.random() * 400,
        speed: Math.random() * 3 + 1,
        size: Math.random() * 1.5 + 0.5
      });
    }
    starsRef.current = stars;
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationId: number;

    // Handle high-density displays
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const width = rect.width;
    const height = rect.height;

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      // 1. Draw solid sleek dark background with gradient glow
      const radialGrad = ctx.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, Math.max(width, height) * 0.8);
      radialGrad.addColorStop(0, "#192233");
      radialGrad.addColorStop(1, "#0a0e17");
      ctx.fillStyle = radialGrad;
      ctx.fillRect(0, 0, width, height);

      // Draw gridlines
      ctx.strokeStyle = "rgba(30, 41, 59, 0.4)";
      ctx.lineWidth = 1;

      // Vertical lines moving backwards
      const gridMove = status === GameStatus.FLYING ? (multiplier * 45) % 40 : 0;
      for (let x = -gridMove; x < width; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }

      // Horizontal lines shifting down
      const horizMove = status === GameStatus.FLYING ? (multiplier * 25) % 40 : 0;
      for (let y = horizMove; y < height; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // 2. Stars / Cosmic speed particles
      ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
      starsRef.current.forEach(star => {
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
        ctx.fill();

        if (status === GameStatus.FLYING) {
          // move left and down based on flight speed/multiplier
          const currentSpeed = star.speed * Math.max(1, multiplier * 0.4);
          star.x -= currentSpeed;
          star.y += currentSpeed * 0.3;
          
          if (star.x < 0) {
            star.x = width;
            star.y = Math.random() * height;
          }
          if (star.y > height) {
            star.y = 0;
            star.x = Math.random() * width;
          }
        }
      });

      // 3. Render game states
      if (status === GameStatus.COUNTDOWN || status === GameStatus.WAITING) {
        explosionProgress.current = 0; // reset explosion

        // Draw waiting circle with radar style neon sweep
        ctx.beginPath();
        ctx.arc(width / 2, height / 2, 70, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(244, 63, 94, 0.15)";
        ctx.lineWidth = 6;
        ctx.stroke();

        ctx.beginPath();
        const sweepAngle = (Date.now() / 400) % (Math.PI * 2);
        ctx.arc(width / 2, height / 2, 70, sweepAngle, sweepAngle + Math.PI * 0.4);
        ctx.strokeStyle = "#f43f5e";
        ctx.lineWidth = 6;
        ctx.stroke();

        // Display waiting subtext
        ctx.font = "500 13px 'Inter'";
        ctx.fillStyle = "rgba(148, 163, 184, 0.8)";
        ctx.textAlign = "center";
        
        if (status === GameStatus.WAITING) {
          ctx.fillText("WAITING FOR NEXT ROUND", width / 2, height / 2 - 10);
          ctx.font = "600 24px 'Space Grotesk'";
          ctx.fillStyle = "#ffffff";
          ctx.fillText("PREPARING...", width / 2, height / 2 + 22);
        } else {
          ctx.fillText("PLANE TAKING OFF IN", width / 2, height / 2 - 12);
          ctx.font = "bold 44px 'Space Grotesk'";
          ctx.fillStyle = "#f59e0b"; // Golden countdown
          ctx.fillText(`${Math.max(0.1, countdown).toFixed(1)}s`, width / 2, height / 2 + 28);
        }
      } 
      else if (status === GameStatus.FLYING) {
        // Curve parameters
        const startX = 60;
        const startY = height - 60;
        const endRangeX = width - 120;
        const endRangeY = 80;

        // Exponential trajectory curves
        // Maps current progress from 1.00x onwards (e.g., multiplier is cap scaled on canvas view)
        const progressX = Math.min(1, (multiplier - 1) / 10); // curve ranges zoom
        const currentEndX = startX + progressX * (endRangeX - startX);
        const currentEndY = startY - Math.min(0.85, (multiplier - 1) / 15) * (startY - endRangeY);

        // Control points for bezier arch stretching elegantly
        const controlX = startX + (currentEndX - startX) * 0.55;
        const controlY = startY;

        // Draw gradient under flying path
        const gradient = ctx.createLinearGradient(0, startY, 0, currentEndY);
        gradient.addColorStop(0, "rgba(244, 63, 94, 0.00)");
        gradient.addColorStop(1, "rgba(244, 63, 94, 0.22)");

        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.quadraticCurveTo(controlX, controlY, currentEndX, currentEndY);
        ctx.lineTo(currentEndX, startY);
        ctx.closePath();
        ctx.fillStyle = gradient;
        ctx.fill();

        // Draw flying pathway neon line
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.quadraticCurveTo(controlX, controlY, currentEndX, currentEndY);
        ctx.strokeStyle = "#f43f5e";
        ctx.lineWidth = 4;
        ctx.shadowColor = "#f43f5e";
        ctx.shadowBlur = 10;
        ctx.stroke();
        ctx.shadowBlur = 0; // reset shadow

        // Draw dynamic labels on axes (Multiplier indicators, height tags)
        ctx.fillStyle = "rgba(100, 116, 139, 0.7)";
        ctx.font = "500 11px 'JetBrains Mono'";
        ctx.textAlign = "left";
        ctx.fillText(`ALT: ${(multiplier * 230).toFixed(0)}m`, startX, height - 25);
        ctx.fillText(`VEL: ${(multiplier * 185).toFixed(0)}km/h`, startX + 130, height - 25);

        // Render airplane icon at currentEndX, currentEndY
        ctx.save();
        ctx.translate(currentEndX, currentEndY);
        // Angle points up as curve increases
        const angle = -Math.atan2(startY - currentEndY, currentEndX - startX) * 0.4;
        ctx.rotate(angle);

        // Glowing backdrop behind plane
        const glowRad = ctx.createRadialGradient(0, 0, 0, 0, 0, 20);
        glowRad.addColorStop(0, "rgba(244, 63, 94, 0.6)");
        glowRad.addColorStop(1, "rgba(244, 63, 94, 0)");
        ctx.fillStyle = glowRad;
        ctx.beginPath();
        ctx.arc(0, 0, 20, 0, Math.PI * 2);
        ctx.fill();

        // Drawing custom military jet / flyer stroke path
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = "#ffffff";
        ctx.fillStyle = "#f43f5e";

        // Jet paths
        ctx.beginPath();
        ctx.moveTo(15, 0);       // Nose
        ctx.lineTo(-5, -12);     // Wing far left
        ctx.lineTo(-2, -3);      // Wing sweep back
        ctx.lineTo(-14, -2);     // Tail far left
        ctx.lineTo(-11, 0);      // Engine nozzle center
        ctx.lineTo(-14, 2);      // Tail far right
        ctx.lineTo(-2, 3);       // Wing sweep back
        ctx.lineTo(-5, 12);      // Wing far right
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Engine fire nozzle flare pulse
        const flameLength = 8 + Math.sin(Date.now() / 50) * 4;
        const fireGrad = ctx.createLinearGradient(-12, 0, -12 - flameLength, 0);
        fireGrad.addColorStop(0, "#f59e0b"); // Yellow intense
        fireGrad.addColorStop(1, "rgba(244, 63, 94, 0)");
        ctx.fillStyle = fireGrad;
        ctx.beginPath();
        ctx.moveTo(-11, -3);
        ctx.lineTo(-11 - flameLength, 0);
        ctx.lineTo(-11, 3);
        ctx.closePath();
        ctx.fill();

        ctx.restore();
      } 
      else if (status === GameStatus.CRASHED) {
        // Render explosion at crashed end
        const startX = 60;
        const startY = height - 60;
        const endRangeX = width - 120;
        const endRangeY = 80;

        const progressX = Math.min(1, (multiplier - 1) / 10);
        const currentEndX = startX + progressX * (endRangeX - startX);
        const currentEndY = startY - Math.min(0.85, (multiplier - 1) / 15) * (startY - endRangeY);

        // Draw remnant frozen pathway
        const controlX = startX + (currentEndX - startX) * 0.55;
        const controlY = startY;

        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.quadraticCurveTo(controlX, controlY, currentEndX, currentEndY);
        ctx.strokeStyle = "rgba(244, 63, 94, 0.45)"; // Dim red line
        ctx.lineWidth = 3;
        ctx.stroke();

        // Render explosion smoke and fire shockwave
        explosionProgress.current += 0.05;
        if (explosionProgress.current <= 3) {
          const progress = explosionProgress.current;
          
          ctx.beginPath();
          ctx.arc(currentEndX, currentEndY, progress * 24, 0, Math.PI * 2);
          const expGlow = ctx.createRadialGradient(currentEndX, currentEndY, progress * 2, currentEndX, currentEndY, progress * 24);
          expGlow.addColorStop(0, "rgba(255, 255, 255, 0.95)");
          expGlow.addColorStop(0.2, "rgba(245, 158, 11, 0.85)"); // bright gold
          expGlow.addColorStop(0.6, "rgba(244, 63, 94, 0.5)"); // fiery red
          expGlow.addColorStop(1, "rgba(30, 41, 59, 0)");
          ctx.fillStyle = expGlow;
          ctx.fill();

          // Explosion spark fragments
          ctx.fillStyle = "#f59e0b";
          for (let i = 0; i < 8; i++) {
            const spin = (i / 8) * Math.PI * 2 + progress;
            const dist = progress * 28;
            ctx.beginPath();
            ctx.arc(currentEndX + Math.cos(spin) * dist, currentEndY + Math.sin(spin) * dist, Math.max(1, 3 - progress), 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // FLEW AWAY banner on crash
        ctx.fillStyle = "rgba(4, 120, 87, 0.08)";
        ctx.font = "bold 15px 'Space Grotesk'";
        ctx.textAlign = "center";
      }

      animationId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationId);
    };
  }, [status, multiplier, countdown]);

  return (
    <div className="relative w-full h-[320px] md:h-[380px] rounded-2xl overflow-hidden border border-slate-800/80 bg-slate-950 shadow-2xl">
      {/* Dynamic background dashboard canvas elements */}
      <canvas ref={canvasRef} className="w-full h-full block" />

      {/* High precision real-time floating multiplier digits */}
      {status === GameStatus.FLYING && (
        <div className="absolute top-8 left-1/2 -translate-x-1/2 flex flex-col items-center pointer-events-none drop-shadow-lg z-10">
          <p className="font-mono text-xs font-semibold tracking-widest text-slate-400 uppercase bg-slate-950/80 px-2.5 py-1 rounded-full border border-slate-800 backdrop-blur-md">
            Flight Multiplier
          </p>
          <p className="font-display font-bold text-6xl md:text-7xl mt-2 tracking-tight text-white transition-all scale-105 duration-150 animate-pulse-glow">
            {multiplier.toFixed(2)}x
          </p>
        </div>
      )}

      {status === GameStatus.CRASHED && (
        <div className="absolute top-8 left-1/2 -translate-x-1/2 flex flex-col items-center pointer-events-none z-10">
          <p className="font-mono text-xs font-semibold tracking-widest text-[#f43f5e] uppercase bg-[#9f1239]/20 px-3 py-1.5 rounded-full border border-rose-500/30 backdrop-blur-md animate-bounce">
            🛫 FLEW AWAY!
          </p>
          <p className="font-display font-bold text-6xl md:text-7xl mt-2 text-[#f43f5e] tracking-tight">
            {multiplier.toFixed(2)}x
          </p>
        </div>
      )}
    </div>
  );
};
export default AviationCanvas;
