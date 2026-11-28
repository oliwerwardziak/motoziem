import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AdminModal } from './components/AdminModal';
import { BuilderModal } from './components/BuilderModal';
import { DifficultyModal } from './components/DifficultyModal';
import { GarageModal } from './components/GarageModal';
import { ShopModal } from './components/ShopModal';
import { WheelModal } from './components/WheelModal';
import { DIFFICULTIES, SHOP_ITEMS, VEHICLES } from './game/constants';
import { MotoGameEngine } from './game/engine';
import { sfx } from './game/sound';
import {
  CustomEnemyDraft,
  DifficultyId,
  HazardId,
  HudSnapshot,
  ShopItem,
  VehicleConfig,
  WheelSegment,
} from './game/types';

type ActiveModal = 'none' | 'shop' | 'garage' | 'builder' | 'wheel' | 'difficulty' | 'admin';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<MotoGameEngine | null>(null);

  const [activeModal, setActiveModal] = useState<ActiveModal>('none');
  const [soundOn, setSoundOn] = useState(true);
  const [toast, setToast] = useState<{ msg: string; visible: boolean }>({ msg: '', visible: false });
  const toastTimerRef = useRef<number | null>(null);

  const [hud, setHud] = useState<HudSnapshot>({
    running: false,
    paused: false,
    gameOver: false,
    level: 1,
    biomeName: 'Słoneczna Dolina',
    coins: 60,
    hp: 3,
    maxHp: 3,
    shield: 0,
    maxShield: 0,
    fuel: 22,
    maxFuel: 22,
    jetFuel: 0,
    maxJetFuel: 0,
    hasJetpack: false,
    speedKmh: 0,
    progressPct: 0,
    ownedCount: 0,
    shopTotalCount: SHOP_ITEMS.length,
    vehicleId: 'moto',
    ownedVehicles: ['moto'],
    passiveIncome: 0,
    totalCoinMult: 1,
    freeSpins: 1,
    difficulty: 'normal',
    activeHazards: [],
    activeBoss: null,
    buffs: { turboSec: 0, magnetSec: 0, doubleCoinsSec: 0 },
    hasSave: false,
    crashesAvoided: 0,
  });

  const showToast = useCallback((msg: string) => {
    setToast({ msg, visible: true });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast((t) => ({ ...t, visible: false }));
    }, 2800);
  }, []);

  // Initialize game engine
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new MotoGameEngine(
      canvas,
      (snap) => setHud(snap),
      (msg) => showToast(msg)
    );
    engineRef.current = engine;
    engine.resize();
    engine.startLoop();

    const onResize = () => engine.resize();
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      engine.destroy();
      engineRef.current = null;
    };
  }, [showToast]);

  // Sync modal pause state with engine
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.setPaused(activeModal !== 'none');
  }, [activeModal]);

  // Keyboard handlers
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && target.tagName === 'INPUT') return;

      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }

      const eng = engineRef.current;
      if (!eng) return;

      const firstPress = !eng.keys[e.code];
      eng.keys[e.code] = true;

      if (e.code === 'Escape') {
        setActiveModal('none');
        return;
      }

      if (e.code === 'KeyB') {
        setActiveModal((m) => (m === 'shop' ? 'none' : 'shop'));
        return;
      }
      if (e.code === 'KeyG') {
        setActiveModal((m) => (m === 'garage' ? 'none' : 'garage'));
        return;
      }
      if (e.code === 'KeyV' && eng.state.running) {
        setActiveModal((m) => (m === 'builder' ? 'none' : 'builder'));
        return;
      }
      if (e.code === 'KeyK') {
        setActiveModal((m) => (m === 'wheel' ? 'none' : 'wheel'));
        return;
      }
      if (e.code === 'KeyU') {
        setActiveModal((m) => (m === 'difficulty' ? 'none' : 'difficulty'));
        return;
      }

      if (eng.state.running && !eng.state.paused && firstPress) {
        if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
          eng.handleJump();
        } else if (e.code === 'KeyX' || e.code === 'KeyF') {
          eng.handleAttack();
        } else if (e.code === 'KeyC') {
          eng.handleBomb();
        } else if (e.code === 'KeyR') {
          eng.handleUpright();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const eng = engineRef.current;
      if (eng) eng.keys[e.code] = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const bindTouchKey = (code: string, action?: () => void) => ({
    onTouchStart: (e: React.TouchEvent) => {
      e.preventDefault();
      const eng = engineRef.current;
      if (!eng) return;
      eng.keys[code] = true;
      if (action) action();
    },
    onTouchEnd: (e: React.TouchEvent) => {
      e.preventDefault();
      const eng = engineRef.current;
      if (eng) eng.keys[code] = false;
    },
    onMouseDown: () => {
      const eng = engineRef.current;
      if (!eng) return;
      eng.keys[code] = true;
      if (action) action();
    },
    onMouseUp: () => {
      const eng = engineRef.current;
      if (eng) eng.keys[code] = false;
    },
    onMouseLeave: () => {
      const eng = engineRef.current;
      if (eng) eng.keys[code] = false;
    },
  });

  const handleToggleSound = () => {
    sfx.enabled = !sfx.enabled;
    setSoundOn(sfx.enabled);
  };

  const handleBuyOrEquip = (item: ShopItem) => {
    engineRef.current?.buyOrEquipShopItem(item);
  };

  const handleBuyOrEquipVehicle = (veh: VehicleConfig) => {
    engineRef.current?.buyOrEquipVehicle(veh);
  };

  const handlePrizeWon = useCallback((seg: WheelSegment, usedFreeSpin: boolean, spinCost: number) => {
    if (!engineRef.current) return '';
    return engineRef.current.applyWheelPrize(seg, usedFreeSpin, spinCost);
  }, []);

  const handleSpawnEnemy = (
    draft: CustomEnemyDraft,
    name: string,
    calc: { hp: number; spd: number; dmg: number; bounty: number; scale: number }
  ) => {
    engineRef.current?.spawnCustomEnemy(draft, name, calc);
    setActiveModal('none');
  };

  const handleSelectDifficulty = (diff: DifficultyId) => {
    engineRef.current?.setDifficulty(diff);
  };

  const handleToggleHazard = (hazard: HazardId) => {
    engineRef.current?.toggleHazard(hazard);
  };

  const handleApplyAndRebuild = () => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.buildLevel(eng.state.level);
    setActiveModal('none');
    showToast('🔄 Zastosowano poziom trudności i utrudnienia na trasie!');
  };

  const fuelPct = hud.maxFuel > 0 ? Math.max(0, Math.min(100, (hud.fuel / hud.maxFuel) * 100)) : 0;
  const jetPct = hud.maxJetFuel > 0 ? Math.max(0, Math.min(100, (hud.jetFuel / hud.maxJetFuel) * 100)) : 0;
  const diffCfg = DIFFICULTIES[hud.difficulty];
  const vehicleCfg = VEHICLES.find((v) => v.id === hud.vehicleId) || VEHICLES[0];

  const heartsDisplay = Array.from({ length: hud.maxHp }, (_, i) => (i < hud.hp ? '❤️' : '🖤')).join('');

  return (
    <div className="w-screen h-screen flex items-center justify-center bg-slate-950 p-0 md:p-2">
      <div className="relative w-full h-full max-w-[1560px] max-h-[940px] md:rounded-2xl overflow-hidden shadow-2xl border border-white/10 bg-sky-400">
        <canvas ref={canvasRef} className="block w-full h-full" />

        {/* GÓRNY HUD */}
        <div className="absolute top-3 left-3 right-3 z-20 flex flex-wrap items-start justify-between gap-2 pointer-events-none">
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="pointer-events-auto bg-slate-900/90 backdrop-blur-md border border-white/15 rounded-xl px-3 py-1.5 flex items-center gap-2 shadow-lg">
                <span className="text-base tracking-wide">{heartsDisplay}</span>
                {hud.maxShield > 0 && (
                  <span className="text-sky-400 font-mono-num text-sm font-bold">🛡️ {hud.shield}</span>
                )}
              </div>

              <div className="pointer-events-auto bg-slate-900/90 backdrop-blur-md border border-white/15 rounded-xl px-3 py-1.5 flex items-center gap-2 shadow-lg text-amber-400 font-bold">
                <span>🪙</span>
                <span className="font-mono-num">{hud.coins.toLocaleString('pl-PL')}</span>
                {hud.passiveIncome > 0 && (
                  <span className="font-mono-num text-xs text-emerald-400 font-extrabold">
                    +{hud.passiveIncome}/s
                  </span>
                )}
              </div>

              <div className="pointer-events-auto bg-slate-900/90 backdrop-blur-md border border-white/15 rounded-xl px-3 py-1.5 flex items-center gap-2 shadow-lg">
                <span>⛽</span>
                <div className="w-24 h-3 bg-black/60 rounded-full overflow-hidden border border-white/15">
                  <div
                    style={{ width: `${fuelPct}%` }}
                    className={`h-full rounded-full transition-all duration-75 bg-gradient-to-r from-red-500 via-amber-500 to-emerald-500 ${
                      fuelPct < 22 ? 'fuel-low-anim' : ''
                    }`}
                  />
                </div>
                <span className="font-mono-num text-xs font-bold text-slate-200">
                  {hud.fuel.toFixed(1)}/{hud.maxFuel}L
                </span>
              </div>

              {hud.hasJetpack && (
                <div className="pointer-events-auto bg-slate-900/90 backdrop-blur-md border border-white/15 rounded-xl px-2.5 py-1.5 flex items-center gap-2 shadow-lg">
                  <span>🚀</span>
                  <div className="w-16 h-3 bg-black/60 rounded-full overflow-hidden border border-white/15">
                    <div
                      style={{ width: `${jetPct}%` }}
                      className="h-full rounded-full bg-gradient-to-r from-orange-500 to-sky-400"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="pointer-events-auto bg-slate-900/85 backdrop-blur-md border border-white/15 rounded-xl px-3 py-1 text-xs font-body font-bold text-slate-300 flex flex-wrap items-center gap-2">
                <span>
                  🏁 Poz. <strong className="font-mono-num text-white">{hud.level}</strong>
                </span>
                <span className="text-slate-600">|</span>
                <span className="text-emerald-400">{hud.biomeName}</span>
                <span className="text-slate-600">|</span>
                <span>
                  ⚡ <strong className="font-mono-num text-sky-400">{hud.speedKmh}</strong> km/h
                </span>
                <span className="text-slate-600">|</span>
                <span style={{ color: diffCfg.color }}>{diffCfg.badge}</span>
                {hud.activeHazards.length > 0 && (
                  <>
                    <span className="text-slate-600">|</span>
                    <span className="text-orange-400">⚠️ {hud.activeHazards.length} utrud.</span>
                  </>
                )}
                <span className="text-slate-600">|</span>
                <span>
                  {vehicleCfg.icon} <strong className="text-white">{vehicleCfg.name}</strong>
                </span>
                <span className="text-slate-600">|</span>
                <span>
                  🛒 <strong className="font-mono-num text-amber-400">{hud.ownedCount}</strong>/{hud.shopTotalCount}
                </span>
                <span className="text-slate-600">|</span>
                <span>
                  🪙 <strong className="font-mono-num text-emerald-400">x{hud.totalCoinMult.toFixed(2)}</strong>
                </span>
              </div>

              {/* Aktywne czasowe buffy z Koła Fortuny */}
              {(hud.buffs.turboSec > 0 || hud.buffs.magnetSec > 0 || hud.buffs.doubleCoinsSec > 0) && (
                <div className="pointer-events-auto bg-slate-900/90 border border-amber-400/40 rounded-xl px-2.5 py-1 text-xs font-mono-num font-bold flex items-center gap-2.5">
                  {hud.buffs.turboSec > 0 && <span className="text-orange-400">🔥 {hud.buffs.turboSec}s</span>}
                  {hud.buffs.magnetSec > 0 && <span className="text-indigo-300">🧲 {hud.buffs.magnetSec}s</span>}
                  {hud.buffs.doubleCoinsSec > 0 && (
                    <span className="text-teal-300">⚡2x {hud.buffs.doubleCoinsSec}s</span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* PRAWA STRONA HUD — PRZYCISKI */}
          <div className="flex flex-wrap items-center gap-2 pointer-events-auto">
            <button
              onClick={() => setActiveModal('shop')}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-b from-orange-400 to-orange-600 hover:brightness-110 border border-orange-200 text-white font-bold text-xs md:text-sm shadow-md cursor-pointer whitespace-nowrap shrink-0 transition"
            >
              🛒 Sklep <span className="opacity-80 text-xs">[B]</span>
            </button>

            <button
              onClick={() => setActiveModal('garage')}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 hover:brightness-110 border border-emerald-200 text-slate-950 font-bold text-xs md:text-sm shadow-md cursor-pointer whitespace-nowrap shrink-0 transition"
            >
              🚗 Garaż <span className="opacity-75 text-xs">[G]</span>
            </button>

            <button
              onClick={() => setActiveModal('wheel')}
              className="relative px-3.5 py-2 rounded-xl bg-gradient-to-b from-amber-400 to-amber-500 hover:brightness-110 border border-amber-200 text-slate-950 font-bold text-xs md:text-sm shadow-md cursor-pointer whitespace-nowrap shrink-0 transition"
            >
              🎡 Koło Fortuny <span className="opacity-75 text-xs">[K]</span>
              {hud.freeSpins > 0 && (
                <span className="ml-1.5 font-mono-num text-xs bg-emerald-600 text-white px-1.5 py-0.5 rounded-md">
                  {hud.freeSpins}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveModal('difficulty')}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-b from-sky-500 to-blue-700 hover:brightness-110 border border-sky-300 text-white font-bold text-xs md:text-sm shadow-md cursor-pointer whitespace-nowrap shrink-0 transition"
            >
              ⚙️ Trudność & Utrudnienia <span className="opacity-80 text-xs">[U]</span>
            </button>

            <button
              onClick={() => setActiveModal('builder')}
              disabled={!hud.running}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-b from-purple-500 to-purple-700 hover:brightness-110 disabled:opacity-50 border border-purple-300 text-white font-bold text-xs md:text-sm shadow-md cursor-pointer whitespace-nowrap shrink-0 transition"
            >
              👾 Złóż Wroga <span className="opacity-80 text-xs">[V]</span>
            </button>

            <button
              onClick={() => setActiveModal('admin')}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-b from-rose-500 to-rose-700 hover:brightness-110 border border-rose-300 text-white font-bold text-xs md:text-sm shadow-md cursor-pointer whitespace-nowrap shrink-0 transition"
            >
              🔑 Admin
            </button>

            <button
              onClick={handleToggleSound}
              title="Włącz/wyłącz dźwięk"
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-500 text-white font-bold text-sm shadow-md cursor-pointer whitespace-nowrap shrink-0"
            >
              {soundOn ? '🔊' : '🔇'}
            </button>
          </div>
        </div>

        {/* PASEK ŻYCIA WŁASNEGO BOSSA */}
        {hud.activeBoss && (
          <div className="absolute top-24 left-1/2 -translate-x-1/2 w-[min(480px,86vw)] bg-slate-950/90 border-2 border-red-500 rounded-2xl px-4 py-2 z-20 shadow-xl pointer-events-none">
            <div className="flex justify-between text-xs md:text-sm font-bold text-red-300 mb-1">
              <span>👾 {hud.activeBoss.name}</span>
              <span className="font-mono-num">
                {hud.activeBoss.hp} / {hud.activeBoss.maxHp} HP
              </span>
            </div>
            <div className="w-full h-3.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                style={{ width: `${Math.max(0, (hud.activeBoss.hp / hud.activeBoss.maxHp) * 100)}%` }}
                className="h-full bg-gradient-to-r from-red-600 via-orange-500 to-amber-400 transition-all duration-100"
              />
            </div>
          </div>
        )}

        {/* TOAST */}
        <div
          className={`absolute top-36 left-1/2 -translate-x-1/2 z-40 px-5 py-2 rounded-full bg-slate-950/95 border-2 border-amber-400 text-white text-sm font-bold shadow-2xl pointer-events-none transition-all duration-200 max-w-[92vw] truncate ${
            toast.visible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4'
          }`}
        >
          {toast.msg}
        </div>

        {/* DOLNY PASEK POSTĘPU TRASY */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 w-[min(440px,62vw)] bg-slate-950/80 border border-white/20 rounded-full px-3.5 py-1.5 flex items-center gap-2.5 z-10 pointer-events-none">
          <span className="text-sm">{vehicleCfg.icon}</span>
          <div className="flex-1 h-1.5 bg-white/20 rounded-full relative">
            <div
              style={{ width: `${hud.progressPct}%` }}
              className="h-full rounded-full bg-gradient-to-r from-orange-500 to-amber-400"
            />
            <span
              style={{ left: `${hud.progressPct}%` }}
              className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 text-base"
            >
              🥔
            </span>
          </div>
          <span className="text-sm">🏁</span>
        </div>

        {/* STEROWANIE DOTYKOWE (MOBILE / TABLET) */}
        <div className="md:hidden absolute bottom-12 left-3 right-3 flex justify-between items-end pointer-events-none z-20">
          <div className="flex gap-2 pointer-events-auto">
            <button
              {...bindTouchKey('ArrowLeft')}
              className="w-14 h-14 rounded-full bg-slate-950/75 border-2 border-white/35 text-white text-xl flex items-center justify-center active:bg-orange-500"
            >
              ◀
            </button>
            <button
              {...bindTouchKey('ArrowRight')}
              className="w-14 h-14 rounded-full bg-slate-950/75 border-2 border-white/35 text-white text-xl flex items-center justify-center active:bg-orange-500"
            >
              ▶
            </button>
            <button
              {...bindTouchKey('ShiftLeft')}
              className="w-14 h-14 rounded-full bg-slate-950/75 border-2 border-amber-400 text-white text-xl flex items-center justify-center active:bg-amber-500"
            >
              🔥
            </button>
          </div>
          <div className="flex gap-2 pointer-events-auto items-end">
            <button
              {...bindTouchKey('KeyR', () => engineRef.current?.handleUpright())}
              className="w-12 h-12 rounded-full bg-slate-950/75 border-2 border-emerald-400 text-white text-lg flex items-center justify-center active:bg-emerald-500"
            >
              🔄
            </button>
            <button
              {...bindTouchKey('KeyC', () => engineRef.current?.handleBomb())}
              className="w-13 h-13 rounded-full bg-slate-950/75 border-2 border-purple-400 text-white text-xl flex items-center justify-center active:bg-purple-500"
            >
              💣
            </button>
            <button
              {...bindTouchKey('KeyX', () => engineRef.current?.handleAttack())}
              className="w-13 h-13 rounded-full bg-slate-950/75 border-2 border-red-400 text-white text-xl flex items-center justify-center active:bg-red-500"
            >
              ⚔️
            </button>
            <button
              {...bindTouchKey('Space', () => engineRef.current?.handleJump())}
              className="w-16 h-16 rounded-full bg-slate-950/75 border-2 border-sky-400 text-white text-2xl flex items-center justify-center active:bg-sky-500"
            >
              ⬆️
            </button>
          </div>
        </div>

        {/* EKRAN STARTOWY / PRZEGRANEJ */}
        {!hud.running && activeModal === 'none' && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-4">
            <div className="w-full max-w-2xl rounded-3xl bg-slate-900 border border-white/15 p-6 md:p-8 text-center shadow-2xl">
              <div className="text-5xl mb-2">🥔🏍️🔥</div>
              <h1 className="text-3xl md:text-4xl font-bold text-amber-400 leading-tight mb-2">
                {hud.gameOver ? '💥 Koniec Jazdy!' : 'MotoZiemniak ULTRA: Królestwo Krosów'}
              </h1>

              {hud.gameOver ? (
                <p className="font-body text-slate-300 text-sm md:text-base mb-4">
                  Dotarłeś do <strong className="text-white">Poziomu {hud.level}</strong> ({hud.biomeName})! Masz{' '}
                  <strong className="font-mono-num text-amber-400">{hud.coins.toLocaleString('pl-PL')} 🪙</strong> i{' '}
                  <strong className="font-mono-num text-emerald-400">
                    {hud.ownedCount}/{hud.shopTotalCount}
                  </strong>{' '}
                  przedmiotów oraz <strong className="text-sky-300">{hud.ownedVehicles.length}</strong> pojazdów.
                </p>
              ) : (
                <p className="font-body text-slate-300 text-sm md:text-base mb-4">
                  Kupuj coraz lepsze auta od <strong className="text-emerald-300">5 000 🪙</strong> w Garażu,
                  ulepszenia <strong className="text-amber-300">2x–5x wartości monet</strong> w Sklepie, kręć{' '}
                  <strong className="text-amber-300">Kołem Fortuny</strong> i ustawiaj{' '}
                  <strong className="text-sky-300">trudność oraz utrudnienia</strong>!
                </p>
              )}

              {/* Podgląd wybranego poziomu trudności i utrudnień na starcie */}
              <div className="bg-black/40 border border-white/10 rounded-2xl p-3.5 mb-4 flex flex-wrap items-center justify-between gap-3 text-left">
                <div className="font-body text-xs md:text-sm">
                  <div className="text-slate-400">
                    Pojazd: <strong className="text-white">{vehicleCfg.icon} {vehicleCfg.name}</strong> · Trudność:{' '}
                    <strong style={{ color: diffCfg.color }}>{diffCfg.name}</strong>
                  </div>
                  <div className="text-slate-400 mt-0.5">
                    Aktywne utrudnienia:{' '}
                    <strong className="text-orange-300">
                      {hud.activeHazards.length === 0 ? 'Brak (czysta trasa)' : `${hud.activeHazards.length} wybrane`}
                    </strong>{' '}
                    · Mnożnik monet:{' '}
                    <strong className="font-mono-num text-emerald-400">x{hud.totalCoinMult.toFixed(2)}</strong>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => setActiveModal('garage')}
                    className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer whitespace-nowrap"
                  >
                    🚗 Garaż ({hud.ownedVehicles.length}/{VEHICLES.length})
                  </button>
                  <button
                    onClick={() => setActiveModal('difficulty')}
                    className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs cursor-pointer whitespace-nowrap"
                  >
                    ⚙️ Trudność / Utrudnienia
                  </button>
                  <button
                    onClick={() => setActiveModal('wheel')}
                    className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs cursor-pointer whitespace-nowrap"
                  >
                    🎡 Koło Fortuny ({hud.freeSpins})
                  </button>
                </div>
              </div>

              <div className="bg-black/35 border border-white/10 rounded-2xl p-3.5 mb-5 text-left font-body text-xs md:text-sm text-slate-300 leading-relaxed space-y-1">
                <div>
                  <kbd className="px-1.5 py-0.5 bg-slate-700 rounded text-white font-bold">D</kbd> /{' '}
                  <kbd className="px-1.5 py-0.5 bg-slate-700 rounded text-white font-bold">▶</kbd> Gaz &nbsp;·&nbsp;{' '}
                  <kbd className="px-1.5 py-0.5 bg-slate-700 rounded text-white font-bold">A</kbd> /{' '}
                  <kbd className="px-1.5 py-0.5 bg-slate-700 rounded text-white font-bold">◀</kbd> Hamulec / Backflip 🤸
                  &nbsp;·&nbsp; <kbd className="px-1.5 py-0.5 bg-slate-700 rounded text-white font-bold">R</kbd> Postaw
                  pojazd 🔄
                </div>
                <div>
                  <kbd className="px-1.5 py-0.5 bg-slate-700 rounded text-white font-bold">W</kbd> /{' '}
                  <kbd className="px-1.5 py-0.5 bg-slate-700 rounded text-white font-bold">SPACJA</kbd> Skok & Jetpack
                  🚀 &nbsp;·&nbsp; <kbd className="px-1.5 py-0.5 bg-slate-700 rounded text-white font-bold">X</kbd>{' '}
                  Atak ⚔️ &nbsp;·&nbsp; <kbd className="px-1.5 py-0.5 bg-slate-700 rounded text-white font-bold">C</kbd>{' '}
                  Bomba 💣 &nbsp;·&nbsp;{' '}
                  <kbd className="px-1.5 py-0.5 bg-slate-700 rounded text-white font-bold">SHIFT</kbd> Nitro 🔥
                </div>
                <div>
                  <kbd className="px-1.5 py-0.5 bg-slate-700 rounded text-white font-bold">B</kbd> Sklep 🛒 &nbsp;·&nbsp;{' '}
                  <kbd className="px-1.5 py-0.5 bg-slate-700 rounded text-white font-bold">G</kbd> Garaż 🚗 &nbsp;·&nbsp;{' '}
                  <kbd className="px-1.5 py-0.5 bg-slate-700 rounded text-white font-bold">K</kbd> Koło Fortuny 🎡
                  &nbsp;·&nbsp; <kbd className="px-1.5 py-0.5 bg-slate-700 rounded text-white font-bold">U</kbd> Trudność
                  ⚙️ &nbsp;·&nbsp; <kbd className="px-1.5 py-0.5 bg-slate-700 rounded text-white font-bold">V</kbd> Złóż
                  Wroga 👾
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  onClick={() => engineRef.current?.startGame()}
                  className="px-7 py-3 rounded-2xl bg-gradient-to-b from-orange-400 to-orange-600 hover:brightness-110 border-2 border-orange-200 text-white font-bold text-lg shadow-xl cursor-pointer transition"
                >
                  {hud.gameOver ? '🔄 WRÓĆ NA TRASĘ!' : '🏁 ODPAL SILNIK!'}
                </button>
                <button
                  onClick={() => setActiveModal('admin')}
                  className="px-4 py-3 rounded-2xl bg-gradient-to-b from-rose-500 to-rose-700 hover:brightness-110 border border-rose-300 text-white font-bold text-sm cursor-pointer transition"
                >
                  🔑 Admin
                </button>
                {hud.hasSave && (
                  <button
                    onClick={() => engineRef.current?.resetSave()}
                    className="px-4 py-3 rounded-2xl bg-slate-700 hover:bg-slate-600 text-white font-bold text-sm cursor-pointer transition"
                  >
                    🗑️ Nowy Zapis
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* MODALE */}
        <ShopModal
          open={activeModal === 'shop'}
          coins={hud.coins}
          owned={engineRef.current?.state.owned ?? new Set()}
          shopTotalCount={hud.shopTotalCount}
          equipped={
            engineRef.current?.state.equipped ?? {
              bikeColor: '#ff5500',
              hat: 'none',
              trail: 'none',
              neonWheels: false,
              cape: false,
            }
          }
          passiveIncome={hud.passiveIncome}
          totalCoinMult={hud.totalCoinMult}
          onClose={() => setActiveModal('none')}
          onOpenGarage={() => setActiveModal('garage')}
          onBuyOrEquip={handleBuyOrEquip}
          onQuickFuel={() => engineRef.current?.quickRefuel()}
          onQuickHeal={() => engineRef.current?.quickHeal()}
        />

        <GarageModal
          open={activeModal === 'garage'}
          coins={hud.coins}
          currentVehicleId={hud.vehicleId}
          ownedVehicles={hud.ownedVehicles}
          onBuyOrEquipVehicle={handleBuyOrEquipVehicle}
          onOpenShop={() => setActiveModal('shop')}
          onClose={() => setActiveModal('none')}
        />

        <BuilderModal
          open={activeModal === 'builder'}
          totalCoinMult={hud.totalCoinMult}
          onClose={() => setActiveModal('none')}
          onSpawn={handleSpawnEnemy}
        />

        <WheelModal
          open={activeModal === 'wheel'}
          coins={hud.coins}
          freeSpins={hud.freeSpins}
          onClose={() => setActiveModal('none')}
          onPrizeWon={handlePrizeWon}
        />

        <DifficultyModal
          open={activeModal === 'difficulty'}
          running={hud.running}
          difficulty={hud.difficulty}
          activeHazards={hud.activeHazards}
          totalCoinMult={hud.totalCoinMult}
          onSelectDifficulty={handleSelectDifficulty}
          onToggleHazard={handleToggleHazard}
          onApplyAndRebuild={handleApplyAndRebuild}
          onClose={() => setActiveModal('none')}
        />

        <AdminModal
          open={activeModal === 'admin'}
          coins={hud.coins}
          onAddCoins={(amt) => engineRef.current?.addAdminCoins(amt)}
          onClose={() => setActiveModal('none')}
        />
      </div>
    </div>
  );
}
