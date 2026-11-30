export type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'VICTORY' | 'DEFEAT';

export type Faction = 'UA' | 'RU';
export type GameMode = 'PVE' | 'SANDBOX';
export type MapStyleMode = 'roadmap' | 'satellite';

export type CountryCode =
  | 'UA'
  | 'RU'
  | 'BY'
  | 'PL'
  | 'LT'
  | 'LV'
  | 'EE'
  | 'SEA'
  | 'OTHER';

export type BuildTool =
  | 'SELECT'
  | 'SAM'
  | 'EW'
  | 'MAA'
  | 'SUB'
  | 'FAC'
  | 'DRONE_FAC'
  | 'DEPOT'
  | 'AIRSTRIP'
  | 'DRONE_TRUCK'
  | 'JET'
  | 'DEPLOY_POST'
  | 'RADAR'
  | 'HIMARS'
  | 'HELICOPTER'
  | 'MISSILE_PLANT'
  | 'AIRCRAFT_PLANT'
  | 'STRAT_HUB'
  | 'REFINERY';

export type BuildingKind =
  | 'SUBSTATION'
  | 'FACTORY'
  | 'DRONE_FACTORY'
  | 'DEPOT'
  | 'AIRSTRIP'
  | 'DEPLOY_POST'
  | 'MISSILE_PLANT'
  | 'AIRCRAFT_PLANT'
  | 'STRAT_HUB'
  | 'REFINERY';

export type DroneType =
  | 'FP_1'
  | 'LIUTYI'
  | 'PALIANYTSIA'
  | 'VALKYRIA'
  | 'STRIKE'
  | 'DECOY'
  | 'HEAVY'
  | 'P1SUN'
  | 'HORNET'
  | 'ELKA'
  | 'LANCET'
  | 'SHAHED_136'
  | 'SHAHED_236';

export type DroneDestinationKind = 'AIRSTRIP' | 'DEPOT';

export type JetType =
  | 'MIG_29'
  | 'F_16'
  | 'JAS_39'
  | 'SU_27_UA'
  | 'SU_25'
  | 'SU_24'
  | 'MIG_35'
  | 'SU_30'
  | 'SU_27_RU'
  | 'SU_34';

export type HelicopterType = 'MI_8' | 'MI_24' | 'MI_17' | 'KA_52';

export type SamType = 'PATRIOT' | 'S300_UA' | 'S300_RU' | 'S400';

export type RadarType =
  | 'PATRIOT_RADAR'
  | 'S300_RADAR_UA'
  | 'S300_RADAR_RU'
  | 'S400_RADAR';

export type MobileAaType =
  | 'GEPARD'
  | 'SKYNEX'
  | 'STINGER_PICKUP'
  | 'P1SUN_PICKUP'
  | 'TUNGUSKA'
  | 'PANTSIR_S1'
  | 'IGLA_PICKUP'
  | 'ELKA_PICKUP'
  | 'ZU23_PICKUP'
  | 'MOBILE_RADAR';

export type MissileType =
  | 'AIM_9'
  | 'AIM_120'
  | 'R_73'
  | 'R_27'
  | 'R_77'
  | 'KH_31P'
  | 'STORM_SHADOW'
  | 'NEPTUNE'
  | 'FP_5'
  | 'SAPSAN'
  | 'ATACMS'
  | 'GMLRS_ER'
  | 'S200'
  | 'ISKANDER'
  | 'KH_101'
  | 'KALIBR'
  | 'SAM'
  | 'SAM_57E6'
  | 'SAM_9M311'
  | 'STINGER'
  | 'IGLA'
  | 'FAB_250'
  | 'FAB_500'
  | 'FAB_1500'
  | 'KAB_250'
  | 'KAB_500'
  | 'KAB_1500'
  | 'JDAM_ER'
  | 'AASM_HAMMER'
  | 'GBU_39_SDB'
  | 'ROCKET_S8'
  | 'ROCKET_S5';

export interface GeoPos {
  lat: number;
  lng: number;
}

export interface CityMarkerInfo {
  id: string;
  name: string;
  country: Exclude<CountryCode, 'SEA' | 'OTHER'>;
  role: string;
  priority: 1 | 2;
  lat: number;
  lng: number;
}

