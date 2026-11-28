import { BIOMES, DIFFICULTIES, HAZARDS, SHOP_ITEMS, VEHICLES } from './constants';
import { sfx } from './sound';
import {
  CustomEnemyDraft,
  DifficultyId,
  EquippedCosmetics,
  HazardId,
  HudSnapshot,
  ShopItem,
  VehicleConfig,
  VehicleId,
  WheelSegment,
} from './types';

// Polyfill roundRect if missing
if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (
    x: number,
    y: number,
    w: number,
    h: number,
    r: number | number[]
  ) {
    const rad = typeof r === 'number' ? r : Array.isArray(r) ? r[0] : 0;
    this.beginPath();
    this.moveTo(x + rad, y);
    this.lineTo(x + w - rad, y);
    this.quadraticCurveTo(x + w, y, x + w, y + rad);
    this.lineTo(x + w, y + h - rad);
    this.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    this.lineTo(x + rad, y + h);
    this.quadraticCurveTo(x, y + h, x, y + h - rad);
    this.lineTo(x, y + rad);
    this.quadraticCurveTo(x, y, x + rad, y);
    this.closePath();
    return this;
  };
}

interface Platform {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface SurpriseBlock {
  x: number;
  y: number;
  w: number;
  h: number;
  hit: boolean;
  reward: 'fuel' | 'heart' | 'coins';
}

interface CoinItem {
  x: number;
  y: number;
  r: number;
  collected: boolean;
  bob: number;
}

interface FuelCan {
  x: number;
  y: number;
  collected: boolean;
  bob: number;
}

interface Obstacle {
  type: 'boulder';
  x: number;
  y: number;
  r: number;
  w: number;
  h: number;
  hitCd: number;
}

interface Meteor {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  targetX: number;
  warnTimer: number;
  active: boolean;
}

interface Enemy {
  isCustom: boolean;
  name: string;
  type?: string;
  body?: string;
  armor?: string;
  weapon?: string;
  move?: string;
  color?: string;
  scale?: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseSpeed?: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  bounty: number;
  damage: number;
  alive: boolean;
  anim: number;
  patrolOrigin?: number;
  patrolRange?: number;
  attackCd?: number;
  jumpCd?: number;
  hitThisSwing?: boolean;
}

interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  damage: number;
  radius: number;
  color: string;
  explosive?: boolean;
  isBomb?: boolean;
  blastRadius?: number;
  life: number;
}

interface EnemyProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  r: number;
  color: string;
  life: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  color: string;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  vy: number;
  alpha: number;
}

interface ComputedStats {
  maxSpeed: number;
  accel: number;
  maxFuel: number;
  fuelEff: number;
  fuelRegen: number;
  jumpPower: number;
  grip: number;
  extraJumps: number;
  jetpack: number;
  maxJetFuel: number;
  gravity: number;
  airRot: number;
  meleeDmg: number;
  swordReach: number;
  swordColor: string;
  rangedTier: number;
  rangedDmg: number;
  attackSpeed: number;
  critChance: number;
  vampirism: number;
  ramDamage: number;
  slamWave: number;
  maxHp: number;
  maxShield: number;
  shieldRegen: number;
  rollCage: number;
  invulnBonus: number;
  hpRegen: number;
  revive: number;
  deflect: number;
  passive: number;
  coinMult: number;
  stuntMult: number;
  bountyMult: number;
  magnet: number;
  crateBonus: number;
  levelBonus: number;
  nitro: number;
  collectDrone: number;
  combatDrone: number;
  bomb: number;
  parachute: number;
  horn: number;
  headlight: number;
  canBonus: number;
}

const SAVE_KEY = 'motoZiemniakUltraSaveV2';
const TERRAIN_STEP = 20;

