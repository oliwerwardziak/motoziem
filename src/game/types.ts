export type DifficultyId = 'easy' | 'normal' | 'hard' | 'extreme';

export type VehicleId =
  | 'moto'
  | 'cheap_car'
  | 'pickup_4x4'
  | 'rally_car'
  | 'muscle_v8'
  | 'monster_truck'
  | 'armored_tank'
  | 'supercar'
  | 'f1_rocket'
  | 'cyber_hyper';

export interface VehicleConfig {
  id: VehicleId;
  name: string;
  icon: string;
  price: number;
  desc: string;
  speedBonus: number;
  accelBonus: number;
  fuelBonus: number;
  jumpBonus: number;
  gripBonus: number;
  coinMultBonus: number; // e.g., 1.25 = x1.25
  hpBonus: number;
  wheelbaseHalf: number;
  wheelRadius: number;
  stability: number; // anti-flip stability
  hasRoof: boolean;
  crushesBoulders: boolean;
  color: string;
}

export type HazardId =
  | 'ice'
  | 'wind'
  | 'night'
  | 'fuelCrisis'
  | 'boulders'
  | 'meteors'
  | 'horde'
  | 'heavyGravity';

export interface DifficultyConfig {
  id: DifficultyId;
  name: string;
  badge: string;
  desc: string;
  color: string;
  fuelBurnMult: number;
  enemyHpMult: number;
  enemySpeedMult: number;
  coinMult: number;
  bonusHp: number;
  pitWidthMult: number;
  terrainRoughness: number;
  crashAngleThreshold: number; // Radians from upright before head can strike
  crashImpactThreshold: number; // Min impact speed to register head crash
  crashCooldownFrames: number;
  fuelCanFreqMult: number;
}

export interface HazardConfig {
  id: HazardId;
  icon: string;
  name: string;
  desc: string;
  coinBonus: number; // e.g., 0.20 = +20%
  tag: string;
}

export interface WheelSegment {
  id: string;
  label: string;
  shortLabel: string;
  icon: string;
  color: string;
  textColor: string;
  weight: number;
  type: 'coins' | 'fuel' | 'heal' | 'shield' | 'turbo' | 'magnet' | 'doubleCoins' | 'freeItem' | 'spinAgain';
  value: number;
}

export interface ShopItemStats {
  speed?: number;
  accel?: number;
  maxFuel?: number;
  fuelEff?: number;
  fuelRegen?: number;
  jump?: number;
  grip?: number;
  extraJumps?: number;
  jetpack?: number;
  jetFuel?: number;
  gravMod?: number;
  airRot?: number;
  meleeDmg?: number;
  swordReach?: number;
  swordColor?: string;
  rangedTier?: number;
  rangedDmg?: number;
  attackSpeed?: number;
  critChance?: number;
  vampirism?: number;
  ramDamage?: number;
  slamWave?: number;
  maxHp?: number;
  maxShield?: number;
  shieldRegen?: number;
  rollCage?: number;
  invulnBonus?: number;
  hpRegen?: number;
  revive?: number;
  deflect?: number;
  passive?: number;
  coinMult?: number;
  coinFactor?: number;
  stuntMult?: number;
  bountyMult?: number;
  magnet?: number;
  crateBonus?: number;
  levelBonus?: number;
  nitro?: number;
  collectDrone?: number;
  combatDrone?: number;
  bomb?: number;
  parachute?: number;
  horn?: number;
  headlight?: number;
  canBonus?: number;
}

export interface ShopItemCosmetic {
  bikeColor?: string;
  hat?: string;
  trail?: string;
  neonWheels?: boolean;
  cape?: boolean;
}

export interface ShopItem {
  id: string;
  cat: 'engine' | 'physics' | 'weapons' | 'defense' | 'economy' | 'gadgets' | 'style';
  icon: string;
  name: string;
  price: number;
  desc: string;
  stats?: ShopItemStats;
  cosmetic?: ShopItemCosmetic;
}

export interface EquippedCosmetics {
  bikeColor: string;
  hat: string;
  trail: string;
  neonWheels: boolean;
  cape: boolean;
}

export interface CustomEnemyDraft {
  body: string;
  armor: string;
  weapon: string;
  move: string;
  size: string;
  color: string;
}

export interface HudSnapshot {
  running: boolean;
  paused: boolean;
  gameOver: boolean;
  level: number;
  biomeName: string;
  coins: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  fuel: number;
  maxFuel: number;
  jetFuel: number;
  maxJetFuel: number;
  hasJetpack: boolean;
  speedKmh: number;
  progressPct: number;
  ownedCount: number;
  passiveIncome: number;
  totalCoinMult: number;
  freeSpins: number;
  difficulty: DifficultyId;
  activeHazards: HazardId[];
  activeBoss: {
    name: string;
    hp: number;
    maxHp: number;
  } | null;
  buffs: {
    turboSec: number;
    magnetSec: number;
    doubleCoinsSec: number;
  };
  hasSave: boolean;
  crashesAvoided: number;
  vehicleId: VehicleId;
  ownedVehicles: VehicleId[];
  shopTotalCount: number;
}
