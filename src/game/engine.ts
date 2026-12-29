import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BOT_DIFFICULTY,
  BOT_NAMES,
  WEAPONS,
  ZOMBIE_DIFFICULTY,
} from './data';
import { SoundEngine } from './audio';
import { buildMap, type AABB, type BuiltMap } from './maps';
import {
  createBotModel,
  createGrenadeModel,
  createWeaponViewModel,
  createZombieModel,
  type ActorRig,
  type WeaponViewRig,
  type ZombieVariant,
} from './models';
import { createTextureLibrary, type TextureLibrary } from './textures';
import { createVerticalSlicePbrLibrary, type VerticalSlicePbrLibrary } from './pbrTextures';
import type {
  FireMode,
  GameSettings,
  GamePhase,
  GloveId,
  HudSnapshot,
  KillFeedEntry,
  KitId,
  MapId,
  MatchConfig,
  MatchResult,
  MovementPose,
  PickupType,
  RadarBlip,
  ScoreboardEntry,
  SurfaceType,
  WeaponId,
  WeaponSlot,
} from './types';
import { applyWeaponAnimations, type WeaponActionType } from './weaponAnimator';
import { setActiveGearSelection } from './weaponToolkit';
import { animateHumanOperator, resetHumanPose, type HumanHitZone } from './humanAnimator';
import {
  applyFirstPersonBodyKit,
  createFirstPersonBody,
  updateFirstPersonBody,
  type FirstPersonBodyRig,
} from './firstPersonBody';
import { createSupplyPickupModel, type SupplyPickupRig } from './pickupsAndProps';
import { computeDamageIndicatorAngle, evaluatePickup, projectToRadar } from './rules';

// Pre-allocated scratch math helpers (zero GC in hot loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _right = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _rayStart = new THREE.Vector3();
const _rayEnd = new THREE.Vector3();
const _normal = new THREE.Vector3();
const _zAxis = new THREE.Vector3(0, 0, 1);

const PLAYER_RADIUS = 0.45;
const PLAYER_HEIGHT = 1.72;
const PLAYER_CROUCH_HEIGHT = 1.12;
const PLAYER_SLIDE_HEIGHT = 0.92;
const GRAVITY = 23.0;
const JUMP_VEL = 8.4;
const MAX_DECALS = 64;
const MAX_SHELLS = 28;

interface WeaponRuntime {
  id: WeaponId;
  mag: number;
  reserve: number;
  fireModeIndex: number;
  needsChamber: boolean;
}

interface BotEntity {
  id: string;
  name: string;
  rig: ActorRig;
  pos: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnTimer: number;
  kills: number;
  deaths: number;
  headshots: number;
  waypoint: THREE.Vector3;
  waypointTimer: number;
  fireCooldown: number;
  reactionTimer: number;
  lastTargetId: string | null;
  strafeDir: number;
  strafeTimer: number;
  flashTimer: number;
  deathTimer: number;
  deathElapsed: number;
  deathDuration: number;
  deathFallDir: number;
  deathRollTarget: number;
  deathHitHead: boolean;
  deathHitDirX: number;
  deathHitDirZ: number;
  deathLanded: boolean;
  walkPhase: number;
  spawnShield: number;
  weaponLabel: string;
  recoilKick: number;
  hitFlinch: number;
  hitFlinchHead: number;
  hitFlashTimer: number;
  strafeTilt: number;
  hitDirLocalX: number;
  hitDirLocalZ: number;
  lastHitZone: HumanHitZone;
  injuredSide: -1 | 0 | 1;
  phaseOffset: number;
}

interface ZombieEntity {
  id: string;
  variant: ZombieVariant;
  rig: ActorRig;
  pos: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  attackCooldown: number;
  groanTimer: number;
  walkPhase: number;
  hitFlash: number;
  hitFlinch: number;
  attackSwipe: number;
  dying: boolean;
  deathTimer: number;
  deathElapsed: number;
  deathDuration: number;
  deathFallDir: number;
  deathRollTarget: number;
  deathHitDirX: number;
  deathHitDirZ: number;
  deathLanded: boolean;
}

interface TracerEffect {
  line: THREE.Line;
  life: number;
  maxLife: number;
}

interface ParticleEffect {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
}

interface EmberEffect {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  startScale: number;
}

interface SmokeEffect {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  startScale: number;
}

interface ShellCasing {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  spin: THREE.Vector3;
  life: number;
}

interface GrenadeEntity {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  fuse: number;
  ownerIsPlayer: boolean;
}