export interface RadarStationEntity {
  id: number;
  faction: Faction;
  name: string;
  radarType?: RadarType;
  lat: number;
  lng: number;
  baseRangeKm: number;
  scanAltitudeM: number;
  radarActive: boolean;
  toggleCooldown: number;
  hp: number;
  maxHp: number;
  magazine?: number;
  maxMagazine?: number;
  reloadTimer?: number;
  reloadDuration?: number;
  fireCooldown?: number;
  isDeployed: boolean;
  polygonLow: GeoPos[];
  polygonHigh: GeoPos[];
  lastShotTarget?: GeoPos | null;
  shotFlashTimer?: number;
  visibleToPlayer: boolean;
}

export interface SamBatteryEntity {
  id: number;
  faction: Faction;
  name: string;
  samType: SamType;
  lat: number;
  lng: number;
  hp: number;
  maxHp: number;
  missiles: number;
  maxMissiles: number;
  reloadTimer: number;
  reloadDuration: number;
  fireCooldown: number;
  rangeKm: number;
  minAltitudeM: number;
  maxAltitudeM: number;
  linkedRadarId: number | null;
  hasRadarLock: boolean;
  lastShotTarget: GeoPos | null;
  shotFlashTimer: number;
  visibleToPlayer: boolean;
}

export interface DroneEntity {
  id: number;
  faction: Faction;
  droneType: DroneType;
  name: string;
  lat: number;
  lng: number;
  /** Unit vector in local East (+X) / North (+Y) plane */
  dirX: number;
  dirY: number;
  speedKmS: number;
  altitudeM: number;
  rcsM2: number;
  hp: number;
  maxHp: number;
  damage: number;
  waypoints: GeoPos[];
  isJammed: boolean;
  ewTickTimer: number;
  isInterceptor?: boolean;
  targetDroneId?: number | null;
  visibleToPlayer: boolean;
}

export interface RoadDroneEntity {
  id: number;
  faction: Faction;
  droneType: DroneType;
  destinationKind: DroneDestinationKind;
  targetBuildingId: number;
  lat: number;
  lng: number;
  dirX: number;
  dirY: number;
  speedKmS: number;
  roadPath: GeoPos[];
  pathIndex: number;
  delayTimer: number;
  hp: number;
  visibleToPlayer: boolean;
}

export interface DroneTruckEntity {
  id: number;
  faction: Faction;
  lat: number;
  lng: number;
  dirX: number;
  dirY: number;
  speedKmS: number;
  hp: number;
  maxHp: number;
  inDepotRange: boolean;
  reloadTimer: number;
  droneStock: Partial<Record<DroneType, number>>;
  roadPath: GeoPos[];
  pathIndex: number;
  visibleToPlayer: boolean;
}

export interface FighterJetEntity {
  id: number;
  faction: Faction;
  name: string;
  jetType?: JetType;
  lat: number;
  lng: number;
  dirX: number;
  dirY: number;
  cruiseSpeedKmS: number;
  afterburnerSpeedKmS: number;
  altitudeM: number;
  rcsM2: number;
  fuel: number;
  maxFuel: number;
  afterburner: boolean;
  missiles: number;
  maxMissiles: number;
  heavyWeaponCount?: number;
  maxHeavyWeaponCount?: number;
  heavyWeaponName?: string;
  flares: number;
  maxFlares: number;
  flareTimer: number;
  hp: number;
  maxHp: number;
  waypoint: GeoPos | null;
  landingStripId: number | null;
  isLanded: boolean;
  refueling: boolean;
  primaryAamName: string;
  selectedAamType?: MissileType;
  selectedGroundWeapon?: MissileType;
  groundAmmo?: number;
  maxGroundAmmo?: number;
  visibleToPlayer: boolean;
}

export interface HelicopterEntity {
  id: number;
  faction: Faction;
  name: string;
  heliType: HelicopterType;
  lat: number;
  lng: number;
  dirX: number;
  dirY: number;
  cruiseSpeedKmS: number;
  altitudeM: number;
  rcsM2: number;
  fuel: number;
  maxFuel: number;
  missiles: number;
  maxMissiles: number;
  selectedGroundWeapon?: MissileType;
  groundAmmo?: number;
  maxGroundAmmo?: number;
  flares: number;
  maxFlares: number;
  flareTimer: number;
  hp: number;
  maxHp: number;
  waypoint: GeoPos | null;
  landingStripId: number | null;
  isLanded: boolean;
  refueling: boolean;
  fireCooldown: number;
  lastShotTarget: GeoPos | null;
  shotFlashTimer: number;
  visibleToPlayer: boolean;
}

