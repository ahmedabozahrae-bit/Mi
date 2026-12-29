export type GameMode = 'deathmatch' | 'zombie';
export type MapId = 'killhouse' | 'dust_outpost' | 'night_foundry';
export type Difficulty = 'easy' | 'normal' | 'hard' | 'veteran';
export type WeaponSlot = 'primary' | 'secondary' | 'melee';
export type FireMode = 'auto' | 'burst' | 'semi';
export type OpticType = 'iron' | 'reddot' | 'holo' | 'scope';
export type SurfaceType = 'sand' | 'stone' | 'wood' | 'metal' | 'flesh';
export type MovementPose = 'stand' | 'walk' | 'sprint' | 'tac_sprint' | 'crouch' | 'crouch_walk' | 'slide' | 'jump' | 'fall';

export type WeaponId =
  | 'm4a1'
  | 'akm'
  | 'm4_shotgun'
  | 'mp5k'
  | 'arctic_wolf'
  | 'm9'
  | 'deagle'
  | 'knife';

export type GamePhase = 'menu' | 'playing' | 'paused' | 'results';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  slot: WeaponSlot;
  category: string;
  damage: number;
  headshotMult: number;
  fireRate: number; // shots per second
  magSize: number;
  reserveAmmo: number;
  reloadTime: number; // tactical reload time (seconds)
  emptyReloadTime: number; // empty reload time with bolt/slide rack (seconds)
  magCommitFraction: number; // exact normalized progress [0..1] when ammo enters magazine
  adsTime: number; // seconds to aim down sights
  sprintToFireTime: number; // seconds from sprint to ready
  drawTime: number;
  holsterTime: number;
  chamberTime?: number; // pump / bolt action cycle seconds after shot
  shellByShell?: boolean;
  spreadHip: number; // radians
  spreadAds: number; // radians
  recoilPitch: number;
  recoilYaw: number;
  recoilPattern: [number, number][]; // learnable (yaw, pitch) sequence multipliers
  range: number;
  pellets: number;
  bulletDrop?: number; // m/s^2 vertical drop (for sniper ballistics)
  adsFov: number;
  zoomLevels?: number[]; // selectable optic FOVs for sniper scope
  opticType: OpticType;
  auto: boolean;
  fireModes: FireMode[];
  burstCount?: number;
  moveSpeedMult: number;
  price: number; // in-game earned coins (0 = unlocked by default)
  description: string;
  stats: {
    damage: number; // 0-100 display bar
    fireRate: number;
    accuracy: number;
    mobility: number;
  };
}

export interface MapDef {
  id: MapId;
  name: string;
  subtitle: string;
  setting: string;
  accentColor: string;
}

export interface MatchConfig {
  mode: GameMode;
  mapId: MapId;
  difficulty: Difficulty;
  botCount: number; // 3 - 9 for DeathMatch
  targetKills: number; // 15 / 25 / 40 for DeathMatch
  primary: WeaponId;
  secondary: WeaponId;
}

export interface KillFeedEntry {
  id: number;
  killer: string;
  victim: string;
  weapon: string;
  headshot: boolean;
  killerIsPlayer: boolean;
  victimIsPlayer: boolean;
  timestamp: number;
}

export interface ScoreboardEntry {
  id: string;
  name: string;
  kills: number;
  deaths: number;
  headshots: number;
  score: number;
  isPlayer: boolean;
  alive: boolean;
}

export type PickupType = 'medkit' | 'armor' | 'ammo';

export interface RadarBlip {
  x: number; // normalized -1..1 relative to player right
  z: number; // normalized -1..1 relative to player forward (negative = ahead)
  kind: 'enemy' | 'medkit' | 'armor' | 'ammo';
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: GameMode;
  mapId: MapId;
  pointerLocked: boolean;
  health: number;
  maxHealth: number;
  armor: number;
  maxArmor: number;
  stamina: number;
  weaponId: WeaponId;
  weaponName: string;
  weaponSlot: WeaponSlot;
  ammoMag: number;
  ammoReserve: number;
  fireMode: FireMode;
  fireModes: FireMode[];
  isReloading: boolean;
  reloadProgress: number;
  isAds: boolean;
  isScoped: boolean;
  adsBlend: number;
  holdBreath: boolean;
  scopeZoomLabel: string | null;
  movementPose: MovementPose;
  grenades: number;
  timeRemaining: number; // seconds (DeathMatch countdown) or elapsed (Zombie)
  playerKills: number;
  playerDeaths: number;
  targetKills: number;
  leaderName: string;
  leaderKills: number;
  wave: number;
  zombiesRemaining: number;
  waveBanner: string | null;
  hitMarker: 'none' | 'hit' | 'headshot' | 'kill';
  damageFlash: number; // 0..1
  damageIndicatorAngle: number; // radians relative to player forward (0 = front, PI/2 = right)
  damageIndicatorAlpha: number; // 0..1
  respawnTimer: number; // >0 when dead in DM
  crosshairSpread: number; // px
  killFeed: KillFeedEntry[];
  scoreboard: ScoreboardEntry[];
  showScoreboard: boolean;
  muted: boolean;
  notice: string | null;
  lowAmmo: boolean;
  radarBlips: RadarBlip[];
  lang: 'ar' | 'en';
  autoSprint: boolean;
}

export interface MatchResult {
  mode: GameMode;
  mapId: MapId;
  difficulty: Difficulty;
  victory: boolean;
  kills: number;
  deaths: number;
  headshots: number;
  shotsFired: number;
  shotsHit: number;
  waveReached: number;
  xpEarned: number;
  coinsEarned: number;
  newLevel: number;
  leveledUp: boolean;
  durationSec: number;
  scoreboard: ScoreboardEntry[];
}

export type GloveId =
  | 'desert_coyote'
  | 'black_ops_carbon'
  | 'ranger_green'
  | 'arctic_ghost'
  | 'crimson_breach'
  | 'titan_gold';

export type KitId =
  | 'multicam_desert'
  | 'shadow_urban'
  | 'woodland_spec'
  | 'arctic_alpine'
  | 'hazard_red';

export interface GloveDef {
  id: GloveId;
  name: string;
  nameAr: string;
  style: string;
  styleAr: string;
  fullFinger: boolean;
  leatherHex: string;
  fabricHex: string;
  armorHex: string;
  accentHex: string;
  stitchHex: string;
  swatchBg: string;
  price: number;
}

export interface KitDef {
  id: KitId;
  name: string;
  nameAr: string;
  style: string;
  styleAr: string;
  sleeveHex: string;
  jacketHex: string;
  vestHex: string;
  pouchHex: string;
  pantHex: string;
  armorHex: string;
  bootHex: string;
  accentHex: string;
  swatchBg: string;
  price: number;
}

export interface PlayerProfile {
  callsign: string;
  level: number;
  xp: number;
  coins: number;
  unlockedWeapons: WeaponId[];
  primary: WeaponId;
  secondary: WeaponId;
  gloveId: GloveId;
  kitId: KitId;
  totalKills: number;
  totalMatches: number;
  bestWave: number;
}

export type GraphicsQuality = 'low' | 'medium' | 'high';

export interface GameSettings {
  sensitivity: number; // 0.3 .. 2.5
  volume: number; // 0 .. 1
  fov: number; // 65 .. 95
  invertY: boolean;
  quality: GraphicsQuality;
  autoSprint: boolean;
  lang: 'ar' | 'en';
}
