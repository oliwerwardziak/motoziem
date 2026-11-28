import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ENEMY_PARTS } from '../game/constants';
import { drawCustomEnemyGraphic } from '../game/engine';
import { CustomEnemyDraft } from '../game/types';

interface BuilderModalProps {
  open: boolean;
  totalCoinMult: number;
  onClose: () => void;
  onSpawn: (
    draft: CustomEnemyDraft,
    name: string,
    calc: { hp: number; spd: number; dmg: number; bounty: number; scale: number }
  ) => void;
}

export const BuilderModal: React.FC<BuilderModalProps> = ({
  open,
  totalCoinMult,
  onClose,
  onSpawn,
}) => {
  const [draft, setDraft] = useState<CustomEnemyDraft>({
    body: 'mech',
    armor: 'spikes',
    weapon: 'laser',
    move: 'wheels',
    size: 'elite',
    color: '#ef4444',
  });
  const [name, setName] = useState('Mroczny Grzybo-Bot');
  const previewRef = useRef<HTMLCanvasElement | null>(null);

  const calc = useMemo(() => {
    const b = ENEMY_PARTS.body.find((x) => x.id === draft.body)!;
    const a = ENEMY_PARTS.armor.find((x) => x.id === draft.armor)!;
    const w = ENEMY_PARTS.weapon.find((x) => x.id === draft.weapon)!;
    const m = ENEMY_PARTS.move.find((x) => x.id === draft.move)!;
    const sz = ENEMY_PARTS.size.find((x) => x.id === draft.size)!;

    const hp = Math.round((b.hp + a.hp) * sz.hpMult);
    const spd = +(b.spd + m.spd).toFixed(1);
    const dmg = Math.min(3, b.dmg + (w.dmg > 1 ? 1 : 0));
    const bounty = Math.round((b.bounty + a.bounty + w.bounty + m.bounty) * sz.bountyMult);
    return { hp, spd, dmg, bounty, scale: sz.scale };
  }, [draft]);

  useEffect(() => {
    if (!open) return;
    let raf = 0;
    let t = 0;
    const loop = () => {
      const c = previewRef.current;
      if (c) {
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, c.width, c.height);
          ctx.strokeStyle = 'rgba(255,255,255,0.06)';
          ctx.lineWidth = 1;
          for (let x = 0; x < c.width; x += 28) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, c.height);
            ctx.stroke();
          }
          for (let y = 0; y < c.height; y += 28) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(c.width, y);
            ctx.stroke();
          }
          t += 0.06;
          drawCustomEnemyGraphic(
            ctx,
            { ...draft, scale: Math.min(1.85, calc.scale * 1.15) },
            c.width / 2,
            c.height / 2 + 12,
            t
          );
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [open, draft, calc.scale]);

  if (!open) return null;

  const randomizeName = () => {
    const a = ['Mroczny', 'Turbo', 'Złoty', 'Pancerny', 'Kosmiczny', 'Szalony', 'Giga', 'Cyber'];
    const b = ['Grzybo-Bot', 'Żuk-Niszczyciel', 'Frytko-Smok', 'Ziemniako-Tytan', 'Kros-Kruszyciel', 'Bomba-Boss'];
    setName(`${a[Math.floor(Math.random() * a.length)]} ${b[Math.floor(Math.random() * b.length)]}`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-3 md:p-5">
      <div className="flex flex-col w-full max-w-4xl max-h-[92vh] rounded-2xl bg-slate-900 border border-white/15 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 bg-black/35 border-b border-white/10">
          <h2 className="text-xl font-bold text-amber-400">👾 Laboratorium: Złóż Własnego Wroga!</h2>
          <button
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-bold text-sm cursor-pointer"
          >
            ✖ Zamknij
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[300px_1fr] gap-5 p-5 overflow-y-auto">
          <div className="bg-black/35 border border-white/10 rounded-2xl p-4 flex flex-col items-center gap-3">
            <canvas
              ref={previewRef}
              width={270}
              height={200}
              className="w-full h-48 rounded-xl bg-slate-950 border border-white/10"
            />
            <div className="flex w-full gap-2">
              <input
                type="text"
                value={name}
                maxLength={26}
                onChange={(e) => setName(e.target.value)}
                className="flex-1 bg-black/45 border border-white/20 rounded-xl px-3 py-1.5 text-sm text-white outline-none font-body"
              />
              <button
                onClick={randomizeName}
                title="Losuj nazwę"
                className="px-3 py-1.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white cursor-pointer"
              >
                🎲
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 w-full font-body text-xs">
              <div className="bg-white/5 rounded-xl p-2 text-center">
                <span className="text-slate-400 block">❤️ Zdrowie</span>
                <strong className="font-mono-num text-base text-amber-400">{calc.hp}</strong>
              </div>
              <div className="bg-white/5 rounded-xl p-2 text-center">
                <span className="text-slate-400 block">⚡ Prędkość</span>
                <strong className="font-mono-num text-base text-amber-400">{calc.spd}</strong>
              </div>
              <div className="bg-white/5 rounded-xl p-2 text-center">
                <span className="text-slate-400 block">💥 Obrażenia</span>
                <strong className="font-mono-num text-base text-amber-400">{calc.dmg} ❤️</strong>
              </div>
              <div className="bg-white/5 rounded-xl p-2 text-center">
                <span className="text-slate-400 block">🏆 Nagroda</span>
                <strong className="font-mono-num text-base text-emerald-400">
                  +{Math.round(calc.bounty * totalCoinMult)} 🪙
                </strong>
              </div>
            </div>
            <button
              onClick={() => onSpawn(draft, name, calc)}
              className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-sm cursor-pointer transition"
            >
              ⚔️ WYPUSZCZAM GO NA TRASĘ!
            </button>
          </div>

          <div className="flex flex-col gap-3">
            {[
              { label: '1. Korpus (Rodzaj Wroga)', key: 'body' as const, list: ENEMY_PARTS.body },
              { label: '2. Pancerz i Nakrycie Głowy', key: 'armor' as const, list: ENEMY_PARTS.armor },
              { label: '3. Broń Wroga', key: 'weapon' as const, list: ENEMY_PARTS.weapon },
              { label: '4. Napęd / Sposób Poruszania', key: 'move' as const, list: ENEMY_PARTS.move },
              { label: '5. Rozmiar i Poziom Mocy', key: 'size' as const, list: ENEMY_PARTS.size },
            ].map((group) => (
              <div key={group.key}>
                <div className="text-xs font-body font-bold text-slate-400 mb-1.5">{group.label}</div>
                <div className="flex flex-wrap gap-1.5">
                  {group.list.map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => setDraft((d) => ({ ...d, [group.key]: opt.id }))}
                      className={`px-3 py-1.5 rounded-lg text-xs font-body font-extrabold cursor-pointer transition ${
                        draft[group.key] === opt.id
                          ? 'bg-purple-500/35 border border-purple-400 text-white'
                          : 'bg-white/5 hover:bg-white/10 border border-white/15 text-slate-300'
                      }`}
                    >
                      {opt.name}
                    </button>
                  ))}
                </div>
              </div>
            ))}

            <div>
              <div className="text-xs font-body font-bold text-slate-400 mb-1.5">6. Kolor Pancerza</div>
              <div className="flex flex-wrap gap-2">
                {ENEMY_PARTS.colors.map((col) => (
                  <button
                    key={col}
                    onClick={() => setDraft((d) => ({ ...d, color: col }))}
                    style={{ backgroundColor: col }}
                    className={`w-7 h-7 rounded-full border-2 cursor-pointer transition ${
                      draft.color === col ? 'border-white scale-110 ring-2 ring-white/50' : 'border-white/30'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
