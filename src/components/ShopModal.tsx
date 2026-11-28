import React, { useMemo, useState } from 'react';
import { SHOP_CATEGORIES, SHOP_ITEMS } from '../game/constants';
import { EquippedCosmetics, ShopItem } from '../game/types';

interface ShopModalProps {
  open: boolean;
  coins: number;
  owned: Set<string>;
  shopTotalCount: number;
  equipped: EquippedCosmetics;
  passiveIncome: number;
  totalCoinMult: number;
  onClose: () => void;
  onOpenGarage: () => void;
  onBuyOrEquip: (item: ShopItem) => void;
  onQuickFuel: () => void;
  onQuickHeal: () => void;
}

export const ShopModal: React.FC<ShopModalProps> = ({
  open,
  coins,
  owned,
  shopTotalCount,
  equipped,
  passiveIncome,
  totalCoinMult,
  onClose,
  onOpenGarage,
  onBuyOrEquip,
  onQuickFuel,
  onQuickHeal,
}) => {
  const [cat, setCat] = useState('all');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return SHOP_ITEMS.filter((item) => {
      const catOk = cat === 'all' || item.cat === cat;
      const qOk = !q || item.name.toLowerCase().includes(q) || item.desc.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [cat, search]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-3 md:p-5">
      <div className="flex flex-col w-full max-w-5xl max-h-[92vh] rounded-2xl bg-slate-900 border border-white/15 shadow-2xl overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-black/35 border-b border-white/10">
          <h2 className="text-xl md:text-2xl font-bold text-amber-400">
            🛒 Mega Warsztat MotoZiemniaka ({owned.size}/{shopTotalCount})
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-num text-sm font-bold text-amber-300 bg-slate-800 border border-white/15 px-3 py-1.5 rounded-xl">
              🪙 {coins.toLocaleString('pl-PL')}
            </span>
            <button
              onClick={onOpenGarage}
              className="px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-white font-bold text-sm cursor-pointer whitespace-nowrap shrink-0 transition"
            >
              🚗 Garaż (Auta)
            </button>
            <button
              onClick={onQuickFuel}
              className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm cursor-pointer whitespace-nowrap shrink-0 transition"
            >
              ⛽ Zatankuj Bak (10 🪙)
            </button>
            <button
              onClick={onQuickHeal}
              className="px-3 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-white font-bold text-sm cursor-pointer whitespace-nowrap shrink-0 transition"
            >
              ❤️ +1 HP (15 🪙)
            </button>
            <button
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-bold text-sm cursor-pointer whitespace-nowrap shrink-0 transition"
            >
              ✖ Wróć
            </button>
          </div>
        </div>

        <div className="px-5 py-3 bg-white/[0.03] border-b border-white/10 flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`🔍 Szukaj wśród ${shopTotalCount} przedmiotów...`}
              className="bg-black/45 border border-white/20 focus:border-amber-400 rounded-xl px-3.5 py-1.5 text-sm text-white outline-none w-full sm:w-72 font-body"
            />
            <div className="font-body text-sm text-slate-300 flex items-center gap-3">
              <span>
                Dochód pasywny:{' '}
                <strong className="font-mono-num text-emerald-400">+{passiveIncome} 🪙/s</strong>
              </span>
              <span className="text-slate-600">·</span>
              <span>
                Mnożnik monet:{' '}
                <strong className="font-mono-num text-amber-400">x{totalCoinMult.toFixed(2)}</strong>
              </span>
            </div>
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {SHOP_CATEGORIES.map((c) => (
              <button
                key={c.id}
                onClick={() => setCat(c.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-body font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition ${
                  cat === c.id
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 md:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 overflow-y-auto flex-1">
          {filtered.map((item) => {
            const idx = SHOP_ITEMS.indexOf(item) + 1;
            const isOwned = owned.has(item.id);
            const canAfford = coins >= item.price;
            const isCosmetic = !!item.cosmetic;

            let isEquipped = false;
            if (isOwned && item.cosmetic) {
              if (item.cosmetic.bikeColor && equipped.bikeColor === item.cosmetic.bikeColor) isEquipped = true;
              if (item.cosmetic.hat && equipped.hat === item.cosmetic.hat) isEquipped = true;
              if (item.cosmetic.trail && equipped.trail === item.cosmetic.trail) isEquipped = true;
              if (item.cosmetic.neonWheels && equipped.neonWheels) isEquipped = true;
              if (item.cosmetic.cape && equipped.cape) isEquipped = true;
            }

            return (
              <div
                key={item.id}
                className={`relative rounded-xl p-3 flex flex-col justify-between border transition ${
                  isOwned
                    ? 'bg-emerald-500/10 border-emerald-500/50'
                    : 'bg-white/[0.04] border-white/10 hover:border-amber-400/50'
                }`}
              >
                <span className="absolute top-2 right-2.5 text-[11px] font-mono-num text-slate-500 font-bold">
                  #{idx}
                </span>
                <div>
                  <div className="flex items-center gap-2.5 mb-2 pr-7">
                    <div className="w-11 h-11 rounded-xl bg-black/45 flex items-center justify-center text-2xl shrink-0">
                      {item.icon}
                    </div>
                    <div>
                      <div className="text-sm font-bold text-slate-100 leading-tight">{item.name}</div>
                      <div className="text-xs font-body font-bold text-slate-400">
                        {isOwned ? 'Odblokowano' : `${item.price} 🪙`}
                      </div>
                    </div>
                  </div>
                  <p className="font-body text-xs text-slate-300 leading-snug mb-3">{item.desc}</p>
                </div>

                {isOwned ? (
                  isCosmetic ? (
                    <button
                      onClick={() => onBuyOrEquip(item)}
                      disabled={isEquipped}
                      className={`w-full py-2 rounded-lg text-xs font-bold whitespace-nowrap transition ${
                        isEquipped
                          ? 'bg-emerald-500 text-slate-950 cursor-default'
                          : 'bg-sky-500 hover:bg-sky-400 text-white cursor-pointer'
                      }`}
                    >
                      {isEquipped ? 'ZAŁOŻONO ✔' : 'ZAŁÓŻ'}
                    </button>
                  ) : (
                    <button
                      disabled
                      className="w-full py-2 rounded-lg text-xs font-bold bg-emerald-500 text-slate-950 cursor-default"
                    >
                      POSIADANE ✔
                    </button>
                  )
                ) : (
                  <button
                    onClick={() => onBuyOrEquip(item)}
                    disabled={!canAfford}
                    className={`w-full py-2 rounded-lg text-xs font-bold whitespace-nowrap transition ${
                      canAfford
                        ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    Kup ({item.price} 🪙)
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
