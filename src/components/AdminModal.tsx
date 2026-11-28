import React, { useEffect, useState } from 'react';

interface AdminModalProps {
  open: boolean;
  coins: number;
  onAddCoins: (amount: number) => void;
  onClose: () => void;
}

const ADMIN_PASSWORD = 'oliwr';

export const AdminModal: React.FC<AdminModalProps> = ({ open, coins, onAddCoins, onClose }) => {
  const [unlocked, setUnlocked] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [addedTotal, setAddedTotal] = useState(0);

  // Zawsze blokuj panel po zamknięciu/wyjściu, aby wymusić ponowne wpisanie hasła
  useEffect(() => {
    if (!open) {
      setUnlocked(false);
      setPassword('');
      setError('');
      setAddedTotal(0);
    }
  }, [open]);

  if (!open) return null;

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (password === ADMIN_PASSWORD) {
      setUnlocked(true);
      setError('');
      setPassword('');
    } else {
      setError('❌ Nieprawidłowe hasło!');
    }
  };

  const handleExit = () => {
    setUnlocked(false);
    setPassword('');
    setError('');
    setAddedTotal(0);
    onClose();
  };

  const handleAdd500 = () => {
    onAddCoins(500);
    setAddedTotal((prev) => prev + 500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-3 md:p-5">
      <div className="flex flex-col w-full max-w-md rounded-2xl bg-slate-900 border border-white/15 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 bg-black/40 border-b border-white/10">
          <h2 className="text-lg md:text-xl font-bold text-rose-400">🔑 Panel Admina</h2>
          <button
            onClick={handleExit}
            className="px-3.5 py-1.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-bold text-xs md:text-sm cursor-pointer whitespace-nowrap transition"
          >
            🚪 Wyjdź
          </button>
        </div>

        <div className="p-5 flex flex-col gap-4">
          {!unlocked ? (
            <form onSubmit={handleUnlock} className="flex flex-col gap-3">
              <p className="font-body text-sm text-slate-300">
                Wpisz hasło administratora, aby odblokować dodawanie monet:
              </p>
              <input
                type="password"
                autoFocus
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Wpisz hasło..."
                className="w-full bg-black/50 border border-white/20 focus:border-rose-400 rounded-xl px-4 py-2.5 text-white font-body text-sm outline-none"
              />
              {error && <p className="text-xs font-bold text-rose-400">{error}</p>}
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-b from-rose-500 to-rose-700 hover:brightness-110 text-white font-bold text-sm cursor-pointer whitespace-nowrap transition"
                >
                  🔓 Odblokuj
                </button>
                <button
                  type="button"
                  onClick={handleExit}
                  className="px-4 py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-bold text-sm cursor-pointer whitespace-nowrap transition"
                >
                  Wyjdź
                </button>
              </div>
            </form>
          ) : (
            <div className="flex flex-col gap-4 text-center">
              <div className="bg-black/40 border border-white/10 rounded-xl p-3.5">
                <div className="text-xs font-body text-slate-400 mb-1">Aktualny stan konta</div>
                <div className="text-2xl font-mono-num font-bold text-amber-400">
                  🪙 {coins.toLocaleString('pl-PL')}
                </div>
                {addedTotal > 0 && (
                  <div className="text-xs font-mono-num font-bold text-emerald-400 mt-1">
                    Dodano w tej sesji: +{addedTotal.toLocaleString('pl-PL')} 🪙
                  </div>
                )}
              </div>

              <button
                onClick={handleAdd500}
                className="w-full py-3.5 rounded-xl bg-gradient-to-b from-amber-400 to-amber-500 hover:brightness-110 active:scale-[0.98] border border-amber-200 text-slate-950 font-bold text-base shadow-lg cursor-pointer whitespace-nowrap transition"
              >
                💰 Dodaj +500 monet 🪙
              </button>

              <p className="text-xs font-body text-slate-400">
                Możesz klikać tyle razy, ile chcesz. Po kliknięciu „Wyjdź” wymagane będzie ponowne wpisanie hasła.
              </p>

              <button
                onClick={handleExit}
                className="w-full py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-bold text-sm cursor-pointer whitespace-nowrap transition"
              >
                🚪 Wyjdź i zablokuj
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
