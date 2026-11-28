import React from 'react';
import { VEHICLES } from '../game/constants';
import { VehicleConfig, VehicleId } from '../game/types';

interface GarageModalProps {
  open: boolean;
  coins: number;
  currentVehicleId: VehicleId;
  ownedVehicles: VehicleId[];
  onBuyOrEquipVehicle: (veh: VehicleConfig) => void;
  onOpenShop: () => void;
  onClose: () => void;
}

export const GarageModal: React.FC<GarageModalProps> = ({
  open,
  coins,
  currentVehicleId,
  ownedVehicles,
  onBuyOrEquipVehicle,
  onOpenShop,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-3 md:p-5">
      <div className="flex flex-col w-full max-w-5xl max-h-[92vh] rounded-2xl bg-slate-900 border border-white/15 shadow-2xl overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-black/35 border-b border-white/10">
          <div>
            <h2 className="text-xl md:text-2xl font-bold text-amber-400">
              🚗 Garaż i Salon Pojazdów ({ownedVehicles.length}/{VEHICLES.length})
            </h2>
            <p className="text-xs font-body text-slate-400">
              Kupuj coraz lepsze auta od 5 000 🪙 — większa stabilność, szybsza jazda i mnożnik monet!
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-num text-sm font-bold text-amber-300 bg-slate-800 border border-white/15 px-3 py-1.5 rounded-xl">
              🪙 {coins.toLocaleString('pl-PL')}
            </span>
            <button
              onClick={onOpenShop}
              className="px-3.5 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-white font-bold text-sm cursor-pointer whitespace-nowrap shrink-0 transition"
            >
              🛒 Sklep (2x–5x Monety)
            </button>
            <button
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-bold text-sm cursor-pointer whitespace-nowrap shrink-0 transition"
            >
              ✖ Wróć
            </button>
          </div>
        </div>

        <div className="p-4 md:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 overflow-y-auto flex-1">
          {VEHICLES.map((veh, idx) => {
            const isOwned = ownedVehicles.includes(veh.id);
            const isEquipped = currentVehicleId === veh.id;
            const canAfford = coins >= veh.price;

            return (
              <div
                key={veh.id}
                className={`relative rounded-2xl p-4 flex flex-col justify-between border transition ${
                  isEquipped
                    ? 'bg-amber-500/15 border-amber-400 ring-1 ring-amber-400/50'
                    : isOwned
                    ? 'bg-emerald-500/10 border-emerald-500/50'
                    : 'bg-white/[0.04] border-white/10 hover:border-amber-400/50'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-13 h-13 rounded-2xl flex items-center justify-center text-3xl border border-white/15 shrink-0"
                        style={{ backgroundColor: `${veh.color}22` }}
                      >
                        {veh.icon}
                      </div>
                      <div>
                        <div className="text-[11px] font-mono-num font-bold text-slate-400 uppercase tracking-wider">
                          Poziom {idx + 1}
                        </div>
                        <h3 className="text-base font-bold text-white leading-tight">{veh.name}</h3>
                        <div className="font-mono-num text-xs font-bold mt-0.5">
                          {isEquipped ? (
                            <span className="text-amber-300">AKTYWNY POJAZD</span>
                          ) : isOwned ? (
                            <span className="text-emerald-400">W garażu</span>
                          ) : (
                            <span className="text-amber-400">{veh.price.toLocaleString('pl-PL')} 🪙</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  <p className="font-body text-xs text-slate-300 leading-relaxed mb-3">{veh.desc}</p>

                  <div className="grid grid-cols-2 gap-1.5 text-[11px] font-body bg-black/35 border border-white/10 rounded-xl p-2.5 mb-3.5">
                    <div className="text-slate-300">
                      ⚡ Prędkość: <strong className="font-mono-num text-sky-400">+{veh.speedBonus.toFixed(1)}</strong>
                    </div>
                    <div className="text-slate-300">
                      🪙 Monety: <strong className="font-mono-num text-amber-300">x{veh.coinMultBonus.toFixed(2)}</strong>
                    </div>
                    <div className="text-slate-300">
                      ⛽ Bak: <strong className="font-mono-num text-emerald-400">+{veh.fuelBonus} L</strong>
                    </div>
                    <div className="text-slate-300">
                      ⚖️ Stabilność: <strong className="font-mono-num text-purple-300">x{veh.stability.toFixed(1)}</strong>
                    </div>
                    <div className="text-slate-300">
                      ❤️ Zdrowie: <strong className="font-mono-num text-rose-400">+{veh.hpBonus} HP</strong>
                    </div>
                    <div className="text-slate-300">
                      🛡️ Ochrona:{' '}
                      <strong className="text-slate-100">
                        {veh.crushesBoulders ? 'Miażdży głazy!' : veh.hasRoof ? 'Dach auta' : 'Standard'}
                      </strong>
                    </div>
                  </div>
                </div>

                {isEquipped ? (
                  <button
                    disabled
                    className="w-full py-2.5 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 cursor-default whitespace-nowrap"
                  >
                    WYBRANO ✔
                  </button>
                ) : isOwned ? (
                  <button
                    onClick={() => onBuyOrEquipVehicle(veh)}
                    className="w-full py-2.5 rounded-xl text-xs font-bold bg-sky-500 hover:bg-sky-400 text-white cursor-pointer whitespace-nowrap transition"
                  >
                    WYJEDŹ NA TRASĘ {veh.icon}
                  </button>
                ) : (
                  <button
                    onClick={() => onBuyOrEquipVehicle(veh)}
                    disabled={!canAfford}
                    className={`w-full py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                      canAfford
                        ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    Kup ({veh.price.toLocaleString('pl-PL')} 🪙)
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