export interface HimarsEntity {
  id: number;
  faction: Faction;
  name: string;
  lat: number;
  lng: number;
  dirX: number;
  dirY: number;
  speedKmS: number;
  hp: number;
  maxHp: number;
  mode: 'ATACMS' | 'GMLRS_ER';
  ammo: number;
  maxAmmo: number;
  reloadTimer: number;
  fireCooldown: number;
  roadPath: GeoPos[];
  pathIndex: number;
  targetPos: GeoPos | null;
  visibleToPlayer: boolean;
}

export interface GuidedMissileEntity {
  id: number;
  faction: Faction;
  name?: string;
  missileType?: MissileType;
  lat: number;
  lng: number;
  dirX: number;
  dirY: number;
  speedKmS: number;
  turnRate: number;
  fuelLeft: number;
  altitudeM?: number;
  damage?: number;
  isAntiRadiation: boolean;
  targetPos: GeoPos;
  lockedTargetId: number | null;
  lockedTargetType: 'drone' | 'jet' | 'heli' | 'radar' | 'building' | null;
  visibleToPlayer: boolean;
}

export interface EwStationEntity {
  id: number;
  faction: Faction;
  lat: number;
  lng: number;
  radiusKm: number;
  hp: number;
  maxHp: number;
  visibleToPlayer: boolean;
}

export interface MobileAaEntity {
  id: number;
  faction: Faction;
  name: string;
  aaType: MobileAaType;
  lat: number;
  lng: number;
  dirX?: number;
  dirY?: number;
  speedKmS?: number;
  opticRangeKm: number;
  radarRangeKm?: number;
  radarActive?: boolean;
  isDeployed?: boolean;
  radarScanAngle?: number;
  hp: number;
  maxHp: number;
  ammo?: number;
  maxAmmo?: number;
  missileName?: string;
  reloadTimer?: number;
  reloadDuration?: number;
  fireCooldown: number;
  lastShotTarget: GeoPos | null;
  shotFlashTimer: number;
  roadPath?: GeoPos[];
  pathIndex?: number;
  waypoint?: GeoPos | null;
  visibleToPlayer: boolean;
}

export interface BuildingEntity {
  id: number;
  faction: Faction;
  kind: BuildingKind;
  lat: number;
  lng: number;
  hp: number;
  maxHp: number;
  isPowered: boolean;
  powerRadiusKm: number;
  prodTimer: number;
  prodInterval: number;
  droneStock?: Partial<Record<DroneType, number>>;
  droneBuildType?: DroneType | null;
  droneBuildTimer?: number;
  droneBuildDuration?: number;
  droneTargetBuildingId?: number | null;
  ordnanceStock?: Partial<Record<MissileType, number>>;
  ordnanceBuildType?: MissileType | null;
  ordnanceBuildTimer?: number;
  ordnanceBuildDuration?: number;
  visibleToPlayer: boolean;
}

export interface SupplyTruckEntity {
  id: number;
  faction: Faction;
  lat: number;
  lng: number;
  dirX: number;
  dirY: number;
  speedKmS: number;
  cargoAmmo: number;
  targetDepotId: number;
  roadPath: GeoPos[];
  pathIndex: number;
  roadReady: boolean;
  hp: number;
  visibleToPlayer: boolean;
}

export interface TacticalParticle {
  active: boolean;
  lat: number;
  lng: number;
  vxKmS: number;
  vyKmS: number;
  size: number;
  endSize: number;
  life: number;
  maxLife: number;
  color: string;
  alpha: number;
  kind: 'ring' | 'spark' | 'smoke';
}

export interface SelectedJetSummary {
  id: number;
  name: string;
  faction: Faction;
  fuelPct: number;
  missiles: number;
  flares: number;
  heavyWeaponName?: string;
  heavyWeaponCount?: number;
  primaryAamName: string;
  selectedAamType: MissileType;
  selectedGroundWeapon: MissileType;
  groundAmmo: number;
  maxGroundAmmo: number;
  afterburner: boolean;
  altitudeM: number;
  isLanded: boolean;
}

export interface SelectedHelicopterSummary {
  id: number;
  name: string;
  faction: Faction;
  fuelPct: number;
  missiles: number;
  selectedGroundWeapon: MissileType;
  groundAmmo: number;
  maxGroundAmmo: number;
  flares: number;
  altitudeM: number;
  isLanded: boolean;
  hpPct: number;
}