interface ExplosionEffect {
  mesh: THREE.Mesh;
  core: THREE.Mesh;
  light: THREE.PointLight;
  life: number;
  maxLife: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onMatchEnd: (result: MatchResult) => void;
  onContextLost?: () => void;
}

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class LwrpEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private texLib: TextureLibrary;
  private vsPbr: VerticalSlicePbrLibrary;
  private audio = new SoundEngine();
  private raycaster = new THREE.Raycaster();
  private map: BuiltMap | null = null;
  private entityLayer = new THREE.Group();
  private fxLayer = new THREE.Group();
  private decalLayer = new THREE.Group();
  private pickupLayer = new THREE.Group();
  private firstPersonBody: FirstPersonBodyRig;
  private ambientDust: THREE.Points | null = null;
  private ambientDustMat: THREE.PointsMaterial | null = null;
  private ambientDustPhase = 0;

  // Dedicated dual-pass viewmodel scene & fixed FOV camera (prevents wall clipping & FOV stretch!)
  private viewScene = new THREE.Scene();
  private viewCamera: THREE.PerspectiveCamera;
  private scopeCamera: THREE.PerspectiveCamera;
  private scopeRenderTarget: THREE.WebGLRenderTarget;
  private viewSun = new THREE.DirectionalLight(0xfff0d4, 2.0);
  private viewHemi = new THREE.HemisphereLight(0xc5dcf2, 0xb8966b, 0.95);
  private weaponPivot = new THREE.Group();
  private viewRig: WeaponViewRig | null = null;
  private muzzleLight = new THREE.PointLight(0xffcb6b, 0, 8, 2);
  private studioEnvTex: THREE.Texture;
  private desertEnvTex: THREE.Texture | null = null;
  private shadowMapSize = 2048;
  private idleTime = 0;
  private swayLagX = 0;
  private swayLagY = 0;
  private prevYaw = 0;
  private prevPitch = 0;
  private gloveId: GloveId = 'black_ops_carbon';
  private kitId: KitId = 'shadow_urban';
  private gearPreviewActive = false;
  private gearPreviewWeapon: WeaponId = 'm4a1';
  private gearPreviewTime = 0;

  // Shared VFX geometries & materials
  private sparkGeo = new THREE.DodecahedronGeometry(0.044, 0);
  private explosionGeo = new THREE.SphereGeometry(1, 14, 10);
  private shellGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.055, 6);
  private shotgunShellGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.056, 8);
  private shellMat = new THREE.MeshStandardMaterial({ color: 0xd9b04c, metalness: 0.92, roughness: 0.24 });
  private shotgunShellMat = new THREE.MeshStandardMaterial({ color: 0xa81d1d, metalness: 0.16, roughness: 0.44 });
  private decalGeo = new THREE.PlaneGeometry(0.22, 0.22);
  private scorchGeo = new THREE.PlaneGeometry(4.8, 4.8);
  private wallScorchGeo = new THREE.PlaneGeometry(2.8, 2.8);
  private emberGeo = new THREE.PlaneGeometry(0.24, 0.24);
  private smokeGeo = new THREE.PlaneGeometry(1.1, 1.1);
  private decalMat: THREE.MeshBasicMaterial;
  private decalMetalMat: THREE.MeshBasicMaterial;
  private decalWoodMat: THREE.MeshBasicMaterial;
  private scorchMat: THREE.MeshBasicMaterial;

  // Game loop handles
  private frameId = 0;
  private timeoutId = 0;
  private lastTime = 0;
  private disposed = false;
  private hudEmitAccum = 0;
  private menuOrbitAngle = 0.6;

  // Settings & config
  private settings: GameSettings;
  private config: MatchConfig = {
    mode: 'deathmatch',
    mapId: 'killhouse',
    difficulty: 'normal',
    botCount: 6,
    targetKills: 25,
    primary: 'm4a1',
    secondary: 'm9',
  };

  // Match & player state
  private phase: GamePhase = 'menu';
  private pointerLocked = false;
  private isDraggingLook = false;
  private lastDragX = 0;
  private lastDragY = 0;

  private playerPos = new THREE.Vector3(0, 0, 12);
  private playerVelY = 0;
  private playerGrounded = true;
  private playerYaw = 0;
  private playerPitch = 0;
  private playerHealth = 100;
  private playerMaxHealth = 100;
  private playerArmor = 50;
  private playerMaxArmor = 50;
  private playerStamina = 100;
  private playerAlive = true;
  private playerRespawnTimer = 0;
  private playerSpawnShield = 0;
  private playerKills = 0;
  private playerDeaths = 0;
  private playerHeadshots = 0;
  private shotsFired = 0;
  private shotsHit = 0;

  private weapons: Record<WeaponSlot, WeaponRuntime> = {
    primary: { id: 'm4a1', mag: 30, reserve: 150, fireModeIndex: 0, needsChamber: false },
    secondary: { id: 'm9', mag: 15, reserve: 75, fireModeIndex: 0, needsChamber: false },
    melee: { id: 'knife', mag: 1, reserve: 0, fireModeIndex: 0, needsChamber: false },
  };
  private activeSlot: WeaponSlot = 'primary';
  private pendingSwitchSlot: WeaponSlot | null = null;
  private weaponAction: WeaponActionType = 'idle';
  private actionTimer = 0;
  private actionDuration = 0;
  private ammoCommitted = false;
  private foleyFired = new Set<string>();

  private fireCooldown = 0;
  private semiLocked = false;
  private isFiring = false;
  private burstRemaining = 0;
  private isAds = false;
  private adsBlend = 0;
  private scopeZoomIndex = 0;
  private holdBreath = false;
  private wasHoldBreath = false;

  private isCrouching = false;
  private slideTimer = 0;
  private slideDir = new THREE.Vector3();
  private sprintDuration = 0;
  private wasSprinting = false;
  private sprintToFireTimer = 0;
  private currentEyeHeight = PLAYER_HEIGHT;
  private landDip = 0;
  private movementPose: MovementPose = 'stand';
  private strafeInput = 0;
  private isMovingNow = false;

  private grenades = 3;
  private recoilKickZ = 0;
  private recoilPitchKick = 0;
  private weaponRecoilPitch = 0;
  private weaponRecoilRoll = 0;
  private triggerPull = 0;
  private recoilShotIndex = 0;
  private recoilResetTimer = 0;
  private barrelHeat = 0;
  private cameraShake = 0;
  private reloadCamPitch = 0;
  private reloadCamRoll = 0;
  private reloadCamYaw = 0;
  private wasCrouched = false;
  private wasSliding = false;
  private moveCamBobX = 0;
  private moveCamBobY = 0;
  private moveCamPitch = 0;
  private moveCamRoll = 0;
  private strafeCamRoll = 0;
  private stanceCamPitch = 0;
  private stanceCamRoll = 0;
  private slideCamRoll = 0;
  private airCamPitch = 0;
  private airCamRoll = 0;
  private playerDeathTime = 0;
  private playerDeathDir = 1;
  private playerDeathLanded = false;
  private playerDeathPendingEnd = false;
  private playerDeathEyeY = PLAYER_HEIGHT;
  private playerDeathRoll = 0;
  private playerDeathPitch = 0;
  private playerDeathYawBase = 0;
  private playerDeathYawTwist = 0;
  private weaponBobPhase = 0;
  private stepTimer = 0;
  private muzzleFlashTimer = 0;
  private currentSpread = 0.02;

  // Match tracking
  private matchTime = 0;
  private dmDuration = 240;
  private wave = 1;
  private zombiesToSpawnInWave = 0;
  private zombieSpawnTimer = 0;
  private waveBreakTimer = 0;
  private waveBanner: string | null = null;
  private waveBannerTimer = 0;
  private zombieKillsTotal = 0;

  // Entities & VFX
  private bots: BotEntity[] = [];
  private zombies: ZombieEntity[] = [];
  private tracers: TracerEffect[] = [];
  private particles: ParticleEffect[] = [];
  private smokes: SmokeEffect[] = [];
  private embers: EmberEffect[] = [];
  private shells: ShellCasing[] = [];
  private decals: THREE.Mesh[] = [];
  private grenadeEntities: GrenadeEntity[] = [];
  private explosions: ExplosionEffect[] = [];
  private pickups: { pos: THREE.Vector3; type: PickupType; rig: SupplyPickupRig; active: boolean; respawnTimer: number }[] = [];
  private particleMatCache = new Map<number, THREE.MeshBasicMaterial>();

  // Feedback
  private hitMarker: 'none' | 'hit' | 'headshot' | 'kill' = 'none';
  private hitMarkerTimer = 0;
  private damageFlash = 0;
  private damageIndicatorAngle = 0;
  private damageIndicatorAlpha = 0;
  private quickMeleeCooldown = 0;
  private quickMeleeReturnSlot: WeaponSlot | null = null;
  private radarBlipsBuf: RadarBlip[] = [];
  private killFeed: KillFeedEntry[] = [];
  private nextFeedId = 1;
  private notice: string | null = null;
  private noticeTimer = 0;
  private showScoreboard = false;

  // Input state
  private keys = new Set<string>();
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchMode = false;

  constructor(container: HTMLElement, settings: GameSettings, callbacks: EngineCallbacks) {
    this.container = container;
    this.settings = { ...settings };
    this.callbacks = callbacks;
    this.audio.setVolume(settings.volume);

    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: this.isSoftwareGl,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.renderer.autoClear = false;
    this.shadowMapSize = this.qualityToShadowSize(settings.quality);
    this.renderer.setPixelRatio(this.qualityToPixelRatio(settings.quality));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.shadowMapSize > 0;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = true;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.appendChild(canvas);

    this.scene = new THREE.Scene();

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.studioEnvTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.studioEnvTex;

    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(this.settings.fov, aspect, 0.08, 160);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    // Separate fixed-54° FOV viewmodel camera & PIP sniper scope camera
    this.viewCamera = new THREE.PerspectiveCamera(54, aspect, 0.02, 6.0);
    this.scopeCamera = new THREE.PerspectiveCamera(24, 1.0, 0.25, 160);
    this.scopeCamera.rotation.order = 'YXZ';
    const scopeRes = this.isSoftwareGl || settings.quality === 'low' ? 256 : 512;
    this.scopeRenderTarget = new THREE.WebGLRenderTarget(scopeRes, scopeRes, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
    });
    this.viewScene.add(this.viewHemi);
    this.viewSun.position.set(1.5, 2.5, 1.2);
    this.viewScene.add(this.viewSun);
    this.muzzleLight.position.set(0.22, -0.06, -0.65);
    this.viewScene.add(this.muzzleLight);
    this.viewScene.add(this.weaponPivot);
    this.viewScene.environment = this.studioEnvTex;

    this.scene.add(this.decalLayer);
    this.scene.add(this.entityLayer);
    this.scene.add(this.fxLayer);
    this.scene.add(this.pickupLayer);
    this.firstPersonBody = createFirstPersonBody();
    applyFirstPersonBodyKit(this.firstPersonBody, this.kitId);
    this.firstPersonBody.root.visible = false;
    this.scene.add(this.firstPersonBody.root);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.texLib = createTextureLibrary(maxAniso);
    this.vsPbr = createVerticalSlicePbrLibrary(maxAniso);

    // Build custom sky-matched desert PMREM reflection probe for grounded steel/wood reflections
    const probeTex = pmrem.fromEquirectangular(this.vsPbr.desertSky);
    this.desertEnvTex = probeTex.texture;
    pmrem.dispose();

    this.decalMat = new THREE.MeshBasicMaterial({
      map: this.texLib.bulletHole,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.decalMetalMat = new THREE.MeshBasicMaterial({
      map: this.texLib.bulletHoleMetal,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.decalWoodMat = new THREE.MeshBasicMaterial({
      map: this.texLib.bulletHoleWood,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.scorchMat = new THREE.MeshBasicMaterial({
      map: this.texLib.scorchMark,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    this.initAmbientDust();
    this.loadMap('killhouse');
    this.weaponPivot.visible = false;

    this.bindEvents();
    this.lastTime = performance.now();
    this.emitHud();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.scheduleNext();
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('wheel', this.onWheel, { passive: true });
    window.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    const canvas = this.renderer.domElement;
    canvas.addEventListener('mousedown', this.onMouseDown);
    canvas.addEventListener('webglcontextlost', this.onContextLost);
  }

  private unbindEvents(): void {
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('mousedown', this.onMouseDown);
    canvas.removeEventListener('webglcontextlost', this.onContextLost);
  }

  private onWindowBlur = () => {
    this.keys.clear();
    this.isFiring = false;
    this.isDraggingLook = false;
    this.showScoreboard = false;
  };

  private onVisibilityChange = () => {
    if (document.hidden) {
      this.keys.clear();
      this.isFiring = false;
      this.isDraggingLook = false;
    }
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLost?.();
  };

  private onResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    const aspect = w / h;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.viewCamera.aspect = aspect;
    this.viewCamera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onContextMenu = (e: MouseEvent) => {
    if (this.phase === 'playing') {
      e.preventDefault();
    }
  };

  private onPointerLockChange = () => {
    const locked = document.pointerLockElement === this.renderer.domElement;
    const wasLocked = this.pointerLocked;
    this.pointerLocked = locked;
    if (wasLocked && !locked && this.phase === 'playing' && !this.isDraggingLook && !this.touchMode) {
      this.pause();
    }
    this.emitHud();
  };

  private onMouseDown = (e: MouseEvent) => {
    this.audio.unlock();
    if (this.phase !== 'playing' || this.touchMode) return;

    if (!this.pointerLocked) {
      this.requestPointerLock();
      this.isDraggingLook = true;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
    }

    if (e.button === 0) {
      this.isFiring = true;
      this.semiLocked = false;
    } else if (e.button === 2) {
      this.isAds = !this.isAds;
    }
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) {
      this.isFiring = false;
      this.semiLocked = false;
      this.isDraggingLook = false;
    }
  };

  private onWheel = (e: WheelEvent) => {
    if (this.phase !== 'playing' || !this.playerAlive) return;
    if (this.isAds && this.activeWeaponDef().zoomLevels && Math.abs(e.deltaY) > 4) {
      this.cycleScopeZoom();
    }
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.phase !== 'playing' || !this.playerAlive) return;
    const def = this.activeWeaponDef();
    const zoomScale =
      this.isAds && def.opticType === 'scope'
        ? this.scopeZoomIndex === 1
          ? 0.24
          : 0.42
        : this.isAds
          ? 0.65
          : 1;
    const sens = 0.0021 * this.settings.sensitivity * zoomScale;
    const ySign = this.settings.invertY ? -1 : 1;

    if (this.pointerLocked) {
      this.playerYaw -= e.movementX * sens;
      this.playerPitch = THREE.MathUtils.clamp(
        this.playerPitch - e.movementY * sens * ySign,
        -1.35,
        1.35,
      );
    } else if (this.isDraggingLook) {
      const dx = e.clientX - this.lastDragX;
      const dy = e.clientY - this.lastDragY;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      this.playerYaw -= dx * sens * 1.4;
      this.playerPitch = THREE.MathUtils.clamp(
        this.playerPitch - dy * sens * 1.4 * ySign,
        -1.35,
        1.35,
      );
    }
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if (
      this.phase === 'playing' &&
      ['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)
    ) {
      e.preventDefault();
    }
    this.keys.add(e.code);

    if (this.phase === 'playing') {
      if (e.code === 'Tab') {
        this.showScoreboard = true;
        this.emitHud();
      } else if (e.code === 'KeyR') {
        this.reload();
      } else if (e.code === 'Digit1') {
        this.switchSlot('primary');
      } else if (e.code === 'Digit2') {
        this.switchSlot('secondary');
      } else if (e.code === 'Digit3') {
        this.switchSlot('melee');
      } else if (e.code === 'KeyG') {
        this.throwGrenade();
      } else if (e.code === 'KeyE' && !e.repeat) {
        this.quickMelee();
      } else if (e.code === 'KeyQ') {
        this.switchSlot(this.activeSlot === 'primary' ? 'secondary' : 'primary');
      } else if (e.code === 'KeyB') {
        this.cycleFireMode();
      } else if (e.code === 'KeyC' && !e.repeat) {
        this.toggleCrouch();
      } else if (e.code === 'KeyV') {
        this.cycleScopeZoom();
      } else if (e.code === 'KeyF') {
        this.toggleAds();
      } else if (e.code === 'KeyI') {
        this.inspectWeapon();
      } else if (e.code === 'KeyM') {
        this.toggleMute();
      } else if (e.code === 'Space') {
        this.jump();
      } else if (e.code === 'Escape' && !this.pointerLocked) {
        this.pause();
      }
    } else if (this.phase === 'paused' && (e.code === 'Escape' || e.code === 'KeyP')) {
      this.resume();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
    if (e.code === 'Tab') {
      this.showScoreboard = false;
      this.emitHud();
    }
  };

  private qualityToShadowSize(q: GameSettings['quality']): number {
    if (this.isSoftwareGl) return 0;
    if (q === 'low') return 1024;
    if (q === 'medium') return 2048;
    const maxTex = this.renderer?.capabilities?.maxTextureSize ?? 2048;
    return maxTex >= 4096 ? 4096 : 2048;
  }

  private qualityToPixelRatio(q: GameSettings['quality']): number {
    if (this.isSoftwareGl) return 0.72;
    const dpr = window.devicePixelRatio || 1;
    if (q === 'low') return 1;
    if (q === 'medium') return Math.min(dpr, 1.5);
    return Math.min(dpr, 2.0);
  }

  public inspectWeapon(): void {
    if (this.phase !== 'playing' || !this.playerAlive) return;
    if (this.weaponAction !== 'idle' || this.isAds) return;
    this.startWeaponAction('inspect', 3.1);
  }

  public updateSettings(next: GameSettings): void {
    const qualityChanged = next.quality !== this.settings.quality;
    this.settings = { ...next };
    this.audio.setVolume(next.volume);
    if (!this.isAds) {
      this.camera.fov = next.fov;
      this.camera.updateProjectionMatrix();
    }
    if (qualityChanged) {
      this.shadowMapSize = this.qualityToShadowSize(next.quality);
      this.renderer.setPixelRatio(this.qualityToPixelRatio(next.quality));
      this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.shadowMapSize > 0;
      if (this.map) {
        this.loadMap(this.map.id);
      }
    }
    this.emitHud();
  }

  public toggleMute(): void {
    this.audio.setMuted(!this.audio.isMuted());
    this.emitHud();
  }

  public previewMap(mapId: MapId): void {
    if (this.map?.id === mapId) return;
    this.loadMap(mapId);
  }

  public setGear(gloveId: GloveId, kitId: KitId, previewWeaponId?: WeaponId): void {
    const changed = gloveId !== this.gloveId || kitId !== this.kitId;
    this.gloveId = gloveId;
    this.kitId = kitId;
    if (previewWeaponId) this.gearPreviewWeapon = previewWeaponId;
    setActiveGearSelection(gloveId, kitId);
    applyFirstPersonBodyKit(this.firstPersonBody, kitId);

    if (this.phase === 'playing') {
      if (changed) {
        this.mountViewModel(this.weapons[this.activeSlot].id);
      }
    } else if (this.gearPreviewActive) {
      this.mountViewModel(this.gearPreviewWeapon);
      this.weaponPivot.visible = true;
    }
  }

  public setGearPreview(active: boolean, previewWeaponId?: WeaponId): void {
    const nextWeapon = previewWeaponId ?? this.gearPreviewWeapon;
    const weaponChanged = nextWeapon !== this.gearPreviewWeapon;
    this.gearPreviewWeapon = nextWeapon;
    this.gearPreviewActive = active;

    if (this.phase !== 'menu') return;
    if (active) {
      setActiveGearSelection(this.gloveId, this.kitId);
      if (!this.viewRig || weaponChanged) {
        this.mountViewModel(this.gearPreviewWeapon);
      }
      this.weaponPivot.visible = true;
    } else {
      this.weaponPivot.visible = false;
      this.weaponPivot.position.set(0, 0, 0);
      this.weaponPivot.rotation.set(0, 0, 0);
    }
  }

  public requestPointerLock(): void {
    try {
      const el = this.renderer.domElement;
      if (document.pointerLockElement !== el && typeof el.requestPointerLock === 'function') {
        const res = el.requestPointerLock() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') {
          res.catch(() => {});
        }
      }
    } catch {}
  }

  public exitPointerLock(): void {
    try {
      if (document.pointerLockElement && typeof document.exitPointerLock === 'function') {
        document.exitPointerLock();
      }
    } catch {}
  }

  public startMatch(config: MatchConfig): void {
    this.audio.unlock();
    this.config = { ...config };
    this.loadMap(config.mapId);
    this.clearEntities();
    this.clearFx();

    this.weapons = {
      primary: {
        id: config.primary,
        mag: WEAPONS[config.primary].magSize,
        reserve: WEAPONS[config.primary].reserveAmmo,
        fireModeIndex: 0,
        needsChamber: false,
      },
      secondary: {
        id: config.secondary,
        mag: WEAPONS[config.secondary].magSize,
        reserve: WEAPONS[config.secondary].reserveAmmo,
        fireModeIndex: 0,
        needsChamber: false,
      },
      melee: { id: 'knife', mag: 1, reserve: 0, fireModeIndex: 0, needsChamber: false },
    };
    this.activeSlot = 'primary';
    this.pendingSwitchSlot = null;
    this.gearPreviewActive = false;
    this.weaponPivot.position.set(0, 0, 0);
    this.weaponPivot.rotation.set(0, 0, 0);
    setActiveGearSelection(this.gloveId, this.kitId);
    applyFirstPersonBodyKit(this.firstPersonBody, this.kitId);
    this.mountViewModel(config.primary);
    this.startWeaponAction('draw', WEAPONS[config.primary].drawTime);
    this.weaponPivot.visible = true;

    this.playerKills = 0;
    this.playerDeaths = 0;
    this.playerHeadshots = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.zombieKillsTotal = 0;
    this.killFeed = [];
    this.grenades = 3;
    this.isAds = false;
    this.adsBlend = 0;
    this.scopeZoomIndex = 0;
    this.holdBreath = false;
    this.wasHoldBreath = false;
    this.isCrouching = false;
    this.wasCrouched = false;
    this.slideTimer = 0;
    this.wasSliding = false;
    this.moveCamBobX = 0;
    this.moveCamBobY = 0;
    this.moveCamPitch = 0;
    this.moveCamRoll = 0;
    this.strafeCamRoll = 0;
    this.stanceCamPitch = 0;
    this.stanceCamRoll = 0;
    this.slideCamRoll = 0;
    this.airCamPitch = 0;
    this.airCamRoll = 0;
    this.burstRemaining = 0;
    this.recoilShotIndex = 0;
    this.barrelHeat = 0;
    this.isFiring = false;
    this.damageFlash = 0;
    this.damageIndicatorAlpha = 0;
    this.quickMeleeCooldown = 0;
    this.quickMeleeReturnSlot = null;
    this.hitMarker = 'none';
    this.matchTime = 0;
    this.showScoreboard = false;

    for (const p of this.pickups) {
      p.active = true;
      p.respawnTimer = 0;
      p.rig.root.visible = true;
    }

    this.spawnPlayer();

    if (config.mode === 'deathmatch') {
      this.spawnBots(config.botCount);
      this.showNotice(
        this.settings.lang === 'ar'
          ? `أول من يصل إلى ${config.targetKills} قتلة`
          : `First to ${config.targetKills} eliminations`,
      );
    } else {
      this.wave = 1;
      this.startZombieWave(1);
    }

    this.phase = 'playing';
    if (!this.touchMode) {
      this.requestPointerLock();
    }
    this.emitHud();
  }

  public resume(): void {
    if (this.phase !== 'paused') return;
    this.audio.unlock();
    this.phase = 'playing';
    this.isFiring = false;
    this.keys.clear();
    if (!this.touchMode) {
      this.requestPointerLock();
    }
    this.emitHud();
  }

  public pause(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    this.isFiring = false;
    this.isDraggingLook = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.showScoreboard = false;
    this.exitPointerLock();
    this.emitHud();
  }

  public restartMatch(): void {
    this.startMatch(this.config);
  }

  public returnToMenu(): void {
    this.exitPointerLock();
    this.clearEntities();
    this.clearFx();
    this.phase = 'menu';
    this.gearPreviewActive = false;
    this.weaponPivot.visible = false;
    this.weaponPivot.position.set(0, 0, 0);
    this.weaponPivot.rotation.set(0, 0, 0);
    this.firstPersonBody.root.visible = false;
    this.isFiring = false;
    this.isAds = false;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.showScoreboard = false;
    this.keys.clear();
    this.emitHud();
  }

  public setTouchMode(enabled: boolean): void {
    this.touchMode = enabled;
    if (enabled) {
      this.isDraggingLook = false;
      this.exitPointerLock();
    } else {
      this.touchMoveX = 0;
      this.touchMoveY = 0;
    }
  }

  public setTouchMove(x: number, y: number): void {
    this.touchMoveX = x;
    this.touchMoveY = y;
  }

  public applyTouchLook(dx: number, dy: number): void {
    if (this.phase !== 'playing' || !this.playerAlive) return;
    const def = this.activeWeaponDef();
    const zoomScale =
      this.isAds && def.opticType === 'scope'
        ? this.scopeZoomIndex === 1
          ? 0.22
          : 0.38
        : this.isAds
          ? 0.62
          : 1;
    const sens = 0.0042 * this.settings.sensitivity * zoomScale;
    const ySign = this.settings.invertY ? -1 : 1;
    this.playerYaw -= dx * sens;
    this.playerPitch = THREE.MathUtils.clamp(
      this.playerPitch - dy * sens * ySign,
      -1.35,
      1.35,
    );
  }

  public setTouchFire(down: boolean): void {
    this.audio.unlock();
    this.isFiring = down;
    if (!down) this.semiLocked = false;
  }

  public setScoreboard(open: boolean): void {
    if (this.showScoreboard === open) return;
    this.showScoreboard = open;
    this.emitHud();
  }

  public toggleAds(): void {
    if (this.phase !== 'playing' || !this.playerAlive) return;
    const isReloadingNow =
      this.weaponAction === 'reload_tac' ||
      this.weaponAction === 'reload_empty' ||
      this.weaponAction === 'shell_start' ||
      this.weaponAction === 'shell_insert' ||
      this.weaponAction === 'shell_end';
    if (isReloadingNow || this.weaponAction === 'holster') return;
    this.isAds = !this.isAds;
    if (this.isAds) {
      this.isCrouching = this.isCrouching;
      this.slideTimer = Math.min(this.slideTimer, 0.3);
    }
    this.emitHud();
  }

  public cycleFireMode(): void {
    if (this.phase !== 'playing' || !this.playerAlive) return;
    const rt = this.weapons[this.activeSlot];
    const def = WEAPONS[rt.id];
    if (def.fireModes.length <= 1) return;
    rt.fireModeIndex = (rt.fireModeIndex + 1) % def.fireModes.length;
    this.burstRemaining = 0;
    this.audio.playWeaponFoley('selector');
    if (this.weaponAction === 'idle' || this.weaponAction === 'inspect') {
      this.startWeaponAction('selector', 0.16);
    }
    this.emitHud();
  }

  public cycleScopeZoom(): void {
    if (this.phase !== 'playing' || !this.playerAlive) return;
    const def = this.activeWeaponDef();
    if (!def.zoomLevels || def.zoomLevels.length <= 1) return;
    this.scopeZoomIndex = (this.scopeZoomIndex + 1) % def.zoomLevels.length;
    this.audio.playWeaponFoley('selector');
    this.emitHud();
  }

  public toggleCrouch(): void {
    if (this.phase !== 'playing' || !this.playerAlive) return;
    if (this.slideTimer > 0) {
      this.slideTimer = 0;
      this.isCrouching = true;
      return;
    }
    if (!this.isCrouching && (this.movementPose === 'sprint' || this.movementPose === 'tac_sprint') && this.playerGrounded && this.playerStamina > 12) {
      // Tactical Sprint -> Slide!
      this.slideTimer = 0.62;
      this.playerStamina = Math.max(0, this.playerStamina - 14);
      this.slideDir.set(-Math.sin(this.playerYaw), 0, -Math.cos(this.playerYaw)).normalize();
      this.audio.playWeaponFoley('slide_whoosh');
      this.emitHud();
      return;
    }
    this.isCrouching = !this.isCrouching;
    this.emitHud();
  }

  public jump(): void {
    if (this.phase !== 'playing' || !this.playerAlive) return;
    if (this.playerGrounded) {
      this.isCrouching = false;
      this.slideTimer = 0;
      this.playerVelY = JUMP_VEL;
      this.playerGrounded = false;
      // Strong knee-push takeoff kick + shoulder shift + impulse shake
      this.airCamPitch += 0.082;
      this.airCamRoll += (Math.random() > 0.5 ? 1 : -1) * 0.048;
      this.landDip = -0.105;
      this.cameraShake = Math.min(0.68, this.cameraShake + 0.32);
    }
  }

  private isReloadState(action: WeaponActionType): boolean {
    return (
      action === 'reload_tac' ||
      action === 'reload_empty' ||
      action === 'shell_start' ||
      action === 'shell_insert' ||
      action === 'shell_end'
    );
  }

  private startWeaponAction(action: WeaponActionType, duration: number): void {
    this.weaponAction = action;
    this.actionDuration = Math.max(0.05, duration);
    this.actionTimer = this.actionDuration;
    this.ammoCommitted = false;
    this.foleyFired.clear();
  }

  private cancelReloadSafely(): void {
    const rt = this.weapons[this.activeSlot];
    if (this.weaponAction === 'reload_empty' && this.ammoCommitted) {
      // Player seated the new mag before interrupting, just needs to rack bolt next time!
      rt.needsChamber = true;
    }
    if (this.isReloadState(this.weaponAction)) {
      this.weaponAction = 'idle';
      this.actionTimer = 0;
      this.ammoCommitted = false;
    }
  }

  public switchSlot(slot: WeaponSlot): void {
    if (this.phase !== 'playing') return;
    if (slot === this.activeSlot && !this.pendingSwitchSlot) return;
    if (this.pendingSwitchSlot === slot) return;

    this.cancelReloadSafely();
    this.isAds = false;
    this.burstRemaining = 0;
    this.pendingSwitchSlot = slot;
    const def = this.activeWeaponDef();
    this.audio.playWeaponFoley('holster');
    this.startWeaponAction('holster', def.holsterTime);
    this.emitHud();
  }

  public reload(): void {
    if (this.phase !== 'playing' || !this.playerAlive) return;
    if (this.isReloadState(this.weaponAction) || this.weaponAction === 'holster' || this.weaponAction === 'draw') {
      return;
    }
    const rt = this.weapons[this.activeSlot];
    const def = WEAPONS[rt.id];
    if (def.slot === 'melee') return;
    if (rt.mag >= def.magSize || rt.reserve <= 0) return;

    this.isAds = false;
    this.burstRemaining = 0;

    if (def.shellByShell) {
      this.startWeaponAction('shell_start', 0.24);
      this.audio.playWeaponFoley('mag_out');
    } else if (rt.mag === 0) {
      this.startWeaponAction('reload_empty', def.emptyReloadTime);
      this.audio.playWeaponFoley('mag_out');
    } else {
      this.startWeaponAction('reload_tac', def.reloadTime);
      this.audio.playWeaponFoley('mag_out');
    }
    this.emitHud();
  }

  public throwGrenade(): void {
    if (this.phase !== 'playing' || !this.playerAlive || this.grenades <= 0) return;
    this.grenades -= 1;
    const mesh = createGrenadeModel();
    this.camera.getWorldDirection(_dir);
    const pos = this.camera.position.clone().addScaledVector(_dir, 0.85);
    pos.y -= 0.1;
    mesh.position.copy(pos);
    this.fxLayer.add(mesh);

    const vel = _dir.clone().multiplyScalar(17.5);
    vel.y += 4.2;

    this.grenadeEntities.push({
      mesh,
      pos,
      vel,
      fuse: 2.15,
      ownerIsPlayer: true,
    });
    this.audio.playWeaponFoley('draw');
    this.emitHud();
  }

  public quickMelee(): void {
    if (this.phase !== 'playing' || !this.playerAlive) return;
    if (this.quickMeleeCooldown > 0 || this.weaponAction === 'melee') return;

    this.cancelReloadSafely();
    this.isAds = false;
    this.burstRemaining = 0;
    this.pendingSwitchSlot = null;
    this.quickMeleeCooldown = 0.52;

    if (this.activeSlot !== 'melee') {
      this.quickMeleeReturnSlot = this.activeSlot;
      this.activeSlot = 'melee';
      this.mountViewModel(this.weapons.melee.id);
    } else {
      this.quickMeleeReturnSlot = null;
    }

    this.startWeaponAction('melee', 0.34);
    this.audio.playQuickMelee();
    this.cameraShake = Math.min(0.42, this.cameraShake + 0.14);

    // Subtle forward melee lunge
    this.camera.getWorldDirection(_dir);
    _v1.set(_dir.x, 0, _dir.z);
    if (_v1.lengthSq() > 0.01) {
      _v1.normalize();
      this.moveWithCollision(this.playerPos, _v1.x * 0.42, _v1.z * 0.42, PLAYER_RADIUS);
    }

    const targetMeshes: THREE.Object3D[] = [];
    if (this.config.mode === 'deathmatch') {
      for (const b of this.bots) {
        if (b.alive) targetMeshes.push(...b.rig.hitMeshes);
      }
    } else {
      for (const z of this.zombies) {
        if (!z.dying) targetMeshes.push(...z.rig.hitMeshes);
      }
    }

    this.raycaster.set(this.camera.position, _dir);
    this.raycaster.far = 3.1;
    const hits = this.raycaster.intersectObjects(targetMeshes, false);
    if (hits.length > 0) {
      const hit = hits[0];
      const entityId = hit.object.userData?.entityId as string | undefined;
      if (entityId) {
        const isHead = hit.object.userData?.hitZone === 'head';
        const killed = this.applyDamageToEntity(entityId, isHead ? 135 : 95, isHead, 'Combat Knife', 'player', this.playerPos, hit.point);
        this.hitMarker = killed ? 'kill' : isHead ? 'headshot' : 'hit';
        this.hitMarkerTimer = killed ? 0.28 : 0.16;
        if (killed) this.audio.playKillChime();
        else this.audio.playHitMarker(isHead);
        this.spawnImpactParticles(hit.point, 0xb91c1c, 6);
      }
    }
    this.emitHud();
  }

  private activeWeaponDef() {
    return WEAPONS[this.weapons[this.activeSlot].id];
  }

  private activeFireMode(): FireMode {
    const rt = this.weapons[this.activeSlot];
    const def = WEAPONS[rt.id];
    return def.fireModes[rt.fireModeIndex % def.fireModes.length] ?? 'semi';
  }

  private loadMap(mapId: MapId): void {
    if (this.map) {
      this.scene.remove(this.map.group);
    }
    this.clearFx();
    this.map = buildMap(mapId, this.texLib, this.isSoftwareGl, this.vsPbr, this.shadowMapSize);
    this.scene.add(this.map.group);
    this.scene.background = this.map.skyTexture;
    this.scene.fog = new THREE.FogExp2(this.map.fogColor, this.map.fogDensity);

    // Match reflection probe & viewmodel sun/bounce lights to active map
    const envTex = mapId === 'dust_outpost' && this.desertEnvTex ? this.desertEnvTex : this.studioEnvTex;
    this.scene.environment = envTex;
    this.viewScene.environment = envTex;

    // Retint drifting atmospheric dust / sand / industrial embers to match map biome
    if (this.ambientDustMat) {
      if (mapId === 'dust_outpost') {
        this.ambientDustMat.color.setHex(0xffe0aa);
        this.ambientDustMat.opacity = 0.42;
        this.ambientDustMat.size = 0.14;
      } else if (mapId === 'night_foundry') {
        this.ambientDustMat.color.setHex(0xffb86b);
        this.ambientDustMat.opacity = 0.36;
        this.ambientDustMat.size = 0.11;
      } else {
        this.ambientDustMat.color.setHex(0xe8eef4);
        this.ambientDustMat.opacity = 0.3;
        this.ambientDustMat.size = 0.1;
      }
    }

    if (this.map.sunDir) {
      this.viewSun.position.copy(this.map.sunDir).multiplyScalar(3.5);
    } else {
      this.viewSun.position.set(1.5, 2.5, 1.2);
    }
    this.viewSun.color.setHex(this.map.sunColor ?? 0xfff0d4);
    this.viewSun.intensity = this.map.isIndoor ? 1.85 : 3.05;
    this.viewHemi.color.setHex(this.map.hemiSkyColor ?? 0xc5dcf2);
    this.viewHemi.groundColor.setHex(this.map.hemiGroundColor ?? 0xb8966b);
    this.viewHemi.intensity = this.map.isIndoor ? 0.85 : 0.72;

    // Rebuild interactive 3D supply pickups inside the arena
    while (this.pickupLayer.children.length > 0) {
      this.pickupLayer.remove(this.pickupLayer.children[0]);
    }
    this.pickups = this.map.pickupSpawns.map((sp) => {
      const rig = createSupplyPickupModel(sp.type);
      rig.root.position.copy(sp.pos);
      this.pickupLayer.add(rig.root);
      return {
        pos: sp.pos.clone(),
        type: sp.type,
        rig,
        active: true,
        respawnTimer: 0,
      };
    });
  }

  private mountViewModel(weaponId: WeaponId): void {
    if (this.viewRig) {
      this.weaponPivot.remove(this.viewRig.root);
    }
    this.viewRig = createWeaponViewModel(weaponId, this.vsPbr, this.scopeRenderTarget.texture);
    this.weaponPivot.add(this.viewRig.root);
    this.barrelHeat = 0;
    this.recoilShotIndex = 0;
  }

  private clearEntities(): void {
    this.bots.forEach((b) => this.entityLayer.remove(b.rig.root));
    this.zombies.forEach((z) => this.entityLayer.remove(z.rig.root));
    this.bots = [];
    this.zombies = [];
  }

  private clearFx(): void {
    this.tracers.forEach((t) => this.fxLayer.remove(t.line));
    this.particles.forEach((p) => this.fxLayer.remove(p.mesh));
    this.smokes.forEach((s) => this.fxLayer.remove(s.mesh));
    this.embers.forEach((e) => {
      this.fxLayer.remove(e.mesh);
      (e.mesh.material as THREE.Material).dispose();
    });
    this.shells.forEach((sh) => this.fxLayer.remove(sh.mesh));
    this.decals.forEach((d) => this.decalLayer.remove(d));
    this.grenadeEntities.forEach((g) => this.fxLayer.remove(g.mesh));
    this.explosions.forEach((ex) => {
      this.fxLayer.remove(ex.mesh, ex.core, ex.light);
    });
    this.tracers = [];
    this.particles = [];
    this.smokes = [];
    this.embers = [];
    this.shells = [];
    this.decals = [];
    this.grenadeEntities = [];
    this.explosions = [];
  }

  private pickSafeSpawn(excludePositions: THREE.Vector3[]): THREE.Vector3 {
    const spawns = this.map?.spawnPoints ?? [new THREE.Vector3(0, 0, 0)];
    let best = spawns[0];
    let bestMinDist = -1;
    for (const sp of spawns) {
      let minD = 999;
      for (const ex of excludePositions) {
        const d = sp.distanceTo(ex);
        if (d < minD) minD = d;
      }
      const jitter = Math.random() * 4;
      if (minD + jitter > bestMinDist) {
        bestMinDist = minD + jitter;
        best = sp;
      }
    }
    return best.clone();
  }

  private spawnPlayer(): void {
    const avoid = [
      ...this.bots.filter((b) => b.alive).map((b) => b.pos),
      ...this.zombies.filter((z) => !z.dying).map((z) => z.pos),
    ];
    const sp = this.config.mode === 'zombie' ? new THREE.Vector3(0, 0, 2.5) : this.pickSafeSpawn(avoid);
    this.playerPos.copy(sp);
    this.playerVelY = 0;
    this.playerGrounded = true;
    this.playerHealth = this.playerMaxHealth;
    this.playerArmor = this.playerMaxArmor;
    this.playerStamina = 100;
    this.playerAlive = true;
    this.playerDeathTime = 0;
    this.playerDeathLanded = false;
    this.playerDeathPendingEnd = false;
    this.playerDeathRoll = 0;
    this.playerDeathEyeY = PLAYER_HEIGHT;
    this.playerSpawnShield = 1.6;
    this.playerYaw = Math.atan2(-sp.x, -sp.z) + Math.PI;
    this.playerPitch = 0;
    this.wasCrouched = false;
    this.wasSliding = false;
    this.moveCamBobX = 0;
    this.moveCamBobY = 0;
    this.moveCamPitch = 0;
    this.moveCamRoll = 0;
    this.strafeCamRoll = 0;
    this.stanceCamPitch = 0;
    this.stanceCamRoll = 0;
    this.slideCamRoll = 0;
    this.airCamPitch = 0;
    this.airCamRoll = 0;
    this.camera.position.set(sp.x, PLAYER_HEIGHT, sp.z);
    this.camera.rotation.set(0, this.playerYaw, 0, 'YXZ');
  }

  private spawnBots(count: number): void {
    const diff = BOT_DIFFICULTY[this.config.difficulty];
    const accentColors = [0xef4444, 0xf97316, 0x38bdf8, 0xeab308, 0x22c55e, 0xa855f7, 0xec4899, 0x14b8a6, 0xf43f5e];
    const weaponLabels = ['M4A1', 'AKM', 'MP5K', 'M4 Shotgun', 'M9'];

    for (let i = 0; i < count; i++) {
      const id = `bot_${i}`;
      const rig = createBotModel(id, accentColors[i % accentColors.length], this.texLib.contactShadow, this.vsPbr);
      const sp = this.pickSafeSpawn([this.playerPos, ...this.bots.map((b) => b.pos)]);
      rig.root.position.copy(sp);
      this.entityLayer.add(rig.root);

      this.bots.push({
        id,
        name: BOT_NAMES[i % BOT_NAMES.length],
        rig,
        pos: sp,
        yaw: Math.random() * Math.PI * 2,
        hp: diff.health,
        maxHp: diff.health,
        alive: true,
        respawnTimer: 0,
        kills: 0,
        deaths: 0,
        headshots: 0,
        waypoint: this.pickRandomWaypoint(),
        waypointTimer: 2 + Math.random() * 4,
        fireCooldown: 0.4 + Math.random() * 0.5,
        reactionTimer: diff.reactionSec,
        lastTargetId: null,
        strafeDir: Math.random() < 0.5 ? -1 : 1,
        strafeTimer: 1.5,
        flashTimer: 0,
        deathTimer: 0,
        deathElapsed: 0,
        deathDuration: 1.65,
        deathFallDir: 1,
        deathRollTarget: 0,
        deathHitHead: false,
        deathHitDirX: 0,
        deathHitDirZ: 1,
        deathLanded: false,
        walkPhase: Math.random() * 6,
        spawnShield: 1.2,
        weaponLabel: weaponLabels[i % weaponLabels.length],
        recoilKick: 0,
        hitFlinch: 0,
        hitFlinchHead: 0,
        hitFlashTimer: 0,
        strafeTilt: 0,
        hitDirLocalX: 0,
        hitDirLocalZ: -1,
        lastHitZone: 'torso',
        injuredSide: 0,
        phaseOffset: Math.random() * Math.PI * 2,
      });
    }
  }

  private startZombieWave(waveNum: number): void {
    this.wave = waveNum;
    const diff = ZOMBIE_DIFFICULTY[this.config.difficulty];
    this.zombiesToSpawnInWave = Math.round((5 + waveNum * 3) * (diff.spawnRateMult > 1.2 ? 1.15 : 1));
    this.zombieSpawnTimer = 0.6;
    this.waveBanner = this.settings.lang === 'ar' ? `الموجة ${waveNum}` : `Wave ${waveNum}`;
    this.waveBannerTimer = 2.6;
    this.audio.playWaveHorn();

    if (waveNum > 1) {
      this.playerHealth = Math.min(this.playerMaxHealth, this.playerHealth + 35);
      this.playerArmor = Math.min(this.playerMaxArmor, this.playerArmor + 25);
      this.grenades = Math.min(5, this.grenades + 1);
      const pDef = WEAPONS[this.weapons.primary.id];
      const sDef = WEAPONS[this.weapons.secondary.id];
      this.weapons.primary.reserve = Math.min(pDef.reserveAmmo, this.weapons.primary.reserve + pDef.magSize * 2);
      this.weapons.secondary.reserve = Math.min(sDef.reserveAmmo, this.weapons.secondary.reserve + sDef.magSize * 2);
    }
  }

  private spawnOneZombie(): void {
    if (!this.map) return;
    const diff = ZOMBIE_DIFFICULTY[this.config.difficulty];
    let variant: ZombieVariant = 'walker';
    const r = Math.random();
    if (this.wave >= 3 && r < Math.min(0.22, 0.08 + this.wave * 0.02)) {
      variant = 'brute';
    } else if (this.wave >= 2 && r < 0.45) {
      variant = 'runner';
    }

    const id = `zombie_${performance.now()}_${Math.floor(Math.random() * 1000)}`;
    const rig = createZombieModel(id, variant, this.texLib.contactShadow, this.vsPbr);
    const spList = this.map.zombieSpawns;
    const candidates = spList.filter((s) => s.distanceTo(this.playerPos) > 10);
    const sp = (candidates.length ? candidates[Math.floor(Math.random() * candidates.length)] : spList[0]).clone();
    sp.x += (Math.random() - 0.5) * 2.2;
    sp.z += (Math.random() - 0.5) * 2.2;
    rig.root.position.copy(sp);
    this.entityLayer.add(rig.root);

    const baseHp = variant === 'brute' ? 210 : variant === 'runner' ? 62 : 90;
    const maxHp = Math.round((baseHp + (this.wave - 1) * 16) * diff.hpMult);
    const baseSpeed = variant === 'brute' ? 2.6 : variant === 'runner' ? 5.1 : 3.25;
    const speed = (baseSpeed + Math.min(1.6, (this.wave - 1) * 0.14)) * diff.speedMult;
    const damage = Math.round((variant === 'brute' ? 26 : variant === 'runner' ? 12 : 16) * diff.damageMult);

    this.zombies.push({
      id,
      variant,
      rig,
      pos: sp,
      yaw: 0,
      hp: maxHp,
      maxHp,
      speed,
      damage,
      attackCooldown: 0.4,
      groanTimer: 2 + Math.random() * 5,
      walkPhase: Math.random() * 6,
      hitFlash: 0,
      hitFlinch: 0,
      attackSwipe: 0,
      dying: false,
      deathTimer: 0,
      deathElapsed: 0,
      deathDuration: 1.4,
      deathFallDir: 1,
      deathRollTarget: 0,
      deathHitDirX: 0,
      deathHitDirZ: 1,
      deathLanded: false,
    });
  }

  private pickRandomWaypoint(): THREE.Vector3 {
    const wps = this.map?.waypoints ?? [new THREE.Vector3(0, 0, 0)];
    return wps[Math.floor(Math.random() * wps.length)].clone();
  }

  private showNotice(text: string): void {
    this.notice = text;
    this.noticeTimer = 2.6;
  }

  private pushKillFeed(entry: Omit<KillFeedEntry, 'id' | 'timestamp'>): void {
    this.killFeed.unshift({
      ...entry,
      id: this.nextFeedId++,
      timestamp: performance.now(),
    });
    if (this.killFeed.length > 5) {
      this.killFeed.length = 5;
    }
  }

  private scheduleNext(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush?.();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.ALREADY_SIGNALED;
        if (state === gl.UNSIGNALED) {
          this.timeoutId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.timeoutId = window.setTimeout(this.tick, 120);
        }
      };
      this.timeoutId = window.setTimeout(poll, 5);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private tick = () => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (this.phase === 'menu' || this.phase === 'results') {
      this.updateMenuCamera(dt);
    } else if (this.phase === 'playing') {
      this.updateGame(dt);
    }

    this.renderer.setRenderTarget(null);
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    if (this.weaponPivot.visible) {
      // Render live magnified 3D PIP lens texture BEFORE drawing weapon viewmodel!
      if (
        this.phase === 'playing' &&
        this.playerAlive &&
        this.activeWeaponDef().opticType === 'scope' &&
        this.adsBlend > 0.05 &&
        this.viewRig?.scopeLensMat
      ) {
        const def = this.activeWeaponDef();
        const zoomLevels = def.zoomLevels ?? [24, 12];
        const targetZoomFov = zoomLevels[this.scopeZoomIndex % zoomLevels.length] ?? 24;
        this.scopeCamera.position.copy(this.camera.position);
        this.scopeCamera.quaternion.copy(this.camera.quaternion);
        if (Math.abs(this.scopeCamera.fov - targetZoomFov) > 0.05) {
          this.scopeCamera.fov = targetZoomFov;
          this.scopeCamera.updateProjectionMatrix();
        }
        const lensU = this.viewRig.scopeLensMat.uniforms;
        lensU.uAdsBlend.value = this.adsBlend;
        lensU.uZoomFactor.value = this.scopeZoomIndex === 1 ? 8.0 : 4.0;
        lensU.uShadowOffset.value.set(
          THREE.MathUtils.clamp(this.swayLagX * 5.2, -0.45, 0.45),
          THREE.MathUtils.clamp(-this.swayLagY * 5.2 - this.recoilKickZ * 2.5, -0.45, 0.45),
        );

        this.renderer.setRenderTarget(this.scopeRenderTarget);
        this.renderer.clear();
        this.renderer.render(this.scene, this.scopeCamera);
        this.renderer.setRenderTarget(null);
      }

      this.renderer.clearDepth();
      this.renderer.render(this.viewScene, this.viewCamera);
    }
    this.scheduleNext();
  };

  private initAmbientDust(): void {
    const count = 85;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 58;
      positions[i * 3 + 1] = 0.4 + Math.random() * 11.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 58;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xe8eef4,
      size: 0.11,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    this.ambientDust = pts;
    this.ambientDustMat = mat;
    this.scene.add(pts);
  }

  private updateAmbientDust(dt: number): void {
    if (!this.ambientDust) return;
    this.ambientDustPhase += dt;
    const windX = this.map?.id === 'dust_outpost' ? 1.8 : 0.45;
    const driftY = this.map?.id === 'night_foundry' ? 0.35 : -0.18;
    const attr = this.ambientDust.geometry.attributes.position as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    for (let i = 0; i < attr.count; i++) {
      const idx = i * 3;
      arr[idx] += (windX + Math.sin(this.ambientDustPhase * 0.7 + i) * 0.25) * dt;
      arr[idx + 1] += driftY * dt;
      arr[idx + 2] += Math.cos(this.ambientDustPhase * 0.5 + i * 0.7) * 0.22 * dt;
      if (arr[idx] > 29) arr[idx] = -29;
      if (arr[idx] < -29) arr[idx] = 29;
      if (arr[idx + 1] < 0.3) arr[idx + 1] = 11.5;
      if (arr[idx + 1] > 11.8) arr[idx + 1] = 0.4;
      if (arr[idx + 2] > 29) arr[idx + 2] = -29;
      if (arr[idx + 2] < -29) arr[idx + 2] = 29;
    }
    attr.needsUpdate = true;
  }

  private updateMenuCamera(dt: number): void {
    if (!this.map) return;
    this.updateAmbientDust(dt);
    this.menuOrbitAngle += dt * 0.14;
    const t = this.map.orbitTarget;
    const r = this.map.orbitRadius;
    const h = this.map.orbitHeight + Math.sin(this.menuOrbitAngle * 1.4) * 1.6;
    this.camera.position.set(t.x + Math.cos(this.menuOrbitAngle) * r, h, t.z + Math.sin(this.menuOrbitAngle) * r);
    this.camera.lookAt(t);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 60, 4, dt);
    this.camera.updateProjectionMatrix();

    if (this.phase === 'menu' && this.gearPreviewActive && this.viewRig) {
      this.gearPreviewTime += dt;
      this.weaponPivot.visible = true;
      // Showcase both strong gloved hands, knuckles, dive watch & sleeve camo cleanly
      const swayX = Math.sin(this.gearPreviewTime * 1.15) * 0.014;
      const swayY = Math.cos(this.gearPreviewTime * 1.6) * 0.008;
      this.weaponPivot.position.set(0.11 + swayX, 0.06 + swayY, 0.06);
      this.weaponPivot.rotation.set(
        0.16 + Math.sin(this.gearPreviewTime * 0.9) * 0.06,
        -0.42 + Math.sin(this.gearPreviewTime * 0.75) * 0.22,
        -0.14 + Math.cos(this.gearPreviewTime * 0.85) * 0.05,
      );
      this.viewRig.root.position.copy(this.viewRig.hipOffset);
      this.viewRig.root.rotation.set(0, 0, 0);
    }
  }

  private updateGame(dt: number): void {
    this.matchTime += dt;
    this.updateAmbientDust(dt);
    if (this.noticeTimer > 0) {
      this.noticeTimer -= dt;
      if (this.noticeTimer <= 0) this.notice = null;
    }
    if (this.waveBannerTimer > 0) {
      this.waveBannerTimer -= dt;
      if (this.waveBannerTimer <= 0) this.waveBanner = null;
    }
    if (this.hitMarkerTimer > 0) {
      this.hitMarkerTimer -= dt;
      if (this.hitMarkerTimer <= 0) this.hitMarker = 'none';
    }
    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.4);
    this.damageIndicatorAlpha = Math.max(0, this.damageIndicatorAlpha - dt * 0.75);
    if (this.quickMeleeCooldown > 0) this.quickMeleeCooldown = Math.max(0, this.quickMeleeCooldown - dt);
    this.cameraShake = Math.max(0, this.cameraShake - dt * 2.6);

    this.updatePlayer(dt);
    this.updatePickups(dt);
    this.updateWeaponView(dt);
    this.updateGrenades(dt);
    this.updateFx(dt);

    if (this.config.mode === 'deathmatch') {
      this.updateBots(dt);
      this.checkDeathmatchEnd();
    } else {
      this.updateZombieMode(dt);
    }

    const now = performance.now();
    this.killFeed = this.killFeed.filter((k) => now - k.timestamp < 5500);

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.06) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private triggerFoleyOnce(tag: string, condition: boolean, foley: Parameters<SoundEngine['playWeaponFoley']>[0]): void {
    if (condition && !this.foleyFired.has(tag)) {
      this.foleyFired.add(tag);
      this.audio.playWeaponFoley(foley);
    }
  }

  private commitMagAmmo(): void {
    if (this.ammoCommitted) return;
    this.ammoCommitted = true;
    const rt = this.weapons[this.activeSlot];
    const def = WEAPONS[rt.id];
    const need = def.magSize - rt.mag;
    const load = Math.min(need, rt.reserve);
    rt.mag += load;
    rt.reserve -= load;
    this.emitHud();
  }

  private updatePlayer(dt: number): void {
    if (!this.playerAlive) {
      // Multi-phase realistic ground fall animation + heavy thud screen shake
      this.playerDeathTime += dt;
      const t = this.playerDeathTime;

      let targetEye = this.playerDeathEyeY;
      let targetRoll = this.playerDeathRoll;
      let targetPitch = this.playerDeathPitch;
      let targetYaw = this.playerDeathYawBase;
      let bounceY = 0;

      if (t < 0.24) {
        // Phase 1: sharp fatal shock jolt, head snaps back, knees start giving out
        const k = t / 0.24;
        const ease = k * k;
        targetEye = THREE.MathUtils.lerp(this.playerDeathEyeY, PLAYER_HEIGHT * 0.72, ease);
        targetRoll = this.playerDeathDir * 0.26 * ease;
        targetPitch = this.playerDeathPitch + 0.24 * Math.sin(k * Math.PI * 0.75);
        targetYaw = this.playerDeathYawBase + this.playerDeathYawTwist * ease * 0.6;
      } else if (t < 0.82) {
        // Phase 2: gravity collapse sideways down to ground level (0.24m)
        const k = (t - 0.24) / 0.58;
        const accel = k * k * (1.25 - 0.25 * k);
        targetEye = THREE.MathUtils.lerp(PLAYER_HEIGHT * 0.72, 0.24, Math.min(1, accel));
        targetRoll = THREE.MathUtils.lerp(this.playerDeathDir * 0.26, this.playerDeathDir * 1.28, k);
        targetPitch = THREE.MathUtils.lerp(this.playerDeathPitch + 0.18, 0.08, k);
        targetYaw = this.playerDeathYawBase + this.playerDeathYawTwist * (0.6 + 0.4 * k);
      } else {
        // Phase 3: heavy ground impact thud, bounce & sideways settle
        if (!this.playerDeathLanded) {
          this.playerDeathLanded = true;
          this.cameraShake = Math.max(this.cameraShake, 0.78);
          this.spawnSmokePuff(
            new THREE.Vector3(this.playerPos.x, 0.14, this.playerPos.z),
            0.95,
            0.9,
          );
          this.spawnImpactParticles(
            new THREE.Vector3(this.playerPos.x, 0.08, this.playerPos.z),
            0xc8ad82,
            8,
            3.6,
          );
        }
        const st = Math.min(1, (t - 0.82) / 0.36);
        bounceY = Math.sin(st * Math.PI) * 0.085 * (1 - st);
        targetEye = 0.22 + bounceY;
        targetRoll = THREE.MathUtils.lerp(this.playerDeathDir * 1.28, this.playerDeathDir * 1.38, st);
        targetPitch = THREE.MathUtils.lerp(0.08, 0.03, st);
        targetYaw = this.playerDeathYawBase + this.playerDeathYawTwist;
      }

      const shakeAmt = this.cameraShake;
      const sx = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt * 0.14 : 0;
      const sy = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt * 0.12 : 0;
      const sRoll = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt * 0.09 : 0;
      // Subtle micro-drift along ground as body collapses away from hit
      const driftK = Math.min(1, t / 0.7);
      const driftX = -Math.sin(this.playerDeathYawBase) * 0.18 * (1 - driftK);
      const driftZ = -Math.cos(this.playerDeathYawBase) * 0.18 * (1 - driftK);

      this.camera.position.set(
        this.playerPos.x + sx + driftX * 0.15,
        Math.max(0.18, this.playerPos.y + targetEye + sy),
        this.playerPos.z + driftZ * 0.15,
      );
      this.camera.rotation.set(targetPitch, targetYaw, targetRoll + sRoll, 'YXZ');

      if (this.config.mode === 'deathmatch') {
        this.playerRespawnTimer -= dt;
        if (this.playerRespawnTimer <= 0) {
          this.spawnPlayer();
        }
      } else if (this.playerDeathPendingEnd && t >= 1.35) {
        this.playerDeathPendingEnd = false;
        this.finishMatch(false);
      }
      return;
    }

    if (this.playerSpawnShield > 0) {
      this.playerSpawnShield -= dt;
    }

    const rt = this.weapons[this.activeSlot];
    const def = WEAPONS[rt.id];
    const fireMode = this.activeFireMode();

    let inputX = this.touchMoveX;
    let inputZ = -this.touchMoveY;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inputZ += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inputZ -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inputX += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inputX -= 1;

    this.strafeInput = THREE.MathUtils.clamp(inputX, -1, 1);
    const moving = inputX * inputX + inputZ * inputZ > 0.01;
    this.isMovingNow = moving;

    const crouchHeld = this.keys.has('ControlLeft');
    const crouchedNow = this.isCrouching || crouchHeld;
    const touchAutoSprint = this.touchMoveY < -0.82 && inputZ > 0.82;
    const shiftHeld = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

    // Hold-breath when scoped with Shift
    if (this.isAds && def.opticType === 'scope' && shiftHeld && this.playerStamina > 6) {
      this.holdBreath = true;
      this.playerStamina = Math.max(0, this.playerStamina - dt * 15);
      if (!this.wasHoldBreath) {
        this.audio.playWeaponFoley('hold_breath');
      }
    } else {
      this.holdBreath = false;
    }
    this.wasHoldBreath = this.holdBreath;

    const wantSprint =
      ((this.settings.autoSprint && inputZ > 0.35) || shiftHeld || touchAutoSprint) &&
      inputZ > 0 &&
      !this.isAds &&
      !this.isFiring &&
      !crouchedNow &&
      this.slideTimer <= 0 &&
      !this.isReloadState(this.weaponAction) &&
      this.playerStamina > 5;

    if (wantSprint && moving) {
      this.sprintDuration += dt;
      this.playerStamina = Math.max(0, this.playerStamina - dt * 22);
    } else {
      if (this.wasSprinting && !wantSprint) {
        this.sprintToFireTimer = Math.max(this.sprintToFireTimer, def.sprintToFireTime);
      }
      this.sprintDuration = 0;
      if (!this.holdBreath) {
        this.playerStamina = Math.min(100, this.playerStamina + dt * 18);
      }
    }
    this.wasSprinting = wantSprint && moving;
    if (this.sprintToFireTimer > 0) this.sprintToFireTimer = Math.max(0, this.sprintToFireTimer - dt);

    const isTacSprint = wantSprint && moving && this.sprintDuration > 1.05;

    // Update Slide / Crouch / Stand movement speed & eye height
    _forward.set(-Math.sin(this.playerYaw), 0, -Math.cos(this.playerYaw));
    _right.set(Math.cos(this.playerYaw), 0, -Math.sin(this.playerYaw));
    _v1.set(0, 0, 0);

    if (this.slideTimer > 0) {
      this.slideTimer = Math.max(0, this.slideTimer - dt);
      const slideSpeed = THREE.MathUtils.lerp(4.4, 11.4, this.slideTimer / 0.62) * def.moveSpeedMult;
      this.moveWithCollision(this.playerPos, this.slideDir.x * slideSpeed * dt, this.slideDir.z * slideSpeed * dt, PLAYER_RADIUS);
      if (this.slideTimer <= 0) {
        this.isCrouching = true;
      }
    } else {
      const speedMult = this.isAds
        ? crouchedNow
          ? 0.44
          : 0.58
        : isTacSprint
          ? 1.52
          : wantSprint
            ? 1.38
            : crouchedNow
              ? 0.58
              : 1.0;
      const baseSpeed = 6.9 * def.moveSpeedMult * speedMult;
      if (moving) {
        _v1.addScaledVector(_forward, inputZ).addScaledVector(_right, inputX).normalize();
      }
      this.moveWithCollision(this.playerPos, _v1.x * baseSpeed * dt, _v1.z * baseSpeed * dt, PLAYER_RADIUS);
    }

    const wasGrounded = this.playerGrounded;
    const prevVelY = this.playerVelY;
    this.playerVelY -= GRAVITY * dt;
    this.playerPos.y += this.playerVelY * dt;
    if (this.playerPos.y <= 0) {
      this.playerPos.y = 0;
      this.playerVelY = 0;
      this.playerGrounded = true;
      if (!wasGrounded && prevVelY < -3.0) {
        const fallImpact = THREE.MathUtils.clamp((-prevVelY - 2.2) / 10.5, 0.25, 1.0);
        this.landDip = Math.min(0.42, -prevVelY * 0.036);
        this.airCamPitch -= 0.068 + fallImpact * 0.095;
        this.airCamRoll += (Math.random() > 0.5 ? 1 : -1) * (0.042 + fallImpact * 0.075);
        this.cameraShake = Math.min(0.85, this.cameraShake + 0.34 + fallImpact * 0.42);
        this.audio.playFootstep(true);
      }
    }
    this.landDip = THREE.MathUtils.damp(this.landDip, 0, 10.0, dt);

    // Derive authoritative MovementPose
    if (!this.playerGrounded) {
      this.movementPose = this.playerVelY > 0.6 ? 'jump' : 'fall';
    } else if (this.slideTimer > 0) {
      this.movementPose = 'slide';
    } else if (crouchedNow) {
      this.movementPose = moving ? 'crouch_walk' : 'crouch';
    } else if (isTacSprint) {
      this.movementPose = 'tac_sprint';
    } else if (wantSprint && moving) {
      this.movementPose = 'sprint';
    } else if (moving) {
      this.movementPose = 'walk';
    } else {
      this.movementPose = 'stand';
    }

    // Crouch / sit & lean / slide transition jolts (supports both KeyC toggle & ControlLeft hold)
    const isSlidingNow = this.slideTimer > 0;
    if (isSlidingNow && !this.wasSliding) {
      this.stanceCamPitch += 0.088;
      this.stanceCamRoll -= 0.095;
      this.landDip = Math.max(this.landDip, 0.13);
      this.cameraShake = Math.min(0.72, this.cameraShake + 0.42);
    } else if (!isSlidingNow && this.wasSliding) {
      this.stanceCamPitch -= 0.048;
      this.stanceCamRoll += 0.056;
      this.cameraShake = Math.min(0.55, this.cameraShake + 0.24);
    }
    if (isSlidingNow) {
      // Gritty floor vibration while sliding
      this.cameraShake = Math.max(this.cameraShake, 0.16 + (this.slideTimer / 0.62) * 0.16);
    }
    if (!isSlidingNow && crouchedNow !== this.wasCrouched && this.playerGrounded) {
      if (crouchedNow) {
        // Sitting / crouching down: strong forward bow, shoulder shift, body settle
        this.stanceCamPitch -= 0.072;
        this.stanceCamRoll += 0.054;
        this.landDip = Math.max(this.landDip, 0.095);
        this.cameraShake = Math.min(0.58, this.cameraShake + 0.28);
      } else {
        // Standing back up: knee-drive upward kick & shoulder rebalance
        this.stanceCamPitch += 0.058;
        this.stanceCamRoll -= 0.044;
        this.landDip = Math.min(this.landDip, -0.052);
        this.cameraShake = Math.min(0.52, this.cameraShake + 0.22);
      }
    }
    this.wasCrouched = crouchedNow;
    this.wasSliding = isSlidingNow;

    const targetEye = isSlidingNow ? PLAYER_SLIDE_HEIGHT : crouchedNow ? PLAYER_CROUCH_HEIGHT : PLAYER_HEIGHT;
    this.currentEyeHeight = THREE.MathUtils.damp(this.currentEyeHeight, targetEye, 11.5, dt);

    // Subtle mid-air falling tilt & wind tremor
    let targetAirPitch = 0;
    if (!this.playerGrounded) {
      if (this.playerVelY < -3.2) {
        const fallRatio = THREE.MathUtils.clamp((-this.playerVelY - 3.2) / 14, 0, 1);
        targetAirPitch = -fallRatio * 0.068;
        this.cameraShake = Math.max(this.cameraShake, fallRatio * 0.16);
      } else if (this.playerVelY > 1.2) {
        targetAirPitch = 0.036;
      }
    }

    const adsMotionScale = THREE.MathUtils.lerp(1.0, this.holdBreath ? 0.18 : 0.34, this.adsBlend);
    let targetBobX = 0;
    let targetBobY = 0;
    let targetMovePitch = 0;
    let targetMoveRoll = 0;

    if (moving && this.playerGrounded && !isSlidingNow) {
      const bobRate = isTacSprint ? 15.2 : wantSprint ? 13.5 : crouchedNow ? 6.8 : 9.2;
      this.weaponBobPhase += dt * bobRate;
      const ampY = (isTacSprint ? 0.125 : wantSprint ? 0.098 : crouchedNow ? 0.052 : 0.068) * adsMotionScale;
      const ampX = (isTacSprint ? 0.082 : wantSprint ? 0.064 : crouchedNow ? 0.036 : 0.046) * adsMotionScale;
      const ampRoll = (isTacSprint ? 0.048 : wantSprint ? 0.036 : crouchedNow ? 0.022 : 0.028) * adsMotionScale;
      const ampPitch = (isTacSprint ? 0.03 : wantSprint ? 0.024 : crouchedNow ? 0.013 : 0.018) * adsMotionScale;

      targetBobY = Math.sin(this.weaponBobPhase * 2) * ampY;
      targetBobX = Math.cos(this.weaponBobPhase) * ampX;
      targetMoveRoll = Math.cos(this.weaponBobPhase) * ampRoll;
      targetMovePitch = Math.sin(this.weaponBobPhase * 2 - 0.55) * ampPitch - inputZ * (wantSprint ? 0.024 : 0.012) * adsMotionScale;

      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.audio.playFootstep(wantSprint);
        this.stepTimer = isTacSprint ? 0.25 : wantSprint ? 0.3 : crouchedNow ? 0.56 : 0.44;
        // Pronounced footstep impact jolt synced directly to step audio
        const stepShake = (isTacSprint ? 0.26 : wantSprint ? 0.2 : crouchedNow ? 0.095 : 0.135) * adsMotionScale;
        this.cameraShake = Math.min(0.68, this.cameraShake + stepShake);
        this.moveCamPitch -= (isTacSprint ? 0.028 : wantSprint ? 0.02 : crouchedNow ? 0.01 : 0.014) * adsMotionScale;
        this.moveCamRoll += (Math.sin(this.weaponBobPhase) >= 0 ? 1 : -1) * (isTacSprint ? 0.022 : 0.012) * adsMotionScale;
      }
    } else {
      this.weaponBobPhase = THREE.MathUtils.damp(this.weaponBobPhase, 0, 6, dt);
      // Natural subtle breathing sway when standing still (calmed during hold-breath)
      const breathScale = this.holdBreath ? 0 : (crouchedNow ? 0.75 : 1.0) * adsMotionScale;
      targetBobY = Math.sin(this.idleTime * 1.65) * 0.01 * breathScale;
      targetMovePitch = Math.sin(this.idleTime * 1.65 - 0.4) * 0.0048 * breathScale;
    }

    const strafeRollTarget = -inputX * (isTacSprint ? 0.068 : wantSprint ? 0.056 : crouchedNow ? 0.042 : 0.046) * adsMotionScale;
    const slideCamRollTarget = isSlidingNow ? -0.145 : 0;

    this.moveCamBobX = THREE.MathUtils.damp(this.moveCamBobX, targetBobX, 13, dt);
    this.moveCamBobY = THREE.MathUtils.damp(this.moveCamBobY, targetBobY, 14, dt);
    this.moveCamPitch = THREE.MathUtils.damp(this.moveCamPitch, targetMovePitch, 10, dt);
    this.moveCamRoll = THREE.MathUtils.damp(this.moveCamRoll, targetMoveRoll, 10, dt);
    this.strafeCamRoll = THREE.MathUtils.damp(this.strafeCamRoll, strafeRollTarget, 8.5, dt);
    this.slideCamRoll = THREE.MathUtils.damp(this.slideCamRoll, slideCamRollTarget, isSlidingNow ? 11 : 9, dt);
    this.stanceCamPitch = THREE.MathUtils.damp(this.stanceCamPitch, 0, 7.2, dt);
    this.stanceCamRoll = THREE.MathUtils.damp(this.stanceCamRoll, 0, 7.2, dt);
    this.airCamPitch = THREE.MathUtils.damp(this.airCamPitch, targetAirPitch, this.playerGrounded ? 8.2 : 5.5, dt);
    this.airCamRoll = THREE.MathUtils.damp(this.airCamRoll, 0, 7.5, dt);

    // ADS transition smoothness driven by per-weapon adsTime
    const adsBlocked =
      this.isReloadState(this.weaponAction) ||
      this.weaponAction === 'holster' ||
      this.weaponAction === 'draw' ||
      this.weaponAction === 'melee';
    const wantAds = this.isAds && !adsBlocked;
    const adsRate = 1 / Math.max(0.08, def.adsTime);
    if (wantAds) {
      this.adsBlend = Math.min(1, this.adsBlend + dt * adsRate);
    } else {
      this.adsBlend = Math.max(0, this.adsBlend - dt * adsRate * 1.15);
    }

    // Recoil spring & pattern reset recovery
    this.recoilPitchKick = THREE.MathUtils.damp(this.recoilPitchKick, 0, 12, dt);
    this.reloadCamPitch = THREE.MathUtils.damp(this.reloadCamPitch, 0, 13, dt);
    this.reloadCamRoll = THREE.MathUtils.damp(this.reloadCamRoll, 0, 11, dt);
    this.reloadCamYaw = THREE.MathUtils.damp(this.reloadCamYaw, 0, 12, dt);
    if (this.recoilResetTimer > 0) {
      this.recoilResetTimer -= dt;
      if (this.recoilResetTimer <= 0) this.recoilShotIndex = 0;
    }
    this.barrelHeat = Math.max(0, this.barrelHeat - dt * 1.8);

    // Multi-axis organic camera shake applied in camera-local right/up axes
    const shakeAmt = this.cameraShake * THREE.MathUtils.lerp(1.0, 0.42, this.adsBlend);
    const tShake = this.idleTime * 58;
    const shakeRight = shakeAmt > 0 ? (Math.sin(tShake * 1.13) * 0.65 + (Math.random() - 0.5) * 0.7) * shakeAmt * 0.11 : 0;
    const shakeY = shakeAmt > 0 ? (Math.cos(tShake * 1.37) * 0.65 + (Math.random() - 0.5) * 0.7) * shakeAmt * 0.11 : 0;
    const shakePitch = shakeAmt > 0 ? Math.sin(tShake * 1.51) * shakeAmt * 0.04 : 0;
    const shakeRoll = shakeAmt > 0 ? Math.cos(tShake * 1.07) * shakeAmt * 0.052 : 0;
    const localLateral = this.moveCamBobX + shakeRight;

    this.camera.position.set(
      this.playerPos.x + _right.x * localLateral,
      this.playerPos.y + this.currentEyeHeight - this.landDip + this.moveCamBobY + shakeY,
      this.playerPos.z + _right.z * localLateral,
    );
    this.camera.rotation.set(
      this.playerPitch + this.recoilPitchKick + this.reloadCamPitch + this.moveCamPitch + this.stanceCamPitch + this.airCamPitch + shakePitch,
      this.playerYaw + this.reloadCamYaw,
      this.slideCamRoll + this.reloadCamRoll + this.moveCamRoll + this.strafeCamRoll + this.stanceCamRoll + this.airCamRoll + shakeRoll,
      'YXZ',
    );

    const defForBody = this.activeWeaponDef();
    updateFirstPersonBody(this.firstPersonBody, {
      pos: this.playerPos,
      yaw: this.playerYaw,
      pitch: this.playerPitch,
      eyeHeight: this.currentEyeHeight,
      standingEyeHeight: PLAYER_HEIGHT,
      pose: this.movementPose,
      horizSpeed: moving ? (wantSprint ? 9.4 : 6.4) : 0,
      walkPhase: this.weaponBobPhase,
      grounded: this.playerGrounded,
      alive: this.playerAlive,
      scoped: defForBody.opticType === 'scope' && this.adsBlend > 0.65,
      adsBlend: this.adsBlend,
    });

    // Main camera FOV scales smoothly with ADS (keep Arctic Wolf world slightly zoomed while PIP lens holds full zoom!)
    const effectiveAdsFov = def.opticType === 'scope' ? 54 : def.adsFov;
    const baseWorldFov = isTacSprint ? this.settings.fov + 7 : wantSprint ? this.settings.fov + 5 : this.settings.fov;
    const targetFov = THREE.MathUtils.lerp(baseWorldFov, effectiveAdsFov, this.adsBlend);
    if (Math.abs(this.camera.fov - targetFov) > 0.04) {
      this.camera.fov = targetFov;
      this.camera.updateProjectionMatrix();
    }

    const crouchSpreadScale = crouchedNow ? 0.72 : 1.0;
    const targetSpread =
      (THREE.MathUtils.lerp(def.spreadHip, def.spreadAds, this.adsBlend) * crouchSpreadScale) +
      (moving && this.adsBlend < 0.5 ? 0.012 : 0) +
      (!this.playerGrounded ? 0.028 : 0);
    this.currentSpread = THREE.MathUtils.damp(this.currentSpread, targetSpread, 11, dt);

    // Priority Weapon Action Timeline & Foley Sync
    if (this.weaponAction !== 'idle') {
      this.actionTimer -= dt;
      const p = 1 - Math.max(0, this.actionTimer) / Math.max(0.05, this.actionDuration);

      if (this.weaponAction === 'reload_tac' || this.weaponAction === 'reload_empty') {
        const isEmpty = this.weaponAction === 'reload_empty';
        if (!this.foleyFired.has('mag_in') && p >= def.magCommitFraction) {
          this.reloadCamPitch += 0.008;
          this.reloadCamRoll += 0.007;
          this.cameraShake = Math.min(0.18, this.cameraShake + 0.032);
        }
        this.triggerFoleyOnce('mag_in', p >= def.magCommitFraction, 'mag_in');
        if (p >= def.magCommitFraction) {
          this.commitMagAmmo();
        }
        const pullAt = isEmpty ? 0.7 : 0.72;
        const releaseAt = isEmpty ? 0.82 : 0.84;
        if (!this.foleyFired.has('bolt_pull') && p >= pullAt) {
          this.reloadCamPitch += 0.011;
          this.reloadCamRoll += 0.013;
          this.reloadCamYaw -= 0.006;
          this.cameraShake = Math.min(0.2, this.cameraShake + 0.044);
        }
        this.triggerFoleyOnce('bolt_pull', p >= pullAt, 'bolt_pull');
        if (!this.foleyFired.has('bolt_release') && p >= releaseAt) {
          this.reloadCamPitch -= 0.014;
          this.reloadCamRoll -= 0.009;
          this.cameraShake = Math.min(0.2, this.cameraShake + 0.048);
        }
        this.triggerFoleyOnce('bolt_release', p >= releaseAt, 'bolt_release');

        // Subtle continuous hand-pull micro-vibration while racking the action
        if (p >= 0.66 && p <= 0.84) {
          const env = Math.sin(((p - 0.66) / 0.18) * Math.PI);
          this.reloadCamRoll += Math.sin(this.idleTime * 42) * 0.0014 * env;
          this.reloadCamPitch += Math.cos(this.idleTime * 48) * 0.0011 * env;
        }
      } else if (this.weaponAction === 'chamber') {
        if (def.id === 'arctic_wolf') {
          if (!this.foleyFired.has('bolt_lift') && p >= 0.06) {
            this.reloadCamRoll += 0.008;
            this.reloadCamPitch += 0.005;
          }
          this.triggerFoleyOnce('bolt_lift', p >= 0.06, 'bolt_lift');
          if (!this.foleyFired.has('bolt_pull') && p >= 0.25) {
            this.reloadCamPitch += 0.01;
            this.reloadCamRoll += 0.01;
            this.cameraShake = Math.min(0.18, this.cameraShake + 0.036);
          }
          this.triggerFoleyOnce('bolt_pull', p >= 0.25, 'bolt_pull');
          if (!this.foleyFired.has('bolt_release') && p >= 0.65) {
            this.reloadCamPitch -= 0.01;
            this.reloadCamRoll -= 0.007;
            this.cameraShake = Math.min(0.18, this.cameraShake + 0.036);
          }
          this.triggerFoleyOnce('bolt_release', p >= 0.65, 'bolt_release');
        } else if (def.id === 'm4_shotgun') {
          if (!this.foleyFired.has('pump_back') && p >= 0.14) {
            this.reloadCamPitch += 0.009;
            this.reloadCamRoll += 0.008;
            this.cameraShake = Math.min(0.2, this.cameraShake + 0.04);
          }
          this.triggerFoleyOnce('pump_back', p >= 0.14, 'pump_back');
          if (!this.foleyFired.has('pump_fwd') && p >= 0.58) {
            this.reloadCamPitch -= 0.012;
            this.cameraShake = Math.min(0.2, this.cameraShake + 0.045);
          }
          this.triggerFoleyOnce('pump_fwd', p >= 0.58, 'pump_fwd');
        }
      } else if (this.weaponAction === 'shell_insert') {
        if (!this.foleyFired.has('shell_insert') && p >= 0.48) {
          this.reloadCamPitch += 0.005;
          this.reloadCamRoll += 0.004;
        }
        this.triggerFoleyOnce('shell_insert', p >= 0.48, 'shell_insert');
        if (p >= def.magCommitFraction && !this.ammoCommitted) {
          this.ammoCommitted = true;
          if (rt.mag < def.magSize && rt.reserve > 0) {
            rt.mag += 1;
            rt.reserve -= 1;
            this.emitHud();
          }
        }
      } else if (this.weaponAction === 'shell_end') {
        if (!this.foleyFired.has('pump_back') && p >= 0.15) {
          this.reloadCamPitch += 0.009;
          this.reloadCamRoll += 0.007;
          this.cameraShake = Math.min(0.2, this.cameraShake + 0.038);
        }
        this.triggerFoleyOnce('pump_back', p >= 0.15, 'pump_back');
        if (!this.foleyFired.has('pump_fwd') && p >= 0.62) {
          this.reloadCamPitch -= 0.011;
          this.cameraShake = Math.min(0.2, this.cameraShake + 0.042);
        }
        this.triggerFoleyOnce('pump_fwd', p >= 0.62, 'pump_fwd');
      }

      if (this.actionTimer <= 0) {
        const finished = this.weaponAction;
        if (finished === 'holster' && this.pendingSwitchSlot) {
          this.activeSlot = this.pendingSwitchSlot;
          this.pendingSwitchSlot = null;
          this.mountViewModel(this.weapons[this.activeSlot].id);
          const nextDef = this.activeWeaponDef();
          this.fireCooldown = 0.06;
          this.audio.playWeaponFoley('draw');
          this.startWeaponAction('draw', nextDef.drawTime);
          this.emitHud();
        } else if (finished === 'reload_empty') {
          this.commitMagAmmo();
          rt.needsChamber = false;
          this.weaponAction = 'idle';
          this.emitHud();
        } else if (finished === 'reload_tac') {
          this.commitMagAmmo();
          this.weaponAction = 'idle';
          this.emitHud();
        } else if (finished === 'chamber') {
          rt.needsChamber = false;
          this.weaponAction = 'idle';
        } else if (finished === 'shell_start') {
          if (rt.mag < def.magSize && rt.reserve > 0) {
            this.startWeaponAction('shell_insert', def.reloadTime);
          } else {
            this.startWeaponAction('shell_end', 0.34);
          }
        } else if (finished === 'shell_insert') {
          if (rt.mag < def.magSize && rt.reserve > 0) {
            this.startWeaponAction('shell_insert', def.reloadTime);
          } else {
            this.startWeaponAction('shell_end', 0.38);
          }
        } else if (finished === 'melee' && this.quickMeleeReturnSlot) {
          this.activeSlot = this.quickMeleeReturnSlot;
          this.quickMeleeReturnSlot = null;
          this.mountViewModel(this.weapons[this.activeSlot].id);
          const nextDef = this.activeWeaponDef();
          this.audio.playWeaponFoley('draw');
          this.startWeaponAction('draw', nextDef.drawTime * 0.72);
          this.emitHud();
        } else {
          this.weaponAction = 'idle';
        }
      }
    }

    if (this.fireCooldown > 0) this.fireCooldown -= dt;

    // Shotgun shell loading can be interrupted anytime by pulling trigger if shell is in tube!
    const canInterruptShellLoad =
      def.shellByShell &&
      rt.mag > 0 &&
      (this.weaponAction === 'shell_start' || this.weaponAction === 'shell_insert');

    const actionAllowsFire =
      this.weaponAction === 'idle' ||
      this.weaponAction === 'fire' ||
      this.weaponAction === 'inspect' ||
      this.weaponAction === 'selector' ||
      canInterruptShellLoad;

    const wantBurstShot = this.burstRemaining > 0;
    const triggerReady = wantBurstShot || (this.isFiring && (!this.semiLocked || fireMode === 'auto'));

    if (triggerReady && actionAllowsFire && this.fireCooldown <= 0 && this.sprintToFireTimer <= 0) {
      if (canInterruptShellLoad) {
        this.weaponAction = 'idle';
        rt.needsChamber = false;
      }
      if (rt.needsChamber && def.slot !== 'melee') {
        rt.needsChamber = false;
        this.startWeaponAction('chamber', def.chamberTime ?? 0.55);
      } else {
        this.firePlayerWeapon();
        if (wantBurstShot) {
          this.burstRemaining -= 1;
          if (rt.mag <= 0) this.burstRemaining = 0;
        } else if (fireMode === 'burst') {
          this.burstRemaining = Math.max(0, (def.burstCount ?? 3) - 1);
          this.semiLocked = true;
        } else if (fireMode === 'semi') {
          this.semiLocked = true;
        }
      }
    }
  }

  private spawnShellCasing(): void {
    if (!this.viewRig) return;
    if (this.shells.length >= MAX_SHELLS) {
      const old = this.shells.shift()!;
      this.fxLayer.remove(old.mesh);
    }
    const isShotgun = this.activeWeaponDef().id === 'm4_shotgun';
    const m = new THREE.Mesh(
      isShotgun ? this.shotgunShellGeo : this.shellGeo,
      isShotgun ? this.shotgunShellMat : this.shellMat,
    );
    const portWorld = this.viewRig.ejectPort.clone();
    portWorld.add(this.viewRig.root.position);
    this.camera.localToWorld(portWorld);
    m.position.copy(portWorld);

    _right.set(Math.cos(this.playerYaw), 0, -Math.sin(this.playerYaw));
    const vel = _right
      .clone()
      .multiplyScalar(2.4 + Math.random() * 1.4)
      .add(new THREE.Vector3(0, 1.9 + Math.random() * 1.1, 0));
    this.fxLayer.add(m);
    this.shells.push({
      mesh: m,
      vel,
      spin: new THREE.Vector3(14 + Math.random() * 12, 10 + Math.random() * 10, 12),
      life: 2.0,
    });
  }

  private spawnEmberGlow(
    point: THREE.Vector3,
    normal: THREE.Vector3,
    startScale: number,
    maxLife: number,
  ): void {
    const mat = new THREE.MeshBasicMaterial({
      map: this.texLib.emberGlow,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const m = new THREE.Mesh(this.emberGeo, mat);
    m.position.copy(point).addScaledVector(normal, 0.022);
    m.quaternion.setFromUnitVectors(_zAxis, normal);
    m.scale.setScalar(startScale);
    this.fxLayer.add(m);
    this.embers.push({ mesh: m, life: maxLife, maxLife, startScale });
  }

  private spawnBulletDecal(
    point: THREE.Vector3,
    faceNormal: THREE.Vector3 | undefined,
    obj: THREE.Object3D,
    surface: SurfaceType = 'stone',
    scaleMult = 1.0,
  ): void {
    if (!faceNormal) return;
    if (this.decals.length >= MAX_DECALS) {
      const old = this.decals.shift()!;
      this.decalLayer.remove(old);
    }
    _normal.copy(faceNormal).transformDirection(obj.matrixWorld).normalize();
    const mat = surface === 'metal' ? this.decalMetalMat : surface === 'wood' ? this.decalWoodMat : this.decalMat;
    const decal = new THREE.Mesh(this.decalGeo, mat);
    const sz = (0.85 + Math.random() * 0.45) * scaleMult;
    decal.scale.setScalar(sz);
    decal.position.copy(point).addScaledVector(_normal, 0.015);
    decal.quaternion.setFromUnitVectors(_zAxis, _normal);
    decal.rotateZ(Math.random() * Math.PI * 2);
    this.decalLayer.add(decal);
    this.decals.push(decal);

    // Hot cooling ember glow inside fresh gunfire mark on walls/floors
    const emberLife = surface === 'metal' ? 0.55 + Math.random() * 0.3 : 0.38 + Math.random() * 0.28;
    const emberScale = (surface === 'metal' ? 0.72 : 0.54) * scaleMult;
    this.spawnEmberGlow(point, _normal, emberScale, emberLife);
  }

  private spawnSurfaceImpact(
    point: THREE.Vector3,
    surface: SurfaceType,
    faceNormal?: THREE.Vector3,
    obj?: THREE.Object3D,
  ): void {
    const nrm = new THREE.Vector3(0, 1, 0);
    if (faceNormal && obj) {
      nrm.copy(faceNormal).transformDirection(obj.matrixWorld).normalize();
    }
    if (surface === 'sand') {
      this.spawnDirectionalDebris(point, nrm, 0xd8b888, 7, 4.6, 0.85);
      this.spawnSmokePuff(point.clone().addScaledVector(nrm, 0.08), 0.78, 0.85);
    } else if (surface === 'wood') {
      this.spawnDirectionalDebris(point, nrm, 0xb8844c, 8, 6.2, 0.75);
      this.spawnSmokePuff(point.clone().addScaledVector(nrm, 0.06), 0.45, 0.55);
    } else if (surface === 'metal') {
      this.spawnDirectionalDebris(point, nrm, 0xffd166, 11, 10.5, 0.55);
      this.spawnSmokePuff(point.clone().addScaledVector(nrm, 0.06), 0.34, 0.42);
    } else {
      this.spawnDirectionalDebris(point, nrm, 0xd4d0c8, 8, 5.6, 0.8);
      this.spawnDirectionalDebris(point, nrm, 0xffa94d, 3, 7.2, 0.35); // hot stone spark flecks
      this.spawnSmokePuff(point.clone().addScaledVector(nrm, 0.08), 0.58, 0.72);
    }
  }

  private getParticleMat(color: number): THREE.MeshBasicMaterial {
    let mat = this.particleMatCache.get(color);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color });
      this.particleMatCache.set(color, mat);
    }
    return mat;
  }

  private spawnDirectionalDebris(
    point: THREE.Vector3,
    normal: THREE.Vector3,
    color: number,
    count: number,
    speed: number,
    spread = 0.7,
  ): void {
    const mat = this.getParticleMat(color);
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.sparkGeo, mat);
      m.position.copy(point).addScaledVector(normal, 0.04);
      m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      m.scale.set(0.75 + Math.random() * 0.7, 0.55 + Math.random() * 0.75, 0.7 + Math.random() * 0.6);
      this.fxLayer.add(m);
      const vel = normal
        .clone()
        .multiplyScalar(speed * (0.45 + Math.random() * 0.7))
        .add(
          new THREE.Vector3(
            (Math.random() - 0.5) * speed * spread * 2,
            (Math.random() * 0.75 + 0.15) * speed * spread,
            (Math.random() - 0.5) * speed * spread * 2,
          ),
        );
      this.particles.push({ mesh: m, vel, life: 0.28 + Math.random() * 0.32, maxLife: 0.6, gravity: 15.5 });
    }
  }

  private firePlayerWeapon(): void {
    const rt = this.weapons[this.activeSlot];
    const def = WEAPONS[rt.id];

    if (def.slot !== 'melee' && rt.mag <= 0) {
      this.audio.playWeaponFoley('dry_fire');
      this.triggerPull = 1.0;
      this.burstRemaining = 0;
      this.fireCooldown = 0.24;
      this.reload();
      return;
    }

    if (def.slot !== 'melee') {
      rt.mag -= 1;
      this.shotsFired += 1;
      this.barrelHeat += 1.0;
      // Delay brass shell ejection on manual bolt/pump weapons until cycle starts (or eject on semi/auto immediately)
      if (!def.chamberTime) {
        this.spawnShellCasing();
      }
      this.startWeaponAction('fire', Math.min(0.14, 0.9 / def.fireRate));
    } else {
      this.startWeaponAction('melee', 0.28);
    }

    this.fireCooldown = 1 / def.fireRate;
    const isIndoor = Boolean(this.map?.isIndoor);
    this.audio.playShot(def.id, 1, isIndoor);
    this.triggerPull = 1.0;

    // 3-Layer Recoil + Learnable Pattern Progression
    const pat = def.recoilPattern;
    const step = pat[this.recoilShotIndex % pat.length] ?? [0, 1];
    this.recoilShotIndex += 1;
    this.recoilResetTimer = 0.34;

    const adsRecoilMult = THREE.MathUtils.lerp(1.0, 0.78, this.adsBlend);
    const yawKick = (step[0] * def.recoilYaw + (Math.random() - 0.5) * def.recoilYaw * 0.45) * adsRecoilMult;
    const pitchKick = step[1] * def.recoilPitch * (0.9 + Math.random() * 0.2) * adsRecoilMult;

    this.recoilPitchKick = Math.min(0.14, this.recoilPitchKick + pitchKick);
    this.playerYaw -= yawKick;

    this.recoilKickZ = def.slot === 'melee' ? 0 : 0.088;
    this.weaponRecoilPitch = def.slot === 'melee' ? 0 : Math.min(0.16, this.weaponRecoilPitch + pitchKick * 1.9);
    this.weaponRecoilRoll = def.slot === 'melee' ? 0 : (Math.random() - 0.5) * 0.14;

    if (def.slot !== 'melee') {
      this.muzzleFlashTimer = 0.052;
      this.muzzleLight.intensity = def.id === 'mp5k' ? 1.4 : 4.4;
      if (this.viewRig) {
        this.viewRig.muzzleFlash.visible = true;
        this.viewRig.muzzleFlash.rotation.z = Math.random() * Math.PI * 2;
        const jitterS = (def.id === 'm4_shotgun' ? 1.38 : def.id === 'mp5k' ? 0.65 : 0.95) * (0.85 + Math.random() * 0.35);
        this.viewRig.muzzleFlash.scale.setScalar(jitterS);
      }

      // Muzzle smoke + sustained-fire heat haze
      this.camera.getWorldDirection(_dir);
      _rayStart.copy(this.camera.position).addScaledVector(_dir, 0.75);
      _rayStart.y -= 0.09;
      if (this.barrelHeat >= 5) {
        this.spawnSmokePuff(_rayStart, 0.18, 0.38);
      }
    }

    this.cameraShake = Math.min(
      0.45,
      this.cameraShake + (def.id === 'm4_shotgun' || def.id === 'arctic_wolf' ? 0.22 : 0.055),
    );

    const targetMeshes: THREE.Object3D[] = [];
    if (this.config.mode === 'deathmatch') {
      for (const b of this.bots) {
        if (b.alive) targetMeshes.push(...b.rig.hitMeshes);
      }
    } else {
      for (const z of this.zombies) {
        if (!z.dying) targetMeshes.push(...z.rig.hitMeshes);
      }
    }
    if (this.map) {
      targetMeshes.push(...this.map.bulletMeshes);
    }

    const spread = THREE.MathUtils.lerp(this.currentSpread, def.spreadAds, this.adsBlend);
    let anyHit = false;
    let anyHead = false;
    let anyKill = false;

    for (let p = 0; p < def.pellets; p++) {
      this.camera.getWorldDirection(_dir);
      if (spread > 0) {
        _dir.x += (Math.random() - 0.5) * spread * 2;
        _dir.y += (Math.random() - 0.5) * spread * 2;
        _dir.z += (Math.random() - 0.5) * spread * 2;
        _dir.normalize();
      }

      if (def.bulletDrop && def.bulletDrop > 0 && def.slot !== 'melee') {
        // Stepped ballistic arc with gravity bullet drop for sniper rifle
        const speed = 260;
        const stepDist = 35;
        const dtStep = stepDist / speed;
        const segPos = this.camera.position.clone();
        const segVel = _dir.clone().multiplyScalar(speed);
        let hitFound = false;

        for (let s = 0; s < 6; s++) {
          const stepDir = segVel.clone().normalize();
          this.raycaster.set(segPos, stepDir);
          this.raycaster.far = stepDist;
          const hits = this.raycaster.intersectObjects(targetMeshes, false);

          if (hits.length > 0) {
            const hit = hits[0];
            if (s === 0) {
              _rayStart.copy(segPos).addScaledVector(stepDir, 0.5);
              _rayStart.y -= 0.08;
            } else {
              _rayStart.copy(segPos);
            }
            this.spawnTracer(_rayStart, hit.point, 0xfff0b3);
            const entityId = hit.object.userData?.entityId as string | undefined;
            const hitZone = hit.object.userData?.hitZone as 'head' | 'body' | undefined;
            if (entityId) {
              anyHit = true;
              const isHead = hitZone === 'head';
              if (isHead) anyHead = true;
              const dmg = Math.round(def.damage * (isHead ? def.headshotMult : 1));
              if (this.applyDamageToEntity(entityId, dmg, isHead, def.name, 'player', this.playerPos, hit.point)) anyKill = true;
              this.spawnImpactParticles(hit.point, isHead ? 0xf59e0b : 0xb91c1c, isHead ? 8 : 6);
            } else {
              const surf = (hit.object.userData?.surface as SurfaceType | undefined) ?? 'stone';
              this.spawnBulletDecal(hit.point, hit.face?.normal, hit.object, surf, def.id === 'arctic_wolf' ? 1.38 : 1.0);
              this.spawnSurfaceImpact(hit.point, surf, hit.face?.normal, hit.object);
            }
            hitFound = true;
            break;
          }

          const nextPos = segPos.clone().addScaledVector(segVel, dtStep);
          _rayStart.copy(s === 0 ? segPos.clone().addScaledVector(stepDir, 0.55) : segPos);
          this.spawnTracer(_rayStart, nextPos, 0xfff0b3);
          segPos.copy(nextPos);
          segVel.y -= def.bulletDrop * dtStep;
        }
        void hitFound;
      } else {
        this.raycaster.set(this.camera.position, _dir);
        this.raycaster.far = def.range;
        const hits = this.raycaster.intersectObjects(targetMeshes, false);

        if (hits.length > 0) {
          const hit = hits[0];
          if (def.slot !== 'melee') {
            _rayStart.copy(this.camera.position).addScaledVector(_dir, 0.5);
            _rayStart.y -= 0.08;
            this.spawnTracer(_rayStart, hit.point, 0xffe29a);
          }

          const entityId = hit.object.userData?.entityId as string | undefined;
          const hitZone = hit.object.userData?.hitZone as 'head' | 'body' | undefined;

          if (entityId) {
            anyHit = true;
            const isHead = hitZone === 'head';
            if (isHead) anyHead = true;
            const dmg = Math.round(def.damage * (isHead ? def.headshotMult : 1));
            const killed = this.applyDamageToEntity(entityId, dmg, isHead, def.name, 'player', this.playerPos, hit.point);
            if (killed) anyKill = true;
            this.spawnImpactParticles(hit.point, isHead ? 0xf59e0b : 0xb91c1c, isHead ? 7 : 5);
          } else if (def.slot !== 'melee') {
            const surf = (hit.object.userData?.surface as SurfaceType | undefined) ?? 'stone';
            const decalScale = def.id === 'm4_shotgun' ? 0.85 : def.id === 'deagle' ? 1.25 : 1.0;
            this.spawnBulletDecal(hit.point, hit.face?.normal, hit.object, surf, decalScale);
            this.spawnSurfaceImpact(hit.point, surf, hit.face?.normal, hit.object);
          }
        } else if (def.slot !== 'melee') {
          _rayStart.copy(this.camera.position).addScaledVector(_dir, 0.5);
          _rayStart.y -= 0.08;
          _rayEnd.copy(this.camera.position).addScaledVector(_dir, Math.min(def.range, 65));
          this.spawnTracer(_rayStart, _rayEnd, 0xffe29a);
        }
      }
    }

    if (anyHit) {
      this.shotsHit += 1;
      this.hitMarker = anyKill ? 'kill' : anyHead ? 'headshot' : 'hit';
      this.hitMarkerTimer = anyKill ? 0.28 : 0.16;
      if (anyKill) {
        this.audio.playKillChime();
      } else {
        this.audio.playHitMarker(anyHead);
      }
    }

    // Queue sniper bolt cycle or shotgun pump cycle when rounds remain!
    if (def.chamberTime && rt.mag > 0) {
      this.spawnShellCasing();
      this.startWeaponAction('chamber', def.chamberTime);
    } else if (def.slot !== 'melee' && rt.mag === 0 && rt.reserve > 0) {
      this.reload();
    }
    this.emitHud();
  }

  private updateHpBar(rig: ActorRig, hp: number, maxHp: number): void {
    if (!rig.hpBarBg || !rig.hpBarFill) return;
    const pct = Math.max(0, Math.min(1, hp / maxHp));
    rig.hpBarBg.visible = pct < 0.99 && pct > 0;
    if (rig.hpBarBg.visible) {
      rig.hpBarBg.lookAt(this.camera.position);
      rig.hpBarFill.scale.x = pct;
      rig.hpBarFill.position.x = -(1 - pct) * 0.33;
    }
  }

  private applyDamageToEntity(
    entityId: string,
    damage: number,
    headshot: boolean,
    weaponName: string,
    attackerId: string,
    attackerPos?: THREE.Vector3,
    hitPoint?: THREE.Vector3,
  ): boolean {
    if (this.config.mode === 'deathmatch') {
      const bot = this.bots.find((b) => b.id === entityId);
      if (!bot || !bot.alive || bot.spawnShield > 0) return false;
      bot.hp -= damage;
      bot.hitFlashTimer = 0.09;
      bot.hitFlinch = 1.0;
      if (headshot) bot.hitFlinchHead = 1.0;

      // Compute incoming bullet direction in bot local space (x = right, z = forward)
      const srcVec =
        attackerPos ??
        (attackerId === 'player'
          ? this.playerPos
          : this.bots.find((b) => b.id === attackerId)?.pos ?? this.playerPos);
      const wx = bot.pos.x - srcVec.x;
      const wz = bot.pos.z - srcVec.z;
      const wlen = Math.max(0.01, Math.hypot(wx, wz));
      const dirX = wx / wlen;
      const dirZ = wz / wlen;
      const sinY = Math.sin(bot.yaw);
      const cosY = Math.cos(bot.yaw);
      // Forward dot = dir · (sinY, cosY); Right dot = dir · (cosY, -sinY)
      bot.hitDirLocalZ = dirX * sinY + dirZ * cosY;
      bot.hitDirLocalX = dirX * cosY - dirZ * sinY;

      // Anatomical hit zone detection for realistic stagger & leg limping
      if (headshot) {
        bot.lastHitZone = 'head';
      } else if (hitPoint) {
        const localHitX = (hitPoint.x - bot.pos.x) * cosY - (hitPoint.z - bot.pos.z) * sinY;
        if (hitPoint.y < 0.88) {
          const isLeft = localHitX < 0;
          bot.lastHitZone = isLeft ? 'left_leg' : 'right_leg';
          bot.injuredSide = isLeft ? -1 : 1;
        } else if (Math.abs(localHitX) > 0.22) {
          bot.lastHitZone = 'arm';
        } else {
          bot.lastHitZone = 'torso';
        }
      } else {
        bot.lastHitZone = 'torso';
      }
      if (bot.hp <= 0) {
        bot.alive = false;
        bot.deaths += 1;
        bot.respawnTimer = 2.1;
        bot.deathElapsed = 0;
        bot.deathDuration = headshot ? 1.55 : 1.7;
        bot.deathTimer = bot.deathDuration;
        bot.deathHitHead = headshot;
        bot.deathLanded = false;
        const srcPos =
          attackerPos ??
          (attackerId === 'player'
            ? this.playerPos
            : this.bots.find((b) => b.id === attackerId)?.pos ?? this.playerPos);
        const kdx = bot.pos.x - srcPos.x;
        const kdz = bot.pos.z - srcPos.z;
        const klen = Math.max(0.01, Math.hypot(kdx, kdz));
        bot.deathHitDirX = kdx / klen;
        bot.deathHitDirZ = kdz / klen;
        // Convert world hit dir into bot facing to fall backward/forward naturally
        const fwdX = Math.sin(bot.yaw);
        const fwdZ = Math.cos(bot.yaw);
        const dot = bot.deathHitDirX * fwdX + bot.deathHitDirZ * fwdZ;
        bot.deathFallDir = dot >= -0.15 ? -1 : 1; // -1 falls backward, +1 falls forward
        bot.deathRollTarget = (Math.random() < 0.5 ? -1 : 1) * (0.28 + Math.random() * 0.24);
        if (bot.rig.hpBarBg) bot.rig.hpBarBg.visible = false;
        if (bot.rig.muzzleFlash) bot.rig.muzzleFlash.visible = false;
        let killerName = 'Unknown';
        const killerIsPlayer = attackerId === 'player';
        if (killerIsPlayer) {
          this.playerKills += 1;
          if (headshot) this.playerHeadshots += 1;
          killerName = 'You';
        } else {
          const kb = this.bots.find((b) => b.id === attackerId);
          if (kb) {
            kb.kills += 1;
            if (headshot) kb.headshots += 1;
            killerName = kb.name;
          }
        }
        this.pushKillFeed({
          killer: killerName,
          victim: bot.name,
          weapon: weaponName,
          headshot,
          killerIsPlayer,
          victimIsPlayer: false,
        });
        return true;
      }
      return false;
    }

    const z = this.zombies.find((item) => item.id === entityId);
    if (!z || z.dying) return false;
    z.hp -= damage;
    z.hitFlash = 0.1;
    z.hitFlinch = 1.0;
    if (z.hp <= 0) {
      z.dying = true;
      z.deathElapsed = 0;
      z.deathDuration = 1.4;
      z.deathTimer = z.deathDuration;
      z.deathLanded = false;
      const srcPos = attackerPos ?? this.playerPos;
      const kdx = z.pos.x - srcPos.x;
      const kdz = z.pos.z - srcPos.z;
      const klen = Math.max(0.01, Math.hypot(kdx, kdz));
      z.deathHitDirX = kdx / klen;
      z.deathHitDirZ = kdz / klen;
      z.deathFallDir = Math.random() < 0.72 ? -1 : 1;
      z.deathRollTarget = (Math.random() < 0.5 ? -1 : 1) * (0.25 + Math.random() * 0.25);
      if (z.rig.hpBarBg) z.rig.hpBarBg.visible = false;
      this.playerKills += 1;
      this.zombieKillsTotal += 1;
      if (headshot) this.playerHeadshots += 1;
      this.pushKillFeed({
        killer: 'You',
        victim: z.variant === 'brute' ? 'Brute' : z.variant === 'runner' ? 'Runner' : 'Infected',
        weapon: weaponName,
        headshot,
        killerIsPlayer: true,
        victimIsPlayer: false,
      });
      return true;
    }
    return false;
  }

  private damagePlayer(
    amount: number,
    attackerName: string,
    weaponName: string,
    attackerBot?: BotEntity,
    attackerPos?: THREE.Vector3,
  ): void {
    if (!this.playerAlive || this.playerSpawnShield > 0 || this.phase !== 'playing') return;

    let rem = amount;
    if (this.playerArmor > 0) {
      const absorb = Math.min(this.playerArmor, rem * 0.45);
      this.playerArmor -= absorb;
      rem -= absorb;
    }
    this.playerHealth -= rem;
    this.damageFlash = Math.min(1, this.damageFlash + 0.55);
    const srcPos = attackerBot?.pos ?? attackerPos;
    if (srcPos) {
      this.damageIndicatorAngle = computeDamageIndicatorAngle(
        this.playerPos.x,
        this.playerPos.z,
        this.playerYaw,
        srcPos.x,
        srcPos.z,
      );
      this.damageIndicatorAlpha = 1.0;
    }
    this.cameraShake = Math.min(0.48, this.cameraShake + 0.18);
    this.audio.playHurt();

    if (this.playerHealth <= 0) {
      this.playerHealth = 0;
      this.playerAlive = false;
      this.playerDeaths += 1;
      this.isFiring = false;
      this.isAds = false;
      this.playerDeathTime = 0;
      this.playerDeathDir = Math.random() < 0.5 ? -1 : 1;
      this.playerDeathLanded = false;
      this.playerDeathEyeY = this.currentEyeHeight;
      this.playerDeathRoll = 0;
      this.playerDeathPitch = this.playerPitch;
      this.playerDeathYawBase = this.playerYaw;
      this.playerDeathYawTwist = (Math.random() < 0.5 ? -1 : 1) * (0.28 + Math.random() * 0.3);
      this.damageFlash = 1.0;
      this.cameraShake = 0.92;

      if (attackerBot) attackerBot.kills += 1;
      this.pushKillFeed({
        killer: attackerName,
        victim: 'You',
        weapon: weaponName,
        headshot: false,
        killerIsPlayer: false,
        victimIsPlayer: true,
      });

      if (this.config.mode === 'deathmatch') {
        this.playerRespawnTimer = 2.85;
      } else {
        this.playerDeathPendingEnd = true;
      }
      this.emitHud();
    }
  }

  private updateWeaponView(dt: number): void {
    if (!this.viewRig) return;
    const rt = this.weapons[this.activeSlot];
    const def = WEAPONS[rt.id];

    // Keep weapon briefly visible during player death collapse so it drops realistically out of grip
    const showDeathDrop = !this.playerAlive && this.playerDeathTime < 0.65 && this.phase === 'playing';
    this.weaponPivot.visible = (this.playerAlive || showDeathDrop) && this.phase === 'playing';

    if (showDeathDrop) {
      const k = Math.min(1, this.playerDeathTime / 0.65);
      const drop = k * k;
      this.viewRig.root.position.y = THREE.MathUtils.damp(this.viewRig.root.position.y, this.viewRig.hipOffset.y - drop * 0.36, 10, dt);
      this.viewRig.root.rotation.x = THREE.MathUtils.damp(this.viewRig.root.rotation.x, -drop * 0.85, 10, dt);
      this.viewRig.root.rotation.z = THREE.MathUtils.damp(this.viewRig.root.rotation.z, this.playerDeathDir * drop * 0.95, 10, dt);
      return;
    }

    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      if (this.muzzleFlashTimer <= 0) {
        this.viewRig.muzzleFlash.visible = false;
        this.muzzleLight.intensity = 0;
      }
    }

    this.idleTime += dt;
    this.recoilKickZ = THREE.MathUtils.damp(this.recoilKickZ, 0, 14, dt);
    this.weaponRecoilPitch = THREE.MathUtils.damp(this.weaponRecoilPitch, 0, 13, dt);
    this.weaponRecoilRoll = THREE.MathUtils.damp(this.weaponRecoilRoll, 0, 14, dt);
    this.triggerPull = THREE.MathUtils.damp(this.triggerPull, 0, 22, dt);

    // Subtle inertia lag reacting to camera yaw/pitch velocity
    let dYaw = this.playerYaw - this.prevYaw;
    if (dYaw > Math.PI) dYaw -= Math.PI * 2;
    if (dYaw < -Math.PI) dYaw += Math.PI * 2;
    const dPitch = this.playerPitch - this.prevPitch;
    this.prevYaw = this.playerYaw;
    this.prevPitch = this.playerPitch;
    const lagScale = this.isAds ? 0.14 : 0.48;
    this.swayLagX = THREE.MathUtils.damp(this.swayLagX, THREE.MathUtils.clamp(-dYaw * lagScale, -0.04, 0.04), 10, dt);
    this.swayLagY = THREE.MathUtils.damp(this.swayLagY, THREE.MathUtils.clamp(dPitch * lagScale, -0.03, 0.03), 10, dt);

    const actionProgress =
      this.weaponAction !== 'idle'
        ? Math.max(0, Math.min(1, 1 - this.actionTimer / Math.max(0.05, this.actionDuration)))
        : 0;

    applyWeaponAnimations(this.viewRig, {
      dt,
      weaponId: def.id,
      def,
      mag: rt.mag,
      action: this.weaponAction,
      actionProgress,
      adsBlend: this.adsBlend,
      fireMode: this.activeFireMode(),
      movementPose: this.movementPose,
      bobPhase: this.weaponBobPhase,
      isMoving: this.isMovingNow,
      strafeInput: this.strafeInput,
      landDip: this.landDip,
      swayLagX: this.swayLagX,
      swayLagY: this.swayLagY,
      recoilKickZ: this.recoilKickZ,
      recoilPitch: this.weaponRecoilPitch,
      recoilRoll: this.weaponRecoilRoll,
      triggerPull: this.triggerPull,
      holdBreath: this.holdBreath,
      idleTime: this.idleTime,
      scopeZoomIndex: this.scopeZoomIndex,
    });
  }

  private updateGrenades(dt: number): void {
    const colliders = this.map?.colliders ?? [];
    for (let i = this.grenadeEntities.length - 1; i >= 0; i--) {
      const g = this.grenadeEntities[i];
      g.fuse -= dt;
      g.vel.y -= GRAVITY * 0.85 * dt;

      const nx = g.pos.x + g.vel.x * dt;
      const nz = g.pos.z + g.vel.z * dt;
      const ny = g.pos.y + g.vel.y * dt;

      if (ny <= 0.12) {
        g.pos.y = 0.12;
        if (Math.abs(g.vel.y) > 1.5) this.audio.playBounce();
        g.vel.y = -g.vel.y * 0.42;
        g.vel.x *= 0.74;
        g.vel.z *= 0.74;
      } else {
        g.pos.y = ny;
      }

      if (this.collidesPoint(nx, g.pos.y, g.pos.z, 0.16, colliders)) {
        g.vel.x = -g.vel.x * 0.5;
        this.audio.playBounce();
      } else {
        g.pos.x = nx;
      }

      if (this.collidesPoint(g.pos.x, g.pos.y, nz, 0.16, colliders)) {
        g.vel.z = -g.vel.z * 0.5;
        this.audio.playBounce();
      } else {
        g.pos.z = nz;
      }

      g.mesh.position.copy(g.pos);
      g.mesh.rotation.x += dt * 7;
      g.mesh.rotation.z += dt * 5;

      if (g.fuse <= 0) {
        this.detonateGrenade(g);
        this.fxLayer.remove(g.mesh);
        this.grenadeEntities.splice(i, 1);
      }
    }
  }

  private detonateGrenade(g: GrenadeEntity): void {
    const blastRadius = 7.8;
    const distToPlayer = g.pos.distanceTo(this.playerPos);
    const volScale = Math.max(0.18, 1 - distToPlayer / 45);
    this.audio.playExplosion(volScale);

    // Jagged blast scorch crater decal grounded beneath explosion + hot cooling ember
    if (this.decals.length >= MAX_DECALS) {
      const old = this.decals.shift()!;
      this.decalLayer.remove(old);
    }
    const scorch = new THREE.Mesh(this.scorchGeo, this.scorchMat);
    scorch.rotation.x = -Math.PI / 2;
    scorch.rotation.z = Math.random() * Math.PI * 2;
    scorch.position.set(g.pos.x, 0.032, g.pos.z);
    this.decalLayer.add(scorch);
    this.decals.push(scorch);
    this.spawnEmberGlow(new THREE.Vector3(g.pos.x, 0.05, g.pos.z), new THREE.Vector3(0, 1, 0), 7.8, 1.85);

    // Project wall scorch decals onto nearby walls & cover surfaces for realistic fire damage
    const envMeshes = this.map?.bulletMeshes ?? [];
    if (envMeshes.length > 0) {
      const blastDirs = [
        new THREE.Vector3(1, 0, 0),
        new THREE.Vector3(-1, 0, 0),
        new THREE.Vector3(0, 0, 1),
        new THREE.Vector3(0, 0, -1),
        new THREE.Vector3(0.707, 0.15, 0.707).normalize(),
        new THREE.Vector3(-0.707, 0.15, -0.707).normalize(),
      ];
      const blastOrigin = new THREE.Vector3(g.pos.x, Math.max(0.55, g.pos.y + 0.35), g.pos.z);
      for (const bd of blastDirs) {
        this.raycaster.set(blastOrigin, bd);
        this.raycaster.far = 5.4;
        const wHits = this.raycaster.intersectObjects(envMeshes, false);
        if (wHits.length > 0 && wHits[0].face?.normal) {
          if (this.decals.length >= MAX_DECALS) {
            const old = this.decals.shift()!;
            this.decalLayer.remove(old);
          }
          _normal.copy(wHits[0].face.normal).transformDirection(wHits[0].object.matrixWorld).normalize();
          const ws = new THREE.Mesh(this.wallScorchGeo, this.scorchMat);
          ws.position.copy(wHits[0].point).addScaledVector(_normal, 0.02);
          ws.quaternion.setFromUnitVectors(_zAxis, _normal);
          ws.rotateZ(Math.random() * Math.PI * 2);
          this.decalLayer.add(ws);
          this.decals.push(ws);
          this.spawnEmberGlow(wHits[0].point, _normal, 3.8, 1.35);
        }
      }
    }

    // Layered fireball + core + rising smoke + flying fiery embers
    const exMesh = new THREE.Mesh(
      this.explosionGeo,
      new THREE.MeshBasicMaterial({ color: 0xff7b1c, transparent: true, opacity: 0.88 }),
    );
    const exCore = new THREE.Mesh(
      this.explosionGeo,
      new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0.98 }),
    );
    exMesh.position.copy(g.pos);
    exCore.position.copy(g.pos);
    const exLight = new THREE.PointLight(0xffa43b, 28, 24, 1.7);
    exLight.position.copy(g.pos).add(new THREE.Vector3(0, 0.7, 0));
    this.fxLayer.add(exMesh, exCore, exLight);
    this.explosions.push({ mesh: exMesh, core: exCore, light: exLight, life: 0.55, maxLife: 0.55 });

    this.spawnImpactParticles(g.pos, 0xffa838, 26, 13.5);
    this.spawnImpactParticles(g.pos, 0x2c241e, 14, 9.5); // flying charred debris chunks
    for (let s = 0; s < 6; s++) {
      this.spawnSmokePuff(
        new THREE.Vector3(
          g.pos.x + (Math.random() - 0.5) * 2.2,
          g.pos.y + 0.5 + Math.random() * 0.9,
          g.pos.z + (Math.random() - 0.5) * 2.2,
        ),
        2.0 + Math.random() * 1.2,
        1.45 + Math.random() * 0.65,
      );
    }

    if (distToPlayer < 14) {
      this.cameraShake = Math.min(0.85, this.cameraShake + (1 - distToPlayer / 14) * 0.65);
    }

    if (distToPlayer < blastRadius) {
      const falloff = 1 - distToPlayer / blastRadius;
      this.damagePlayer(Math.round(falloff * 62), 'Frag Grenade', 'Frag', undefined, g.pos);
    }

    if (this.config.mode === 'deathmatch') {
      for (const b of this.bots) {
        if (!b.alive) continue;
        const d = g.pos.distanceTo(b.pos);
        if (d < blastRadius) {
          const dmg = Math.round((1 - d / blastRadius) * 145);
          this.applyDamageToEntity(b.id, dmg, false, 'Frag Grenade', 'player');
        }
      }
    } else {
      for (const z of this.zombies) {
        if (z.dying) continue;
        const d = g.pos.distanceTo(z.pos);
        if (d < blastRadius * 1.1) {
          const dmg = Math.round((1 - d / (blastRadius * 1.1)) * 260);
          this.applyDamageToEntity(z.id, dmg, false, 'Frag Grenade', 'player');
        }
      }
    }
  }

  private updateBots(dt: number): void {
    const diff = BOT_DIFFICULTY[this.config.difficulty];
    for (const bot of this.bots) {
      if (!bot.alive) {
        if (bot.deathTimer > 0) {
          bot.deathTimer -= dt;
          bot.deathElapsed += dt;
          const et = bot.deathElapsed;
          const bp = bot.rig.bodyPivot;

          if (et < 0.18) {
            // Phase 1: sharp bullet recoil snap + slight knockback slide + arms jolt outward
            const k = et / 0.18;
            const slide = (1 - k) * (bot.deathHitHead ? 1.85 : 1.15) * dt;
            this.moveWithCollision(bot.pos, bot.deathHitDirX * slide, bot.deathHitDirZ * slide, 0.48);
            bot.rig.root.position.copy(bot.pos);
            bp.rotation.x = THREE.MathUtils.lerp(bp.rotation.x, bot.deathFallDir * 0.34, dt * 18);
            bp.rotation.z = THREE.MathUtils.lerp(bp.rotation.z, bot.deathRollTarget * 0.45, dt * 14);
            bot.rig.head.rotation.x = THREE.MathUtils.lerp(
              bot.rig.head.rotation.x,
              bot.deathHitHead ? bot.deathFallDir * 0.72 : bot.deathFallDir * 0.25,
              dt * 20,
            );
            bot.rig.leftArm.rotation.set(-0.65 * k, 0, -0.55 * k);
            bot.rig.rightArm.rotation.set(-0.5 * k, 0, 0.48 * k);
          } else if (et < 0.62) {
            // Phase 2: knees buckle & body collapses realistically under gravity onto the floor
            const k = (et - 0.18) / 0.44;
            const accel = k * k;
            bp.rotation.x = THREE.MathUtils.lerp(
              bot.deathFallDir * 0.34,
              bot.deathFallDir * (Math.PI / 2 - 0.04),
              accel,
            );
            bp.rotation.z = THREE.MathUtils.lerp(bot.deathRollTarget * 0.45, bot.deathRollTarget, k);
            bp.position.y = THREE.MathUtils.lerp(0, 0.14, accel);
            bot.rig.leftLeg.rotation.x = THREE.MathUtils.lerp(bot.rig.leftLeg.rotation.x, -bot.deathFallDir * 0.42, dt * 10);
            bot.rig.rightLeg.rotation.x = THREE.MathUtils.lerp(bot.rig.rightLeg.rotation.x, bot.deathFallDir * 0.28, dt * 10);
            bot.rig.leftArm.rotation.set(
              THREE.MathUtils.lerp(bot.rig.leftArm.rotation.x, -0.25, dt * 8),
              0,
              THREE.MathUtils.lerp(bot.rig.leftArm.rotation.z, -0.95, dt * 8),
            );
            bot.rig.rightArm.rotation.set(
              THREE.MathUtils.lerp(bot.rig.rightArm.rotation.x, 0.18, dt * 8),
              0,
              THREE.MathUtils.lerp(bot.rig.rightArm.rotation.z, 0.85, dt * 8),
            );
          } else {
            // Phase 3: ground impact bounce + desert dust puff + limp resting pose
            if (!bot.deathLanded) {
              bot.deathLanded = true;
              this.spawnSmokePuff(new THREE.Vector3(bot.pos.x, 0.2, bot.pos.z), 0.92, 0.85);
              this.spawnImpactParticles(new THREE.Vector3(bot.pos.x, 0.1, bot.pos.z), 0xc8ad82, 6, 3.2);
            }
            const bt = Math.min(1, (et - 0.62) / 0.22);
            const bounce = Math.sin(bt * Math.PI) * 0.065 * (1 - bt);
            bp.position.y = 0.14 + bounce;
            // Subtle sink into dust on the final 0.25s before respawn
            if (bot.deathTimer < 0.25) {
              bp.position.y -= (0.25 - bot.deathTimer) * 0.55;
            }
          }

          if (bot.deathTimer <= 0) {
            bot.rig.root.visible = false;
          }
        } else {
          bot.respawnTimer -= dt;
          if (bot.respawnTimer <= 0) {
            const sp = this.pickSafeSpawn([this.playerPos, ...this.bots.filter((o) => o.alive).map((o) => o.pos)]);
            bot.pos.copy(sp);
            bot.hp = bot.maxHp;
            bot.alive = true;
            bot.spawnShield = 1.2;
            resetHumanPose(bot.rig);
            bot.hitFlinch = 0;
            bot.hitFlinchHead = 0;
            bot.recoilKick = 0;
            bot.hitFlashTimer = 0;
            bot.injuredSide = 0;
            bot.lastHitZone = 'torso';
            bot.hitDirLocalX = 0;
            bot.hitDirLocalZ = -1;
            for (const m of bot.rig.hitMaterials) m.emissive.setHex(0x000000);
            bot.rig.root.position.copy(sp);
            bot.rig.root.visible = true;
          }
        }
        continue;
      }

      if (bot.spawnShield > 0) bot.spawnShield -= dt;
      if (bot.flashTimer > 0) {
        bot.flashTimer -= dt;
        if (bot.rig.muzzleFlash && bot.flashTimer <= 0) bot.rig.muzzleFlash.visible = false;
      }

      let targetPos: THREE.Vector3 | null = null;
      let targetId: string | null = null;
      let targetBot: BotEntity | null = null;
      let bestDist = 42;

      if (this.playerAlive) {
        const dp = bot.pos.distanceTo(this.playerPos);
        if (dp < bestDist && this.hasLineOfSight(bot.pos, this.playerPos)) {
          bestDist = dp;
          targetPos = this.playerPos;
          targetId = 'player';
        }
      }

      for (const other of this.bots) {
        if (other === bot || !other.alive) continue;
        const doDist = bot.pos.distanceTo(other.pos);
        if (doDist < bestDist && this.hasLineOfSight(bot.pos, other.pos)) {
          bestDist = doDist;
          targetPos = other.pos;
          targetId = other.id;
          targetBot = other;
        }
      }

      let moveX = 0;
      let moveZ = 0;

      if (targetPos && targetId) {
        const dx = targetPos.x - bot.pos.x;
        const dz = targetPos.z - bot.pos.z;
        bot.yaw = Math.atan2(dx, dz);

        if (bot.lastTargetId !== targetId) {
          bot.lastTargetId = targetId;
          bot.reactionTimer = diff.reactionSec;
        } else {
          bot.reactionTimer -= dt;
        }

        bot.strafeTimer -= dt;
        if (bot.strafeTimer <= 0) {
          bot.strafeDir = -bot.strafeDir;
          bot.strafeTimer = 1.1 + Math.random() * 1.4;
        }
        const desired = bestDist > 13 ? 0.55 : bestDist < 7 ? -0.45 : 0;
        const nx = dx / Math.max(0.01, bestDist);
        const nz = dz / Math.max(0.01, bestDist);
        moveX = (nx * desired + -nz * 0.72 * bot.strafeDir) * diff.speed * 0.72;
        moveZ = (nz * desired + nx * 0.72 * bot.strafeDir) * diff.speed * 0.72;

        bot.fireCooldown -= dt;
        if (bot.reactionTimer <= 0 && bot.fireCooldown <= 0) {
          bot.fireCooldown = diff.fireInterval * (0.8 + Math.random() * 0.4);
          this.fireBotWeapon(bot, targetPos, targetId, targetBot);
        }
      } else {
        bot.lastTargetId = null;
        bot.waypointTimer -= dt;
        const dWp = bot.pos.distanceTo(bot.waypoint);
        if (dWp < 2.2 || bot.waypointTimer <= 0) {
          bot.waypoint = this.pickRandomWaypoint();
          bot.waypointTimer = 3.5 + Math.random() * 4;
        }
        const dx = bot.waypoint.x - bot.pos.x;
        const dz = bot.waypoint.z - bot.pos.z;
        const dist = Math.max(0.01, Math.hypot(dx, dz));
        bot.yaw = Math.atan2(dx, dz);
        moveX = (dx / dist) * diff.speed;
        moveZ = (dz / dist) * diff.speed;
      }

      const woundSeverity = THREE.MathUtils.clamp(1 - bot.hp / Math.max(1, bot.maxHp), 0, 1);
      // Injured soldiers naturally slow down as wounds accumulate (extra slowdown if shot in leg)
      const injurySpeedMult =
        woundSeverity > 0.35
          ? THREE.MathUtils.lerp(1.0, bot.injuredSide !== 0 ? 0.72 : 0.84, (woundSeverity - 0.35) / 0.65)
          : 1.0;

      const prevX = bot.pos.x;
      const prevZ = bot.pos.z;
      this.moveWithCollision(bot.pos, moveX * injurySpeedMult * dt, moveZ * injurySpeedMult * dt, 0.48);

      if (Math.hypot(bot.pos.x - prevX, bot.pos.z - prevZ) < diff.speed * injurySpeedMult * dt * 0.25) {
        bot.waypoint = this.pickRandomWaypoint();
        bot.strafeDir = -bot.strafeDir;
      }

      // Decay recoil kick, directional hit flinch & emissive hit pulse
      bot.recoilKick = THREE.MathUtils.damp(bot.recoilKick, 0, 18, dt);
      bot.hitFlinch = THREE.MathUtils.damp(bot.hitFlinch, 0, 11, dt);
      bot.hitFlinchHead = THREE.MathUtils.damp(bot.hitFlinchHead, 0, 14, dt);
      if (bot.hitFlashTimer > 0) {
        bot.hitFlashTimer -= dt;
        const glow = Math.max(0, bot.hitFlashTimer / 0.09);
        for (const m of bot.rig.hitMaterials) m.emissive.setRGB(glow * 0.34, glow * 0.04, glow * 0.03);
      } else if (bot.rig.hitMaterials[0]?.emissive.r > 0.001) {
        for (const m of bot.rig.hitMaterials) m.emissive.setHex(0x000000);
      }

      const moveSpeed = Math.hypot(bot.pos.x - prevX, bot.pos.z - prevZ) / Math.max(0.001, dt);
      const speedNorm = THREE.MathUtils.clamp(moveSpeed / Math.max(0.1, diff.speed), 0, 1.2);
      bot.walkPhase += dt * (2.0 + speedNorm * (7.8 - woundSeverity * 1.4));

      const targetTilt = targetPos ? -bot.strafeDir * 0.075 : 0;
      bot.strafeTilt = THREE.MathUtils.damp(bot.strafeTilt, targetTilt, 8, dt);

      bot.rig.root.position.set(bot.pos.x, 0, bot.pos.z);
      bot.rig.root.rotation.y = bot.yaw;

      animateHumanOperator(bot.rig, {
        dt,
        time: this.matchTime,
        walkPhase: bot.walkPhase,
        speedNorm,
        strafeTilt: bot.strafeTilt,
        woundSeverity,
        injuredSide: bot.injuredSide,
        hitFlinch: bot.hitFlinch,
        hitFlinchHead: bot.hitFlinchHead,
        hitDirLocalX: bot.hitDirLocalX,
        hitDirLocalZ: bot.hitDirLocalZ,
        lastHitZone: bot.lastHitZone,
        recoilKick: bot.recoilKick,
        phaseOffset: bot.phaseOffset,
      });

      this.updateHpBar(bot.rig, bot.hp, bot.maxHp);
    }
  }

  private fireBotWeapon(bot: BotEntity, targetPos: THREE.Vector3, targetId: string, targetBot: BotEntity | null): void {
    const diff = BOT_DIFFICULTY[this.config.difficulty];
    bot.recoilKick = 1.0;
    if (bot.rig.muzzleFlash) {
      bot.rig.muzzleFlash.visible = true;
      bot.rig.muzzleFlash.rotation.z = Math.random() * Math.PI * 2;
      bot.flashTimer = 0.06;
    }

    const start = _rayStart.set(bot.pos.x, 1.38, bot.pos.z);
    const end = _rayEnd.set(
      targetPos.x + (Math.random() - 0.5) * 1.1,
      1.25 + (Math.random() - 0.5) * 0.5,
      targetPos.z + (Math.random() - 0.5) * 1.1,
    );
    this.spawnTracer(start, end, 0xffaa66);

    const d = bot.pos.distanceTo(this.playerPos);
    const distScale = Math.max(0.08, 1 - d / 44) * 0.5;
    this.audio.playShot('m4a1', distScale);

    const distToTarget = bot.pos.distanceTo(targetPos);
    const hitChance = diff.accuracy * THREE.MathUtils.clamp(1.15 - distToTarget / 52, 0.35, 1.05);
    if (Math.random() < hitChance) {
      if (targetId === 'player') {
        this.damagePlayer(diff.damage, bot.name, bot.weaponLabel, bot);
      } else if (targetBot) {
        this.applyDamageToEntity(targetBot.id, diff.damage + 6, Math.random() < 0.14, bot.weaponLabel, bot.id);
      }
    }
  }

  private updateZombieMode(dt: number): void {
    if (this.waveBreakTimer > 0) {
      this.waveBreakTimer -= dt;
      if (this.waveBreakTimer <= 0) {
        this.startZombieWave(this.wave + 1);
      }
      return;
    }

    if (this.zombiesToSpawnInWave > 0) {
      this.zombieSpawnTimer -= dt;
      if (this.zombieSpawnTimer <= 0 && this.zombies.length < 18) {
        this.spawnOneZombie();
        this.zombiesToSpawnInWave -= 1;
        const diff = ZOMBIE_DIFFICULTY[this.config.difficulty];
        this.zombieSpawnTimer = Math.max(0.42, (1.45 - this.wave * 0.08) / diff.spawnRateMult);
      }
    }

    for (let i = this.zombies.length - 1; i >= 0; i--) {
      const z = this.zombies[i];
      if (z.dying) {
        z.deathTimer -= dt;
        z.deathElapsed += dt;
        const et = z.deathElapsed;
        const bp = z.rig.bodyPivot;
        if (et < 0.16) {
          const slide = 1.2 * dt;
          this.moveWithCollision(z.pos, z.deathHitDirX * slide, z.deathHitDirZ * slide, 0.45);
          z.rig.root.position.copy(z.pos);
          bp.rotation.x = THREE.MathUtils.lerp(bp.rotation.x, z.deathFallDir * 0.3, dt * 16);
          bp.rotation.z = THREE.MathUtils.lerp(bp.rotation.z, z.deathRollTarget * 0.4, dt * 12);
        } else if (et < 0.56) {
          const k = (et - 0.16) / 0.4;
          const accel = k * k;
          bp.rotation.x = THREE.MathUtils.lerp(z.deathFallDir * 0.3, z.deathFallDir * (Math.PI / 2 - 0.04), accel);
          bp.rotation.z = THREE.MathUtils.lerp(z.deathRollTarget * 0.4, z.deathRollTarget, k);
          bp.position.y = THREE.MathUtils.lerp(0, 0.12, accel);
          z.rig.leftArm.rotation.z = THREE.MathUtils.lerp(z.rig.leftArm.rotation.z, -0.85, dt * 8);
          z.rig.rightArm.rotation.z = THREE.MathUtils.lerp(z.rig.rightArm.rotation.z, 0.85, dt * 8);
        } else {
          if (!z.deathLanded) {
            z.deathLanded = true;
            this.spawnSmokePuff(new THREE.Vector3(z.pos.x, 0.18, z.pos.z), 0.85, 0.78);
          }
          if (z.deathTimer < 0.25) {
            bp.position.y -= (0.25 - z.deathTimer) * 0.5;
          }
        }
        if (z.deathTimer <= 0) {
          this.entityLayer.remove(z.rig.root);
          this.zombies.splice(i, 1);
        }
        continue;
      }

      const dx = this.playerPos.x - z.pos.x;
      const dz = this.playerPos.z - z.pos.z;
      const dist = Math.max(0.01, Math.hypot(dx, dz));
      z.yaw = Math.atan2(dx, dz);

      z.groanTimer -= dt;
      if (z.groanTimer <= 0 && dist < 24) {
        this.audio.playZombieGroan(Math.max(0.15, 1 - dist / 28));
        z.groanTimer = 4 + Math.random() * 6;
      }

      if (dist > 1.75) {
        const vx = (dx / dist) * z.speed;
        const vz = (dz / dist) * z.speed;
        const prevX = z.pos.x;
        const prevZ = z.pos.z;
        this.moveWithCollision(z.pos, vx * dt, vz * dt, z.variant === 'brute' ? 0.62 : 0.48);
        if (Math.hypot(z.pos.x - prevX, z.pos.z - prevZ) < z.speed * dt * 0.35) {
          this.moveWithCollision(z.pos, -vz * dt * 1.15, vx * dt * 1.15, 0.48);
        }
      } else {
        z.attackCooldown -= dt;
        if (z.attackCooldown <= 0) {
          z.attackCooldown = z.variant === 'runner' ? 0.72 : 1.05;
          z.attackSwipe = 1.0;
          this.damagePlayer(
            z.damage,
            z.variant === 'brute' ? 'Brute' : z.variant === 'runner' ? 'Runner' : 'Infected',
            'Claw',
            undefined,
            z.pos,
          );
        }
      }

      for (let j = i - 1; j >= 0; j--) {
        const o = this.zombies[j];
        if (o.dying) continue;
        const ox = z.pos.x - o.pos.x;
        const oz = z.pos.z - o.pos.z;
        const od = Math.hypot(ox, oz);
        if (od > 0.01 && od < 1.15) {
          const push = (1.15 - od) * dt * 2.2;
          z.pos.x += (ox / od) * push;
          z.pos.z += (oz / od) * push;
        }
      }

      // Decay hit flash, stagger flinch & melee swipe lunge
      z.hitFlinch = THREE.MathUtils.damp(z.hitFlinch, 0, 12, dt);
      z.attackSwipe = THREE.MathUtils.damp(z.attackSwipe, 0, 9, dt);
      if (z.hitFlash > 0) {
        z.hitFlash -= dt;
        const glow = Math.max(0, z.hitFlash / 0.1);
        for (const m of z.rig.hitMaterials) m.emissive.setRGB(glow * 0.45, glow * 0.04, glow * 0.04);
      } else if (z.rig.hitMaterials[0]?.emissive.r > 0.001) {
        for (const m of z.rig.hitMaterials) m.emissive.setHex(0x000000);
      }

      const isRunner = z.variant === 'runner';
      const isBrute = z.variant === 'brute';
      z.rig.root.position.set(z.pos.x, 0, z.pos.z);
      z.rig.root.rotation.y = z.yaw;
      z.walkPhase += dt * (isRunner ? 12.6 : isBrute ? 5.6 : 6.8);

      const limpAsym = isRunner ? 0.08 : 0.22;
      const sw = Math.sin(z.walkPhase) * (isRunner ? 0.68 : 0.56);
      const bob = Math.abs(Math.sin(z.walkPhase)) * (isBrute ? 0.08 : 0.055);
      z.rig.bodyPivot.position.y = bob;

      z.rig.leftLeg.rotation.x = sw;
      z.rig.rightLeg.rotation.x = -sw * (1 - limpAsym);
      z.rig.leftKnee.rotation.x = Math.max(0, -Math.sin(z.walkPhase - 0.45)) * (isRunner ? 0.85 : 0.62);
      z.rig.rightKnee.rotation.x = Math.max(0, Math.sin(z.walkPhase - 0.45)) * (isRunner ? 0.85 : 0.48);

      // Hunched organic lurch + head twitch + snapping jaw + bullet stagger
      const baseHunch = isRunner ? 0.3 : isBrute ? 0.12 : 0.18;
      z.rig.torso.rotation.x = baseHunch + Math.sin(z.walkPhase * 2) * 0.05 - z.hitFlinch * 0.34 + z.attackSwipe * 0.22;
      z.rig.torso.rotation.z = Math.sin(z.walkPhase) * (isBrute ? 0.1 : 0.08);
      z.rig.head.rotation.z = Math.sin(z.walkPhase * 0.7) * 0.18 + (isRunner ? 0 : 0.14);
      z.rig.head.rotation.x = -baseHunch * 0.5 - z.hitFlinch * 0.42;
      if (z.rig.jaw) {
        z.rig.jaw.rotation.x = 0.14 + Math.abs(Math.sin(z.walkPhase * 1.4)) * 0.28 + z.attackSwipe * 0.32;
      }

      // Reaching zombie arms + aggressive overhead claw swipe on attack
      const swipeAng = Math.sin(z.attackSwipe * Math.PI) * 1.15;
      z.rig.leftArm.rotation.x = Math.sin(z.walkPhase * 0.85) * 0.28 - 0.15 - swipeAng;
      z.rig.rightArm.rotation.x = -Math.sin(z.walkPhase * 0.85) * 0.28 - 0.15 - swipeAng * 0.8;
      z.rig.leftArm.rotation.z = -0.08 - z.attackSwipe * 0.2;
      z.rig.rightArm.rotation.z = 0.08 + z.attackSwipe * 0.2;

      this.updateHpBar(z.rig, z.hp, z.maxHp);
    }

    const aliveCount = this.zombies.filter((z) => !z.dying).length;
    if (this.zombiesToSpawnInWave === 0 && aliveCount === 0) {
      this.waveBreakTimer = 3.2;
      this.waveBanner = this.settings.lang === 'ar' ? `تم تجاوز الموجة ${this.wave}` : `Wave ${this.wave} Cleared`;
      this.waveBannerTimer = 2.6;
      this.audio.playKillChime();
    }
  }

  private checkDeathmatchEnd(): void {
    const timeUp = this.matchTime >= this.dmDuration;
    if (this.playerKills >= this.config.targetKills) {
      this.finishMatch(true);
      return;
    }
    const winningBot = this.bots.find((b) => b.kills >= this.config.targetKills);
    if (winningBot) {
      this.finishMatch(false);
      return;
    }
    if (timeUp) {
      const topBotKills = this.bots.reduce((m, b) => Math.max(m, b.kills), 0);
      this.finishMatch(this.playerKills >= topBotKills);
    }
  }

  private finishMatch(victory: boolean): void {
    this.phase = 'results';
    this.isFiring = false;
    this.isAds = false;
    this.showScoreboard = false;
    this.exitPointerLock();
    this.weaponPivot.visible = false;
    this.firstPersonBody.root.visible = false;
    this.audio.playMatchEnd(victory);

    const diffMult =
      this.config.mode === 'deathmatch'
        ? BOT_DIFFICULTY[this.config.difficulty].coinMult
        : ZOMBIE_DIFFICULTY[this.config.difficulty].coinMult;

    const xpEarned = Math.round(
      (this.playerKills * 28 +
        this.playerHeadshots * 14 +
        (victory ? 120 : 35) +
        (this.config.mode === 'zombie' ? this.wave * 40 : 0)) *
        diffMult,
    );
    const coinsEarned = Math.round(
      (this.playerKills * 12 +
        this.playerHeadshots * 6 +
        (victory ? 90 : 25) +
        (this.config.mode === 'zombie' ? this.wave * 24 : 0)) *
        diffMult,
    );

    this.callbacks.onMatchEnd({
      mode: this.config.mode,
      mapId: this.config.mapId,
      difficulty: this.config.difficulty,
      victory,
      kills: this.playerKills,
      deaths: this.playerDeaths,
      headshots: this.playerHeadshots,
      shotsFired: this.shotsFired,
      shotsHit: this.shotsHit,
      waveReached: this.config.mode === 'zombie' ? this.wave : 0,
      xpEarned,
      coinsEarned,
      newLevel: 1,
      leveledUp: false,
      durationSec: Math.round(this.matchTime),
      scoreboard: this.buildScoreboard(),
    });
    this.emitHud();
  }

  private spawnTracer(start: THREE.Vector3, end: THREE.Vector3, color: number): void {
    const geo = new THREE.BufferGeometry().setFromPoints([start.clone(), end.clone()]);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.8 });
    const line = new THREE.Line(geo, mat);
    this.fxLayer.add(line);
    this.tracers.push({ line, life: 0.065, maxLife: 0.065 });
  }

  private spawnImpactParticles(point: THREE.Vector3, color: number, count: number, speed = 5.5): void {
    const mat = this.getParticleMat(color);
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.sparkGeo, mat);
      m.position.copy(point);
      m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      m.scale.set(0.75 + Math.random() * 0.65, 0.55 + Math.random() * 0.75, 0.75 + Math.random() * 0.55);
      this.fxLayer.add(m);
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * speed * 2,
        Math.random() * speed + 1.2,
        (Math.random() - 0.5) * speed * 2,
      );
      this.particles.push({ mesh: m, vel, life: 0.3 + Math.random() * 0.25, maxLife: 0.55, gravity: 15 });
    }
  }

  private updatePickups(dt: number): void {
    const prim = this.weapons.primary;
    const sec = this.weapons.secondary;
    const primDef = WEAPONS[prim.id];
    const secDef = WEAPONS[sec.id];

    for (let i = 0; i < this.pickups.length; i++) {
      const p = this.pickups[i];
      if (!p.active) {
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) {
          p.active = true;
          p.rig.root.visible = true;
        }
        continue;
      }

      p.rig.spinner.rotation.y += dt * 1.45;
      p.rig.spinner.position.y = 0.56 + Math.sin(this.idleTime * 2.6 + i * 1.3) * 0.08;
      p.rig.ring.rotation.z -= dt * 0.75;

      if (!this.playerAlive) continue;
      const dx = this.playerPos.x - p.pos.x;
      const dz = this.playerPos.z - p.pos.z;
      if (dx * dx + dz * dz > 1.48 * 1.48) continue;

      const res = evaluatePickup(
        p.type,
        {
          health: this.playerHealth,
          maxHealth: this.playerMaxHealth,
          armor: this.playerArmor,
          maxArmor: this.playerMaxArmor,
          primaryReserve: prim.reserve,
          primaryMaxReserve: primDef.reserveAmmo,
          secondaryReserve: sec.reserve,
          secondaryMaxReserve: secDef.reserveAmmo,
          grenades: this.grenades,
        },
        primDef.magSize,
        secDef.magSize,
      );

      if (!res.consumed) continue;
      this.playerHealth = res.nextHealth;
      this.playerArmor = res.nextArmor;
      prim.reserve = res.nextPrimaryReserve;
      sec.reserve = res.nextSecondaryReserve;
      this.grenades = res.nextGrenades;
      p.active = false;
      p.respawnTimer = 18;
      p.rig.root.visible = false;
      this.audio.playPickup(p.type);
      const isAr = this.settings.lang === 'ar';
      this.showNotice(
        p.type === 'medkit'
          ? isAr ? '+42 صحة (حقيبة إسعاف)' : '+42 HP Medkit'
          : p.type === 'armor'
            ? isAr ? '+35 درع باليستي' : '+35 Ballistic Armor'
            : isAr ? 'تم تزويد الذخيرة والقنابل' : '+Ammo & Frag Grenade',
      );
      this.emitHud();
    }
  }

  private spawnSmokePuff(point: THREE.Vector3, startScale: number, maxLife: number): void {
    const mat = new THREE.MeshBasicMaterial({
      map: this.texLib.smokePuff,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    const m = new THREE.Mesh(this.smokeGeo, mat);
    m.position.copy(point);
    m.scale.setScalar(startScale);
    this.fxLayer.add(m);
    this.smokes.push({
      mesh: m,
      vel: new THREE.Vector3((Math.random() - 0.5) * 0.8, 1.1 + Math.random() * 0.9, (Math.random() - 0.5) * 0.8),
      life: maxLife,
      maxLife,
      startScale,
    });
  }

  private updateFx(dt: number): void {
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      (t.line.material as THREE.LineBasicMaterial).opacity = Math.max(0, (t.life / t.maxLife) * 0.8);
      if (t.life <= 0) {
        this.fxLayer.remove(t.line);
        t.line.geometry.dispose();
        (t.line.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 9.5;
      p.mesh.rotation.z += dt * 7.2;
      if (p.mesh.position.y < 0.03) {
        p.mesh.position.y = 0.03;
        p.vel.y = -p.vel.y * 0.28;
        p.vel.x *= 0.62;
        p.vel.z *= 0.62;
      }
      p.mesh.scale.setScalar(Math.max(0.01, p.life / p.maxLife));
      if (p.life <= 0) {
        this.fxLayer.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }

    for (let i = this.smokes.length - 1; i >= 0; i--) {
      const s = this.smokes[i];
      s.life -= dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      s.mesh.lookAt(this.camera.position);
      const t = 1 - s.life / s.maxLife;
      s.mesh.scale.setScalar(s.startScale * (1 + t * 1.6));
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - t) * 0.55);
      if (s.life <= 0) {
        this.fxLayer.remove(s.mesh);
        (s.mesh.material as THREE.Material).dispose();
        this.smokes.splice(i, 1);
      }
    }

    for (let i = this.embers.length - 1; i >= 0; i--) {
      const e = this.embers[i];
      e.life -= dt;
      const t = 1 - e.life / e.maxLife;
      const flicker = 0.85 + Math.sin(this.idleTime * 36 + i * 2.1) * 0.15;
      e.mesh.scale.setScalar(e.startScale * Math.max(0.05, 1 - t * 0.45) * flicker);
      (e.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - t * t) * 0.92 * flicker);
      if (e.life <= 0) {
        this.fxLayer.remove(e.mesh);
        (e.mesh.material as THREE.Material).dispose();
        this.embers.splice(i, 1);
      }
    }

    for (let i = this.shells.length - 1; i >= 0; i--) {
      const sh = this.shells[i];
      sh.life -= dt;
      sh.vel.y -= GRAVITY * 0.82 * dt;
      sh.mesh.position.addScaledVector(sh.vel, dt);
      sh.mesh.rotation.x += sh.spin.x * dt;
      sh.mesh.rotation.y += sh.spin.y * dt;
      if (sh.mesh.position.y < 0.025) {
        sh.mesh.position.y = 0.025;
        if (sh.vel.y < -1.1) {
          this.audio.playWeaponFoley('shell_bounce');
        }
        sh.vel.y = -sh.vel.y * 0.35;
        sh.vel.x *= 0.6;
        sh.vel.z *= 0.6;
        sh.spin.multiplyScalar(0.5);
      }
      if (sh.life <= 0) {
        this.fxLayer.remove(sh.mesh);
        this.shells.splice(i, 1);
      }
    }

    for (let i = this.explosions.length - 1; i >= 0; i--) {
      const ex = this.explosions[i];
      ex.life -= dt;
      const t = 1 - ex.life / ex.maxLife;
      ex.mesh.scale.setScalar(0.8 + t * 6.8);
      ex.core.scale.setScalar(0.5 + t * 3.8);
      (ex.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - t) * 0.85);
      (ex.core.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - t * 1.4) * 0.96);
      ex.light.intensity = Math.max(0, (1 - t) * 24);
      if (ex.life <= 0) {
        this.fxLayer.remove(ex.mesh, ex.core, ex.light);
        (ex.mesh.material as THREE.Material).dispose();
        (ex.core.material as THREE.Material).dispose();
        this.explosions.splice(i, 1);
      }
    }
  }

  private collidesPoint(x: number, y: number, z: number, radius: number, colliders: AABB[]): boolean {
    for (const c of colliders) {
      if (y < c.minY || y > c.maxY) continue;
      if (x + radius > c.minX && x - radius < c.maxX && z + radius > c.minZ && z - radius < c.maxZ) {
        return true;
      }
    }
    return false;
  }

  private moveWithCollision(pos: THREE.Vector3, dx: number, dz: number, radius: number): void {
    const colliders = this.map?.colliders ?? [];
    const half = this.map?.arenaHalfSize ?? 26;

    const nx = THREE.MathUtils.clamp(pos.x + dx, -half, half);
    if (!this.collidesPoint(nx, pos.y + 0.9, pos.z, radius, colliders)) {
      pos.x = nx;
    }

    const nz = THREE.MathUtils.clamp(pos.z + dz, -half, half);
    if (!this.collidesPoint(pos.x, pos.y + 0.9, nz, radius, colliders)) {
      pos.z = nz;
    }
  }

  private hasLineOfSight(a: THREE.Vector3, b: THREE.Vector3): boolean {
    const colliders = this.map?.colliders ?? [];
    _v2.set(a.x, 1.45, a.z);
    _v3.set(b.x, 1.45, b.z);
    const steps = 10;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const sx = _v2.x + (_v3.x - _v2.x) * t;
      const sz = _v2.z + (_v3.z - _v2.z) * t;
      for (const c of colliders) {
        if (c.maxY < 1.35) continue;
        if (sx > c.minX && sx < c.maxX && sz > c.minZ && sz < c.maxZ) {
          return false;
        }
      }
    }
    return true;
  }

  private buildScoreboard(): ScoreboardEntry[] {
    const rows: ScoreboardEntry[] = [
      {
        id: 'player',
        name: 'You',
        kills: this.playerKills,
        deaths: this.playerDeaths,
        headshots: this.playerHeadshots,
        score: this.config.mode === 'zombie' ? this.zombieKillsTotal * 100 : this.playerKills * 100,
        isPlayer: true,
        alive: this.playerAlive,
      },
    ];
    if (this.config.mode === 'deathmatch') {
      for (const b of this.bots) {
        rows.push({
          id: b.id,
          name: b.name,
          kills: b.kills,
          deaths: b.deaths,
          headshots: b.headshots,
          score: b.kills * 100,
          isPlayer: false,
          alive: b.alive,
        });
      }
    }
    rows.sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
    return rows;
  }

  private emitHud(): void {
    const rt = this.weapons[this.activeSlot];
    const def = WEAPONS[rt.id];
    const board = this.buildScoreboard();
    const leader = board[0] ?? { name: 'You', kills: 0 };
    const reloadingNow = this.isReloadState(this.weaponAction);

    // Populate tactical radar blips (zero new wrapper arrays per emit)
    this.radarBlipsBuf.length = 0;
    const radarRange = 28;
    if (this.phase === 'playing' || this.phase === 'paused') {
      if (this.config.mode === 'deathmatch') {
        for (const b of this.bots) {
          if (!b.alive) continue;
          this.radarBlipsBuf.push(
            projectToRadar(this.playerPos.x, this.playerPos.z, this.playerYaw, b.pos.x, b.pos.z, 'enemy', radarRange),
          );
        }
      } else {
        for (const z of this.zombies) {
          if (z.dying) continue;
          this.radarBlipsBuf.push(
            projectToRadar(this.playerPos.x, this.playerPos.z, this.playerYaw, z.pos.x, z.pos.z, 'enemy', radarRange),
          );
        }
      }
      for (const pk of this.pickups) {
        if (!pk.active) continue;
        this.radarBlipsBuf.push(
          projectToRadar(this.playerPos.x, this.playerPos.z, this.playerYaw, pk.pos.x, pk.pos.z, pk.type, radarRange),
        );
      }
    }

    this.callbacks.onHudUpdate({
      phase: this.phase,
      mode: this.config.mode,
      mapId: this.config.mapId,
      pointerLocked: this.pointerLocked,
      health: Math.ceil(this.playerHealth),
      maxHealth: this.playerMaxHealth,
      armor: Math.ceil(this.playerArmor),
      maxArmor: this.playerMaxArmor,
      stamina: Math.round(this.playerStamina),
      weaponId: def.id,
      weaponName: def.name,
      weaponSlot: def.slot,
      ammoMag: rt.mag,
      ammoReserve: rt.reserve,
      fireMode: this.activeFireMode(),
      fireModes: def.fireModes,
      isReloading: reloadingNow,
      reloadProgress: reloadingNow
        ? Math.max(0, Math.min(1, 1 - this.actionTimer / Math.max(0.05, this.actionDuration)))
        : 0,
      isAds: this.isAds,
      isScoped: this.isAds && def.opticType === 'scope' && this.adsBlend > 0.65,
      adsBlend: this.adsBlend,
      holdBreath: this.holdBreath,
      scopeZoomLabel:
        def.opticType === 'scope' ? (this.scopeZoomIndex === 1 ? '8x' : '4x') : null,
      movementPose: this.movementPose,
      grenades: this.grenades,
      timeRemaining: this.config.mode === 'deathmatch' ? Math.max(0, this.dmDuration - this.matchTime) : this.matchTime,
      playerKills: this.playerKills,
      playerDeaths: this.playerDeaths,
      targetKills: this.config.targetKills,
      leaderName: leader.name,
      leaderKills: leader.kills,
      wave: this.wave,
      zombiesRemaining: this.zombiesToSpawnInWave + this.zombies.filter((z) => !z.dying).length,
      waveBanner: this.waveBanner,
      hitMarker: this.hitMarker,
      damageFlash: this.damageFlash,
      damageIndicatorAngle: this.damageIndicatorAngle,
      damageIndicatorAlpha: this.damageIndicatorAlpha,
      radarBlips: [...this.radarBlipsBuf],
      respawnTimer: this.playerAlive ? 0 : Math.max(0, this.playerRespawnTimer),
      crosshairSpread: Math.round(6 + this.currentSpread * 380),
      killFeed: [...this.killFeed],
      scoreboard: board,
      showScoreboard: this.showScoreboard,
      muted: this.audio.isMuted(),
      notice: this.notice,
      lowAmmo: def.slot !== 'melee' && rt.mag <= Math.ceil(def.magSize * 0.25),
      lang: this.settings.lang,
      autoSprint: this.settings.autoSprint,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.timeoutId);
    this.unbindEvents();
    this.exitPointerLock();
    this.clearEntities();
    this.clearFx();
    this.particleMatCache.forEach((m) => m.dispose());
    this.particleMatCache.clear();
    this.texLib.dispose();
    this.vsPbr.dispose();
    this.studioEnvTex.dispose();
    this.desertEnvTex?.dispose();
    this.scopeRenderTarget.dispose();
    this.sparkGeo.dispose();
    this.explosionGeo.dispose();
    this.shellGeo.dispose();
    this.shotgunShellGeo.dispose();
    this.shellMat.dispose();
    this.shotgunShellMat.dispose();
    this.decalGeo.dispose();
    this.scorchGeo.dispose();
    this.wallScorchGeo.dispose();
    this.emberGeo.dispose();
    this.smokeGeo.dispose();
    this.decalMat.dispose();
    this.decalMetalMat.dispose();
    this.decalWoodMat.dispose();
    this.scorchMat.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
