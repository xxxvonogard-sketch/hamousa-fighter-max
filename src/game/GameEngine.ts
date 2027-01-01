import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AudioManager } from './AudioManager';
import type {
  AcousticZone,
  AudioProfilerStats,
  AudioStressTestReport,
  CommanderRole,
  MusicState,
} from './audio/types';
import {
  ACHIEVEMENT_DEFS,
  ALL_CAPTURABLE_REGIONS,
  BUILDING_DEFS,
  CAMPAIGN_STAGES,
  CASTLE_REPAIR_COST,
  EXPLORE_CELL_SIZE,
  EXPLORE_REVEAL_RADIUS,
  getArmyCapacity,
  getAutoSpawnRatePerSec,
  getAutoSpawnUpgradeCost,
  getBuildingUpgradeCost,
  getBulk20Cost,
  getDifficultyRingForDistance,
  getDirectionalMapBounds,
  getMapHalfSize,
  getRecruitCost,
  getUpgradeCost,
  getXpToNext,
  PERIMETER_WALL_COST,
  PERIMETER_WALL_REQUIRED_CENTERS,
  QUEST_DEFS,
  RECRUITABLE_KINDS,
  REGION_DEFS,
  ROUND_DURATION_SEC,
  UNIT_DEFS,
  UPGRADE_DEFS,
  WEAPON_DEFS,
  WINTER_GEAR_COST,
} from './data';
import { STOCK_REFILL_AMOUNT, STOCK_REFILL_INTERVAL_SEC } from './version';
import {
  buildBuildingModel,
  buildCapturablePalace,
  buildCastleWallSegment,
  buildGoldCrystalCluster,
  buildRockCluster,
  buildSnowPatch,
  buildTorchBrazier,
  buildTreeModel,
  buildUnitModel,
  buildWallControlSquare,
  buildWallCornerTower,
  buildWallTent,
  buildWoodenBridge,
  type BuildingVisualRefs,
  type PalaceZoneRefs,
  type TorchBrazierRefs,
  type UnitVisualRefs,
} from './models';
import {
  HAMOOSA_GRAPHICS_CHANGE_EVENT,
  HamoosaGraphics,
  type HamoosaGraphicsPreset,
} from './HamoosaGraphics';
import { HamoosaPhysics } from './HamoosaPhysics';
import { SaveManager } from './SaveManager';
import {
  AnimationLODManager,
  FrameBudgetManager,
  SoldierAILODManager,
} from './performance/AILodAndScheduler';
import {
  ArmyFollowManager,
  type MinimalSoldierInfo,
} from './performance/ArmyFormationSystem';
import { NavigationCache } from './performance/NavigationOptimizer';
import { DustSpritePool, ParticlePool, ProjectilePool } from './performance/ObjectPools';
import { defaultFactions } from './factions';
import {
  AdvancedPerformanceMonitor,
  DynamicResolution,
  LODLevel,
  QualityPresets,
  ResourceCache,
  applyAdvancedGraphicsSettings,
  calculateLOD,
  mapRealismToGraphicsQuality,
  type GraphicsBackend,
} from './graphics/AdvancedGraphicsModule';
import {
  GamePerformanceAnalyzer,
  GraphicsConfigStorage,
  downloadPerformanceReport,
  readBrowserMemoryMb,
  type FullPerformanceExport,
} from './graphics/PerformanceAnalyzer';
import { DynamicResolutionController } from './performance/DynamicResolutionController';
import { GateQueueManager } from './performance/GateQueueManager';
import {
  DeviceCapabilityDetector,
  DynamicQualityController,
  PerformanceMonitor,
} from './performance/PerformanceDiagnostics';
import {
  CollisionLODManager,
  NearbyUnitQuery,
  SoldierCollisionManager,
  type SpatialItem,
  type StaticObstacleEntry,
} from './performance/SpatialGrid';
import type {
  BenchmarkResult,
  BenchmarkScenarioId,
  FormationType,
  PerformanceMetrics,
  PerformanceProfileId,
  ResolvedQualityProfile,
} from './performance/types';
import {
  CITY_STAGE_DEFS,
  createDefaultStrategyState,
  createSettlementForRegion,
  createSiegeForRegion,
  getGateLabel,
  getSiegeIntelBonus,
  SIEGE_EQUIP_DEFS,
  SPY_RANK_DEFS,
  tickStrategyAggregate,
  type CityDistrictType,
  type CityStage,
  type CityZoneFocus,
  type GateDir,
  type SiegeEquipId,
  type SpyMissionTarget,
  type SpyRank,
} from './strategySystems';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import type {
  BuildingId,
  CommandMode,
  FormationPoint,
  GameSettings,
  GameSnapshot,
  MinimapEntity,
  PlatformType,
  RainIntensity,
  RecruitableKind,
  RegionId,
  SaveData,
  SeasonId,
  Team,
  UnitKind,
  UnitRole,
  UpgradeKey,
  WallSideId,
  WeaponId,
} from './types';

interface UnitEntity {
  id: number;
  kind: UnitKind;
  team: Team;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  mass: number;
  attackRange: number;
  attackCooldown: number;
  cooldownLeft: number;
  hasGun: boolean;
  state: 'idle' | 'moving' | 'attacking' | 'follow' | 'defend' | 'retreat';
  destination: THREE.Vector3;
  targetId: number | null;
  selected: boolean;
  walkPhase: number;
  attackAnim: number;
  flashTimer: number;
  // Realistic inertia velocity & recoil physics
  vx: number;
  vz: number;
  recoilPitch: number;
  bankAngle: number;
  strafeSign: number;
  stepAudioTimer: number;
  // Smart navigation anti-stuck memory
  lastPosX: number;
  lastPosZ: number;
  stuckTimer: number;
  detourDir: number; // +1 or -1 perpendicular steer around blockers
  roleOverride?: UnitRole;
  isBenchmarkTemp?: boolean;
  visual: UnitVisualRefs;
}

interface FallingUnitEntity {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  life: number;
  maxLife: number;
  fallDirX: number;
  fallDirZ: number;
  velX: number;
  velZ: number;
  velY: number;
}

interface WallGuardEntity {
  visual: UnitVisualRefs;
  cooldownLeft: number;
  attackAnim: number;
  basePos: THREE.Vector3;
}

interface PickupEntity {
  id: number;
  kind: 'coin' | 'wood' | 'stone';
  amount: number;
  mesh: THREE.Mesh;
  baseY: number;
  phase: number;
}

interface ProjectileEntity {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  team: Team;
  damage: number;
  life: number;
}

interface ParticleEntity {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface DustSpriteEntity {
  sprite: THREE.Sprite;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  startScale: number;
}

interface MarkerRipple {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface CircleObstacle {
  x: number;
  z: number;
  r: number;
}

export interface SelectionBoxRect {
  active: boolean;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

const MAX_LIVE_BLUE_TROOPS = 68;
const CALL_ARMY_COOLDOWN_SEC = 8;
const BRIDGE_XS = [-72, -28, 0, 28, 72];
const RIVER_Z = 11.2;
const PERIMETER_HALF = 44;

const _tmpVecA = new THREE.Vector3();
const _tmpVecB = new THREE.Vector3();
const _tmpVecC = new THREE.Vector3();
const _tmpProj = new THREE.Vector3();
const _mouseNdc = new THREE.Vector2();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _raycaster = new THREE.Raycaster();
const _frustum = new THREE.Frustum();
const _projScreenMatrix = new THREE.Matrix4();
const _frustumSphere = new THREE.Sphere(new THREE.Vector3(), 2.4);
const _colDaySky = new THREE.Color();
const _colDuskSky = new THREE.Color('#e09068');
const _colNightSky = new THREE.Color('#19243d');
const _colGround = new THREE.Color();
const _colSun = new THREE.Color();
const _colSunDusk = new THREE.Color('#ff9d57');
const _colSunNight = new THREE.Color('#9bb8f5');

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class GameEngine {
  private container: HTMLElement;
  private onSnapshot: (snap: GameSnapshot) => void;
  private onSelectionBox: (rect: SelectionBoxRect) => void;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private hemiLight!: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private skyColor = new THREE.Color('#9ec4e0');
  private groundMat!: THREE.MeshStandardMaterial;
  private groundMesh: THREE.Mesh | null = null;
  private courtyardMesh: THREE.Mesh | null = null;
  private envTexture: THREE.Texture | null = null;
  private particleScale = 0.8;
  private textures: ProceduralTextureSet;
  private audio = new AudioManager();
  private physics = new HamoosaPhysics();

  private saveData: SaveData;
  private exploredSet = new Set<string>();
  private exploredMaxDist = 42;
  private exploredDirtyTimer = 0;
  private frontierSpawnedSectors = new Set<string>();
  private innerWallBounds = { halfX: 11.2, minZ: -11.0, maxZ: 8.0 };
  private nextUnitId = 1;
  private nextPickupId = 1;
  private units: UnitEntity[] = [];
  private fallingUnits: FallingUnitEntity[] = [];
  private trees: { group: THREE.Group; phase: number }[] = [];
  private torches: TorchBrazierRefs[] = [];
  private detailProps: THREE.Object3D[] = [];
  private windDustTimer = 0;
  private timeOfDay = 0.28; // Morning sunlit start (0..1)
  private seasonTimer = 0;
  private season: SeasonId = 'spring';
  private rainIntensity: RainIntensity = 'none';
  private weatherSpeedMult = 1;
  private weatherDamageMult = 1;
  private weatherColdTick = 0;
  private rainPoints: THREE.Points | null = null;
  private rainGeo: THREE.BufferGeometry | null = null;
  private rainMat: THREE.PointsMaterial | null = null;
  private cameraShake = 0;
  private lastRenderTime = 0;
  private reserveArmy = 0; // Overflow soldiers when live count hits FPS cap — auto-deploys immediately!
  private armyResetCounts: Record<RecruitableKind, number> | null = null;
  private wallGuards: WallGuardEntity[] = [];
  private wallControlBoxes: THREE.Mesh[] = [];
  private activeWallModal: WallSideId | null = null;
  private stockCheckTimer = 0;
  private wallGroup = new THREE.Group();
  private perimeterGroup = new THREE.Group();
  private sectorWallsGroup = new THREE.Group();
  private borderLine: THREE.LineLoop | null = null;
  private buildings = new Map<BuildingId, BuildingVisualRefs>();
  private palaceZones = new Map<RegionId, PalaceZoneRefs>();
  private regionProgress = new Map<RegionId, number>();
  private pickups: PickupEntity[] = [];
  private obstacles: CircleObstacle[] = [];
  private projectiles: ProjectileEntity[] = [];
  private particles: ParticleEntity[] = [];
  private dustSprites: DustSpriteEntity[] = [];
  private ripples: MarkerRipple[] = [];

  private started = false;
  private paused = false;
  private gameOver = false;
  private roundVictoryOpen = false;
  private roundCompleted = false;
  private campaignElapsed = 0;
  private stage1Triggered = false;
  private stage2Triggered = false;

  private castleHp = 1100;
  private castleMaxHp = 1100;
  private palaceGateHits = 5;
  private readonly palaceGateMaxHits = 5;
  private palaceGateBroken = false;
  private palaceGateHitCooldown = 0;
  private palaceGateGroups: { group: THREE.Group; leftDoor: THREE.Mesh; rightDoor: THREE.Mesh; z: number }[] = [];
  private palaceGateWoodMat: THREE.MeshStandardMaterial | null = null;
  private kingHealCooldown = 0;
  private kingLastDamageTimer = 99;
  private kingRegenSparkleTimer = 0;
  private kingReviveTimer = 0;
  private kingDeathPos = new THREE.Vector3(0, 0, 2.2);
  private medicRevivingKing = false;
  private callArmyCooldown = 0;
  private autoSpawnTimer = 0;
  private kingDustTimer = 0;
  private commandMode: CommandMode = 'follow';
  private activeBuildingPanel: BuildingId | null = null;
  private waveNumber = 0;
  private waveCountdown = 55;
  private waveActive = false;
  // Modular scheduled wave queue (staggered spawning prevents frame drops!)
  private normalAttackTimer = 30;
  private weakRaidTimer = 50;
  private majorInvasionTimer = 1800; // 30 minutes
  private reinforcementsTimer = 4800; // 80 minutes
  private majorInvasionWarned = false;
  private waveSpawnQueue: { kind: UnitKind; x: number; z: number; mult: number }[] = [];
  private waveSpawnTickTimer = 0;
  private economyTimer = 0;
  private strategyTickTimer = 0;
  private towerCooldown = 0;
  private snapshotTimer = 0;
  private noticeText: string | null = null;
  private noticeKind: 'info' | 'success' | 'warning' = 'info';
  private noticeTimer = 0;

  // Camera rig state
  private camTarget = new THREE.Vector3(0, 0, 2.5);
  private camGoalTarget = new THREE.Vector3(0, 0, 2.5);
  private camDistance = 24;
  private camGoalDistance = 24;
  private camYaw = 0;
  private camGoalYaw = 0;
  private camPitch = 0.78;

  // Input state
  private keys = new Set<string>();
  private joystick = { x: 0, y: 0 };
  private isDraggingBox = false;
  private isOrbitDrag = false;
  private pointerStart = { x: 0, y: 0 };
  private lastPointer = { x: 0, y: 0 };
  private activePointers = new Map<number, { x: number; y: number }>();
  private pinchStartDist = 0;
  private pinchStartCamDist = 24;

  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;

  // Shared FX geometries & materials
  private particleGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
  private bulletGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.82, 8);
  private goldBulletMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  private redBulletMat = new THREE.MeshBasicMaterial({ color: 0xff5a5a });
  private rippleGeo = new THREE.RingGeometry(0.35, 0.68, 24);
  private coinGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.12, 12);
  private woodGeo = new THREE.BoxGeometry(0.68, 0.32, 0.36);
  private stoneGeo = new THREE.DodecahedronGeometry(0.36, 0);

  // ===== Extreme Performance Optimization Subsystems =====
  private perfMonitor = new PerformanceMonitor();
  private frameBudget = new FrameBudgetManager();
  private aiLod = new SoldierAILODManager();
  private animLod = new AnimationLODManager();
  private armyFollow = new ArmyFollowManager();
  private unitSpatialQuery = new NearbyUnitQuery<SpatialItem & { unit: UnitEntity }>(7);
  private obstacleCollision = new SoldierCollisionManager();
  private navCache = new NavigationCache(18, 1024);
  private projectilePool!: ProjectilePool;
  private particlePool!: ParticlePool;
  private dustPool!: DustSpritePool;
  private deviceSummary = 'Desktop WebGL';
  private recommendedProfile: ResolvedQualityProfile = 'medium';
  private dynamicQuality = new DynamicQualityController('medium');
  private dynamicRes = new DynamicResolutionController();
  private advancedPerfMonitor = new AdvancedPerformanceMonitor();
  private advancedDynRes = new DynamicResolution();
  private graphicsResourceCache = new ResourceCache<THREE.BufferGeometry | THREE.Material>();
  private configuredRenderDistance = 500;
  private advDynResTimer = 0;
  private lastAppliedDynScale = 1.0;
  private advancedGraphicsBackend!: GraphicsBackend;
  private perfAnalyzer = new GamePerformanceAnalyzer(120);
  private graphicsConfigStorage = new GraphicsConfigStorage();
  private gateQueue = new GateQueueManager();
  private gateQueueScratch = { x: 0, z: 0 };
  private authLocked = false;
  private visibleSoldiersLastFrame = 0;
  private lastNavCacheOut = { x: 0, z: 0 };
  private spatialItemsScratch: (SpatialItem & { unit: UnitEntity })[] = [];
  private nearbyUnitsScratch: (SpatialItem & { unit: UnitEntity })[] = [];
  private nearbyObsScratch: StaticObstacleEntry[] = [];
  private followersScratch: MinimalSoldierInfo[] = [];
  private medicsScratch: UnitEntity[] = [];
  private unitByIdScratch = new Map<number, UnitEntity>();
  private stressRunning = false;

  constructor(
    container: HTMLElement,
    onSnapshot: (snap: GameSnapshot) => void,
    onSelectionBox: (rect: SelectionBoxRect) => void
  ) {
    this.container = container;
    this.onSnapshot = onSnapshot;
    this.onSelectionBox = onSelectionBox;
    this.bulletGeo.rotateX(Math.PI / 2);

    this.saveData = SaveManager.load();
    if (!this.saveData.strategy) {
      this.saveData.strategy = createDefaultStrategyState(this.saveData.capturedRegions);
    }
    this.audio.applyAudioSettings(this.saveData.settings.audioSettings);

    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.saveData.settings.realismLevel !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = this.skyColor;
    // Far horizon fog so the massive world stretches endlessly!
    this.scene.fog = new THREE.Fog('#9ec4e0', 110, 360);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmrem.dispose();

    const w = container.clientWidth || window.innerWidth;
    const h = Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(44, w / h, 0.5, 580);
    this.renderer.setSize(w, h, false);

    // Bright outdoor three-point daylight lighting (dynamically tuned by Day/Night cycle)
    this.hemiLight = new THREE.HemisphereLight(0xd8eeff, 0x5c6b42, 1.04);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff4dc, 2.3);
    this.sunLight.position.set(34, 48, 30);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    const sd = 60;
    this.sunLight.shadow.camera.left = -sd;
    this.sunLight.shadow.camera.right = sd;
    this.sunLight.shadow.camera.top = sd;
    this.sunLight.shadow.camera.bottom = -sd;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 160;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0x93c5fd, 0.58);
    this.rimLight.position.set(-40, 24, -36);
    this.scene.add(this.rimLight);

    this.textures = createProceduralTextures(
      this.renderer.capabilities.getMaxAnisotropy()
    );
    // Repeat grass richly across the enormous open world!
    this.textures.grass.repeat.set(160, 160);

    // Initialize hardware capability detector & reusable object pools
    const cap = DeviceCapabilityDetector.detect(this.isSoftwareGl);
    this.recommendedProfile = cap.recommended;
    this.deviceSummary = cap.summary;
    this.dynamicQuality = new DynamicQualityController(
      this.saveData.settings.performanceProfile && this.saveData.settings.performanceProfile !== 'auto'
        ? this.saveData.settings.performanceProfile
        : cap.recommended
    );
    this.armyFollow.setFormation(this.saveData.settings.activeFormation ?? 'follow');
    this.projectilePool = new ProjectilePool(this.bulletGeo, this.goldBulletMat, this.redBulletMat, 48);
    this.particlePool = new ParticlePool(this.particleGeo, 128);
    this.dustPool = new DustSpritePool(this.textures.speedDust, 24);

    // Register shared GPU geometries & materials in the active ResourceCache
    this.graphicsResourceCache.store('particleGeo', this.particleGeo, 2);
    this.graphicsResourceCache.store('bulletGeo', this.bulletGeo, 2);
    this.graphicsResourceCache.store('goldBulletMat', this.goldBulletMat, 2);
    this.graphicsResourceCache.store('redBulletMat', this.redBulletMat, 2);
    this.graphicsResourceCache.store('rippleGeo', this.rippleGeo, 2);
    this.graphicsResourceCache.store('coinGeo', this.coinGeo, 2);
    this.graphicsResourceCache.store('woodGeo', this.woodGeo, 2);
    this.graphicsResourceCache.store('stoneGeo', this.stoneGeo, 2);
    this.advancedGraphicsBackend = this.createAdvancedGraphicsBackend();

    this.scene.add(this.wallGroup);
    this.scene.add(this.perimeterGroup);
    this.scene.add(this.sectorWallsGroup);