export interface SelectedSamSummary {
  id: number;
  name: string;
  faction: Faction;
  samType: SamType;
  missiles: number;
  maxMissiles: number;
  rangeKm: number;
  hasRadarLock: boolean;
  radarName: string | null;
  hpPct: number;
}

export interface SelectedHimarsSummary {
  id: number;
  name: string;
  faction: Faction;
  mode: 'ATACMS' | 'GMLRS_ER';
  ammo: number;
  maxAmmo: number;
  reloadTimer: number;
}

export interface SelectedMaaSummary {
  id: number;
  name: string;
  faction: Faction;
  aaType: MobileAaType;
  hp: number;
  maxHp: number;
  opticRangeKm: number;
  ammo: number;
  maxAmmo: number;
  missileName: string | null;
  reloadTimer: number;
  hasRadar?: boolean;
  radarActive?: boolean;
  radarRangeKm?: number;
  isDeployed?: boolean;
}

export interface SelectedRadarSummary {
  id: number;
  name: string;
  faction: Faction;
  radarActive: boolean;
  isDeployed: boolean;
  baseRangeKm: number;
  scanAltitudeM: number;
}

export interface SelectedDeployPostSummary {
  id: number;
  faction: Faction;
  hp: number;
  maxHp: number;
  stingerReserve: number;
  iglaReserve: number;
}

export interface SelectedAirstripSummary {
  id: number;
  faction: Faction;
  hp: number;
  maxHp: number;
  stock: Partial<Record<DroneType, number>>;
  selectedDroneType: DroneType | null;
  pendingTarget: GeoPos | null;
  pendingWaypointsCount: number;
  launchCount: number;
  ordnanceStock: Partial<Record<MissileType, number>>;
  ordnanceBuildType: MissileType | null;
  ordnanceProgressPct: number;
}

export interface SelectedDroneFactorySummary {
  id: number;
  faction: Faction;
  hp: number;
  maxHp: number;
  buildingDroneType: DroneType | null;
  progressPct: number;
  airstripsCount: number;
  depotsCount: number;
}

export interface SelectedDroneTruckSummary {
  id: number;
  faction: Faction;
  hp: number;
  maxHp: number;
  inDepotRange: boolean;
  stock: Partial<Record<DroneType, number>>;
  selectedDroneType: DroneType | null;
  pendingTarget: GeoPos | null;
  pendingWaypointsCount: number;
  launchCount: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  playerFaction: Faction;
  gameMode: GameMode;
  sandboxFaction: Faction;
  budget: number;
  ammo: number;
  stingerReserve: number;
  iglaReserve: number;
  energyNet: number;
  energyGenerated: number;
  energyConsumed: number;
  timeScale: number;
  fogOfWarEnabled: boolean;
  scanAltitudeM: number;
  activeTool: BuildTool;
  pendingWaypointsCount: number;
  selectedJetType: JetType;
  selectedHelicopterType: HelicopterType;
  selectedSamType: SamType;
  selectedRadarType: RadarType;
  selectedMaaType: MobileAaType;
  pendingStrikeMissile: MissileType | null;
  selectedJet: SelectedJetSummary | null;
  selectedHelicopter: SelectedHelicopterSummary | null;
  selectedRadar: SelectedRadarSummary | null;
  selectedSam: SelectedSamSummary | null;
  selectedHimars: SelectedHimarsSummary | null;
  selectedMaa: SelectedMaaSummary | null;
  selectedDeployPost: SelectedDeployPostSummary | null;
  selectedAirstrip: SelectedAirstripSummary | null;
  selectedDroneFactory: SelectedDroneFactorySummary | null;
  selectedDroneTruck: SelectedDroneTruckSummary | null;
  selectedBuildingKind?: BuildingKind | null;
  selectedBuildingHp?: { id: number; hp: number; maxHp: number; name: string } | null;
  selectedUnitsCount?: number;
  playerBuildingsCount: number;
  enemyBuildingsVisibleCount: number;
  enemyTotalCoreBuildings: number;
  dronesInAir: number;
  jetsInAir: number;
  helicoptersInAir: number;
  matchElapsedSec: number;
  dronesIntercepted: number;
  enemyTargetsDestroyed: number;
  statusToast: string | null;
}