export class MotoGameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private rafId: number | null = null;
  private lastTimestamp = 0;
  private accumulator = 0;

  public onHudChange: (hud: HudSnapshot) => void;
  public onToast: (msg: string) => void;

  public state = {
    running: false,
    paused: false,
    gameOver: false,
    level: 1,
    coins: 60,
    totalCoinsEarned: 60,
    defeatedCustomBosses: 0,
    freeSpins: 1,
    difficulty: 'normal' as DifficultyId,
    activeHazards: new Set<HazardId>(),
    vehicleId: 'moto' as VehicleId,
    ownedVehicles: new Set<VehicleId>(['moto']),
    owned: new Set<string>(),
    equipped: {
      bikeColor: '#ff5500',
      hat: 'none',
      trail: 'none',
      neonWheels: false,
      cape: false,
    } as EquippedCosmetics,
    cameraX: 0,
    cameraY: 0,
    shake: 0,
    time: 0,
    passiveAcc: 0,
    regenShieldTimer: 0,
    regenHpTimer: 0,
    reviveUsed: false,
    vampKills: 0,
    hasSave: false,
    crashesAvoided: 0,
    // Wheel of fortune temporary buffs (in frames at 60fps)
    turboBuffFrames: 0,
    magnetBuffFrames: 0,
    doubleCoinsFrames: 0,
    meteorTimer: 180,
    windPhase: 0,
  };

  public stats!: ComputedStats;

  public player = {
    x: 180,
    y: 350,
    vx: 0,
    vy: 0,
    angle: 0,
    angVel: 0,
    facing: 1,
    grounded: false,
    rearGrounded: false,
    frontGrounded: false,
    rearComp: 0,
    frontComp: 0,
    wheelAngle: 0,
    jumpsLeft: 0,
    airSpinAcc: 0,
    hp: 3,
    shield: 0,
    fuel: 20,
    jetFuel: 0,
    invuln: 0,
    crashCd: 0,
    swordTimer: 0,
    swordCooldown: 0,
    bombCooldown: 0,
    droneCooldown: 0,
    outOfFuelToastCd: 0,
  };

  public keys: Record<string, boolean> = {};

  private terrainSamples: (number | null)[] = [];
  private levelLength = 5400;
  private platforms: Platform[] = [];
  private blocks: SurpriseBlock[] = [];
  private coins: CoinItem[] = [];
  private fuelCans: FuelCan[] = [];
  private obstacles: Obstacle[] = [];
  private meteors: Meteor[] = [];
  private enemies: Enemy[] = [];
  private projectiles: Projectile[] = [];
  private enemyProjectiles: EnemyProjectile[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private clouds: { x: number; y: number; scale: number; speed: number }[] = [];
  private hills: { x: number; w: number; h: number; layer: number }[] = [];
  private trees: { x: number; y: number; scale: number }[] = [];
  private flagPole = { x: 5000, y: 260, height: 250 };
  private hudEmitTick = 0;

  constructor(
    canvas: HTMLCanvasElement,
    onHudChange: (hud: HudSnapshot) => void,
    onToast: (msg: string) => void
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not initialize 2D context');
    this.ctx = context;
    this.onHudChange = onHudChange;
    this.onToast = onToast;

    this.loadGame();
    this.recalcStats();
    this.player.hp = this.stats.maxHp;
    this.buildLevel(this.state.level);
    this.emitHud();
  }

  public startLoop() {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0, (now - this.lastTimestamp) / 1000));
      this.lastTimestamp = now;
      this.accumulator += rawDt;

      const FIXED_DT = 1 / 60;
      let steps = 0;
      while (this.accumulator >= FIXED_DT && steps < 4) {
        this.updateFixed();
        this.accumulator -= FIXED_DT;
        steps++;
      }

      this.draw();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public destroy() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    sfx.updateEngine(0, false, true, 0);
  }

  public resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    this.canvas.width = parent.clientWidth;
    this.canvas.height = parent.clientHeight;
  }

  public getDifficultyConfig() {
    return DIFFICULTIES[this.state.difficulty];
  }

  public getTotalCoinMultiplier(): number {
    const diff = this.getDifficultyConfig();
    let hazardBonus = 0;
    HAZARDS.forEach((h) => {
      if (this.state.activeHazards.has(h.id)) hazardBonus += h.coinBonus;
    });
    const buffMult = this.state.doubleCoinsFrames > 0 ? 2 : 1;
    return this.stats.coinMult * diff.coinMult * (1 + hazardBonus) * buffMult;
  }

  public getBiome() {
    return BIOMES[(this.state.level - 1) % BIOMES.length];
  }

  public getVehicleConfig(): VehicleConfig {
    return VEHICLES.find((v) => v.id === this.state.vehicleId) || VEHICLES[0];
  }

  public recalcStats() {
    const diff = this.getDifficultyConfig();
    const veh = this.getVehicleConfig();
    const s: ComputedStats = {
      maxSpeed: 8.8 + veh.speedBonus,
      accel: 0.44 + veh.accelBonus,
      maxFuel: 22 + veh.fuelBonus,
      fuelEff: 1.0,
      fuelRegen: 0,
      jumpPower: 12.6 + veh.jumpBonus,
      grip: 1.0 + veh.gripBonus,
      extraJumps: 0,
      jetpack: 0,
      maxJetFuel: 0,
      gravity: 0.54,
      airRot: 0.048,
      meleeDmg: 0,
      swordReach: 55,
      swordColor: '#38bdf8',
      rangedTier: 0,
      rangedDmg: 0,
      attackSpeed: 1.0,
      critChance: 0,
      vampirism: 0,
      ramDamage: 0,
      slamWave: 0,
      maxHp: 3 + diff.bonusHp + veh.hpBonus,
      maxShield: 0,
      shieldRegen: 0,
      rollCage: 0,
      invulnBonus: 0,
      hpRegen: 0,
      revive: 0,
      deflect: 0,
      passive: 0,
      coinMult: 1.0,
      stuntMult: 1.0,
      bountyMult: 1.0,
      magnet: 48,
      crateBonus: 0,
      levelBonus: 0,
      nitro: 0,
      collectDrone: 0,
      combatDrone: 0,
      bomb: 0,
      parachute: 0,
      horn: 0,
      headlight: 0,
      canBonus: 0,
    };

    let fuelEffRed = 0;
    let coinFactorTotal = 1.0;
    SHOP_ITEMS.forEach((item) => {
      if (!this.state.owned.has(item.id) || !item.stats) return;
      const st = item.stats;
      if (st.speed) s.maxSpeed += st.speed;
      if (st.accel) s.accel += st.accel;
      if (st.maxFuel) s.maxFuel += st.maxFuel;
      if (st.fuelEff) fuelEffRed += st.fuelEff;
      if (st.fuelRegen) s.fuelRegen += st.fuelRegen;
      if (st.jump) s.jumpPower += st.jump;
      if (st.grip) s.grip += st.grip;
      if (st.extraJumps) s.extraJumps += st.extraJumps;
      if (st.jetpack) s.jetpack += st.jetpack;
      if (st.jetFuel) s.maxJetFuel += st.jetFuel;
      if (st.gravMod) s.gravity = Math.max(0.28, s.gravity + st.gravMod);
      if (st.airRot) s.airRot += st.airRot;
      if (st.meleeDmg) s.meleeDmg += st.meleeDmg;
      if (st.swordReach) s.swordReach = Math.max(s.swordReach, 55) + (st.swordReach < 40 ? st.swordReach : 0);
      if (st.swordColor) s.swordColor = st.swordColor;
      if (st.rangedTier) s.rangedTier = Math.max(s.rangedTier, st.rangedTier);
      if (st.rangedDmg) s.rangedDmg += st.rangedDmg;
      if (st.attackSpeed) s.attackSpeed += st.attackSpeed;
      if (st.critChance) s.critChance += st.critChance;
      if (st.vampirism) s.vampirism += st.vampirism;
      if (st.ramDamage) s.ramDamage += st.ramDamage;
      if (st.slamWave) s.slamWave += st.slamWave;
      if (st.maxHp) s.maxHp += st.maxHp;
      if (st.maxShield) s.maxShield += st.maxShield;
      if (st.shieldRegen) s.shieldRegen += st.shieldRegen;
      if (st.rollCage) s.rollCage += st.rollCage;
      if (st.invulnBonus) s.invulnBonus += st.invulnBonus;
      if (st.hpRegen) s.hpRegen += st.hpRegen;
      if (st.revive) s.revive += st.revive;
      if (st.deflect) s.deflect += st.deflect;
      if (st.passive) s.passive += st.passive;
      if (st.coinMult) s.coinMult += st.coinMult;
      if (st.coinFactor) coinFactorTotal *= st.coinFactor;
      if (st.stuntMult) s.stuntMult += st.stuntMult;
      if (st.bountyMult) s.bountyMult += st.bountyMult;
      if (st.magnet) s.magnet += st.magnet;
      if (st.crateBonus) s.crateBonus += st.crateBonus;
      if (st.levelBonus) s.levelBonus += st.levelBonus;
      if (st.nitro) s.nitro += st.nitro;
      if (st.collectDrone) s.collectDrone += st.collectDrone;
      if (st.combatDrone) s.combatDrone += st.combatDrone;
      if (st.bomb) s.bomb += st.bomb;
      if (st.parachute) s.parachute += st.parachute;
      if (st.horn) s.horn += st.horn;
      if (st.headlight) s.headlight += st.headlight;
      if (st.canBonus) s.canBonus += st.canBonus;
    });

    s.coinMult = s.coinMult * coinFactorTotal * veh.coinMultBonus;
    s.fuelEff = Math.max(0.32, 1.0 - fuelEffRed);
    this.stats = s;
    if (this.player.hp > this.stats.maxHp) this.player.hp = this.stats.maxHp;
    if (this.player.fuel > this.stats.maxFuel) this.player.fuel = this.stats.maxFuel;
    if (this.player.shield > this.stats.maxShield) this.player.shield = this.stats.maxShield;
  }

  public buyOrEquipVehicle(veh: VehicleConfig): boolean {
    const owned = this.state.ownedVehicles.has(veh.id);
    if (owned) {
      const oldMaxHp = this.stats.maxHp;
      const oldMaxFuel = this.stats.maxFuel;
      this.state.vehicleId = veh.id;
      this.recalcStats();
      if (this.stats.maxHp > oldMaxHp) this.player.hp += this.stats.maxHp - oldMaxHp;
      if (this.stats.maxFuel > oldMaxFuel) this.player.fuel += this.stats.maxFuel - oldMaxFuel;
      sfx.buy();
      this.onToast(`${veh.icon} Wybrano pojazd: ${veh.name}!`);
      this.saveGame();
      this.emitHud();
      return true;
    }
    if (this.state.coins >= veh.price) {
      const oldMaxHp = this.stats.maxHp;
      const oldMaxFuel = this.stats.maxFuel;
      this.state.coins -= veh.price;
      this.state.ownedVehicles.add(veh.id);
      this.state.vehicleId = veh.id;
      this.recalcStats();
      if (this.stats.maxHp > oldMaxHp) this.player.hp += this.stats.maxHp - oldMaxHp;
      this.player.fuel = this.stats.maxFuel;
      sfx.win();
      this.onToast(`🎉 Kupiono nowy pojazd: ${veh.icon} ${veh.name}!`);
      this.saveGame();
      this.emitHud();
      return true;
    }
    this.onToast(`❌ Potrzebujesz ${veh.price.toLocaleString('pl-PL')} 🪙 na ${veh.name}!`);
    return false;
  }

  public addAdminCoins(amount: number) {
    this.state.coins += amount;
    this.state.totalCoinsEarned += amount;
    sfx.coin();
    this.addFloatText(this.player.x, this.player.y - 52, `+${amount} 🪙 ADMIN`, '#facc15');
    this.saveGame();
    this.emitHud();
  }

  public setDifficulty(diff: DifficultyId) {
    const oldMaxHp = this.stats?.maxHp || 3;
    this.state.difficulty = diff;
    this.recalcStats();
    if (this.stats.maxHp > oldMaxHp) {
      this.player.hp += this.stats.maxHp - oldMaxHp;
    }
    this.player.hp = Math.min(this.player.hp, this.stats.maxHp);
    this.saveGame();
    this.emitHud();
  }

  public toggleHazard(hazard: HazardId) {
    if (this.state.activeHazards.has(hazard)) {
      this.state.activeHazards.delete(hazard);
      if (hazard === 'boulders') {
        this.obstacles = [];
      } else if (hazard === 'horde') {
        this.enemies = this.enemies.filter((e) => e.isCustom);
        if (this.enemies.length === 0) this.enemyProjectiles = [];
      } else if (hazard === 'meteors') {
        this.meteors = [];
      }
    } else {
      this.state.activeHazards.add(hazard);
    }
    this.saveGame();
    this.emitHud();
  }

  public startGame() {
    sfx.init();
    this.recalcStats();
    this.state.gameOver = false;
    if (this.player.hp <= 0) this.player.hp = this.stats.maxHp;
    this.state.running = true;
    this.state.paused = false;
    this.buildLevel(this.state.level);
    this.emitHud();
  }

  public setPaused(paused: boolean) {
    this.state.paused = paused;
    this.emitHud();
  }

  public resetSave() {
    try {
      localStorage.removeItem(SAVE_KEY);
      localStorage.removeItem('motoZiemniakUltraSave');
    } catch {
      // Ignore
    }
    this.state.level = 1;
    this.state.coins = 60;
    this.state.freeSpins = 1;
    this.state.owned.clear();
    this.state.activeHazards.clear();
    this.state.difficulty = 'normal';
    this.state.vehicleId = 'moto';
    this.state.ownedVehicles = new Set<VehicleId>(['moto']);
    this.state.equipped = {
      bikeColor: '#ff5500',
      hat: 'none',
      trail: 'none',
      neonWheels: false,
      cape: false,
    };
    this.state.hasSave = false;
    this.state.gameOver = false;
    this.recalcStats();
    this.player.hp = this.stats.maxHp;
    this.buildLevel(1);
    this.onToast('🗑️ Zapis zresetowany — zaczynasz od nowa!');
    this.emitHud();
  }

  public saveGame() {
    try {
      const data = {
        level: this.state.level,
        coins: Math.floor(this.state.coins),
        freeSpins: this.state.freeSpins,
        difficulty: this.state.difficulty,
        activeHazards: Array.from(this.state.activeHazards),
        vehicleId: this.state.vehicleId,
        ownedVehicles: Array.from(this.state.ownedVehicles),
        owned: Array.from(this.state.owned),
        equipped: this.state.equipped,
        defeatedCustomBosses: this.state.defeatedCustomBosses,
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
      this.state.hasSave = true;
    } catch {
      // Ignore
    }
  }

  private loadGame() {
    try {
      const raw = localStorage.getItem(SAVE_KEY) || localStorage.getItem('motoZiemniakUltraSave');
      if (!raw) return;
      const data = JSON.parse(raw);
      if (typeof data.level === 'number') this.state.level = Math.max(1, data.level);
      if (typeof data.coins === 'number') this.state.coins = Math.max(0, data.coins);
      if (typeof data.freeSpins === 'number') this.state.freeSpins = Math.max(0, data.freeSpins);
      if (data.difficulty && DIFFICULTIES[data.difficulty as DifficultyId]) {
        this.state.difficulty = data.difficulty;
      }
      if (Array.isArray(data.activeHazards)) {
        this.state.activeHazards = new Set(data.activeHazards);
      }
      if (data.vehicleId && VEHICLES.some((v) => v.id === data.vehicleId)) {
        this.state.vehicleId = data.vehicleId;
      }
      if (Array.isArray(data.ownedVehicles)) {
        this.state.ownedVehicles = new Set(['moto', ...data.ownedVehicles]);
      }
      if (Array.isArray(data.owned)) this.state.owned = new Set(data.owned);
      if (data.equipped) Object.assign(this.state.equipped, data.equipped);
      if (typeof data.defeatedCustomBosses === 'number') {
        this.state.defeatedCustomBosses = data.defeatedCustomBosses;
      }
      this.state.hasSave = true;
    } catch {
      // Ignore
    }
  }

  // ============================================================================
  // KOŁO FORTUNY — ODBIERANIE NAGRODY
  // ============================================================================
  public applyWheelPrize(seg: WheelSegment, usedFreeSpin: boolean, spinCost: number): string {
    if (usedFreeSpin) {
      this.state.freeSpins = Math.max(0, this.state.freeSpins - 1);
    } else {
      this.state.coins = Math.max(0, this.state.coins - spinCost);
    }

    let message = '';
    switch (seg.type) {
      case 'coins': {
        this.state.coins += seg.value;
        this.state.totalCoinsEarned += seg.value;
        this.addFloatText(this.player.x, this.player.y - 50, `+${seg.value} 🪙`, '#facc15');
        message = `Wygrałeś +${seg.value} 🪙!`;
        break;
      }
      case 'fuel': {
        this.player.fuel = this.stats.maxFuel;
        this.addFloatText(this.player.x, this.player.y - 50, '⛽ PEŁNY BAK!', '#4ade80');
        message = 'Twój bak paliwa został zatankowany do pełna!';
        break;
      }
      case 'heal': {
        this.player.hp = Math.min(this.stats.maxHp, this.player.hp + seg.value);
        this.addFloatText(this.player.x, this.player.y - 50, `❤️ +${seg.value} HP!`, '#f472b6');
        message = `Odzyskano +${seg.value} ❤️ zdrowia!`;
        break;
      }
      case 'shield': {
        const cap = Math.max(this.stats.maxShield, 2);
        this.player.shield = Math.min(cap + 2, this.player.shield + seg.value);
        this.addFloatText(this.player.x, this.player.y - 50, `🛡️ +${seg.value} Tarcze!`, '#38bdf8');
        message = `Otrzymałeś +${seg.value} 🛡️ ładunki tarczy ochronnej!`;
        break;
      }
      case 'turbo': {
        this.state.turboBuffFrames = seg.value * 60;
        this.addFloatText(this.player.x, this.player.y - 50, '🔥 TURBO BOOST!', '#f97316');
        message = `Aktywowano Turbo Boost na ${seg.value} sekund!`;
        break;
      }
      case 'magnet': {
        this.state.magnetBuffFrames = seg.value * 60;
        this.addFloatText(this.player.x, this.player.y - 50, '🧲 MEGA MAGNES!', '#818cf8');
        message = `Aktywowano Mega Magnes na ${seg.value} sekund!`;
        break;
      }
      case 'doubleCoins': {
        this.state.doubleCoinsFrames = seg.value * 60;
        this.addFloatText(this.player.x, this.player.y - 50, '⚡ 2x MONETY!', '#2dd4bf');
        message = `Wszystkie monety warte 2x więcej przez ${seg.value}s!`;
        break;
      }
      case 'freeItem': {
        const unowned = SHOP_ITEMS.filter((it) => !this.state.owned.has(it.id));
        if (unowned.length > 0) {
          const picked = unowned[Math.floor(Math.random() * unowned.length)];
          this.unlockShopItemFree(picked);
          message = `Odblokowano darmowy przedmiot: ${picked.icon} ${picked.name}!`;
        } else {
          this.state.coins += 150;
          message = `Masz już wszystkie ${SHOP_ITEMS.length} przedmiotów! Otrzymujesz +150 🪙!`;
        }
        break;
      }
      default:
        break;
    }

    sfx.wheelWin();
    this.saveGame();
    this.emitHud();
    return message;
  }

  private unlockShopItemFree(item: ShopItem) {
    this.state.owned.add(item.id);
    const oldMaxHp = this.stats.maxHp;
    const oldMaxFuel = this.stats.maxFuel;
    const oldMaxShield = this.stats.maxShield;
    this.recalcStats();
    if (item.cosmetic) this.applyCosmetic(item.cosmetic);
    if (this.stats.maxHp > oldMaxHp) this.player.hp = this.stats.maxHp;
    if (this.stats.maxFuel > oldMaxFuel) this.player.fuel = this.stats.maxFuel;
    if (this.stats.maxShield > oldMaxShield) this.player.shield = this.stats.maxShield;
    if (this.stats.maxJetFuel > 0 && this.player.jetFuel === 0) this.player.jetFuel = this.stats.maxJetFuel;
  }

  public buyOrEquipShopItem(item: ShopItem): boolean {
    const owned = this.state.owned.has(item.id);
    if (owned && item.cosmetic) {
      this.applyCosmetic(item.cosmetic);
      sfx.buy();
      this.saveGame();
      this.emitHud();
      return true;
    }
    if (!owned && this.state.coins >= item.price) {
      this.state.coins -= item.price;
      this.unlockShopItemFree(item);
      sfx.buy();
      this.onToast(`✅ Kupiono: ${item.name}!`);
      this.saveGame();
      this.emitHud();
      return true;
    }
    return false;
  }

  public quickRefuel(): boolean {
    if (this.player.fuel >= this.stats.maxFuel - 0.5) {
      this.onToast('⛽ Bak jest już pełny!');
      return false;
    }
    if (this.state.coins >= 10) {
      this.state.coins -= 10;
      this.player.fuel = this.stats.maxFuel;
      sfx.fuel();
      this.onToast('⛽ Bak zatankowany do pełna!');
      this.saveGame();
      this.emitHud();
      return true;
    }
    this.onToast('❌ Potrzebujesz 10 🪙 na tankowanie!');
    return false;
  }

  public quickHeal(): boolean {
    if (this.player.hp >= this.stats.maxHp) {
      this.onToast('❤️ Masz już pełne zdrowie!');
      return false;
    }
    if (this.state.coins >= 15) {
      this.state.coins -= 15;
      this.player.hp++;
      sfx.buy();
      this.onToast('❤️ Odzyskano 1 serce zdrowia!');
      this.saveGame();
      this.emitHud();
      return true;
    }
    this.onToast('❌ Potrzebujesz 15 🪙 na apteczkę!');
    return false;
  }

  private applyCosmetic(c: NonNullable<ShopItem['cosmetic']>) {
    if (c.bikeColor) this.state.equipped.bikeColor = c.bikeColor;
    if (c.hat) this.state.equipped.hat = c.hat;
    if (c.trail) this.state.equipped.trail = c.trail;
    if (c.neonWheels) this.state.equipped.neonWheels = true;
    if (c.cape) this.state.equipped.cape = true;
  }

  // ============================================================================
  // GENERATOR TRASY
  // ============================================================================
  public buildLevel(lvl: number) {
    this.recalcStats();
    const diff = this.getDifficultyConfig();
    const hasFuelCrisis = this.state.activeHazards.has('fuelCrisis');
    const hasBoulders = this.state.activeHazards.has('boulders');
    const hasHorde = this.state.activeHazards.has('horde');

    this.levelLength = 5200 + (lvl - 1) * 900;
    const numSamples = Math.ceil((this.levelLength + 1200) / TERRAIN_STEP);
    this.terrainSamples = new Array(numSamples).fill(520);

    this.platforms = [];
    this.blocks = [];
    this.coins = [];
    this.fuelCans = [];
    this.obstacles = [];
    this.meteors = [];
    this.enemies = [];
    this.projectiles = [];
    this.enemyProjectiles = [];
    this.particles = [];
    this.floatingTexts = [];
    this.trees = [];

    // 1. Płynny, naturalny, falisty teren crossowy (bez ostrych szpil powodujących bugi)
    const seed = lvl * 13.7;
    const rough = diff.terrainRoughness;
    for (let i = 0; i < numSamples; i++) {
      const x = i * TERRAIN_STEP;
      if (x < 480) {
        this.terrainSamples[i] = 520;
      } else if (x > this.levelLength - 560) {
        this.terrainSamples[i] = 520;
      } else {
        const blend = Math.min(1, (x - 480) / 340, (this.levelLength - 560 - x) / 340);
        const h1 = Math.sin(x * 0.0038 + seed) * 62 * rough;
        const h2 = Math.sin(x * 0.0095 + seed * 2) * 26 * rough;
        const h3 = Math.cos(x * 0.017 + seed * 0.7) * 9 * rough;
        this.terrainSamples[i] = 510 + (h1 + h2 + h3) * blend;
      }
    }

    // 2. Przepaście + łagodne rampy wybicia
    let pitX = 1220;
    while (pitX < this.levelLength - 920) {
      const pitWidth = (130 + Math.min(100, Math.random() * 80 + lvl * 8)) * diff.pitWidthMult;
      const startIdx = Math.floor(pitX / TERRAIN_STEP);
      const endIdx = Math.floor((pitX + pitWidth) / TERRAIN_STEP);

      for (let r = 1; r <= 7; r++) {
        const idx = startIdx - r;
        const val = this.terrainSamples[idx];
        if (idx > 25 && val !== null && val !== undefined) {
          this.terrainSamples[idx] = val - (8 - r) * 4.5;
        }
      }
      for (let j = startIdx; j <= endIdx; j++) {
        this.terrainSamples[j] = null;
      }

      const arcCount = 5;
      const baseY = this.terrainSamples[startIdx - 1] ?? 480;
      for (let c = 0; c < arcCount; c++) {
        const t = c / (arcCount - 1);
        this.coins.push({
          x: pitX - 10 + t * (pitWidth + 20),
          y: baseY - 75 - Math.sin(t * Math.PI) * 65,
          r: 13,
          collected: false,
          bob: c * 0.6,
        });
      }

      pitX += 820 + Math.random() * 480;
    }

    // 3. Monety, kanistry, platformy, przeszkody i wrogowie
    const fuelThreshold = Math.max(1, Math.round(3 / (diff.fuelCanFreqMult * (hasFuelCrisis ? 0.6 : 1.0))));
    let stepIdx = 0;
    for (let x = 380; x < this.levelLength - 580; x += 250) {
      stepIdx++;
      const g = this.sampleTerrain(x);
      if (g.isGap) continue;

      if (Math.random() > 0.35) {
        this.trees.push({ x: x + (Math.random() - 0.5) * 90, y: g.y, scale: 0.75 + Math.random() * 0.6 });
      }

      if (Math.random() > 0.25) {
        for (let k = 0; k < 4; k++) {
          const cx = x + k * 38;
          const cg = this.sampleTerrain(cx);
          if (!cg.isGap) {
            this.coins.push({ x: cx, y: cg.y - 36, r: 13, collected: false, bob: k * 0.5 });
          }
        }
      }

      if (stepIdx % fuelThreshold === 1) {
        this.fuelCans.push({ x: x + 70, y: g.y - 26, collected: false, bob: Math.random() * 6 });
      }

      if (Math.random() > 0.45) {
        const pw = 155 + Math.random() * 85;
        const py = g.y - 148;
        this.platforms.push({ x: x - 20, y: py, w: pw, h: 26 });
        this.blocks.push({
          x: x - 20 + pw / 2 - 22,
          y: py - 108,
          w: 44,
          h: 44,
          hit: false,
          reward: Math.random() > 0.7 ? 'fuel' : Math.random() > 0.74 ? 'heart' : 'coins',
        });
        for (let m = 0; m < 3; m++) {
          this.coins.push({ x: x + 15 + m * 40, y: py - 30, r: 13, collected: false, bob: m });
        }
      }

      // Przeszkody z Utrudnienia "Głazy na Trasie" (bez kolców!)
      if (hasBoulders && x > 620 && Math.random() > 0.48) {
        const ox = x + 40;
        const og = this.sampleTerrain(ox);
        if (!og.isGap) {
          this.obstacles.push({ type: 'boulder', x: ox, y: og.y - 16, r: 22, w: 44, h: 40, hitCd: 0 });
        }
      }

      // Wrogowie (grzybki, niebieskie żuki, gluty) — TYLKO gdy wybrano utrudnienie "Horda Wrogów"
      if (hasHorde && x > 650 && Math.random() > 0.28) {
        const types = ['mushroom', 'beetle', 'slime'];
        const type = types[Math.floor(Math.random() * Math.min(types.length, 1 + lvl))];
        const baseHp = (type === 'beetle' ? 35 : 22) + (lvl - 1) * 10;
        const hp = Math.round(baseHp * diff.enemyHpMult * 1.2);
        const spd = (1.5 + lvl * 0.14) * diff.enemySpeedMult * 1.25;
        this.enemies.push({
          isCustom: false,
          name: type === 'beetle' ? 'Pancerny Żuk' : type === 'slime' ? 'Skaczący Glut' : 'Zły Grzyb',
          type,
          x: x + 110,
          y: g.y - 20,
          vx: -spd,
          vy: 0,
          w: 40,
          h: 38,
          hp,
          maxHp: hp,
          bounty: 6 + lvl * 2,
          damage: 1,
          alive: true,
          anim: Math.random() * 5,
          patrolOrigin: x + 110,
          patrolRange: 170,
          attackCd: 90,
        });
      }
    }

    this.clouds = [];
    for (let i = 0; i < 30; i++) {
      this.clouds.push({
        x: i * 310 + Math.random() * 140,
        y: 45 + Math.random() * 150,
        scale: 0.65 + Math.random() * 0.75,
        speed: 0.14 + Math.random() * 0.22,
      });
    }
    this.hills = [];
    for (let i = 0; i < 24; i++) {
      this.hills.push({
        x: i * 440 - 200,
        w: 400 + Math.random() * 260,
        h: 130 + Math.random() * 150,
        layer: i % 2,
      });
    }

    const flagX = this.levelLength - 260;
    this.flagPole = { x: flagX, y: 520 - 250, height: 250 };

    // Reset gracza
    this.player.x = 180;
    this.player.y = 460;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.angle = 0;
    this.player.angVel = 0;
    this.player.airSpinAcc = 0;
    this.player.fuel = this.stats.maxFuel;
    this.player.jetFuel = this.stats.maxJetFuel;
    this.player.shield = this.stats.maxShield;
    this.player.crashCd = 0;
    this.player.invuln = 30;
    this.state.reviveUsed = false;
    this.state.cameraX = 0;
    this.state.cameraY = 0;
    this.emitHud();
  }

  public sampleTerrain(x: number) {
    const fIdx = x / TERRAIN_STEP;
    const i0 = Math.floor(fIdx);
    const i1 = i0 + 1;
    if (i0 < 0 || i1 >= this.terrainSamples.length) return { isGap: true, y: 9999, slope: 0 };
    const y0 = this.terrainSamples[i0];
    const y1 = this.terrainSamples[i1];
    if (y0 === null || y1 === null) return { isGap: true, y: 9999, slope: 0 };
    const t = fIdx - i0;
    return {
      isGap: false,
      y: y0 + (y1 - y0) * t,
      slope: Math.atan2(y1 - y0, TERRAIN_STEP),
    };
  }

  // Naprawiona funkcja detekcji podłoża — ZERO tunelowania przez górki!
  private sampleSurfaceUnderWheel(wx: number, wy: number) {
    let bestY = 9999;
    let found = false;

    const t = this.sampleTerrain(wx);
    if (!t.isGap) {
      // Teren poniżej jest ZAWSZE lity (brak górnego limitu penetracji wy <= t.y + 34, który psuł kolizje!)
      bestY = t.y;
      found = true;
    }

    for (const p of this.platforms) {
      if (wx >= p.x - 4 && wx <= p.x + p.w + 4 && wy <= p.y + 24 && p.y < bestY) {
        bestY = p.y;
        found = true;
      }
    }

    for (const b of this.blocks) {
      if (wx >= b.x - 2 && wx <= b.x + b.w + 2 && wy <= b.y + 22 && b.y < bestY) {
        bestY = b.y;
        found = true;
      }
    }

    return { found, y: bestY };
  }

  // ============================================================================
  // AKCJE GRACZA
  // ============================================================================
  public handleJump() {
    if (!this.state.running || this.state.paused) return;

    // Postawienie crossa na koła jeśli przechylony/wywrócony
    const normAng = Math.atan2(Math.sin(this.player.angle), Math.cos(this.player.angle));
    if (Math.abs(normAng) > 1.15 && this.player.grounded) {
      this.player.vy = -9.5;
      this.player.angVel = normAng > 0 ? -0.16 : 0.16;
      this.player.angle *= 0.5;
      sfx.jump();
      this.addFloatText(this.player.x, this.player.y - 45, '🔄 Postawiono!', '#38bdf8');
      return;
    }

    if (this.player.grounded) {
      this.player.vy = -this.stats.jumpPower;
      this.player.grounded = false;
      this.player.jumpsLeft = this.stats.extraJumps;
      this.player.rearComp = -6;
      this.player.frontComp = -6;
      sfx.jump();
      this.spawnParticles(this.player.x, this.player.y + 24, 9, '#d6c7b2');

      if (this.stats.horn > 0) {
        this.enemies.forEach((en) => {
          if (en.alive && Math.hypot(en.x - this.player.x, en.y - this.player.y) < 140) {
            en.vx += en.x > this.player.x ? 7 : -7;
            en.vy = -5;
          }
        });
      }
    } else if (this.player.jumpsLeft > 0) {
      this.player.vy = -this.stats.jumpPower * 0.92;
      this.player.jumpsLeft--;
      sfx.jump();
      this.spawnParticles(this.player.x, this.player.y + 18, 11, '#38bdf8');
    }
  }

  public handleUpright() {
    if (!this.state.running || this.state.paused) return;
    this.player.vy = Math.min(this.player.vy, -8.5);
    this.player.angle = 0;
    this.player.angVel = 0;
    this.player.crashCd = 45;
    sfx.jump();
    this.addFloatText(this.player.x, this.player.y - 48, '🏍️ Balans OK!', '#4ade80');
  }

  public handleAttack() {
    if (!this.state.running || this.state.paused) return;
    if (this.stats.meleeDmg <= 0 && this.stats.rangedTier <= 0) {
      this.onToast('🛒 Kup Miecz lub Procę w Sklepie [B], aby atakować!');
      return;
    }
    if (this.player.swordCooldown > 0) return;

    this.player.swordTimer = 14;
    this.player.swordCooldown = Math.max(8, Math.round(22 / this.stats.attackSpeed));
    if (this.stats.meleeDmg > 0) sfx.sword();

    if (this.stats.rangedTier > 0) {
      sfx.laser();
      const dir = this.player.facing;
      const colors = ['#d97706', '#facc15', '#38bdf8', '#f97316', '#e879f9'];
      this.projectiles.push({
        x: this.player.x + dir * 32,
        y: this.player.y - 10,
        vx: dir * (11.5 + this.stats.rangedTier * 1.4),
        vy: this.stats.rangedTier === 1 ? -1.4 : 0,
        gravity: this.stats.rangedTier === 1 ? 0.14 : 0,
        damage: this.stats.rangedDmg,
        radius: 6 + this.stats.rangedTier * 1.6,
        color: colors[this.stats.rangedTier - 1] || '#38bdf8',
        explosive: this.stats.rangedTier >= 4,
        life: 75,
      });
    }
  }

  public handleBomb() {
    if (!this.state.running || this.state.paused) return;
    if (this.stats.bomb <= 0) {
      this.onToast('💣 Kup Wyrzutnię Bomb w Sklepie [B] (Gadżety)!');
      return;
    }
    if (this.player.bombCooldown > 0) return;
    this.player.bombCooldown = 75;
    sfx.jump();
    this.projectiles.push({
      x: this.player.x + this.player.facing * 20,
      y: this.player.y - 12,
      vx: this.player.facing * 7.5 + this.player.vx * 0.5,
      vy: -7.5,
      gravity: 0.35,
      damage: 65 * this.stats.bomb,
      radius: 11,
      color: '#1e293b',
      isBomb: true,
      explosive: true,
      blastRadius: 110 + this.stats.bomb * 45,
      life: 110,
    });
  }

  public spawnCustomEnemy(draft: CustomEnemyDraft, name: string, calc: { hp: number; spd: number; dmg: number; bounty: number; scale: number }) {
    const spawnX = Math.min(this.flagPole.x - 160, this.player.x + 430);
    const g = this.sampleTerrain(spawnX);
    const spawnY = g.isGap ? 360 : g.y - 45 * calc.scale;

    const customEn: Enemy = {
      isCustom: true,
      name: name.trim() || 'Złożony Wróg',
      body: draft.body,
      armor: draft.armor,
      weapon: draft.weapon,
      move: draft.move,
      color: draft.color,
      scale: calc.scale,
      x: spawnX,
      y: spawnY,
      vx: -calc.spd,
      vy: 0,
      baseSpeed: calc.spd,
      w: 46 * calc.scale,
      h: 46 * calc.scale,
      hp: calc.hp,
      maxHp: calc.hp,
      damage: calc.dmg,
      bounty: calc.bounty,
      alive: true,
      anim: 0,
      attackCd: 75,
      jumpCd: 50,
    };

    this.enemies.push(customEn);
    sfx.bossSpawn();
    this.state.shake = 10;
    this.spawnParticles(spawnX, spawnY, 24, draft.color, 6);
    this.onToast(`👾 ${customEn.name} wkracza na trasę! Nagroda: +${calc.bounty} 🪙!`);
    this.emitHud();
  }

  private spawnParticles(x: number, y: number, count = 8, color = '#facc15', speed = 4) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = Math.random() * speed + 0.8;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.2,
        r: 3 + Math.random() * 4.5,
        alpha: 1,
        color,
      });
    }
  }

  private addFloatText(x: number, y: number, text: string, color = '#facc15') {
    this.floatingTexts.push({ x, y, text, color, vy: -1.6, alpha: 1 });
  }

  private gainCoins(amount: number, x = this.player.x, y = this.player.y - 40, multType: 'normal' | 'stunt' | 'bounty' = 'normal') {
    let mult = this.getTotalCoinMultiplier();
    if (multType === 'stunt') mult *= this.stats.stuntMult;
    if (multType === 'bounty') mult *= this.stats.bountyMult;
    const finalAmt = Math.max(1, Math.round(amount * mult));
    this.state.coins += finalAmt;
    this.state.totalCoinsEarned += finalAmt;
    this.addFloatText(x, y, `+${finalAmt} 🪙`, '#facc15');
    return finalAmt;
  }

  // ============================================================================
  // GŁÓWNA PĘTLA FIZYKI (60Hz FIXED STEP + SUB-STEPPED ZAWIESZENIE)
  // ============================================================================
  private updateFixed() {
    if (!this.state.running || this.state.paused) {
      sfx.updateEngine(0, false, true, this.state.time);
      return;
    }

    this.state.time += 0.05;
    const diff = this.getDifficultyConfig();
    const hasIce = this.state.activeHazards.has('ice');
    const hasWind = this.state.activeHazards.has('wind');
    const hasFuelCrisis = this.state.activeHazards.has('fuelCrisis');
    const hasMeteors = this.state.activeHazards.has('meteors');
    const hasHorde = this.state.activeHazards.has('horde');
    const hasHeavyGrav = this.state.activeHazards.has('heavyGravity');

    // Timery buffów z Koła Fortuny
    if (this.state.turboBuffFrames > 0) this.state.turboBuffFrames--;
    if (this.state.magnetBuffFrames > 0) this.state.magnetBuffFrames--;
    if (this.state.doubleCoinsFrames > 0) this.state.doubleCoinsFrames--;

    // 1. Pasywne zarabianie
    if (this.stats.passive > 0) {
      this.state.passiveAcc += this.stats.passive / 60;
      if (this.state.passiveAcc >= 1) {
        const earned = Math.floor(this.state.passiveAcc);
        this.state.coins += earned;
        this.state.totalCoinsEarned += earned;
        this.state.passiveAcc -= earned;
        if (Math.random() < 0.25) {
          this.addFloatText(
            this.player.x + (Math.random() - 0.5) * 40,
            this.player.y - 55,
            `+${earned} 🪙`,
            '#4ade80'
          );
        }
      }
    }

    if (this.stats.fuelRegen > 0 && this.player.fuel < this.stats.maxFuel) {
      this.player.fuel = Math.min(this.stats.maxFuel, this.player.fuel + this.stats.fuelRegen / 60);
    }

    if (this.stats.shieldRegen > 0 && this.player.shield < this.stats.maxShield) {
      this.state.regenShieldTimer++;
      if (this.state.regenShieldTimer >= 18 * 60) {
        this.player.shield++;
        this.state.regenShieldTimer = 0;
        this.addFloatText(this.player.x, this.player.y - 45, '🛡️ +1 Tarcza!', '#38bdf8');
      }
    }

    if (this.stats.hpRegen > 0 && this.player.hp < this.stats.maxHp) {
      this.state.regenHpTimer++;
      if (this.state.regenHpTimer >= 35 * 60) {
        this.player.hp++;
        this.state.regenHpTimer = 0;
        this.addFloatText(this.player.x, this.player.y - 45, '❤️ +1 HP!', '#4ade80');
      }
    }

    // 2. Gaz, hamulec, wiatr, lód i turbo
    const rightPressed = !!(this.keys['ArrowRight'] || this.keys['KeyD']);
    const leftPressed = !!(this.keys['ArrowLeft'] || this.keys['KeyA']);
    const jumpHeld = !!(this.keys['Space'] || this.keys['ArrowUp'] || this.keys['KeyW']);
    const nitroHeld =
      !!(this.keys['ShiftLeft'] || this.keys['ShiftRight']) && this.stats.nitro > 0 && this.player.fuel > 0.2;
    const turboBuff = this.state.turboBuffFrames > 0;

    const hasFuel = this.player.fuel > 0.05;
    const iceGripFactor = hasIce ? Math.min(0.85, 0.42 + (this.stats.grip - 1) * 0.28) : 1.0;

    const speedCap =
      (hasFuel ? this.stats.maxSpeed : this.stats.maxSpeed * 0.45) *
      (nitroHeld ? 1.28 + this.stats.nitro * 0.14 : 1.0) *
      (turboBuff ? 1.32 : 1.0);
    const driveAccel =
      (hasFuel ? this.stats.accel : this.stats.accel * 0.45) *
      (nitroHeld ? 1.55 : 1.0) *
      (turboBuff ? 1.45 : 1.0) *
      iceGripFactor;

    const veh = this.getVehicleConfig();
    let engineWorking = false;

    if (rightPressed) {
      this.player.facing = 1;
      engineWorking = true;
      if (this.player.grounded) {
        this.player.vx += driveAccel * Math.cos(this.player.angle);
        // Subtelny wheelie tylko na crossie przy szybkim starcie na płaskim
        if (Math.abs(this.player.vx) < speedCap * 0.72 && Math.abs(this.player.angle) < 0.35) {
          this.player.angVel -= 0.0022 / veh.stability;
        }
      } else {
        this.player.vx += driveAccel * 0.36;
        this.player.angVel += (this.stats.airRot * 0.26) / Math.min(1.6, veh.stability * 0.72);
      }
    } else if (leftPressed) {
      engineWorking = true;
      if (this.player.grounded) {
        this.player.vx -= driveAccel * (hasIce ? 0.68 : 0.92);
        if (this.player.vx < -0.8) this.player.facing = -1;
      } else {
        this.player.vx -= driveAccel * 0.32;
        this.player.angVel -= (this.stats.airRot * 0.28) / Math.min(1.6, veh.stability * 0.72);
      }
    } else if (this.player.grounded) {
      this.player.vx *= hasIce ? 0.992 : 0.956;
      if (Math.abs(this.player.vx) < 0.08) this.player.vx = 0;
    }

    // Wiatr czołowy (Utrudnienie)
    if (hasWind) {
      this.state.windPhase += 0.04;
      const gust = 0.065 + Math.sin(this.state.windPhase) * 0.035;
      this.player.vx -= this.player.grounded ? gust * 0.55 : gust * 1.1;
      if (Math.random() < 0.35) {
        this.particles.push({
          x: this.state.cameraX + this.canvas.width + 20,
          y: this.state.cameraY + Math.random() * this.canvas.height,
          vx: -14 - Math.random() * 6,
          vy: 0.8,
          r: 2.2,
          alpha: 0.45,
          color: '#e0f2fe',
        });
      }
    }

    // Zużycie paliwa
    if (engineWorking && hasFuel) {
      const burn =
        (0.016 + (nitroHeld ? 0.028 : 0)) *
        this.stats.fuelEff *
        diff.fuelBurnMult *
        (hasFuelCrisis ? 1.3 : 1.0);
      this.player.fuel = Math.max(0, this.player.fuel - burn);
    } else if (engineWorking && !hasFuel) {
      if (this.player.outOfFuelToastCd <= 0) {
        this.onToast('⛽ Brak paliwa! Tryb rezerwy — zbierz kanister lub zatankuj [B]!');
        this.player.outOfFuelToastCd = 220;
      }
    }
    if (this.player.outOfFuelToastCd > 0) this.player.outOfFuelToastCd--;

    if ((nitroHeld || turboBuff) && rightPressed) {
      this.spawnParticles(
        this.player.x - Math.cos(this.player.angle) * 32,
        this.player.y + 4,
        2,
        this.stats.nitro >= 2 || turboBuff ? '#38bdf8' : '#ff6b2b',
        3.5
      );
    } else if (this.state.equipped.trail !== 'none' && Math.abs(this.player.vx) > 2.5) {
      const tc =
        this.state.equipped.trail === 'rainbow'
          ? `hsl(${(this.state.time * 40) % 360}, 95%, 60%)`
          : '#f97316';
      this.particles.push({
        x: this.player.x - Math.cos(this.player.angle) * 30,
        y: this.player.y + 6,
        vx: -this.player.vx * 0.2,
        vy: (Math.random() - 0.5) * 1.2,
        r: 4.5,
        alpha: 0.85,
        color: tc,
      });
    }

    // Jetpack
    if (
      this.stats.jetpack > 0 &&
      jumpHeld &&
      !this.player.grounded &&
      this.player.jetFuel > 0 &&
      this.player.vy > -6
    ) {
      const lift = 0.82 + this.stats.jetpack * 0.16;
      this.player.vy -= lift;
      this.player.jetFuel = Math.max(0, this.player.jetFuel - 0.9);
      if (Math.random() < 0.65) {
        this.particles.push({
          x: this.player.x - this.player.facing * 18,
          y: this.player.y + 6,
          vx: -this.player.facing * 2 + (Math.random() - 0.5) * 2,
          vy: 4.5 + Math.random() * 2.5,
          r: 6,
          alpha: 1,
          color: Math.random() > 0.4 ? '#ff6b2b' : '#38bdf8',
        });
      }
    } else if (this.player.grounded && this.player.jetFuel < this.stats.maxJetFuel) {
      this.player.jetFuel = Math.min(this.stats.maxJetFuel, this.player.jetFuel + 1.5);
    }

    // Limity prędkości i grawitacja
    if (this.player.vx > speedCap) this.player.vx = speedCap;
    if (this.player.vx < -speedCap * 0.72) this.player.vx = -speedCap * 0.72;
    this.player.angVel = Math.max(-0.145, Math.min(0.145, this.player.angVel));

    let grav = this.stats.gravity * (hasHeavyGrav ? 1.28 : 1.0);
    if (this.stats.parachute > 0 && this.player.vy > 6 && jumpHeld) grav *= 0.45;
    this.player.vy = Math.min(16, this.player.vy + grav);

    // 3. SUB-STEPPED FIZYKA DWUKOŁOWEGO ZAWIESZENIA + KONTROLA GŁOWY KIEROWCY
    if (this.player.crashCd > 0) this.player.crashCd--;

    const prevY = this.player.y;
    const prevVy = this.player.vy;
    const wasGrounded = this.player.grounded;
    const SUBSTEPS = 3;
    const wheelRadius = veh.wheelRadius;
    const rlx = -veh.wheelbaseHalf;
    const rly = 16;
    const flx = veh.wheelbaseHalf;
    const fly = 16;

    let anyRearGrounded = false;
    let anyFrontGrounded = false;
    let maxImpactDown = 0;

    for (let step = 0; step < SUBSTEPS; step++) {
      this.player.x += this.player.vx / SUBSTEPS;
      this.player.y += this.player.vy / SUBSTEPS;
      this.player.angle += this.player.angVel / SUBSTEPS;

      if (this.player.x < 55) {
        this.player.x = 55;
        this.player.vx = Math.max(0, this.player.vx);
      }

      const cosA = Math.cos(this.player.angle);
      const sinA = Math.sin(this.player.angle);

      const rwx = this.player.x + rlx * cosA - rly * sinA;
      const rwy = this.player.y + rlx * sinA + rly * cosA;
      const fwx = this.player.x + flx * cosA - fly * sinA;
      const fwy = this.player.y + flx * sinA + fly * cosA;

      const surfR = this.sampleSurfaceUnderWheel(rwx, rwy);
      const surfF = this.sampleSurfaceUnderWheel(fwx, fwy);

      const penR = surfR.found ? rwy + wheelRadius - surfR.y : -99;
      const penF = surfF.found ? fwy + wheelRadius - surfF.y : -99;

      const rearTouch = penR >= 0;
      const frontTouch = penF >= 0;
      if (rearTouch) anyRearGrounded = true;
      if (frontTouch) anyFrontGrounded = true;

      if (rearTouch || frontTouch) {
        if (this.player.vy > maxImpactDown) maxImpactDown = this.player.vy;

        // Płynna sprężyna zawieszenia + twardy odbojnik anty-tunelowy
        const maxPen = Math.max(rearTouch ? penR : 0, frontTouch ? penF : 0);
        const smoothLift = Math.min(maxPen, 8) * 0.45 + Math.max(0, maxPen - 8) * 0.88;
        this.player.y -= smoothLift;

        if (this.player.vy > 0) {
          this.player.vy *= 0.18;
        }

        this.player.rearComp = rearTouch ? Math.min(13, Math.max(0, penR * 0.82)) : this.player.rearComp * 0.78;
        this.player.frontComp = frontTouch ? Math.min(13, Math.max(0, penF * 0.82)) : this.player.frontComp * 0.78;

        if (rearTouch && frontTouch) {
          const slopeAngle = Math.atan2(surfF.y - surfR.y, fwx - rwx);
          const angleDiff = Math.atan2(
            Math.sin(slopeAngle - this.player.angle),
            Math.cos(slopeAngle - this.player.angle)
          );
          const alignRate = Math.min(0.85, 0.48 + (veh.stability - 1) * 0.18);
          this.player.angle += angleDiff * (alignRate / SUBSTEPS);
          this.player.angVel *= 0.72;
          // Fizyczny wpływ stoku na prędkość + wspomaganie podjazdu pod górki
          const slopeGravity = Math.sin(slopeAngle) * (0.19 / Math.max(1, veh.stability * 0.72));
          this.player.vx += slopeGravity / SUBSTEPS;
          if (rightPressed && slopeAngle < -0.05 && hasFuel) {
            this.player.vx += (Math.min(0.45, Math.abs(slopeAngle)) * 0.24 * Math.min(2.2, veh.stability)) / SUBSTEPS;
          }
        } else if (rearTouch) {
          const normA = Math.atan2(Math.sin(this.player.angle), Math.cos(this.player.angle));
          if (Math.abs(normA) < 1.45) {
            this.player.angVel += (0.009 * veh.stability) / SUBSTEPS;
          }
        } else if (frontTouch) {
          const normA = Math.atan2(Math.sin(this.player.angle), Math.cos(this.player.angle));
          if (Math.abs(normA) < 1.45) {
            this.player.angVel -= (0.009 * veh.stability) / SUBSTEPS;
          }
        }
      }

      // FIZYCZNE SPRAWDZENIE KASKU / DACHU POJAZDU
      const headX = this.player.x + -2 * cosA - -35 * sinA;
      const headY = this.player.y + -2 * sinA + -35 * cosA;
      const headSurf = this.sampleTerrain(headX);
      const normA = Math.atan2(Math.sin(this.player.angle), Math.cos(this.player.angle));

      if (!headSurf.isGap && headY + 12 > headSurf.y) {
        const headPen = headY + 12 - headSurf.y;
        this.player.y -= headPen;
        if (this.player.vy > 0) this.player.vy = -Math.min(4.5, this.player.vy * 0.4);

        const isInverted = Math.abs(normA) > diff.crashAngleThreshold;
        const hardImpact = maxImpactDown > diff.crashImpactThreshold || Math.abs(this.player.vx) > 7.5;

        if (isInverted && this.player.crashCd <= 0) {
          if (this.stats.rollCage > 0) {
            this.player.crashCd = 70;
            this.state.crashesAvoided++;
            this.addFloatText(this.player.x, this.player.y - 45, '⛑️ Klatka uratowała!', '#38bdf8');
            this.player.vy = -7;
            this.player.angle *= 0.25;
            this.player.angVel = 0;
          } else if (veh.hasRoof && maxImpactDown <= diff.crashImpactThreshold + 3.5 && this.player.invuln <= 0) {
            this.player.crashCd = 50;
            this.state.crashesAvoided++;
            this.player.vy = -6.2;
            this.player.angle *= 0.3;
            this.player.angVel = normA > 0 ? -0.08 : 0.08;
            this.addFloatText(this.player.x, this.player.y - 45, '🚗 Dach ochronił!', '#facc15');
          } else if (hardImpact && this.player.invuln <= 0) {
            this.player.crashCd = diff.crashCooldownFrames;
            this.damagePlayer(false, veh.hasRoof ? '💥 Dachowanie przy dużej prędkości! (-1 ❤️)' : '💥 Kraksa na kask! (-1 ❤️)');
            this.player.vy = -7.5;
            this.player.angle = 0;
            this.player.angVel = 0;
          } else {
            this.player.crashCd = 35;
            this.state.crashesAvoided++;
            this.player.vy = -5.5;
            this.player.angVel = normA > 0 ? -0.12 : 0.12;
          }
        }
      }
    }

    this.player.angVel *= 0.91;
    this.player.rearGrounded = anyRearGrounded;
    this.player.frontGrounded = anyFrontGrounded;
    this.player.grounded = anyRearGrounded || anyFrontGrounded;

    if (this.player.grounded) {
      if (!wasGrounded) {
        const fullFlips = Math.floor(Math.abs(this.player.airSpinAcc) / (Math.PI * 1.65));
        const normalizedAng = Math.atan2(Math.sin(this.player.angle), Math.cos(this.player.angle));

        if (fullFlips >= 1 && Math.abs(normalizedAng) < 1.35) {
          const stuntReward = fullFlips * 25;
          this.gainCoins(stuntReward, this.player.x, this.player.y - 55, 'stunt');
          this.addFloatText(
            this.player.x,
            this.player.y - 80,
            fullFlips > 1 ? `🔥 ${fullFlips}x MEGA FLIP!` : '🤸 SUPER FLIP!',
            '#38bdf8'
          );
          sfx.stunt();
          this.spawnParticles(this.player.x, this.player.y, 18, '#38bdf8', 5);
        }

        if (prevVy > 9 && this.stats.slamWave > 0) {
          this.spawnParticles(this.player.x, this.player.y + 20, 16, '#f97316', 6);
          this.enemies.forEach((en) => {
            if (en.alive && Math.hypot(en.x - this.player.x, en.y - this.player.y) < 160) {
              this.damageEnemy(en, this.stats.slamWave);
            }
          });
        }

        if (prevVy > 5) {
          this.spawnParticles(this.player.x, this.player.y + 24, 6, '#b49a7e', 3);
        }
        this.player.airSpinAcc = 0;
        this.player.jumpsLeft = this.stats.extraJumps;
      }
    } else {
      this.player.rearComp *= 0.82;
      this.player.frontComp *= 0.82;
      this.player.airSpinAcc += this.player.angVel;
      // Łagodna stabilizacja w locie (mocniejsza w autach)
      if (!leftPressed && !rightPressed) {
        const normA = Math.atan2(Math.sin(this.player.angle), Math.cos(this.player.angle));
        this.player.angVel += -normA * (0.011 * Math.min(2.0, veh.stability));
      }
    }

    this.player.wheelAngle += this.player.vx * 0.085;
    if (this.player.grounded && Math.abs(this.player.vx) > 3 && Math.random() < 0.35) {
      const cosA = Math.cos(this.player.angle);
      const sinA = Math.sin(this.player.angle);
      const rwx = this.player.x + rlx * cosA - rly * sinA;
      const rwy = this.player.y + rlx * sinA + rly * cosA;
      this.particles.push({
        x: rwx,
        y: rwy + wheelRadius * 0.8,
        vx: -this.player.vx * 0.35,
        vy: -Math.random() * 2.5,
        r: 3 + Math.random() * 2,
        alpha: 0.8,
        color: hasIce ? '#bae6fd' : this.getBiome().dirtAlt,
      });
    }

    // 4. Kolizje z blokami [?] od dołu
    for (const b of this.blocks) {
      if (Math.abs(this.player.x - (b.x + b.w / 2)) < 42 && this.player.vy < 0) {
        const headY = this.player.y - 32;
        if (headY <= b.y + b.h && prevY - 32 >= b.y + b.h - 16) {
          this.player.y = b.y + b.h + 32;
          this.player.vy = 2.5;
          if (!b.hit) {
            b.hit = true;
            sfx.coin();
            this.spawnParticles(b.x + b.w / 2, b.y, 14, '#facc15', 5);
            if (b.reward === 'heart' && this.player.hp < this.stats.maxHp) {
              this.player.hp++;
              this.addFloatText(b.x + 22, b.y - 10, '❤️ +1 HP!', '#4ade80');
            } else if (b.reward === 'fuel') {
              const addL = this.stats.maxFuel * 0.45;
              this.player.fuel = Math.min(this.stats.maxFuel, this.player.fuel + addL);
              this.addFloatText(b.x + 22, b.y - 10, `⛽ +${Math.round(addL)}L!`, '#38bdf8');
            } else {
              this.gainCoins(12 + this.stats.crateBonus, b.x + 22, b.y - 10);
            }
          } else {
            sfx.stomp();
          }
        }
      }
    }

    // 5. Przeszkody z Utrudnienia "Głazy na Trasie"
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const ob = this.obstacles[i];
      if (ob.hitCd > 0) ob.hitCd--;
      const d = Math.hypot(this.player.x - ob.x, this.player.y - ob.y);
      if (ob.type === 'boulder' && d < 24 + wheelRadius) {
        if (veh.crushesBoulders) {
          sfx.boom();
          this.state.shake = Math.max(this.state.shake, 7);
          this.spawnParticles(ob.x, ob.y, 18, '#94a3b8', 5);
          this.gainCoins(15, ob.x, ob.y - 20);
          this.addFloatText(ob.x, ob.y - 42, '💥 Zmiażdżono głaz!', '#f97316');
          this.obstacles.splice(i, 1);
          continue;
        }
        if (this.player.vy > 0 && this.player.y < ob.y - 10) {
          this.player.vy = -8;
          this.player.grounded = true;
        } else if (ob.hitCd <= 0) {
          ob.hitCd = 45;
          this.player.vx *= -0.45;
          this.player.vy = -5.5;
          this.state.shake = 7;
          sfx.stomp();
          if (this.player.invuln <= 0 && Math.abs(this.player.vx) > 2) {
            this.damagePlayer(false, '🪨 Uderzenie w głaz!');
          }
        }
      }
    }

    // 6. Deszcz Meteorów (Utrudnienie)
    if (hasMeteors) {
      this.state.meteorTimer--;
      if (this.state.meteorTimer <= 0) {
        this.state.meteorTimer = 140 + Math.floor(Math.random() * 110);
        const targetX = this.player.x + 160 + Math.random() * 340;
        this.meteors.push({
          x: targetX + 190,
          y: this.state.cameraY - 90,
          vx: -3.2,
          vy: 8.5,
          r: 18,
          targetX,
          warnTimer: 35,
          active: true,
        });
      }
    }

    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const mt = this.meteors[i];
      if (mt.warnTimer > 0) {
        mt.warnTimer--;
        continue;
      }
      mt.x += mt.vx;
      mt.y += mt.vy;
      if (Math.random() < 0.7) {
        this.particles.push({
          x: mt.x,
          y: mt.y,
          vx: 1,
          vy: -2,
          r: 6,
          alpha: 0.9,
          color: Math.random() > 0.4 ? '#f97316' : '#facc15',
        });
      }
      if (Math.hypot(mt.x - this.player.x, mt.y - this.player.y) < mt.r + 28) {
        this.explodeMeteor(mt.x, mt.y);
        if (this.player.invuln <= 0) this.damagePlayer(false, '☄️ Trafienie meteorytem!');
        this.meteors.splice(i, 1);
        continue;
      }
      const mg = this.sampleTerrain(mt.x);
      if ((!mg.isGap && mt.y >= mg.y) || mt.y > 760) {
        this.explodeMeteor(mt.x, mt.y);
        this.meteors.splice(i, 1);
      }
    }

    // 7. Monety, kanistry, drony
    const magnetRange =
      this.stats.magnet +
      (this.stats.collectDrone > 0 ? 110 : 0) +
      (this.state.magnetBuffFrames > 0 ? 220 : 0);

    for (const c of this.coins) {
      if (c.collected) continue;
      c.bob += 0.08;
      const dx = this.player.x - c.x;
      const dy = this.player.y - c.y;
      const dist = Math.hypot(dx, dy);
      if (dist < magnetRange && dist > 1) {
        const pull = dist < 60 ? 11.5 : 8.0;
        c.x += (dx / dist) * pull;
        c.y += (dy / dist) * pull;
      }
      if (dist < 42) {
        c.collected = true;
        sfx.coin();
        const baseCoin = 1 + Math.floor((this.state.level - 1) * 0.5);
        this.gainCoins(baseCoin, c.x, c.y);
        this.spawnParticles(c.x, c.y, 6, '#facc15', 3);
      }
    }

    for (const fc of this.fuelCans) {
      if (fc.collected) continue;
      fc.bob += 0.07;
      const dx = this.player.x - fc.x;
      const dy = this.player.y - fc.y;
      const dist = Math.hypot(dx, dy);
      if (dist < Math.min(200, magnetRange * 0.7) && dist > 1) {
        fc.x += (dx / dist) * 5;
        fc.y += (dy / dist) * 5;
      }
      if (dist < 44) {
        fc.collected = true;
        const refuel = this.stats.maxFuel * (0.42 + this.stats.canBonus * 0.25);
        this.player.fuel = Math.min(this.stats.maxFuel, this.player.fuel + refuel);
        sfx.fuel();
        this.addFloatText(fc.x, fc.y - 20, `⛽ +${Math.round(refuel)} L`, '#4ade80');
        this.spawnParticles(fc.x, fc.y, 10, '#ef4444', 4);
      }
    }

    if (this.stats.combatDrone > 0) {
      if (this.player.droneCooldown > 0) this.player.droneCooldown--;
      else {
        const target = this.enemies.find(
          (en) => en.alive && Math.hypot(en.x - this.player.x, en.y - this.player.y) < 380
        );
        if (target) {
          this.player.droneCooldown = 48;
          const ang = Math.atan2(target.y - (this.player.y - 55), target.x - (this.player.x - 30));
          sfx.laser();
          this.projectiles.push({
            x: this.player.x - 30,
            y: this.player.y - 55,
            vx: Math.cos(ang) * 12,
            vy: Math.sin(ang) * 12,
            gravity: 0,
            damage: 16 + this.state.level * 3,
            radius: 5,
            color: '#38bdf8',
            life: 50,
          });
        }
      }
    }

    // 8. Timery i pociski
    if (this.player.swordTimer > 0) this.player.swordTimer--;
    if (this.player.swordCooldown > 0) this.player.swordCooldown--;
    if (this.player.bombCooldown > 0) this.player.bombCooldown--;
    if (this.player.invuln > 0) this.player.invuln--;

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.x += pr.vx;
      pr.y += pr.vy;
      pr.vy += pr.gravity || 0;
      pr.life--;

      let hitSomething = false;
      for (const en of this.enemies) {
        if (!en.alive) continue;
        if (Math.hypot(pr.x - en.x, pr.y - en.y) < pr.radius + en.w * 0.55) {
          hitSomething = true;
          if (pr.explosive) {
            this.explodeAt(pr.x, pr.y, pr.blastRadius || 95, pr.damage);
          } else {
            this.damageEnemy(en, pr.damage);
          }
          break;
        }
      }
      const tg = this.sampleTerrain(pr.x);
      if (!hitSomething && !tg.isGap && pr.y >= tg.y) {
        hitSomething = true;
        if (pr.explosive) this.explodeAt(pr.x, pr.y, pr.blastRadius || 95, pr.damage);
      }
      if (hitSomething || pr.life <= 0) this.projectiles.splice(i, 1);
    }

    // 9. Wrogowie
    for (const en of this.enemies) {
      if (!en.alive) continue;
      en.anim += 0.12;

      if (en.isCustom) {
        const dx = this.player.x - en.x;
        const dir = dx >= 0 ? 1 : -1;
        const desiredVx = dir * (en.baseSpeed || 2.5);
        en.vx += (desiredVx - en.vx) * 0.08;
        en.x += en.vx;

        const eg = this.sampleTerrain(en.x);
        if (en.move === 'jetpack') {
          const targetY = Math.min(this.player.y - 35, eg.isGap ? 360 : eg.y - 80);
          en.y += (targetY - en.y) * 0.05 + Math.sin(en.anim) * 1.2;
        } else {
          en.vy += 0.5;
          en.y += en.vy;
          if (!eg.isGap && en.y + en.h * 0.5 >= eg.y) {
            en.y = eg.y - en.h * 0.5;
            en.vy = 0;
            const ahead = this.sampleTerrain(en.x + dir * 45);
            if (ahead.isGap || (en.move === 'springs' && (en.jumpCd ?? 0) <= 0)) {
              en.vy = en.move === 'springs' ? -12.5 : -11;
              en.jumpCd = 55;
            }
          }
          if ((en.jumpCd ?? 0) > 0) en.jumpCd = (en.jumpCd ?? 0) - 1;
          if (en.y > 760) {
            en.y = 320;
            en.vy = 0;
          }
        }

        if (en.weapon !== 'none' && Math.abs(dx) < 520) {
          en.attackCd = (en.attackCd ?? 0) - 1;
          if ((en.attackCd ?? 0) <= 0) {
            en.attackCd = en.weapon === 'laser' ? 70 : en.weapon === 'fire' ? 85 : 100;
            if (en.weapon === 'fire' || en.weapon === 'laser' || en.weapon === 'bombs') {
              const ang = Math.atan2(this.player.y - 10 - en.y, this.player.x - en.x);
              this.enemyProjectiles.push({
                x: en.x + dir * 24,
                y: en.y - 6,
                vx: Math.cos(ang) * (en.weapon === 'laser' ? 8.5 : 6.2),
                vy: en.weapon === 'bombs' ? -6.5 : Math.sin(ang) * 6.2,
                gravity: en.weapon === 'bombs' ? 0.25 : 0,
                r: en.weapon === 'bombs' ? 10 : 7,
                color: en.weapon === 'laser' ? '#38bdf8' : en.weapon === 'fire' ? '#f97316' : '#1e293b',
                life: 110,
              });
            }
          }
        }
      } else {
        en.x += en.vx;
        const eg = this.sampleTerrain(en.x);
        if (eg.isGap || Math.abs(en.x - (en.patrolOrigin ?? en.x)) > (en.patrolRange ?? 160)) {
          en.vx *= -1;
          en.x += en.vx * 2;
        } else {
          en.y = eg.y - en.h * 0.5;
        }

        // Jeśli włączono Utrudnienie "Agresywna Horda", zwykli wrogowie również strzelają!
        if (hasHorde && Math.abs(this.player.x - en.x) < 360) {
          en.attackCd = (en.attackCd ?? 90) - 1;
          if ((en.attackCd ?? 0) <= 0) {
            en.attackCd = 135;
            const ang = Math.atan2(this.player.y - en.y, this.player.x - en.x);
            this.enemyProjectiles.push({
              x: en.x,
              y: en.y - 8,
              vx: Math.cos(ang) * 5.2,
              vy: Math.sin(ang) * 5.2,
              gravity: 0,
              r: 6,
              color: '#ef4444',
              life: 90,
            });
          }
        }
      }

      if (this.player.swordTimer > 0 && this.stats.meleeDmg > 0) {
        const sx = this.player.x + this.player.facing * (this.stats.swordReach * 0.72);
        const sy = this.player.y - 6;
        if (Math.hypot(sx - en.x, sy - en.y) < this.stats.swordReach * 0.65 + en.w * 0.5) {
          if (!en.hitThisSwing) {
            en.hitThisSwing = true;
            this.damageEnemy(en, this.stats.meleeDmg);
            en.vx += this.player.facing * 5;
          }
        }
      } else {
        en.hitThisSwing = false;
      }

      const hitDist = Math.hypot(this.player.x - en.x, this.player.y - en.y);
      if (hitDist < 34 + en.w * 0.42) {
        if (this.player.vy > 0.5 && this.player.y < en.y - en.h * 0.14) {
          this.player.vy = -11;
          this.damageEnemy(en, 24 + this.stats.meleeDmg * 0.5);
          sfx.stomp();
        } else if (this.stats.ramDamage > 0 && Math.abs(this.player.vx) > 6.2) {
          this.damageEnemy(en, this.stats.ramDamage);
          this.player.vx *= 0.65;
          en.vx += this.player.facing * 8;
          sfx.stomp();
        } else if (this.player.invuln <= 0) {
          this.damagePlayer(false);
        }
      }
    }

    // Pociski wrogów
    for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
      const ep = this.enemyProjectiles[i];
      ep.x += ep.vx;
      ep.y += ep.vy;
      ep.vy += ep.gravity || 0;
      ep.life--;

      if (
        this.stats.deflect > 0 &&
        this.player.swordTimer > 0 &&
        Math.hypot(ep.x - (this.player.x + this.player.facing * 35), ep.y - this.player.y) < 48
      ) {
        this.addFloatText(ep.x, ep.y, '🛡️ Odbito!', '#38bdf8');
        this.enemyProjectiles.splice(i, 1);
        continue;
      }
      if (Math.hypot(ep.x - this.player.x, ep.y - this.player.y) < 32 + ep.r) {
        if (this.player.invuln <= 0) this.damagePlayer(false);
        this.enemyProjectiles.splice(i, 1);
        continue;
      }
      if (ep.life <= 0) this.enemyProjectiles.splice(i, 1);
    }

    // 10. Przepaść i Meta
    if (this.player.y > 780) {
      this.damagePlayer(true);
    }

    if (this.player.x >= this.flagPole.x - 24) {
      sfx.win();
      const winBonus = 30 + this.state.level * 10 + this.stats.levelBonus;
      const totalGain = this.gainCoins(winBonus, this.flagPole.x, this.flagPole.y + 40);
      this.state.level++;
      this.state.freeSpins++;
      this.saveGame();
      this.onToast(
        `🏆 Poziom ukończony! +${totalGain} 🪙 i +1 darmowy obrót Koła Fortuny 🎡! Biom: ${this.getBiome().name}`
      );
      this.buildLevel(this.state.level);
    }

    // 11. Cząsteczki i teksty
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.alpha -= 0.028;
      if (pt.alpha <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y += ft.vy;
      ft.alpha -= 0.02;
      if (ft.alpha <= 0) this.floatingTexts.splice(i, 1);
    }

    // 12. Kamera i dźwięk silnika
    const targetCamX = this.player.x - this.canvas.width * 0.34 + this.player.vx * 12;
    const targetCamY = Math.min(60, Math.max(-180, this.player.y - this.canvas.height * 0.58));
    this.state.cameraX += (Math.max(0, targetCamX) - this.state.cameraX) * 0.12;
    this.state.cameraY += (targetCamY - this.state.cameraY) * 0.09;
    if (this.state.shake > 0) this.state.shake = Math.max(0, this.state.shake * 0.86 - 0.1);

    sfx.updateEngine(
      Math.min(1, Math.abs(this.player.vx) / this.stats.maxSpeed),
      engineWorking || Math.abs(this.player.vx) > 0.5,
      hasFuel,
      this.state.time
    );

    this.hudEmitTick++;
    if (this.hudEmitTick % 4 === 0) {
      this.emitHud();
    }
  }

  private explodeMeteor(x: number, y: number) {
    sfx.boom();
    this.state.shake = Math.max(this.state.shake, 9);
    this.spawnParticles(x, y, 22, '#f97316', 6);
    this.spawnParticles(x, y, 12, '#facc15', 4);
  }

  private explodeAt(x: number, y: number, radius: number, dmg: number) {
    sfx.boom();
    this.state.shake = 12;
    this.spawnParticles(x, y, 26, '#f97316', 7);
    this.spawnParticles(x, y, 14, '#facc15', 5);
    this.enemies.forEach((en) => {
      if (en.alive && Math.hypot(en.x - x, en.y - y) < radius + en.w * 0.4) {
        this.damageEnemy(en, dmg);
      }
    });
  }

  private damageEnemy(en: Enemy, rawDmg: number) {
    const isCrit = Math.random() < this.stats.critChance;
    const dmg = Math.round(rawDmg * (isCrit ? 2 : 1));
    en.hp -= dmg;
    this.state.shake = Math.max(this.state.shake, 5);
    this.spawnParticles(en.x, en.y, 10, isCrit ? '#facc15' : '#38bdf8', 4.5);
    this.addFloatText(
      en.x,
      en.y - en.h * 0.6,
      isCrit ? `💥 CRIT -${dmg}!` : `-${dmg}`,
      isCrit ? '#facc15' : '#f87171'
    );

    if (en.hp <= 0) {
      en.alive = false;
      sfx.boom();
      this.spawnParticles(en.x, en.y, en.isCustom ? 38 : 16, en.isCustom ? '#facc15' : '#ff6b2b', 6.5);
      const reward = this.gainCoins(en.bounty, en.x, en.y - 20, 'bounty');
      this.player.fuel = Math.min(this.stats.maxFuel, this.player.fuel + (en.isCustom ? this.stats.maxFuel * 0.45 : 3));

      if (en.isCustom) {
        this.state.defeatedCustomBosses++;
        sfx.win();
        this.onToast(`🏆 WYGRAŁEŚ Z ${en.name.toUpperCase()}! Nagroda: +${reward} 🪙 i +⛽!`);
        this.saveGame();
      }

      if (this.stats.vampirism > 0) {
        this.state.vampKills++;
        if (this.state.vampKills >= 5 && this.player.hp < this.stats.maxHp) {
          this.state.vampKills = 0;
          this.player.hp++;
          this.addFloatText(this.player.x, this.player.y - 50, '🧛 +1 ❤️', '#4ade80');
        }
      }
      this.emitHud();
    }
  }

  private damagePlayer(fellInPit = false, customMsg: string | null = null) {
    if (fellInPit) {
      this.player.hp--;
      sfx.hit();
      this.state.shake = 14;
      if (this.player.hp <= 0) {
        this.tryReviveOrGameOver();
      } else {
        let safeX = Math.max(160, this.player.x - 160);
        while (this.sampleTerrain(safeX).isGap && safeX > 120) safeX -= 40;
        const sg = this.sampleTerrain(safeX);
        this.player.x = safeX;
        this.player.y = sg.isGap ? 360 : sg.y - 90;
        this.player.vx = 0;
        this.player.vy = 0;
        this.player.angle = 0;
        this.player.angVel = 0;
        this.player.invuln = 80;
        this.onToast('⚠️ Spadek w przepaść! -1 ❤️');
        this.emitHud();
      }
      return;
    }

    if (this.player.shield > 0) {
      this.player.shield--;
      this.player.invuln = 60 + this.stats.invulnBonus;
      this.player.vy = -7.5;
      this.state.shake = 8;
      sfx.stomp();
      this.spawnParticles(this.player.x, this.player.y, 18, '#38bdf8', 5);
      this.addFloatText(this.player.x, this.player.y - 45, '🛡️ Tarcza!', '#38bdf8');
      this.emitHud();
      return;
    }

    this.player.hp--;
    this.player.invuln = 75 + this.stats.invulnBonus;
    this.player.vy = -8.5;
    this.player.vx = -this.player.facing * 4.5;
    this.state.shake = 12;
    sfx.hit();
    if (customMsg) this.onToast(customMsg);
    this.emitHud();

    if (this.player.hp <= 0) {
      this.tryReviveOrGameOver();
    }
  }

  private tryReviveOrGameOver() {
    if (this.stats.revive > 0 && !this.state.reviveUsed) {
      this.state.reviveUsed = true;
      this.player.hp = Math.max(1, Math.ceil(this.stats.maxHp / 2));
      this.player.fuel = this.stats.maxFuel;
      this.player.y = 320;
      this.player.vy = -6;
      this.player.angle = 0;
      this.player.invuln = 120;
      sfx.win();
      this.onToast('👼 Anioł Stróż przywrócił Cię do życia!');
      this.emitHud();
      return;
    }

    this.state.running = false;
    this.state.gameOver = true;
    this.saveGame();
    this.emitHud();
  }

  public emitHud() {
    const activeBoss = this.enemies.find((e) => e.alive && e.isCustom) || null;
    this.onHudChange({
      running: this.state.running,
      paused: this.state.paused,
      gameOver: this.state.gameOver,
      level: this.state.level,
      biomeName: this.getBiome().name,
      coins: Math.floor(this.state.coins),
      hp: Math.max(0, this.player.hp),
      maxHp: this.stats.maxHp,
      shield: this.player.shield,
      maxShield: this.stats.maxShield,
      fuel: this.player.fuel,
      maxFuel: this.stats.maxFuel,
      jetFuel: this.player.jetFuel,
      maxJetFuel: this.stats.maxJetFuel,
      hasJetpack: this.stats.jetpack > 0,
      speedKmh: Math.round(Math.abs(this.player.vx) * 11.5),
      progressPct: Math.max(0, Math.min(100, (this.player.x / this.flagPole.x) * 100)),
      ownedCount: this.state.owned.size,
      shopTotalCount: SHOP_ITEMS.length,
      vehicleId: this.state.vehicleId,
      ownedVehicles: Array.from(this.state.ownedVehicles),
      passiveIncome: this.stats.passive,
      totalCoinMult: this.getTotalCoinMultiplier(),
      freeSpins: this.state.freeSpins,
      difficulty: this.state.difficulty,
      activeHazards: Array.from(this.state.activeHazards),
      activeBoss: activeBoss
        ? { name: activeBoss.name, hp: Math.max(0, Math.ceil(activeBoss.hp)), maxHp: activeBoss.maxHp }
        : null,
      buffs: {
        turboSec: Math.ceil(this.state.turboBuffFrames / 60),
        magnetSec: Math.ceil(this.state.magnetBuffFrames / 60),
        doubleCoinsSec: Math.ceil(this.state.doubleCoinsFrames / 60),
      },
      hasSave: this.state.hasSave,
      crashesAvoided: this.state.crashesAvoided,
    });
  }

  // ============================================================================
  // RENDEROWANIE ŚWIATA I POJAZDÓW
  // ============================================================================
  private getBikePaintColor() {
    if (this.state.equipped.bikeColor === 'rainbow') {
      return `hsl(${(this.state.time * 28) % 360}, 92%, 55%)`;
    }
    const veh = this.getVehicleConfig();
    if (veh.id !== 'moto' && this.state.equipped.bikeColor === '#ff5500') {
      return veh.color;
    }
    return this.state.equipped.bikeColor || veh.color;
  }

  private drawWheel(x: number, y: number, radius: number, angle: number) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fillStyle = '#181b20';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#090b0e';
    ctx.stroke();

    ctx.fillStyle = '#111418';
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.roundRect(-2.4, -radius - 2.6, 4.8, 4.2, 1.5);
      ctx.fill();
      ctx.restore();
    }

    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.65, 0, Math.PI * 2);
    ctx.fillStyle = this.state.equipped.neonWheels ? '#38bdf8' : '#cbd5e1';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = this.state.equipped.neonWheels ? '#0284c7' : '#64748b';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.54, 0, Math.PI * 2);
    ctx.fillStyle = '#1e293b';
    ctx.fill();

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.3;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * radius * 0.54, Math.sin(a) * radius * 0.54);
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.34, 0, Math.PI * 2);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.19, 0, Math.PI * 2);
    ctx.fillStyle = this.getBikePaintColor();
    ctx.fill();

    ctx.restore();
  }

  private drawMotoPotato() {
    const ctx = this.ctx;
    const p = this.player;
    ctx.save();
    ctx.translate(p.x, p.y);

    if (p.invuln > 0 && Math.floor(p.invuln / 4) % 2 === 0) {
      ctx.globalAlpha = 0.48;
    }

    ctx.rotate(p.angle);
    ctx.scale(p.facing, 1);

    const veh = this.getVehicleConfig();
    const paint = this.getBikePaintColor();
    const rComp = p.rearComp;
    const fComp = p.frontComp;
    const bodyDrop = (rComp + fComp) * 0.24;
    const wb = veh.wheelbaseHalf;
    const wr = veh.wheelRadius;

    if (this.stats.headlight > 0 || this.state.activeHazards.has('night')) {
      const grad = ctx.createLinearGradient(wb - 3, -12, 260, 10);
      grad.addColorStop(0, 'rgba(254, 240, 138, 0.48)');
      grad.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(wb - 3, -14 + bodyDrop);
      ctx.lineTo(260, -60);
      ctx.lineTo(260, 40);
      ctx.closePath();
      ctx.fill();
    }

    const rearAxleY = 16 - rComp * 0.65;
    const frontAxleY = 16 - fComp * 0.65;

    // Zawieszenie / amortyzatory podwozia
    if (veh.id === 'moto') {
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 5.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-6, 7 + bodyDrop);
      ctx.lineTo(-wb, rearAxleY);
      ctx.stroke();

      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(-9, -4 + bodyDrop);
      ctx.lineTo(-17, (7 + rearAxleY) * 0.5);
      ctx.stroke();

      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(15, -16 + bodyDrop);
      ctx.lineTo(22, 1 + bodyDrop * 0.6);
      ctx.stroke();

      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(22, 1 + bodyDrop * 0.6);
      ctx.lineTo(wb + 1, frontAxleY);
      ctx.stroke();
    } else {
      const strutColor = veh.id === 'monster_truck' ? '#facc15' : veh.id === 'cyber_hyper' ? '#22d3ee' : '#94a3b8';
      ctx.strokeStyle = strutColor;
      ctx.lineWidth = veh.id === 'monster_truck' ? 5.5 : 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-wb + 4, 2 + bodyDrop);
      ctx.lineTo(-wb, rearAxleY);
      ctx.moveTo(wb - 4, 2 + bodyDrop);
      ctx.lineTo(wb, frontAxleY);
      ctx.stroke();
    }

    if (this.stats.ramDamage > 0) {
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(wb + 4, -3 + bodyDrop);
      ctx.lineTo(wb + 18, 1 + bodyDrop);
      ctx.lineTo(wb + 4, 7 + bodyDrop);
      ctx.closePath();
      ctx.fill();
    }

    if (this.state.equipped.cape) {
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.moveTo(-12, -24 + bodyDrop);
      ctx.quadraticCurveTo(
        -30,
        -22 + Math.sin(this.state.time * 4) * 5,
        -46,
        -12 + Math.cos(this.state.time * 4) * 4
      );
      ctx.lineTo(-30, -6 + bodyDrop);
      ctx.closePath();
      ctx.fill();
    }

    if (this.stats.jetpack > 0) {
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.roundRect(-wb - 6, -24 + bodyDrop, 12, 21, 5);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.roundRect(-wb - 3, -20 + bodyDrop, 6, 10, 2);
      ctx.fill();
    }

    // Nadwozie samochodu (za kierowcą jeśli auto, albo rama crossa)
    if (veh.id === 'moto') {
      this.drawWheel(-wb, rearAxleY, wr, p.wheelAngle * p.facing);
      this.drawWheel(wb + 1, frontAxleY, wr, p.wheelAngle * p.facing);

      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(9, 6 + bodyDrop);
      ctx.quadraticCurveTo(17, 13 + bodyDrop, -1, 7 + bodyDrop);
      ctx.lineTo(-27, -4 + bodyDrop);
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(-34, -8 + bodyDrop, 13, 6.5, 3);
      ctx.fill();

      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.roundRect(-9, -2 + bodyDrop, 21, 14, 5);
      ctx.fill();
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    } else if (veh.id === 'cheap_car') {
      // Tani Maluch Turbo
      ctx.fillStyle = paint;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-wb - 10, -14 + bodyDrop, wb * 2 + 20, 24, 7);
      ctx.fill();
      ctx.stroke();
      // Kabina + okno
      ctx.beginPath();
      ctx.moveTo(-24, -14 + bodyDrop);
      ctx.lineTo(-17, -36 + bodyDrop);
      ctx.lineTo(14, -36 + bodyDrop);
      ctx.lineTo(24, -14 + bodyDrop);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(186, 230, 253, 0.72)';
      ctx.beginPath();
      ctx.roundRect(-14, -32 + bodyDrop, 26, 16, 4);
      ctx.fill();
      // Zderzaki i rura wydechowa
      ctx.fillStyle = '#334155';
      ctx.fillRect(-wb - 12, 2 + bodyDrop, 8, 6);
      ctx.fillRect(wb + 4, 2 + bodyDrop, 8, 6);
    } else if (veh.id === 'pickup_4x4') {
      // Pickup Farmera 4x4
      ctx.fillStyle = paint;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      // Paka + maska
      ctx.beginPath();
      ctx.moveTo(-wb - 12, 8 + bodyDrop);
      ctx.lineTo(-wb - 12, -13 + bodyDrop);
      ctx.lineTo(-10, -13 + bodyDrop);
      ctx.lineTo(-6, -37 + bodyDrop);
      ctx.lineTo(14, -37 + bodyDrop);
      ctx.lineTo(22, -15 + bodyDrop);
      ctx.lineTo(wb + 11, -13 + bodyDrop);
      ctx.lineTo(wb + 11, 8 + bodyDrop);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Okno kabiny + orurowanie na pace
      ctx.fillStyle = 'rgba(186, 230, 253, 0.7)';
      ctx.beginPath();
      ctx.roundRect(-4, -33 + bodyDrop, 18, 16, 3);
      ctx.fill();
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-10, -13 + bodyDrop);
      ctx.lineTo(-16, -29 + bodyDrop);
      ctx.lineTo(-26, -13 + bodyDrop);
      ctx.stroke();
    } else if (veh.id === 'rally_car') {
      // Rajdówka 4x4 Pro
      ctx.fillStyle = paint;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-wb - 11, 8 + bodyDrop);
      ctx.lineTo(-wb - 11, -13 + bodyDrop);
      ctx.lineTo(-22, -16 + bodyDrop);
      ctx.lineTo(-14, -36 + bodyDrop);
      ctx.lineTo(14, -36 + bodyDrop);
      ctx.lineTo(25, -15 + bodyDrop);
      ctx.lineTo(wb + 11, -9 + bodyDrop);
      ctx.lineTo(wb + 11, 8 + bodyDrop);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Szyba rajdowa
      ctx.fillStyle = 'rgba(56, 189, 248, 0.65)';
      ctx.beginPath();
      ctx.roundRect(-12, -32 + bodyDrop, 24, 15, 3);
      ctx.fill();
      // Spojler rajdowy
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-wb - 10, -24 + bodyDrop, 14, 5);
      ctx.fillRect(-wb - 5, -20 + bodyDrop, 4, 8);
      // Światła rajdowe
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(wb + 9, -4 + bodyDrop, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (veh.id === 'muscle_v8') {
      // Muscle Car V8 Drift
      ctx.fillStyle = paint;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-wb - 13, 8 + bodyDrop);
      ctx.lineTo(-wb - 11, -12 + bodyDrop);
      ctx.lineTo(-22, -14 + bodyDrop);
      ctx.lineTo(-14, -34 + bodyDrop);
      ctx.lineTo(10, -34 + bodyDrop);
      ctx.lineTo(22, -14 + bodyDrop);
      ctx.lineTo(wb + 14, -10 + bodyDrop);
      ctx.lineTo(wb + 12, 8 + bodyDrop);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Wyścigowe pasy
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-wb - 10, -5 + bodyDrop, wb * 2 + 22, 4);
      // Szyba
      ctx.fillStyle = 'rgba(186, 230, 253, 0.68)';
      ctx.beginPath();
      ctx.roundRect(-12, -30 + bodyDrop, 22, 14, 3);
      ctx.fill();
      // Chromowana sprężarka V8 na masce
      ctx.fillStyle = '#cbd5e1';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(24, -22 + bodyDrop, 14, 9, 2);
      ctx.fill();
      ctx.stroke();
    } else if (veh.id === 'monster_truck') {
      // Monster Truck Kruszyciel
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-wb + 4, -2 + bodyDrop, wb * 2 - 8, 9);
      ctx.fillStyle = paint;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-wb - 10, -4 + bodyDrop);
      ctx.lineTo(-wb - 10, -20 + bodyDrop);
      ctx.lineTo(-15, -20 + bodyDrop);
      ctx.lineTo(-10, -42 + bodyDrop);
      ctx.lineTo(16, -42 + bodyDrop);
      ctx.lineTo(25, -20 + bodyDrop);
      ctx.lineTo(wb + 12, -18 + bodyDrop);
      ctx.lineTo(wb + 12, -4 + bodyDrop);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Kabina
      ctx.fillStyle = 'rgba(186, 230, 253, 0.68)';
      ctx.beginPath();
      ctx.roundRect(-8, -38 + bodyDrop, 22, 16, 4);
      ctx.fill();
      // Pancerny taran z przodu
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.roundRect(wb + 8, -16 + bodyDrop, 9, 14, 3);
      ctx.fill();
    } else if (veh.id === 'armored_tank') {
      // Pancerny Wóz Bojowy
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-wb - 12, -14 + bodyDrop, wb * 2 + 24, 22, 6);
      ctx.fill();
      ctx.stroke();
      // Pancerz + wieżyczka
      ctx.fillStyle = paint;
      ctx.beginPath();
      ctx.moveTo(-24, -14 + bodyDrop);
      ctx.lineTo(-16, -38 + bodyDrop);
      ctx.lineTo(18, -38 + bodyDrop);
      ctx.lineTo(26, -14 + bodyDrop);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Lufa działa
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(18, -32 + bodyDrop, 32, 7);
      ctx.strokeRect(18, -32 + bodyDrop, 32, 7);
      // Wizjer
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-4, -30 + bodyDrop, 18, 6);
    } else if (veh.id === 'supercar') {
      // Bolid Wyścigowy GT
      ctx.fillStyle = paint;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-wb - 12, 8 + bodyDrop);
      ctx.lineTo(-wb - 10, -10 + bodyDrop);
      ctx.lineTo(-16, -30 + bodyDrop);
      ctx.lineTo(12, -30 + bodyDrop);
      ctx.lineTo(wb + 14, -4 + bodyDrop);
      ctx.lineTo(wb + 14, 8 + bodyDrop);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Opływowa szyba
      ctx.fillStyle = 'rgba(14, 165, 233, 0.72)';
      ctx.beginPath();
      ctx.moveTo(-12, -26 + bodyDrop);
      ctx.lineTo(10, -26 + bodyDrop);
      ctx.lineTo(22, -12 + bodyDrop);
      ctx.lineTo(-14, -12 + bodyDrop);
      ctx.closePath();
      ctx.fill();
      // Karbonowy spojler GT
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-wb - 14, -22 + bodyDrop, 18, 4.5);
      ctx.fillRect(-wb - 7, -18 + bodyDrop, 4, 10);
    } else if (veh.id === 'f1_rocket') {
      // Formuła F1 Rakieta
      ctx.fillStyle = paint;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-wb - 12, 7 + bodyDrop);
      ctx.lineTo(-wb - 8, -14 + bodyDrop);
      ctx.lineTo(-10, -24 + bodyDrop);
      ctx.lineTo(14, -24 + bodyDrop);
      ctx.lineTo(wb + 18, 0 + bodyDrop);
      ctx.lineTo(wb + 16, 7 + bodyDrop);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Kokpit + halo ochronne
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -19 + bodyDrop, 15, Math.PI, 0);
      ctx.stroke();
      // Przednie i tylne skrzydło dociskowe
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-wb - 15, -26 + bodyDrop, 16, 5);
      ctx.fillRect(-wb - 8, -22 + bodyDrop, 4, 10);
      ctx.fillRect(wb + 10, 2 + bodyDrop, 14, 5);
    } else if (veh.id === 'cyber_hyper') {
      // Cyber-HyperCar Alfa
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = paint;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-wb - 14, 8 + bodyDrop);
      ctx.lineTo(-wb - 8, -14 + bodyDrop);
      ctx.lineTo(-14, -33 + bodyDrop);
      ctx.lineTo(16, -33 + bodyDrop);
      ctx.lineTo(wb + 16, -5 + bodyDrop);
      ctx.lineTo(wb + 12, 8 + bodyDrop);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Neonowy pasek i kabina energetyczna
      ctx.fillStyle = 'rgba(34, 211, 238, 0.78)';
      ctx.beginPath();
      ctx.moveTo(-10, -29 + bodyDrop);
      ctx.lineTo(14, -29 + bodyDrop);
      ctx.lineTo(25, -13 + bodyDrop);
      ctx.lineTo(-12, -13 + bodyDrop);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = paint;
      ctx.fillRect(-wb, -2 + bodyDrop, wb * 2, 4);
    }

    // Kierowca Ziemniak (w środku kabiny auta lub na siodle crossa)
    ctx.save();
    const driverYOffset =
      veh.id === 'monster_truck' || veh.id === 'armored_tank' ? -28 : veh.id === 'moto' ? -21 : -22;
    ctx.translate(-2, driverYOffset + bodyDrop);

    const potGrad = ctx.createRadialGradient(-3, -5, 3, 0, 0, 18);
    potGrad.addColorStop(0, '#eac086');
    potGrad.addColorStop(1, '#b57733');
    ctx.fillStyle = potGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 11.5, 15, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#784617';
    ctx.stroke();

    ctx.fillStyle = paint;
    ctx.beginPath();
    ctx.arc(1, -9, 12, Math.PI * 0.9, Math.PI * 2.15);
    ctx.lineTo(12, -3);
    ctx.lineTo(-9, -3);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(6, -18);
    ctx.lineTo(20, -16);
    ctx.lineTo(9, -12);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.roundRect(3, -12, 10, 6.4, 3);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    if (this.state.equipped.hat === 'crown') {
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(-7, -20);
      ctx.lineTo(-9, -31);
      ctx.lineTo(-2, -25);
      ctx.lineTo(2, -33);
      ctx.lineTo(6, -25);
      ctx.lineTo(11, -31);
      ctx.lineTo(9, -20);
      ctx.closePath();
      ctx.fill();
    } else if (this.state.equipped.hat === 'mario') {
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(1, -17, 10.5, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(4, -21, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#dc2626';
      ctx.font = 'bold 7px Fredoka';
      ctx.fillText('Z', 2, -18.5);
    } else if (this.state.equipped.hat === 'viking') {
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(-6, -18);
      ctx.quadraticCurveTo(-16, -23, -13, -33);
      ctx.quadraticCurveTo(-9, -24, -2, -20);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(6, -18);
      ctx.quadraticCurveTo(16, -23, 13, -33);
      ctx.quadraticCurveTo(9, -24, 2, -20);
      ctx.fill();
    }

    if (veh.id === 'moto') {
      ctx.strokeStyle = '#c98e49';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(4, 2);
      ctx.lineTo(18, 3);
      ctx.stroke();
    }
    ctx.restore();

    if (veh.id === 'moto') {
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(-23, -8 + bodyDrop);
      ctx.quadraticCurveTo(-6, -7 + bodyDrop, 5, -11 + bodyDrop);
      ctx.lineTo(-14, -2 + bodyDrop);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = paint;
      ctx.beginPath();
      ctx.moveTo(-28, -9 + bodyDrop);
      ctx.lineTo(-10, -6 + bodyDrop);
      ctx.lineTo(7, -15 + bodyDrop);
      ctx.lineTo(19, -13 + bodyDrop);
      ctx.lineTo(12, 0 + bodyDrop);
      ctx.lineTo(-16, 0 + bodyDrop);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(16, -11 + bodyDrop);
      ctx.quadraticCurveTo(28, -12 + bodyDrop, 36, -6 + bodyDrop);
      ctx.lineTo(23, -7 + bodyDrop);
      ctx.closePath();
      ctx.fill();
    } else {
      // Koła aut rysujemy na wierzchu nadkoli
      this.drawWheel(-wb, rearAxleY, wr, p.wheelAngle * p.facing);
      this.drawWheel(wb, frontAxleY, wr, p.wheelAngle * p.facing);
    }

    if (this.stats.rollCage > 0) {
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.75)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(-2, -16 + bodyDrop, 26, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
    }

    if (p.shield > 0) {
      ctx.beginPath();
      ctx.arc(0, -5, 48, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.13)';
      ctx.fill();
    }

    if (p.swordTimer > 0 && this.stats.meleeDmg > 0) {
      ctx.save();
      ctx.translate(22, -12 + bodyDrop);
      const swing = (14 - p.swordTimer) * 0.22 - 0.9;
      ctx.rotate(swing);
      ctx.fillStyle = this.stats.swordColor;
      ctx.shadowColor = this.stats.swordColor;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.roundRect(0, -4.5, this.stats.swordReach * 0.82, 9, 4);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-4, -9, 6, 18);
      ctx.restore();
    }

    ctx.restore();

    if (this.stats.collectDrone > 0) {
      const dx = p.x + Math.cos(this.state.time * 2.2) * 52;
      const dy = p.y - 54 + Math.sin(this.state.time * 3) * 8;
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(dx, dy, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    if (this.stats.combatDrone > 0) {
      const dx = p.x - 32 + Math.sin(this.state.time * 2) * 10;
      const dy = p.y - 58 + Math.cos(this.state.time * 3) * 7;
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.roundRect(dx - 9, dy - 6, 18, 12, 5);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(dx + 5, dy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private draw() {
    const ctx = this.ctx;
    const biome = this.getBiome();
    const isNight = this.state.activeHazards.has('night');
    const isIce = this.state.activeHazards.has('ice');

    const skyGrad = ctx.createLinearGradient(0, 0, 0, this.canvas.height);
    if (isNight) {
      skyGrad.addColorStop(0, '#020617');
      skyGrad.addColorStop(0.6, '#0f172a');
      skyGrad.addColorStop(1, '#1e1b4b');
    } else {
      skyGrad.addColorStop(0, biome.skyTop);
      skyGrad.addColorStop(0.6, biome.skyMid);
      skyGrad.addColorStop(1, biome.skyBot);
    }
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    ctx.fillStyle = isNight ? '#e2e8f0' : biome.sun;
    ctx.beginPath();
    ctx.arc(this.canvas.width - 140, 105, isNight ? 36 : 50, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    if (this.state.shake > 0) {
      ctx.translate(
        (Math.random() - 0.5) * this.state.shake,
        (Math.random() - 0.5) * this.state.shake
      );
    }

    ctx.fillStyle = isNight ? 'rgba(148, 163, 184, 0.25)' : 'rgba(255, 255, 255, 0.82)';
    for (const cl of this.clouds) {
      const rawX = (cl.x - this.state.cameraX * cl.speed) % (this.canvas.width + 420);
      const cx = rawX < -150 ? rawX + this.canvas.width + 420 : rawX;
      ctx.save();
      ctx.translate(cx, cl.y);
      ctx.scale(cl.scale, cl.scale);
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.arc(24, -6, 32, 0, Math.PI * 2);
      ctx.arc(52, 0, 25, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const h of this.hills) {
      const hx = h.x - this.state.cameraX * (h.layer === 0 ? 0.25 : 0.42);
      if (hx + h.w < -120 || hx > this.canvas.width + 120) continue;
      ctx.fillStyle = isNight ? '#0f172a' : h.layer === 0 ? biome.hill1 : biome.hill2;
      ctx.beginPath();
      ctx.moveTo(hx, this.canvas.height + 60);
      ctx.quadraticCurveTo(hx + h.w / 2, this.canvas.height - h.h * 1.45, hx + h.w, this.canvas.height + 60);
      ctx.fill();
    }

    ctx.translate(-this.state.cameraX, -this.state.cameraY);

    ctx.fillStyle = biome.pitColor;
    ctx.globalAlpha = 0.7;
    ctx.fillRect(this.state.cameraX - 50, 680, this.canvas.width + 100, 300);
    ctx.globalAlpha = 1;

    for (const tr of this.trees) {
      if (tr.x < this.state.cameraX - 80 || tr.x > this.state.cameraX + this.canvas.width + 80) continue;
      ctx.save();
      ctx.translate(tr.x, tr.y);
      ctx.scale(tr.scale, tr.scale);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-6, -42, 12, 44);
      ctx.fillStyle = isIce ? '#bae6fd' : biome.topBorder;
      ctx.beginPath();
      ctx.arc(0, -56, 26, 0, Math.PI * 2);
      ctx.arc(-16, -44, 18, 0, Math.PI * 2);
      ctx.arc(16, -44, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Falisty teren
    const startSample = Math.max(0, Math.floor((this.state.cameraX - 60) / TERRAIN_STEP));
    const endSample = Math.min(
      this.terrainSamples.length - 1,
      Math.ceil((this.state.cameraX + this.canvas.width + 80) / TERRAIN_STEP)
    );

    let segStart: number | null = null;
    for (let i = startSample; i <= endSample + 1; i++) {
      const val = i <= endSample ? this.terrainSamples[i] : null;
      if (val !== null && segStart === null) {
        segStart = i;
      } else if ((val === null || i > endSample) && segStart !== null) {
        const segEnd = i - 1;
        if (segEnd > segStart) {
          ctx.fillStyle = biome.dirt;
          ctx.beginPath();
          ctx.moveTo(segStart * TERRAIN_STEP, 950);
          for (let j = segStart; j <= segEnd; j++) {
            ctx.lineTo(j * TERRAIN_STEP, this.terrainSamples[j] as number);
          }
          ctx.lineTo(segEnd * TERRAIN_STEP, 950);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = isIce ? '#bae6fd' : biome.top;
          ctx.lineWidth = 18;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          for (let j = segStart; j <= segEnd; j++) {
            const tx = j * TERRAIN_STEP;
            const ty = (this.terrainSamples[j] as number) + 6;
            if (j === segStart) ctx.moveTo(tx, ty);
            else ctx.lineTo(tx, ty);
          }
          ctx.stroke();

          ctx.strokeStyle = isIce ? '#38bdf8' : biome.topBorder;
          ctx.lineWidth = 4;
          ctx.beginPath();
          for (let j = segStart; j <= segEnd; j++) {
            const tx = j * TERRAIN_STEP;
            const ty = this.terrainSamples[j] as number;
            if (j === segStart) ctx.moveTo(tx, ty);
            else ctx.lineTo(tx, ty);
          }
          ctx.stroke();
        }
        segStart = null;
      }
    }

    // Platformy
    for (const p of this.platforms) {
      if (p.x + p.w < this.state.cameraX - 60 || p.x > this.state.cameraX + this.canvas.width + 60) continue;
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.roundRect(p.x, p.y, p.w, p.h, 8);
      ctx.fill();
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // Bloki [?]
    for (const b of this.blocks) {
      if (b.x + b.w < this.state.cameraX - 60 || b.x > this.state.cameraX + this.canvas.width + 60) continue;
      ctx.fillStyle = b.hit ? '#475569' : '#f59e0b';
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, 10);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = b.hit ? '#1e293b' : '#fef08a';
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 24px Fredoka';
      ctx.textAlign = 'center';
      ctx.fillText(b.hit ? '•' : '?', b.x + b.w / 2, b.y + 30);
    }

    // Przeszkody (Głazy)
    for (const ob of this.obstacles) {
      if (ob.x < this.state.cameraX - 60 || ob.x > this.state.cameraX + this.canvas.width + 60) continue;
      if (ob.type === 'boulder') {
        ctx.fillStyle = '#64748b';
        ctx.beginPath();
        ctx.arc(ob.x, ob.y, ob.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    }

    // Monety
    for (const c of this.coins) {
      if (c.collected || c.x < this.state.cameraX - 40 || c.x > this.state.cameraX + this.canvas.width + 40) continue;
      const fy = c.y + Math.sin(c.bob) * 5;
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(c.x, fy, c.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#ca8a04';
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(c.x - 4, fy - 4, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Kanistry
    for (const fc of this.fuelCans) {
      if (fc.collected || fc.x < this.state.cameraX - 50 || fc.x > this.state.cameraX + this.canvas.width + 50) continue;
      const fy = fc.y + Math.sin(fc.bob) * 4;
      ctx.save();
      ctx.translate(fc.x, fy);
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.roundRect(-13, -15, 26, 28, 5);
      ctx.fill();
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(4, -20, 7, 5);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 12px Nunito';
      ctx.textAlign = 'center';
      ctx.fillText('⛽', 0, 5);
      ctx.restore();
    }

    // Wrogowie
    for (const en of this.enemies) {
      if (!en.alive || en.x < this.state.cameraX - 150 || en.x > this.state.cameraX + this.canvas.width + 150) continue;
      if (en.isCustom) {
        drawCustomEnemyGraphic(ctx, en, en.x, en.y, en.anim);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 13px Nunito';
        ctx.textAlign = 'center';
        ctx.fillText(en.name, en.x, en.y - en.h * 0.78);
        const bw = 64;
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillRect(en.x - bw / 2, en.y - en.h * 0.7, bw, 7);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(en.x - bw / 2, en.y - en.h * 0.7, bw * Math.max(0, en.hp / en.maxHp), 7);
      } else {
        const bob = Math.abs(Math.sin(en.anim)) * 4;
        ctx.save();
        ctx.translate(en.x, en.y - bob);
        if (en.type === 'mushroom') {
          ctx.fillStyle = '#fde68a';
          ctx.beginPath();
          ctx.roundRect(-12, 0, 24, 17, 6);
          ctx.fill();
          ctx.fillStyle = '#dc2626';
          ctx.beginPath();
          ctx.arc(0, 1, 20, Math.PI, 0);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.arc(-7, -8, 3.8, 0, Math.PI * 2);
          ctx.arc(7, -8, 3.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.arc(-5, 6, 2.3, 0, Math.PI * 2);
          ctx.arc(5, 6, 2.3, 0, Math.PI * 2);
          ctx.fill();
        } else if (en.type === 'beetle') {
          ctx.fillStyle = '#4f46e5';
          ctx.beginPath();
          ctx.arc(0, 5, 20, Math.PI, 0);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#c7d2fe';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.moveTo(-5, -14);
          ctx.lineTo(0, -23);
          ctx.lineTo(5, -14);
          ctx.fill();
        } else {
          ctx.fillStyle = '#22c55e';
          ctx.beginPath();
          ctx.arc(0, 4, 18, Math.PI, 0);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#052e16';
          ctx.beginPath();
          ctx.arc(-5, -3, 2.5, 0, Math.PI * 2);
          ctx.arc(5, -3, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // Meteoryty + ostrzeżenia
    for (const mt of this.meteors) {
      if (mt.warnTimer > 0) {
        ctx.fillStyle = '#ef4444';
        ctx.font = 'bold 20px Fredoka';
        ctx.textAlign = 'center';
        ctx.fillText('⚠️ ☄️', mt.targetX, this.state.cameraY + 135);
      } else {
        ctx.fillStyle = '#ea580c';
        ctx.beginPath();
        ctx.arc(mt.x, mt.y, mt.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(mt.x - 4, mt.y - 4, mt.r * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Pociski
    for (const pr of this.projectiles) {
      ctx.fillStyle = pr.color;
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.radius, 0, Math.PI * 2);
      ctx.fill();
      if (pr.isBomb) {
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(pr.x, pr.y - pr.radius, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (const ep of this.enemyProjectiles) {
      ctx.fillStyle = ep.color;
      ctx.beginPath();
      ctx.arc(ep.x, ep.y, ep.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Zamek i Flaga
    ctx.fillStyle = '#475569';
    ctx.fillRect(this.flagPole.x + 75, this.flagPole.y + 110, 125, 140);
    for (let k = 0; k < 4; k++) ctx.fillRect(this.flagPole.x + 75 + k * 34, this.flagPole.y + 92, 22, 22);
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(this.flagPole.x + 115, this.flagPole.y + 180, 44, 70, [22, 22, 0, 0]);
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(this.flagPole.x - 4, this.flagPole.y, 8, this.flagPole.height);
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(this.flagPole.x, this.flagPole.y, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.moveTo(this.flagPole.x + 4, this.flagPole.y + 14);
    ctx.lineTo(this.flagPole.x + 80, this.flagPole.y + 38 + Math.sin(this.state.time * 2.5) * 6);
    ctx.lineTo(this.flagPole.x + 4, this.flagPole.y + 62);
    ctx.closePath();
    ctx.fill();

    this.drawMotoPotato();

    for (const pt of this.particles) {
      ctx.globalAlpha = Math.max(0, pt.alpha);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.font = 'bold 17px Fredoka';
    ctx.textAlign = 'center';
    for (const ft of this.floatingTexts) {
      ctx.globalAlpha = Math.max(0, ft.alpha);
      ctx.strokeStyle = 'rgba(0,0,0,0.8)';
      ctx.lineWidth = 3.5;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    // Efekt Nocnej Wyprawy (ciemność z kręgiem światła wokół crossa)
    if (isNight) {
      const px = this.player.x - this.state.cameraX + this.player.facing * 65;
      const py = this.player.y - this.state.cameraY - 10;
      const rad = this.stats.headlight > 0 ? 310 : 210;
      const darkGrad = ctx.createRadialGradient(px, py, 60, px, py, rad);
      darkGrad.addColorStop(0, 'rgba(2, 6, 23, 0)');
      darkGrad.addColorStop(0.65, 'rgba(2, 6, 23, 0.45)');
      darkGrad.addColorStop(1, 'rgba(2, 6, 23, 0.84)');
      ctx.fillStyle = darkGrad;
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }
  }
}

// Współdzielony renderer Złożonych Wrogów (używany w grze i w podglądzie Kreatora)
export function drawCustomEnemyGraphic(
  targetCtx: CanvasRenderingContext2D,
  en: {
    body?: string;
    armor?: string;
    weapon?: string;
    move?: string;
    color?: string;
    scale?: number;
  },
  cx: number,
  cy: number,
  animT: number
) {
  targetCtx.save();
  targetCtx.translate(cx, cy);
  const sc = en.scale || 1;
  targetCtx.scale(sc, sc);

  const bob = Math.sin(animT * 2) * 3;
  targetCtx.translate(0, bob);

  if (en.move === 'wheels') {
    [-14, 14].forEach((wx) => {
      targetCtx.fillStyle = '#181b20';
      targetCtx.beginPath();
      targetCtx.arc(wx, 18, 9, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.fillStyle = '#94a3b8';
      targetCtx.beginPath();
      targetCtx.arc(wx, 18, 4.5, 0, Math.PI * 2);
      targetCtx.fill();
    });
  } else if (en.move === 'springs') {
    targetCtx.strokeStyle = '#facc15';
    targetCtx.lineWidth = 3.5;
    targetCtx.beginPath();
    targetCtx.moveTo(-8, 12);
    targetCtx.lineTo(8, 16);
    targetCtx.lineTo(-8, 20);
    targetCtx.lineTo(8, 24);
    targetCtx.stroke();
  } else if (en.move === 'jetpack') {
    targetCtx.fillStyle = '#475569';
    targetCtx.beginPath();
    targetCtx.roundRect(-24, -10, 10, 22, 4);
    targetCtx.fill();
    targetCtx.fillStyle = '#f97316';
    targetCtx.beginPath();
    targetCtx.moveTo(-22, 12);
    targetCtx.lineTo(-19, 25 + Math.random() * 5);
    targetCtx.lineTo(-16, 12);
    targetCtx.fill();
  } else {
    targetCtx.fillStyle = '#1e293b';
    targetCtx.beginPath();
    targetCtx.roundRect(-14, 14, 10, 9, 4);
    targetCtx.fill();
    targetCtx.beginPath();
    targetCtx.roundRect(4, 14, 10, 9, 4);
    targetCtx.fill();
  }

  targetCtx.fillStyle = en.color || '#ef4444';
  targetCtx.strokeStyle = '#0f172a';
  targetCtx.lineWidth = 2.2;

  if (en.body === 'mushroom') {
    targetCtx.fillStyle = '#fde68a';
    targetCtx.beginPath();
    targetCtx.roundRect(-13, 0, 26, 16, 6);
    targetCtx.fill();
    targetCtx.stroke();
    targetCtx.fillStyle = en.color || '#ef4444';
    targetCtx.beginPath();
    targetCtx.arc(0, 2, 23, Math.PI, 0);
    targetCtx.closePath();
    targetCtx.fill();
    targetCtx.stroke();
    targetCtx.fillStyle = '#fff';
    targetCtx.beginPath();
    targetCtx.arc(-9, -8, 4, 0, Math.PI * 2);
    targetCtx.arc(8, -9, 4, 0, Math.PI * 2);
    targetCtx.fill();
  } else if (en.body === 'beetle') {
    targetCtx.beginPath();
    targetCtx.arc(0, 8, 22, Math.PI, 0);
    targetCtx.closePath();
    targetCtx.fill();
    targetCtx.stroke();
  } else if (en.body === 'mech') {
    targetCtx.beginPath();
    targetCtx.roundRect(-19, -18, 38, 34, 9);
    targetCtx.fill();
    targetCtx.stroke();
    targetCtx.fillStyle = '#334155';
    targetCtx.beginPath();
    targetCtx.roundRect(-13, -10, 26, 12, 4);
    targetCtx.fill();
  } else if (en.body === 'golem') {
    targetCtx.beginPath();
    targetCtx.roundRect(-22, -20, 44, 38, 6);
    targetCtx.fill();
    targetCtx.stroke();
  } else {
    targetCtx.beginPath();
    targetCtx.ellipse(0, -2, 21, 18, 0, 0, Math.PI * 2);
    targetCtx.fill();
    targetCtx.stroke();
    targetCtx.fillStyle = '#facc15';
    targetCtx.beginPath();
    targetCtx.moveTo(12, -8);
    targetCtx.lineTo(30, -24 + Math.sin(animT * 4) * 5);
    targetCtx.lineTo(22, 2);
    targetCtx.closePath();
    targetCtx.fill();
  }

  targetCtx.fillStyle = en.weapon === 'laser' ? '#38bdf8' : '#fef08a';
  targetCtx.beginPath();
  targetCtx.arc(-7, -3, 3.8, 0, Math.PI * 2);
  targetCtx.arc(5, -3, 3.8, 0, Math.PI * 2);
  targetCtx.fill();
  targetCtx.fillStyle = '#0f172a';
  targetCtx.beginPath();
  targetCtx.arc(-8, -3, 1.8, 0, Math.PI * 2);
  targetCtx.arc(4, -3, 1.8, 0, Math.PI * 2);
  targetCtx.fill();

  if (en.armor === 'spikes') {
    targetCtx.fillStyle = '#e2e8f0';
    [-10, 0, 10].forEach((sx) => {
      targetCtx.beginPath();
      targetCtx.moveTo(sx - 4, -18);
      targetCtx.lineTo(sx, -30);
      targetCtx.lineTo(sx + 4, -18);
      targetCtx.closePath();
      targetCtx.fill();
    });
  } else if (en.armor === 'crown') {
    targetCtx.fillStyle = '#facc15';
    targetCtx.beginPath();
    targetCtx.moveTo(-11, -18);
    targetCtx.lineTo(-13, -30);
    targetCtx.lineTo(-4, -23);
    targetCtx.lineTo(0, -32);
    targetCtx.lineTo(4, -23);
    targetCtx.lineTo(13, -30);
    targetCtx.lineTo(11, -18);
    targetCtx.closePath();
    targetCtx.fill();
  } else if (en.armor === 'plasma') {
    targetCtx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
    targetCtx.lineWidth = 3;
    targetCtx.beginPath();
    targetCtx.arc(0, 0, 30, 0, Math.PI * 2);
    targetCtx.stroke();
  } else if (en.armor === 'titan') {
    targetCtx.strokeStyle = '#cbd5e1';
    targetCtx.lineWidth = 4;
    targetCtx.beginPath();
    targetCtx.roundRect(-23, -22, 46, 40, 10);
    targetCtx.stroke();
  }

  if (en.weapon === 'club') {
    targetCtx.fillStyle = '#92400e';
    targetCtx.beginPath();
    targetCtx.roundRect(-34, -12, 16, 8, 4);
    targetCtx.fill();
  } else if (en.weapon === 'fire') {
    targetCtx.fillStyle = '#475569';
    targetCtx.fillRect(-32, 0, 16, 7);
    targetCtx.fillStyle = '#f97316';
    targetCtx.beginPath();
    targetCtx.arc(-35, 3, 5, 0, Math.PI * 2);
    targetCtx.fill();
  } else if (en.weapon === 'bombs') {
    targetCtx.fillStyle = '#0f172a';
    targetCtx.beginPath();
    targetCtx.arc(-26, 2, 7, 0, Math.PI * 2);
    targetCtx.fill();
    targetCtx.fillStyle = '#facc15';
    targetCtx.beginPath();
    targetCtx.arc(-26, -6, 2.5, 0, Math.PI * 2);
    targetCtx.fill();
  }

  targetCtx.restore();
}
