import React from 'react';
import { DIFFICULTIES, HAZARDS } from '../game/constants';
import { DifficultyId, HazardId } from '../game/types';

interface DifficultyModalProps {
  open: boolean;
  running: boolean;
  difficulty: DifficultyId;
  activeHazards: HazardId[];
  totalCoinMult: number;
  onSelectDifficulty: (diff: DifficultyId) => void;
  onToggleHazard: (hazard: HazardId) => void;
  onApplyAndRebuild: () => void;
  onClose: () => void;
}

export const DifficultyModal: React.FC<DifficultyModalProps> = ({
  open,
  running,
  difficulty,
  activeHazards,
  totalCoinMult,
  onSelectDifficulty,
  onToggleHazard,
  onApplyAndRebuild,
  onClose,
}) => {
  if (!open) return null;

  const diffList = Object.values(DIFFICULTIES);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-3 md:p-5">
      <div className="flex flex-col w-full max-w-4xl max-h-[92vh] rounded-2xl bg-slate-900 border border-white/15 shadow-2xl overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-black/35 border-b border-white/10">
          <div>
            <h2 className="text-xl font-bold text-amber-400">⚙️ Poziom Trudności i Wybór Utrudnień</h2>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="font-mono-num text-sm font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-400/30 px-3 py-1 rounded-xl">
              Mnożnik Monet: x{totalCoinMult.toFixed(2)}
            </span>
            <button
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-bold text-sm cursor-pointer"
            >
              ✖ Zamknij
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto flex flex-col gap-6">
          {/* Sekcja 1: Poziom trudności */}
          <section>
            <div className="flex items-baseline justify-between mb-2.5">
              <h3 className="text-base font-bold text-white">1. Wybierz Poziom Trudności</h3>
              <span className="text-xs font-body text-slate-400">
                Wpływa na wytrzymałość wrogów, spalanie paliwa i tolerancję kraksy
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {diffList.map((d) => {
                const selected = difficulty === d.id;
                return (
                  <button
                    key={d.id}
                    onClick={() => onSelectDifficulty(d.id)}
                    className={`text-left rounded-xl p-3.5 border transition cursor-pointer flex flex-col justify-between ${
                      selected
                        ? 'bg-white/10 border-amber-400 ring-1 ring-amber-400/50'
                        : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.06]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="font-bold text-sm" style={{ color: d.color }}>
                          {d.name}
                        </span>
                        {selected && <span className="text-xs font-bold text-amber-300">AKTYWNY</span>}
                      </div>
                      <p className="font-body text-xs text-slate-300 leading-snug mb-3">{d.desc}</p>
                    </div>
                    <div className="font-body text-[11px] text-slate-400 flex flex-wrap gap-x-2 gap-y-0.5 border-t border-white/10 pt-2">
                      <span>Monety: <strong className="text-amber-300">x{d.coinMult}</strong></span>
                      <span>·</span>
                      <span>Paliwo: <strong className="text-slate-200">{Math.round(d.fuelBurnMult * 100)}%</strong></span>
                      <span>·</span>
                      <span>Wrogowie: <strong className="text-slate-200">{Math.round(d.enemyHpMult * 100)}% HP</strong></span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Sekcja 2: Wybór utrudnień */}
          <section>
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2.5">
              <h3 className="text-base font-bold text-white">
                2. Wybór Utrudnień na Trasie ({activeHazards.length}/{HAZARDS.length})
              </h3>
              <span className="text-xs font-body text-emerald-300">
                Każde włączone utrudnienie zwiększa zdobywane monety!
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {HAZARDS.map((h) => {
                const active = activeHazards.includes(h.id);
                return (
                  <button
                    key={h.id}
                    onClick={() => onToggleHazard(h.id)}
                    className={`text-left rounded-xl p-3.5 border transition cursor-pointer flex items-start gap-3 ${
                      active
                        ? 'bg-orange-500/15 border-orange-400'
                        : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.06]'
                    }`}
                  >
                    <div className="w-11 h-11 rounded-xl bg-black/45 flex items-center justify-center text-2xl shrink-0">
                      {h.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm text-white truncate">{h.name}</span>
                        <span
                          className={`font-mono-num text-xs font-bold shrink-0 ${
                            active ? 'text-emerald-300' : 'text-amber-400'
                          }`}
                        >
                          +{Math.round(h.coinBonus * 100)}% 🪙
                        </span>
                      </div>
                      <p className="font-body text-xs text-slate-300 leading-snug mt-1">{h.desc}</p>
                      <div className="mt-1.5 text-[11px] font-body font-bold flex items-center gap-2">
                        <span className="text-slate-400">{h.tag}</span>
                        <span className="text-slate-600">·</span>
                        <span className={active ? 'text-orange-300' : 'text-slate-500'}>
                          {active ? '✔ WŁĄCZONE' : 'Wyłączone'}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        <div className="px-5 py-3.5 bg-black/35 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-body text-slate-400">
            Zmiany w fizyce i wrogach działają natychmiast lub po przebudowaniu trasy.
          </div>
          <div className="flex items-center gap-2.5">
            {running && (
              <button
                onClick={onApplyAndRebuild}
                className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-400 text-white font-bold text-sm cursor-pointer whitespace-nowrap"
              >
                🔄 Zastosuj i Wygeneruj Trasę
              </button>
            )}
            <button
              onClick={onClose}
              className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm cursor-pointer whitespace-nowrap"
            >
              ✔ Gotowe
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
