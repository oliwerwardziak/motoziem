import React, { useEffect, useRef, useState } from 'react';
import { WHEEL_SEGMENTS } from '../game/constants';
import { sfx } from '../game/sound';
import { WheelSegment } from '../game/types';

interface WheelModalProps {
  open: boolean;
  coins: number;
  freeSpins: number;
  onClose: () => void;
  onPrizeWon: (seg: WheelSegment, usedFreeSpin: boolean, spinCost: number) => string;
}

const SPIN_COST = 30;

export const WheelModal: React.FC<WheelModalProps> = ({
  open,
  coins,
  freeSpins,
  onClose,
  onPrizeWon,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rotationRef = useRef(0);
  const angVelRef = useRef(0);
  const spinningRef = useRef(false);
  const usedFreeRef = useRef(false);
  const lastTickSegRef = useRef(-1);

  const [spinning, setSpinning] = useState(false);
  const [resultBanner, setResultBanner] = useState<{ icon: string; title: string; msg: string } | null>(null);

  const segAngle = (Math.PI * 2) / WHEEL_SEGMENTS.length;

  const getSegmentAtPointer = (rot: number) => {
    const rel = ((-Math.PI / 2 - rot) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    return Math.floor(rel / segAngle) % WHEEL_SEGMENTS.length;
  };

  useEffect(() => {
    if (!open) return;
    let raf = 0;

    const renderWheel = () => {
      if (spinningRef.current) {
        rotationRef.current += angVelRef.current;
        angVelRef.current *= 0.985;

        const currentSeg = getSegmentAtPointer(rotationRef.current);
        if (currentSeg !== lastTickSegRef.current) {
          lastTickSegRef.current = currentSeg;
          sfx.wheelTick();
        }

        if (angVelRef.current < 0.0022) {
          spinningRef.current = false;
          angVelRef.current = 0;
          setSpinning(false);
          const winIdx = getSegmentAtPointer(rotationRef.current);
          const seg = WHEEL_SEGMENTS[winIdx];
          const msg = onPrizeWon(seg, usedFreeRef.current, SPIN_COST);
          setResultBanner({ icon: seg.icon, title: seg.label, msg });
        }
      }

      const c = canvasRef.current;
      if (c) {
        const ctx = c.getContext('2d');
        if (ctx) {
          const cx = c.width / 2;
          const cy = c.height / 2;
          const r = Math.min(cx, cy) - 18;

          ctx.clearRect(0, 0, c.width, c.height);

          // Zewnętrzna obręcz z lampkami
          ctx.beginPath();
          ctx.arc(cx, cy, r + 10, 0, Math.PI * 2);
          ctx.fillStyle = '#0f172a';
          ctx.fill();
          ctx.lineWidth = 4;
          ctx.strokeStyle = '#facc15';
          ctx.stroke();

          // Segmenty koła
          WHEEL_SEGMENTS.forEach((seg, i) => {
            const start = rotationRef.current + i * segAngle;
            const end = start + segAngle;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.arc(cx, cy, r, start, end);
            ctx.closePath();
            ctx.fillStyle = seg.color;
            ctx.fill();
            ctx.lineWidth = 2;
            ctx.strokeStyle = 'rgba(15, 23, 42, 0.75)';
            ctx.stroke();

            // Tekst i ikona w segmencie
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(start + segAngle / 2);
            ctx.textAlign = 'right';
            ctx.fillStyle = seg.textColor;
            ctx.font = 'bold 13px Nunito';
            ctx.fillText(seg.shortLabel, r - 34, 4);
            ctx.font = '18px Fredoka';
            ctx.fillText(seg.icon, r - 10, 6);
            ctx.restore();
          });

          // Kołki na obwodzie
          for (let i = 0; i < WHEEL_SEGMENTS.length; i++) {
            const a = rotationRef.current + i * segAngle;
            const px = cx + Math.cos(a) * (r + 2);
            const py = cy + Math.sin(a) * (r + 2);
            ctx.beginPath();
            ctx.arc(px, py, 3.5, 0, Math.PI * 2);
            ctx.fillStyle = '#fef08a';
            ctx.fill();
          }

          // Środkowa piasta
          ctx.beginPath();
          ctx.arc(cx, cy, 26, 0, Math.PI * 2);
          ctx.fillStyle = '#1e293b';
          ctx.fill();
          ctx.lineWidth = 4;
          ctx.strokeStyle = '#facc15';
          ctx.stroke();
          ctx.font = '20px Fredoka';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('🥔', cx, cy + 1);

          // Wskaźnik (strzałka na górze)
          ctx.beginPath();
          ctx.moveTo(cx - 14, 4);
          ctx.lineTo(cx + 14, 4);
          ctx.lineTo(cx, 32);
          ctx.closePath();
          ctx.fillStyle = '#ef4444';
          ctx.fill();
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = '#fff';
          ctx.stroke();
        }
      }

      raf = requestAnimationFrame(renderWheel);
    };

    raf = requestAnimationFrame(renderWheel);
    return () => cancelAnimationFrame(raf);
  }, [open, onPrizeWon, segAngle]);

  if (!open) return null;

  const canFree = freeSpins > 0;
  const canPaid = coins >= SPIN_COST;
  const canSpin = !spinning && (canFree || canPaid);

  const handleSpin = () => {
    if (!canSpin) return;
    sfx.init();
    usedFreeRef.current = canFree;
    setResultBanner(null);
    angVelRef.current = 0.34 + Math.random() * 0.16;
    spinningRef.current = true;
    setSpinning(true);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-3 md:p-5">
      <div className="flex flex-col w-full max-w-3xl max-h-[92vh] rounded-2xl bg-slate-900 border border-white/15 shadow-2xl overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-black/35 border-b border-white/10">
          <h2 className="text-xl font-bold text-amber-400">🎡 Koło Fortuny MotoZiemniaka</h2>
          <div className="flex items-center gap-2.5">
            <span className="font-mono-num text-sm font-bold text-amber-300 bg-slate-800 border border-white/15 px-3 py-1 rounded-xl">
              🪙 {coins.toLocaleString('pl-PL')}
            </span>
            <button
              onClick={onClose}
              disabled={spinning}
              className="px-3.5 py-1.5 rounded-xl bg-slate-700 hover:bg-slate-600 disabled:opacity-50 text-white font-bold text-sm cursor-pointer"
            >
              ✖ Zamknij
            </button>
          </div>
        </div>

        <div className="p-5 grid grid-cols-1 md:grid-cols-[360px_1fr] gap-6 items-center overflow-y-auto">
          <div className="flex flex-col items-center">
            <canvas ref={canvasRef} width={340} height={340} className="max-w-full" />
          </div>

          <div className="flex flex-col gap-4">
            <div className="bg-black/35 border border-white/10 rounded-2xl p-4">
              <div className="text-sm font-body text-slate-300 mb-2">
                Zakręć kołem, aby zdobyć paliwo, monety, tarcze, czasowe dopalacze albo{' '}
                <strong className="text-purple-300">darmowy przedmiot ze sklepu</strong>!
              </div>
              <div className="text-xs font-body text-slate-400 flex flex-wrap gap-2">
                <span>
                  Darmowe obroty:{' '}
                  <strong className="font-mono-num text-emerald-400 text-sm">{freeSpins}</strong>
                </span>
                <span>·</span>
                <span>Nowy darmowy obrót po każdym ukończonym poziomie!</span>
              </div>
            </div>

            {resultBanner && (
              <div className="bg-emerald-500/15 border border-emerald-400/50 rounded-2xl p-4 flex items-center gap-3">
                <div className="text-4xl">{resultBanner.icon}</div>
                <div>
                  <div className="text-base font-bold text-emerald-300">{resultBanner.title}</div>
                  <div className="text-xs font-body text-slate-200 mt-0.5">{resultBanner.msg}</div>
                </div>
              </div>
            )}

            <button
              onClick={handleSpin}
              disabled={!canSpin}
              className={`w-full py-3.5 px-5 rounded-xl font-bold text-base transition whitespace-nowrap ${
                canSpin
                  ? canFree
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer shadow-lg'
                    : 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer shadow-lg'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              {spinning
                ? '🎡 Kręcenie kołem...'
                : canFree
                ? `🎁 ZAKRĘĆ ZA DARMO! (Pozostało: ${freeSpins})`
                : canPaid
                ? `🪙 ZAKRĘĆ KOŁEM (${SPIN_COST} 🪙)`
                : `Brak monet (potrzebujesz ${SPIN_COST} 🪙)`}
            </button>

            <div className="grid grid-cols-2 gap-1.5 text-xs font-body text-slate-300">
              {WHEEL_SEGMENTS.map((s) => (
                <div key={s.id} className="flex items-center gap-2 bg-white/[0.04] rounded-lg px-2.5 py-1.5">
                  <span>{s.icon}</span>
                  <span className="truncate">{s.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