    this.initExplorationFromSave();
    this.buildWorld();
    this.buildWeatherParticles();
    HamoosaGraphics.current = this.saveData.settings.realismLevel;
    this.applyGraphicsSettings(this.saveData.settings);
    this.rebuildWallsAndGuards();
    this.rebuildSectorOutpostWalls();
    this.updateDynamicBorderLine();
    this.rebuildAllBuildings();
    this.obstacleCollision.rebuildObstacles(this.obstacles);
    this.syncCastleStats();
    this.spawnWorldPickups();
    this.spawnStartingArmy();
    this.spawnEnemyGarrisons();
    this.updateCameraTransform();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitSnapshot();
    this.tick();
  }

  private isAr() {
    return this.saveData.settings.language === 'ar';
  }

  private msg(ar: string, en: string) {
    return this.isAr() ? ar : en;
  }

  private buildWorld() {
    // Enormous sunlit kingdom terrain that tiles seamlessly under King for infinite-feel exploration
    this.groundMat = new THREE.MeshStandardMaterial({
      map: this.textures.grass,
      bumpMap: this.textures.grassBump,
      bumpScale: 0.08,
      roughness: 0.92,
      metalness: 0.02,
    });
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(3200, 3200),
      this.groundMat
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.06;
    ground.receiveShadow = true;
    this.groundMesh = ground;
    this.scene.add(ground);

    // Royal courtyard stone floor (dynamically resized proportionally with inner castle & walls!)
    const courtyard = new THREE.Mesh(
      new THREE.PlaneGeometry(22.4, 19.0),
      new THREE.MeshStandardMaterial({
        map: this.textures.courtyard,
        roughness: 0.86,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      })
    );
    courtyard.rotation.x = -Math.PI / 2;
    courtyard.position.set(0, 0.01, -1.5);
    courtyard.receiveShadow = true;
    this.courtyardMesh = courtyard;
    this.scene.add(courtyard);

    // Vast royal highway network linking all 8 capturable centers & stretching far outward!
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0xb69566,
      roughness: 0.94,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const northSouthRoad = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1200), roadMat);
    northSouthRoad.rotation.x = -Math.PI / 2;
    northSouthRoad.position.set(0, 0.008, 0);
    northSouthRoad.receiveShadow = true;
    this.scene.add(northSouthRoad);

    const eastWestRoad = new THREE.Mesh(new THREE.PlaneGeometry(1200, 4.6), roadMat);
    eastWestRoad.rotation.x = -Math.PI / 2;
    eastWestRoad.position.set(0, 0.007, 20);
    eastWestRoad.receiveShadow = true;
    this.scene.add(eastWestRoad);

    // Sparkling wide river with 5 wooden bridges across the gigantic kingdom
    const river = new THREE.Mesh(
      new THREE.PlaneGeometry(14000, 3.6),
      new THREE.MeshStandardMaterial({
        color: 0x2b82b8,
        roughness: 0.16,
        metalness: 0.28,
        transparent: true,
        opacity: 0.9,
      })
    );
    river.rotation.x = -Math.PI / 2;
    river.position.set(0, 0.02, RIVER_Z);
    this.scene.add(river);

    for (const bx of BRIDGE_XS) {
      const bridge = buildWoodenBridge(6.2, 4.6, this.textures);
      bridge.position.set(bx, 0, RIVER_Z);
      this.scene.add(bridge);
    }

    // Building collision circles
    (Object.keys(BUILDING_DEFS) as BuildingId[]).forEach((id) => {
      const d = BUILDING_DEFS[id];
      this.obstacles.push({ x: d.position.x, z: d.position.z, r: d.radius });
    });

    // All 8 Capturable Centers & Grand Palaces (Regions 2..9)
    ALL_CAPTURABLE_REGIONS.forEach((rid) => {
      const def = REGION_DEFS[rid];
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(def.size.w, def.size.d),
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(def.tintHex),
          roughness: 0.9,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        })
      );
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(def.center.x, 0.002, def.center.z);
      floor.receiveShadow = true;
      this.scene.add(floor);

      const captured = this.saveData.capturedRegions.includes(rid);
      this.regionProgress.set(rid, captured ? 1 : 0);
      const palace = buildCapturablePalace(
        def.captureRadius,
        def.isGrandPalace,
        captured,
        this.textures
      );
      palace.root.position.set(def.center.x, 0, def.center.z);
      this.scene.add(palace.root);
      this.palaceZones.set(rid, palace);
    });

    // Scenic pine trees spaced cleanly away from highways and gates so army glides easily!
    const treeCoords: [number, number, number][] = [
      [-16, -15, 1.2], [-10, -19, 1.15], [10, -19, 1.15], [16, -15, 1.2],
      [-23, -12, 1.35], [-34, -8, 1.3], [-44, 0, 1.4], [-48, 32, 1.35],
      [23, -12, 1.35], [34, -8, 1.3], [44, 0, 1.4], [48, 32, 1.35],
      [-18, 36, 1.25], [18, 36, 1.25], [-16, 62, 1.35], [16, 62, 1.35],
      [-55, -24, 1.5], [55, -24, 1.5], [-56, 56, 1.45], [56, 56, 1.45],
      [-88, 6, 1.55], [-88, 38, 1.5], [88, 6, 1.55], [88, 38, 1.5],
      [-24, -64, 1.5], [24, -64, 1.5], [-32, -96, 1.6], [32, -96, 1.6],
      [-32, 100, 1.6], [32, 100, 1.6],
    ];
    for (const [tx, tz, sc] of treeCoords) {
      const tree = buildTreeModel(sc);
      tree.position.set(tx, 0, tz);
      tree.rotation.y = (tx * 1.3 + tz) % (Math.PI * 2);
      this.scene.add(tree);
      this.trees.push({ group: tree, phase: (tx + tz) * 0.17 });
      this.obstacles.push({ x: tx, z: tz, r: 0.95 * sc });
    }

    // ===== AAA Biome Details (Snow North, Gold East, Torches South/Castle, Rocks West) =====
    // 1. Snow patches & snowy rock clusters in North Hills (Regions 5 & 9)
    const snowSpots: [number, number, number, number][] = [
      [0, -34, 24, 22], [-10, -42, 12, 10], [11, -39, 13, 10],
      [0, -86, 36, 32], [-16, -92, 15, 13], [16, -90, 14, 12],
    ];
    for (const [sx, sz, sw, sd] of snowSpots) {
      const sp = buildSnowPatch(sw, sd, this.textures);
      sp.position.set(sx, 0.015, sz);
      this.scene.add(sp);
      this.detailProps.push(sp);
    }
    const northRocks: [number, number, number][] = [
      [-14, -34, 1.3], [14, -34, 1.2], [-18, -78, 1.6], [18, -78, 1.5],
      [-20, -96, 1.8], [20, -96, 1.7],
    ];
    for (const [rx, rz, sc] of northRocks) {
      const rock = buildRockCluster(sc, true);
      rock.position.set(rx, 0, rz);
      this.scene.add(rock);
      this.detailProps.push(rock);
    }

    // 2. Gleaming Gold Crystal outcrops in East Gold biome (Regions 3 & 7)
    const goldRocks: [number, number, number][] = [
      [38, 16, 1.0], [36, 28, 1.15], [62, 16, 1.3], [82, 20, 1.45], [76, 34, 1.25],
    ];
    for (const [gx, gz, sc] of goldRocks) {
      const cr = buildGoldCrystalCluster(sc);
      cr.position.set(gx, 0, gz);
      this.scene.add(cr);
      this.detailProps.push(cr);
    }

    // 3. Rock clusters framing West Forest biome (Regions 2 & 6)
    const westRocks: [number, number, number][] = [
      [-38, 16, 1.1], [-36, 28, 1.0], [-62, 16, 1.35], [-84, 24, 1.5],
    ];
    for (const [rx, rz, sc] of westRocks) {
      const rock = buildRockCluster(sc, false);
      rock.position.set(rx, 0, rz);
      this.scene.add(rock);
      this.detailProps.push(rock);
    }

    // 4. Warm flickering iron torches at Castle Gate & South Strongholds (glow warmly at dusk/night!)
    const torchPositions: [number, number][] = [
      [-4.6, 8.8], [4.6, 8.8],
      [-4.6, -11.8], [4.6, -11.8],
      [-5.8, 34], [5.8, 34],
      [-7.5, 80], [7.5, 80],
    ];
    for (const [tx, tz] of torchPositions) {
      const t = buildTorchBrazier();
      t.group.position.set(tx, 0, tz);
      this.scene.add(t.group);
      this.torches.push(t);
    }

    // Distant smooth rounded mountain horizon surrounding the vast empire
    const hillMat = new THREE.MeshStandardMaterial({ color: 0x3b633c, roughness: 0.94 });
    const ringCount = 18;
    for (let i = 0; i < ringCount; i++) {
      const a = (i / ringCount) * Math.PI * 2;
      const dist = 210 + (i % 3) * 28;
      const rad = 28 + (i % 4) * 10;
      const h = 18 + (i % 3) * 12;
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(rad, 14, 9, 0, Math.PI * 2, 0, Math.PI / 2),
        hillMat
      );
      m.scale.set(1.3, h / rad, 0.95);
      m.position.set(Math.cos(a) * dist, -0.5, Math.sin(a) * dist);
      this.scene.add(m);
    }
  }

  private initExplorationFromSave() {
    this.exploredSet = new Set(this.saveData.exploredCells);
    let maxD = 42;
    for (const key of this.exploredSet) {
      const comma = key.indexOf(',');
      if (comma === -1) continue;
      const gx = Number(key.slice(0, comma));
      const gz = Number(key.slice(comma + 1));
      const d = Math.hypot(gx * EXPLORE_CELL_SIZE, gz * EXPLORE_CELL_SIZE);
      if (d > maxD) maxD = d;
    }
    this.exploredMaxDist = maxD;
  }

  private recordKingExploration(kx: number, kz: number) {
    const minGx = Math.floor((kx - EXPLORE_REVEAL_RADIUS) / EXPLORE_CELL_SIZE);
    const maxGx = Math.ceil((kx + EXPLORE_REVEAL_RADIUS) / EXPLORE_CELL_SIZE);
    const minGz = Math.floor((kz - EXPLORE_REVEAL_RADIUS) / EXPLORE_CELL_SIZE);
    const maxGz = Math.ceil((kz + EXPLORE_REVEAL_RADIUS) / EXPLORE_CELL_SIZE);

    let added = false;
    let prevMax = this.exploredMaxDist;
    for (let gx = minGx; gx <= maxGx; gx++) {
      for (let gz = minGz; gz <= maxGz; gz++) {
        const cx = gx * EXPLORE_CELL_SIZE;
        const cz = gz * EXPLORE_CELL_SIZE;
        if (Math.hypot(cx - kx, cz - kz) <= EXPLORE_REVEAL_RADIUS + 4) {
          const key = `${gx},${gz}`;
          if (!this.exploredSet.has(key) && this.exploredSet.size < 5000) {
            this.exploredSet.add(key);
            added = true;
            const d = Math.hypot(cx, cz);
            if (d > this.exploredMaxDist) this.exploredMaxDist = d;
          }
        }
      }
    }
    const distFromOrigin = Math.hypot(kx, kz);
    if (distFromOrigin > this.exploredMaxDist) {
      this.exploredMaxDist = distFromOrigin;
    }

    if (added) {
      this.saveData.exploredCells = Array.from(this.exploredSet);
      if (this.exploredMaxDist - prevMax >= 16) {
        this.updateDynamicBorderLine();
      }
      if (this.exploredDirtyTimer <= 0) {
        this.exploredDirtyTimer = 2.0;
        this.persist();
      }
    }

    // Snap endless grass mesh under the King so terrain NEVER ends even far from home!
    if (this.groundMesh) {
      const snap = 20;
      this.groundMesh.position.x = Math.round(kx / snap) * snap;
      this.groundMesh.position.z = Math.round(kz / snap) * snap;
    }

    // Dynamically populate newly entered outer difficulty ring sectors with stronger red patrols!
    if (distFromOrigin > 58 && this.units.length < 130) {
      const sx = Math.floor(kx / 65);
      const sz = Math.floor(kz / 65);
      const skey = `${sx},${sz}`;
      if (!this.frontierSpawnedSectors.has(skey)) {
        this.frontierSpawnedSectors.add(skey);
        const ring = getDifficultyRingForDistance(distFromOrigin);
        const powerMult = ring.powerPercent / 100;
        const patrolX = kx + (kx >= 0 ? 22 : -22);
        const patrolZ = kz + (kz >= 0 ? 18 : -18);
        const redCount = Math.min(6, 2 + Math.floor(ring.index * 0.7));
        for (let i = 0; i < redCount; i++) {
          const ang = (i / redCount) * Math.PI * 2;
          this.spawnUnit(
            'red_soldier',
            patrolX + Math.cos(ang) * 4,
            patrolZ + Math.sin(ang) * 4,
            false,
            powerMult
          );
        }
        if (ring.index >= 3) {
          const giantCount = ring.index >= 5 ? 2 : 1;
          for (let g = 0; g < giantCount; g++) {
            this.spawnUnit('red_giant', patrolX + g * 3, patrolZ + 3.5, false, powerMult);
          }
        }
        // Spawn bonus frontier gold coin for exploring!
        const coin = new THREE.Mesh(
          new THREE.CylinderGeometry(0.46, 0.46, 0.14, 14),
          new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0x854d0e, emissiveIntensity: 0.5, roughness: 0.2, metalness: 0.92 })
        );
        coin.rotation.z = Math.PI / 2;
        coin.position.set(patrolX, 0.52, patrolZ);
        this.scene.add(coin);
        this.pickups.push({
          id: this.nextPickupId++,
          kind: 'coin',
          amount: 45 + ring.index * 25,
          mesh: coin,
          baseY: 0.52,
          phase: Math.random() * Math.PI * 2,
        });
      }
    }
  }

  /** Golden glowing expandable map border line showing directional conquered kingdom bounds */
  private updateDynamicBorderLine() {
    if (this.borderLine) {
      this.scene.remove(this.borderLine);
      this.borderLine.geometry.dispose();
      (this.borderLine.material as THREE.Material).dispose();
    }
    const b = getDirectionalMapBounds(this.saveData.capturedRegions, this.exploredMaxDist);
    const pts = [
      new THREE.Vector3(b.minX, 0.25, b.minZ),
      new THREE.Vector3(b.maxX, 0.25, b.minZ),
      new THREE.Vector3(b.maxX, 0.25, b.maxZ),
      new THREE.Vector3(b.minX, 0.25, b.maxZ),
    ];
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.78 });
    this.borderLine = new THREE.LineLoop(geo, mat);
    this.scene.add(this.borderLine);
  }

  /** Builds a defensive watch-wall strip at each captured center! */
  private rebuildSectorOutpostWalls() {
    while (this.sectorWallsGroup.children.length > 0) {
      this.sectorWallsGroup.remove(this.sectorWallsGroup.children[0]);
    }
    for (const rid of this.saveData.capturedRegions) {
      if (rid === 1) continue;
      const def = REGION_DEFS[rid];
      const wScale = def.isGrandPalace ? 1.25 : 1.0;
      const wL = buildCastleWallSegment(6.8 * wScale, this.textures, wScale, wScale);
      wL.position.set(def.center.x - 6.8 * wScale, 0, def.center.z - def.size.d * 0.42);
      const wR = buildCastleWallSegment(6.8 * wScale, this.textures, wScale, wScale);
      wR.position.set(def.center.x + 6.8 * wScale, 0, def.center.z - def.size.d * 0.42);
      const tL = buildWallCornerTower(this.textures, wScale, wScale, def.isGrandPalace);
      tL.position.set(def.center.x - 10.2 * wScale, 0, def.center.z - def.size.d * 0.42);
      const tR = buildWallCornerTower(this.textures, wScale, wScale, def.isGrandPalace);
      tR.position.set(def.center.x + 10.2 * wScale, 0, def.center.z - def.size.d * 0.42);
      this.sectorWallsGroup.add(wL, wR, tL, tR);
    }
  }

  /**
   * Rebuilds castle inner walls + HUGE 4-zone Camp Perimeter Wall (once unlocked & bought!)
   * scaled PROPORTIONALLY with Castle & Walls level, complete with Corner Bastion Towers & Gatehouse Pillars!
   */
  private rebuildWallsAndGuards() {
    while (this.wallGroup.children.length > 0) {
      this.wallGroup.remove(this.wallGroup.children[0]);
    }
    while (this.perimeterGroup.children.length > 0) {
      this.perimeterGroup.remove(this.perimeterGroup.children[0]);
    }
    this.wallGuards = [];

    const castleLvl = this.saveData.buildings.castle;
    const wallsLvl = this.saveData.buildings.walls;

    // Proportional courtyard expansion keeping castle keep, side buildings, and ramparts balanced!
    const halfX = 11.2 + (castleLvl - 1) * 1.15 + (wallsLvl - 1) * 0.3;
    const minZ = -11.0 - (castleLvl - 1) * 1.0 - (wallsLvl - 1) * 0.28;
    const maxZ = 8.0 + (castleLvl - 1) * 0.9 + (wallsLvl - 1) * 0.28;
    const gateHalf = 3.2 + (castleLvl - 1) * 0.12;
    this.innerWallBounds = { halfX, minZ, maxZ };

    const heightScale = 1 + (wallsLvl - 1) * 0.14 + (castleLvl - 1) * 0.05;
    const thicknessScale = 1 + (wallsLvl - 1) * 0.08 + (castleLvl - 1) * 0.04;
    const guardY = 2.08 * heightScale;

    // Sync courtyard cobblestone floor to exact inner wall footprint!
    if (this.courtyardMesh) {
      const cw = halfX * 2;
      const cd = maxZ - minZ;
      this.courtyardMesh.scale.set(cw / 22.4, cd / 19.0, 1);
      this.courtyardMesh.position.set(0, 0.01, (minZ + maxZ) * 0.5);
    }

    const addSeg = (
      parent: THREE.Group,
      len: number,
      x: number,
      z: number,
      ry = 0,
      hs = heightScale,
      ts = thicknessScale
    ) => {
      const seg = buildCastleWallSegment(len, this.textures, hs, ts);
      seg.position.set(x, 0, z);
      seg.rotation.y = ry;
      parent.add(seg);
    };

    // Inner Castle Ramparts (South, North, West, East) sized precisely around innerWallBounds
    const fbLen = Math.max(4, halfX - gateHalf);
    const fbCenterX = gateHalf + fbLen / 2;
    const sideLen = maxZ - minZ;
    const sideCenterZ = (minZ + maxZ) * 0.5;

    addSeg(this.wallGroup, fbLen, -fbCenterX, minZ);
    addSeg(this.wallGroup, fbLen, fbCenterX, minZ);
    addSeg(this.wallGroup, fbLen, -fbCenterX, maxZ);
    addSeg(this.wallGroup, fbLen, fbCenterX, maxZ);
    addSeg(this.wallGroup, sideLen, -halfX, sideCenterZ, Math.PI / 2);
    addSeg(this.wallGroup, sideLen, halfX, sideCenterZ, Math.PI / 2);

    // 4 Corner Bastion Towers uniting rampart corners seamlessly!
    const corners: [number, number][] = [
      [-halfX, minZ],
      [halfX, minZ],
      [-halfX, maxZ],
      [halfX, maxZ],
    ];
    for (const [cx, cz] of corners) {
      const bastion = buildWallCornerTower(this.textures, heightScale, thicknessScale, false);
      bastion.position.set(cx, 0, cz);
      this.wallGroup.add(bastion);
    }

    // Twin golden gatehouse pillars framing main South & North entrances!
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x1e242e, roughness: 0.42, metalness: 0.56 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.2, metalness: 0.92 });
    for (const gz of [maxZ, minZ]) {
      for (const px of [-gateHalf, gateHalf]) {
        const pH = 3.1 * heightScale;
        const pR = 0.68 * thicknessScale;
        const p = new THREE.Mesh(new THREE.CylinderGeometry(pR * 0.92, pR, pH, 12), pillarMat);
        p.position.set(px, pH / 2, gz);
        p.castShadow = true;
        this.wallGroup.add(p);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(pR * 1.15, pR * 0.98, 0.35 * heightScale, 12), goldMat);
        cap.position.set(px, pH + 0.14 * heightScale, gz);
        this.wallGroup.add(cap);
        if (gz === maxZ) {
          const flag = new THREE.Mesh(
            new THREE.BoxGeometry(0.92 * thicknessScale, 1.45 * heightScale, 0.06),
            new THREE.MeshStandardMaterial({ color: px < 0 ? 0x0f2d9c : 0xfacc15, roughness: 0.65 })
          );
          flag.position.set(px, pH * 0.7, gz + 0.68 * thicknessScale);
          this.wallGroup.add(flag);
        }
      }
    }

    // Twin breakable 3D Palace Gate Barricade Doors (South & North) — break after 5 fiery enemy shots!
    this.palaceGateGroups = [];
    this.palaceGateWoodMat = new THREE.MeshStandardMaterial({
      color: 0x6b3f1f,
      roughness: 0.72,
      metalness: 0.22,
    });
    const bandMat = new THREE.MeshStandardMaterial({
      color: 0xd9a01b,
      roughness: 0.35,
      metalness: 0.85,
    });
    const doorW = Math.max(2.4, gateHalf * 0.94);
    const doorH = 2.75 * heightScale;
    const doorD = 0.34 * thicknessScale;
    for (const gz of [maxZ, minZ]) {
      const gGroup = new THREE.Group();
      gGroup.position.set(0, 0, gz);

      const leftDoor = new THREE.Mesh(
        new THREE.BoxGeometry(doorW, doorH, doorD),
        this.palaceGateWoodMat
      );
      leftDoor.position.set(-doorW / 2, doorH / 2, 0);
      leftDoor.castShadow = true;
      leftDoor.receiveShadow = true;
      for (const by of [-doorH * 0.25, doorH * 0.25]) {
        const band = new THREE.Mesh(new THREE.BoxGeometry(doorW * 0.96, 0.16, doorD + 0.08), bandMat);
        band.position.set(0, by, 0);
        leftDoor.add(band);
      }

      const rightDoor = new THREE.Mesh(
        new THREE.BoxGeometry(doorW, doorH, doorD),
        this.palaceGateWoodMat
      );
      rightDoor.position.set(doorW / 2, doorH / 2, 0);
      rightDoor.castShadow = true;
      rightDoor.receiveShadow = true;
      for (const by of [-doorH * 0.25, doorH * 0.25]) {
        const band = new THREE.Mesh(new THREE.BoxGeometry(doorW * 0.96, 0.16, doorD + 0.08), bandMat);
        band.position.set(0, by, 0);
        rightDoor.add(band);
      }

      gGroup.add(leftDoor, rightDoor);
      this.wallGroup.add(gGroup);
      this.palaceGateGroups.push({ group: gGroup, leftDoor, rightDoor, z: gz });
    }
    this.updatePalaceGateVisuals();

    this.wallControlBoxes = [];

    // Helper to mount a 3D guard tent, interactive golden square marker, and exact assigned shooters on any wall side!
    const mountWallPost = (
      parent: THREE.Group,
      wallId: WallSideId,
      tx: number,
      ty: number,
      tz: number,
      ry: number,
      sqOffsetX: number,
      sqOffsetZ: number,
      isOuter: boolean,
      guardPositions: [number, number, number][]
    ) => {
      const tent = buildWallTent(isOuter);
      tent.position.set(tx, ty, tz);
      tent.rotation.y = ry;
      parent.add(tent);

      const sq = buildWallControlSquare(wallId);
      sq.position.set(tx + sqOffsetX, ty + 2.25, tz + sqOffsetZ);
      sq.rotation.y = ry;
      parent.add(sq);
      this.wallControlBoxes.push(sq);

      const count = Math.max(0, Math.min(guardPositions.length, this.saveData.wallGarrisons[wallId] ?? 2));
      for (let i = 0; i < count; i++) {
        this.spawnWallGuard(parent, guardPositions[i][0], ty, guardPositions[i][1], guardPositions[i][2]);
      }
    };

    const innerGuardSlots: [number, number, number][] = [
      [-gateHalf - 2.6, maxZ, 0],
      [gateHalf + 2.6, maxZ, 0],
      [-halfX + 1.8, maxZ, 0],
      [halfX - 1.8, maxZ, 0],
      [-gateHalf - 2.6, minZ, Math.PI],
      [gateHalf + 2.6, minZ, Math.PI],
      [-halfX, sideCenterZ + 2.5, -Math.PI / 2],
      [halfX, sideCenterZ + 2.5, Math.PI / 2],
      [-gateHalf - 5.2, maxZ, 0],
      [gateHalf + 5.2, maxZ, 0],
      [-halfX + 1.8, minZ, Math.PI],
      [halfX - 1.8, minZ, Math.PI],
    ];
    mountWallPost(
      this.wallGroup,
      'inner',
      -gateHalf - 4.2,
      guardY,
      maxZ,
      0,
      0,
      0.9,
      false,
      innerGuardSlots
    );

    // Grand Outer 4-Zone Protective Perimeter Wall around the entire camp — scaled proportionally!
    if (this.saveData.perimeterWallBought) {
      const ph = PERIMETER_HALF;
      const ohs = 1.38 + (wallsLvl - 1) * 0.11 + (castleLvl - 1) * 0.04;
      const ots = 1.18 + (wallsLvl - 1) * 0.08 + (castleLvl - 1) * 0.04;
      const pgY = 2.08 * ohs;

      addSeg(this.perimeterGroup, 36, -26, -ph, 0, ohs, ots);
      addSeg(this.perimeterGroup, 36, 26, -ph, 0, ohs, ots);
      addSeg(this.perimeterGroup, 36, -26, ph, 0, ohs, ots);
      addSeg(this.perimeterGroup, 36, 26, ph, 0, ohs, ots);
      addSeg(this.perimeterGroup, 36, -ph, -26, Math.PI / 2, ohs, ots);
      addSeg(this.perimeterGroup, 36, -ph, 26, Math.PI / 2, ohs, ots);
      addSeg(this.perimeterGroup, 36, ph, -26, Math.PI / 2, ohs, ots);
      addSeg(this.perimeterGroup, 36, ph, 26, Math.PI / 2, ohs, ots);

      // 4 massive corner fortress towers on the grand outer wall
      for (const [ox, oz] of [[-ph, -ph], [ph, -ph], [-ph, ph], [ph, ph]]) {
        const ot = buildWallCornerTower(this.textures, ohs, ots, true);
        ot.position.set(ox, 0, oz);
        this.perimeterGroup.add(ot);
      }

      // Twin gatehouse watchtowers flanking all 4 wide outer gates
      for (const [gx, gz] of [[-7.2, ph], [7.2, ph], [-7.2, -ph], [7.2, -ph], [-ph, -7.2], [-ph, 7.2], [ph, -7.2], [ph, 7.2]]) {
        const gt = buildWallCornerTower(this.textures, ohs * 0.92, ots * 0.85, false);
        gt.position.set(gx, 0, gz);
        this.perimeterGroup.add(gt);
      }

      const outerLine = (fixed: number, horiz: boolean, ry: number): [number, number, number][] => {
        const offs = [-11, 11, -18, 18, -26, 26, -34, 34, -14, 14, -22, 22];
        return offs.map((v) => (horiz ? [v, fixed, ry] : [fixed, v, ry]));
      };
      mountWallPost(this.perimeterGroup, 'south', 15, pgY, ph, 0, 0, 1.0, true, outerLine(ph, true, 0));
      mountWallPost(this.perimeterGroup, 'north', -15, pgY, -ph, Math.PI, 0, -1.0, true, outerLine(-ph, true, Math.PI));
      mountWallPost(this.perimeterGroup, 'west', -ph, pgY, 15, -Math.PI / 2, -1.0, 0, true, outerLine(-ph, false, -Math.PI / 2));
      mountWallPost(this.perimeterGroup, 'east', ph, pgY, -15, Math.PI / 2, 1.0, 0, true, outerLine(ph, false, Math.PI / 2));
    }
  }

  private spawnWallGuard(parent: THREE.Group, x: number, y: number, z: number, ry: number) {
    const visual = buildUnitModel('blue_guard', 0.9, this.textures);
    visual.root.position.set(x, y, z);
    visual.root.rotation.y = ry;
    visual.hpBarGroup.visible = false;
    visual.selectRing.visible = false;
    visual.hitBox.visible = false;
    visual.rightArm.rotation.x = -0.55;
    visual.winterGroup.visible = this.saveData.winterGearBought;
    parent.add(visual.root);
    this.wallGuards.push({
      visual,
      cooldownLeft: 0.35 + Math.random() * 0.5,
      attackAnim: 0,
      basePos: new THREE.Vector3(x, y, z),
    });
  }

  private rebuildAllBuildings() {
    (Object.keys(BUILDING_DEFS) as BuildingId[]).forEach((id) => {
      this.rebuildBuilding(id);
    });
  }

  private rebuildBuilding(id: BuildingId) {
    const old = this.buildings.get(id);
    if (old) this.scene.remove(old.root);
    const def = BUILDING_DEFS[id];
    const refs = buildBuildingModel(id, this.saveData.buildings[id], this.textures);
    refs.root.position.set(def.position.x, 0, def.position.z);
    refs.hitBox.userData = { buildingId: id };
    this.scene.add(refs.root);
    this.buildings.set(id, refs);
  }

  private syncCastleStats() {
    const lvl = this.saveData.buildings.castle;
    this.castleMaxHp = BUILDING_DEFS.castle.baseHp + (lvl - 1) * 350;
    if (this.castleHp <= 0 || this.castleHp > this.castleMaxHp) {
      this.castleHp = this.castleMaxHp;
    }
  }

  private spawnWorldPickups() {
    for (const p of this.pickups) this.scene.remove(p.mesh);
    this.pickups = [];

    const coinMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0x854d0e,
      emissiveIntensity: 0.45,
      roughness: 0.2,
      metalness: 0.92,
    });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x8c5a32, roughness: 0.85 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.8 });

    const coinPositions: [number, number][] = [
      [0, 5.2], [0, 8.6], [0, 14.5], [0, 18], [0, 22], [0, 26],
      [-6, 20], [-12, 20], [-18, 20], [6, 20], [12, 20], [18, 20],
      [0, -14], [0, -20], [0, -26],
      [-28, 6.5], [28, 6.5], [-4.5, 2.5], [4.5, 2.5],
      [-48, 20], [48, 20], [0, 56], [0, -56],
    ];
    for (const [x, z] of coinPositions) {
      const m = new THREE.Mesh(this.coinGeo, coinMat);
      m.rotation.x = Math.PI / 2;
      m.position.set(x, 0.72, z);
      this.scene.add(m);
      this.pickups.push({
        id: this.nextPickupId++,
        kind: 'coin',
        amount: 35,
        mesh: m,
        baseY: 0.72,
        phase: Math.random() * Math.PI * 2,
      });
    }

    const woodSpots: [number, number][] = [
      [-12, 15.5], [-20, 15.5], [12, 15.5], [-6, -22],
    ];
    for (const [x, z] of woodSpots) {
      const m = new THREE.Mesh(this.woodGeo, woodMat);
      m.position.set(x, 0.42, z);
      this.scene.add(m);
      this.pickups.push({
        id: this.nextPickupId++,
        kind: 'wood',
        amount: 32,
        mesh: m,
        baseY: 0.42,
        phase: Math.random() * Math.PI * 2,
      });
    }

    const stoneSpots: [number, number][] = [
      [14, 24], [20, 15.5], [-8, 27], [6, -22],
    ];
    for (const [x, z] of stoneSpots) {
      const m = new THREE.Mesh(this.stoneGeo, stoneMat);
      m.position.set(x, 0.48, z);
      this.scene.add(m);
      this.pickups.push({
        id: this.nextPickupId++,
        kind: 'stone',
        amount: 32,
        mesh: m,
        baseY: 0.48,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  private getPlayerUnitStats(kind: UnitKind) {
    const def = UNIT_DEFS[kind];
    const wDef = WEAPON_DEFS[this.saveData.equippedWeapon] ?? WEAPON_DEFS.wooden_sword;
    const hpMult = 1 + this.saveData.upgrades.health * 0.2 + wDef.hpBonusPct / 100;
    const dmgMult =
      1 +
      this.saveData.upgrades.damage * 0.2 +
      (this.saveData.buildings.barracks - 1) * 0.08 +
      wDef.dmgBonusPct / 100;
    const spdMult = 1 + this.saveData.upgrades.speed * 0.12 + wDef.speedBonusPct / 100;
    const rangeMult = 1 + wDef.rangeBonusPct / 100;
    const cdMult = Math.max(0.48, 1 - wDef.fireRateBonusPct / 100);
    return {
      maxHp: Math.round(def.maxHealth * hpMult),
      damage: Math.round(def.damage * dmgMult),
      speed: def.speed * spdMult,
      attackRange: def.attackRange * rangeMult,
      attackCooldown: Math.max(0.22, def.attackCooldown * cdMult),
      hasGun: def.hasGun,
    };
  }

  /** Spawns a unit with explicit powerMultiplier (e.g. 0.5x = 50%, 1.0x = 100%, 1.5x = 150%...) */
  private spawnUnit(
    kind: UnitKind,
    x: number,
    z: number,
    selected = false,
    powerMultiplier = 1.0
  ): UnitEntity {
    const def = UNIT_DEFS[kind];
    const isPlayer = def.team === 'player';
    const stats = isPlayer
      ? this.getPlayerUnitStats(kind)
      : {
          maxHp: Math.max(20, Math.round(def.maxHealth * powerMultiplier)),
          damage: Math.max(3, Math.round(def.damage * powerMultiplier)),
          speed: def.speed,
          attackRange: def.attackRange,
          attackCooldown: def.attackCooldown,
          hasGun: def.hasGun,
        };

    const visual = buildUnitModel(kind, def.scale, this.textures);
    visual.root.position.set(x, 0, z);
    visual.winterGroup.visible = isPlayer && this.saveData.winterGearBought;
    const id = this.nextUnitId++;
    visual.hitBox.userData = { unitId: id };
    visual.selectRing.visible = selected;
    this.scene.add(visual.root);

    const mass =
      kind === 'red_giant'
        ? 4.2
        : kind === 'blue_strong' || kind === 'blue_captain'
          ? 1.7
          : kind === 'king'
            ? 2.2
            : 1.0;

    const entity: UnitEntity = {
      id,
      kind,
      team: def.team,
      hp: stats.maxHp,
      maxHp: stats.maxHp,
      damage: stats.damage,
      speed: stats.speed,
      mass,
      attackRange: stats.attackRange,
      attackCooldown: stats.attackCooldown,
      cooldownLeft: 0,
      hasGun: stats.hasGun,
      state: isPlayer && kind !== 'king' ? 'follow' : 'idle',
      destination: new THREE.Vector3(x, 0, z),
      targetId: null,
      selected,
      walkPhase: Math.random() * Math.PI * 2,
      attackAnim: 0,
      flashTimer: 0,
      vx: 0,
      vz: 0,
      recoilPitch: 0,
      bankAngle: 0,
      strafeSign: id % 2 === 0 ? 1 : -1,
      stepAudioTimer: 0,
      lastPosX: x,
      lastPosZ: z,
      stuckTimer: 0,
      detourDir: Math.random() > 0.5 ? 1 : -1,
      visual,
    };
    this.units.push(entity);
    return entity;
  }

  private spawnStartingArmy() {
    this.spawnUnit('king', 0, 2.2, true);

    let idx = 0;
    for (const kind of RECRUITABLE_KINDS) {
      const count = this.saveData.armyCounts[kind];
      for (let i = 0; i < count; i++) {
        if (this.units.length >= MAX_LIVE_BLUE_TROOPS + 1) {
          this.reserveArmy++;
          continue;
        }
        const col = (idx % 4) - 1.5;
        const row = Math.floor(idx / 4);
        this.spawnUnit(kind, col * 1.65, 4.2 + row * 1.5, false);
        idx++;
      }
    }
  }

  /**
   * Spawns enemies at EVERY uncaptured center using its exact tiered power multiplier:
   * Zone 2: 50% (0.5x), Zone 3: 100% (1.0x), Zone 4: 150% (1.5x), Zone 5: 200% (2.0x)...
   */
  /** Update palace gate door visual damage/scorch/collapse based on remaining fiery hits (5 -> 0) */
  private updatePalaceGateVisuals() {
    if (!this.palaceGateWoodMat) return;
    const ratio = this.palaceGateHits / this.palaceGateMaxHits;
    if (this.palaceGateBroken || this.palaceGateHits <= 0) {
      this.palaceGateWoodMat.color.setHex(0x1f120b);
      this.palaceGateWoodMat.emissive.setHex(0x330d00);
      for (const g of this.palaceGateGroups) {
        g.leftDoor.rotation.set(-0.95, 0.55, 0.18);
        g.rightDoor.rotation.set(-0.92, -0.58, -0.18);
        g.leftDoor.position.y = 0.35;
        g.rightDoor.position.y = 0.35;
      }
      return;
    }
    const baseColor = new THREE.Color(0x6b3f1f);
    const scorchedColor = new THREE.Color(0x2d180e);
    this.palaceGateWoodMat.color.copy(scorchedColor).lerp(baseColor, ratio);
    this.palaceGateWoodMat.emissive.setHex(ratio <= 0.4 ? 0x551a00 : ratio <= 0.6 ? 0x260900 : 0x000000);
    const tilt = (1 - ratio) * 0.14;
    for (const g of this.palaceGateGroups) {
      g.leftDoor.rotation.set(0, 0, tilt);
      g.rightDoor.rotation.set(0, 0, -tilt);
      const h = (g.leftDoor.geometry as THREE.BoxGeometry).parameters.height;
      g.leftDoor.position.y = h / 2;
      g.rightDoor.position.y = h / 2;
    }
  }

  /** Apply one fiery enemy weapon hit to the palace gate (breaks after 5 hits!) */
  private damagePalaceGate(hitPos: THREE.Vector3) {
    if (this.palaceGateBroken || this.palaceGateHitCooldown > 0) return;
    this.palaceGateHitCooldown = 0.75;
    this.palaceGateHits = Math.max(0, this.palaceGateHits - 1);
    this.updatePalaceGateVisuals();
    this.spawnBurst(hitPos.clone().setY(1.6), 0xff5a00, 14);
    this.cameraShake = Math.max(this.cameraShake, 0.25);

    if (this.palaceGateHits <= 0) {
      this.palaceGateBroken = true;
      this.updatePalaceGateVisuals();
      this.spawnBurst(hitPos.clone().setY(1.8), 0xff3b00, 32);
      this.cameraShake = 0.65;
      this.audio.playWaveHorn();
      this.showNotice(
        this.msg(
          'انكسرت بوابة القصر بعد 5 ضربات نارية من أسلحة العدو! الأعداء يدخلون — أصلحها فوراً!',
          'Palace gate broken after 5 fiery enemy hits! Repair it immediately!'
        ),
        'warning'
      );
    } else {
      this.audio.playArmorHit();
      this.showNotice(
        this.msg(
          `ضربة نارية على بوابة القصر! المتبقي قبل الكسر: ${this.palaceGateHits}/${this.palaceGateMaxHits}`,
          `Fiery hit on Palace Gate! Remaining: ${this.palaceGateHits}/${this.palaceGateMaxHits}`
        ),
        'warning'
      );
    }
    this.emitSnapshot();
  }

  repairPalaceGate(silent = false): boolean {
    if (!this.palaceGateBroken && this.palaceGateHits >= this.palaceGateMaxHits) {
      if (!silent) {
        this.showNotice(this.msg('بوابة القصر سليمة (5/5).', 'Palace gate is intact (5/5).'), 'info');
      }
      return false;
    }
    const coinCost = 90;
    const woodCost = 20;
    if (this.saveData.coins < coinCost || this.saveData.wood < woodCost) {
      if (!silent) {
        this.showNotice(
          this.msg(`تحتاج ${coinCost}💰 و${woodCost}🪵 لإصلاح بوابة القصر.`, `Need ${coinCost}💰 & ${woodCost}🪵 to repair the gate.`),
          'warning'
        );
      }
      return false;
    }
    this.saveData.coins -= coinCost;
    this.saveData.wood -= woodCost;
    this.palaceGateHits = this.palaceGateMaxHits;
    this.palaceGateBroken = false;
    this.updatePalaceGateVisuals();
    this.spawnBurst(new THREE.Vector3(0, 1.8, this.innerWallBounds.maxZ), 0x10b981, 20);
    this.audio.playUpgrade();
    this.persist();
    if (!silent) {
      this.showNotice(
        this.msg('تم إصلاح وتدعيم بوابة القصر بالكامل (5/5)!', 'Palace gate fully repaired (5/5)!'),
        'success'
      );
    }
    this.emitSnapshot();
    return true;
  }

  /** Compute a spawn coordinate at the far outer edge of the active directional map (well away from the castle gate!) */
  private getFarMapEdgeSpawn(
    side: 'south' | 'north' | 'east' | 'west',
    spread = 10,
    depthOffset = 0
  ): { x: number; z: number } {
    const bounds = getDirectionalMapBounds(this.saveData.capturedRegions, this.exploredMaxDist);
    const lateral = (Math.random() - 0.5) * spread * 2;
    const pickDist = (sideExtent: number) => {
      const targetDist = Math.max(PERIMETER_HALF + 8, Math.min(sideExtent - 4, 155)) + depthOffset;
      return Math.min(targetDist, Math.max(PERIMETER_HALF + 5, sideExtent - 2.5));
    };
    if (side === 'south') return { x: lateral, z: pickDist(bounds.maxZ) };
    if (side === 'north') return { x: lateral, z: -pickDist(-bounds.minZ) };
    if (side === 'east') return { x: pickDist(bounds.maxX), z: lateral };
    return { x: -pickDist(-bounds.minX), z: lateral };
  }

  private getEdgeSideLabel(side: 'south' | 'north' | 'east' | 'west'): { ar: string; en: string } {
    if (side === 'south') return { ar: 'أقصى الجنوب', en: 'far south edge' };
    if (side === 'north') return { ar: 'أقصى الشمال', en: 'far north edge' };
    if (side === 'east') return { ar: 'أقصى الشرق', en: 'far east edge' };
    return { ar: 'أقصى الغرب', en: 'far west edge' };
  }

  private spawnEnemyGarrisons() {
    // Distant scout patrol spawns at the far southern edge of the map (never right at the castle gate!)
    const s1 = this.getFarMapEdgeSpawn('south', 6);
    const s2 = this.getFarMapEdgeSpawn('south', 6);
    this.spawnUnit('red_soldier', s1.x, s1.z, false, 0.5);
    this.spawnUnit('red_soldier', s2.x, s2.z, false, 0.5);

    ALL_CAPTURABLE_REGIONS.forEach((rid) => {
      if (this.saveData.capturedRegions.includes(rid)) return;
      const def = REGION_DEFS[rid];
      const mult = def.powerPercent / 100;
      for (const s of def.enemySpawns) {
        this.spawnUnit(s.kind, s.x, s.z, false, mult);
      }
    });
  }

  private syncArmyCountsToSave() {
    const counts: Record<RecruitableKind, number> = {
      blue_regular: 0,
      blue_fast: 0,
      blue_guard: 0,
      blue_strong: 0,
      blue_captain: 0,
      blue_medic: 0,
    };
    for (const u of this.units) {
      if (u.team === 'player' && u.kind !== 'king') {
        counts[u.kind as RecruitableKind]++;
      }
    }
    this.saveData.armyCounts = counts;
    if (!this.armyResetCounts) {
      this.armyResetCounts = { ...counts };
    } else {
      for (const k of RECRUITABLE_KINDS) {
        if (counts[k] > this.armyResetCounts[k]) {
          this.armyResetCounts[k] = counts[k];
        }
      }
    }
  }

  private showNotice(text: string, kind: 'info' | 'success' | 'warning' = 'info') {
    this.noticeText = text;
    this.noticeKind = kind;
    this.noticeTimer = 3.2;
    this.emitSnapshot();
  }

  private grantXp(amount: number) {
    this.saveData.xp += amount;
    let leveled = false;
    while (this.saveData.xp >= getXpToNext(this.saveData.playerLevel)) {
      this.saveData.xp -= getXpToNext(this.saveData.playerLevel);
      this.saveData.playerLevel++;
      this.saveData.gems += 2;
      leveled = true;
    }
    if (leveled) {
      this.audio.playUpgrade();
      this.showNotice(
        this.msg(
          `ارتقى الملك حموصة إلى المستوى ${this.saveData.playerLevel}! (+2 جوهرة)`,
          `King Hamousa reached Lv ${this.saveData.playerLevel}! (+2 Gems)`
        ),
        'success'
      );
    }
  }

  // ===== Public UI Controls =====

  startGame() {
    this.audio.unlock();
    this.started = true;
    this.paused = false;
    this.audio.playRecruit();
    this.showNotice(
      this.msg(
        'انطلق يا ملك حموصة! احتل المراكز لتوسيع الخريطة وفتح سور الحماية.',
        'Charge! Capture centers to expand the map & unlock the Perimeter Wall.'
      ),
      'info'
    );
    this.emitSnapshot();
  }

  togglePause() {
    this.paused = !this.paused;
    this.emitSnapshot();
  }

  continueAfterVictory() {
    this.roundVictoryOpen = false;
    this.emitSnapshot();
  }

  closeBuildingPanel() {
    this.activeBuildingPanel = null;
    this.emitSnapshot();
  }

  openBuildingPanel(id: BuildingId) {
    this.activeBuildingPanel = id;
    this.emitSnapshot();
  }

  setPlatform(platform: PlatformType, markSelected = true) {
    this.saveData.selectedPlatform = platform;
    if (markSelected) this.saveData.platformSelected = true;
    this.persist();
    this.emitSnapshot();
  }

  updateSettings(partial: Partial<GameSettings>) {
    this.saveData.settings = { ...this.saveData.settings, ...partial };
    if (partial.audioSettings) {
      this.audio.applyAudioSettings(this.saveData.settings.audioSettings);
    } else if (partial.sfxVolume !== undefined || partial.musicVolume !== undefined) {
      this.audio.setVolumes(
        this.saveData.settings.sfxVolume,
        this.saveData.settings.musicVolume
      );
    }
    this.applyGraphicsSettings(this.saveData.settings);
    this.persist();
    this.emitSnapshot();
  }

  getAudioProfilerStats(): AudioProfilerStats {
    return this.audio.getProfilerStats();
  }

  runAudioStressTest(soldiersCount: number, scenario: string): AudioStressTestReport {
    return this.audio.runStressTest(soldiersCount, scenario);
  }

  previewMusicState(state: MusicState) {
    this.audio.setMusicState(state, state === 'combat' || state === 'siege' ? 0.85 : 0.4);
  }

  previewCommanderCall(role: CommanderRole) {
    this.audio.playCommanderCall(role, 'battle');
  }

  /** Reduces all yellow/gold coin earning speed to 20% (5x slower progression). */
  private scaleCoins(amount: number): number {
    if (amount <= 0) return 0;
    return Math.max(1, Math.round(amount * 0.2));
  }

  /**
   * Executes ANY tip sent by «حموضه الأصلي» directly at +25% higher cost than original price.
   */
  executeAdvisorTip(
    action:
      | 'winter_gear'
      | 'summon_medic'
      | 'upgrade_weapons'
      | 'upgrade_autospawn'
      | 'buy_bulk20'
      | 'repair_gate'
      | 'hire_spy'
      | 'buy_siege_gear'
      | 'upgrade_walls'
      | 'boost_resources'
  ): boolean {
    const prem = (base: number) => Math.ceil(base * 1.25);

    if (action === 'winter_gear') {
      if (this.saveData.winterGearBought) return false;
      const cost = prem(WINTER_GEAR_COST);
      if (this.saveData.coins < cost) {
        this.showNotice(this.msg(`تحتاج ${cost}💰 لتنفيذ نصيحة حموضه الأصلي (+25%)`, `Need ${cost}💰 (+25% tip fee)`), 'warning');
        return false;
      }
      this.saveData.coins -= cost;
      this.saveData.winterGearBought = true;
      this.audio.playUpgrade();
      this.persist();
      this.showNotice(this.msg(`تم تنفيذ نصيحة حموضه الأصلي: ملابس شتوية (${cost}💰)!`, `Executed tip: Winter Gear (${cost}💰)!`), 'success');
      this.emitSnapshot();
      return true;
    }

    if (action === 'summon_medic') {
      const baseCost = getRecruitCost('blue_medic', this.saveData.buildings.barracks).coins;
      const cost = prem(baseCost);
      const extraFee = cost - baseCost;
      if (this.saveData.coins < cost) {
        this.showNotice(this.msg(`تحتاج ${cost}💰 لطلب المسعف عبر حموضه الأصلي (+25%)`, `Need ${cost}💰 (+25% tip fee)`), 'warning');
        return false;
      }
      const prevCount = this.units.filter((u) => u.kind === 'blue_medic').length;
      this.saveData.coins -= extraFee;
      this.summonOrBuyMedic();
      const afterCount = this.units.filter((u) => u.kind === 'blue_medic').length;
      if (afterCount === prevCount && prevCount === 0) {
        this.saveData.coins += extraFee;
        return false;
      }
      this.showNotice(this.msg(`تم تنفيذ نصيحة حموضه الأصلي: استدعاء الطبيب (${cost}💰)!`, `Executed tip: Summoned Medic (${cost}💰)!`), 'success');
      this.persist();
      this.emitSnapshot();
      return true;
    }

    if (action === 'upgrade_weapons') {
      const baseCost = getUpgradeCost('damage', this.saveData.upgrades.damage).coins;
      const extraFee = prem(baseCost) - baseCost;
      if (this.saveData.coins < baseCost + extraFee) {
        this.showNotice(this.msg(`تحتاج ${baseCost + extraFee}💰 لتطوير الأسلحة عبر النصيحة (+25%)`, `Need ${baseCost + extraFee}💰 (+25% tip fee)`), 'warning');
        return false;
      }
      this.saveData.coins -= extraFee;
      this.upgradeArmy('damage');
      this.showNotice(this.msg(`تم تنفيذ نصيحة حموضه الأصلي (+25%): ترقية الأسلحة!`, `Executed tip (+25%): Weapons upgraded!`), 'success');
      return true;
    }

    if (action === 'upgrade_autospawn') {
      const baseCost = getAutoSpawnUpgradeCost(this.saveData.autoSpawnLevel);
      const extraFee = prem(baseCost) - baseCost;
      if (this.saveData.coins < baseCost + extraFee) {
        this.showNotice(this.msg(`تحتاج ${baseCost + extraFee}💰 لترقية التوليد عبر النصيحة (+25%)`, `Need ${baseCost + extraFee}💰 (+25% tip fee)`), 'warning');
        return false;
      }
      this.saveData.coins -= extraFee;
      this.upgradeAutoSpawn();
      return true;
    }

    if (action === 'buy_bulk20') {
      const baseCost = getBulk20Cost(this.saveData.bulk20Purchases);
      const extraFee = prem(baseCost) - baseCost;
      if (this.saveData.coins < baseCost + extraFee) {
        this.showNotice(this.msg(`تحتاج ${baseCost + extraFee}💰 لشراء +20 جندي عبر النصيحة (+25%)`, `Need ${baseCost + extraFee}💰 (+25% tip fee)`), 'warning');
        return false;
      }
      this.saveData.coins -= extraFee;
      this.buyBulk20Troops('assist');
      return true;
    }

    if (action === 'repair_gate') {
      const cost = prem(90);
      if (this.saveData.coins < cost) {
        this.showNotice(this.msg(`تحتاج ${cost}💰 لإصلاح بوابة القصر (+25%)`, `Need ${cost}💰 (+25% tip fee)`), 'warning');
        return false;
      }
      this.saveData.coins -= cost;
      this.palaceGateHits = this.palaceGateMaxHits;
      this.palaceGateBroken = false;
      this.castleHp = Math.min(this.castleMaxHp, this.castleHp + this.castleMaxHp * 0.25);
      this.updatePalaceGateVisuals();
      this.spawnBurst(new THREE.Vector3(0, 1.8, this.innerWallBounds.maxZ), 0x10b981, 22);
      this.audio.playUpgrade();
      this.persist();
      this.showNotice(this.msg(`تم تنفيذ النصيحة: إصلاح بوابة القصر (5/5) وترميم +25% (${cost}💰)!`, `Executed tip: Palace gate repaired (5/5) & +25% HP!`), 'success');
      this.emitSnapshot();
      return true;
    }

    if (action === 'hire_spy') {
      const baseCost = SPY_RANK_DEFS.pro.hireCost;
      const cost = prem(baseCost);
      const extraFee = cost - baseCost;
      if (this.saveData.coins < cost) {
        this.showNotice(this.msg(`تحتاج ${cost}💰 لتجنيد جاسوس عبر النصيحة (+25%)`, `Need ${cost}💰 (+25% tip fee)`), 'warning');
        return false;
      }
      const st = this.getStrategy();
      if (st.spies.length >= 6) {
        this.showNotice(this.msg('لديك الحد الأقصى من الجواسيس (6/6)!', 'Max spies reached (6/6)!'), 'info');
        return false;
      }
      const prevLen = st.spies.length;
      this.saveData.coins -= extraFee;
      this.hireSpy('pro');
      if (st.spies.length === prevLen) {
        this.saveData.coins += extraFee;
        return false;
      }
      this.showNotice(this.msg(`تم تنفيذ نصيحة التجسس: تجنيد جاسوس محترف (${cost}💰)!`, `Executed tip: Hired Pro Spy (${cost}💰)!`), 'success');
      this.persist();
      this.emitSnapshot();
      return true;
    }

    if (action === 'buy_siege_gear') {
      const cost = prem(160);
      if (this.saveData.coins < cost) {
        this.showNotice(this.msg(`تحتاج ${cost}💰 لشراء منجنيق حصار عبر النصيحة (+25%)`, `Need ${cost}💰 (+25% tip fee)`), 'warning');
        return false;
      }
      this.saveData.coins -= cost;
      const st = this.getStrategy();
      st.siegeEquip.catapult = (st.siegeEquip.catapult ?? 0) + 1;
      st.siegeEquip.ram = (st.siegeEquip.ram ?? 0) + 1;
      this.audio.playUpgrade();
      this.persist();
      this.showNotice(this.msg(`تم تنفيذ نصيحة الحصار: +1 منجنيق +1 مدق حصار (${cost}💰)!`, `Executed tip: +1 Catapult & +1 Ram (${cost}💰)!`), 'success');
      this.emitSnapshot();
      return true;
    }

    if (action === 'upgrade_walls') {
      const baseCost = getBuildingUpgradeCost('walls', this.saveData.buildings.walls).coins;
      const cost = prem(baseCost);
      if (this.saveData.coins < cost) {
        this.showNotice(this.msg(`تحتاج ${cost}💰 لترقية الأسوار والحرس (+25%)`, `Need ${cost}💰 (+25% tip fee)`), 'warning');
        return false;
      }
      if (this.saveData.buildings.walls >= BUILDING_DEFS.walls.maxLevel) {
        this.showNotice(this.msg('الأسوار وصلت لأعلى مستوى!', 'Walls already at max level!'), 'info');
        return false;
      }
      this.saveData.coins -= cost;
      this.saveData.buildings.walls += 1;
      this.saveData.wallGarrisons.inner = Math.min(12, (this.saveData.wallGarrisons.inner ?? 2) + 1);
      this.palaceGateHits = this.palaceGateMaxHits;
      this.palaceGateBroken = false;
      this.rebuildWallsAndGuards();
      this.audio.playUpgrade();
      this.persist();
      this.showNotice(this.msg(`تم تنفيذ النصيحة: ترقية الأسوار والحرس وتدعيم البوابة (${cost}💰)!`, `Executed tip: Walls upgraded & gate reinforced!`), 'success');
      this.emitSnapshot();
      return true;
    }

    if (action === 'boost_resources') {
      const cost = prem(120);
      if (this.saveData.coins < cost) {
        this.showNotice(this.msg(`تحتاج ${cost}💰 لشراء حزمة الموارد الاستراتيجية (+25%)`, `Need ${cost}💰 (+25% tip fee)`), 'warning');
        return false;
      }
      this.saveData.coins -= cost;
      const st = this.getStrategy();
      st.resources.food += 120;
      st.resources.iron += 80;
      st.resources.weapons += 60;
      st.resources.materials += 90;
      this.saveData.wood += 40;
      this.saveData.stone += 40;
      this.audio.playCoin();
      this.persist();
      this.showNotice(this.msg(`تم تنفيذ النصيحة: +120 طعام · +80 حديد · +90 مواد · +60 أسلحة (${cost}💰)!`, `Executed tip: Strategy resource pack delivered!`), 'success');
      this.emitSnapshot();
      return true;
    }

    return false;
  }

  private createAdvancedGraphicsBackend(): GraphicsBackend {
    return {
      setResolutionScale: (scale: number) => {
        if (this.isSoftwareGl) {
          if (this.renderer.getPixelRatio() !== 1) this.renderer.setPixelRatio(1);
          return;
        }
        const baseDpr = Math.min(window.devicePixelRatio || 1, 2);
        const nextPr = THREE.MathUtils.clamp(baseDpr * scale * 0.85, 0.65, 2);
        if (Math.abs(this.renderer.getPixelRatio() - nextPr) >= 0.04) {
          this.renderer.setPixelRatio(nextPr);
        }
        this.lastAppliedDynScale = scale;
      },
      setShadowQuality: (resolution: number) => {
        if (this.isSoftwareGl || resolution <= 0) {
          this.renderer.shadowMap.enabled = false;
          this.sunLight.castShadow = false;
          return;
        }
        this.renderer.shadowMap.enabled = true;
        this.sunLight.castShadow = true;
        this.renderer.shadowMap.type =
          resolution <= 512
            ? THREE.BasicShadowMap
            : resolution <= 1024
              ? THREE.PCFShadowMap
              : THREE.PCFSoftShadowMap;
        // Cap WebGL shadow map size safely to GPU max (max 2048 on browsers for stability)
        const capped = Math.min(2048, resolution);
        if (this.sunLight.shadow.mapSize.x !== capped) {
          this.sunLight.shadow.mapSize.set(capped, capped);
          this.sunLight.shadow.map?.dispose();
          this.sunLight.shadow.map = null;
        }
      },
      setTextureQuality: (quality: number) => {
        const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
        const aniso =
          quality <= 1 ? 1 : quality === 2 ? Math.min(4, maxAniso) : maxAniso;
        this.textures.grass.anisotropy = aniso;
        this.textures.stone.anisotropy = aniso;
        if (this.groundMat) {
          const nextBump = quality <= 1 ? 0 : quality >= 4 ? 0.14 : 0.08;
          if (this.groundMat.bumpScale !== nextBump) {
            this.groundMat.bumpScale = nextBump;
            this.groundMat.needsUpdate = true;
          }
        }
      },
      setAntiAliasing: (_samples: number) => {
        // WebGL antialias is fixed at context creation time; keep safe no-op without faking MSAA changes.
      },
      setAmbientOcclusion: (_enabled: boolean) => {
        // No SSAO post-processing pass attached in this lightweight WebGL renderer.
      },
      setReflections: (enabled: boolean) => {
        this.scene.environment = enabled ? this.envTexture : null;
      },
      setBloom: (_enabled: boolean) => {
        // No EffectComposer bloom pass attached in this WebGL pipeline.
      },
      setRenderDistance: (distance: number) => {
        this.configuredRenderDistance = Math.max(120, Math.min(800, distance));
        this.camera.far = Math.max(420, this.configuredRenderDistance + 120);
        this.camera.updateProjectionMatrix();
        if (this.scene.fog instanceof THREE.Fog) {
          this.scene.fog.far = Math.min(360, this.configuredRenderDistance);
        }
      },
    };
  }

  private applyGraphicsSettings(s: GameSettings) {
    // Build & apply settings via the active Advanced Graphics Enhancement Module
    const qualityEnum = mapRealismToGraphicsQuality(s.realismLevel);
    const adv = QualityPresets.get(qualityEnum);
    adv.resolutionScale = s.resolutionScale;
    adv.maxFPS = s.targetFps ?? 60;
    adv.dynamicResolution = s.dynamicResolution !== false;
    adv.shadows = s.shadowQuality !== 'off';
    adv.shadowResolution =
      s.shadowQuality === 'off'
        ? 0
        : s.shadowQuality === 'low'
          ? 512
          : s.shadowQuality === 'medium'
            ? 1024
            : s.shadowQuality === 'high'
              ? 2048
              : 4096;
    adv.textureQuality =
      s.textureQuality === 'low' ? 1 : s.textureQuality === 'medium' ? 2 : s.textureQuality === 'high' ? 3 : 4;
    adv.reflections = s.lightingQuality !== 'low';

    this.dynamicRes.reset(s.resolutionScale);
    this.advancedDynRes.setTargetFPS(adv.maxFPS);
    this.advancedDynRes.setBounds(0.6, s.resolutionScale);
    this.advancedDynRes.reset(s.resolutionScale);

    applyAdvancedGraphicsSettings(this.advancedGraphicsBackend, adv);

    // Persist graphics configuration cleanly (never reporting unsupported post-FX as enabled)
    this.graphicsConfigStorage.settings = {
      quality: adv.quality,
      resolution_scale: adv.resolutionScale,
      shadows: adv.shadows,
      ambient_occlusion: false,
      reflections: adv.reflections,
      bloom: false,
      dynamic_resolution: adv.dynamicResolution,
      texture_quality: adv.textureQuality,
      anti_aliasing: 0,
      render_distance: this.configuredRenderDistance,
      fps_limit: adv.maxFPS,
    };
    this.graphicsConfigStorage.save();

    // 4. Lighting quality (rim + torches)
    const allowTorchLights = !this.isSoftwareGl && s.lightingQuality !== 'low';
    this.torches.forEach((t) => {
      t.light.visible = allowTorchLights;
    });
    this.rimLight.visible = s.lightingQuality !== 'low';

    // 5. Detail density & active LOD distance visibility check
    const showProps = s.detailDensity !== 'low';
    const maxPropDist = s.detailDensity === 'low' ? 40 : s.detailDensity === 'medium' ? 85 : 190;
    this.detailProps.forEach((obj) => {
      if (!showProps) {
        obj.visible = false;
        return;
      }
      const dist = Math.hypot(
        obj.position.x - this.camTarget.x,
        obj.position.z - this.camTarget.z
      );
      obj.visible = calculateLOD(dist, 30, 80, maxPropDist) !== LODLevel.CULLED;
    });

    // 6. Keep particle scale synced with realism tier
    this.particleScale =
      s.realismLevel === 'ultra_low'
        ? 0.1
        : s.effectsQuality === 'low'
          ? 0.25
          : s.effectsQuality === 'medium'
            ? 0.5
            : s.effectsQuality === 'high'
              ? 0.8
              : 1;
  }

  private buildWeatherParticles() {
    const count = 480;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 90;
      positions[i * 3 + 1] = Math.random() * 28;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    this.rainGeo = new THREE.BufferGeometry();
    this.rainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.rainMat = new THREE.PointsMaterial({
      color: 0xcbe6ff,
      size: 0.24,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    this.rainPoints = new THREE.Points(this.rainGeo, this.rainMat);
    this.rainPoints.visible = false;
    this.scene.add(this.rainPoints);
  }

  private applyGraphicsPreset(preset: HamoosaGraphicsPreset) {
    this.particleScale = Math.max(0.1, Math.min(1, preset.particles));
    this.scene.environment = preset.reflections ? this.envTexture : null;

    if (!this.isSoftwareGl) {
      this.renderer.shadowMap.enabled = preset.shadows;
      this.sunLight.castShadow = preset.shadows;
      const baseDpr = Math.min(window.devicePixelRatio || 1, 2);
      this.renderer.setPixelRatio(
        THREE.MathUtils.clamp(baseDpr * preset.renderScale, 0.55, 2)
      );
    }

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const aniso = Math.max(1, Math.round(maxAniso * preset.textureQuality));
    this.textures.grass.anisotropy = aniso;
    this.textures.stone.anisotropy = aniso;
    if (this.groundMat) {
      this.groundMat.bumpScale =
        preset.textureQuality <= 0.5 ? 0 : preset.textureQuality >= 1 ? 0.12 : 0.07;
      this.groundMat.needsUpdate = true;
    }
  }

  private onGraphicsChange = (ev: Event) => {
    const custom = ev as CustomEvent<HamoosaGraphicsPreset>;
    if (!custom.detail) return;
    this.applyGraphicsPreset(custom.detail);
  };

  setJoystickInput(dx: number, dy: number) {
    this.joystick.x = Math.max(-1, Math.min(1, dx));
    this.joystick.y = Math.max(-1, Math.min(1, dy));
  }

  selectAllBlueTroops() {
    this.audio.playSelect();
    this.units.forEach((u) => {
      if (u.team === 'player' && u.kind !== 'king') {
        u.selected = true;
        u.visual.selectRing.visible = true;
        u.visual.hpBarGroup.visible = true;
      }
    });
    this.emitSnapshot();
  }

  selectKing() {
    const king = this.units.find((u) => u.kind === 'king');
    if (!king) return;
    this.audio.playSelect();
    this.units.forEach((u) => {
      u.selected = u.id === king.id;
      u.visual.selectRing.visible = u.selected;
      u.visual.hpBarGroup.visible = u.selected || u.kind === 'king' || u.hp < u.maxHp;
    });
    this.camGoalTarget.set(king.visual.root.position.x, 0, king.visual.root.position.z);
    this.emitSnapshot();
  }

  healKing() {
    const king = this.units.find((u) => u.kind === 'king');
    if (!king) return;
    if (this.kingHealCooldown > 0) {
      this.showNotice(
        this.msg(
          `العلاج جاهز خلال ${Math.ceil(this.kingHealCooldown)} ثانية.`,
          `Heal ready in ${Math.ceil(this.kingHealCooldown)}s.`
        ),
        'info'
      );
      return;
    }
    king.hp = king.maxHp;
    king.visual.hpFill.scale.x = 1;
    this.kingHealCooldown = 14;
    this.spawnBurst(king.visual.root.position.clone().setY(1.2), 0x22c55e, 12);
    this.audio.playUpgrade();
    this.showNotice(this.msg('تمت استعادة صحة الملك بالكامل!', 'King fully healed!'), 'success');
  }

  respawnKing() {
    if (this.units.some((u) => u.kind === 'king')) return;
    if (this.saveData.coins < 60) {
      this.showNotice(this.msg('تحتاج 60 عملة لإحياء الملك.', 'Need 60 coins to revive King.'), 'warning');
      return;
    }
    this.saveData.coins -= 60;
    this.spawnUnit('king', 0, 2.2, true);
    this.audio.playUpgrade();
    this.persist();
    this.showNotice(this.msg('عاد الملك حموصة إلى المعركة!', 'King Hamousa has returned!'), 'success');
  }

  /** Assign a squad role (stay in base / assist King / protect King & Medics) and persist immediately */
  setUnitRole(kind: RecruitableKind, role: UnitRole) {
    this.saveData.unitRoles[kind] = role;
    const basePos = BUILDING_DEFS.castle.position;
    let count = 0;
    for (const u of this.units) {
      if (u.kind === kind) {
        u.roleOverride = role;
        u.targetId = null;
        if (role === 'base') {
          u.state = 'defend';
          u.destination.set(
            basePos.x + Math.cos(u.id * 1.1) * 4.5,
            0,
            basePos.z + 3.4 + Math.sin(u.id * 1.1) * 3.0
          );
        } else {
          u.state = 'follow';
        }
        count++;
      }
    }
    this.persist();
    const roleLabelAr = role === 'base' ? 'في القاعدة' : role === 'assist' ? 'المساعدة' : 'الحماية';
    const roleLabelEn = role === 'base' ? 'Base Defense' : role === 'assist' ? 'Assist King' : 'Protect King';
    const unitDef = UNIT_DEFS[kind];
    this.showNotice(
      this.msg(
        `تم تعيين ${unitDef.nameAr} (${count}) لمهمة: ${roleLabelAr}`,
        `${unitDef.nameEn} (${count}) assigned to: ${roleLabelEn}`
      ),
      'success'
    );
    this.emitSnapshot();
  }

  /** Safely recall the King (and nearby Medics) to the castle base courtyard & fully heal without wiping any progress */
  returnKingToBaseAndHeal() {
    this.audio.unlock();
    const basePos = BUILDING_DEFS.castle.position;
    let king = this.units.find((u) => u.kind === 'king');
    if (!king) {
      king = this.spawnUnit('king', basePos.x, basePos.z + 2.6, true);
    } else {
      king.visual.root.position.set(basePos.x, 0, basePos.z + 2.6);
      king.destination.set(basePos.x, 0, basePos.z + 2.6);
      king.vx = 0;
      king.vz = 0;
      king.targetId = null;
    }
    king.hp = king.maxHp;
    king.visual.hpFill.scale.x = 1;
    king.visual.hpBarGroup.visible = true;
    this.kingLastDamageTimer = 99;
    this.kingHealCooldown = 0;

    // Bring living Royal Medics beside the King in base
    let medicIdx = 0;
    for (const u of this.units) {
      if (u.kind === 'blue_medic') {
        const ang = 0.65 + medicIdx * 1.1;
        u.visual.root.position.set(
          basePos.x + Math.cos(ang) * 1.6,
          0,
          basePos.z + 2.6 + Math.sin(ang) * 1.6
        );
        u.destination.copy(king.visual.root.position);
        u.vx = 0;
        u.vz = 0;
        u.hp = u.maxHp;
        u.visual.hpFill.scale.x = 1;
        medicIdx++;
      }
    }

    this.paused = false;
    this.gameOver = false;
    this.camGoalTarget.set(basePos.x, 0, basePos.z + 2.2);
    this.spawnBurst(king.visual.root.position.clone().setY(1.25), 0x22c55e, 18);
    this.audio.playUpgrade();
    this.showNotice(
      this.msg(
        'عاد الملك للقاعدة وتم تعافيه بالكامل مع حفظ كل تقدمك!',
        'King returned to base & fully healed — all progress preserved!'
      ),
      'success'
    );
    this.emitSnapshot();
  }

  /** Safely restart battle positions & HP back at base WITHOUT deleting/corrupting any progress, resources, army, buildings, or regions */
  resetBattleKeepEverything() {
    this.audio.unlock();
    const basePos = BUILDING_DEFS.castle.position;

    // Clear active projectiles & fallen corpses
    for (const p of this.projectiles) {
      this.scene.remove(p.mesh);
    }
    this.projectiles = [];
    for (const f of this.fallingUnits) {
      this.scene.remove(f.root);
    }
    this.fallingUnits = [];
    for (const d of this.dustSprites) {
      this.scene.remove(d.sprite);
    }
    this.dustSprites = [];

    // Restore castle HP and clear loss/pause/revive states
    this.castleHp = this.castleMaxHp;
    this.gameOver = false;
    this.paused = false;
    this.kingHealCooldown = 0;
    this.kingLastDamageTimer = 99;
    this.kingReviveTimer = 0;
    this.medicRevivingKing = false;
    this.waveActive = false;
    this.waveCountdown = Math.max(this.waveCountdown, 35);

    // Ensure King exists & place in base courtyard at full HP
    let king = this.units.find((u) => u.kind === 'king');
    if (!king) {
      king = this.spawnUnit('king', basePos.x, basePos.z + 2.6, true);
    } else {
      king.visual.root.position.set(basePos.x, 0, basePos.z + 2.6);
      king.destination.set(basePos.x, 0, basePos.z + 2.6);
      king.vx = 0;
      king.vz = 0;
      king.targetId = null;
      king.state = 'idle';
      king.hp = king.maxHp;
      king.visual.hpFill.scale.x = 1;
      king.visual.hpBarGroup.visible = true;
    }

    // RESPAWN fallen blue army units back up to peak/saved army counts!
    const targetCounts = this.armyResetCounts ?? this.saveData.armyCounts;
    const liveByKind: Record<RecruitableKind, number> = {
      blue_regular: 0,
      blue_fast: 0,
      blue_guard: 0,
      blue_strong: 0,
      blue_captain: 0,
      blue_medic: 0,
    };
    for (const u of this.units) {
      if (u.team === 'player' && u.kind !== 'king') {
        liveByKind[u.kind as RecruitableKind]++;
      }
    }
    let liveTotal = Object.values(liveByKind).reduce((a, b) => a + b, 0);
    for (const k of RECRUITABLE_KINDS) {
      const want = Math.max(targetCounts[k] ?? 0, this.saveData.armyCounts[k] ?? 0);
      const missing = Math.max(0, want - liveByKind[k]);
      for (let m = 0; m < missing; m++) {
        if (liveTotal >= MAX_LIVE_BLUE_TROOPS) {
          this.reserveArmy++;
        } else {
          const u = this.spawnUnit(k, basePos.x, basePos.z + 4.0, false);
          u.state = 'follow';
          liveTotal++;
        }
      }
    }

    // Regroup & heal ALL blue troops & medics around base at full HP, following the King cleanly
    let idx = 0;
    for (const u of this.units) {
      if (u.team === 'player' && u.kind !== 'king') {
        const ring = u.kind === 'blue_medic' ? 1.9 : 3.2 + (idx % 3) * 1.1;
        const ang = idx * 0.72;
        u.visual.root.position.set(
          basePos.x + Math.cos(ang) * ring,
          0,
          basePos.z + 2.8 + Math.sin(ang) * ring
        );
        u.destination.copy(u.visual.root.position);
        u.vx = 0;
        u.vz = 0;
        u.stuckTimer = 0;
        u.hp = u.maxHp;
        u.visual.hpFill.scale.x = 1;
        u.targetId = null;
        u.roleOverride = undefined;
        u.state = this.saveData.unitRoles[u.kind as RecruitableKind] === 'base' ? 'defend' : 'follow';
        idx++;
      }
    }

    this.rebuildWallsAndGuards();
    this.syncArmyCountsToSave();
    this.camGoalTarget.set(basePos.x, 0, basePos.z + 2.4);
    this.spawnBurst(new THREE.Vector3(basePos.x, 1.3, basePos.z + 2.6), 0x10b981, 20);
    this.audio.playUpgrade();
    this.syncArmyCountsToSave();
    this.persist();
    this.showNotice(
      this.msg(
        'تمت إعادة تموضع القاعدة وتعافي الجيش بالكامل دون حذف أي شيء!',
        'Safely reset to base & healed army — nothing deleted!'
      ),
      'success'
    );
    this.emitSnapshot();
  }

  closeWallModal() {
    this.activeWallModal = null;
    this.emitSnapshot();
  }

  setWallGarrison(wallId: WallSideId, count: number) {
    const clamped = Math.max(0, Math.min(12, Math.floor(count)));
    this.saveData.wallGarrisons[wallId] = clamped;
    this.rebuildWallsAndGuards();
    this.persist();
    this.emitSnapshot();
  }

  buyWinterGear() {
    if (this.saveData.winterGearBought) return;
    if (this.saveData.coins < WINTER_GEAR_COST) {
      this.showNotice(
        this.msg(
          `تحتاج ${WINTER_GEAR_COST} عملة لشراء الملابس الشتوية لجميع الجيش.`,
          `Need ${WINTER_GEAR_COST} coins for Winter Gear.`
        ),
        'warning'
      );
      return;
    }
    this.saveData.coins -= WINTER_GEAR_COST;
    this.saveData.winterGearBought = true;
    for (const u of this.units) {
      if (u.team === 'player') {
        u.visual.winterGroup.visible = true;
      }
    }
    for (const g of this.wallGuards) {
      g.visual.winterGroup.visible = true;
    }
    const king = this.units.find((u) => u.kind === 'king');
    if (king) this.spawnBurst(king.visual.root.position.clone().setY(1.6), 0x38bdf8, 22);
    this.audio.playUpgrade();
    this.grantXp(120);
    this.persist();
    this.showNotice(
      this.msg(
        'تم إلباس الملك وجميع الجيش ملابس شتوية دافئة! حماية 100% من المطر والبرد.',
        'Winter Gear equipped on King & entire army! 100% cold & rain immunity.'
      ),
      'success'
    );
    this.emitSnapshot();
  }

  setCustomFormation(points: FormationPoint[]) {
    this.saveData.customFormation = points.slice(0, 64);
    for (const u of this.units) {
      if (u.team === 'player' && u.kind !== 'king' && u.state === 'idle') {
        u.state = 'follow';
      }
    }
    const king = this.units.find((u) => u.kind === 'king');
    if (king) this.spawnBurst(king.visual.root.position.clone().setY(1.2), 0xfacc15, 14);
    this.audio.playSelect();
    this.persist();
    this.showNotice(
      points.length > 0
        ? this.msg('تم تطبيق رسم التشكيل المخصص حول الملك!', 'Custom formation applied around the King!')
        : this.msg('تم مسح التشكيل المخصص والعودة للوضع التلقائي.', 'Cleared custom formation.'),
      'success'
    );
    this.emitSnapshot();
  }

  summonOrBuyMedic() {
    const king = this.units.find((u) => u.kind === 'king');
    const existing = this.units.find((u) => u.kind === 'blue_medic');
    if (existing && king) {
      existing.roleOverride = 'protect';
      existing.state = 'follow';
      const tx = king.visual.root.position.x + 1.8;
      const tz = king.visual.root.position.z + 1.2;
      existing.visual.root.position.set(tx, 0, tz);
      existing.destination.set(tx, 0, tz);
      existing.hp = existing.maxHp;
      existing.visual.hpFill.scale.x = 1;
      king.hp = Math.min(king.maxHp, king.hp + 95);
      king.visual.hpFill.scale.x = Math.max(0.01, king.hp / king.maxHp);
      this.spawnBurst(new THREE.Vector3(tx, 1.3, tz), 0x10b981, 14);
      this.audio.playCoin();
      this.showNotice(
        this.msg('حضر الطبيب الملكي بجانبك فوراً وحقنك بالعلاج!', 'Royal Medic arrived beside you and healed the King!'),
        'success'
      );
      this.emitSnapshot();
      return;
    }
    this.recruitUnit('blue_medic', 'protect');
    const spawned = this.units.find((u) => u.kind === 'blue_medic');
    if (spawned && king) {
      spawned.visual.root.position.set(king.visual.root.position.x + 1.9, 0, king.visual.root.position.z + 1.1);
      spawned.destination.copy(spawned.visual.root.position);
      this.emitSnapshot();
    }
  }

  private applyStockRefillIfDue() {
    const now = Date.now();
    const intervalMs = STOCK_REFILL_INTERVAL_SEC * 1000;
    const elapsed = now - (this.saveData.lastStockRefillAt || now);
    if (elapsed >= intervalMs) {
      const batches = Math.min(12, Math.floor(elapsed / intervalMs));
      const add = batches * STOCK_REFILL_AMOUNT;
      for (const k of RECRUITABLE_KINDS) {
        this.saveData.recruitStock[k] = (this.saveData.recruitStock[k] ?? 0) + add;
      }
      this.saveData.bulk20Stock = (this.saveData.bulk20Stock ?? 0) + add;
      this.saveData.lastStockRefillAt = (this.saveData.lastStockRefillAt || now) + batches * intervalMs;
      this.persist();
      this.showNotice(
        this.msg(
          `وصلت دفعة الـ20 دقيقة! تمت إضافة +${add} جندي إلى خانة الشراء لكل الفئات.`,
          `20-min refill arrived! Added +${add} stock to every unit category.`
        ),
        'success'
      );
      this.emitSnapshot();
    }
  }

  /** Bulk Buy +20 Blue Soldiers — price rises by exactly +20% EVERY purchase! */
  buyBulk20Troops(roleOverride?: UnitRole) {
    if ((this.saveData.bulk20Stock ?? 0) <= 0) {
      this.showNotice(
        this.msg('نفد مخزون دفعة +20 مؤقتاً — يُجدَّد كل 20 دقيقة!', 'Bulk +20 pack out of stock — refills every 20 minutes!'),
        'warning'
      );
      return;
    }
    const cost = getBulk20Cost(this.saveData.bulk20Purchases);
    if (this.saveData.coins < cost) {
      this.showNotice(
        this.msg(`تحتاج ${cost} عملة لشراء 20 جندياً أزرق.`, `Need ${cost} coins to buy +20 soldiers.`),
        'warning'
      );
      return;
    }
    this.saveData.coins -= cost;
    this.saveData.bulk20Purchases++;
    this.saveData.bulk20Stock = Math.max(0, (this.saveData.bulk20Stock ?? 0) - 1);
    this.saveData.stats.totalRecruits += 20;
    this.saveData.lifetimeRecruits += 20;

    const liveTroopers = this.units.filter((u) => u.team === 'player' && u.kind !== 'king').length;
    const space = Math.max(0, MAX_LIVE_BLUE_TROOPS - liveTroopers);
    const spawnNow = Math.min(20, space);
    const overflow = 20 - spawnNow;
    this.reserveArmy += overflow;

    const king = this.units.find((u) => u.kind === 'king');
    const castlePos = BUILDING_DEFS.castle.position;
    const spawnX = roleOverride === 'base' ? castlePos.x : king ? king.visual.root.position.x : 0;
    const spawnZ = roleOverride === 'base' ? castlePos.z + 4 : king ? king.visual.root.position.z : 4;
    const kinds: RecruitableKind[] = ['blue_regular', 'blue_fast', 'blue_guard', 'blue_regular'];

    for (let i = 0; i < spawnNow; i++) {
      const ang = (i / Math.max(1, spawnNow)) * Math.PI * 2;
      const rad = 2.6 + (i % 3) * 1.1;
      const sx = spawnX + Math.cos(ang) * rad;
      const sz = spawnZ + Math.sin(ang) * rad;
      const u = this.spawnUnit(kinds[i % kinds.length], sx, sz, true);
      u.roleOverride = roleOverride;
      u.state = 'follow';
      if (king && roleOverride !== 'base') u.destination.copy(king.visual.root.position);
      this.applyWorldConstraints(u.visual.root.position, 0.5);
    }

    this.spawnBurst(new THREE.Vector3(spawnX, 1.4, spawnZ), 0x3b82f6, 18);
    this.syncArmyCountsToSave();
    this.audio.playRecruit();
    this.grantXp(45);
    this.persist();

    const roleLabel =
      roleOverride === 'base'
        ? this.msg('في القلعة', 'at Castle')
        : roleOverride === 'protect'
          ? this.msg('لحماية الملك', 'protecting King')
          : this.msg('كمساعد للطبيب والملك', 'assisting Medic & King');
    const nextCost = getBulk20Cost(this.saveData.bulk20Purchases);
    this.showNotice(
      overflow > 0
        ? this.msg(
            `تم شراء +20 جندياً ${roleLabel}! (${spawnNow} بالميدان + ${overflow} احتياطي · القادم: ${nextCost})`,
            `Bought +20 ${roleLabel}! (${spawnNow} deployed + ${overflow} reserve · Next: ${nextCost})`
          )
        : this.msg(
            `انضم +20 جندياً ${roleLabel}! (السعر القادم: ${nextCost})`,
            `+20 soldiers joined ${roleLabel}! (Next: ${nextCost})`
          ),
      'success'
    );
  }

  /** Buy the huge 4-Zone Camp Perimeter Wall with armed Blue Guards on every side! */
  buyPerimeterWall() {
    if (this.saveData.perimeterWallBought) return;
    const centersCaptured = Math.max(0, this.saveData.capturedRegions.length - 1);
    if (centersCaptured < PERIMETER_WALL_REQUIRED_CENTERS) {
      this.showNotice(
        this.msg(
          `احتل ${PERIMETER_WALL_REQUIRED_CENTERS - centersCaptured} مراكز إضافية حول المعسكر لفتح سور الحماية!`,
          `Capture ${PERIMETER_WALL_REQUIRED_CENTERS - centersCaptured} more centers to unlock the Perimeter Wall!`
        ),
        'warning'
      );
      return;
    }
    if (this.saveData.coins < PERIMETER_WALL_COST) {
      this.showNotice(
        this.msg(
          `تحتاج ${PERIMETER_WALL_COST} عملة لبناء سور الحماية الكبير.`,
          `Need ${PERIMETER_WALL_COST} coins to build the Perimeter Wall.`
        ),
        'warning'
      );
      return;
    }
    this.saveData.coins -= PERIMETER_WALL_COST;
    this.saveData.perimeterWallBought = true;
    this.rebuildWallsAndGuards();
    this.spawnBurst(new THREE.Vector3(0, 3.0, 44), 0xfacc15, 22);
    this.audio.playRegionUnlock();
    this.grantXp(160);
    this.persist();
    this.showNotice(
      this.msg(
        'تم بناء سور الحماية الكبير حول المعسكر مع حراس مسلحين في كل جهة!',
        'Grand Perimeter Wall built with armed blue guards on every side!'
      ),
      'success'
    );
  }

  /** "طلب الجيش" button: immediately summons 4 blue helpers rushing from camp to the King! */
  callArmy() {
    if (!this.started || this.gameOver) return;
    if (this.callArmyCooldown > 0) {
      this.showNotice(
        this.msg(
          `طلب الجيش جاهز خلال ${Math.ceil(this.callArmyCooldown)} ثانية.`,
          `Call Army ready in ${Math.ceil(this.callArmyCooldown)}s.`
        ),
        'info'
      );
      return;
    }
    const liveTroopers = this.units.filter((u) => u.team === 'player' && u.kind !== 'king').length;
    const space = Math.max(0, MAX_LIVE_BLUE_TROOPS - liveTroopers);
    const toSpawn = Math.min(4, space);
    this.reserveArmy += 4 - toSpawn;

    const kinds: RecruitableKind[] = ['blue_regular', 'blue_fast', 'blue_guard', 'blue_regular'];
    const bp = BUILDING_DEFS.barracks.position;
    const king = this.units.find((u) => u.kind === 'king');

    for (let i = 0; i < toSpawn; i++) {
      const sx = bp.x + 2.1 + (i - 1.5) * 0.9;
      const sz = bp.z + 2.4 + (Math.random() - 0.5) * 1.1;
      const u = this.spawnUnit(kinds[i % kinds.length], sx, sz, true);
      u.state = 'follow';
      if (king) {
        u.destination.copy(king.visual.root.position);
      }
      this.spawnBurst(new THREE.Vector3(sx, 1.0, sz), 0x3b82f6, 7);
    }

    this.callArmyCooldown = CALL_ARMY_COOLDOWN_SEC;
    this.saveData.stats.totalRecruits += 4;
    this.saveData.lifetimeRecruits += 4;
    this.syncArmyCountsToSave();
    this.audio.playRecruit();
    this.persist();
    this.showNotice(
      this.msg(
        `وصل ${toSpawn > 0 ? toSpawn : 4} مساعدين زرق يلتفون بذكاء لدعم الملك!`,
        `4 blue helpers rushing smartly to aid the King!`
      ),
      'success'
    );
  }

  /** Upgrade auto-spawner (+2/s -> +4/s -> +6/s -> +8/s...) at fixed 1-second interval */
  upgradeAutoSpawn() {
    const cost = getAutoSpawnUpgradeCost(this.saveData.autoSpawnLevel);
    if (this.saveData.coins < cost) {
      this.showNotice(
        this.msg(`تحتاج ${cost} عملة لتطوير التوليد التلقائي.`, `Need ${cost} coins to upgrade auto-spawn.`),
        'warning'
      );
      return;
    }
    this.saveData.coins -= cost;
    this.saveData.autoSpawnLevel++;
    const rate = getAutoSpawnRatePerSec(this.saveData.autoSpawnLevel);
    this.spawnBurst(
      new THREE.Vector3(BUILDING_DEFS.barracks.position.x, 2.2, BUILDING_DEFS.barracks.position.z),
      0x3b82f6,
      14
    );
    this.audio.playUpgrade();
    this.persist();
    this.showNotice(
      this.msg(
        `التوليد التلقائي الآن +${rate} مساعدين كل ثانية!`,
        `Auto-spawn upgraded to +${rate} helpers per second!`
      ),
      'success'
    );
  }

  recruitUnit(kind: RecruitableKind, roleOverride?: UnitRole) {
    const stock = this.saveData.recruitStock[kind] ?? 0;
    if (stock <= 0) {
      this.showNotice(
        this.msg(
          `نفد مخزون ${UNIT_DEFS[kind].nameAr} مؤقتاً — يُضاف +20 لكل الفئات كل 20 دقيقة!`,
          `${UNIT_DEFS[kind].nameEn} out of stock — +20 added to all categories every 20 minutes!`
        ),
        'warning'
      );
      return;
    }
    const cost = getRecruitCost(kind, this.saveData.buildings.barracks);
    if (
      this.saveData.coins < cost.coins ||
      this.saveData.wood < cost.wood ||
      this.saveData.stone < cost.stone
    ) {
      this.showNotice(this.msg('الموارد غير كافية للتجنيد.', 'Not enough resources to recruit.'), 'warning');
      return;
    }
    this.saveData.coins -= cost.coins;
    this.saveData.wood -= cost.wood;
    this.saveData.stone -= cost.stone;
    this.saveData.recruitStock[kind] = Math.max(0, stock - 1);
    this.saveData.stats.totalRecruits++;
    this.saveData.lifetimeRecruits++;
    if (roleOverride) {
      this.saveData.unitRoles[kind] = roleOverride;
    }

    const roleLabel =
      roleOverride === 'base'
        ? this.msg('في القلعة', 'at Castle')
        : roleOverride === 'protect'
          ? this.msg('لحماية الملك', 'protecting King')
          : this.msg('كمساعد للطبيب والملك', 'assisting Medic & King');

    const liveTroopers = this.units.filter((u) => u.team === 'player' && u.kind !== 'king').length;
    if (liveTroopers >= MAX_LIVE_BLUE_TROOPS) {
      this.reserveArmy++;
      this.showNotice(
        this.msg(`تمت إضافة ${UNIT_DEFS[kind].nameAr} للاحتياطي (${roleLabel})!`, `Added ${UNIT_DEFS[kind].nameEn} to reserve (${roleLabel})!`),
        'success'
      );
    } else {
      const bp = roleOverride === 'base' ? BUILDING_DEFS.castle.position : BUILDING_DEFS.barracks.position;
      const sx = bp.x + 2.4 + (Math.random() - 0.5) * 1.8;
      const sz = bp.z + 2.4 + (Math.random() - 0.5) * 1.6;
      const u = this.spawnUnit(kind, sx, sz, true);
      u.roleOverride = roleOverride;
      u.state = 'follow';
      this.spawnBurst(new THREE.Vector3(sx, 1, sz), 0x3b82f6, 10);
      this.showNotice(
        this.msg(`تم تجنيد ${UNIT_DEFS[kind].nameAr} (${roleLabel})!`, `Recruited ${UNIT_DEFS[kind].nameEn} (${roleLabel})!`),
        'success'
      );
    }
    this.audio.playRecruit();
    this.syncArmyCountsToSave();
    this.grantXp(16);
    this.persist();
  }

  upgradeBuilding(id: BuildingId) {
    const cur = this.saveData.buildings[id];
    const def = BUILDING_DEFS[id];
    if (cur >= def.maxLevel) return;
    const cost = getBuildingUpgradeCost(id, cur);
    if (
      this.saveData.coins < cost.coins ||
      this.saveData.wood < cost.wood ||
      this.saveData.stone < cost.stone
    ) {
      this.showNotice(this.msg('الموارد غير كافية للترقية.', 'Not enough resources to upgrade.'), 'warning');
      return;
    }
    this.saveData.coins -= cost.coins;
    this.saveData.wood -= cost.wood;
    this.saveData.stone -= cost.stone;
    this.saveData.buildings[id] = cur + 1;
    this.rebuildBuilding(id);
    if (id === 'castle') {
      this.syncCastleStats();
      this.castleHp = this.castleMaxHp;
      this.rebuildWallsAndGuards();
    }
    if (id === 'walls') {
      this.rebuildWallsAndGuards();
    }
    if (id === 'barracks') {
      this.applyUpgradesToLiveArmy();
    }
    this.spawnBurst(new THREE.Vector3(def.position.x, 2.2, def.position.z), 0xfacc15, 16);
    this.audio.playUpgrade();
    this.grantXp(40);
    this.persist();
    this.showNotice(
      this.msg(`تطور ${def.nameAr} إلى المستوى ${cur + 1}!`, `${def.nameEn} upgraded to Lv ${cur + 1}!`),
      'success'
    );
  }

  upgradeArmy(key: UpgradeKey) {
    const cur = this.saveData.upgrades[key];
    const def = UPGRADE_DEFS[key];
    if (cur >= def.maxLevel) return;
    const cost = getUpgradeCost(key, cur);
    if (
      this.saveData.coins < cost.coins ||
      this.saveData.wood < cost.wood ||
      this.saveData.stone < cost.stone
    ) {
      this.showNotice(this.msg('الموارد غير كافية للتطوير.', 'Not enough resources.'), 'warning');
      return;
    }
    this.saveData.coins -= cost.coins;
    this.saveData.wood -= cost.wood;
    this.saveData.stone -= cost.stone;
    this.saveData.upgrades[key] = cur + 1;
    this.saveData.stats.totalUpgrades++;
    this.applyUpgradesToLiveArmy();
    this.audio.playUpgrade();
    this.grantXp(32);
    this.persist();
    this.showNotice(
      this.msg(`تطورت ${def.nameAr} إلى المستوى ${cur + 1}!`, `${def.nameEn} Lv ${cur + 1}!`),
      'success'
    );
  }

  buyOrEquipWeapon(weaponId: WeaponId) {
    const def = WEAPON_DEFS[weaponId];
    if (!def) return;
    if (this.saveData.unlockedWeapons.includes(weaponId)) {
      this.saveData.equippedWeapon = weaponId;
      this.applyUpgradesToLiveArmy();
      this.audio.playSelect();
      this.persist();
      this.showNotice(
        this.msg(`تم تجهيز ${def.nameAr} لجميع الجيش!`, `Equipped ${def.nameEn} for your army!`),
        'success'
      );
      this.emitSnapshot();
      return;
    }
    if (
      this.saveData.coins < def.coinCost ||
      this.saveData.wood < def.woodCost ||
      this.saveData.stone < def.stoneCost ||
      this.saveData.gems < def.gemCost
    ) {
      this.showNotice(
        this.msg('الموارد غير كافية لشراء هذا السلاح.', 'Not enough resources for this weapon.'),
        'warning'
      );
      return;
    }
    this.saveData.coins -= def.coinCost;
    this.saveData.wood -= def.woodCost;
    this.saveData.stone -= def.stoneCost;
    this.saveData.gems -= def.gemCost;
    this.saveData.unlockedWeapons = [...this.saveData.unlockedWeapons, weaponId];
    this.saveData.equippedWeapon = weaponId;
    this.saveData.stats.totalUpgrades++;
    this.applyUpgradesToLiveArmy();
    this.audio.playUpgrade();
    this.grantXp(45);
    this.persist();
    this.showNotice(
      this.msg(`تم شراء وتجهيز ${def.nameAr} للجيش!`, `Bought & equipped ${def.nameEn}!`),
      'success'
    );
    this.emitSnapshot();
  }

  repairCastleAndWalls() {
    if (this.castleHp >= this.castleMaxHp) {
      this.showNotice(
        this.msg('القلعة والأسوار بحالة ممتازة (100%).', 'Castle & walls are already at 100%.'),
        'info'
      );
      return;
    }
    const c = CASTLE_REPAIR_COST;
    if (
      this.saveData.coins < c.coins ||
      this.saveData.wood < c.wood ||
      this.saveData.stone < c.stone
    ) {
      this.showNotice(
        this.msg('الموارد غير كافية لإصلاح القلعة والأسوار.', 'Not enough resources to repair.'),
        'warning'
      );
      return;
    }
    this.saveData.coins -= c.coins;
    this.saveData.wood -= c.wood;
    this.saveData.stone -= c.stone;
    this.castleHp = Math.min(this.castleMaxHp, this.castleHp + this.castleMaxHp * 0.35);
    this.palaceGateHits = this.palaceGateMaxHits;
    this.palaceGateBroken = false;
    this.updatePalaceGateVisuals();
    this.spawnBurst(new THREE.Vector3(0, 2.2, -3.5), 0x10b981, 18);
    this.audio.playUpgrade();
    this.persist();
    this.showNotice(
      this.msg('تم ترميم القلعة والأسوار وإعادة بناء البوابة (5/5)!', 'Repaired castle, walls & palace gate (5/5)!'),
      'success'
    );
    this.emitSnapshot();
  }

  private getStrategy() {
    if (!this.saveData.strategy) {
      this.saveData.strategy = createDefaultStrategyState(this.saveData.capturedRegions);
    }
    return this.saveData.strategy;
  }

  toggleStrategyTips(show: boolean) {
    this.getStrategy().showTips = show;
    this.persist();
    this.emitSnapshot();
  }

  hireSpy(rank: SpyRank) {
    const s = this.getStrategy();
    const def = SPY_RANK_DEFS[rank];
    if (s.spies.length >= 6) {
      this.showNotice(this.msg('لديك الحد الأقصى من الجواسيس (6).', 'Max spies reached (6).'), 'warning');
      return;
    }
    if (this.saveData.coins < def.hireCost) {
      this.showNotice(this.msg('الذهب غير كافٍ لتجنيد الجاسوس.', 'Not enough gold to hire spy.'), 'warning');
      return;
    }
    this.saveData.coins -= def.hireCost;
    s.spies.push({
      id: `spy_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      rank,
      xp: 0,
      level: 1,
      status: 'idle',
      ransomCost: Math.round(def.hireCost * 0.8),
      targetRegionId: null,
      missionTarget: 'castle',
      missionEndsAt: 0,
    });
    this.audio.playSelect();
    this.persist();
    this.showNotice(this.msg(`تم تجنيد ${def.nameAr}!`, `Hired ${def.nameEn}!`), 'success');
    this.emitSnapshot();
  }

  dispatchSpy(spyId: string, regionId: RegionId, missionTarget: SpyMissionTarget) {
    const s = this.getStrategy();
    const spy = s.spies.find((x) => x.id === spyId);
    if (!spy || spy.status !== 'idle') return;
    const def = SPY_RANK_DEFS[spy.rank];
    if (this.saveData.coins < def.missionCost) {
      this.showNotice(this.msg('الذهب غير كافٍ لإرسال المهمة.', 'Not enough gold for mission.'), 'warning');
      return;
    }
    this.saveData.coins -= def.missionCost;
    spy.status = 'mission';
    spy.targetRegionId = regionId;
    spy.missionTarget = missionTarget;
    spy.missionEndsAt = s.clockSec + def.durationSec;
    s.stats.spiesSent++;
    this.audio.playSelect();
    this.persist();
    this.showNotice(
      this.msg(
        `انطلق الجاسوس إلى ${REGION_DEFS[regionId].nameAr} (${def.durationSec}ث)...`,
        `Spy dispatched to ${REGION_DEFS[regionId].nameEn} (${def.durationSec}s)...`
      ),
      'info'
    );
    this.emitSnapshot();
  }

  ransomSpy(spyId: string) {
    const s = this.getStrategy();
    const spy = s.spies.find((x) => x.id === spyId);
    if (!spy || spy.status !== 'captured') return;
    if (this.saveData.coins < spy.ransomCost) {
      this.showNotice(this.msg('الذهب غير كافٍ لدفع الفدية.', 'Not enough gold for ransom.'), 'warning');
      return;
    }
    this.saveData.coins -= spy.ransomCost;
    spy.status = 'idle';
    this.audio.playCoin();
    this.persist();
    this.showNotice(this.msg('تم تحرير الجاسوس وعاد إلى المملكة!', 'Spy rescued safely!'), 'success');
    this.emitSnapshot();
  }

  buySiegeEquipment(equipId: SiegeEquipId) {
    const s = this.getStrategy();
    const def = SIEGE_EQUIP_DEFS[equipId];
    if (
      this.saveData.coins < def.coinCost ||
      this.saveData.wood < def.woodCost ||
      s.resources.iron < def.ironCost
    ) {
      this.showNotice(
        this.msg('تحتاج ذهباً وخشباً وحديداً أكثر لبناء المعدة.', 'Not enough gold/wood/iron.'),
        'warning'
      );
      return;
    }
    this.saveData.coins -= def.coinCost;
    this.saveData.wood -= def.woodCost;
    s.resources.iron -= def.ironCost;
    s.siegeEquip[equipId] = (s.siegeEquip[equipId] ?? 0) + 1;
    this.audio.playUpgrade();
    this.persist();
    this.showNotice(this.msg(`تم بناء ${def.nameAr}!`, `Built ${def.nameEn}!`), 'success');
    this.emitSnapshot();
  }

  setupSiegeCamp(regionId: RegionId, targetGate: GateDir) {
    if (this.saveData.capturedRegions.includes(regionId)) return;
    const s = this.getStrategy();
    let siege = s.sieges[regionId];
    if (!siege) {
      siege = createSiegeForRegion(regionId);
      s.sieges[regionId] = siege;
    }
    siege.targetGate = targetGate;
    siege.campEstablished = true;
    if (siege.phase === 'planning') siege.phase = 'camp_ready';
    this.audio.dispatchCombatEvent('SiegeStarted', {
      x: REGION_DEFS[regionId].center.x,
      y: 2,
      z: REGION_DEFS[regionId].center.z,
    });
    this.persist();
    this.showNotice(
      this.msg(
        `أُنشئ معسكر حصار ${REGION_DEFS[regionId].nameAr} — الهدف: البوابة ${getGateLabel(targetGate, true)}`,
        `Siege camp ready at ${REGION_DEFS[regionId].nameEn} — Target: ${getGateLabel(targetGate, false)} gate`
      ),
      'info'
    );
    this.emitSnapshot();
  }

  sendSupplyConvoy(regionId: RegionId) {
    const s = this.getStrategy();
    const siege = s.sieges[regionId];
    if (!siege || siege.convoyInTransitSec > 0) return;
    if (s.resources.food < 30 || s.resources.materials < 15) {
      this.showNotice(
        this.msg('تحتاج 30 طعام و15 مواد بناء لإرسال قافلة.', 'Need 30 food & 15 materials.'),
        'warning'
      );
      return;
    }
    s.resources.food -= 30;
    s.resources.materials -= 15;
    siege.convoyPendingFood = 55;
    siege.convoyPendingAmmo = 45;
    siege.convoyInTransitSec = 9;
    s.stats.convoysSent++;
    this.audio.playSelect();
    this.persist();
    this.showNotice(
      this.msg('انطلقت قافلة الإمداد إلى معسكر الحصار (9ث)!', 'Supply convoy dispatched (9s)!'),
      'info'
    );
    this.emitSnapshot();
  }

  executeSiegeAssault(regionId: RegionId) {
    if (this.saveData.capturedRegions.includes(regionId)) return;
    const s = this.getStrategy();
    if (!s.sieges[regionId]) s.sieges[regionId] = createSiegeForRegion(regionId);
    const siege = s.sieges[regionId]!;
    if (!siege.campEstablished) {
      siege.campEstablished = true;
    }
    if (siege.supplyAmmo < 10) {
      this.showNotice(
        this.msg('نفدت الذخيرة! أرسل قافلة إمداد أولاً.', 'Low ammo! Send a supply convoy first.'),
        'warning'
      );
      return;
    }

    const eq = s.siegeEquip;
    const totalEquip =
      eq.ram + eq.catapult + eq.siege_tower + eq.ladders;
    if (totalEquip <= 0) {
      this.showNotice(
        this.msg('تحتاج معدة حصار واحدة على الأقل (كبش/منجنيق/برج/سلالم).', 'Build siege gear first.'),
        'warning'
      );
      return;
    }

    const intelMult = getSiegeIntelBonus(s, regionId, siege.targetGate);
    const eff = siege.siegeEfficiency * intelMult;
    const rawGate =
      eq.ram * SIEGE_EQUIP_DEFS.ram.gateDmg +
      eq.catapult * SIEGE_EQUIP_DEFS.catapult.gateDmg +
      eq.siege_tower * SIEGE_EQUIP_DEFS.siege_tower.gateDmg +
      eq.ladders * SIEGE_EQUIP_DEFS.ladders.gateDmg;
    const rawWall =
      eq.ram * SIEGE_EQUIP_DEFS.ram.wallDmg +
      eq.catapult * SIEGE_EQUIP_DEFS.catapult.wallDmg +
      eq.siege_tower * SIEGE_EQUIP_DEFS.siege_tower.wallDmg +
      eq.ladders * SIEGE_EQUIP_DEFS.ladders.wallDmg;

    const gateDmg = Math.max(18, Math.round(rawGate * eff));
    const wallDmg = Math.max(12, Math.round(rawWall * eff));

    siege.gateHp = Math.max(0, siege.gateHp - gateDmg);
    siege.wallHp = Math.max(0, siege.wallHp - wallDmg);
    siege.supplyAmmo = Math.max(0, siege.supplyAmmo - 14);
    siege.supplyFood = Math.max(0, siege.supplyFood - 12);
    siege.phase = siege.gateHp <= 0 || siege.wallHp <= 0 ? 'ready_to_storm' : 'breaching';

    // Enemy tower arrow counter-fire reduced by mobile shields & supply camp
    const shieldMit = Math.min(0.65, eq.shields * 0.18 + eq.supply_camp * 0.15);
    const lossText =
      shieldMit >= 0.45
        ? ['الدروع صدّت معظم سهام الأبراج!', 'Shields deflected most arrows!']
        : ['أبراج العدو أطلقت السهام على المهاجمين.', 'Enemy towers fired arrows.'];
    siege.lastEnemyActionAr = lossText[0];
    siege.lastEnemyActionEn = lossText[1];

    if (siege.phase === 'ready_to_storm') {
      s.stats.castlesBreached++;
      this.audio.dispatchCombatEvent('WallDestroyed', {
        x: REGION_DEFS[regionId].center.x,
        y: 3,
        z: REGION_DEFS[regionId].center.z,
      });
      this.showNotice(
        this.msg(
          `تم اختراق ${REGION_DEFS[regionId].nameAr}! اضغط «اقتحام واحتلال القلعة» لرفع رايتك!`,
          `${REGION_DEFS[regionId].nameEn} breached! Storm now to raise your flag!`
        ),
        'success'
      );
    } else {
      this.audio.dispatchCombatEvent('GateDamaged', {
        x: REGION_DEFS[regionId].center.x,
        y: 2,
        z: REGION_DEFS[regionId].center.z,
      });
      this.showNotice(
        this.msg(
          `قصف ناجح! ضرر البوابة -${gateDmg} · السور -${wallDmg}${intelMult > 1.15 ? ' (ميزة التجسس +30%!)' : ''}`,
          `Siege hit! Gate -${gateDmg} · Wall -${wallDmg}`
        ),
        'info'
      );
    }
    this.persist();
    this.emitSnapshot();
  }

  stormCapturedCastle(regionId: RegionId) {
    if (this.saveData.capturedRegions.includes(regionId)) return;
    const s = this.getStrategy();
    const siege = s.sieges[regionId];
    if (!siege || siege.phase !== 'ready_to_storm') return;

    siege.phase = 'captured';
    const def = REGION_DEFS[regionId];
    this.saveData.capturedRegions.push(regionId);
    this.saveData.lifetimeCaptures = Math.max(
      this.saveData.lifetimeCaptures + 1,
      this.saveData.capturedRegions.length - 1
    );
    const scaledCoin = this.scaleCoins(def.coinReward);
    this.saveData.coins += scaledCoin;
    this.saveData.wood += def.woodReward;
    this.saveData.stone += def.stoneReward;
    this.saveData.gems += def.gemReward;
    this.saveData.stats.roundEarnedCoins += scaledCoin;
    this.saveData.stats.roundEarnedWood += def.woodReward;
    this.saveData.stats.roundEarnedStone += def.stoneReward;
    this.grantXp(def.xpReward);

    // Sync 3D palace banner/roof colors & map expansion!
    const pz = this.palaceZones.get(regionId);
    if (pz) {
      pz.roofMats.forEach((m) => m.color.setHex(0x0f34a6));
      pz.bannerMats.forEach((m) => m.color.setHex(0x1d4ed8));
      pz.ringMat.color.setHex(0x3b82f6);
      pz.progressArc.visible = false;
    }
    this.regionProgress.set(regionId, 1);
    this.rebuildSectorOutpostWalls();
    this.updateDynamicBorderLine();
    this.spawnBurst(new THREE.Vector3(def.center.x, 3.5, def.center.z), 0xfacc15, 26);

    // Turn captured castle into a living growing settlement!
    s.settlements[regionId] = createSettlementForRegion(regionId, 1);
    this.audio.dispatchCombatEvent('CastleCaptured', {
      x: def.center.x,
      y: 3,
      z: def.center.z,
    });
    this.persist();
    this.showNotice(
      this.msg(
        `احتللت ${def.nameAr}! رُفعت راية المملكة وتأسست مستوطنة جديدة!`,
        `Captured ${def.nameEn}! Flag raised & new settlement founded!`
      ),
      'success'
    );
    if (this.saveData.capturedRegions.length >= 9 && !this.roundCompleted) {
      this.roundCompleted = true;
      this.roundVictoryOpen = true;
    }
    this.emitSnapshot();
  }

  upgradeSettlement(regionId: RegionId) {
    const s = this.getStrategy();
    const city = s.settlements[regionId];
    if (!city || city.stage >= 5) return;
    const next = (city.stage + 1) as CityStage;
    const nd = CITY_STAGE_DEFS[next];
    if (
      this.saveData.coins < nd.upgradeCoins ||
      s.resources.materials < nd.upgradeMaterials ||
      s.resources.iron < nd.upgradeIron
    ) {
      this.showNotice(
        this.msg(
          `تحتاج ${nd.upgradeCoins}💰 و${nd.upgradeMaterials} مواد و${nd.upgradeIron} حديد.`,
          `Need ${nd.upgradeCoins}💰, ${nd.upgradeMaterials} mats, ${nd.upgradeIron} iron.`
        ),
        'warning'
      );
      return;
    }
    this.saveData.coins -= nd.upgradeCoins;
    s.resources.materials -= nd.upgradeMaterials;
    s.resources.iron -= nd.upgradeIron;
    city.stage = next;
    city.maxHousing = nd.maxHousing;
    city.population = Math.min(nd.maxHousing, Math.max(city.population + 18, nd.minPop));
    city.buildingsCount += 4;
    city.security = Math.min(100, city.security + 10);
    city.lastBuildNoteAr = `تمت الترقية إلى ${nd.nameAr}!`;
    city.lastBuildNoteEn = `Upgraded to ${nd.nameEn}!`;
    s.stats.citiesUpgraded++;
    this.audio.playUpgrade();
    this.persist();
    this.showNotice(
      this.msg(`تطورت ${REGION_DEFS[regionId].nameAr} إلى ${nd.nameAr}!`, `Upgraded to ${nd.nameEn}!`),
      'success'
    );
    this.emitSnapshot();
  }

  toggleSettlementAutoGrow(regionId: RegionId) {
    const city = this.getStrategy().settlements[regionId];
    if (!city) return;
    city.autoGrow = !city.autoGrow;
    this.persist();
    this.emitSnapshot();
  }

  setSettlementPriority(regionId: RegionId, priority: CityZoneFocus) {
    const city = this.getStrategy().settlements[regionId];
    if (!city) return;
    city.priority = priority;
    city.lastBuildNoteAr =
      priority === 'agriculture'
        ? 'الأولوية: مزارع وإنتاج طعام.'
        : priority === 'industry'
          ? 'الأولوية: مناجم وورش بناء.'
          : priority === 'military'
            ? 'الأولوية: ثكنات وصناعة أسلحة.'
            : 'الأولوية: نمو متوازن.';
    city.lastBuildNoteEn = `Priority set to ${priority}.`;
    this.persist();
    this.emitSnapshot();
  }

  setSettlementDistrict(regionId: RegionId, district: CityDistrictType) {
    const city = this.getStrategy().settlements[regionId];
    if (!city) return;
    city.district = district;
    this.persist();
    this.emitSnapshot();
  }

  autoSuggestSettlement(regionId: RegionId) {
    const s = this.getStrategy();
    const city = s.settlements[regionId];
    if (!city) return;
    if (s.resources.food < 70) {
      city.priority = 'agriculture';
      city.lastBuildNoteAr = 'اقتراح تلقائي: طعام منخفض — تم تحويل الأولوية للزراعة!';
      city.lastBuildNoteEn = 'Auto-suggestion: Food low — switched priority to agriculture!';
    } else if (s.resources.iron < 40) {
      city.priority = 'industry';
      city.lastBuildNoteAr = 'اقتراح تلقائي: حديد منخفض — تم تحويل الأولوية للصناعة والمناجم!';
      city.lastBuildNoteEn = 'Auto-suggestion: Iron low — switched priority to industry!';
    } else {
      city.priority = 'military';
      city.district = 'military';
      city.lastBuildNoteAr = 'اقتراح تلقائي: اقتصاد ممتاز — تم تفعيل دعم الجيش والأسلحة!';
      city.lastBuildNoteEn = 'Auto-suggestion: Economy strong — boosted military production!';
    }
    this.audio.playSelect();
    this.persist();
    this.emitSnapshot();
  }

  demolishSettlementBuilding(regionId: RegionId) {
    const s = this.getStrategy();
    const city = s.settlements[regionId];
    if (!city || city.buildingsCount <= 2) return;
    city.buildingsCount--;
    s.resources.materials += 22;
    this.saveData.wood += 12;
    city.lastBuildNoteAr = 'تم هدم مبنى غير مرغوب واستعادة 22 مواد بناء و12 خشب.';
    city.lastBuildNoteEn = 'Demolished building (+22 materials, +12 wood).';
    this.audio.playSelect();
    this.persist();
    this.emitSnapshot();
  }

  private applyUpgradesToLiveArmy() {
    for (const u of this.units) {
      if (u.team !== 'player') continue;
      const stats = this.getPlayerUnitStats(u.kind);
      const ratio = u.hp / Math.max(1, u.maxHp);
      u.maxHp = stats.maxHp;
      u.hp = Math.max(1, Math.round(stats.maxHp * ratio));
      u.damage = stats.damage;
      u.speed = stats.speed;
      u.attackRange = stats.attackRange;
      u.attackCooldown = stats.attackCooldown;
      u.visual.hpFill.scale.x = Math.max(0.01, u.hp / u.maxHp);
    }
  }

  issueQuickCommand(mode: CommandMode) {
    this.commandMode = mode;
    const troopers = this.units.filter((u) => u.team === 'player' && u.kind !== 'king');
    const selected = troopers.filter((u) => u.selected);
    const active = selected.length > 0 ? selected : troopers;
    const king = this.units.find((u) => u.kind === 'king');

    if (mode === 'attack') {
      const enemies = this.units.filter((u) => u.team === 'enemy');
      if (enemies.length > 0) {
        for (const u of active) {
          let best = enemies[0];
          let bestD = u.visual.root.position.distanceTo(best.visual.root.position);
          for (const e of enemies) {
            const d = u.visual.root.position.distanceTo(e.visual.root.position);
            if (d < bestD) {
              bestD = d;
              best = e;
            }
          }
          u.roleOverride = 'assist';
          u.targetId = best.id;
          u.state = 'attacking';
        }
        this.audio.playMove();
        this.showNotice(this.msg('الجيش الأزرق يهاجم الأعداء بالمسدسات!', 'Blue army attacking!'), 'info');
      } else {
        this.showNotice(this.msg('لا يوجد أعداء قريبون الآن.', 'No enemies nearby.'), 'info');
      }
    } else if (mode === 'follow') {
      // Explicit Follow King order overrides 'base' lock so ALL active troops sprint behind the King!
      for (const u of active) {
        u.roleOverride = 'assist';
        u.state = 'follow';
        u.targetId = null;
        u.stuckTimer = 0;
        if (king) {
          u.destination.copy(king.visual.root.position);
        }
      }
      this.audio.playMove();
      this.showNotice(
        this.msg(
          `يتبعك الآن ${active.length} جندي فوراً ويلتفون حول العوائق!`,
          `${active.length} troops now following the King immediately!`
        ),
        'success'
      );
    } else if (mode === 'gather') {
      const ax = king ? king.visual.root.position.x : 0;
      const az = king ? king.visual.root.position.z : 3;
      for (const u of active) {
        u.roleOverride = 'protect';
        u.targetId = null;
        u.stuckTimer = 0;
      }
      this.commandGroupToPoint(active, ax, az, 'follow');
      this.showNotice(this.msg('تجمعت القوات حول الملك.', 'Troops gathered around King.'), 'info');
    } else if (mode === 'defend') {
      for (const u of active) {
        u.roleOverride = 'base';
        u.targetId = null;
      }
      this.commandGroupToPoint(active, 0, 5.2, 'defend');
      this.showNotice(this.msg('القوات تدافع عن بوابة القلعة.', 'Troops defending castle gate.'), 'info');
    } else if (mode === 'retreat') {
      for (const u of active) {
        u.roleOverride = 'assist';
        u.targetId = null;
      }
      this.commandGroupToPoint(active, 0, 1.5, 'retreat');
      this.showNotice(this.msg('تراجع وإعادة تنظيم داخل القلعة!', 'Retreating to regroup in base!'), 'warning');
    }
    this.emitSnapshot();
  }

  claimQuest(questId: string) {
    if (this.saveData.claimedQuests.includes(questId)) return;
    const q = QUEST_DEFS.find((x) => x.id === questId);
    if (!q || this.getQuestProgress(q.metric) < q.target) return;

    this.saveData.claimedQuests.push(questId);
    const scaledQuestCoin = this.scaleCoins(q.coinReward);
    this.saveData.coins += scaledQuestCoin;
    this.saveData.wood += q.woodReward;
    this.saveData.stone += q.stoneReward;
    this.saveData.gems += q.gemReward;
    this.saveData.stats.roundEarnedCoins += scaledQuestCoin;
    this.saveData.stats.roundEarnedWood += q.woodReward;
    this.saveData.stats.roundEarnedStone += q.stoneReward;
    this.grantXp(q.xpReward);
    this.audio.playCoin();
    this.persist();
    this.showNotice(
      this.msg(`استلمت مكافأة «${q.titleAr}»!`, `Claimed "${q.titleEn}"!`),
      'success'
    );
  }

  private getQuestProgress(metric: (typeof QUEST_DEFS)[number]['metric']): number {
    switch (metric) {
      case 'coins_collected':
        return this.saveData.stats.coinsCollected;
      case 'recruits':
        return this.saveData.stats.totalRecruits;
      case 'kills':
        return this.saveData.stats.totalKills;
      case 'regions':
        return this.saveData.capturedRegions.length;
      case 'upgrades':
        return this.saveData.stats.totalUpgrades;
      case 'building_level':
        return Math.max(...Object.values(this.saveData.buildings));
      case 'waves':
        return this.saveData.stats.wavesCleared;
    }
  }

  getAchievementProgress(metric: (typeof ACHIEVEMENT_DEFS)[number]['metric']): number {
    switch (metric) {
      case 'lifetime_kills':
        return this.saveData.lifetimeKills;
      case 'lifetime_captures':
        return this.saveData.lifetimeCaptures;
      case 'lifetime_recruits':
        return this.saveData.lifetimeRecruits;
      case 'perimeter_wall':
        return this.saveData.perimeterWallBought ? 1 : 0;
      case 'player_level':
        return this.saveData.playerLevel;
      case 'total_waves':
        return this.saveData.lifetimeWaves;
    }
  }

  claimAchievement(achievementId: string) {
    if (this.saveData.achievements.includes(achievementId)) return;
    const def = ACHIEVEMENT_DEFS.find((a) => a.id === achievementId);
    if (!def || this.getAchievementProgress(def.metric) < def.target) return;
    this.saveData.achievements.push(achievementId);
    this.saveData.gems += def.gemReward;
    this.audio.playRechargeSuccess();
    this.persist();
    this.showNotice(
      this.msg(
        `إنجاز دائم: «${def.titleAr}»! (+${def.gemReward} جوهرة)`,
        `Achievement Unlocked: "${def.titleEn}"! (+${def.gemReward} Gems)`
      ),
      'success'
    );
  }

  /** Wave scaling starts halved (0.5x = 50%), growing +50% per wave tier! Spawns from far map edge! */
  spawnWaveNow(sizeBoost = 0) {
    if (this.gameOver) return;
    this.waveNumber++;
    this.waveActive = true;
    this.waveCountdown = 55;
    const capturedCenters = Math.max(0, this.saveData.capturedRegions.length - 1);
    const powerMult = 0.5 + (this.waveNumber - 1) * 0.5 + capturedCenters * 0.25;
    const soldierCount = 2 + this.waveNumber + sizeBoost + Math.floor(capturedCenters / 2);
    const sides: ('south' | 'north' | 'east' | 'west')[] = ['south', 'east', 'west', 'north'];
    const side = sides[(this.waveNumber - 1) % sides.length];
    const sideLabel = this.getEdgeSideLabel(side);
    const castlePos = BUILDING_DEFS.castle.position;

    for (let i = 0; i < soldierCount; i++) {
      const sp = this.getFarMapEdgeSpawn(side, 12, (Math.random() - 0.5) * 3.5);
      const u = this.spawnUnit('red_soldier', sp.x, sp.z, false, powerMult);
      u.destination.set(castlePos.x, 0, castlePos.z + 3.2);
      u.state = 'moving';
    }

    const giantCount = this.waveNumber >= 2 ? Math.min(3, Math.floor(this.waveNumber / 2)) : 0;
    for (let g = 0; g < giantCount; g++) {
      const gsp = this.getFarMapEdgeSpawn(side, 8, 1.5 + g * 1.2);
      const giant = this.spawnUnit('red_giant', gsp.x, gsp.z, false, powerMult);
      giant.destination.set(castlePos.x, 0, castlePos.z + 3.2);
      giant.state = 'moving';
    }

    this.audio.playCommanderCall('king', 'reinforcement');
    this.showNotice(
      this.msg(
        `موجة حمراء ${this.waveNumber} قادمة من ${sideLabel.ar} نحو بوابة القلعة (قوة ${Math.round(powerMult * 100)}%)${giantCount > 0 ? ` + ${giantCount} عملاق!` : '!'}`,
        `Red wave ${this.waveNumber} marching from the ${sideLabel.en} (${Math.round(powerMult * 100)}% power)${giantCount > 0 ? ` + ${giantCount} Giant!` : '!'}`
      ),
      'warning'
    );
  }

  zoomBy(delta: number) {
    this.camGoalDistance = THREE.MathUtils.clamp(this.camGoalDistance + delta, 12, 62);
  }

  rotateBy(deltaRad: number) {
    this.camGoalYaw += deltaRad;
  }

  resetCamera() {
    const king = this.units.find((u) => u.kind === 'king');
    if (king) {
      this.camGoalTarget.set(king.visual.root.position.x, 0, king.visual.root.position.z);
    } else {
      this.camGoalTarget.set(0, 0, 2.5);
    }
    this.camGoalDistance = 24;
    this.camGoalYaw = 0;
  }

  restartGame(wipeSave = false, keepPermanent = true) {
    for (const u of this.units) this.scene.remove(u.visual.root);
    this.units = [];
    for (const f of this.fallingUnits) this.scene.remove(f.root);
    this.fallingUnits = [];
    this.reserveArmy = 0;
    for (const p of this.projectiles) this.scene.remove(p.mesh);
    this.projectiles = [];
    for (const d of this.dustSprites) this.scene.remove(d.sprite);
    this.dustSprites = [];
    this.gateQueue.clear();

    if (wipeSave) {
      this.armyResetCounts = null;
      this.saveData = keepPermanent
        ? SaveManager.resetRunOnly(this.saveData)
        : SaveManager.reset();
      this.saveData.platformSelected = true;
      this.persist();
    }
    this.kingReviveTimer = 0;
    this.medicRevivingKing = false;
    this.gameOver = false;
    this.roundVictoryOpen = false;
    this.roundCompleted = false;
    this.campaignElapsed = 0;
    this.normalAttackTimer = 30;
    this.weakRaidTimer = 50;
    this.majorInvasionTimer = 1800;
    this.reinforcementsTimer = 4800;
    this.majorInvasionWarned = false;
    this.waveSpawnQueue = [];
    this.waveSpawnTickTimer = 0;
    this.stage1Triggered = false;
    this.stage2Triggered = false;
    this.waveNumber = 0;
    this.waveCountdown = 55;
    this.waveActive = false;
    this.callArmyCooldown = 0;
    this.autoSpawnTimer = 0;
    this.initExplorationFromSave();
    this.frontierSpawnedSectors.clear();
    this.rebuildWallsAndGuards();
    this.rebuildSectorOutpostWalls();
    this.updateDynamicBorderLine();
    this.rebuildAllBuildings();
    this.syncCastleStats();
    this.castleHp = this.castleMaxHp;
    this.palaceGateHits = this.palaceGateMaxHits;
    this.palaceGateBroken = false;
    this.palaceGateHitCooldown = 0;
    this.updatePalaceGateVisuals();
    ALL_CAPTURABLE_REGIONS.forEach((rid) => {
      const cap = this.saveData.capturedRegions.includes(rid);
      this.regionProgress.set(rid, cap ? 1 : 0);
      const pz = this.palaceZones.get(rid);
      if (pz) {
        pz.roofMats.forEach((m) => m.color.setHex(cap ? 0x0f34a6 : 0xb91c1c));
        pz.bannerMats.forEach((m) => m.color.setHex(cap ? 0x1d4ed8 : 0xdc2626));
        pz.ringMat.color.setHex(cap ? 0x3b82f6 : 0xef4444);
        pz.progressArc.visible = !cap;
        pz.progressArc.scale.setScalar(cap ? 1 : 0.01);
      }
    });
    this.spawnWorldPickups();
    this.spawnStartingArmy();
    this.spawnEnemyGarrisons();
    this.resetCamera();
    this.emitSnapshot();
  }

  private persist() {
    SaveManager.save(this.saveData);
  }

  // ===== Smart Pathfinding, Bridge & Gate Navigation, Obstacle Avoidance =====

  /**
   * Computes an intelligent intermediate waypoint so soldiers ALWAYS take the easiest,
   * unobstructed route (bridges over the river, open gates through castle & perimeter walls)
   * when following the King or marching across the kingdom!
   */
  private computeNextWaypoint(pos: THREE.Vector3, goal: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
    out.copy(goal);
    if (this.navCache.lookup(this.frameBudget.frameIndex, pos.x, pos.z, goal.x, goal.z, this.lastNavCacheOut)) {
      out.set(this.lastNavCacheOut.x, 0, this.lastNavCacheOut.z);
      return out;
    }

    // 1. River crossing: always route cleanly across the closest wooden bridge!
    const posNorth = pos.z < 9.6;
    const posSouth = pos.z > 12.8;
    const goalNorth = goal.z < 9.6;
    const goalSouth = goal.z > 12.8;
    if ((posNorth && goalSouth) || (posSouth && goalNorth)) {
      let bestBridgeX = BRIDGE_XS[0];
      let bestCost = Infinity;
      for (const bx of BRIDGE_XS) {
        const cost = Math.hypot(pos.x - bx, pos.z - RIVER_Z) + Math.hypot(goal.x - bx, goal.z - RIVER_Z);
        if (cost < bestCost) {
          bestCost = cost;
          bestBridgeX = bx;
        }
      }
      if (Math.abs(pos.x - bestBridgeX) > 2.2) {
        out.set(bestBridgeX, 0, posNorth ? 8.6 : 13.8);
        return out;
      }
    }

    // 2. Inner Castle Gate routing synced to proportional innerWallBounds!
    const { halfX, minZ, maxZ } = this.innerWallBounds;
    const insideInner = pos.x > -halfX + 0.3 && pos.x < halfX - 0.3 && pos.z > minZ + 0.3 && pos.z < maxZ - 0.3;
    const goalInsideInner = goal.x > -halfX + 0.3 && goal.x < halfX - 0.3 && goal.z > minZ + 0.3 && goal.z < maxZ - 0.3;
    if (insideInner !== goalInsideInner) {
      const targetGateZ = (pos.z + goal.z) * 0.5 < (minZ + maxZ) * 0.5 ? minZ : maxZ;
      const distGate = Math.hypot(pos.x, pos.z - targetGateZ);
      if (Math.abs(pos.x) > 2.4 && distGate > 2.0) {
        out.set(0, 0, insideInner ? targetGateZ + (targetGateZ < 0 ? 1.8 : -1.8) : targetGateZ + (targetGateZ < 0 ? -1.8 : 1.8));
        return out;
      }
    }

    // 3. Outer 4-Zone Perimeter Wall gate routing when bought
    if (this.saveData.perimeterWallBought) {
      const ph = PERIMETER_HALF;
      const insidePerim = Math.abs(pos.x) < ph - 0.6 && Math.abs(pos.z) < ph - 0.6;
      const goalInsidePerim = Math.abs(goal.x) < ph - 0.6 && Math.abs(goal.z) < ph - 0.6;
      if (insidePerim !== goalInsidePerim) {
        const gates: [number, number][] = [
          [0, ph],
          [0, -ph],
          [-ph, 0],
          [ph, 0],
        ];
        let bestGate = gates[0];
        let bestD = Infinity;
        for (const g of gates) {
          const d = Math.hypot(pos.x - g[0], pos.z - g[1]) + Math.hypot(goal.x - g[0], goal.z - g[1]);
          if (d < bestD) {
            bestD = d;
            bestGate = g;
          }
        }
        if (Math.hypot(pos.x - bestGate[0], pos.z - bestGate[1]) > 4.2) {
          out.set(bestGate[0], 0, bestGate[1]);
          return out;
        }
      }
    }

    this.navCache.store(this.frameBudget.frameIndex, pos.x, pos.z, goal.x, goal.z, out.x, out.z);
    return out;
  }

  private applyWorldConstraints(pos: THREE.Vector3, radius = 0.55, isEnemy = false) {
    // Dynamic expanding playable map border (grows strongly on captured region sides!)
    const bounds = getDirectionalMapBounds(this.saveData.capturedRegions, this.exploredMaxDist);
    pos.x = THREE.MathUtils.clamp(pos.x, bounds.minX, bounds.maxX);
    pos.z = THREE.MathUtils.clamp(pos.z, bounds.minZ, bounds.maxZ);

    // River collision: crossable over all 5 wooden bridges!
    let onBridge = false;
    for (const bx of BRIDGE_XS) {
      if (Math.abs(pos.x - bx) < 3.1) {
        onBridge = true;
        break;
      }
    }
    if (!onBridge && pos.z > 9.35 && pos.z < 13.05) {
      if (pos.z < RIVER_Z) pos.z = 9.35;
      else pos.z = 13.05;
    }

    // Castle rampart collisions synced to exact proportional innerWallBounds!
    const { halfX, minZ, maxZ } = this.innerWallBounds;
    const gateHalf = 3.1 + (this.saveData.buildings.castle - 1) * 0.1;
    // South wall (and closed palace gate blocks ENEMIES only until broken after 5 fiery hits!)
    const southBlocked = Math.abs(pos.x) > gateHalf || (isEnemy && !this.palaceGateBroken);
    if (southBlocked && Math.abs(pos.x) < halfX + 0.5 && pos.z > maxZ - 0.85 && pos.z < maxZ + 0.85) {
      pos.z = pos.z < maxZ ? maxZ - 0.85 : maxZ + 0.85;
    }
    // North wall (and closed palace gate blocks ENEMIES only until broken after 5 fiery hits!)
    const northBlocked = Math.abs(pos.x) > gateHalf || (isEnemy && !this.palaceGateBroken);
    if (northBlocked && Math.abs(pos.x) < halfX + 0.5 && pos.z > minZ - 0.85 && pos.z < minZ + 0.85) {
      pos.z = pos.z < minZ ? minZ - 0.85 : minZ + 0.85;
    }
    // Side walls
    if (pos.z > minZ && pos.z < maxZ) {
      if (pos.x > -halfX - 0.75 && pos.x < -halfX + 0.75) pos.x = pos.x < -halfX ? -halfX - 0.75 : -halfX + 0.75;
      if (pos.x > halfX - 0.75 && pos.x < halfX + 0.75) pos.x = pos.x < halfX ? halfX - 0.75 : halfX + 0.75;
    }

    // Outer 4-Zone Perimeter Wall collisions (wide 12-unit gates at N, S, E, W!)
    if (this.saveData.perimeterWallBought) {
      const ph = PERIMETER_HALF;
      if (Math.abs(pos.x) > 6.0 && Math.abs(pos.x) < ph + 0.8) {
        if (pos.z > ph - 0.9 && pos.z < ph + 0.9) pos.z = pos.z < ph ? ph - 0.9 : ph + 0.9;
        if (pos.z > -ph - 0.9 && pos.z < -ph + 0.9) pos.z = pos.z < -ph ? -ph - 0.9 : -ph + 0.9;
      }
      if (Math.abs(pos.z) > 6.0 && Math.abs(pos.z) < ph + 0.8) {
        if (pos.x > ph - 0.9 && pos.x < ph + 0.9) pos.x = pos.x < ph ? ph - 0.9 : ph + 0.9;
        if (pos.x > -ph - 0.9 && pos.x < -ph + 0.9) pos.x = pos.x < -ph ? -ph - 0.9 : -ph + 0.9;
      }
    }

    // Smooth circle push out of buildings & trees
    for (const o of this.obstacles) {
      const dx = pos.x - o.x;
      const dz = pos.z - o.z;
      const minD = o.r + radius;
      const dSq = dx * dx + dz * dz;
      if (dSq > 0.0001 && dSq < minD * minD) {
        const d = Math.sqrt(dSq);
        pos.x = o.x + (dx / d) * minD;
        pos.z = o.z + (dz / d) * minD;
      }
    }
  }

  // ===== World Interaction =====

  private commandGroupToPoint(
    list: UnitEntity[],
    x: number,
    z: number,
    mode: 'moving' | 'follow' | 'defend' | 'retreat' = 'moving'
  ) {
    const n = list.length;
    if (n === 0) return;
    const cols = Math.ceil(Math.sqrt(n));
    const spacing = 1.65;
    list.forEach((u, idx) => {
      const row = Math.floor(idx / cols);
      const col = idx % cols;
      const ox = (col - (cols - 1) / 2) * spacing;
      const oz = (row - Math.floor((n - 1) / cols) / 2) * spacing;
      u.destination.set(x + ox, 0, z + oz);
      u.targetId = null;
      u.state = mode;
    });
    this.spawnRipple(x, z, 0xfacc15);
    this.audio.playMove();
  }

  private spawnRipple(x: number, z: number, color: number) {
    const mesh = new THREE.Mesh(
      this.rippleGeo,
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.08, z);
    this.scene.add(mesh);
    this.ripples.push({ mesh, life: 0.55, maxLife: 0.55 });
  }

  private spawnBurst(pos: THREE.Vector3, color: number, count: number) {
    const scaledCount = Math.max(1, Math.round(count * this.particleScale));
    for (let i = 0; i < scaledCount; i++) {
      const mesh = this.particlePool.acquire(color);
      mesh.position.copy(pos);
      if (!mesh.parent) this.scene.add(mesh);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 6,
          2.2 + Math.random() * 4.5,
          (Math.random() - 0.5) * 6
        ),
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
      });
    }
  }

  private spawnSpeedDust(x: number, z: number) {
    const sprite = this.dustPool.acquire();
    sprite.position.set(
      x + (Math.random() - 0.5) * 0.7,
      0.28 + Math.random() * 0.22,
      z + (Math.random() - 0.5) * 0.7
    );
    const startScale = 0.55 + Math.random() * 0.35;
    sprite.scale.setScalar(startScale);
    if (!sprite.parent) this.scene.add(sprite);
    this.dustSprites.push({
      sprite,
      vel: new THREE.Vector3(
        (Math.random() - 0.5) * 1.1,
        0.9 + Math.random() * 0.9,
        (Math.random() - 0.5) * 1.1
      ),
      life: 0.42,
      maxLife: 0.42,
      startScale,
    });
  }

  private fireProjectile(
    from: THREE.Vector3,
    targetPos: THREE.Vector3,
    team: Team,
    damage: number,
    heavy = false
  ) {
    const mesh = this.projectilePool.acquire(team, heavy);
    mesh.position.copy(from);
    _tmpVecA.subVectors(targetPos, from).normalize();
    mesh.lookAt(targetPos);
    if (!mesh.parent) this.scene.add(mesh);
    this.projectiles.push({
      mesh,
      pos: from.clone(),
      vel: _tmpVecA.clone().multiplyScalar(32),
      team,
      damage,
      life: 1.4,
    });
    this.audio.playGunshot(heavy, { x: from.x, y: from.y, z: from.z });
  }

  // ===== Pointer & Keyboard Events =====

  private getCanvasNdc(clientX: number, clientY: number) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _mouseNdc.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    _mouseNdc.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
  }

  private pickGround(clientX: number, clientY: number): THREE.Vector3 | null {
    this.getCanvasNdc(clientX, clientY);
    _raycaster.setFromCamera(_mouseNdc, this.camera);
    const hit = new THREE.Vector3();
    return _raycaster.ray.intersectPlane(_groundPlane, hit);
  }

  private pickUnit(clientX: number, clientY: number): UnitEntity | null {
    this.getCanvasNdc(clientX, clientY);
    _raycaster.setFromCamera(_mouseNdc, this.camera);
    const boxes = this.units.map((u) => u.visual.hitBox);
    const hits = _raycaster.intersectObjects(boxes, false);
    if (hits.length === 0) return null;
    const id = hits[0].object.userData.unitId as number;
    return this.units.find((u) => u.id === id) ?? null;
  }

  private pickBuilding(clientX: number, clientY: number): BuildingId | null {
    this.getCanvasNdc(clientX, clientY);
    _raycaster.setFromCamera(_mouseNdc, this.camera);
    const boxes = Array.from(this.buildings.values()).map((b) => b.hitBox);
    const hits = _raycaster.intersectObjects(boxes, false);
    if (hits.length === 0) return null;
    return (hits[0].object.userData.buildingId as BuildingId) ?? null;
  }

  private handleTapCommand(
    clientX: number,
    clientY: number,
    isRightClick: boolean,
    additive: boolean
  ) {
    if (!this.started) return;
    this.audio.unlock();

    const hitUnit = this.pickUnit(clientX, clientY);
    if (hitUnit && hitUnit.team === 'enemy') {
      const sel = this.units.filter((u) => u.team === 'player' && u.selected);
      const attackers =
        sel.length > 0 ? sel : this.units.filter((u) => u.team === 'player');
      for (const u of attackers) {
        u.targetId = hitUnit.id;
        u.state = 'attacking';
      }
      this.spawnRipple(hitUnit.visual.root.position.x, hitUnit.visual.root.position.z, 0xef4444);
      this.audio.playMove();
      this.emitSnapshot();
      return;
    }

    if (hitUnit && hitUnit.team === 'player' && !isRightClick) {
      this.units.forEach((u) => {
        if (u.id === hitUnit.id) u.selected = additive ? !u.selected : true;
        else if (!additive) u.selected = false;
        u.visual.selectRing.visible = u.selected;
        u.visual.hpBarGroup.visible = u.selected || u.kind === 'king' || u.hp < u.maxHp;
      });
      this.audio.playSelect();
      this.emitSnapshot();
      return;
    }

    if (!isRightClick) {
      const bId = this.pickBuilding(clientX, clientY);
      if (bId) {
        this.activeBuildingPanel = bId;
        this.audio.playSelect();
        this.emitSnapshot();
        return;
      }
    }

    const gPos = this.pickGround(clientX, clientY);
    if (!gPos) return;
    const sel = this.units.filter((u) => u.team === 'player' && u.selected);
    const troopers = sel.filter((u) => u.kind !== 'king');
    if (troopers.length > 0) {
      this.commandGroupToPoint(troopers, gPos.x, gPos.z, 'moving');
    } else if (sel.length === 1 && sel[0].kind === 'king' && isRightClick) {
      sel[0].destination.set(gPos.x, 0, gPos.z);
      this.spawnRipple(gPos.x, gPos.z, 0xfacc15);
      this.audio.playMove();
    }
    this.emitSnapshot();
  }

  private onPointerDown = (e: PointerEvent) => {
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.pointerStart = { x: e.clientX, y: e.clientY };
    this.lastPointer = { x: e.clientX, y: e.clientY };

    // Clicking any golden Wall Control Square opens that wall's Guard Tent modal immediately!
    if (this.started && e.button === 0 && this.wallControlBoxes.length > 0) {
      this.getCanvasNdc(e.clientX, e.clientY);
      _raycaster.setFromCamera(_mouseNdc, this.camera);
      const wallHits = _raycaster.intersectObjects(this.wallControlBoxes, false);
      if (wallHits.length > 0) {
        const wallId = wallHits[0].object.userData.wallSideId as WallSideId | undefined;
        if (wallId) {
          this.activeWallModal = wallId;
          this.audio.playSelect();
          this.emitSnapshot();
          return;
        }
      }
    }

    if (this.activePointers.size === 2) {
      const pts = Array.from(this.activePointers.values());
      this.pinchStartDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      this.pinchStartCamDist = this.camGoalDistance;
      this.isDraggingBox = false;
      this.onSelectionBox({ active: false, x1: 0, y1: 0, x2: 0, y2: 0 });
      return;
    }

    if (e.button === 1 || e.button === 2) {
      this.isOrbitDrag = true;
      return;
    }
    if (e.button === 0 && this.saveData.selectedPlatform === 'desktop') {
      this.isDraggingBox = true;
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.activePointers.has(e.pointerId)) return;
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (this.activePointers.size === 2) {
      const pts = Array.from(this.activePointers.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (this.pinchStartDist > 10) {
        this.camGoalDistance = THREE.MathUtils.clamp(
          this.pinchStartCamDist * (this.pinchStartDist / Math.max(10, dist)),
          12,
          62
        );
      }
      return;
    }

    const dx = e.clientX - this.lastPointer.x;
    this.lastPointer = { x: e.clientX, y: e.clientY };
    const movedTotal = Math.hypot(
      e.clientX - this.pointerStart.x,
      e.clientY - this.pointerStart.y
    );

    if (this.isOrbitDrag && movedTotal > 8) {
      this.camGoalYaw -= dx * 0.008 * this.saveData.settings.cameraSensitivity;
      return;
    }

    if (this.isDraggingBox && movedTotal > 12) {
      this.onSelectionBox({
        active: true,
        x1: Math.min(this.pointerStart.x, e.clientX),
        y1: Math.min(this.pointerStart.y, e.clientY),
        x2: Math.max(this.pointerStart.x, e.clientX),
        y2: Math.max(this.pointerStart.y, e.clientY),
      });
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    this.activePointers.delete(e.pointerId);
    const moved = Math.hypot(
      e.clientX - this.pointerStart.x,
      e.clientY - this.pointerStart.y
    );

    if (this.isOrbitDrag) {
      this.isOrbitDrag = false;
      if (moved <= 10) {
        this.handleTapCommand(e.clientX, e.clientY, true, e.shiftKey);
      }
      return;
    }

    if (this.isDraggingBox && moved > 14) {
      this.isDraggingBox = false;
      this.onSelectionBox({ active: false, x1: 0, y1: 0, x2: 0, y2: 0 });
      this.selectUnitsInScreenBox(
        Math.min(this.pointerStart.x, e.clientX),
        Math.min(this.pointerStart.y, e.clientY),
        Math.max(this.pointerStart.x, e.clientX),
        Math.max(this.pointerStart.y, e.clientY)
      );
      return;
    }

    this.isDraggingBox = false;
    this.onSelectionBox({ active: false, x1: 0, y1: 0, x2: 0, y2: 0 });

    if (moved <= 14) {
      this.handleTapCommand(e.clientX, e.clientY, e.button === 2, e.shiftKey);
    }
  };

  private selectUnitsInScreenBox(x1: number, y1: number, x2: number, y2: number) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    let count = 0;
    for (const u of this.units) {
      if (u.team !== 'player') continue;
      _tmpProj.copy(u.visual.root.position).setY(1.0).project(this.camera);
      const sx = rect.left + ((_tmpProj.x + 1) / 2) * rect.width;
      const sy = rect.top + ((-_tmpProj.y + 1) / 2) * rect.height;
      const inside = sx >= x1 && sx <= x2 && sy >= y1 && sy <= y2;
      u.selected = inside;
      u.visual.selectRing.visible = inside;
      u.visual.hpBarGroup.visible = inside || u.kind === 'king' || u.hp < u.maxHp;
      if (inside) count++;
    }
    if (count > 0) this.audio.playSelect();
    this.emitSnapshot();
  }

  private onContextMenu = (e: MouseEvent) => e.preventDefault();
  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    this.zoomBy(e.deltaY * 0.018);
  };
  private onKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight' ||
      e.code === 'Space'
    ) {
      e.preventDefault();
    }
    this.keys.add(e.code);
    if (e.code === 'Space' && this.started) {
      this.issueQuickCommand('attack');
    } else if (e.code === 'KeyP') {
      this.togglePause();
    }
  };
  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };
  private onWindowBlur = () => {
    this.keys.clear();
    this.joystick.x = 0;
    this.joystick.y = 0;
    this.activePointers.clear();
    this.isOrbitDrag = false;
    this.isDraggingBox = false;
    this.onSelectionBox({ active: false, x1: 0, y1: 0, x2: 0, y2: 0 });
  };
  private onVisibilityChange = () => {
    if (document.hidden) this.onWindowBlur();
  };
  private onResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  };

  private bindEvents() {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    dom.addEventListener('contextmenu', this.onContextMenu);
    dom.addEventListener('wheel', this.onWheel, { passive: false });
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    window.addEventListener('resize', this.onResize);
    window.addEventListener(HAMOOSA_GRAPHICS_CHANGE_EVENT, this.onGraphicsChange);
  }

  private updateCameraTransform() {
    const hDist = Math.cos(this.camPitch) * this.camDistance;
    const vDist = Math.max(4.5, Math.sin(this.camPitch) * this.camDistance);
    this.camera.position.set(
      this.camTarget.x + Math.sin(this.camYaw) * hDist,
      vDist,
      this.camTarget.z + Math.cos(this.camYaw) * hDist
    );
    this.camera.lookAt(this.camTarget.x, 0.8, this.camTarget.z);
  }

  // ===== Main Loop =====

  private tick = () => {
    if (this.disposed) return;

    // Optional FPS pacing for 30/60/120 target presets
    const now = performance.now();
    const minFrameMs =
      this.saveData.settings.targetFps === 30 ? 31 : this.saveData.settings.targetFps === 60 ? 15 : 0;
    if (!this.isSoftwareGl && minFrameMs > 0 && now - this.lastRenderTime < minFrameMs) {
      this.frameId = requestAnimationFrame(this.tick);
      return;
    }
    this.lastRenderTime = now;
    const frameMs = this.perfMonitor.recordFrame(now);
    this.navCache.sampleWindow(now);
    this.frameBudget.beginFrame(12);

    const dt = Math.min(0.05, this.clock.getDelta());
    const elapsed = this.clock.elapsedTime;

    if (!this.started) {
      this.camGoalYaw = Math.sin(elapsed * 0.22) * 0.35;
      this.camGoalTarget.set(0, 0, 1.5);
      this.camGoalDistance = 21;
    }

    const cpuStart = performance.now();
    if (this.started && !this.paused && !this.gameOver && !this.authLocked) {
      this.stepCampaign(dt);
      this.stepAutoSpawner(dt);
      this.stepReserveDeploy();
      this.stepKingDirectControl(dt);
      this.stepPickups(dt, elapsed);
      this.stepCaptureZones(dt);
      this.stepEconomy(dt);
      this.stepWaves(dt);
      this.stepTowerDefense(dt);
      this.stepWallGuards(dt);
      const aiStart = performance.now();
      this.stepUnits(dt);
      this.perfMonitor.lastAiStepMs = performance.now() - aiStart;
      const physStart = performance.now();
      this.stepProjectiles(dt);
      this.perfMonitor.lastPhysicsStepMs = performance.now() - physStart;
    }

    this.stepFallingUnits(dt);
    this.stepCamera(dt);
    this.stepDayNightCycle(dt, elapsed);
    this.stepWorldAnimations(dt, elapsed);
    this.stepParticlesAndRipples(dt);
    this.stepAudioContext(dt);
    this.perfMonitor.lastCpuStepMs = performance.now() - cpuStart;

    // Sustained Auto-Quality hysteresis tuning (never flips on single spike!)
    const activeProfile = this.saveData.settings.performanceProfile ?? 'auto';
    const nextAutoProfile = this.dynamicQuality.sample(activeProfile, frameMs, now);
    if (nextAutoProfile) {
      this.applyQualityProfilePreset(nextAutoProfile);
    }

    // Active Advanced Graphics Performance Monitor & Dynamic Resolution Scaling
    this.advancedPerfMonitor.update(dt);
    this.perfAnalyzer.recordFrame(frameMs, readBrowserMemoryMb());
    if (!this.isSoftwareGl && this.saveData.settings.dynamicResolution !== false) {
      this.advDynResTimer += dt;
      // 2.5s window + 0.08 step prevents WebGL backbuffer resize stutter during active play
      if (this.advDynResTimer >= 2.5) {
        this.advDynResTimer = 0;
        const avgMs = this.advancedPerfMonitor.getAverageFrameTime() || frameMs;
        this.advancedDynRes.update(avgMs);
        const scaled = this.advancedDynRes.getScale();
        if (Math.abs(scaled - this.lastAppliedDynScale) >= 0.08) {
          this.advancedGraphicsBackend.setResolutionScale(scaled);
        }
      }
    }

    if (this.noticeTimer > 0) {
      this.noticeTimer -= dt;
      if (this.noticeTimer <= 0) {
        this.noticeText = null;
        this.emitSnapshot();
      }
    }

    this.snapshotTimer += dt;
    if (this.snapshotTimer >= 0.38) {
      this.snapshotTimer = 0;
      this.emitSnapshot();
    }

    const renderStart = performance.now();
    this.renderer.render(this.scene, this.camera);
    this.perfMonitor.lastRenderStepMs = performance.now() - renderStart;

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private stepAudioContext(dt: number) {
    if (!this.started) return;
    const king = this.units.find((u) => u.kind === 'king');
    const kx = king ? king.visual.root.position.x : this.camera.position.x;
    const kz = king ? king.visual.root.position.z : this.camera.position.z;
    const ky = king ? king.visual.root.position.y + 1.5 : this.camera.position.y;
    const distFromBase = Math.hypot(kx, kz);
    const isNearCastle = distFromBase < 16;
    const isIndoor = distFromBase < 8.5;
    const isNearCity = distFromBase < 28 || this.saveData.capturedRegions.length >= 2;

    let enemies = 0;
    let allies = 0;
    for (const u of this.units) {
      if (u.hp <= 0) continue;
      if (u.team === 'enemy') enemies++;
      else allies++;
    }

    const st = this.getStrategy();
    const siegeActive = Object.values(st.sieges).some(
      (s) => s && (s.phase === 'camp_ready' || s.phase === 'breaching' || s.phase === 'ready_to_storm')
    );
    const espionageActive = st.spies.some((sp) => sp.status === 'mission');
    const isNight = this.timeOfDay < 0.22 || this.timeOfDay > 0.78;
    const cityPop = Object.values(st.settlements).reduce((sum, c) => sum + (c?.population ?? 0), 0);
    const battleIntensity = Math.min(1, enemies / 24);

    let musicState: MusicState = 'kingdom_building';
    if (this.gameOver) musicState = 'defeat';
    else if (this.roundVictoryOpen) musicState = 'victory';
    else if (siegeActive) musicState = 'siege';
    else if (enemies > 4 && this.waveActive) musicState = 'combat';
    else if (espionageActive) musicState = 'espionage';
    else if (isIndoor) musicState = 'royal_palace';
    else if (isNight) musicState = 'night_ambience';
    else if (distFromBase > 32) musicState = 'exploration';

    let biome: AcousticZone = 'outdoor';
    if (isIndoor) biome = 'castle_indoor';
    else if (isNearCity && distFromBase < 22) biome = 'city_market';
    else if (kx < -30) biome = 'forest';
    else if (kx > 30) biome = 'desert';
    else if (kz < -40) biome = 'mountain';

    const fwd = new THREE.Vector3();
    this.camera.getWorldDirection(fwd);

    this.audio.updateContext(dt, {
      listenerPos: { x: kx, y: ky, z: kz },
      listenerForward: { x: fwd.x, y: fwd.y, z: fwd.z },
      musicState,
      rainIntensity: this.rainIntensity,
      timeOfDay: this.timeOfDay,
      season: this.season,
      cityPopulation: cityPop,
      cityActivity: isNight ? 0.25 : 0.9,
      activeEnemies: enemies,
      activeAllies: allies,
      isNearCastle,
      isNearCity,
      isIndoor,
      biome,
      siegeActive,
      espionageActive,
      battleIntensity,
      nearRiver: Math.abs(kz - 36) < 12,
    });
  }

  private stepCampaign(dt: number) {
    this.campaignElapsed += dt;
    if (this.callArmyCooldown > 0) {
      this.callArmyCooldown = Math.max(0, this.callArmyCooldown - dt);
    }
    if (!this.stage1Triggered && this.campaignElapsed >= 95) {
      this.stage1Triggered = true;
      this.spawnWaveNow(0);
    }
    if (!this.stage2Triggered && this.campaignElapsed >= 182) {
      this.stage2Triggered = true;
      this.spawnWaveNow(1);
    }
    if (!this.roundCompleted && this.campaignElapsed >= ROUND_DURATION_SEC) {
      this.roundCompleted = true;
      this.roundVictoryOpen = true;
      this.audio.playRegionUnlock();
      this.emitSnapshot();
    }
  }

  /** Automatically deploys banked reserve troops immediately when slots free up */
  private stepReserveDeploy() {
    if (this.reserveArmy <= 0) return;
    const liveTroopers = this.units.filter((u) => u.team === 'player' && u.kind !== 'king').length;
    if (liveTroopers >= MAX_LIVE_BLUE_TROOPS) return;
    const bp = BUILDING_DEFS.barracks.position;
    const king = this.units.find((u) => u.kind === 'king');
    const sx = bp.x + 2.2 + (Math.random() - 0.5) * 1.4;
    const sz = bp.z + 2.2 + (Math.random() - 0.5) * 1.4;
    const u = this.spawnUnit('blue_regular', sx, sz, false);
    u.state = 'follow';
    if (king) u.destination.copy(king.visual.root.position);
    this.reserveArmy--;
  }

  /** Fixed 1-second interval auto-spawner producing +1 base, +3, +5, +7... Blue Helpers/sec */
  private stepAutoSpawner(dt: number) {
    this.stockCheckTimer += dt;
    if (this.stockCheckTimer >= 1.0) {
      this.stockCheckTimer = 0;
      this.applyStockRefillIfDue();
    }
    this.autoSpawnTimer += dt;
    if (this.autoSpawnTimer < 1.0) return;
    this.autoSpawnTimer -= 1.0;

    const liveTroopers = this.units.filter((u) => u.team === 'player' && u.kind !== 'king').length;
    const space = Math.max(0, MAX_LIVE_BLUE_TROOPS - liveTroopers);
    const rate = getAutoSpawnRatePerSec(this.saveData.autoSpawnLevel);
    const spawnBatch = Math.min(rate, space);
    if (spawnBatch <= 0) return;

    const bp = BUILDING_DEFS.barracks.position;
    const king = this.units.find((u) => u.kind === 'king');

    for (let i = 0; i < spawnBatch; i++) {
      const sx = bp.x + 2.0 + (Math.random() - 0.5) * 2.2;
      const sz = bp.z + 2.3 + (Math.random() - 0.5) * 1.8;
      const kind: RecruitableKind = i % 3 === 1 ? 'blue_fast' : 'blue_regular';
      const u = this.spawnUnit(kind, sx, sz, false);
      u.state = 'follow';
      if (king) {
        u.destination.copy(king.visual.root.position);
      }
    }
    this.syncArmyCountsToSave();
  }

  private stepKingDirectControl(dt: number) {
    if (this.kingHealCooldown > 0) {
      this.kingHealCooldown = Math.max(0, this.kingHealCooldown - dt);
    }
    this.kingLastDamageTimer += dt;
    this.kingRegenSparkleTimer = Math.max(0, this.kingRegenSparkleTimer - dt);

    const king = this.units.find((u) => u.kind === 'king');
    if (!king) {
      // ===== Free Spectator Camera & 40s Infinite King Revive Timer =====
      if (this.kingReviveTimer > 0) {
        this.kingReviveTimer = Math.max(0, this.kingReviveTimer - dt);

        // Allow free spectator camera panning across the entire battlefield while dead!
        let cx = this.joystick.x;
        let cz = this.joystick.y;
        if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) cz -= 1;
        if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) cz += 1;
        if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) cx -= 1;
        if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) cx += 1;
        if (this.keys.has('KeyQ')) this.camGoalYaw += 1.6 * dt;
        if (this.keys.has('KeyE')) this.camGoalYaw -= 1.6 * dt;

        const cMag = Math.hypot(cx, cz);
        if (cMag > 0.08) {
          const sin = Math.sin(this.camYaw);
          const cos = Math.cos(this.camYaw);
          const nx = cx / cMag;
          const nz = cz / cMag;
          const panSpeed = 24 * dt;
          const wx = nx * cos + nz * sin;
          const wz = -nx * sin + nz * cos;
          const b = getDirectionalMapBounds(this.saveData.capturedRegions, this.exploredMaxDist);
          this.camGoalTarget.x = THREE.MathUtils.clamp(this.camGoalTarget.x + wx * panSpeed, b.minX + 2, b.maxX - 2);
          this.camGoalTarget.z = THREE.MathUtils.clamp(this.camGoalTarget.z + wz * panSpeed, b.minZ + 2, b.maxZ - 2);
        }

        const livingMedics = this.units.filter((u) => u.kind === 'blue_medic');
        this.medicRevivingKing = livingMedics.length > 0;

        if (this.kingReviveTimer <= 0) {
          const reviveSpot =
            livingMedics.length > 0
              ? livingMedics[0].visual.root.position.clone()
              : new THREE.Vector3(
                  BUILDING_DEFS.castle.position.x,
                  0,
                  BUILDING_DEFS.castle.position.z + 2.8
                );
          const revived = this.spawnUnit('king', reviveSpot.x, reviveSpot.z, true);
          revived.hp = revived.maxHp;
          revived.visual.hpFill.scale.x = 1;
          this.medicRevivingKing = false;
          this.kingLastDamageTimer = 99;
          this.camGoalTarget.set(reviveSpot.x, 0, reviveSpot.z);
          this.spawnBurst(reviveSpot.clone().setY(1.3), 0x10b981, 24);
          this.audio.playUpgrade();
          this.persist();
          this.showNotice(
            livingMedics.length > 0
              ? this.msg('أحيا الطبيب الملك حموصة بحقنته الأبدية!', 'Royal Medic revived King Hamousa with infinite syringe!')
              : this.msg('عاد الملك حموصة إلى المعركة في القاعدة!', 'King Hamousa respawned at the castle base!'),
            'success'
          );
          this.emitSnapshot();
        }
      }
      return;
    }

    if (this.exploredDirtyTimer > 0) this.exploredDirtyTimer -= dt;
    const distCastle = Math.hypot(
      king.visual.root.position.x - BUILDING_DEFS.castle.position.x,
      king.visual.root.position.z - BUILDING_DEFS.castle.position.z
    );
    const nearCastle = distCastle < 6.5;
    if (king.hp < king.maxHp && (nearCastle || this.kingLastDamageTimer >= 3.2)) {
      const regenRate = nearCastle ? 42 : 24;
      king.hp = Math.min(king.maxHp, king.hp + regenRate * dt);
      king.visual.hpFill.scale.x = Math.max(0.01, king.hp / king.maxHp);
      king.visual.hpBarGroup.visible = true;
      if (this.kingRegenSparkleTimer <= 0) {
        this.kingRegenSparkleTimer = 0.65;
        this.spawnBurst(king.visual.root.position.clone().setY(1.25), 0x10b981, 4);
      }
    }

    let ix = this.joystick.x;
    let iz = this.joystick.y;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iz -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iz += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1;

    if (this.keys.has('KeyQ')) this.camGoalYaw += 1.6 * dt;
    if (this.keys.has('KeyE')) this.camGoalYaw -= 1.6 * dt;

    const mag = Math.hypot(ix, iz);
    const pos = king.visual.root.position;
    if (mag > 0.08) {
      const clampedMag = Math.min(1, mag);
      const nx = ix / mag;
      const nz = iz / mag;
      const sin = Math.sin(this.camYaw);
      const cos = Math.cos(this.camYaw);
      const wx = nx * cos + nz * sin;
      const wz = -nx * sin + nz * cos;

      // Physics-smoothed acceleration & friction via HamoosaPhysics!
      const body = {
        velocityX: king.vx,
        velocityZ: king.vz,
        positionX: pos.x,
        positionZ: pos.z,
        radius: 0.65,
      };
      this.physics.deltaTime = Math.min(dt, 1 / 30);
      const speedMult = this.weatherSpeedMult;
      this.physics.calculateMovement(body, {
        x: wx * clampedMag * (king.speed / 1.4) * speedMult,
        z: wz * clampedMag * (king.speed / 1.4) * speedMult,
      });
      king.vx = body.velocityX;
      king.vz = body.velocityZ;

      pos.x = body.positionX;
      pos.z = body.positionZ;
      this.applyWorldConstraints(pos, 0.65);
      this.recordKingExploration(pos.x, pos.z);

      king.destination.copy(pos);
      const desiredYaw = Math.atan2(wx, wz);
      let dyaw = desiredYaw - king.visual.root.rotation.y;
      while (dyaw > Math.PI) dyaw -= Math.PI * 2;
      while (dyaw < -Math.PI) dyaw += Math.PI * 2;
      king.visual.root.rotation.y += dyaw * Math.min(1, dt * 14);
      king.bankAngle = THREE.MathUtils.damp(king.bankAngle, -THREE.MathUtils.clamp(dyaw * 0.25, -0.18, 0.18), 9, dt);
      king.targetId = null;
      king.state = 'moving';

      king.stepAudioTimer -= dt;
      if (king.stepAudioTimer <= 0) {
        king.stepAudioTimer = 0.29;
        const surface = Math.hypot(pos.x, pos.z) < 14 ? 'stone' : pos.x > 30 ? 'sand' : 'grass';
        this.audio.playTerrainFootstep(surface, true, false, { x: pos.x, y: 0.4, z: pos.z });
      }

      if (this.saveData.settings.effectsQuality !== 'low') {
        this.kingDustTimer -= dt;
        if (this.kingDustTimer <= 0) {
          this.kingDustTimer = 0.06;
          this.spawnSpeedDust(pos.x - wx * 0.45, pos.z - wz * 0.45);
        }
      }
    } else {
      // Natural ground friction deceleration
      king.vx = THREE.MathUtils.damp(king.vx, 0, 10, dt);
      king.vz = THREE.MathUtils.damp(king.vz, 0, 10, dt);
      if (Math.hypot(king.vx, king.vz) > 0.25) {
        pos.x += king.vx * dt;
        pos.z += king.vz * dt;
        this.applyWorldConstraints(pos, 0.65);
      } else {
        king.vx = 0;
        king.vz = 0;
        if (king.state === 'moving') king.state = 'idle';
      }
      king.bankAngle = THREE.MathUtils.damp(king.bankAngle, 0, 10, dt);
    }

    if (this.saveData.settings.cameraFollowKing) {
      this.camGoalTarget.set(king.visual.root.position.x, 0, king.visual.root.position.z);
    }
  }

  private stepCamera(dt: number) {
    this.camTarget.x = THREE.MathUtils.damp(this.camTarget.x, this.camGoalTarget.x, 8, dt);
    this.camTarget.z = THREE.MathUtils.damp(this.camTarget.z, this.camGoalTarget.z, 8, dt);
    this.camDistance = THREE.MathUtils.damp(this.camDistance, this.camGoalDistance, 8, dt);
    this.camYaw = THREE.MathUtils.damp(this.camYaw, this.camGoalYaw, 8, dt);
    this.updateCameraTransform();

    if (this.cameraShake > 0.005) {
      this.camera.position.x += (Math.random() - 0.5) * this.cameraShake;
      this.camera.position.y += (Math.random() - 0.5) * this.cameraShake * 0.7;
      this.camera.position.z += (Math.random() - 0.5) * this.cameraShake;
      this.cameraShake = THREE.MathUtils.damp(this.cameraShake, 0, 9, dt);
    } else {
      this.cameraShake = 0;
    }
  }

  private stepDayNightCycle(dt: number, elapsed: number) {
    if (this.saveData.settings.dayNightCycle && this.started && !this.paused) {
      this.timeOfDay = (this.timeOfDay + dt * 0.006) % 1;
    }
    if (this.started && !this.paused) {
      this.seasonTimer += dt;
    }

    // Active season (auto cycles every 75s across all 4 life seasons, or manual override!)
    const seasonList: SeasonId[] = ['spring', 'summer', 'autumn', 'winter'];
    this.season =
      this.saveData.settings.seasonMode === 'auto'
        ? seasonList[Math.floor(this.seasonTimer / 75) % 4]
        : this.saveData.settings.seasonMode;

    // Winter rain intensity branches (none / light / medium / heavy)
    if (this.season === 'winter') {
      if (this.saveData.settings.winterRainMode === 'auto') {
        const sub = Math.floor(this.seasonTimer / 22) % 3;
        this.rainIntensity = sub === 0 ? 'light' : sub === 1 ? 'medium' : 'heavy';
      } else {
        this.rainIntensity = this.saveData.settings.winterRainMode;
      }
    } else {
      this.rainIntensity = 'none';
    }

    // Real gameplay weather multipliers (Winter Gear grants 100% immunity for player army!)
    if (this.saveData.winterGearBought) {
      this.weatherSpeedMult = this.season === 'summer' ? 1.05 : 1.0;
      this.weatherDamageMult = 1.0;
    } else if (this.season === 'winter' && this.rainIntensity === 'heavy') {
      this.weatherSpeedMult = 0.78;
      this.weatherDamageMult = 0.8;
    } else if (this.season === 'winter' && this.rainIntensity === 'medium') {
      this.weatherSpeedMult = 0.88;
      this.weatherDamageMult = 0.9;
    } else if (this.season === 'winter' && this.rainIntensity === 'light') {
      this.weatherSpeedMult = 0.95;
      this.weatherDamageMult = 0.96;
    } else if (this.season === 'summer') {
      this.weatherSpeedMult = 1.05;
      this.weatherDamageMult = 1.0;
    } else {
      this.weatherSpeedMult = 1.0;
      this.weatherDamageMult = 1.0;
    }

    // Mild outdoor cold HP drain in Medium/Heavy Winter rain (skipped when Winter Gear is equipped!)
    if (
      !this.saveData.winterGearBought &&
      this.started &&
      !this.paused &&
      (this.rainIntensity === 'medium' || this.rainIntensity === 'heavy')
    ) {
      this.weatherColdTick += dt;
      if (this.weatherColdTick >= 1.5) {
        this.weatherColdTick = 0;
        const drain = this.rainIntensity === 'heavy' ? 4.5 : 1.8;
        const basePos = BUILDING_DEFS.castle.position;
        for (const u of this.units) {
          const distBase = Math.hypot(u.visual.root.position.x - basePos.x, u.visual.root.position.z - basePos.z);
          if (distBase > 8.5 && u.hp > u.maxHp * 0.25) {
            u.hp = Math.max(u.maxHp * 0.22, u.hp - drain);
            u.visual.hpFill.scale.x = Math.max(0.01, u.hp / u.maxHp);
          }
        }
      }
    }

    // sunElev: 1 = bright noon, 0 = horizon dawn/sunset, -1 = moonlit night
    const sunAngle = (this.timeOfDay - 0.18) * Math.PI * 2;
    const sunElev = this.saveData.settings.dayNightCycle ? Math.sin(sunAngle) : 0.78;
    const dayFactor = THREE.MathUtils.clamp((sunElev + 0.15) / 0.85, 0, 1);
    const duskFactor = Math.max(0, 1 - Math.abs(sunElev) * 3.8);

    _colDaySky.set(
      this.season === 'winter'
        ? this.rainIntensity === 'heavy'
          ? '#475569'
          : this.rainIntensity === 'medium'
            ? '#64748b'
            : '#94b2cb'
        : this.season === 'autumn'
          ? '#c8a782'
          : this.season === 'summer'
            ? '#8ec5f0'
            : '#9ec4e0'
    );
    this.skyColor.copy(_colNightSky).lerp(_colDaySky, dayFactor).lerp(_colDuskSky, duskFactor * 0.65);
    this.scene.background = this.skyColor;
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.copy(this.skyColor);
      this.scene.fog.near = this.rainIntensity === 'heavy' ? 42 : this.rainIntensity === 'medium' ? 68 : 110;
      const weatherFogFar = this.rainIntensity === 'heavy' ? 145 : this.rainIntensity === 'medium' ? 225 : 360;
      this.scene.fog.far = Math.min(weatherFogFar, this.configuredRenderDistance);
    }

    // Seasonal meadow color grading (lush spring / sunny summer / amber autumn / frosty winter)
    if (this.groundMat) {
      _colGround.set(
        this.season === 'winter'
          ? '#c7d9e8'
          : this.season === 'autumn'
            ? '#c2a56c'
            : this.season === 'summer'
              ? '#e6f0c9'
              : '#ffffff'
      );
      this.groundMat.color.lerp(_colGround, Math.min(1, dt * 1.4));
    }

    this.sunLight.position.set(
      Math.cos(sunAngle) * 58,
      Math.max(12, Math.abs(sunElev) * 54 + 10),
      32
    );
    const sunBase = this.season === 'winter' ? '#dbeafe' : this.season === 'autumn' ? '#ffdfa8' : '#fff4dc';
    _colSun.set(sunBase).lerp(_colSunDusk, duskFactor * 0.8).lerp(_colSunNight, (1 - dayFactor) * 0.9);
    this.sunLight.color.copy(_colSun);
    const stormDim = this.rainIntensity === 'heavy' ? 0.52 : this.rainIntensity === 'medium' ? 0.72 : 1.0;
    this.sunLight.intensity = (0.55 + dayFactor * 1.85) * stormDim;
    this.hemiLight.intensity = (0.48 + dayFactor * 0.62) * (0.78 + 0.22 * stormDim);

    // Flicker iron torches & brighten them brightly at night or in heavy storm!
    const torchGlow = 0.7 + (1 - dayFactor) * 2.2 + (this.rainIntensity === 'heavy' ? 1.4 : 0);
    this.torches.forEach((t, idx) => {
      const flicker = 0.88 + Math.sin(elapsed * 9 + idx * 1.7) * 0.12;
      t.flame.scale.set(flicker, 0.9 + Math.sin(elapsed * 13 + idx) * 0.22, flicker);
      t.light.intensity = torchGlow * flicker;
    });
  }

  private stepWorldAnimations(dt: number, elapsed: number) {
    const tower = this.buildings.get('tower');
    if (tower?.beacon) tower.beacon.rotation.y += dt * 1.4;
    const mine = this.buildings.get('mine');
    if (mine?.crystal) mine.crystal.rotation.y += dt * 0.7;
    const castle = this.buildings.get('castle');
    if (castle?.banner) castle.banner.rotation.y = Math.sin(elapsed * 3.0) * 0.18;
    this.palaceZones.forEach((pz) => {
      pz.ringMat.opacity = 0.55 + Math.sin(elapsed * 2.5) * 0.16;
    });

    // Wind physics swaying forest pines (dramatically stronger in Autumn & Winter rainstorms!)
    const windAmp =
      this.season === 'winter' && this.rainIntensity === 'heavy'
        ? 0.095
        : this.season === 'winter' && this.rainIntensity === 'medium'
          ? 0.068
          : this.season === 'autumn'
            ? 0.055
            : 0.032;
    const windSpeed = this.rainIntensity === 'heavy' ? 3.1 : this.season === 'autumn' ? 2.1 : 1.45;
    for (const tr of this.trees) {
      tr.group.rotation.z = Math.sin(elapsed * windSpeed + tr.phase) * windAmp;
    }

    // 3D Falling Winter Rain Particles (Light / Medium / Heavy)
    if (this.rainPoints && this.rainGeo && this.rainMat) {
      const showRain = this.season === 'winter' && this.rainIntensity !== 'none';
      this.rainPoints.visible = showRain;
      if (showRain) {
        const dropSpeed =
          this.rainIntensity === 'heavy' ? 32 : this.rainIntensity === 'medium' ? 21 : 13;
        this.rainMat.size = this.rainIntensity === 'heavy' ? 0.34 : this.rainIntensity === 'medium' ? 0.24 : 0.18;
        this.rainMat.opacity = this.rainIntensity === 'heavy' ? 0.85 : this.rainIntensity === 'medium' ? 0.62 : 0.4;
        this.rainMat.color.setHex(this.rainIntensity === 'light' ? 0xe0f2fe : 0xbae6fd);

        const attr = this.rainGeo.getAttribute('position') as THREE.BufferAttribute;
        const arr = attr.array as Float32Array;
        const driftX = this.rainIntensity === 'heavy' ? 6.5 * dt : 1.8 * dt;
        const cx = this.camTarget.x;
        const cz = this.camTarget.z;
        for (let i = 0; i < arr.length; i += 3) {
          arr[i] += driftX;
          arr[i + 1] -= dropSpeed * dt;
          if (arr[i + 1] < 0) {
            arr[i] = cx + (Math.random() - 0.5) * 78;
            arr[i + 1] = 22 + Math.random() * 10;
            arr[i + 2] = cz + (Math.random() - 0.5) * 78;
          }
        }
        attr.needsUpdate = true;
      }
    }

    // Subtle wind-drifting dust motes near camera when effects >= medium
    if (this.saveData.settings.effectsQuality !== 'low' && this.started) {
      this.windDustTimer -= dt;
      if (this.windDustTimer <= 0 && this.dustSprites.length < 35) {
        this.windDustTimer = this.saveData.settings.effectsQuality === 'ultra' ? 0.18 : 0.34;
        const wx = this.camTarget.x + (Math.random() - 0.5) * 34;
        const wz = this.camTarget.z + (Math.random() - 0.5) * 30;
        this.spawnSpeedDust(wx, wz);
      }
    }
  }

  private stepPickups(dt: number, elapsed: number) {
    const king = this.units.find((u) => u.kind === 'king');
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.mesh.rotation.y += dt * 2.4;
      p.mesh.position.y = p.baseY + Math.sin(elapsed * 3 + p.phase) * 0.14;

      if (!king) continue;
      const d = Math.hypot(
        king.visual.root.position.x - p.mesh.position.x,
        king.visual.root.position.z - p.mesh.position.z
      );
      if (d < 2.0) {
        if (p.kind === 'coin') {
          const scaledAmt = this.scaleCoins(p.amount);
          this.saveData.coins += scaledAmt;
          this.saveData.stats.coinsCollected++;
          this.saveData.stats.roundEarnedCoins += scaledAmt;
        } else if (p.kind === 'wood') {
          this.saveData.wood += p.amount;
          this.saveData.stats.roundEarnedWood += p.amount;
        } else {
          this.saveData.stone += p.amount;
          this.saveData.stats.roundEarnedStone += p.amount;
        }
        this.spawnBurst(
          p.mesh.position.clone(),
          p.kind === 'coin' ? 0xfacc15 : p.kind === 'wood' ? 0x9a6434 : 0xd1d5db,
          8
        );
        this.audio.playCoin();
        this.scene.remove(p.mesh);
        this.pickups.splice(i, 1);
        this.grantXp(8);
        this.persist();
      }
    }
  }

  private stepCaptureZones(dt: number) {
    ALL_CAPTURABLE_REGIONS.forEach((rid) => {
      if (this.saveData.capturedRegions.includes(rid)) return;
      const def = REGION_DEFS[rid];
      const pz = this.palaceZones.get(rid);
      if (!pz) return;

      let alliesInside = 0;
      let enemiesInside = 0;
      for (const u of this.units) {
        const d = Math.hypot(
          u.visual.root.position.x - def.center.x,
          u.visual.root.position.z - def.center.z
        );
        if (d <= def.captureRadius + 0.5) {
          if (u.team === 'player') alliesInside++;
          else enemiesInside++;
        }
      }

      let prog = this.regionProgress.get(rid) ?? 0;
      if (alliesInside > 0 && enemiesInside === 0) {
        prog = Math.min(1, prog + dt * (0.24 + alliesInside * 0.06));
      } else if (enemiesInside > 0 && alliesInside === 0) {
        prog = Math.max(0, prog - dt * 0.08);
      }
      this.regionProgress.set(rid, prog);
      pz.progressArc.scale.setScalar(Math.max(0.02, prog));

      if (prog >= 1) {
        this.saveData.capturedRegions.push(rid);
        this.saveData.lifetimeCaptures++;
        const scaledRegCoin = this.scaleCoins(def.coinReward);
        this.saveData.coins += scaledRegCoin;
        this.saveData.wood += def.woodReward;
        this.saveData.stone += def.stoneReward;
        this.saveData.gems += def.gemReward;
        this.saveData.stats.roundEarnedCoins += scaledRegCoin;
        this.saveData.stats.roundEarnedWood += def.woodReward;
        this.saveData.stats.roundEarnedStone += def.stoneReward;
        this.grantXp(def.xpReward);
        this.cameraShake = Math.max(this.cameraShake, 0.45);

        // Shift palace from Red to Royal Blue, build sector outpost wall, & EXPAND MAP BORDER!
        pz.roofMats.forEach((m) => m.color.setHex(0x0f34a6));
        pz.bannerMats.forEach((m) => m.color.setHex(0x1d4ed8));
        pz.ringMat.color.setHex(0x3b82f6);
        pz.progressArc.visible = false;
        // Escalate remaining enemy garrisons slightly on every captured region!
        for (const e of this.units) {
          if (e.team === 'enemy') {
            e.maxHp = Math.round(e.maxHp * 1.12);
            e.hp = Math.min(e.maxHp, Math.round(e.hp * 1.12));
            e.damage = Math.round(e.damage * 1.12);
          }
        }
        this.rebuildSectorOutpostWalls();
        this.updateDynamicBorderLine();
        this.spawnBurst(new THREE.Vector3(def.center.x, 3.5, def.center.z), 0xfacc15, 24);
        this.audio.playRegionUnlock();
        this.persist();

        const centers = this.saveData.capturedRegions.length - 1;
        if (centers === PERIMETER_WALL_REQUIRED_CENTERS && !this.saveData.perimeterWallBought) {
          this.showNotice(
            this.msg(
              `مبروك! احتللت 4 مراكز! يمكنك الآن شراء «سور الحماية الكبير» حول المعسكر!`,
              `4 centers captured! You unlocked the Grand Perimeter Wall!`
            ),
            'success'
          );
        } else {
          this.showNotice(
            this.msg(
              `احتللت ${def.nameAr}! كبرت الخريطة (+${def.coinReward} ذهب)`,
              `Captured ${def.nameEn}! Map expanded (+${def.coinReward} gold)`
            ),
            'success'
          );
        }

        if (this.saveData.capturedRegions.length >= 9 && !this.roundCompleted) {
          this.roundCompleted = true;
          this.roundVictoryOpen = true;
        }
      }
    });
  }

  private stepEconomy(dt: number) {
    this.economyTimer += dt;
    if (this.economyTimer >= 5.0) {
      this.economyTimer -= 5.0;
      const wsMult = 1 + (this.saveData.buildings.workshop - 1) * 0.14;
      const cGain = this.scaleCoins(Math.round((12 + this.saveData.buildings.mine * 6 + this.saveData.capturedRegions.length * 4) * wsMult));
      const wGain = Math.round((7 + this.saveData.buildings.warehouse * 4) * wsMult);
      const sGain = Math.round((6 + this.saveData.buildings.warehouse * 3) * wsMult);
      this.saveData.coins += cGain;
      this.saveData.wood += wGain;
      this.saveData.stone += sGain;

      if (this.castleHp < this.castleMaxHp) {
        this.castleHp = Math.min(
          this.castleMaxHp,
          this.castleHp + this.saveData.buildings.workshop * 9
        );
      }
      this.persist();
    }

    // Gentle 3-second aggregate tick for Espionage, Sieges & Cities (zero FPS impact!)
    this.strategyTickTimer += dt;
    if (this.strategyTickTimer >= 3.0) {
      const stepSec = this.strategyTickTimer;
      this.strategyTickTimer = 0;
      const res = tickStrategyAggregate(
        this.getStrategy(),
        stepSec,
        this.saveData.capturedRegions,
        this.saveData.settings.language === 'ar'
      );
      if (res.addCoins > 0) this.saveData.coins += this.scaleCoins(res.addCoins);
      if (res.addWood > 0) this.saveData.wood += res.addWood;
      if (res.addStone > 0) this.saveData.stone += res.addStone;
      if (res.notice) {
        this.showNotice(res.notice.text, res.notice.kind);
      }
    }
  }

  private enqueueScheduledWave(
    count: number,
    strengthMult: number,
    fromAll4Kingdoms: boolean,
    labelAr: string,
    labelEn: string
  ) {
    const allSides: ('south' | 'north' | 'east' | 'west')[] = ['south', 'north', 'east', 'west'];
    const pickedSide = allSides[Math.floor(Math.random() * allSides.length)];
    const sideLabel = this.getEdgeSideLabel(pickedSide);

    for (let i = 0; i < count; i++) {
      const side = fromAll4Kingdoms ? allSides[i % allSides.length] : pickedSide;
      const sp = this.getFarMapEdgeSpawn(side, fromAll4Kingdoms ? 14 : 11, (Math.random() - 0.5) * 4);
      const kind: UnitKind = fromAll4Kingdoms && i % 15 === 0 ? 'red_giant' : 'red_soldier';
      this.waveSpawnQueue.push({
        kind,
        x: sp.x,
        z: sp.z,
        mult: strengthMult,
      });
    }
    this.waveActive = true;
    this.audio.playWaveHorn();
    const dirSuffixAr = fromAll4Kingdoms ? ' (من أطراف الخريطة الأربع)' : ` (قادمين من ${sideLabel.ar})`;
    const dirSuffixEn = fromAll4Kingdoms ? ' (from all 4 map edges)' : ` (from ${sideLabel.en})`;
    this.showNotice(this.msg(labelAr + dirSuffixAr, labelEn + dirSuffixEn), 'warning');
  }

  private stepWaves(dt: number) {
    const enemies = this.units.filter((u) => u.team === 'enemy');
    const castlePos = BUILDING_DEFS.castle.position;

    // Staggered spawn queue (max 2 units / 0.45s, capped for smooth weak/medium device FPS)
    if (this.waveSpawnQueue.length > 0 && enemies.length < 52) {
      this.waveSpawnTickTimer += dt;
      if (this.waveSpawnTickTimer >= 0.45) {
        this.waveSpawnTickTimer = 0;
        const batch = Math.min(2, this.waveSpawnQueue.length, 52 - enemies.length);
        for (let i = 0; i < batch; i++) {
          const item = this.waveSpawnQueue.shift();
          if (!item) break;
          const u = this.spawnUnit(item.kind, item.x, item.z, false, item.mult);
          u.destination.set(castlePos.x, 0, castlePos.z + 3.2);
          u.state = 'moving';
        }
      }
    }

    // Scheduled timers (non-overlapping): 30s normal, 50s weak raid, 30m major invasion, 80m reinforcements
    if (!this.waveActive && this.waveSpawnQueue.length === 0) {
      this.normalAttackTimer -= dt;
      this.weakRaidTimer -= dt;
      if (this.normalAttackTimer <= 0) {
        this.normalAttackTimer = 30;
        this.enqueueScheduledWave(
          20,
          0.5,
          false,
          'هجوم عادي قادم: 20 جندي أحمر نحو بوابة القلعة',
          'Normal Attack: 20 red soldiers marching to castle gate'
        );
      } else if (this.weakRaidTimer <= 0) {
        this.weakRaidTimer = 50;
        this.enqueueScheduledWave(
          20,
          0.5,
          false,
          'غارة جانبية: 20 جندي أحمر نحو بوابة القلعة',
          'Weak Raid: 20 red soldiers flanking to castle gate'
        );
      }
    }

    this.majorInvasionTimer -= dt;
    if (!this.majorInvasionWarned && this.majorInvasionTimer <= 30 && this.majorInvasionTimer > 0) {
      this.majorInvasionWarned = true;
      this.showNotice(
        this.msg(
          'تحذير! غزو كبير من الممالك الأربع خلال 30 ثانية (100 جندي)!',
          'WARNING! Major Invasion from 4 kingdoms in 30s (100 enemies)!'
        ),
        'warning'
      );
    }
    if (this.majorInvasionTimer <= 0) {
      this.majorInvasionTimer = 1800;
      this.majorInvasionWarned = false;
      this.enqueueScheduledWave(
        100,
        1.0,
        true,
        'بدأ الغزو الكبير! 100 جندي أحمر من 4 ممالك (قوة 100%)!',
        'Major Invasion! 100 red enemies from 4 kingdoms (1.0x)!'
      );
    }

    this.reinforcementsTimer -= dt;
    if (this.reinforcementsTimer <= 0) {
      this.reinforcementsTimer = 4800;
      this.enqueueScheduledWave(
        100,
        1.0,
        true,
        'تعزيزات كبرى للعدو: 100 جندي أحمر (قوة 100%)!',
        'Long-Term Reinforcements: 100 red enemies (1.0x)!'
      );
    }

    if (this.waveActive && enemies.length === 0 && this.waveSpawnQueue.length === 0) {
      this.waveActive = false;
      this.saveData.stats.wavesCleared++;
      this.saveData.lifetimeWaves++;
      const bonus = this.scaleCoins(110 + this.waveNumber * 45);
      this.saveData.coins += bonus;
      this.saveData.wood += 35;
      this.saveData.stone += 30;
      this.saveData.stats.roundEarnedCoins += bonus;
      this.grantXp(85 + this.waveNumber * 20);
      this.audio.playCoin();
      this.persist();
      this.showNotice(
        this.msg(`انتصرت في الموجة ${this.waveNumber}! (+${bonus} ذهب)`, `Wave ${this.waveNumber} cleared! (+${bonus} gold)`),
        'success'
      );
    }

    if (!this.waveActive && this.waveSpawnQueue.length === 0) {
      this.waveCountdown -= dt;
      if (this.waveCountdown <= 0) {
        this.spawnWaveNow(0);
      }
    }
  }

  private stepTowerDefense(dt: number) {
    this.towerCooldown = Math.max(0, this.towerCooldown - dt);
    if (this.towerCooldown > 0) return;

    const tp = BUILDING_DEFS.tower.position;
    const lvl = this.saveData.buildings.tower;
    const range = 18 + lvl * 2.5;
    let closest: UnitEntity | null = null;
    let bestD = range;

    for (const u of this.units) {
      if (u.team !== 'enemy') continue;
      const d = Math.hypot(u.visual.root.position.x - tp.x, u.visual.root.position.z - tp.z);
      if (d < bestD) {
        bestD = d;
        closest = u;
      }
    }
    if (closest) {
      this.fireProjectile(
        new THREE.Vector3(tp.x, 4.4 + lvl * 0.4, tp.z),
        closest.visual.root.position.clone().setY(1.2),
        'player',
        20 + lvl * 7,
        true
      );
      this.towerCooldown = Math.max(0.45, 1.2 - lvl * 0.14);
    }
  }

  private stepWallGuards(dt: number) {
    const wallsLvl = this.saveData.buildings.walls;
    const range = 18 + wallsLvl * 2.2;
    const dmg = 18 + wallsLvl * 4 + this.saveData.upgrades.damage * 4;

    for (const guard of this.wallGuards) {
      guard.cooldownLeft = Math.max(0, guard.cooldownLeft - dt);
      if (guard.attackAnim > 0) {
        guard.attackAnim -= dt;
        guard.visual.rightArm.rotation.x = -1.45 - Math.sin((guard.attackAnim / 0.22) * Math.PI) * 0.22;
      } else {
        guard.visual.rightArm.rotation.x = THREE.MathUtils.damp(
          guard.visual.rightArm.rotation.x,
          -0.65,
          10,
          dt
        );
      }

      let closest: UnitEntity | null = null;
      let bestD = range;
      for (const u of this.units) {
        if (u.team !== 'enemy') continue;
        const d = Math.hypot(
          u.visual.root.position.x - guard.basePos.x,
          u.visual.root.position.z - guard.basePos.z
        );
        if (d < bestD) {
          bestD = d;
          closest = u;
        }
      }

      if (closest) {
        const dx = closest.visual.root.position.x - guard.basePos.x;
        const dz = closest.visual.root.position.z - guard.basePos.z;
        guard.visual.root.rotation.y = Math.atan2(dx, dz);

        if (guard.cooldownLeft <= 0) {
          guard.cooldownLeft = Math.max(0.65, 1.15 - wallsLvl * 0.08);
          guard.attackAnim = 0.22;
          guard.visual.muzzlePoint.getWorldPosition(_tmpVecC);
          this.fireProjectile(
            _tmpVecC.clone(),
            closest.visual.root.position.clone().setY(1.2),
            'player',
            dmg,
            false
          );
          this.spawnBurst(_tmpVecC.clone(), 0xfef08a, 2);
        }
      }
    }
  }

  private stepUnits(dt: number) {
    const frameIndex = this.frameBudget.frameIndex;
    const activeProfile = this.saveData.settings.performanceProfile ?? 'auto';
    const lodDistances = this.dynamicQuality.getLodDistances(activeProfile, this.recommendedProfile);
    this.aiLod.resetCounts();

    // Update camera frustum once per frame for offscreen animation skipping & visibility tracking
    _projScreenMatrix.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
    _frustum.setFromProjectionMatrix(_projScreenMatrix);

    // O(N) single-pass index rebuild: SpatialGrid + unitById + medics list + followers list + king lookup
    let king: UnitEntity | null = null;
    this.spatialItemsScratch.length = 0;
    this.followersScratch.length = 0;
    this.medicsScratch.length = 0;
    this.unitByIdScratch.clear();

    for (let i = 0; i < this.units.length; i++) {
      const unit = this.units[i];
      const p = unit.visual.root.position;
      this.unitByIdScratch.set(unit.id, unit);
      this.spatialItemsScratch.push({ id: unit.id, x: p.x, z: p.z, unit });
      if (unit.kind === 'king') {
        king = unit;
      } else if (unit.kind === 'blue_medic') {
        this.medicsScratch.push(unit);
      } else if (unit.team === 'player' && unit.state === 'follow') {
        const role = unit.roleOverride ?? this.saveData.unitRoles[unit.kind as RecruitableKind] ?? 'assist';
        if (role !== 'base') {
          this.followersScratch.push({ id: unit.id, x: p.x, z: p.z, kind: unit.kind, role });
        }
      }
    }

    this.unitSpatialQuery.rebuild(this.spatialItemsScratch);

    // Centralized ONCE-PER-FRAME Army Follow, Squad Partition & 6-Formation slot update!
    if (king) {
      this.armyFollow.update(
        frameIndex,
        dt,
        king.visual.root.position.x,
        king.visual.root.position.z,
        king.visual.root.rotation.y,
        king.state === 'moving',
        this.followersScratch,
        this.saveData.customFormation && this.saveData.customFormation.length > 0
          ? this.saveData.customFormation
          : null
      );
    }

    const castlePos = BUILDING_DEFS.castle.position;
    let visibleCount = 0;

    for (let i = this.units.length - 1; i >= 0; i--) {
      const u = this.units[i];
      u.cooldownLeft = Math.max(0, u.cooldownLeft - dt);

      if (u.flashTimer > 0) {
        u.flashTimer -= dt;
        if (u.flashTimer <= 0) {
          u.visual.flashMaterials.forEach((m) => m.emissive.setHex(0x000000));
        }
      }
      const pos = u.visual.root.position;
      const distFromCam = pos.distanceTo(this.camera.position);
      const isImportant = u.kind === 'king' || u.kind === 'blue_medic' || u.selected;
      const lod = this.aiLod.classify(distFromCam, isImportant, lodDistances);

      _frustumSphere.center.set(pos.x, pos.y + 1.0, pos.z);
      const inView = isImportant || _frustum.intersectsSphere(_frustumSphere);
      if (inView) visibleCount++;

      // Distance LOD culling for floating HP bars far from camera
      if (u.visual.hpBarGroup.visible) {
        if (distFromCam > 68 && !u.selected && u.kind !== 'king') {
          u.visual.hpBarGroup.visible = false;
        } else if (inView) {
          u.visual.hpBarGroup.quaternion.copy(this.camera.quaternion);
        }
      }

      // Wounded player soldiers briefly retreat toward King/castle to regroup! (Medics stay with King)
      if (
        u.team === 'player' &&
        u.kind !== 'king' &&
        u.kind !== 'blue_medic' &&
        u.hp < u.maxHp * 0.22 &&
        u.state !== 'retreat'
      ) {
        u.state = 'retreat';
        u.targetId = null;
      } else if (
        u.team === 'player' &&
        u.kind !== 'king' &&
        u.kind !== 'blue_medic' &&
        u.state === 'retreat' &&
        u.hp >= u.maxHp * 0.4
      ) {
        u.state = 'follow';
      }

      let target = u.targetId !== null ? this.unitByIdScratch.get(u.targetId) ?? null : null;
      if (target && !defaultFactions.isHostileUnits(u.kind, target.kind)) target = null;

      // Smart Follow Leash: if ordered to follow King and lagging >16m behind, break combat lock & sprint to catch up!
      if (u.team === 'player' && u.kind !== 'king' && u.state === 'follow' && king) {
        const dKing = Math.hypot(
          pos.x - king.visual.root.position.x,
          pos.z - king.visual.root.position.z
        );
        if (dKing > 16.0) {
          target = null;
          u.targetId = null;
        }
      }

      // Auto-acquire enemies using O(1) SpatialGrid + staggered AI LOD scan cadence (NO O(N^2)/O(N^3)!)
      if (
        !target &&
        u.state !== 'retreat' &&
        u.kind !== 'blue_medic' &&
        (u.kind === 'king' || this.aiLod.shouldRunTargetScan(lod, frameIndex, u.id))
      ) {
        const aggro =
          u.kind === 'king'
            ? u.attackRange
            : u.kind === 'blue_captain'
              ? 16.5
              : u.team === 'enemy'
                ? 14.5
                : u.state === 'defend'
                  ? 14
                  : 13.0;
        const nearby = this.unitSpatialQuery.query(pos.x, pos.z, aggro, this.nearbyUnitsScratch);
        let bestScore = Infinity;
        for (let ni = 0; ni < nearby.length; ni++) {
          const other = nearby[ni].unit;
          if (!defaultFactions.isHostileUnits(u.kind, other.kind)) continue;
          const dx = other.visual.root.position.x - pos.x;
          const dz = other.visual.root.position.z - pos.z;
          const dSq = dx * dx + dz * dz;
          if (dSq >= aggro * aggro) continue;
          let score = Math.sqrt(dSq);
          // Gold Followers prioritize dangerous Red Giants!
          if (u.kind === 'blue_captain' && other.kind === 'red_giant') score *= 0.65;
          // Bodyguard AI: check pre-collected medics list (typically 0-4 units, O(1)!)
          if (u.team === 'player' && u.kind !== 'king' && this.medicsScratch.length > 0) {
            for (let mi = 0; mi < this.medicsScratch.length; mi++) {
              const mp = this.medicsScratch[mi].visual.root.position;
              const mdx = other.visual.root.position.x - mp.x;
              const mdz = other.visual.root.position.z - mp.z;
              if (mdx * mdx + mdz * mdz < 46.24) {
                score *= 0.5;
                break;
              }
            }
          }
          if (score < bestScore) {
            bestScore = score;
            target = other;
          }
        }
        if (target) u.targetId = target.id;
      }

      // King fires golden royal pistol automatically at nearby enemies while running freely!
      if (u.kind === 'king') {
        if (target && pos.distanceTo(target.visual.root.position) <= u.attackRange) {
          // Smoothly face target when standing still so pistol barrel aligns accurately
          if (u.state !== 'moving') {
            const dx = target.visual.root.position.x - pos.x;
            const dz = target.visual.root.position.z - pos.z;
            const aimYaw = Math.atan2(dx, dz);
            let dyaw = aimYaw - u.visual.root.rotation.y;
            while (dyaw > Math.PI) dyaw -= Math.PI * 2;
            while (dyaw < -Math.PI) dyaw += Math.PI * 2;
            u.visual.root.rotation.y += dyaw * Math.min(1, dt * 12);
          }
          if (u.cooldownLeft <= 0) {
            u.cooldownLeft = u.attackCooldown;
            u.attackAnim = 0.24;
            u.recoilPitch = 0.16;
            u.visual.muzzlePoint.getWorldPosition(_tmpVecC);
            this.fireProjectile(
              _tmpVecC.clone(),
              target.visual.root.position.clone().setY(1.2),
              'player',
              u.damage,
              true
            );
            this.spawnBurst(_tmpVecC.clone(), 0xfef08a, 3);
          }
        }
        this.animateUnit(u, u.state === 'moving', dt);
        continue;
      }

      // Royal Medic AI: NEVER attacks; revives fallen King infinitely with glowing syringe during 40s countdown, or heals wounded allies!
      if (u.kind === 'blue_medic') {
        const myRole = this.saveData.unitRoles.blue_medic;

        // Priority 1: If King is fallen, rush to King's body & channel Infinite Syringe Revive!
        if (!king && this.kingReviveTimer > 0) {
          const distDeath = Math.hypot(pos.x - this.kingDeathPos.x, pos.z - this.kingDeathPos.z);
          let rushing = false;
          if (distDeath > 2.0) {
            this.computeNextWaypoint(pos, this.kingDeathPos, _tmpVecC);
            _tmpVecA.subVectors(_tmpVecC, pos);
            _tmpVecA.y = 0;
            if (_tmpVecA.lengthSq() > 0.04) {
              _tmpVecA.normalize();
              u.vx = THREE.MathUtils.damp(u.vx, _tmpVecA.x * u.speed * 1.15, 9, dt);
              u.vz = THREE.MathUtils.damp(u.vz, _tmpVecA.z * u.speed * 1.15, 9, dt);
              pos.x += u.vx * dt;
              pos.z += u.vz * dt;
              this.applyWorldConstraints(pos, 0.6);
              u.visual.root.rotation.y = Math.atan2(_tmpVecA.x, _tmpVecA.z);
              rushing = true;
            }
          } else {
            u.vx = THREE.MathUtils.damp(u.vx, 0, 10, dt);
            u.vz = THREE.MathUtils.damp(u.vz, 0, 10, dt);
            u.attackAnim = 0.25;
            if (u.cooldownLeft <= 0) {
              u.cooldownLeft = 0.9;
              this.spawnBurst(this.kingDeathPos.clone().setY(1.0), 0x10b981, 6);
            }
          }
          this.animateUnit(u, rushing, dt);
          continue;
        }

        // Safety rule: never walk straight into hostile enemies; retreat behind frontline!
        let threatX = 0;
        let threatZ = 0;
        let threatCount = 0;
        const nearThreats = this.unitSpatialQuery.query(pos.x, pos.z, 7.2, this.nearbyUnitsScratch);
        for (let ti = 0; ti < nearThreats.length; ti++) {
          const other = nearThreats[ti].unit;
          if (!defaultFactions.isHostileUnits(u.kind, other.kind)) continue;
          const dx = pos.x - other.visual.root.position.x;
          const dz = pos.z - other.visual.root.position.z;
          const d = Math.hypot(dx, dz);
          if (d < 7.2 && d > 0.01) {
            const weight = (7.2 - d) / 7.2;
            threatX += (dx / d) * weight;
            threatZ += (dz / d) * weight;
            threatCount++;
          }
        }
        if (threatCount > 0 && king && Math.hypot(threatX, threatZ) > 0.05) {
          const safeLen = Math.hypot(threatX, threatZ);
          const dirX = threatX / safeLen;
          const dirZ = threatZ / safeLen;
          u.vx = THREE.MathUtils.damp(u.vx, dirX * u.speed * 1.15, 10, dt);
          u.vz = THREE.MathUtils.damp(u.vz, dirZ * u.speed * 1.15, 10, dt);
          pos.x += u.vx * dt;
          pos.z += u.vz * dt;
          this.applyWorldConstraints(pos, 0.6);
          u.visual.root.rotation.y = Math.atan2(dirX, dirZ);
          this.animateUnit(u, true, dt);
          continue;
        }

        let healTarget: UnitEntity | null = null;
        if (king && myRole !== 'base' && king.hp < king.maxHp * 0.98) {
          healTarget = king;
        } else {
          let bestRatio = 0.95;
          for (const ally of this.units) {
            if (!defaultFactions.isAllyUnits(u.kind, ally.kind) || ally.id === u.id) continue;
            const ratio = ally.hp / ally.maxHp;
            if (ratio < bestRatio && pos.distanceTo(ally.visual.root.position) < 16) {
              bestRatio = ratio;
              healTarget = ally;
            }
          }
        }

        let medicMoving = false;
        if (healTarget) {
          const tPos = healTarget.visual.root.position;
          const distToTarget = Math.hypot(pos.x - tPos.x, pos.z - tPos.z);
          if (distToTarget <= 2.45) {
            // Face the patient's arm & hold steady to inject
            _tmpVecA.subVectors(tPos, pos);
            _tmpVecA.y = 0;
            if (_tmpVecA.lengthSq() > 0.001) {
              u.visual.root.rotation.y = Math.atan2(_tmpVecA.x, _tmpVecA.z);
            }
            u.vx = THREE.MathUtils.damp(u.vx, 0, 10, dt);
            u.vz = THREE.MathUtils.damp(u.vz, 0, 10, dt);
            pos.x += u.vx * dt;
            pos.z += u.vz * dt;
            if (u.cooldownLeft <= 0) {
              u.cooldownLeft = u.attackCooldown;
              u.attackAnim = 0.28;
              healTarget.hp = Math.min(healTarget.maxHp, healTarget.hp + 55);
              healTarget.visual.hpFill.scale.x = Math.max(0.01, healTarget.hp / healTarget.maxHp);
              healTarget.visual.hpBarGroup.visible = true;
              const armPos = tPos.clone().setY(1.18);
              armPos.x += Math.sin(healTarget.visual.root.rotation.y + Math.PI / 2) * 0.42;
              armPos.z += Math.cos(healTarget.visual.root.rotation.y + Math.PI / 2) * 0.42;
              this.spawnBurst(armPos, 0x10b981, 8);
              this.audio.playUpgrade();
              if (healTarget.kind === 'king') {
                this.kingRegenSparkleTimer = 0.4;
              }
            }
          } else {
            // Move beside the patient's arm using smart obstacle avoidance
            const sideAngle = healTarget.visual.root.rotation.y + Math.PI / 2;
            const gx = tPos.x + Math.sin(sideAngle) * 1.15;
            const gz = tPos.z + Math.cos(sideAngle) * 1.15;
            _tmpVecB.set(gx, 0, gz);
            this.computeNextWaypoint(pos, _tmpVecB, _tmpVecC);
            _tmpVecA.subVectors(_tmpVecC, pos);
            _tmpVecA.y = 0;
            if (_tmpVecA.lengthSq() > 0.04) {
              _tmpVecA.normalize();
              for (const o of this.obstacles) {
                const ox = o.x - pos.x;
                const oz = o.z - pos.z;
                const dSq = ox * ox + oz * oz;
                const senseR = o.r + 2.1;
                if (dSq > 0.01 && dSq < senseR * senseR) {
                  const d = Math.sqrt(dSq);
                  if (ox * _tmpVecA.x + oz * _tmpVecA.z > 0) {
                    const tx1 = -oz / d;
                    const tz1 = ox / d;
                    const sign = tx1 * _tmpVecA.x + tz1 * _tmpVecA.z >= 0 ? 1 : -1;
                    const w = ((senseR - d) / senseR) * 1.35;
                    _tmpVecA.x += tx1 * sign * w;
                    _tmpVecA.z += tz1 * sign * w;
                  }
                }
              }
              _tmpVecA.normalize();
              u.vx = THREE.MathUtils.damp(u.vx, _tmpVecA.x * u.speed, 9, dt);
              u.vz = THREE.MathUtils.damp(u.vz, _tmpVecA.z * u.speed, 9, dt);
              pos.x += u.vx * dt;
              pos.z += u.vz * dt;
              this.applyWorldConstraints(pos, 0.6);
              u.visual.root.rotation.y = Math.atan2(_tmpVecA.x, _tmpVecA.z);
              medicMoving = true;
            }
          }
        } else if (king) {
          // Follow closely beside King in protective escort formation
          const angle = ((u.id * 1.7) % (Math.PI * 2));
          _tmpVecB.set(
            king.visual.root.position.x + Math.cos(angle) * 2.1,
            0,
            king.visual.root.position.z + Math.sin(angle) * 2.1
          );
          const distFollow = Math.hypot(pos.x - _tmpVecB.x, pos.z - _tmpVecB.z);
          if (distFollow > 0.65) {
            this.computeNextWaypoint(pos, _tmpVecB, _tmpVecC);
            _tmpVecA.subVectors(_tmpVecC, pos);
            _tmpVecA.y = 0;
            if (_tmpVecA.lengthSq() > 0.04) {
              _tmpVecA.normalize();
              u.vx = THREE.MathUtils.damp(u.vx, _tmpVecA.x * u.speed, 8, dt);
              u.vz = THREE.MathUtils.damp(u.vz, _tmpVecA.z * u.speed, 8, dt);
              pos.x += u.vx * dt;
              pos.z += u.vz * dt;
              this.applyWorldConstraints(pos, 0.6);
              u.visual.root.rotation.y = Math.atan2(_tmpVecA.x, _tmpVecA.z);
              medicMoving = true;
            }
          } else {
            u.vx = THREE.MathUtils.damp(u.vx, 0, 10, dt);
            u.vz = THREE.MathUtils.damp(u.vz, 0, 10, dt);
            pos.x += u.vx * dt;
            pos.z += u.vz * dt;
          }
        }
        this.animateUnit(u, medicMoving, dt);
        continue;
      }

      // Enemy marches toward intact palace gate (shoots fiery rounds until 5 hits break it!) or castle during active wave
      if (u.team === 'enemy' && !target && this.waveActive) {
        const nearestGateZ = pos.z >= 0 ? this.innerWallBounds.maxZ : this.innerWallBounds.minZ;
        const gateAimZ = pos.z >= 0 ? nearestGateZ + 1.0 : nearestGateZ - 1.0;

        if (!this.palaceGateBroken && Math.hypot(pos.x, pos.z - nearestGateZ) < u.attackRange * 0.95) {
          _tmpVecA.set(-pos.x, 0, nearestGateZ - pos.z);
          if (_tmpVecA.lengthSq() > 0.001) {
            u.visual.root.rotation.y = Math.atan2(_tmpVecA.x, _tmpVecA.z);
          }
          if (u.cooldownLeft <= 0) {
            u.cooldownLeft = u.attackCooldown;
            u.attackAnim = 0.24;
            u.recoilPitch = u.kind === 'red_giant' ? 0.24 : 0.16;
            u.visual.muzzlePoint.getWorldPosition(_tmpVecC);
            this.fireProjectile(
              _tmpVecC.clone(),
              new THREE.Vector3(0, 1.5, nearestGateZ),
              'enemy',
              u.damage,
              true
            );
            this.spawnBurst(_tmpVecC.clone(), 0xff5a00, 4);
            this.damagePalaceGate(new THREE.Vector3(0, 1.6, nearestGateZ));
          }
          this.animateUnit(u, false, dt);
          continue;
        }

        u.destination.set(castlePos.x, 0, this.palaceGateBroken ? castlePos.z + 3.2 : gateAimZ);
        if (this.palaceGateBroken && Math.hypot(pos.x - castlePos.x, pos.z - (castlePos.z + 3.2)) < u.attackRange * 0.75) {
          if (u.cooldownLeft <= 0) {
            this.castleHp = Math.max(0, this.castleHp - u.damage);
            u.cooldownLeft = u.attackCooldown;
            u.attackAnim = 0.24;
            u.visual.muzzlePoint.getWorldPosition(_tmpVecC);
            this.fireProjectile(
              _tmpVecC.clone(),
              new THREE.Vector3(castlePos.x, 2.0, castlePos.z + 2.0),
              'enemy',
              0,
              u.kind === 'red_giant'
            );
            this.spawnBurst(_tmpVecC.clone(), 0xff5a00, 3);
            if (this.castleHp <= 0) {
              this.gameOver = true;
              this.cameraShake = 0.85;
              this.audio.playDefeat();
              this.emitSnapshot();
            }
          }
          this.animateUnit(u, false, dt);
          continue;
        }
      }

      // Wounded regroup destination & natural healing near King or castle
      if (u.team === 'player' && u.state === 'retreat') {
        const safeX = king ? king.visual.root.position.x : castlePos.x;
        const safeZ = king ? king.visual.root.position.z : castlePos.z + 3;
        u.destination.set(safeX, 0, safeZ);
        if (Math.hypot(pos.x - safeX, pos.z - safeZ) < 5.5) {
          u.hp = Math.min(u.maxHp, u.hp + 20 * dt);
          u.visual.hpFill.scale.x = Math.max(0.01, u.hp / u.maxHp);
        }
      }

      // Smart Role-Based Positioning (Base Defense / Assist King & Medic / Protect King / Custom Drawn Formation!)
      if (u.team === 'player' && !target) {
        const assignedRole = u.roleOverride ?? this.saveData.unitRoles[u.kind as RecruitableKind] ?? 'assist';
        if (assignedRole === 'base' && u.state !== 'follow') {
          const bAng = (u.id * 1.45) % (Math.PI * 2);
          u.destination.set(
            castlePos.x + Math.cos(bAng) * (4.2 + (u.id % 2) * 1.6),
            0,
            castlePos.z + 3.2 + Math.sin(bAng) * 3.4
          );
          if (Math.hypot(pos.x - castlePos.x, pos.z - castlePos.z) < 7.5 && u.hp < u.maxHp) {
            u.hp = Math.min(u.maxHp, u.hp + 12 * dt);
            u.visual.hpFill.scale.x = Math.max(0.01, u.hp / u.maxHp);
          }
        } else if (u.state === 'follow' && king) {
          // Centralized ArmyFollowManager slot (supports 6 formations + custom drawn formation!)
          const slot = this.armyFollow.getSlot(u.id);
          if (slot) {
            u.destination.set(slot.worldX, 0, slot.worldZ);
          } else {
            const angle = (u.id * 1.9) % (Math.PI * 2);
            const ringR = assignedRole === 'protect' ? 2.15 : 3.3 + (u.id % 3) * 0.9;
            u.destination.set(
              king.visual.root.position.x + Math.cos(angle) * ringR,
              0,
              king.visual.root.position.z + Math.sin(angle) * ringR
            );
          }
        }
      }

      let moving = false;
      const moveGoal = target ? target.visual.root.position : u.destination;

      if (target && pos.distanceTo(target.visual.root.position) <= u.attackRange) {
        _tmpVecA.subVectors(target.visual.root.position, pos);
        _tmpVecA.y = 0;
        if (_tmpVecA.lengthSq() > 0.001) {
          u.visual.root.rotation.y = Math.atan2(_tmpVecA.x, _tmpVecA.z);
        }
        // Tactical strafing for Swift Gunners & Gold Followers!
        if ((u.kind === 'blue_fast' || u.kind === 'blue_captain') && _tmpVecA.length() > 3.2) {
          const sx = -_tmpVecA.z * u.strafeSign;
          const sz = _tmpVecA.x * u.strafeSign;
          const sLen = Math.max(0.01, Math.hypot(sx, sz));
          u.vx = THREE.MathUtils.damp(u.vx, (sx / sLen) * u.speed * 0.34, 6, dt);
          u.vz = THREE.MathUtils.damp(u.vz, (sz / sLen) * u.speed * 0.34, 6, dt);
          pos.x += u.vx * dt;
          pos.z += u.vz * dt;
          moving = true;
        } else {
          u.vx = THREE.MathUtils.damp(u.vx, 0, 10, dt);
          u.vz = THREE.MathUtils.damp(u.vz, 0, 10, dt);
          pos.x += u.vx * dt;
          pos.z += u.vz * dt;
        }
        if (u.cooldownLeft <= 0) {
          u.cooldownLeft = u.attackCooldown;
          u.attackAnim = 0.24;
          u.recoilPitch = u.kind === 'red_giant' ? 0.22 : 0.14;
          if (u.hasGun) {
            u.visual.muzzlePoint.getWorldPosition(_tmpVecC);
            this.fireProjectile(
              _tmpVecC.clone(),
              target.visual.root.position.clone().setY(1.2),
              u.team,
              u.damage,
              u.kind === 'red_giant' || u.kind === 'blue_captain'
            );
            this.spawnBurst(_tmpVecC.clone(), u.team === 'player' ? 0xfef08a : 0xff5500, u.team === 'enemy' ? 4 : 2);
          } else {
            this.damageUnit(target, u.damage, pos.x, pos.z);
            this.audio.playSwordHit({ x: pos.x, y: 1.2, z: pos.z });
          }
        }
      } else {
        // Compute smart intermediate waypoint (bridges over river, gates through walls!)
        this.computeNextWaypoint(pos, moveGoal, _tmpVecC);

        // Sequential gate & bridge traffic queue prevents squad pileups in narrow openings
        const gateNowSec = performance.now() * 0.001;
        const distSouthGate = Math.hypot(pos.x, pos.z - this.innerWallBounds.maxZ);
        const distNorthGate = Math.hypot(pos.x, pos.z - this.innerWallBounds.minZ);
        const nearRiverZ = Math.abs(pos.z - RIVER_Z) < 6.0 && Math.abs(_tmpVecC.z - RIVER_Z) < 2.2;
        if (distSouthGate < 5.5 && Math.abs(_tmpVecC.z - this.innerWallBounds.maxZ) < 2.6 && Math.abs(_tmpVecC.x) < 4.5) {
          this.gateQueue.requestPassage('gate_south', 0, this.innerWallBounds.maxZ, 'z', u.id, pos.x, pos.z, gateNowSec, this.gateQueueScratch);
          _tmpVecC.set(this.gateQueueScratch.x, 0, this.gateQueueScratch.z);
        } else if (distNorthGate < 5.5 && Math.abs(_tmpVecC.z - this.innerWallBounds.minZ) < 2.6 && Math.abs(_tmpVecC.x) < 4.5) {
          this.gateQueue.requestPassage('gate_north', 0, this.innerWallBounds.minZ, 'z', u.id, pos.x, pos.z, gateNowSec, this.gateQueueScratch);
          _tmpVecC.set(this.gateQueueScratch.x, 0, this.gateQueueScratch.z);
        } else if (nearRiverZ) {
          let closestBx = BRIDGE_XS[0];
          let bestBd = Math.abs(_tmpVecC.x - closestBx);
          for (let bi = 1; bi < BRIDGE_XS.length; bi++) {
            const bd = Math.abs(_tmpVecC.x - BRIDGE_XS[bi]);
            if (bd < bestBd) {
              bestBd = bd;
              closestBx = BRIDGE_XS[bi];
            }
          }
          if (bestBd < 4.5) {
            this.gateQueue.requestPassage(`bridge_${closestBx}`, closestBx, RIVER_Z, 'z', u.id, pos.x, pos.z, gateNowSec, this.gateQueueScratch);
            _tmpVecC.set(this.gateQueueScratch.x, 0, this.gateQueueScratch.z);
          }
        } else {
          this.gateQueue.pruneUnit(u.id);
        }

        _tmpVecA.subVectors(_tmpVecC, pos);
        _tmpVecA.y = 0;
        const len = _tmpVecA.length();
        if (len > 0.55) {
          _tmpVecA.normalize();

          // O(1) SpatialGrid obstacle avoidance (replaces O(N*M) full obstacle loop!)
          if (lod <= 2) {
            const nearObs = this.obstacleCollision.queryNearbyObstacles(pos.x, pos.z, 6.2, this.nearbyObsScratch);
            for (let oi = 0; oi < nearObs.length; oi++) {
              const o = nearObs[oi];
              const ox = o.x - pos.x;
              const oz = o.z - pos.z;
              const dSq = ox * ox + oz * oz;
              const senseR = o.r + 2.3;
              if (dSq > 0.01 && dSq < senseR * senseR) {
                const d = Math.sqrt(dSq);
                const ahead = ox * _tmpVecA.x + oz * _tmpVecA.z;
                if (ahead > 0) {
                  const tx1 = -oz / d;
                  const tz1 = ox / d;
                  const align = tx1 * _tmpVecA.x + tz1 * _tmpVecA.z;
                  const sign = align >= 0 ? 1 : -1;
                  const weight = ((senseR - d) / senseR) * 1.45;
                  _tmpVecA.x += tx1 * sign * weight;
                  _tmpVecA.z += tz1 * sign * weight;
                }
              }
            }
          }

          // Anti-stuck perpendicular glide impulse if progress slows near corners
          const movedDist = Math.hypot(pos.x - u.lastPosX, pos.z - u.lastPosZ);
          if (movedDist < u.speed * dt * 0.28) {
            u.stuckTimer += dt;
            if (u.stuckTimer > 0.35) {
              const px = -_tmpVecA.z * u.detourDir;
              const pz = _tmpVecA.x * u.detourDir;
              _tmpVecA.x = px * 0.85 + _tmpVecA.x * 0.35;
              _tmpVecA.z = pz * 0.85 + _tmpVecA.z * 0.35;
              if (u.stuckTimer > 1.2) {
                u.detourDir *= -1;
                u.stuckTimer = 0.2;
              }
            }
          } else {
            u.stuckTimer = 0;
          }

          _tmpVecA.normalize();
          u.lastPosX = pos.x;
          u.lastPosZ = pos.z;
          const catchUpMult =
            u.team === 'player' && u.state === 'follow' && king && pos.distanceTo(king.visual.root.position) > 10
              ? 1.28
              : 1.0;
          u.vx = THREE.MathUtils.damp(u.vx, _tmpVecA.x * u.speed * catchUpMult, 7.5, dt);
          u.vz = THREE.MathUtils.damp(u.vz, _tmpVecA.z * u.speed * catchUpMult, 7.5, dt);
          pos.x += u.vx * dt;
          pos.z += u.vz * dt;

          const desiredYaw = Math.atan2(_tmpVecA.x, _tmpVecA.z);
          let dyaw = desiredYaw - u.visual.root.rotation.y;
          while (dyaw > Math.PI) dyaw -= Math.PI * 2;
          while (dyaw < -Math.PI) dyaw += Math.PI * 2;
          u.visual.root.rotation.y += dyaw * Math.min(1, dt * 11);
          u.bankAngle = THREE.MathUtils.damp(u.bankAngle, -THREE.MathUtils.clamp(dyaw * 0.22, -0.14, 0.14), 8, dt);

          if (u.kind === 'red_giant') {
            u.stepAudioTimer -= dt;
            if (u.stepAudioTimer <= 0 && pos.distanceTo(this.camera.position) < 42) {
              u.stepAudioTimer = 0.62;
              this.audio.playFootstep(true, { x: pos.x, y: 0.5, z: pos.z });
            }
          }
          moving = true;
        } else {
          u.vx = THREE.MathUtils.damp(u.vx, 0, 10, dt);
          u.vz = THREE.MathUtils.damp(u.vz, 0, 10, dt);
          if (!target && u.state === 'moving') u.state = 'idle';
        }
      }

      // O(1) SpatialGrid separation steering with Collision LOD (replaces O(N^2) loop!)
      if (CollisionLODManager.shouldSeparate(lod, frameIndex, u.id)) {
        const sepScale = CollisionLODManager.getSeparationScale(lod);
        const neighbors = this.unitSpatialQuery.query(pos.x, pos.z, 1.8, this.nearbyUnitsScratch);
        for (let j = 0; j < neighbors.length; j++) {
          const other = neighbors[j].unit;
          if (other.id === u.id) continue;
          _tmpVecB.subVectors(pos, other.visual.root.position);
          _tmpVecB.y = 0;
          const dSq = _tmpVecB.lengthSq();
          if (dSq > 0.0001 && dSq < 1.35) {
            const d = Math.sqrt(dSq);
            const push = (1.16 - d) * 2.8 * dt * sepScale;
            pos.x += (_tmpVecB.x / d) * push;
            pos.z += (_tmpVecB.z / d) * push;
          }
        }
      }

      this.applyWorldConstraints(pos, 0.52, u.team === 'enemy');
      const animMode = this.animLod.shouldAnimate(lod, inView, false, u.attackAnim > 0, frameIndex, u.id);
      if (animMode !== 'skip') {
        this.animateUnit(u, moving, animMode === 'simplified' ? dt * 2 : dt);
      }
    }
    this.visibleSoldiersLastFrame = visibleCount;
  }

  private animateUnit(u: UnitEntity, moving: boolean, dt: number) {
    const isKing = u.kind === 'king';
    if (moving) {
      u.walkPhase += dt * (u.speed * (isKing ? 2.45 : 2.35));
      if (isKing) {
        const s = Math.sin(u.walkPhase);
        u.visual.leftLeg.rotation.x = s * 0.84;
        u.visual.rightLeg.rotation.x = -s * 0.84;
        u.visual.leftArm.rotation.x = s * 1.42;
        u.visual.leftArm.rotation.z = -0.28 - Math.abs(s) * 0.18;
        if (u.attackAnim <= 0) {
          u.visual.rightArm.rotation.x = -s * 1.42;
          u.visual.rightArm.rotation.z = 0.28 + Math.abs(s) * 0.18;
        }
        u.visual.bodyGroup.rotation.z = s * 0.22;
        u.visual.bodyGroup.position.y = Math.abs(s) * 0.18;
        if (u.visual.cape) u.visual.cape.rotation.x = 0.42 + Math.abs(s) * 0.34;
      } else {
        const s = Math.sin(u.walkPhase) * 0.62;
        u.visual.leftLeg.rotation.x = s;
        u.visual.rightLeg.rotation.x = -s;
        u.visual.leftArm.rotation.x = -s * 0.72;
        if (u.attackAnim <= 0) {
          u.visual.rightArm.rotation.x = s * 0.55 - 0.35;
        }
        u.visual.bodyGroup.position.y = Math.abs(Math.sin(u.walkPhase)) * 0.1;
      }
    } else {
      u.visual.leftLeg.rotation.x = THREE.MathUtils.damp(u.visual.leftLeg.rotation.x, 0, 12, dt);
      u.visual.rightLeg.rotation.x = THREE.MathUtils.damp(u.visual.rightLeg.rotation.x, 0, 12, dt);
      u.visual.leftArm.rotation.x = THREE.MathUtils.damp(u.visual.leftArm.rotation.x, 0, 12, dt);
      u.visual.leftArm.rotation.z = THREE.MathUtils.damp(u.visual.leftArm.rotation.z, 0, 12, dt);
      u.visual.rightArm.rotation.z = THREE.MathUtils.damp(u.visual.rightArm.rotation.z, 0, 12, dt);
      u.visual.bodyGroup.rotation.z = THREE.MathUtils.damp(u.visual.bodyGroup.rotation.z, 0, 12, dt);
      u.visual.bodyGroup.position.y = THREE.MathUtils.damp(u.visual.bodyGroup.position.y, 0, 10, dt);
      if (u.visual.cape) {
        u.visual.cape.rotation.x = THREE.MathUtils.damp(u.visual.cape.rotation.x, 0.14, 8, dt);
      }
    }

    if (u.attackAnim > 0) {
      u.attackAnim -= dt;
      u.visual.rightArm.rotation.x = -1.55 - Math.sin((u.attackAnim / 0.24) * Math.PI) * 0.2;
    } else if (!moving) {
      u.visual.rightArm.rotation.x = THREE.MathUtils.damp(u.visual.rightArm.rotation.x, 0, 12, dt);
    }

    // Apply physical weapon recoil pitch & turn banking lean
    u.recoilPitch = THREE.MathUtils.damp(u.recoilPitch, 0, 14, dt);
    u.visual.bodyGroup.rotation.x = -u.recoilPitch;
    if (!isKing) {
      u.visual.bodyGroup.rotation.z = THREE.MathUtils.damp(u.visual.bodyGroup.rotation.z, u.bankAngle, 10, dt);
    }
  }

  private damageUnit(target: UnitEntity, amount: number, srcX?: number, srcZ?: number) {
    if (amount <= 0) return;
    const effectiveAmount = Math.max(1, Math.round(amount * this.weatherDamageMult));
    target.hp -= effectiveAmount;
    if (target.kind === 'king') {
      this.kingLastDamageTimer = 0;
    }
    target.flashTimer = 0.12;
    target.visual.flashMaterials.forEach((m) => m.emissive.setHex(0x662211));
    target.visual.hpBarGroup.visible = true;
    target.visual.hpFill.scale.x = Math.max(0.01, target.hp / target.maxHp);

    // Physical mass-scaled knockback impulse!
    if (srcX !== undefined && srcZ !== undefined) {
      const dx = target.visual.root.position.x - srcX;
      const dz = target.visual.root.position.z - srcZ;
      const d = Math.max(0.1, Math.hypot(dx, dz));
      const impulse = (2.6 / target.mass) * Math.min(1.6, amount / 24);
      target.vx += (dx / d) * impulse;
      target.vz += (dz / d) * impulse;
      target.recoilPitch = Math.min(0.28, target.recoilPitch + 0.12 / target.mass);
    }

    if (target.hp > 0) {
      this.audio.playArmorHit();
      // Enemy self-defense retaliation: alert wounded enemy & nearby comrades to return fire with weapons!
      if (target.team === 'enemy' && srcX !== undefined && srcZ !== undefined) {
        const attacker = this.unitSpatialQuery
          .query(srcX, srcZ, 3.2, this.nearbyUnitsScratch)
          .find((entry) => entry.unit.team === 'player')?.unit;
        if (attacker) {
          target.targetId = attacker.id;
          const squadNear = this.unitSpatialQuery.query(
            target.visual.root.position.x,
            target.visual.root.position.z,
            9,
            this.nearbyUnitsScratch
          );
          for (let si = 0; si < squadNear.length; si++) {
            const ally = squadNear[si].unit;
            if (ally.team === 'enemy' && ally.targetId === null) {
              ally.targetId = attacker.id;
            }
          }
        }
      }
    }

    if (target.hp <= 0) {
      const idx = this.units.findIndex((u) => u.id === target.id);
      if (idx === -1) return;
      const isGiant = target.kind === 'red_giant';
      this.spawnBurst(
        target.visual.root.position.clone().setY(1.0),
        target.team === 'enemy' ? 0xef4444 : 0x3b82f6,
        isGiant ? 20 : 9
      );

      // Controlled ragdoll-style topple & collapse death animation!
      target.visual.hpBarGroup.visible = false;
      target.visual.selectRing.visible = false;
      const fx = srcX !== undefined ? target.visual.root.position.x - srcX : Math.random() - 0.5;
      const fz = srcZ !== undefined ? target.visual.root.position.z - srcZ : Math.random() - 0.5;
      const fd = Math.max(0.1, Math.hypot(fx, fz));
      this.fallingUnits.push({
        root: target.visual.root,
        bodyGroup: target.visual.bodyGroup,
        life: 0.95,
        maxLife: 0.95,
        fallDirX: fx / fd,
        fallDirZ: fz / fd,
        velX: (fx / fd) * (isGiant ? 1.8 : 3.2),
        velZ: (fz / fd) * (isGiant ? 1.8 : 3.2),
        velY: isGiant ? 3.2 : 2.4,
      });

      this.units.splice(idx, 1);
      this.gateQueue.pruneUnit(target.id);

      if (target.team === 'enemy') {
        const def = UNIT_DEFS[target.kind];
        const scaledDrop = this.scaleCoins(def.coinReward);
        this.saveData.coins += scaledDrop;
        this.saveData.wood += def.woodReward;
        this.saveData.stone += def.stoneReward;
        this.saveData.gems += def.gemReward;
        this.saveData.stats.totalKills++;
        this.saveData.lifetimeKills++;
        this.saveData.stats.roundEarnedCoins += scaledDrop;
        this.saveData.stats.roundEarnedWood += def.woodReward;
        this.saveData.stats.roundEarnedStone += def.stoneReward;
        this.grantXp(def.xpReward);
        if (isGiant) {
          this.cameraShake = Math.max(this.cameraShake, 0.55);
          this.audio.playExplosion();
        } else {
          this.audio.playCoin();
        }
      } else {
        this.syncArmyCountsToSave();
        if (target.kind === 'king') {
          this.kingDeathPos.copy(target.visual.root.position);
          this.kingReviveTimer = 40;
          const hasMedic = this.units.some((u) => u.kind === 'blue_medic');
          this.medicRevivingKing = hasMedic;
          this.cameraShake = Math.max(this.cameraShake, 0.65);
          this.audio.playDefeat();
          this.showNotice(
            hasMedic
              ? this.msg(
                  'سقط الملك! الطبيب يتوجه لإحيائه خلال 40ث (كاميرا المراقبة نشطة).',
                  'King fell! Royal Medic reviving in 40s (Free Spectator Camera active).'
                )
              : this.msg(
                  'سقط الملك! سيستيقظ في القاعدة خلال 40ث (كاميرا المراقبة نشطة).',
                  'King fell! Respawning at base in 40s (Free Spectator Camera active).'
                ),
            'warning'
          );
        }
      }
      this.persist();
    }
  }

  private stepFallingUnits(dt: number) {
    for (let i = this.fallingUnits.length - 1; i >= 0; i--) {
      const f = this.fallingUnits[i];
      f.life -= dt;
      const t = 1 - Math.max(0, f.life / f.maxLife);
      f.velY -= 12 * dt;
      f.root.position.x += f.velX * dt;
      f.root.position.z += f.velZ * dt;
      f.root.position.y = Math.max(0, f.root.position.y + f.velY * dt);
      f.velX = THREE.MathUtils.damp(f.velX, 0, 5, dt);
      f.velZ = THREE.MathUtils.damp(f.velZ, 0, 5, dt);
      // Controlled topple backward onto the ground
      f.bodyGroup.rotation.x = THREE.MathUtils.clamp(-t * Math.PI * 0.52, -Math.PI * 0.52, 0);
      if (t > 0.65) {
        const s = Math.max(0.02, 1 - (t - 0.65) / 0.35);
        f.root.scale.multiplyScalar(0.92 + s * 0.08);
        f.root.position.y = -0.35 * (1 - s);
      }
      if (f.life <= 0) {
        this.scene.remove(f.root);
        this.fallingUnits.splice(i, 1);
      }
    }
  }

  private stepProjectiles(dt: number) {
    this.palaceGateHitCooldown = Math.max(0, this.palaceGateHitCooldown - dt);
    const { maxZ, minZ } = this.innerWallBounds;
    const gateHalf = 3.2 + (this.saveData.buildings.castle - 1) * 0.12;

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);

      let hit = false;
      // Fiery enemy weapon hits against intact palace gate barricades!
      if (
        p.team === 'enemy' &&
        !this.palaceGateBroken &&
        Math.abs(p.pos.x) <= gateHalf + 0.5 &&
        (Math.abs(p.pos.z - maxZ) < 0.9 || Math.abs(p.pos.z - minZ) < 0.9)
      ) {
        this.damagePalaceGate(p.pos);
        hit = true;
      }

      if (!hit && p.damage > 0) {
        const nearby = this.unitSpatialQuery.query(p.pos.x, p.pos.z, 2.0, this.nearbyUnitsScratch);
        for (let ni = 0; ni < nearby.length; ni++) {
          const u = nearby[ni].unit;
          if (u.team === p.team) continue;
          const hitRadius = u.kind === 'red_giant' ? 1.35 : 0.9;
          const dx = u.visual.root.position.x - p.pos.x;
          const dz = u.visual.root.position.z - p.pos.z;
          if (dx * dx + dz * dz < hitRadius * hitRadius) {
            this.damageUnit(u, p.damage, p.pos.x - p.vel.x * 0.1, p.pos.z - p.vel.z * 0.1);
            hit = true;
            break;
          }
        }
      }
      if (hit || p.life <= 0) {
        this.projectilePool.release(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private stepParticlesAndRipples(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vel.y -= 14 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.scale.setScalar(Math.max(0.05, p.life / p.maxLife));
      if (p.life <= 0) {
        this.particlePool.release(p.mesh);
        this.particles.splice(i, 1);
      }
    }

    for (let i = this.dustSprites.length - 1; i >= 0; i--) {
      const d = this.dustSprites[i];
      d.life -= dt;
      const t = 1 - Math.max(0, d.life / d.maxLife);
      d.sprite.position.addScaledVector(d.vel, dt);
      d.sprite.scale.setScalar(d.startScale * (1 + t * 1.45));
      (d.sprite.material as THREE.SpriteMaterial).opacity = (1 - t) * 0.82;
      if (d.life <= 0) {
        this.dustPool.release(d.sprite);
        this.dustSprites.splice(i, 1);
      }
    }

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.life -= dt;
      const t = 1 - r.life / r.maxLife;
      r.mesh.scale.setScalar(1 + t * 2.0);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.9;
      if (r.life <= 0) {
        this.scene.remove(r.mesh);
        (r.mesh.material as THREE.Material).dispose();
        this.ripples.splice(i, 1);
      }
    }
  }

  private emitSnapshot() {
    const playerUnits = this.units.filter((u) => u.team === 'player');
    const troopers = playerUnits.filter((u) => u.kind !== 'king');
    const selected = playerUnits.filter((u) => u.selected);
    const king = playerUnits.find((u) => u.kind === 'king');
    const enemyUnits = this.units.filter((u) => u.team === 'enemy');
    const giantCount = enemyUnits.filter((u) => u.kind === 'red_giant').length;

    const unitCounts: Record<RecruitableKind, number> = {
      blue_regular: 0,
      blue_fast: 0,
      blue_guard: 0,
      blue_strong: 0,
      blue_captain: 0,
      blue_medic: 0,
    };
    for (const u of troopers) {
      unitCounts[u.kind as RecruitableKind]++;
    }
    const medicCount = unitCounts.blue_medic;
    const kingRegenerating = Boolean(
      king &&
        king.hp < king.maxHp &&
        (this.kingLastDamageTimer >= 3.2 ||
          Math.hypot(
            king.visual.root.position.x - BUILDING_DEFS.castle.position.x,
            king.visual.root.position.z - BUILDING_DEFS.castle.position.z
          ) < 6.5)
    );

    const sec = Math.min(ROUND_DURATION_SEC, Math.floor(this.campaignElapsed));
    const stageIdx = Math.max(
      0,
      CAMPAIGN_STAGES.findIndex((s) => sec >= s.start && sec < s.end)
    );
    const st = CAMPAIGN_STAGES[stageIdx] ?? CAMPAIGN_STAGES[CAMPAIGN_STAGES.length - 1];

    const minimapEntities: MinimapEntity[] = [];
    (Object.keys(BUILDING_DEFS) as BuildingId[]).forEach((bid) => {
      const bp = BUILDING_DEFS[bid].position;
      minimapEntities.push({ x: bp.x, z: bp.z, kind: 'building' });
    });
    ALL_CAPTURABLE_REGIONS.forEach((rid) => {
      const def = REGION_DEFS[rid];
      minimapEntities.push({
        x: def.center.x,
        z: def.center.z,
        kind: 'palace',
        captured: this.saveData.capturedRegions.includes(rid),
        label: this.isAr() ? def.nameAr : def.nameEn,
        powerPercent: def.powerPercent,
      });
    });
    for (const p of this.pickups) {
      if (p.kind === 'coin') {
        minimapEntities.push({ x: p.mesh.position.x, z: p.mesh.position.z, kind: 'coin' });
      }
    }
    for (const u of this.units) {
      minimapEntities.push({
        x: u.visual.root.position.x,
        z: u.visual.root.position.z,
        kind:
          u.kind === 'king'
            ? 'king'
            : u.kind === 'blue_medic'
              ? 'medic'
              : u.kind === 'red_giant'
                ? 'giant'
                : u.team === 'player'
                  ? 'player'
                  : 'enemy',
      });
    }

    let selectedLabel = this.msg('لا يوجد تحديد', 'No selection');
    if (selected.length === 1) {
      const d = UNIT_DEFS[selected[0].kind];
      selectedLabel = this.isAr() ? d.nameAr : d.nameEn;
    } else if (selected.length > 1) {
      selectedLabel = this.msg(`${selected.length} وحدات محددة`, `${selected.length} selected`);
    }

    const centersCaptured = Math.max(0, this.saveData.capturedRegions.length - 1);

    this.onSnapshot({
      started: this.started,
      paused: this.paused,
      coins: this.saveData.coins,
      wood: this.saveData.wood,
      stone: this.saveData.stone,
      gems: this.saveData.gems,
      xp: this.saveData.xp,
      xpToNext: getXpToNext(this.saveData.playerLevel),
      playerLevel: this.saveData.playerLevel,
      armyCount: troopers.length,
      reserveArmy: this.reserveArmy,
      armyCapacity: getArmyCapacity(
        this.saveData.buildings.castle,
        this.saveData.upgrades.capacity,
        this.saveData.capturedRegions,
        this.saveData.bulk20Purchases
      ),
      autoSpawnLevel: this.saveData.autoSpawnLevel,
      autoSpawnPerSec: getAutoSpawnRatePerSec(this.saveData.autoSpawnLevel),
      autoSpawnNextCost: getAutoSpawnUpgradeCost(this.saveData.autoSpawnLevel),
      bulk20Purchases: this.saveData.bulk20Purchases,
      bulk20NextCost: getBulk20Cost(this.saveData.bulk20Purchases),
      capturedCentersCount: centersCaptured,
      perimeterWallUnlocked: centersCaptured >= PERIMETER_WALL_REQUIRED_CENTERS,
      perimeterWallBought: this.saveData.perimeterWallBought,
      perimeterWallCost: PERIMETER_WALL_COST,
      winterGearBought: this.saveData.winterGearBought,
      winterGearCost: WINTER_GEAR_COST,
      wallGarrisons: { ...this.saveData.wallGarrisons },
      customFormation: this.saveData.customFormation,
      activeWallModal: this.activeWallModal,
      mapHalfSize: getMapHalfSize(this.saveData.capturedRegions, this.exploredMaxDist),
      exploredCells: this.saveData.exploredCells,
      exploredMaxDist: Math.round(this.exploredMaxDist),
      currentRing: getDifficultyRingForDistance(
        king ? Math.hypot(king.visual.root.position.x, king.visual.root.position.z) : 0
      ),
      kingX: king ? king.visual.root.position.x : this.kingDeathPos.x,
      kingZ: king ? king.visual.root.position.z : this.kingDeathPos.z,
      callArmyCooldown: Math.ceil(this.callArmyCooldown),
      unitCounts,
      recruitStock: { ...this.saveData.recruitStock },
      bulk20Stock: this.saveData.bulk20Stock ?? 20,
      nextStockRefillSec: Math.max(
        0,
        Math.ceil(
          STOCK_REFILL_INTERVAL_SEC -
            ((Date.now() - (this.saveData.lastStockRefillAt || Date.now())) / 1000)
        )
      ),
      unitRoles: { ...this.saveData.unitRoles },
      enemyCount: enemyUnits.length,
      giantCount,
      kingHp: king ? Math.max(0, Math.round(king.hp)) : 0,
      kingMaxHp: king ? king.maxHp : UNIT_DEFS.king.maxHealth,
      kingAlive: Boolean(king),
      kingReviveTimer: Math.ceil(this.kingReviveTimer),
      medicRevivingKing: this.medicRevivingKing,
      kingHealCooldown: Math.ceil(this.kingHealCooldown),
      kingRegenerating,
      kingTimeSinceDamage: this.kingLastDamageTimer,
      medicCount,
      castleHp: Math.round(this.castleHp),
      castleMaxHp: Math.round(this.castleMaxHp),
      palaceGateHits: this.palaceGateHits,
      palaceGateMaxHits: this.palaceGateMaxHits,
      palaceGateBroken: this.palaceGateBroken,
      wallGuardsCount: this.wallGuards.length,
      selectedCount: selected.length,
      selectedLabel,
      commandMode: this.commandMode,
      waveNumber: this.waveNumber,
      waveCountdown: Math.max(0, Math.ceil(this.waveCountdown)),
      waveActive: this.waveActive,
      capturedRegions: [...this.saveData.capturedRegions],
      regionProgress: ALL_CAPTURABLE_REGIONS.map((rid) => ({
        id: rid,
        captured: this.saveData.capturedRegions.includes(rid),
        progress: this.regionProgress.get(rid) ?? 0,
      })),
      buildings: { ...this.saveData.buildings },
      upgrades: { ...this.saveData.upgrades },
      unlockedWeapons: [...this.saveData.unlockedWeapons],
      equippedWeapon: this.saveData.equippedWeapon,
      pendingWaveEnemies: this.waveSpawnQueue.length,
      nextMajorInvasionSec: Math.max(0, Math.ceil(this.majorInvasionTimer)),
      claimedQuests: [...this.saveData.claimedQuests],
      strategy: this.getStrategy(),
      achievements: [...this.saveData.achievements],
      lifetimeKills: this.saveData.lifetimeKills,
      lifetimeCaptures: this.saveData.lifetimeCaptures,
      lifetimeRecruits: this.saveData.lifetimeRecruits,
      lifetimeWaves: this.saveData.lifetimeWaves,
      timeOfDay: this.timeOfDay,
      season: this.season,
      rainIntensity: this.rainIntensity,
      weatherSpeedMult: this.weatherSpeedMult,
      weatherDamageMult: this.weatherDamageMult,
      stats: { ...this.saveData.stats },
      settings: {
        ...this.saveData.settings,
        touchLayout: { ...this.saveData.settings.touchLayout },
      },
      selectedPlatform: this.saveData.selectedPlatform,
      platformSelected: this.saveData.platformSelected,
      gameOver: this.gameOver,
      roundVictoryOpen: this.roundVictoryOpen,
      campaign: {
        elapsedSec: sec,
        targetSec: ROUND_DURATION_SEC,
        stageIndex: stageIdx,
        titleAr: st.titleAr,
        titleEn: st.titleEn,
        goalAr: st.goalAr,
        goalEn: st.goalEn,
        roundCompleted: this.roundCompleted,
      },
      minimapEntities,
      noticeText: this.noticeText,
      noticeKind: this.noticeKind,
      activeBuildingPanel: this.activeBuildingPanel,
      activeFormation: this.armyFollow.getFormation(),
      performanceProfile: this.saveData.settings.performanceProfile ?? 'auto',
      resolvedPerformanceProfile: this.dynamicQuality.getResolved(
        this.saveData.settings.performanceProfile ?? 'auto',
        this.recommendedProfile
      ),
      showPerfOverlay: this.saveData.settings.showPerfOverlay ?? false,
    });
  }

  // ===== Public Performance & Account-Lock API =====

  setAuthLocked(locked: boolean) {
    this.authLocked = locked;
  }

  setFormationType(formation: FormationType) {
    this.armyFollow.setFormation(formation);
    this.saveData.settings.activeFormation = formation;
    SaveManager.save(this.saveData);
    this.navCache.invalidate();
    const namesAr: Record<FormationType, string> = {
      follow: 'متابعة',
      defensive: 'دفاعي',
      line: 'خطي',
      column: 'طابور',
      circle: 'دائري',
      wedge: 'إسفيني',
      surround: 'تطويق',
      rear_guard: 'حرس خلفي',
    };
    this.showNotice(
      this.msg(`تم تغيير تشكيل الجيش إلى: ${namesAr[formation]}`, `Formation changed to: ${formation}`),
      'info'
    );
    this.emitSnapshot();
  }

  setPerformanceProfile(profile: PerformanceProfileId) {
    this.saveData.settings.performanceProfile = profile;
    const resolved = this.dynamicQuality.getResolved(profile, this.recommendedProfile);
    this.applyQualityProfilePreset(resolved);
    SaveManager.save(this.saveData);
    this.emitSnapshot();
  }

  setShowPerfOverlay(show: boolean) {
    this.saveData.settings.showPerfOverlay = show;
    SaveManager.save(this.saveData);
    this.emitSnapshot();
  }

  private applyQualityProfilePreset(resolved: ResolvedQualityProfile) {
    if (resolved === 'low') {
      this.particleScale = 0.45;
      this.updateSettings({
        realismLevel: 'low',
        shadowQuality: 'low',
        detailDensity: 'low',
        resolutionScale: 0.85,
        targetFps: 30,
      });
    } else if (resolved === 'medium') {
      this.particleScale = 0.85;
      this.updateSettings({
        realismLevel: 'medium',
        shadowQuality: 'medium',
        detailDensity: 'medium',
        resolutionScale: 1.0,
        targetFps: 60,
      });
    } else {
      this.particleScale = 1.0;
      this.updateSettings({
        realismLevel: 'high',
        shadowQuality: 'high',
        detailDensity: 'high',
        resolutionScale: 1.15,
        targetFps: 60,
      });
    }
  }

  getPerformanceMetrics(): PerformanceMetrics {
    const f = this.perfMonitor.getFrameStats();
    let playerSoldiers = 0;
    let enemySoldiers = 0;
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (u.team === 'player' && u.kind !== 'king') playerSoldiers++;
      else if (u.team === 'enemy') enemySoldiers++;
    }
    const audioStats = this.audio.getProfilerStats();
    const info = this.renderer.info;
    return {
      fps: f.fps,
      avgFps: f.avgFps,
      minFps: f.minFps,
      frameTimeMs: f.frameTimeMs,
      p50FrameMs: f.p50,
      p95FrameMs: f.p95,
      p99FrameMs: f.p99,
      cpuStepMs: Math.round(this.perfMonitor.lastCpuStepMs * 100) / 100,
      aiStepMs: Math.round(this.perfMonitor.lastAiStepMs * 100) / 100,
      physicsStepMs: Math.round(this.perfMonitor.lastPhysicsStepMs * 100) / 100,
      renderStepMs: Math.round(this.perfMonitor.lastRenderStepMs * 100) / 100,
      memoryUsedMb: this.perfMonitor.getMemoryMb(),
      drawCalls: info.render.calls,
      triangles: info.render.triangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      activeUnits: this.units.length,
      playerSoldiers,
      enemySoldiers,
      visibleSoldiers: this.visibleSoldiersLastFrame,
      lodCounts: [...this.aiLod.counts] as [number, number, number, number, number],
      squadCount: this.armyFollow.stats.squadCount,
      activeFormation: this.armyFollow.getFormation(),
      navRequestsPerSec: this.navCache.requestsPerSec,
      navCacheHitRate: this.navCache.getHitRatePct(),
      spatialChecksSavedPct: this.unitSpatialQuery.getSavedPercent(),
      activeCollisionObjects: this.obstacleCollision.obstacleCount + this.units.length,
      pooledProjectilesActive: this.projectilePool.activeCount,
      pooledProjectilesReused: this.projectilePool.reuseCount,
      pooledParticlesActive: this.particlePool.activeCount,
      pooledParticlesReused: this.particlePool.reuseCount,
      audioActiveVoices: audioStats.activeVoices,
      resolvedProfile: this.dynamicQuality.getResolved(
        this.saveData.settings.performanceProfile ?? 'auto',
        this.recommendedProfile
      ),
      hardwareSummary: this.deviceSummary,
    };
  }

  /**
   * Real interactive Stress-Test Benchmark: spawns temporary tagged soldiers,
   * measures actual browser frame times for ~1.4s, returns real results,
   * then cleanly removes ONLY the temporary benchmark units (save untouched!).
   */
  async runStressTest(scenario: BenchmarkScenarioId): Promise<BenchmarkResult> {
    if (this.stressRunning) {
      const m = this.getPerformanceMetrics();
      return this.perfMonitor.buildBenchmarkResult(scenario, scenario, scenario, m.playerSoldiers, m);
    }
    this.stressRunning = true;
    const prevStarted = this.started;
    const prevPaused = this.paused;
    this.started = true;
    this.paused = false;

    const specs: Record<BenchmarkScenarioId, { allies: number; enemies: number; ar: string; en: string }> = {
      king_only: { allies: 0, enemies: 0, ar: 'الملك فقط', en: 'King Only' },
      king_20: { allies: 20, enemies: 0, ar: 'الملك + 20 جندي', en: 'King + 20' },
      king_50: { allies: 50, enemies: 0, ar: 'الملك + 50 جندي', en: 'King + 50' },
      king_100: { allies: 100, enemies: 0, ar: 'الملك + 100 جندي', en: 'King + 100' },
      king_200: { allies: 200, enemies: 0, ar: 'الملك + 200 جندي', en: 'King + 200' },
      king_500: { allies: 500, enemies: 0, ar: 'الملك + 500 جندي', en: 'King + 500' },
      army_battle: { allies: 120, enemies: 80, ar: 'معركة 120 ضد 80', en: '120v80 Battle' },
    };
    const spec = specs[scenario];
    const king = this.units.find((u) => u.kind === 'king');
    const kx = king ? king.visual.root.position.x : 0;
    const kz = king ? king.visual.root.position.z : 2;
    const spawned: UnitEntity[] = [];

    for (let i = 0; i < spec.allies; i++) {
      const ang = i * 2.39996;
      const r = 3 + Math.sqrt(i + 1) * 1.15;
      const u = this.spawnUnit('blue_regular', kx + Math.cos(ang) * r, kz + Math.sin(ang) * r, false, 1.0);
      u.isBenchmarkTemp = true;
      u.state = 'follow';
      spawned.push(u);
    }
    for (let i = 0; i < spec.enemies; i++) {
      const ang = i * 2.39996;
      const r = 18 + Math.sqrt(i + 1) * 1.2;
      const u = this.spawnUnit('red_soldier', kx + Math.cos(ang) * r, kz + Math.sin(ang) * r, false, 1.0);
      u.isBenchmarkTemp = true;
      spawned.push(u);
    }

    await new Promise<void>((resolve) => window.setTimeout(resolve, 1400));
    const metrics = this.getPerformanceMetrics();
    const res = this.perfMonitor.buildBenchmarkResult(
      scenario,
      spec.ar,
      spec.en,
      spec.allies + spec.enemies,
      metrics
    );

    // Cleanly remove ONLY temporary benchmark units
    for (let i = this.units.length - 1; i >= 0; i--) {
      if (this.units[i].isBenchmarkTemp) {
        this.scene.remove(this.units[i].visual.root);
        this.units.splice(i, 1);
      }
    }
    this.started = prevStarted;
    this.paused = prevPaused;
    this.stressRunning = false;
    return res;
  }

  exportPerformanceReport(): FullPerformanceExport {
    return downloadPerformanceReport(this.perfAnalyzer, 'performance.json');
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    dom.removeEventListener('contextmenu', this.onContextMenu);
    dom.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener(HAMOOSA_GRAPHICS_CHANGE_EVENT, this.onGraphicsChange);
    this.graphicsResourceCache.removeUnused();
    this.particlePool.dispose();
    this.dustPool.dispose();
    this.audio.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
