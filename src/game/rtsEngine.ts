import { tacticalAudio } from './audio';
import {
  buildRadarPolygonGeo,
  COUNTRY_LABEL_ANCHORS,
  geoDeltaKm,
  geoDistKm,
  getCountryLabel,
  getNonParticipatingCountryAt,
  getTerritoryAt,
  isTerritoryBuildableForFaction,
  moveGeoByKm,
  NON_PARTICIPATING_COUNTRIES,
  pointInGeoPolygon,
  POLY_AZOV_SEA,
  POLY_BLACK_SEA,
  POLY_SEVEN_COUNTRIES_UNION,
  THEATER_BOUNDS,
  THEATER_COUNTRIES,
} from './geoTheater';
import { computeRoadRoute, getCachedRoadRoute } from './roadRouting';
import {
  BuildTool,
  BuildingEntity,
  BuildingKind,
  DroneDestinationKind,
  DroneEntity,
  DroneTruckEntity,
  DroneType,
  EwStationEntity,
  Faction,
  FighterJetEntity,
  GameMode,
  GamePhase,
  GeoPos,
  GuidedMissileEntity,
  HelicopterEntity,
  HelicopterType,
  HimarsEntity,
  HudSnapshot,
  JetType,
  MissileType,
  MobileAaEntity,
  MobileAaType,
  RadarStationEntity,
  RadarType,
  RoadDroneEntity,
  SamBatteryEntity,
  SamType,
  SupplyTruckEntity,
  TacticalParticle,
} from './types';
import {
  BUILDINGS_CATALOG,
  DEPOT_SUPPLY_RADIUS_KM,
  DRONE_TYPES_CATALOG,
  MISSILES_CATALOG,
  RADARS_CATALOG,
  SAMS_CATALOG,
  UNITS_CATALOG,
  getAirstripOrdnanceForFaction,
  getJetCompatibleAams,
  getJetCompatibleGroundWeapons,
  getMaaCatalogKey,
} from './unitsConfig';

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function rotateToward(
  dx: number,
  dy: number,
  tx: number,
  ty: number,
  maxDeltaRad: number
): { x: number; y: number } {
  const curAng = Math.atan2(dy, dx);
  const tgtAng = Math.atan2(ty, tx);
  let diff = ((tgtAng - curAng + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  const nextAng = curAng + clamp(diff, -maxDeltaRad, maxDeltaRad);
  return { x: Math.cos(nextAng), y: Math.sin(nextAng) };
}

export class RtsEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHudChange: (snapshot: HudSnapshot) => void;
  private onCameraRequest?: (center: GeoPos, zoom?: number) => void;

  private projection: google.maps.MapCanvasProjection | null = null;
  private mapInstance: google.maps.Map | null = null;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private elapsedReal = 0;
  private matchElapsedSec = 0;
  private hudSyncTimer = 0;

  private phase: GamePhase = 'TITLE_MENU';
  private playerFaction: Faction = 'UA';
  private gameMode: GameMode = 'PVE';
  private sandboxFaction: Faction = 'UA';
  private timeScale = 1;
  private fogOfWarEnabled = true;
  private scanAltitudeM = 120;
  private activeTool: BuildTool = 'SELECT';

  private viewW = 1280;
  private viewH = 720;
  private dpr = 1;

  // Economy per faction
  private budgets: Record<Faction, number> = { UA: 6500, RU: 6500 };
  private ammos: Record<Faction, number> = { UA: 600, RU: 600 };
  private manpadsStock: Record<Faction, { STINGER: number; IGLA: number }> = {
    UA: { STINGER: 6, IGLA: 0 },
    RU: { STINGER: 0, IGLA: 6 },
  };
  private incomeTimer = 0;

  // AI timers
  private aiDecisionTimer = 2.0;
  private aiStrikeTimer = 14.0;

  // Stats
  private dronesIntercepted = 0;
  private enemyTargetsDestroyed = 0;
  private statusToast: string | null = null;
  private statusToastTimer = 0;

  // Entities
  private nextId = 1;
  private radars: RadarStationEntity[] = [];
  private samBatteries: SamBatteryEntity[] = [];
  private drones: DroneEntity[] = [];
  private roadDrones: RoadDroneEntity[] = [];
  private jets: FighterJetEntity[] = [];
  private helicopters: HelicopterEntity[] = [];
  private himarsVehicles: HimarsEntity[] = [];
  private missiles: GuidedMissileEntity[] = [];
  private ewStations: EwStationEntity[] = [];
  private mobileAas: MobileAaEntity[] = [];
  private buildings: BuildingEntity[] = [];
  private trucks: SupplyTruckEntity[] = [];
  private droneTrucks: DroneTruckEntity[] = [];
  private particles: TacticalParticle[] = [];

  // Selection & Planning
  private selectedJetId: number | null = null;
  private selectedHelicopterId: number | null = null;
  private selectedRadarId: number | null = null;
  private selectedSamId: number | null = null;
  private selectedHimarsId: number | null = null;
  private selectedAirstripId: number | null = null;
  private selectedDroneFactoryId: number | null = null;
  private selectedDeployPostId: number | null = null;
  private selectedTruckId: number | null = null;
  private selectedEwId: number | null = null;
  private selectedMaaId: number | null = null;
  private selectedDepotId: number | null = null;
  private selectedSubstationId: number | null = null;
  private selectedMobileUnits: {
    kind: 'JET' | 'HELI' | 'HIMARS' | 'MAA' | 'TRUCK';
    id: number;
  }[] = [];
  private showAllRadarsOfType = false;
  private showAllSamBatteries = false;
  private showAllEwOfType = false;
  private showAllMaaOfType = false;
  private showAllAirstrips = false;
  private showAllDroneFactories = false;
  private showAllDepots = false;
  private showAllSubstations = false;
  private showAllTrucks = false;
  private showAllJets = false;
  private showAllHelicopters = false;
  private showAllHimars = false;
  private airstripDroneType: DroneType | null = null;
  private airstripTargetPos: GeoPos | null = null;
  private truckDroneType: DroneType | null = null;
  private truckTargetPos: GeoPos | null = null;
  private pendingWaypoints: GeoPos[] = [];
  private selectedJetType: JetType = 'F_16';
  private selectedHelicopterType: HelicopterType = 'MI_24';
  private selectedSamType: SamType = 'PATRIOT';
  private selectedRadarType: RadarType = 'PATRIOT_RADAR';
  private selectedMaaType: MobileAaType = 'GEPARD';
  private pendingStrikeMissile: MissileType | null = null;
  private pendingStrikeSourcePos: GeoPos | null = null;

  // Input state
  private heldKeys = new Set<string>();
  private mouseGeo: GeoPos = { lat: 51.0, lng: 28.5 };
  private burgundyHatchPattern: CanvasPattern | null = null;
  private hatchCanvas: HTMLCanvasElement | null = null;
  private hatchCtx: CanvasRenderingContext2D | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    onHudChange: (snapshot: HudSnapshot) => void,
    onCameraRequest?: (center: GeoPos, zoom?: number) => void
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D context unavailable');
    this.ctx = context;
    this.onHudChange = onHudChange;
    this.onCameraRequest = onCameraRequest;

    this.particles = Array.from({ length: 240 }, () => ({
      active: false,
      lat: 50,
      lng: 30,
      vxKmS: 0,
      vyKmS: 0,
      size: 4,
      endSize: 0,
      life: 0,
      maxLife: 0.4,
      color: '#F59E0B',
      alpha: 1,
      kind: 'spark',
    }));

    this.seedTitleShowcase();
    this.handleResize();
    this.bindWindowEvents();
    this.emitHud(true);
    this.startLoop();
  }

  public setMapBindings(
    map: google.maps.Map | null,
    projection: google.maps.MapCanvasProjection | null
  ): void {
    this.mapInstance = map;
    this.projection = projection;
    this.render();
  }

  public setProjection(projection: google.maps.MapCanvasProjection | null): void {
    this.projection = projection;
    this.render();
  }

  public getMapInstance(): google.maps.Map | null {
    return this.mapInstance;
  }

  public containerPixelToGeo(x: number, y: number): GeoPos | null {
    if (!this.projection) return null;
    const pt = this.projection.fromContainerPixelToLatLng(
      new google.maps.Point(x, y)
    );
    if (!pt) return null;
    return { lat: pt.lat(), lng: pt.lng() };
  }

  private seedTitleShowcase(): void {
    this.clearEntities();
    // Showcase separated Radars + SAMs & patrols across Poland, Baltics, Belarus, Ukraine, Russia
    this.spawnRadar(50.48, 30.55, 'UA', 'PATRIOT_RADAR');
    this.spawnSamBattery(50.42, 30.68, 'UA', 'PATRIOT');
    this.spawnRadar(52.23, 21.02, 'UA', 'S300_RADAR_UA');
    this.spawnSamBattery(52.18, 21.15, 'UA', 'S300_UA');
    this.spawnRadar(54.68, 25.28, 'UA', 'PATRIOT_RADAR');
    this.spawnRadar(53.9, 27.56, 'RU', 'S300_RADAR_RU');
    this.spawnSamBattery(53.84, 27.7, 'RU', 'S300_RU');
    this.spawnRadar(55.75, 37.62, 'RU', 'S400_RADAR');
    this.spawnSamBattery(55.68, 37.76, 'RU', 'S400');
    this.spawnRadar(51.67, 39.18, 'RU', 'S400_RADAR');

    this.spawnBuilding(50.3, 29.8, 'UA', 'SUBSTATION');
    this.spawnBuilding(51.7, 38.6, 'RU', 'SUBSTATION');
    this.spawnJet(50.2, 28.4, 'UA', 'F_16');
    this.spawnJet(51.5, 37.2, 'RU', 'SU_30');
  }

  private clearEntities(): void {
    this.radars = [];
    this.samBatteries = [];
    this.drones = [];
    this.roadDrones = [];
    this.jets = [];
    this.helicopters = [];
    this.himarsVehicles = [];
    this.missiles = [];
    this.ewStations = [];
    this.mobileAas = [];
    this.buildings = [];
    this.trucks = [];
    this.droneTrucks = [];
    for (const p of this.particles) p.active = false;
    this.selectedJetId = null;
    this.selectedHelicopterId = null;
    this.selectedRadarId = null;
    this.selectedSamId = null;
    this.selectedHimarsId = null;
    this.selectedEwId = null;
    this.selectedMaaId = null;
    this.selectedDepotId = null;
    this.selectedSubstationId = null;
    this.selectedAirstripId = null;
    this.selectedDroneFactoryId = null;
    this.selectedDeployPostId = null;
    this.selectedTruckId = null;
    this.showAllRadarsOfType = false;
    this.showAllSamBatteries = false;
    this.showAllEwOfType = false;
    this.showAllMaaOfType = false;
    this.showAllAirstrips = false;
    this.showAllDroneFactories = false;
    this.showAllDepots = false;
    this.showAllSubstations = false;
    this.showAllTrucks = false;
    this.showAllJets = false;
    this.showAllHelicopters = false;
    this.showAllHimars = false;
    this.airstripDroneType = null;
    this.airstripTargetPos = null;
    this.truckDroneType = null;
    this.truckTargetPos = null;
    this.pendingWaypoints = [];
  }

  private bindWindowEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
  }

  private handleResize = (): void => {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewW = window.innerWidth;
    this.viewH = window.innerHeight;
    this.canvas.width = Math.floor(this.viewW * this.dpr);
    this.canvas.height = Math.floor(this.viewH * this.dpr);
    this.canvas.style.width = `${this.viewW}px`;
    this.canvas.style.height = `${this.viewH}px`;
  };

  private handleBlur = (): void => {
    this.heldKeys.clear();
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(
        e.code
      )
    ) {
      e.preventDefault();
    }
    if (this.phase === 'PLAYING' || this.phase === 'PAUSED') {
      this.heldKeys.add(e.code);
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.heldKeys.delete(e.code);
  };

  // ==================== MAP INTERACTION HOOKS ====================
  public handleMapMouseMove(lat: number, lng: number): void {
    this.mouseGeo = { lat, lng };
  }

  public handleMapClick(lat: number, lng: number, shiftKey: boolean): void {
    if (this.phase !== 'PLAYING') return;
    this.mouseGeo = { lat, lng };
    this.handleLeftClick(lat, lng, shiftKey);
  }

  public handleMapDoubleClick(lat: number, lng: number): void {
    if (this.phase !== 'PLAYING') return;
    this.mouseGeo = { lat, lng };
    const clickPos = { lat, lng };
    const hitKm = this.resolveClickHitRadiusKm();
    const buildingHitKm = Math.max(hitKm, 18);
    const alliedFaction =
      this.gameMode === 'SANDBOX' ? this.sandboxFaction : this.playerFaction;

    // 1. РЛС обнаружения (только союзные)
    const clickedRadar = this.radars.find(
      (r) =>
        r.faction === alliedFaction &&
        r.visibleToPlayer &&
        geoDistKm(clickPos, r) < hitKm
    );
    if (clickedRadar) {
      this.showAllRadarsOfType = !this.showAllRadarsOfType;
      this.selectedRadarId = null;
      tacticalAudio.playUiClick();
      this.showToast(
        this.showAllRadarsOfType
          ? 'Показаны зоны всех союзных РЛС'
          : 'Скрыты зоны РЛС'
      );
      this.emitHud(true);
      return;
    }

    // 1b. ЗРК ПУ / Батареи (только союзные)
    const clickedSam = this.samBatteries.find(
      (s) =>
        s.faction === alliedFaction &&
        s.visibleToPlayer &&
        geoDistKm(clickPos, s) < hitKm
    );
    if (clickedSam) {
      this.showAllSamBatteries = !this.showAllSamBatteries;
      this.selectedSamId = null;
      tacticalAudio.playUiClick();
      this.showToast(
        this.showAllSamBatteries
          ? 'Показаны радиусы всех союзных ЗРК ПУ'
          : 'Скрыты радиусы ЗРК ПУ'
      );
      this.emitHud(true);
      return;
    }

    // 2. ПВО: ЗСУ / Мобильные ЗРК / МВГ (только союзные)
    const clickedMaa = this.mobileAas.find(
      (m) =>
        m.faction === alliedFaction &&
        m.visibleToPlayer &&
        geoDistKm(clickPos, m) < hitKm
    );
    if (clickedMaa) {
      this.showAllMaaOfType = !this.showAllMaaOfType;
      this.selectedMaaId = null;
      tacticalAudio.playUiClick();
      this.showToast(
        this.showAllMaaOfType
          ? 'Показаны радиусы всех союзных ЗСУ и МВГ'
          : 'Скрыты радиусы ЗСУ и МВГ'
      );
      this.emitHud(true);
      return;
    }

    // 3. РЭБ (только союзные)
    const clickedEw = this.ewStations.find(
      (ew) =>
        ew.faction === alliedFaction &&
        ew.visibleToPlayer &&
        geoDistKm(clickPos, ew) < hitKm
    );
    if (clickedEw) {
      this.showAllEwOfType = !this.showAllEwOfType;
      this.selectedEwId = null;
      tacticalAudio.playUiClick();
      this.showToast(
        this.showAllEwOfType
          ? 'Показаны радиусы всех союзных станций РЭБ'
          : 'Скрыты радиусы станций РЭБ'
      );
      this.emitHud(true);
      return;
    }

    // 4. Постройки (только союзные)
    const clickedBuilding = this.buildings.find(
      (b) =>
        b.faction === alliedFaction &&
        b.visibleToPlayer &&
        geoDistKm(clickPos, b) < buildingHitKm
    );
    if (clickedBuilding) {
      if (clickedBuilding.kind === 'AIRSTRIP') {
        this.showAllAirstrips = !this.showAllAirstrips;
        this.selectedAirstripId = null;
        tacticalAudio.playUiClick();
        this.showToast(
          this.showAllAirstrips
            ? 'Выделены все союзные аэродромы / ВПП'
            : 'Снято выделение аэродромов'
        );
      } else if (clickedBuilding.kind === 'DRONE_FACTORY') {
        this.showAllDroneFactories = !this.showAllDroneFactories;
        this.selectedDroneFactoryId = null;
        tacticalAudio.playUiClick();
        this.showToast(
          this.showAllDroneFactories
            ? 'Выделены все союзные дроновые заводы'
            : 'Снято выделение дроновых заводов'
        );
      } else if (clickedBuilding.kind === 'DEPOT') {
        this.showAllDepots = !this.showAllDepots;
        this.selectedDepotId = null;
        tacticalAudio.playUiClick();
        this.showToast(
          this.showAllDepots
            ? 'Показаны радиусы всех союзных тыловых складов'
            : 'Скрыты радиусы тыловых складов'
        );
      } else if (clickedBuilding.kind === 'SUBSTATION') {
        this.showAllSubstations = !this.showAllSubstations;
        this.selectedSubstationId = null;
        tacticalAudio.playUiClick();
        this.showToast(
          this.showAllSubstations
            ? 'Показаны радиусы всех союзных подстанций'
            : 'Скрыты радиусы подстанций'
        );
      }
      this.emitHud(true);
      return;
    }

    // 5. Арсенал: Фуры БПЛА (только союзные)
    const clickedTruck = this.droneTrucks.find(
      (t) =>
        t.faction === alliedFaction &&
        t.visibleToPlayer &&
        geoDistKm(clickPos, t) < Math.max(hitKm, 16)
    );
    if (clickedTruck) {
      this.showAllTrucks = !this.showAllTrucks;
      this.selectedTruckId = null;
      tacticalAudio.playUiClick();
      this.showToast(
        this.showAllTrucks
          ? 'Выделены все союзные фуры БПЛА'
          : 'Снято выделение фур'
      );
      this.emitHud(true);
      return;
    }

    // 6. Арсенал: Самолеты (только союзные)
    const clickedJet = this.jets.find(
      (j) =>
        j.faction === alliedFaction &&
        j.visibleToPlayer &&
        geoDistKm(clickPos, j) < hitKm
    );
    if (clickedJet) {
      this.showAllJets = !this.showAllJets;
      this.selectedJetId = null;
      tacticalAudio.playUiClick();
      this.showToast(
        this.showAllJets
          ? 'Выделены все союзные самолеты'
          : 'Снято выделение самолетов'
      );
      this.emitHud(true);
      return;
    }

    // 6b. Вертолеты (только союзные)
    const clickedHeli = this.helicopters.find(
      (h) =>
        h.faction === alliedFaction &&
        h.visibleToPlayer &&
        geoDistKm(clickPos, h) < hitKm
    );
    if (clickedHeli) {
      this.showAllHelicopters = !this.showAllHelicopters;
      this.selectedHelicopterId = null;
      tacticalAudio.playUiClick();
      this.showToast(
        this.showAllHelicopters
          ? 'Выделены все союзные вертолеты'
          : 'Снято выделение вертолетов'
      );
      this.emitHud(true);
      return;
    }

    // 6c. HIMARS / Искандер (только союзные)
    const clickedHimars = this.himarsVehicles.find(
      (h) =>
        h.faction === alliedFaction &&
        h.visibleToPlayer &&
        geoDistKm(clickPos, h) < Math.max(hitKm, 16)
    );
    if (clickedHimars) {
      this.showAllHimars = !this.showAllHimars;
      this.selectedHimarsId = null;
      tacticalAudio.playUiClick();
      this.showToast(
        this.showAllHimars
          ? 'Показаны радиусы всех союзных РСЗО / ОТРК'
          : 'Скрыты радиусы РСЗО / ОТРК'
      );
      this.emitHud(true);
      return;
    }

    // 7. Вражеские объекты — не выделяются
    const clickedEnemy =
      this.radars.some((r) => r.faction !== alliedFaction && r.visibleToPlayer && geoDistKm(clickPos, r) < hitKm) ||
      this.samBatteries.some((s) => s.faction !== alliedFaction && s.visibleToPlayer && geoDistKm(clickPos, s) < hitKm) ||
      this.mobileAas.some((m) => m.faction !== alliedFaction && m.visibleToPlayer && geoDistKm(clickPos, m) < hitKm) ||
      this.ewStations.some((ew) => ew.faction !== alliedFaction && ew.visibleToPlayer && geoDistKm(clickPos, ew) < hitKm) ||
      this.buildings.some((b) => b.faction !== alliedFaction && b.visibleToPlayer && geoDistKm(clickPos, b) < buildingHitKm) ||
      this.droneTrucks.some((t) => t.faction !== alliedFaction && t.visibleToPlayer && geoDistKm(clickPos, t) < Math.max(hitKm, 16)) ||
      this.himarsVehicles.some((h) => h.faction !== alliedFaction && h.visibleToPlayer && geoDistKm(clickPos, h) < Math.max(hitKm, 16)) ||
      this.helicopters.some((h) => h.faction !== alliedFaction && h.visibleToPlayer && geoDistKm(clickPos, h) < hitKm) ||
      this.jets.some((j) => j.faction !== alliedFaction && j.visibleToPlayer && geoDistKm(clickPos, j) < hitKm);

    if (clickedEnemy) {
      this.showToast('Вражеский объект — выделение недоступно');
      return;
    }
  }

  public handleMapRightClick(lat: number, lng: number): void {
    if (this.phase !== 'PLAYING') return;
    this.mouseGeo = { lat, lng };
    const jet = this.getSelectedJet();
    const heli = this.getSelectedHelicopter();
    if (jet && (jet.faction === this.playerFaction || this.gameMode === 'SANDBOX')) {
      const clickPos = { lat, lng };
      let targetStrip: BuildingEntity | null = null;
      let bestStripDist = 32;
      for (const b of this.buildings) {
        if (b.kind === 'AIRSTRIP' && b.faction === jet.faction) {
          const d = geoDistKm(b, clickPos);
          if (d <= bestStripDist) {
            bestStripDist = d;
            targetStrip = b;
          }
        }
      }

      if (targetStrip) {
        jet.landingStripId = targetStrip.id;
        jet.waypoint = { lat: targetStrip.lat, lng: targetStrip.lng };
        jet.afterburner = false;
        if (geoDistKm(jet, targetStrip) < 10) {
          jet.isLanded = true;
          jet.lat = targetStrip.lat;
          jet.lng = targetStrip.lng;
          jet.altitudeM = 0;
          this.showToast(`${jet.name} совершил посадку на ВПП`);
        } else {
          jet.isLanded = false;
          this.showToast(`${jet.name} заходит на посадку на ВПП`);
        }
      } else {
        jet.landingStripId = null;
        if (jet.isLanded) {
          jet.isLanded = false;
          jet.altitudeM = 5000;
        }
        jet.waypoint = {
          lat: clamp(lat, THEATER_BOUNDS.minLat, THEATER_BOUNDS.maxLat),
          lng: clamp(lng, THEATER_BOUNDS.minLng, THEATER_BOUNDS.maxLng),
        };
      }
      tacticalAudio.playUiClick();
      this.emitHud(true);
    } else if (heli && (heli.faction === this.playerFaction || this.gameMode === 'SANDBOX')) {
      const clickPos = { lat, lng };
      let targetStrip: BuildingEntity | null = null;
      let bestStripDist = 28;
      for (const b of this.buildings) {
        if (b.kind === 'AIRSTRIP' && b.faction === heli.faction) {
          const d = geoDistKm(b, clickPos);
          if (d <= bestStripDist) {
            bestStripDist = d;
            targetStrip = b;
          }
        }
      }

      if (targetStrip) {
        heli.landingStripId = targetStrip.id;
        heli.waypoint = { lat: targetStrip.lat, lng: targetStrip.lng };
        if (geoDistKm(heli, targetStrip) < 8) {
          heli.isLanded = true;
          heli.lat = targetStrip.lat;
          heli.lng = targetStrip.lng;
          heli.altitudeM = 0;
          this.showToast(`${heli.name} совершил посадку на ВПП`);
        } else {
          heli.isLanded = false;
          this.showToast(`${heli.name} возвращается на ВПП`);
        }
      } else {
        heli.landingStripId = null;
        if (heli.isLanded) {
          heli.isLanded = false;
          heli.altitudeM = 160;
        }
        heli.waypoint = {
          lat: clamp(lat, THEATER_BOUNDS.minLat, THEATER_BOUNDS.maxLat),
          lng: clamp(lng, THEATER_BOUNDS.minLng, THEATER_BOUNDS.maxLng),
        };
      }
      tacticalAudio.playUiClick();
      this.emitHud(true);
    } else if (this.selectedHimarsId !== null) {
      const himars = this.himarsVehicles.find(
        (h) =>
          h.id === this.selectedHimarsId &&
          (h.faction === this.playerFaction || this.gameMode === 'SANDBOX')
      );
      if (himars) {
        const terr = getTerritoryAt(lat, lng);
        if (terr === 'SEA' || terr === 'OTHER') {
          this.showToast('Установка перемещается только по суше ТВД');
          return;
        }
        const dest: GeoPos = {
          lat: clamp(lat, THEATER_BOUNDS.minLat, THEATER_BOUNDS.maxLat),
          lng: clamp(lng, THEATER_BOUNDS.minLng, THEATER_BOUNDS.maxLng),
        };
        himars.roadPath = [{ lat: himars.lat, lng: himars.lng }, dest];
        himars.pathIndex = 1;
        tacticalAudio.playUiClick();
        this.showToast(`${himars.name}: выдвижение на позицию`);
        this.emitHud(true);
        computeRoadRoute({ lat: himars.lat, lng: himars.lng }, dest).then((pts) => {
          if (pts.length >= 2 && this.himarsVehicles.includes(himars)) {
            himars.roadPath = pts;
            himars.pathIndex = 1;
          }
        });
      }
    } else if (this.selectedMaaId !== null) {
      const maa = this.mobileAas.find(
        (m) =>
          m.id === this.selectedMaaId &&
          (m.faction === this.playerFaction || this.gameMode === 'SANDBOX')
      );
      if (maa) {
        const terr = getTerritoryAt(lat, lng);
        if (terr === 'SEA' || terr === 'OTHER') {
          this.showToast('Техника ПВО перемещается только по суше ТВД');
          return;
        }
        const dest: GeoPos = {
          lat: clamp(lat, THEATER_BOUNDS.minLat, THEATER_BOUNDS.maxLat),
          lng: clamp(lng, THEATER_BOUNDS.minLng, THEATER_BOUNDS.maxLng),
        };
        maa.roadPath = [{ lat: maa.lat, lng: maa.lng }, dest];
        maa.pathIndex = 1;
        tacticalAudio.playUiClick();
        this.showToast(`${maa.name}: смена позиции`);
        this.emitHud(true);
        computeRoadRoute({ lat: maa.lat, lng: maa.lng }, dest).then((pts) => {
          if (pts.length >= 2 && this.mobileAas.includes(maa)) {
            maa.roadPath = pts;
            maa.pathIndex = 1;
          }
        });
      }
    } else if (this.selectedTruckId !== null) {
      const truck = this.droneTrucks.find(
        (t) =>
          t.id === this.selectedTruckId &&
          (t.faction === this.playerFaction || this.gameMode === 'SANDBOX')
      );
      if (truck) {
        const terr = getTerritoryAt(lat, lng);
        if (terr === 'SEA' || terr === 'OTHER') {
          this.showToast('Фура может ехать только по суше в пределах 7 стран ТВД');
          return;
        }
        const dest: GeoPos = {
          lat: clamp(lat, THEATER_BOUNDS.minLat, THEATER_BOUNDS.maxLat),
          lng: clamp(lng, THEATER_BOUNDS.minLng, THEATER_BOUNDS.maxLng),
        };
        truck.roadPath = [{ lat: truck.lat, lng: truck.lng }, dest];
        truck.pathIndex = 1;
        tacticalAudio.playUiClick();
        this.showToast('Фура выдвинулась по маршруту');
        this.emitHud(true);
        computeRoadRoute({ lat: truck.lat, lng: truck.lng }, dest).then((pts) => {
          if (pts.length >= 2 && this.droneTrucks.includes(truck)) {
            truck.roadPath = pts;
            truck.pathIndex = 1;
          }
        });
      }
    } else if (
      this.airstripTargetPos ||
      this.airstripDroneType ||
      this.truckTargetPos ||
      this.truckDroneType ||
      this.pendingStrikeMissile
    ) {
      this.airstripTargetPos = null;
      this.airstripDroneType = null;
      this.truckTargetPos = null;
      this.truckDroneType = null;
      this.pendingStrikeMissile = null;
      this.pendingStrikeSourcePos = null;
      this.pendingWaypoints = [];
      tacticalAudio.playUiClick();
      this.emitHud(true);
    } else if (this.activeTool !== 'SELECT') {
      this.activeTool = 'SELECT';
      this.pendingWaypoints = [];
      this.emitHud(true);
    }
  }

  // ==================== PUBLIC CONTROLS ====================
  public startMatch(faction: Faction, mode: GameMode): void {
    this.playerFaction = faction;
    this.gameMode = mode;
    this.sandboxFaction = faction;
    this.phase = 'PLAYING';
    this.timeScale = 1;
    this.fogOfWarEnabled = mode === 'PVE';
    this.scanAltitudeM = 120;
    this.activeTool = 'SELECT';
    this.matchElapsedSec = 0;
    this.dronesIntercepted = 0;
    this.enemyTargetsDestroyed = 0;
    this.budgets = { UA: 7500, RU: 7500 };
    this.ammos = { UA: 600, RU: 600 };
    this.manpadsStock = {
      UA: { STINGER: 6, IGLA: 0 },
      RU: { STINGER: 0, IGLA: 6 },
    };
    this.aiDecisionTimer = 2.5;
    this.aiStrikeTimer = 14.0;
    this.statusToast = null;
    this.heldKeys.clear();
    this.pendingStrikeMissile = null;
    this.pendingStrikeSourcePos = null;

    if (faction === 'UA') {
      this.selectedJetType = 'F_16';
      this.selectedHelicopterType = 'MI_24';
      this.selectedSamType = 'PATRIOT';
      this.selectedRadarType = 'PATRIOT_RADAR';
      this.selectedMaaType = 'GEPARD';
    } else {
      this.selectedJetType = 'SU_30';
      this.selectedHelicopterType = 'KA_52';
      this.selectedSamType = 'S400';
      this.selectedRadarType = 'S400_RADAR';
      this.selectedMaaType = 'PANTSIR_S1';
    }

    this.clearEntities();

    // Ukraine & Allied Theater starting forces (Kyiv + Lubny/Poltava)
    this.spawnBuilding(50.35, 29.85, 'UA', 'SUBSTATION');
    this.spawnBuilding(50.25, 29.05, 'UA', 'FACTORY');
    this.spawnBuilding(50.32, 30.18, 'UA', 'DRONE_FACTORY');
    this.spawnBuilding(50.42, 29.55, 'UA', 'DEPLOY_POST');
    const uaDepot = this.spawnBuilding(50.45, 30.52, 'UA', 'DEPOT');
    if (uaDepot.droneStock) {
      uaDepot.droneStock.FP_1 = 5;
    }
    this.spawnDroneTruck(50.38, 30.68, 'UA');
    const uaAirstrip = this.spawnBuilding(49.98, 32.98, 'UA', 'AIRSTRIP');
    if (uaAirstrip.droneStock) {
      uaAirstrip.droneStock.LIUTYI = 5;
      uaAirstrip.droneStock.P1SUN = 4;
    }
    const uaRadar = this.spawnRadar(50.55, 30.95, 'UA', 'PATRIOT_RADAR');
    this.spawnSamBattery(50.5, 31.12, 'UA', 'PATRIOT');
    this.spawnRadar(49.45, 34.4, 'UA', 'S300_RADAR_UA');
    this.spawnSamBattery(49.4, 34.55, 'UA', 'S300_UA');
    this.spawnEw(50.15, 32.1, 'UA');
    this.spawnMobileAa(50.7, 30.2, 'UA', 'GEPARD');
    this.spawnMobileAa(50.52, 30.35, 'UA', 'P1SUN_PICKUP');
    this.spawnJet(50.1, 31.3, 'UA', 'F_16');
    this.spawnHelicopter(50.0, 32.85, 'UA', 'MI_24');

    // Russia & Belarus Theater starting forces (Kursk/Voronezh/Belgorod + Minsk)
    this.spawnBuilding(51.65, 39.15, 'RU', 'SUBSTATION');
    this.spawnBuilding(52.1, 39.65, 'RU', 'FACTORY');
    this.spawnBuilding(51.58, 39.05, 'RU', 'DRONE_FACTORY');
    this.spawnBuilding(51.72, 38.45, 'RU', 'DEPLOY_POST');
    this.spawnBuilding(51.62, 37.85, 'RU', 'DEPOT');
    const ruAirstrip = this.spawnBuilding(51.1, 39.85, 'RU', 'AIRSTRIP');
    if (ruAirstrip.droneStock) {
      ruAirstrip.droneStock.STRIKE = 5;
      ruAirstrip.droneStock.SHAHED_136 = 5;
    }
    const ruRadar = this.spawnRadar(51.15, 36.65, 'RU', 'S400_RADAR');
    this.spawnSamBattery(51.1, 36.8, 'RU', 'S400');
    this.spawnRadar(53.9, 27.6, 'RU', 'S300_RADAR_RU');
    this.spawnSamBattery(53.85, 27.75, 'RU', 'S300_RU');
    this.spawnEw(50.75, 36.85, 'RU');
    this.spawnMobileAa(51.45, 36.25, 'RU', 'PANTSIR_S1');
    this.spawnMobileAa(51.32, 36.5, 'RU', 'ELKA_PICKUP');
    this.spawnJet(51.35, 38.25, 'RU', 'SU_30');
    this.spawnHelicopter(51.2, 39.7, 'RU', 'KA_52');

    if (faction === 'UA') {
      this.selectedJetId = null;
      this.selectedRadarId = uaRadar.id;
      this.onCameraRequest?.(
        mode === 'SANDBOX' ? { lat: 52.3, lng: 28.5 } : { lat: 50.6, lng: 31.5 },
        mode === 'SANDBOX' ? 5 : 6
      );
    } else {
      this.selectedJetId = null;
      this.selectedRadarId = ruRadar.id;
      this.onCameraRequest?.(
        mode === 'SANDBOX' ? { lat: 52.3, lng: 28.5 } : { lat: 51.3, lng: 36.5 },
        mode === 'SANDBOX' ? 5 : 6
      );
    }

    this.showToast(
      mode === 'SANDBOX'
        ? 'Режим песочницы · Открыты Польша, Литва, Латвия, Эстония, Беларусь, Украина и Россия'
        : 'Операция начата · Для пуска БПЛА нажмите ЛКМ на Аэродром / ВПП'
    );
    tacticalAudio.playBuild();
    this.emitHud(true);
  }

  public toggleSandboxFaction(): void {
    this.sandboxFaction = this.sandboxFaction === 'UA' ? 'RU' : 'UA';
    tacticalAudio.playUiClick();
    this.showToast(
      this.sandboxFaction === 'UA'
        ? 'Песочница: размещение за Синие силы (UA/Союз)'
        : 'Песочница: размещение за Красные силы (RU/BY)'
    );
    this.emitHud(true);
  }

  public togglePause(): void {
    if (this.phase === 'PLAYING') {
      this.phase = 'PAUSED';
      this.heldKeys.clear();
      this.emitHud(true);
    } else if (this.phase === 'PAUSED') {
      this.phase = 'PLAYING';
      this.lastTimestamp = performance.now();
      this.emitHud(true);
    }
  }

  public returnToTitle(): void {
    this.phase = 'TITLE_MENU';
    this.timeScale = 1;
    this.heldKeys.clear();
    this.seedTitleShowcase();
    this.onCameraRequest?.({ lat: 52.3, lng: 28.5 }, 5);
    this.emitHud(true);
  }

  public setTool(tool: BuildTool): void {
    this.activeTool = tool;
    if (tool !== 'SELECT') {
      this.selectedAirstripId = null;
      this.selectedDroneFactoryId = null;
      this.selectedDeployPostId = null;
      this.selectedTruckId = null;
      this.selectedSamId = null;
      this.selectedHimarsId = null;
      this.selectedHelicopterId = null;
      this.airstripDroneType = null;
      this.airstripTargetPos = null;
      this.truckDroneType = null;
      this.truckTargetPos = null;
      this.pendingStrikeMissile = null;
      this.pendingStrikeSourcePos = null;
      this.pendingWaypoints = [];
    }
    tacticalAudio.playUiClick();
    this.emitHud(true);
  }

  public setJetSubtype(type: JetType): void {
    this.selectedJetType = type;
    tacticalAudio.playUiClick();
    this.emitHud(true);
  }

  public setHelicopterSubtype(type: HelicopterType): void {
    this.selectedHelicopterType = type;
    tacticalAudio.playUiClick();
    this.emitHud(true);
  }

  public setSamSubtype(type: SamType): void {
    this.selectedSamType = type;
    tacticalAudio.playUiClick();
    this.emitHud(true);
  }

  public setRadarSubtype(type: RadarType): void {
    this.selectedRadarType = type;
    tacticalAudio.playUiClick();
    this.emitHud(true);
  }

  public setMaaSubtype(type: MobileAaType): void {
    this.selectedMaaType = type;
    tacticalAudio.playUiClick();
    this.emitHud(true);
  }

  public clearBuildingSelection(): void {
    this.selectedAirstripId = null;
    this.selectedDroneFactoryId = null;
    this.selectedDeployPostId = null;
    this.selectedTruckId = null;
    this.selectedEwId = null;
    this.selectedMaaId = null;
    this.selectedSamId = null;
    this.selectedHimarsId = null;
    this.selectedHelicopterId = null;
    this.selectedDepotId = null;
    this.selectedSubstationId = null;
    this.showAllRadarsOfType = false;
    this.showAllSamBatteries = false;
    this.showAllEwOfType = false;
    this.showAllMaaOfType = false;
    this.showAllAirstrips = false;
    this.showAllDroneFactories = false;
    this.showAllDepots = false;
    this.showAllSubstations = false;
    this.showAllTrucks = false;
    this.showAllJets = false;
    this.showAllHelicopters = false;
    this.showAllHimars = false;
    this.airstripDroneType = null;
    this.airstripTargetPos = null;
    this.truckDroneType = null;
    this.truckTargetPos = null;
    this.pendingStrikeMissile = null;
    this.pendingStrikeSourcePos = null;
    this.pendingWaypoints = [];
    this.emitHud(true);
  }

  public toggleHimarsMode(): void {
    if (this.selectedHimarsId === null) return;
    const h = this.himarsVehicles.find((x) => x.id === this.selectedHimarsId);
    if (!h) return;
    if (h.faction === 'RU') {
      this.showToast('Искандер-М использует баллистические ракеты 9М723');
      return;
    }
    h.mode = h.mode === 'ATACMS' ? 'GMLRS_ER' : 'ATACMS';
    h.maxAmmo = h.mode === 'ATACMS' ? 1 : 6;
    h.ammo = Math.min(h.ammo, h.maxAmmo);
    if (h.reloadTimer <= 0 && h.ammo === 0) h.reloadTimer = 10;
    tacticalAudio.playUiClick();
    this.showToast(
      h.mode === 'ATACMS'
        ? 'HIMARS: режим 1× ATACMS (баллистическая, до 300 км)'
        : 'HIMARS: режим 6× GMLRS-ER (залп, до 150 км)'
    );
    this.emitHud(true);
  }

  public armStrikeMissile(missileType: MissileType): void {
    if (this.pendingStrikeMissile === missileType) {
      this.pendingStrikeMissile = null;
      this.pendingStrikeSourcePos = null;
    } else {
      this.pendingStrikeMissile = missileType;
      if (this.selectedHimarsId !== null) {
        const h = this.himarsVehicles.find((x) => x.id === this.selectedHimarsId);
        if (h) this.pendingStrikeSourcePos = { lat: h.lat, lng: h.lng };
      } else if (this.selectedDeployPostId !== null) {
        const p = this.buildings.find((b) => b.id === this.selectedDeployPostId);
        if (p) this.pendingStrikeSourcePos = { lat: p.lat, lng: p.lng };
      } else {
        this.pendingStrikeSourcePos = null;
      }
      const spec = MISSILES_CATALOG[missileType];
      this.showToast(`Нажмите ЛКМ по цели на карте для пуска ${spec.name}`);
    }
    tacticalAudio.playUiClick();
    this.emitHud(true);
  }

  public produceManpadsBatch(type: 'STINGER' | 'IGLA'): void {
    const activePost =
      this.selectedDeployPostId !== null
        ? this.buildings.find((b) => b.id === this.selectedDeployPostId)
        : null;
    const f: Faction =
      activePost?.faction ??
      (this.gameMode === 'SANDBOX' ? this.sandboxFaction : this.playerFaction);
    const spec = MISSILES_CATALOG[type];
    const costAmmo = spec.costAmmo ?? 70;
    if (this.gameMode !== 'SANDBOX' && this.ammos[f] < costAmmo) {
      this.showToast(`Недостаточно БК на складе (нужно ${costAmmo} БК)`);
      return;
    }
    if (this.gameMode !== 'SANDBOX') {
      this.ammos[f] -= costAmmo;
    }
    this.manpadsStock[f][type] += 2;
    tacticalAudio.playBuild();
    this.showToast(
      `Произведено 2× ракеты ПЗРК ${type === 'STINGER' ? 'Stinger' : 'Игла'} (резерв: ${this.manpadsStock[f][type]} шт.)`
    );
    this.emitHud(true);
  }

  public orderAirstripOrdnance(missileType: MissileType): void {
    if (this.selectedAirstripId === null) return;
    const airstrip = this.buildings.find(
      (b) => b.id === this.selectedAirstripId && b.kind === 'AIRSTRIP'
    );
    if (!airstrip) return;

    if (airstrip.ordnanceBuildType) {
      this.showToast('На аэродроме уже идёт производство боеприпасов');
      return;
    }

    const spec = MISSILES_CATALOG[missileType];
    const batch = spec.batchSize ?? 2;
    const costAmmo = spec.costAmmo ?? 85;
    if (this.gameMode !== 'SANDBOX' && this.ammos[airstrip.faction] < costAmmo) {
      this.showToast(`Недостаточно БК на складе (нужно ${costAmmo} БК)`);
      return;
    }
    if (this.gameMode !== 'SANDBOX') {
      this.ammos[airstrip.faction] -= costAmmo;
    }

    if (this.gameMode === 'SANDBOX') {
      if (!airstrip.ordnanceStock) airstrip.ordnanceStock = {};
      airstrip.ordnanceStock[missileType] =
        (airstrip.ordnanceStock[missileType] ?? 0) + batch;
      tacticalAudio.playSupplyDelivered();
      this.showToast(`На ВПП добавлено ${batch}× ${spec.name}`);
      this.emitHud(true);
      return;
    }

    airstrip.ordnanceBuildType = missileType;
    airstrip.ordnanceBuildTimer = 0;
    airstrip.ordnanceBuildDuration = 3.0;
    tacticalAudio.playBuild();
    this.showToast(`На Аэродроме запущено производство ${batch}× ${spec.name}`);
    this.emitHud(true);
  }

  public deployUnitFromPost(
    category: 'MAA' | 'HIMARS' | 'SAM' | 'RADAR' | 'JET' | 'HELI',
    subType: string
  ): void {
    const activePost =
      this.selectedDeployPostId !== null
        ? this.buildings.find((b) => b.id === this.selectedDeployPostId)
        : this.selectedAirstripId !== null
          ? this.buildings.find((b) => b.id === this.selectedAirstripId)
          : null;
    if (!activePost) return;

    const f = activePost.faction;
    const jitter = moveGeoByKm(
      activePost,
      (Math.random() - 0.5) * 2,
      (Math.random() - 0.5) * 2,
      12
    );

    if (category === 'MAA') {
      const mType = subType as MobileAaType;
      const bpKey = getMaaCatalogKey(mType);
      const bp = UNITS_CATALOG[bpKey];
      if (this.gameMode !== 'SANDBOX' && this.budgets[f] < bp.costBudget) {
        this.showToast(`Нужно ${bp.costBudget}$`);
        return;
      }
      if (this.gameMode !== 'SANDBOX') this.budgets[f] -= bp.costBudget;
      const aa = this.spawnMobileAa(jitter.lat, jitter.lng, f, mType);
      this.selectedMaaId = aa.id;
      this.showToast(`Развернуто: ${aa.name}`);
    } else if (category === 'HIMARS') {
      const bp = f === 'UA' ? UNITS_CATALOG.himars : UNITS_CATALOG.iskander;
      if (this.gameMode !== 'SANDBOX' && this.budgets[f] < bp.costBudget) {
        this.showToast(`Нужно ${bp.costBudget}$`);
        return;
      }
      if (this.gameMode !== 'SANDBOX') this.budgets[f] -= bp.costBudget;
      const h = this.spawnHimars(jitter.lat, jitter.lng, f);
      this.selectedHimarsId = h.id;
      this.showToast(`Развернуто: ${h.name}`);
    } else if (category === 'SAM') {
      const sType = subType as SamType;
      const bp = SAMS_CATALOG[sType];
      if (this.gameMode !== 'SANDBOX' && this.budgets[f] < bp.costBudget) {
        this.showToast(`Нужно ${bp.costBudget}$`);
        return;
      }
      if (this.gameMode !== 'SANDBOX') this.budgets[f] -= bp.costBudget;
      const sam = this.spawnSamBattery(jitter.lat, jitter.lng, f, sType);
      this.selectedSamId = sam.id;
      this.showToast(`Развернуто: ${sam.name}`);
    } else if (category === 'RADAR') {
      const rType = subType as RadarType;
      const bp = RADARS_CATALOG[rType];
      if (this.gameMode !== 'SANDBOX' && this.budgets[f] < bp.costBudget) {
        this.showToast(`Нужно ${bp.costBudget}$`);
        return;
      }
      if (this.gameMode !== 'SANDBOX') this.budgets[f] -= bp.costBudget;
      const rad = this.spawnRadar(jitter.lat, jitter.lng, f, rType);
      this.selectedRadarId = rad.id;
      this.showToast(`Развернута РЛС: ${rad.name}`);
    } else if (category === 'JET') {
      const jType = subType as JetType;
      const bpKey = jType.toLowerCase();
      const bp = UNITS_CATALOG[bpKey] ?? UNITS_CATALOG.mig_29;
      if (this.gameMode !== 'SANDBOX' && this.budgets[f] < bp.costBudget) {
        this.showToast(`Нужно ${bp.costBudget}$`);
        return;
      }
      if (this.gameMode !== 'SANDBOX') this.budgets[f] -= bp.costBudget;
      const jet = this.spawnJet(activePost.lat, activePost.lng, f, jType);
      this.selectedJetId = jet.id;
      this.showToast(`Прибыл на ВПП: ${jet.name}`);
    } else if (category === 'HELI') {
      const hType = subType as HelicopterType;
      const bpKey = hType.toLowerCase();
      const bp = UNITS_CATALOG[bpKey] ?? UNITS_CATALOG.mi_8;
      if (this.gameMode !== 'SANDBOX' && this.budgets[f] < bp.costBudget) {
        this.showToast(`Нужно ${bp.costBudget}$`);
        return;
      }
      if (this.gameMode !== 'SANDBOX') this.budgets[f] -= bp.costBudget;
      const heli = this.spawnHelicopter(activePost.lat, activePost.lng, f, hType);
      this.selectedHelicopterId = heli.id;
      this.showToast(`Прибыл на ВПП: ${heli.name}`);
    }

    tacticalAudio.playBuild();
    this.emitHud(true);
  }

  public selectAirstripDroneType(droneType: DroneType | null): void {
    if (this.selectedAirstripId === null) return;
    this.airstripDroneType = droneType;
    this.airstripTargetPos = null;
    this.truckDroneType = null;
    this.truckTargetPos = null;
    this.pendingWaypoints = [];
    tacticalAudio.playUiClick();
    this.emitHud(true);
  }

  public selectTruckDroneType(droneType: DroneType | null): void {
    if (this.selectedTruckId === null) return;
    this.truckDroneType = droneType;
    this.truckTargetPos = null;
    this.airstripDroneType = null;
    this.airstripTargetPos = null;
    this.pendingWaypoints = [];
    tacticalAudio.playUiClick();
    this.emitHud(true);
  }

  public confirmDroneLaunch(): void {
    if (
      this.selectedAirstripId !== null &&
      this.airstripDroneType &&
      this.airstripTargetPos
    ) {
      const airstrip = this.buildings.find(
        (b) => b.id === this.selectedAirstripId && b.kind === 'AIRSTRIP'
      );
      if (!airstrip || !airstrip.droneStock) return;

      const available = airstrip.droneStock[this.airstripDroneType] ?? 0;
      if (available <= 0) {
        this.showToast('На ВПП нет БПЛА выбранного типа');
        this.airstripTargetPos = null;
        this.pendingWaypoints = [];
        this.emitHud(true);
        return;
      }

      const launchCount = Math.min(5, available);
      airstrip.droneStock[this.airstripDroneType] = available - launchCount;

      const route = [...this.pendingWaypoints, this.airstripTargetPos];
      this.spawnDroneSwarm(
        airstrip.lat,
        airstrip.lng,
        route,
        airstrip.faction,
        this.airstripDroneType,
        launchCount
      );

      const spec = DRONE_TYPES_CATALOG[this.airstripDroneType];
      this.showToast(`Пуск: ${launchCount} шт. (${spec.shortName}) с ВПП`);
      this.airstripTargetPos = null;
      this.airstripDroneType = null;
      this.pendingWaypoints = [];
      tacticalAudio.playBuild();
      this.emitHud(true);
      return;
    }

    if (
      this.selectedTruckId !== null &&
      this.truckDroneType &&
      this.truckTargetPos
    ) {
      const truck = this.droneTrucks.find((t) => t.id === this.selectedTruckId);
      if (!truck) return;

      const available = truck.droneStock[this.truckDroneType] ?? 0;
      if (available <= 0) {
        this.showToast('В фуре нет БПЛА выбранного типа');
        this.truckTargetPos = null;
        this.pendingWaypoints = [];
        this.emitHud(true);
        return;
      }

      const launchCount = Math.min(5, available);
      truck.droneStock[this.truckDroneType] = available - launchCount;

      const route = [...this.pendingWaypoints, this.truckTargetPos];
      this.spawnDroneSwarm(
        truck.lat,
        truck.lng,
        route,
        truck.faction,
        this.truckDroneType,
        launchCount
      );

      const spec = DRONE_TYPES_CATALOG[this.truckDroneType];
      this.showToast(`Пуск: ${launchCount} шт. (${spec.shortName}) с Фуры`);
      this.truckTargetPos = null;
      this.truckDroneType = null;
      this.pendingWaypoints = [];
      tacticalAudio.playBuild();
      this.emitHud(true);
    }
  }

  public cancelDroneLaunch(): void {
    this.airstripTargetPos = null;
    this.truckTargetPos = null;
    this.pendingWaypoints = [];
    tacticalAudio.playUiClick();
    this.emitHud(true);
  }

  public orderDroneProduction(droneType: DroneType): void {
    if (this.selectedDroneFactoryId === null) return;
    const factory = this.buildings.find(
      (b) => b.id === this.selectedDroneFactoryId && b.kind === 'DRONE_FACTORY'
    );
    if (!factory) return;

    if (factory.droneBuildType) {
      this.showToast('Дроновый завод уже собирает партию БПЛА');
      return;
    }

    const spec = DRONE_TYPES_CATALOG[droneType];
    const targetKind: BuildingKind =
      spec.deliveryTarget === 'DEPOT' ? 'DEPOT' : 'AIRSTRIP';
    const targetBuilding = this.findNearestBuilding(
      factory.faction,
      factory,
      targetKind
    );
    if (!targetBuilding) {
      this.showToast(
        spec.deliveryTarget === 'DEPOT'
          ? `Нет Склада! Постройте Тыловой склад для приёма ${spec.shortName}`
          : `Нет ВПП! Постройте Аэродром / ВПП для приёма ${spec.shortName}`
      );
      return;
    }

    if (this.gameMode !== 'SANDBOX' && this.ammos[factory.faction] < spec.costAmmo) {
      this.showToast(`Недостаточно БК на складе (нужно ${spec.costAmmo} БК)`);
      return;
    }

    if (this.gameMode !== 'SANDBOX') {
      this.ammos[factory.faction] -= spec.costAmmo;
    }

    factory.droneBuildType = droneType;
    factory.droneBuildTimer = 0;
    factory.droneBuildDuration = spec.buildDurationSec;
    factory.droneTargetBuildingId = targetBuilding.id;

    tacticalAudio.playBuild();
    this.showToast(
      `Сборка 5× ${spec.shortName} запущена (доставка → ${
        spec.deliveryTarget === 'DEPOT' ? 'Склад' : 'ВПП'
      })`
    );
    this.emitHud(true);
  }

  private findNearestBuilding(
    faction: Faction,
    from: GeoPos,
    kind: BuildingKind
  ): BuildingEntity | null {
    const matches = this.buildings.filter(
      (b) => b.faction === faction && b.kind === kind
    );
    if (matches.length === 0) return null;
    let best = matches[0];
    let bestD = geoDistKm(from, best);
    for (const m of matches) {
      const d = geoDistKm(from, m);
      if (d < bestD) {
        bestD = d;
        best = m;
      }
    }
    return best;
  }

  public setTimeScale(scale: number): void {
    this.timeScale = scale;
    tacticalAudio.playUiClick();
    this.emitHud(true);
  }

  public toggleFogOfWar(): void {
    this.fogOfWarEnabled = !this.fogOfWarEnabled;
    tacticalAudio.playUiClick();
    this.showToast(
      this.fogOfWarEnabled
        ? 'Туман войны включен'
        : 'Режим наблюдателя (вся карта открыта)'
    );
    this.emitHud(true);
  }

  public setScanAltitude(altM: number): void {
    this.scanAltitudeM = altM;
    for (const r of this.radars) {
      r.scanAltitudeM = altM;
    }
    tacticalAudio.playUiClick();
    this.showToast(`Эшелон РЛС: ${altM} м`);
    this.emitHud(true);
  }

  public toggleSelectedRadar(): void {
    const selected = this.radars.find(
      (r) =>
        r.id === this.selectedRadarId &&
        (r.faction === this.playerFaction || this.gameMode === 'SANDBOX')
    );
    const targets = selected
      ? [selected]
      : this.radars.filter((r) => r.faction === this.playerFaction);
    if (targets.length === 0) return;

    const nextState = !targets[0].radarActive;
    for (const r of targets) {
      r.radarActive = nextState;
    }
    tacticalAudio.playRadarToggle(nextState);
    this.showToast(
      nextState
        ? 'РЛС включена (излучение активно)'
        : 'Режим радиомолчания (РЛС выкл)'
    );
    this.emitHud(true);
  }

  public toggleSelectedRadarDeployment(): void {
    const selected = this.radars.find(
      (r) =>
        r.id === this.selectedRadarId &&
        (r.faction === this.playerFaction || this.gameMode === 'SANDBOX')
    );
    if (!selected) return;
    selected.isDeployed = !selected.isDeployed;
    tacticalAudio.playUiClick();
    this.showToast(
      selected.isDeployed
        ? 'РЛС развернута и работает'
        : 'РЛС свернута (скрыта)'
    );
    this.emitHud(true);
  }

  private isSelectingBox = false;
  private boxStartX = 0;
  private boxStartY = 0;
  private boxCurrentX = 0;
  private boxCurrentY = 0;

  public startBoxSelection(x: number, y: number): void {
    this.isSelectingBox = true;
    this.boxStartX = x;
    this.boxStartY = y;
    this.boxCurrentX = x;
    this.boxCurrentY = y;
  }

  public updateBoxSelection(x: number, y: number): void {
    if (this.isSelectingBox) {
      this.boxCurrentX = x;
      this.boxCurrentY = y;
    }
  }

  public endBoxSelection(): void {
    if (!this.isSelectingBox) return;
    this.isSelectingBox = false;
    const minX = Math.min(this.boxStartX, this.boxCurrentX);
    const maxX = Math.max(this.boxStartX, this.boxCurrentX);
    const minY = Math.min(this.boxStartY, this.boxCurrentY);
    const maxY = Math.max(this.boxStartY, this.boxCurrentY);

    if (maxX - minX < 6 && maxY - minY < 6) return;

    const alliedFaction =
      this.gameMode === 'SANDBOX' ? this.sandboxFaction : this.playerFaction;

    this.selectedJetId = null;
    this.selectedHelicopterId = null;
    this.selectedHimarsId = null;
    this.selectedMaaId = null;
    this.selectedTruckId = null;

    for (const j of this.jets) {
      if (j.faction !== alliedFaction || !j.visibleToPlayer) continue;
      const pt = this.project(j);
      if (pt && pt.x >= minX && pt.x <= maxX && pt.y >= minY && pt.y <= maxY) {
        this.selectedJetId = j.id;
        break;
      }
    }
    for (const h of this.helicopters) {
      if (h.faction !== alliedFaction || !h.visibleToPlayer) continue;
      const pt = this.project(h);
      if (pt && pt.x >= minX && pt.x <= maxX && pt.y >= minY && pt.y <= maxY) {
        this.selectedHelicopterId = h.id;
        break;
      }
    }
    for (const hm of this.himarsVehicles) {
      if (hm.faction !== alliedFaction || !hm.visibleToPlayer) continue;
      const pt = this.project(hm);
      if (pt && pt.x >= minX && pt.x <= maxX && pt.y >= minY && pt.y <= maxY) {
        this.selectedHimarsId = hm.id;
        break;
      }
    }
    for (const aa of this.mobileAas) {
      if (aa.faction !== alliedFaction || !aa.visibleToPlayer) continue;
      const pt = this.project(aa);
      if (pt && pt.x >= minX && pt.x <= maxX && pt.y >= minY && pt.y <= maxY) {
        this.selectedMaaId = aa.id;
        break;
      }
    }
  }

  private drawSelectionBox(ctx: CanvasRenderingContext2D): void {
    if (!this.isSelectingBox) return;
    const x1 = this.boxStartX;
    const y1 = this.boxStartY;
    const x2 = this.boxCurrentX;
    const y2 = this.boxCurrentY;
    ctx.save();
    ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 1.6;
    ctx.fillRect(
      Math.min(x1, x2),
      Math.min(y1, y2),
      Math.abs(x2 - x1),
      Math.abs(y2 - y1)
    );
    ctx.strokeRect(
      Math.min(x1, x2),
      Math.min(y1, y2),
      Math.abs(x2 - x1),
      Math.abs(y2 - y1)
    );
    ctx.restore();
  }

  public toggleJetAfterburner(): void {
    const jet = this.getSelectedJet();
    if (!jet || (jet.faction !== this.playerFaction && this.gameMode !== 'SANDBOX')) return;
    if (jet.isLanded) {
      this.showToast('Самолет на ВПП — задайте курс ПКМ для взлета');
      return;
    }
    if (jet.fuel > 5) {
      jet.afterburner = !jet.afterburner;
      tacticalAudio.playUiClick();
      this.emitHud(true);
    }
  }

  public deployJetFlares(): void {
    const jet = this.getSelectedJet();
    if (!jet || (jet.faction !== this.playerFaction && this.gameMode !== 'SANDBOX')) return;
    if (jet.flares > 0 && jet.flareTimer <= 0) {
      jet.flares -= 1;
      jet.flareTimer = 2.6;
      tacticalAudio.playFlakShot();
      this.emitHud(true);
    }
  }

  public setJetSelectedAam(missileType: MissileType): void {
    const jet = this.getSelectedJet();
    if (!jet || (jet.faction !== this.playerFaction && this.gameMode !== 'SANDBOX')) return;
    jet.selectedAamType = missileType;
    jet.primaryAamName = MISSILES_CATALOG[missileType].name;
    tacticalAudio.playUiClick();
    this.emitHud(true);
  }

  public setJetSelectedGroundWeapon(missileType: MissileType): void {
    const jet = this.getSelectedJet();
    if (!jet || (jet.faction !== this.playerFaction && this.gameMode !== 'SANDBOX')) return;
    jet.selectedGroundWeapon = missileType;
    tacticalAudio.playUiClick();
    this.emitHud(true);
  }

  public setHelicopterSelectedGroundWeapon(missileType: MissileType): void {
    const heli = this.getSelectedHelicopter();
    if (!heli || (heli.faction !== this.playerFaction && this.gameMode !== 'SANDBOX')) return;
    heli.selectedGroundWeapon = missileType;
    tacticalAudio.playUiClick();
    this.emitHud(true);
  }

  public fireJetMissile(antiRad: boolean): void {
    const jet = this.getSelectedJet();
    if (
      !jet ||
      (jet.faction !== this.playerFaction && this.gameMode !== 'SANDBOX') ||
      this.phase !== 'PLAYING'
    ) {
      return;
    }
    if (jet.isLanded) {
      this.showToast('Самолет на ВПП — сначала взлетите (ПКМ по карте)');
      return;
    }
    if (jet.missiles <= 0) {
      this.showToast('Нет ракет В-В — направьте самолет на ВПП для перезарядки');
      return;
    }
    jet.missiles -= 1;

    let mType: MissileType = 'R_73';
    if (antiRad) {
      if (jet.jetType === 'SU_24') mType = 'STORM_SHADOW';
      else if (jet.faction === 'RU') mType = 'KH_31P';
      else mType = 'AIM_120';
    } else if (jet.selectedAamType) {
      mType = jet.selectedAamType;
    } else {
      if (jet.jetType === 'F_16' || jet.jetType === 'JAS_39') mType = 'AIM_120';
      else if (jet.jetType === 'SU_27_UA' || jet.jetType === 'SU_27_RU') mType = 'R_27';
      else if (jet.jetType === 'SU_30' || jet.jetType === 'MIG_35') mType = 'R_77';
      else if (jet.jetType === 'SU_34') mType = 'KH_101';
      else mType = 'R_73';
    }

    this.spawnSpecialMissile(
      jet.lat,
      jet.lng,
      this.mouseGeo.lat,
      this.mouseGeo.lng,
      jet.faction,
      mType
    );
    tacticalAudio.playMissileFire(antiRad);
    this.emitHud(true);
  }

  public fireJetGroundWeapon(): void {
    const jet = this.getSelectedJet();
    if (
      !jet ||
      (jet.faction !== this.playerFaction && this.gameMode !== 'SANDBOX') ||
      this.phase !== 'PLAYING'
    ) {
      return;
    }
    if (jet.isLanded) {
      this.showToast('Самолет на ВПП — сначала взлетите (ПКМ по карте)');
      return;
    }
    const wType: MissileType =
      jet.selectedGroundWeapon ?? (jet.faction === 'UA' ? 'JDAM_ER' : 'KAB_500');
    const spec = MISSILES_CATALOG[wType];
    if ((jet.groundAmmo ?? 0) <= 0) {
      this.showToast('Нет бомб/НАР — вернитесь на ВПП для перезарядки');
      return;
    }
    const distKm = geoDistKm(jet, this.mouseGeo);
    if (distKm > spec.rangeKm * 1.15) {
      this.showToast(
        `Слишком далеко для ${spec.name} (${Math.round(distKm)} / ${spec.rangeKm} км)`
      );
      return;
    }
    jet.groundAmmo = Math.max(0, (jet.groundAmmo ?? 1) - 1);
    const salvo =
      wType === 'ROCKET_S8' || wType === 'ROCKET_S5'
        ? 4
        : wType === 'GBU_39_SDB'
          ? 2
          : 1;
    for (let k = 0; k < salvo; k++) {
      const jitter = moveGeoByKm(
        this.mouseGeo,
        (Math.random() - 0.5) * 2,
        (Math.random() - 0.5) * 2,
        k === 0 ? 0 : 5
      );
      this.spawnSpecialMissile(
        jet.lat,
        jet.lng,
        jitter.lat,
        jitter.lng,
        jet.faction,
        wType
      );
    }
    tacticalAudio.playMissileFire(false);
    this.showToast(`${jet.name}: сброс/пуск ${spec.name}`);
    this.emitHud(true);
  }

  public fireHelicopterWeapon(): void {
    const heli = this.getSelectedHelicopter();
    if (
      !heli ||
      (heli.faction !== this.playerFaction && this.gameMode !== 'SANDBOX') ||
      this.phase !== 'PLAYING'
    ) {
      return;
    }
    if (heli.isLanded) {
      this.showToast('Вертолет на ВПП — сначала взлетите (ПКМ по карте)');
      return;
    }
    if (heli.missiles <= 0) {
      this.showToast('Боекомплект израсходован — вернитесь на ВПП для перезарядки');
      return;
    }
    heli.missiles -= 1;
    this.spawnSpecialMissile(
      heli.lat,
      heli.lng,
      this.mouseGeo.lat,
      this.mouseGeo.lng,
      heli.faction,
      heli.faction === 'UA' ? 'AIM_9' : 'R_73'
    );
    tacticalAudio.playMissileFire(false);
    this.emitHud(true);
  }

  public fireHelicopterRockets(): void {
    const heli = this.getSelectedHelicopter();
    if (
      !heli ||
      (heli.faction !== this.playerFaction && this.gameMode !== 'SANDBOX') ||
      this.phase !== 'PLAYING'
    ) {
      return;
    }
    if (heli.isLanded) {
      this.showToast('Вертолет на ВПП — сначала взлетите (ПКМ по карте)');
      return;
    }
    if ((heli.groundAmmo ?? 0) <= 0) {
      this.showToast('Блоки НАР пусты — вернитесь на ВПП для перезарядки');
      return;
    }
    const podType: MissileType = heli.selectedGroundWeapon ?? 'ROCKET_S8';
    const spec = MISSILES_CATALOG[podType];
    const distKm = geoDistKm(heli, this.mouseGeo);
    if (distKm > spec.rangeKm * 1.25) {
      this.showToast(`Цель вне дальности НАР (${Math.round(distKm)} / ${spec.rangeKm} км)`);
      return;
    }
    heli.groundAmmo = Math.max(0, (heli.groundAmmo ?? 1) - 1);
    for (let k = 0; k < 4; k++) {
      const jitter = moveGeoByKm(
        this.mouseGeo,
        (Math.random() - 0.5) * 2,
        (Math.random() - 0.5) * 2,
        k === 0 ? 0 : 4
      );
      this.spawnSpecialMissile(
        heli.lat,
        heli.lng,
        jitter.lat,
        jitter.lng,
        heli.faction,
        podType
      );
    }
    tacticalAudio.playFlakShot();
    this.showToast(`${heli.name}: залп ${spec.name}`);
    this.emitHud(true);
  }

  public redirectMissiles(): void {
    const count = this.missiles.filter((m) => m.faction === this.playerFaction).length;
    if (count === 0) return;
    for (const m of this.missiles) {
      if (m.faction === this.playerFaction) {
        m.targetPos = { lat: this.mouseGeo.lat, lng: this.mouseGeo.lng };
        m.lockedTargetId = null;
        m.lockedTargetType = null;
      }
    }
    tacticalAudio.playUiClick();
    this.showToast('Ракеты перенацелены по радиокоррекции');
  }

  public getPhase(): GamePhase {
    return this.phase;
  }

  private showToast(msg: string): void {
    this.statusToast = msg;
    this.statusToastTimer = 2.8;
  }

  // ==================== PLACEMENT & CLICK HANDLING ====================
  private validateBuildSpot(
    lat: number,
    lng: number,
    tool: BuildTool,
    faction: Faction
  ): { valid: boolean; reason: string; cost: number } {
    if (
      lat < THEATER_BOUNDS.minLat ||
      lat > THEATER_BOUNDS.maxLat ||
      lng < THEATER_BOUNDS.minLng ||
      lng > THEATER_BOUNDS.maxLng
    ) {
      return { valid: false, reason: 'За границей ТВД', cost: 0 };
    }

    const territory = getTerritoryAt(lat, lng);
    if (territory === 'SEA') {
      return { valid: false, reason: 'Акватория моря', cost: 0 };
    }
    if (territory === 'OTHER') {
      const neutralName = getNonParticipatingCountryAt(lat, lng);
      return {
        valid: false,
        reason: neutralName
          ? `${neutralName} — нейтральная страна (не участвует)`
          : 'Вне границ 7 стран ТВД',
        cost: 0,
      };
    }

    const ok = isTerritoryBuildableForFaction(
      territory,
      faction,
      this.gameMode === 'SANDBOX'
    );
    if (!ok) {
      return {
        valid: false,
        reason: `Чужой сектор (${getCountryLabel(territory)})`,
        cost: 0,
      };
    }

    let cost = 0;
    let minSpacingKm = 18;

    if (tool === 'RADAR') {
      cost = RADARS_CATALOG[this.selectedRadarType]?.costBudget ?? 1000;
      minSpacingKm = 16;
    } else if (tool === 'SAM') {
      cost = SAMS_CATALOG[this.selectedSamType]?.costBudget ?? 1200;
      minSpacingKm = 14;
    } else if (tool === 'EW') cost = 600;
    else if (tool === 'MAA') {
      const bpKey = getMaaCatalogKey(this.selectedMaaType);
      cost = UNITS_CATALOG[bpKey]?.costBudget ?? 400;
      minSpacingKm = 0;
    } else if (tool === 'HIMARS') {
      cost = faction === 'UA' ? UNITS_CATALOG.himars.costBudget : UNITS_CATALOG.iskander.costBudget;
      minSpacingKm = 0;
    } else if (tool === 'DEPLOY_POST') {
      cost = BUILDINGS_CATALOG.DEPLOY_POST.costBudget;
      minSpacingKm = BUILDINGS_CATALOG.DEPLOY_POST.minSpacingKm;
    } else if (tool === 'SUB') {
      cost = BUILDINGS_CATALOG.SUBSTATION.costBudget;
      minSpacingKm = BUILDINGS_CATALOG.SUBSTATION.minSpacingKm;
    } else if (tool === 'FAC') {
      cost = BUILDINGS_CATALOG.FACTORY.costBudget;
      minSpacingKm = BUILDINGS_CATALOG.FACTORY.minSpacingKm;
    } else if (tool === 'DRONE_FAC') {
      cost = BUILDINGS_CATALOG.DRONE_FACTORY.costBudget;
      minSpacingKm = BUILDINGS_CATALOG.DRONE_FACTORY.minSpacingKm;
    } else if (tool === 'DEPOT') {
      cost = BUILDINGS_CATALOG.DEPOT.costBudget;
      minSpacingKm = BUILDINGS_CATALOG.DEPOT.minSpacingKm;
    } else if (tool === 'AIRSTRIP') {
      cost = BUILDINGS_CATALOG.AIRSTRIP.costBudget;
      minSpacingKm = BUILDINGS_CATALOG.AIRSTRIP.minSpacingKm;
    } else if (tool === 'DRONE_TRUCK') {
      cost = 450;
      minSpacingKm = 0;
    } else if (tool === 'JET') {
      const bp = UNITS_CATALOG[this.selectedJetType.toLowerCase()] ?? UNITS_CATALOG.mig_29;
      cost = bp.costBudget;
      minSpacingKm = 0;
    } else if (tool === 'HELICOPTER') {
      const bp = UNITS_CATALOG[this.selectedHelicopterType.toLowerCase()] ?? UNITS_CATALOG.mi_24;
      cost = bp.costBudget;
      minSpacingKm = 0;
    }

    if (this.gameMode !== 'SANDBOX' && this.budgets[faction] < cost) {
      return { valid: false, reason: `Нужно ${cost}$`, cost };
    }

    const spot = { lat, lng };
    if (
      minSpacingKm > 0 &&
      tool !== 'JET' &&
      tool !== 'HELICOPTER' &&
      tool !== 'DRONE_TRUCK' &&
      tool !== 'HIMARS' &&
      tool !== 'MAA'
    ) {
      for (const b of this.buildings) {
        if (geoDistKm(spot, b) < minSpacingKm) {
          return { valid: false, reason: 'Слишком близко к объекту', cost };
        }
      }
      for (const r of this.radars) {
        if (geoDistKm(spot, r) < minSpacingKm * 0.85) {
          return { valid: false, reason: 'Слишком близко к РЛС', cost };
        }
      }
      for (const s of this.samBatteries) {
        if (geoDistKm(spot, s) < minSpacingKm * 0.7) {
          return { valid: false, reason: 'Слишком близко к ЗРК ПУ', cost };
        }
      }
      for (const e of this.ewStations) {
        if (geoDistKm(spot, e) < minSpacingKm * 0.75) {
          return { valid: false, reason: 'Слишком близко к РЭБ', cost };
        }
      }
    }

    return { valid: true, reason: '', cost };
  }

  private resolveClickHitRadiusKm(): number {
    const zoom = this.mapInstance?.getZoom() ?? 5;
    return clamp(180 / Math.pow(2, zoom - 4), 8, 55);
  }

  private handleLeftClick(lat: number, lng: number, shiftKey: boolean): void {
    const clickPos = { lat, lng };
    const hitKm = this.resolveClickHitRadiusKm();

    // 0a. If player is aiming drones from an Airstrip, LKM picks the target point on the map
    if (
      this.activeTool === 'SELECT' &&
      this.selectedAirstripId !== null &&
      this.airstripDroneType !== null
    ) {
      const airstrip = this.buildings.find(
        (b) => b.id === this.selectedAirstripId && b.kind === 'AIRSTRIP'
      );
      if (airstrip) {
        const stock = airstrip.droneStock?.[this.airstripDroneType] ?? 0;
        if (stock <= 0) {
          this.showToast('На ВПП нет БПЛА выбранного типа');
          this.airstripDroneType = null;
          this.airstripTargetPos = null;
          this.emitHud(true);
          return;
        }
        if (shiftKey) {
          this.pendingWaypoints.push({ lat, lng });
          tacticalAudio.playUiClick();
          this.emitHud(true);
          return;
        }
        this.airstripTargetPos = { lat, lng };
        tacticalAudio.playUiClick();
        this.emitHud(true);
        return;
      } else {
        this.selectedAirstripId = null;
        this.airstripDroneType = null;
        this.airstripTargetPos = null;
      }
    }

    // 0b. If player is aiming drones from a Drone Truck (Фура), LKM picks the target point on the map
    if (
      this.activeTool === 'SELECT' &&
      this.selectedTruckId !== null &&
      this.truckDroneType !== null
    ) {
      const truck = this.droneTrucks.find((t) => t.id === this.selectedTruckId);
      if (truck) {
        const stock = truck.droneStock[this.truckDroneType] ?? 0;
        if (stock <= 0) {
          this.showToast('В фуре нет БПЛА выбранного типа');
          this.truckDroneType = null;
          this.truckTargetPos = null;
          this.emitHud(true);
          return;
        }
        if (shiftKey) {
          this.pendingWaypoints.push({ lat, lng });
          tacticalAudio.playUiClick();
          this.emitHud(true);
          return;
        }
        this.truckTargetPos = { lat, lng };
        tacticalAudio.playUiClick();
        this.emitHud(true);
        return;
      } else {
        this.selectedTruckId = null;
        this.truckDroneType = null;
        this.truckTargetPos = null;
      }
    }

    // 0c. If player armed a strike missile from Deploy Post or HIMARS, LKM fires at target
    if (this.activeTool === 'SELECT' && this.pendingStrikeMissile) {
      const mType = this.pendingStrikeMissile;
      const spec = MISSILES_CATALOG[mType];
      const alliedFaction =
        this.gameMode === 'SANDBOX' ? this.sandboxFaction : this.playerFaction;

      if (this.selectedHimarsId !== null) {
        const himars = this.himarsVehicles.find((h) => h.id === this.selectedHimarsId);
        if (himars) {
          const dist = geoDistKm(himars, clickPos);
          const maxR = himars.faction === 'RU' ? 320 : himars.mode === 'ATACMS' ? 300 : 150;
          if (dist > maxR) {
            this.showToast(`Цель вне дальности пуска (${Math.round(dist)} / ${maxR} км)`);
            return;
          }
          if (himars.ammo <= 0) {
            this.showToast('Идет перезарядка пакета ракет...');
            return;
          }
          const launchCount = himars.faction === 'UA' && himars.mode === 'GMLRS_ER' ? himars.ammo : 1;
          himars.ammo -= launchCount;
          if (himars.ammo <= 0) himars.reloadTimer = 14;
          for (let k = 0; k < launchCount; k++) {
            const jitter = moveGeoByKm(
              clickPos,
              (Math.random() - 0.5) * 2,
              (Math.random() - 0.5) * 2,
              k === 0 ? 0 : 8
            );
            this.spawnSpecialMissile(
              himars.lat,
              himars.lng,
              jitter.lat,
              jitter.lng,
              himars.faction,
              himars.faction === 'RU'
                ? 'ISKANDER'
                : himars.mode === 'ATACMS'
                  ? 'ATACMS'
                  : 'GMLRS_ER'
            );
          }
          tacticalAudio.playMissileFire(false);
          this.showToast(`${himars.name}: пуск ${launchCount}× ${spec.name}!`);
          this.pendingStrikeMissile = null;
          this.pendingStrikeSourcePos = null;
          this.emitHud(true);
          return;
        }
      }

      const origin =
        this.pendingStrikeSourcePos ??
        this.findNearestBuilding(alliedFaction, clickPos, 'DEPLOY_POST') ??
        this.findNearestBuilding(alliedFaction, clickPos, 'DEPOT') ??
        (alliedFaction === 'UA' ? { lat: 50.45, lng: 30.52 } : { lat: 51.67, lng: 39.18 });

      if (this.gameMode !== 'SANDBOX' && this.budgets[alliedFaction] < spec.costBudget) {
        this.showToast(`Недостаточно средств для пуска ${spec.name} (${spec.costBudget}$)`);
        this.pendingStrikeMissile = null;
        this.emitHud(true);
        return;
      }
      if (this.gameMode !== 'SANDBOX') {
        this.budgets[alliedFaction] -= spec.costBudget;
      }
      const salvo = mType === 'GMLRS_ER' ? 6 : 1;
      for (let k = 0; k < salvo; k++) {
        const jitter = moveGeoByKm(
          clickPos,
          (Math.random() - 0.5) * 2,
          (Math.random() - 0.5) * 2,
          k === 0 ? 0 : 7
        );
        this.spawnSpecialMissile(
          origin.lat,
          origin.lng,
          jitter.lat,
          jitter.lng,
          alliedFaction,
          mType
        );
      }
      tacticalAudio.playMissileFire(mType === 'KH_31P');
      this.showToast(`Пуск ракеты ${spec.name} по цели`);
      this.pendingStrikeMissile = null;
      this.pendingStrikeSourcePos = null;
      this.emitHud(true);
      return;
    }

    const alliedFaction =
      this.gameMode === 'SANDBOX' ? this.sandboxFaction : this.playerFaction;

    // 1. Unit & building selection (только союзные)
    const clickedJet = this.jets.find(
      (j) =>
        j.faction === alliedFaction &&
        j.visibleToPlayer &&
        geoDistKm(clickPos, j) < hitKm
    );
    if (clickedJet && (this.activeTool === 'SELECT' || (!shiftKey && this.activeTool === 'JET'))) {
      this.clearBuildingSelection();
      this.selectedJetId = clickedJet.id;
      tacticalAudio.playUiClick();
      this.emitHud(true);
      return;
    }

    const clickedHeli = this.helicopters.find(
      (h) =>
        h.faction === alliedFaction &&
        h.visibleToPlayer &&
        geoDistKm(clickPos, h) < hitKm
    );
    if (clickedHeli && (this.activeTool === 'SELECT' || (!shiftKey && this.activeTool === 'HELICOPTER'))) {
      this.clearBuildingSelection();
      this.selectedHelicopterId = clickedHeli.id;
      tacticalAudio.playUiClick();
      this.emitHud(true);
      return;
    }

    const clickedRadar = this.radars.find(
      (r) =>
        r.faction === alliedFaction &&
        r.visibleToPlayer &&
        geoDistKm(clickPos, r) < hitKm
    );
    if (clickedRadar && this.activeTool === 'SELECT') {
      this.clearBuildingSelection();
      this.selectedRadarId = clickedRadar.id;
      tacticalAudio.playUiClick();
      this.emitHud(true);
      return;
    }

    const clickedSam = this.samBatteries.find(
      (s) =>
        s.faction === alliedFaction &&
        s.visibleToPlayer &&
        geoDistKm(clickPos, s) < hitKm
    );
    if (clickedSam && this.activeTool === 'SELECT') {
      this.clearBuildingSelection();
      this.selectedSamId = clickedSam.id;
      tacticalAudio.playUiClick();
      this.emitHud(true);
      return;
    }

    if (this.activeTool === 'SELECT') {
      const buildingHitKm = Math.max(hitKm, 18);
      const clickedHimars = this.himarsVehicles.find(
        (h) =>
          h.faction === alliedFaction &&
          h.visibleToPlayer &&
          geoDistKm(clickPos, h) < Math.max(hitKm, 16)
      );
      if (clickedHimars) {
        this.clearBuildingSelection();
        this.selectedHimarsId = clickedHimars.id;
        tacticalAudio.playUiClick();
        this.emitHud(true);
        return;
      }

      const clickedTruck = this.droneTrucks.find(
        (t) =>
          t.faction === alliedFaction &&
          t.visibleToPlayer &&
          geoDistKm(clickPos, t) < Math.max(hitKm, 16)
      );
      if (clickedTruck) {
        this.clearBuildingSelection();
        this.selectedTruckId = clickedTruck.id;
        tacticalAudio.playUiClick();
        this.emitHud(true);
        return;
      }

      const clickedDeployPost = this.buildings.find(
        (b) =>
          b.kind === 'DEPLOY_POST' &&
          b.faction === alliedFaction &&
          b.visibleToPlayer &&
          geoDistKm(clickPos, b) < buildingHitKm
      );
      if (clickedDeployPost) {
        this.clearBuildingSelection();
        this.selectedDeployPostId = clickedDeployPost.id;
        tacticalAudio.playUiClick();
        this.emitHud(true);
        return;
      }

      const clickedAirstrip = this.buildings.find(
        (b) =>
          b.kind === 'AIRSTRIP' &&
          b.faction === alliedFaction &&
          b.visibleToPlayer &&
          geoDistKm(clickPos, b) < buildingHitKm
      );
      if (clickedAirstrip) {
        this.clearBuildingSelection();
        this.selectedAirstripId = clickedAirstrip.id;
        tacticalAudio.playUiClick();
        this.emitHud(true);
        return;
      }

      const clickedDroneFactory = this.buildings.find(
        (b) =>
          b.kind === 'DRONE_FACTORY' &&
          b.faction === alliedFaction &&
          b.visibleToPlayer &&
          geoDistKm(clickPos, b) < buildingHitKm
      );
      if (clickedDroneFactory) {
        this.clearBuildingSelection();
        this.selectedDroneFactoryId = clickedDroneFactory.id;
        tacticalAudio.playUiClick();
        this.emitHud(true);
        return;
      }

      const clickedEw = this.ewStations.find(
        (ew) =>
          ew.faction === alliedFaction &&
          ew.visibleToPlayer &&
          geoDistKm(clickPos, ew) < hitKm
      );
      if (clickedEw) {
        this.clearBuildingSelection();
        this.selectedEwId = clickedEw.id;
        tacticalAudio.playUiClick();
        this.emitHud(true);
        return;
      }

      const clickedMaa = this.mobileAas.find(
        (m) =>
          m.faction === alliedFaction &&
          m.visibleToPlayer &&
          geoDistKm(clickPos, m) < hitKm
      );
      if (clickedMaa) {
        this.clearBuildingSelection();
        this.selectedMaaId = clickedMaa.id;
        tacticalAudio.playUiClick();
        this.emitHud(true);
        return;
      }

      const clickedDepot = this.buildings.find(
        (b) =>
          b.kind === 'DEPOT' &&
          b.faction === alliedFaction &&
          b.visibleToPlayer &&
          geoDistKm(clickPos, b) < buildingHitKm
      );
      if (clickedDepot) {
        this.clearBuildingSelection();
        this.selectedDepotId = clickedDepot.id;
        tacticalAudio.playUiClick();
        this.emitHud(true);
        return;
      }

      const clickedSubstation = this.buildings.find(
        (b) =>
          b.kind === 'SUBSTATION' &&
          b.faction === alliedFaction &&
          b.visibleToPlayer &&
          geoDistKm(clickPos, b) < buildingHitKm
      );
      if (clickedSubstation) {
        this.clearBuildingSelection();
        this.selectedSubstationId = clickedSubstation.id;
        tacticalAudio.playUiClick();
        this.emitHud(true);
        return;
      }

      // Check if enemy object was clicked
      const clickedEnemy =
        this.radars.some((r) => r.faction !== alliedFaction && r.visibleToPlayer && geoDistKm(clickPos, r) < hitKm) ||
        this.samBatteries.some((s) => s.faction !== alliedFaction && s.visibleToPlayer && geoDistKm(clickPos, s) < hitKm) ||
        this.mobileAas.some((m) => m.faction !== alliedFaction && m.visibleToPlayer && geoDistKm(clickPos, m) < hitKm) ||
        this.ewStations.some((ew) => ew.faction !== alliedFaction && ew.visibleToPlayer && geoDistKm(clickPos, ew) < hitKm) ||
        this.buildings.some((b) => b.faction !== alliedFaction && b.visibleToPlayer && geoDistKm(clickPos, b) < buildingHitKm) ||
        this.droneTrucks.some((t) => t.faction !== alliedFaction && t.visibleToPlayer && geoDistKm(clickPos, t) < Math.max(hitKm, 16)) ||
        this.himarsVehicles.some((h) => h.faction !== alliedFaction && h.visibleToPlayer && geoDistKm(clickPos, h) < Math.max(hitKm, 16)) ||
        this.helicopters.some((h) => h.faction !== alliedFaction && h.visibleToPlayer && geoDistKm(clickPos, h) < hitKm) ||
        this.jets.some((j) => j.faction !== alliedFaction && j.visibleToPlayer && geoDistKm(clickPos, j) < hitKm);

      if (clickedEnemy) {
        this.showToast('Вражеский объект — управление недоступно');
        return;
      }

      this.clearBuildingSelection();
      this.selectedJetId = null;
      this.selectedHelicopterId = null;
      this.selectedRadarId = null;
      this.selectedSamId = null;
      this.selectedHimarsId = null;
      this.emitHud(true);
      return;
    }

    const clickTerritory = getTerritoryAt(lat, lng);
    if (clickTerritory === 'OTHER') {
      const neutralName = getNonParticipatingCountryAt(lat, lng);
      this.showToast(
        neutralName
          ? `${neutralName} — нейтральная страна (не участвует)`
          : 'Вне зоны операции (доступны только 7 стран ТВД)'
      );
      return;
    }

    let targetFaction: Faction =
      this.gameMode === 'SANDBOX' ? this.sandboxFaction : this.playerFaction;
    if (this.gameMode === 'SANDBOX') {
      if (clickTerritory === 'RU' || clickTerritory === 'BY') targetFaction = 'RU';
      else if (
        clickTerritory === 'UA' ||
        clickTerritory === 'PL' ||
        clickTerritory === 'LT' ||
        clickTerritory === 'LV' ||
        clickTerritory === 'EE'
      ) {
        targetFaction = 'UA';
      }
    }

    // 2. Placement validation
    const check = this.validateBuildSpot(lat, lng, this.activeTool, targetFaction);
    if (!check.valid) {
      this.showToast(check.reason);
      return;
    }

    if (this.gameMode !== 'SANDBOX') {
      this.budgets[targetFaction] -= check.cost;
    }

    if (this.activeTool === 'RADAR') {
      const radarType: RadarType =
        targetFaction === 'UA'
          ? this.selectedRadarType === 'PATRIOT_RADAR' || this.selectedRadarType === 'S300_RADAR_UA'
            ? this.selectedRadarType
            : 'PATRIOT_RADAR'
          : this.selectedRadarType === 'S300_RADAR_RU' || this.selectedRadarType === 'S400_RADAR'
            ? this.selectedRadarType
            : 'S400_RADAR';
      const rad = this.spawnRadar(lat, lng, targetFaction, radarType);
      this.selectedRadarId = rad.id;
    } else if (this.activeTool === 'SAM') {
      const samType: SamType =
        targetFaction === 'UA'
          ? this.selectedSamType === 'PATRIOT' || this.selectedSamType === 'S300_UA'
            ? this.selectedSamType
            : 'PATRIOT'
          : this.selectedSamType === 'S300_RU' || this.selectedSamType === 'S400'
            ? this.selectedSamType
            : 'S400';
      const sam = this.spawnSamBattery(lat, lng, targetFaction, samType);
      this.selectedSamId = sam.id;
    } else if (this.activeTool === 'EW') {
      this.spawnEw(lat, lng, targetFaction);
    } else if (this.activeTool === 'MAA') {
      const maaType: MobileAaType =
        targetFaction === 'UA'
          ? this.selectedMaaType === 'GEPARD' ||
            this.selectedMaaType === 'SKYNEX' ||
            this.selectedMaaType === 'STINGER_PICKUP' ||
            this.selectedMaaType === 'P1SUN_PICKUP'
            ? this.selectedMaaType
            : 'GEPARD'
          : this.selectedMaaType === 'TUNGUSKA' ||
              this.selectedMaaType === 'PANTSIR_S1' ||
              this.selectedMaaType === 'IGLA_PICKUP' ||
              this.selectedMaaType === 'ELKA_PICKUP'
            ? this.selectedMaaType
            : 'PANTSIR_S1';
      const aa = this.spawnMobileAa(lat, lng, targetFaction, maaType);
      this.selectedMaaId = aa.id;
    } else if (this.activeTool === 'HIMARS') {
      const h = this.spawnHimars(lat, lng, targetFaction);
      this.selectedHimarsId = h.id;
    } else if (this.activeTool === 'DEPLOY_POST') {
      const dp = this.spawnBuilding(lat, lng, targetFaction, 'DEPLOY_POST');
      this.selectedDeployPostId = dp.id;
    } else if (this.activeTool === 'SUB') {
      this.spawnBuilding(lat, lng, targetFaction, 'SUBSTATION');
    } else if (this.activeTool === 'FAC') {
      this.spawnBuilding(lat, lng, targetFaction, 'FACTORY');
    } else if (this.activeTool === 'DRONE_FAC') {
      this.spawnBuilding(lat, lng, targetFaction, 'DRONE_FACTORY');
    } else if (this.activeTool === 'DEPOT') {
      this.spawnBuilding(lat, lng, targetFaction, 'DEPOT');
    } else if (this.activeTool === 'AIRSTRIP') {
      this.spawnBuilding(lat, lng, targetFaction, 'AIRSTRIP');
    } else if (this.activeTool === 'DRONE_TRUCK') {
      const truck = this.spawnDroneTruck(lat, lng, targetFaction);
      this.selectedTruckId = truck.id;
      if (!truck.inDepotRange) {
        this.showToast(
          'Фура вне радиуса Склада (75 км) — подгоните её ПКМ ближе к Складу для снабжения'
        );
      } else {
        this.showToast('Фура развёрнута в радиусе Склада — идёт загрузка БПЛА');
      }
    } else if (this.activeTool === 'JET') {
      const jType: JetType =
        targetFaction === 'UA'
          ? ['MIG_29', 'F_16', 'JAS_39', 'SU_27_UA', 'SU_25', 'SU_24'].includes(this.selectedJetType)
            ? this.selectedJetType
            : 'F_16'
          : ['MIG_35', 'SU_30', 'SU_27_RU', 'SU_34'].includes(this.selectedJetType)
            ? this.selectedJetType
            : 'SU_30';
      const jet = this.spawnJet(lat, lng, targetFaction, jType);
      this.selectedJetId = jet.id;
    } else if (this.activeTool === 'HELICOPTER') {
      const hType: HelicopterType =
        targetFaction === 'UA'
          ? this.selectedHelicopterType === 'MI_8' || this.selectedHelicopterType === 'MI_24'
            ? this.selectedHelicopterType
            : 'MI_24'
          : this.selectedHelicopterType === 'MI_17' || this.selectedHelicopterType === 'KA_52'
            ? this.selectedHelicopterType
            : 'KA_52';
      const heli = this.spawnHelicopter(lat, lng, targetFaction, hType);
      this.selectedHelicopterId = heli.id;
    }

    tacticalAudio.playBuild();
    this.emitHud(true);
  }

  private pickDroneLaunchOrigin(
    faction: Faction,
    targetLat: number,
    targetLng: number
  ): GeoPos {
    const friendlyDepots = this.buildings.filter(
      (b) =>
        b.faction === faction && (b.kind === 'DEPOT' || b.kind === 'FACTORY')
    );
    const target = { lat: targetLat, lng: targetLng };
    if (friendlyDepots.length > 0) {
      let best = friendlyDepots[0];
      let bestD = geoDistKm(best, target);
      for (const d of friendlyDepots) {
        const dd = geoDistKm(d, target);
        if (dd < bestD) {
          bestD = dd;
          best = d;
        }
      }
      return { lat: best.lat, lng: best.lng };
    }
    return faction === 'UA'
      ? { lat: 50.45, lng: 30.52 }
      : { lat: 51.67, lng: 39.18 };
  }

  // ==================== ENTITY FACTORIES ====================
  private spawnRadar(
    lat: number,
    lng: number,
    faction: Faction,
    radarType: RadarType
  ): RadarStationEntity {
    const spec = RADARS_CATALOG[radarType];
    const baseRangeKm = spec.baseRangeKm;
    const entity: RadarStationEntity = {
      id: this.nextId++,
      faction,
      name: spec.name,
      radarType,
      lat,
      lng,
      baseRangeKm,
      scanAltitudeM: this.scanAltitudeM,
      radarActive: true,
      isDeployed: true,
      toggleCooldown: 0,
      hp: 130,
      maxHp: 130,
      polygonLow: buildRadarPolygonGeo(lat, lng, baseRangeKm, 120, 128),
      polygonHigh: buildRadarPolygonGeo(lat, lng, baseRangeKm, 5000, 128),
      visibleToPlayer: faction === this.playerFaction,
    };
    this.radars.push(entity);
    return entity;
  }

  private spawnSamBattery(
    lat: number,
    lng: number,
    faction: Faction,
    samType: SamType
  ): SamBatteryEntity {
    const spec = SAMS_CATALOG[samType];
    const sam: SamBatteryEntity = {
      id: this.nextId++,
      faction,
      name: spec.name,
      samType,
      lat,
      lng,
      hp: 150,
      maxHp: 150,
      missiles: spec.maxMissiles,
      maxMissiles: spec.maxMissiles,
      reloadTimer: 0,
      reloadDuration: 15,
      fireCooldown: 0,
      rangeKm: spec.rangeKm,
      minAltitudeM: spec.minAltM,
      maxAltitudeM: spec.maxAltM,
      linkedRadarId: null,
      hasRadarLock: false,
      lastShotTarget: null,
      shotFlashTimer: 0,
      visibleToPlayer: faction === this.playerFaction,
    };
    this.samBatteries.push(sam);
    return sam;
  }

  private spawnEw(lat: number, lng: number, faction: Faction): EwStationEntity {
    const e: EwStationEntity = {
      id: this.nextId++,
      faction,
      lat,
      lng,
      radiusKm: 55,
      hp: 90,
      maxHp: 90,
      visibleToPlayer: faction === this.playerFaction,
    };
    this.ewStations.push(e);
    return e;
  }

  private spawnMobileAa(
    lat: number,
    lng: number,
    faction: Faction,
    aaType: MobileAaType = 'ZU23_PICKUP'
  ): MobileAaEntity {
    const bpKey = getMaaCatalogKey(aaType);
    const bp = UNITS_CATALOG[bpKey] ?? UNITS_CATALOG.mobile_aa_pickup;
    const opticRangeKm =
      bp.radarRangeKm ??
      (aaType === 'P1SUN_PICKUP' || aaType === 'ELKA_PICKUP'
        ? 60
        : aaType === 'STINGER_PICKUP' || aaType === 'IGLA_PICKUP'
          ? 32
          : 28);

    const maxAmmo =
      aaType === 'PANTSIR_S1'
        ? 12
        : aaType === 'TUNGUSKA' || aaType === 'P1SUN_PICKUP' || aaType === 'ELKA_PICKUP'
          ? 8
          : aaType === 'STINGER_PICKUP' || aaType === 'IGLA_PICKUP'
            ? 4
            : 0;
    const missileName =
      aaType === 'PANTSIR_S1'
        ? '57Э6'
        : aaType === 'TUNGUSKA'
          ? '9М311'
          : aaType === 'STINGER_PICKUP'
            ? 'Stinger'
            : aaType === 'IGLA_PICKUP'
              ? 'Игла'
              : aaType === 'P1SUN_PICKUP'
                ? 'Дрон P1Sun'
                : aaType === 'ELKA_PICKUP'
                  ? 'Дрон Элка'
                  : undefined;
    const reloadDuration =
      aaType === 'PANTSIR_S1' || aaType === 'TUNGUSKA'
        ? 12
        : aaType === 'P1SUN_PICKUP' || aaType === 'ELKA_PICKUP'
          ? 9
          : 5;

    const aa: MobileAaEntity = {
      id: this.nextId++,
      faction,
      name: bp.name,
      aaType,
      lat,
      lng,
      dirX: faction === 'UA' ? 1 : -1,
      dirY: 0,
      speedKmS: bp.maxSpeedKmS,
      opticRangeKm,
      radarRangeKm: bp.radarRangeKm,
      hp: bp.hp,
      maxHp: bp.hp,
      ammo: maxAmmo,
      maxAmmo,
      missileName,
      reloadTimer: 0,
      reloadDuration,
      fireCooldown: 0,
      lastShotTarget: null,
      shotFlashTimer: 0,
      roadPath: [],
      pathIndex: 0,
      visibleToPlayer: faction === this.playerFaction,
    };
    this.mobileAas.push(aa);
    return aa;
  }

  private spawnBuilding(
    lat: number,
    lng: number,
    faction: Faction,
    kind: BuildingKind
  ): BuildingEntity {
    const spec = BUILDINGS_CATALOG[kind];
    const starterOrdnance: Partial<Record<MissileType, number>> | undefined =
      kind === 'AIRSTRIP'
        ? faction === 'UA'
          ? {
              AIM_120: 8,
              AIM_9: 8,
              R_27: 6,
              R_73: 6,
              FAB_250: 4,
              FAB_500: 4,
              JDAM_ER: 4,
              AASM_HAMMER: 4,
              GBU_39_SDB: 6,
              ROCKET_S8: 8,
              ROCKET_S5: 8,
            }
          : {
              R_77: 8,
              R_27: 6,
              R_73: 8,
              FAB_250: 4,
              FAB_500: 4,
              FAB_1500: 2,
              KAB_250: 4,
              KAB_500: 4,
              KAB_1500: 2,
              ROCKET_S8: 8,
              ROCKET_S5: 8,
            }
        : undefined;

    const b: BuildingEntity = {
      id: this.nextId++,
      faction,
      kind,
      lat,
      lng,
      hp: spec.hp,
      maxHp: spec.hp,
      isPowered: kind === 'SUBSTATION' || kind === 'DRONE_FACTORY' || kind === 'DEPLOY_POST',
      powerRadiusKm: spec.powerRadiusKm,
      prodTimer: 0,
      prodInterval: 6.0,
      droneStock:
        kind === 'AIRSTRIP' || kind === 'DEPOT' ? {} : undefined,
      droneBuildType: null,
      droneBuildTimer: 0,
      droneBuildDuration: 0,
      droneTargetBuildingId: null,
      ordnanceStock: starterOrdnance,
      ordnanceBuildType: null,
      ordnanceBuildTimer: 0,
      ordnanceBuildDuration: 0,
      visibleToPlayer: faction === this.playerFaction,
    };
    this.buildings.push(b);
    return b;
  }

  private spawnDroneTruck(
    lat: number,
    lng: number,
    faction: Faction
  ): DroneTruckEntity {
    const inRange = this.buildings.some(
      (b) =>
        b.faction === faction &&
        b.kind === 'DEPOT' &&
        geoDistKm(b, { lat, lng }) <= DEPOT_SUPPLY_RADIUS_KM
    );
    const truck: DroneTruckEntity = {
      id: this.nextId++,
      faction,
      lat,
      lng,
      dirX: 1,
      dirY: 0,
      speedKmS: 14,
      hp: 85,
      maxHp: 85,
      inDepotRange: inRange,
      reloadTimer: 0.4,
      droneStock: { FP_1: 0, PALIANYTSIA: 0, HORNET: 0 },
      roadPath: [],
      pathIndex: 0,
      visibleToPlayer: faction === this.playerFaction,
    };
    this.droneTrucks.push(truck);
    return truck;
  }

  private spawnJet(
    lat: number,
    lng: number,
    faction: Faction,
    jetType: JetType
  ): FighterJetEntity {
    const spec =
      UNITS_CATALOG[jetType.toLowerCase()] ??
      (faction === 'UA' ? UNITS_CATALOG.f_16 : UNITS_CATALOG.su_30);
    const dirX = faction === 'UA' ? 1 : -1;
    const wp = moveGeoByKm({ lat, lng }, dirX, 0, 95);
    const nearestStrip = this.findNearestBuilding(faction, { lat, lng }, 'AIRSTRIP');
    const landingStripId = nearestStrip ? nearestStrip.id : null;
    const jetLat = nearestStrip ? nearestStrip.lat : lat;
    const jetLng = nearestStrip ? nearestStrip.lng : lng;
    const isLanded = Boolean(nearestStrip);

    const defaultAam: MissileType =
      jetType === 'F_16' || jetType === 'JAS_39'
        ? 'AIM_120'
        : jetType === 'SU_27_UA' || jetType === 'SU_27_RU'
          ? 'R_27'
          : jetType === 'SU_30' || jetType === 'MIG_35'
            ? 'R_77'
            : 'R_73';
    const defaultGround: MissileType =
      jetType === 'SU_25'
        ? 'ROCKET_S8'
        : faction === 'UA'
          ? 'JDAM_ER'
          : 'KAB_500';

    const j: FighterJetEntity = {
      id: this.nextId++,
      faction,
      name: spec.name,
      jetType,
      lat: jetLat,
      lng: jetLng,
      dirX,
      dirY: 0,
      cruiseSpeedKmS: spec.maxSpeedKmS,
      afterburnerSpeedKmS: spec.afterburnerSpeedKmS ?? 64,
      altitudeM: isLanded ? 0 : spec.altitudeM,
      rcsM2: spec.rcsM2,
      fuel: 100,
      maxFuel: 100,
      afterburner: false,
      missiles: 6,
      maxMissiles: 6,
      selectedAamType: defaultAam,
      selectedGroundWeapon: defaultGround,
      groundAmmo: 4,
      maxGroundAmmo: 4,
      flares: 4,
      maxFlares: 4,
      flareTimer: 0,
      hp: spec.hp,
      maxHp: spec.hp,
      waypoint: wp,
      landingStripId,
      isLanded,
      refueling: isLanded,
      primaryAamName: spec.primaryWeapon ?? 'Р-73',
      heavyWeaponName: spec.heavyWeapon,
      visibleToPlayer: faction === this.playerFaction,
    };
    this.jets.push(j);
    return j;
  }

  private spawnHelicopter(
    lat: number,
    lng: number,
    faction: Faction,
    heliType: HelicopterType
  ): HelicopterEntity {
    const spec =
      UNITS_CATALOG[heliType.toLowerCase()] ??
      (faction === 'UA' ? UNITS_CATALOG.mi_24 : UNITS_CATALOG.ka_52);
    const dirX = faction === 'UA' ? 1 : -1;
    const nearestStrip = this.findNearestBuilding(faction, { lat, lng }, 'AIRSTRIP');
    const landingStripId = nearestStrip ? nearestStrip.id : null;
    const hLat = nearestStrip ? nearestStrip.lat : lat;
    const hLng = nearestStrip ? nearestStrip.lng : lng;
    const isLanded = Boolean(nearestStrip);

    const h: HelicopterEntity = {
      id: this.nextId++,
      faction,
      name: spec.name,
      heliType,
      lat: hLat,
      lng: hLng,
      dirX,
      dirY: 0,
      cruiseSpeedKmS: spec.maxSpeedKmS,
      altitudeM: isLanded ? 0 : spec.altitudeM,
      rcsM2: spec.rcsM2,
      fuel: 100,
      maxFuel: 100,
      missiles: 8,
      maxMissiles: 8,
      selectedGroundWeapon: 'ROCKET_S8',
      groundAmmo: 4,
      maxGroundAmmo: 4,
      flares: 4,
      maxFlares: 4,
      flareTimer: 0,
      hp: spec.hp,
      maxHp: spec.hp,
      waypoint: moveGeoByKm({ lat: hLat, lng: hLng }, dirX, 0, 50),
      landingStripId,
      isLanded,
      refueling: isLanded,
      fireCooldown: 0,
      lastShotTarget: null,
      shotFlashTimer: 0,
      visibleToPlayer: faction === this.playerFaction,
    };
    this.helicopters.push(h);
    return h;
  }

  private spawnHimars(lat: number, lng: number, faction: Faction): HimarsEntity {
    const bp = faction === 'UA' ? UNITS_CATALOG.himars : UNITS_CATALOG.iskander;
    const h: HimarsEntity = {
      id: this.nextId++,
      faction,
      name: bp.name,
      lat,
      lng,
      dirX: faction === 'UA' ? 1 : -1,
      dirY: 0,
      speedKmS: bp.maxSpeedKmS,
      hp: bp.hp,
      maxHp: bp.hp,
      mode: 'ATACMS',
      ammo: 1,
      maxAmmo: 1,
      reloadTimer: 0,
      fireCooldown: 0,
      roadPath: [],
      pathIndex: 0,
      targetPos: null,
      visibleToPlayer: faction === this.playerFaction,
    };
    this.himarsVehicles.push(h);
    return h;
  }

  private spawnDroneSwarm(
    olat: number,
    olng: number,
    route: GeoPos[],
    faction: Faction,
    droneType: DroneType = 'STRIKE',
    count = 5
  ): void {
    const typeSpec = DRONE_TYPES_CATALOG[droneType];
    const factionPrefix = faction === 'RU' ? 'Герань' : 'Лютый';
    const droneLabel =
      droneType === 'STRIKE'
        ? factionPrefix
        : typeSpec.shortName;

    for (let i = 0; i < count; i++) {
      const originJitter = moveGeoByKm(
        { lat: olat, lng: olng },
        (Math.random() - 0.5) * 2,
        (Math.random() - 0.5) * 2,
        10
      );
      const wps = route.map((pt) =>
        moveGeoByKm(
          pt,
          (Math.random() - 0.5) * 2,
          (Math.random() - 0.5) * 2,
          8
        )
      );
      const delta = geoDeltaKm(originJitter, wps[0]);
      const len = Math.hypot(delta.dxKm, delta.dyKm) || 1;
      this.drones.push({
        id: this.nextId++,
        faction,
        droneType,
        name: droneLabel,
        lat: originJitter.lat,
        lng: originJitter.lng,
        dirX: delta.dxKm / len,
        dirY: delta.dyKm / len,
        speedKmS: typeSpec.speedKmS,
        altitudeM: typeSpec.altitudeM,
        rcsM2: typeSpec.rcsM2,
        hp: typeSpec.hp,
        maxHp: typeSpec.hp,
        damage: typeSpec.damage,
        waypoints: wps,
        isJammed: false,
        ewTickTimer: 0,
        isInterceptor: Boolean(typeSpec.isInterceptor),
        targetDroneId: null,
        visibleToPlayer: faction === this.playerFaction,
      });
    }
  }

  private spawnSpecialMissile(
    lat: number,
    lng: number,
    tlat: number,
    tlng: number,
    faction: Faction,
    missileType: MissileType
  ): void {
    const spec = MISSILES_CATALOG[missileType];
    const delta = geoDeltaKm({ lat, lng }, { lat: tlat, lng: tlng });
    const len = Math.hypot(delta.dxKm, delta.dyKm) || 1;
    const fuelLeft = Math.max(4, (spec.rangeKm / spec.speedKmS) * 1.35);
    const altitudeM =
      spec.role === 'BALLISTIC'
        ? 15000
        : spec.role === 'CRUISE'
          ? 120
          : spec.role === 'ROCKET'
            ? 8000
            : 5000;
    this.missiles.push({
      id: this.nextId++,
      faction,
      name: spec.name,
      missileType,
      lat,
      lng,
      dirX: delta.dxKm / len,
      dirY: delta.dyKm / len,
      speedKmS: spec.speedKmS,
      turnRate: spec.role === 'BALLISTIC' ? 1.5 : spec.role === 'CRUISE' ? 2.4 : 3.6,
      fuelLeft,
      altitudeM,
      damage: spec.damage,
      isAntiRadiation: spec.role === 'ANTI_RAD',
      targetPos: { lat: tlat, lng: tlng },
      lockedTargetId: null,
      lockedTargetType: null,
      visibleToPlayer: faction === this.playerFaction,
    });
  }

  private spawnExplosion(lat: number, lng: number, color: string, large = false): void {
    tacticalAudio.playExplosion(large);
    this.spawnParticle(
      lat,
      lng,
      0,
      0,
      6,
      large ? 44 : 24,
      large ? 0.36 : 0.24,
      color,
      0.85,
      'ring'
    );
    const count = large ? 14 : 7;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 12 + Math.random() * (large ? 42 : 24);
      this.spawnParticle(
        lat,
        lng,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd,
        large ? 4 : 2.5,
        0.4,
        0.25 + Math.random() * 0.25,
        i % 2 === 0 ? '#FBBF24' : color,
        0.95,
        'spark'
      );
    }
  }

  private spawnParticle(
    lat: number,
    lng: number,
    vxKmS: number,
    vyKmS: number,
    size: number,
    endSize: number,
    maxLife: number,
    color: string,
    alpha: number,
    kind: TacticalParticle['kind']
  ): void {
    for (const p of this.particles) {
      if (!p.active) {
        p.active = true;
        p.lat = lat;
        p.lng = lng;
        p.vxKmS = vxKmS;
        p.vyKmS = vyKmS;
        p.size = size;
        p.endSize = endSize;
        p.life = maxLife;
        p.maxLife = maxLife;
        p.color = color;
        p.alpha = alpha;
        p.kind = kind;
        return;
      }
    }
  }

  private getSelectedJet(): FighterJetEntity | null {
    if (this.selectedJetId === null) return null;
    return this.jets.find((j) => j.id === this.selectedJetId) ?? null;
  }

  private getSelectedHelicopter(): HelicopterEntity | null {
    if (this.selectedHelicopterId === null) return null;
    return this.helicopters.find((h) => h.id === this.selectedHelicopterId) ?? null;
  }

  // ==================== SIMULATION LOOP ====================
  private startLoop(): void {
    this.lastTimestamp = performance.now();
    const loop = (now: number) => {
      const rawDt = Math.min(Math.max((now - this.lastTimestamp) / 1000, 0), 0.05);
      this.lastTimestamp = now;

      this.update(rawDt);
      this.render();

      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  private update(rawDt: number): void {
    this.elapsedReal += rawDt;

    if (this.statusToastTimer > 0) {
      this.statusToastTimer = Math.max(0, this.statusToastTimer - rawDt);
      if (this.statusToastTimer === 0) this.statusToast = null;
    }

    if (this.phase === 'TITLE_MENU') {
      for (const j of this.jets) {
        const next = rotateToward(j.dirX, j.dirY, -j.dirY, j.dirX, 0.35 * rawDt);
        j.dirX = next.x;
        j.dirY = next.y;
        const nextPos = moveGeoByKm(
          j,
          j.dirX,
          j.dirY,
          j.cruiseSpeedKmS * 0.6 * rawDt
        );
        j.lat = nextPos.lat;
        j.lng = nextPos.lng;
      }
      return;
    }

    // Keyboard camera panning over Google Maps
    if ((this.phase === 'PLAYING' || this.phase === 'PAUSED') && this.mapInstance) {
      let cx = 0;
      let cy = 0;
      if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) cy -= 1;
      if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) cy += 1;
      if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) cx -= 1;
      if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) cx += 1;
      if (cx !== 0 || cy !== 0) {
        const len = Math.hypot(cx, cy);
        const speedPx = 620 * rawDt;
        this.mapInstance.panBy((cx / len) * speedPx, (cy / len) * speedPx);
      }
    }

    if (this.phase !== 'PLAYING' || this.timeScale === 0) {
      return;
    }

    const dt = rawDt * this.timeScale;
    this.matchElapsedSec += dt;

    // 1. Passive income
    this.incomeTimer += dt;
    if (this.incomeTimer >= 1.0) {
      this.incomeTimer -= 1.0;
      this.budgets.UA += 48;
      this.budgets.RU += 48;
    }

    // 2. Power grid & logistics convoys
    this.updateBuildingsAndPower(dt);
    this.updateTrucks(dt);
    this.updateRoadDrones(dt);
    this.updateDroneTrucks(dt);

    // 3. AI Opponent
    if (this.gameMode === 'PVE') {
      this.updateAiController(dt);
    }

    // 4. Units & Combat
    this.updateDrones(dt);
    this.updateJets(dt);
    this.updateHelicopters(dt);
    this.updateHimars(dt);
    this.updateRadarsAndAa(dt);
    this.updateMissiles(dt);
    this.updateParticles(dt);

    // 5. Fog of War visibility
    this.updateFogOfWar();

    // 6. Victory / Defeat in PvE
    if (this.gameMode === 'PVE') {
      const enemyFaction: Faction = this.playerFaction === 'UA' ? 'RU' : 'UA';
      const playerCore = this.buildings.filter(
        (b) =>
          b.faction === this.playerFaction &&
          (b.kind === 'FACTORY' || b.kind === 'DEPOT')
      ).length;
      const enemyCore = this.buildings.filter(
        (b) =>
          b.faction === enemyFaction &&
          (b.kind === 'FACTORY' || b.kind === 'DEPOT')
      ).length;

      if (enemyCore === 0) {
        this.phase = 'VICTORY';
        this.emitHud(true);
        return;
      } else if (playerCore === 0) {
        this.phase = 'DEFEAT';
        this.emitHud(true);
        return;
      }
    }

    this.hudSyncTimer += rawDt;
    if (this.hudSyncTimer >= 0.1) {
      this.hudSyncTimer = 0;
      this.emitHud(false);
    }
  }

  private updateBuildingsAndPower(dt: number): void {
    const substations = this.buildings.filter((b) => b.kind === 'SUBSTATION');
    const depots = this.buildings.filter((b) => b.kind === 'DEPOT');

    for (const b of this.buildings) {
      if (b.kind === 'SUBSTATION') {
        b.isPowered = true;
        continue;
      }
      if (b.kind === 'FACTORY') {
        b.isPowered = substations.some(
          (sub) =>
            sub.faction === b.faction &&
            geoDistKm(sub, b) <= sub.powerRadiusKm
        );
        if (b.isPowered) {
          b.prodTimer += dt;
          if (b.prodTimer >= b.prodInterval) {
            b.prodTimer = 0;
            this.dispatchSupplyTruck(b, depots);
          }
        }
      } else if (b.kind === 'DRONE_FACTORY' && b.droneBuildType) {
        b.droneBuildTimer = (b.droneBuildTimer ?? 0) + dt;
        const duration = b.droneBuildDuration ?? 4.5;
        if (b.droneBuildTimer >= duration) {
          const builtType = b.droneBuildType;
          const spec = DRONE_TYPES_CATALOG[builtType];
          const targetKind: BuildingKind =
            spec.deliveryTarget === 'DEPOT' ? 'DEPOT' : 'AIRSTRIP';
          const targetBuilding =
            this.buildings.find(
              (s) => s.id === b.droneTargetBuildingId && s.kind === targetKind
            ) ?? this.findNearestBuilding(b.faction, b, targetKind);

          b.droneBuildType = null;
          b.droneBuildTimer = 0;
          b.droneBuildDuration = 0;
          b.droneTargetBuildingId = null;

          if (targetBuilding) {
            this.dispatchRoadDrones(
              b,
              targetBuilding,
              builtType,
              spec.deliveryTarget
            );
          } else if (b.faction === this.playerFaction) {
            this.showToast(
              spec.deliveryTarget === 'DEPOT'
                ? 'Сборка завершена, но нет Склада для доставки'
                : 'Сборка завершена, но нет ВПП для доставки'
            );
          }
        }
      } else if (b.kind === 'AIRSTRIP' && b.ordnanceBuildType) {
        b.ordnanceBuildTimer = (b.ordnanceBuildTimer ?? 0) + dt;
        const duration = b.ordnanceBuildDuration ?? 3.0;
        if (b.ordnanceBuildTimer >= duration) {
          const builtMissile = b.ordnanceBuildType;
          const spec = MISSILES_CATALOG[builtMissile];
          const batch = spec.batchSize ?? 2;
          if (!b.ordnanceStock) b.ordnanceStock = {};
          b.ordnanceStock[builtMissile] = (b.ordnanceStock[builtMissile] ?? 0) + batch;
          b.ordnanceBuildType = null;
          b.ordnanceBuildTimer = 0;
          b.ordnanceBuildDuration = 0;
          if (b.faction === this.playerFaction) {
            tacticalAudio.playSupplyDelivered();
            this.showToast(`На Аэродроме готово: ${batch}× ${spec.name}`);
          }
        }
      }
    }
  }

  private dispatchRoadDrones(
    factory: BuildingEntity,
    targetBuilding: BuildingEntity,
    droneType: DroneType,
    destinationKind: DroneDestinationKind
  ): void {
    const cachedPath = getCachedRoadRoute(
      { lat: factory.lat, lng: factory.lng },
      { lat: targetBuilding.lat, lng: targetBuilding.lng }
    );
    const delta = geoDeltaKm(factory, targetBuilding);
    const len = Math.hypot(delta.dxKm, delta.dyKm) || 1;
    const spawnedColumn: RoadDroneEntity[] = [];

    // 5 manufactured drones drive strictly along Google Maps roads to Depot or Airstrip
    for (let i = 0; i < 5; i++) {
      const unit: RoadDroneEntity = {
        id: this.nextId++,
        faction: factory.faction,
        droneType,
        destinationKind,
        targetBuildingId: targetBuilding.id,
        lat: factory.lat,
        lng: factory.lng,
        dirX: delta.dxKm / len,
        dirY: delta.dyKm / len,
        speedKmS: 16,
        roadPath: cachedPath ?? [],
        pathIndex: 1,
        delayTimer: 0.25 + i * 0.42,
        hp: 30,
        visibleToPlayer: factory.faction === this.playerFaction,
      };
      this.roadDrones.push(unit);
      spawnedColumn.push(unit);
    }

    if (factory.faction === this.playerFaction) {
      const spec = DRONE_TYPES_CATALOG[droneType];
      const destLabel = destinationKind === 'DEPOT' ? 'Склад' : 'ВПП';
      this.showToast(`5× ${spec.shortName} выехали по дороге на ${destLabel}`);
    }

    if (!cachedPath) {
      computeRoadRoute(
        { lat: factory.lat, lng: factory.lng },
        { lat: targetBuilding.lat, lng: targetBuilding.lng }
      ).then((roadPoints) => {
        if (roadPoints.length < 2) return;
        for (const u of spawnedColumn) {
          if (!this.roadDrones.includes(u)) continue;
          u.roadPath = roadPoints;
          u.pathIndex = 1;
        }
      });
    }
  }

  private updateRoadDrones(dt: number): void {
    for (let i = this.roadDrones.length - 1; i >= 0; i--) {
      const d = this.roadDrones[i];
      const requiredKind: BuildingKind =
        d.destinationKind === 'DEPOT' ? 'DEPOT' : 'AIRSTRIP';
      const targetBuilding = this.buildings.find(
        (b) => b.id === d.targetBuildingId && b.kind === requiredKind
      );
      if (!targetBuilding || d.hp <= 0) {
        this.roadDrones.splice(i, 1);
        continue;
      }

      if (d.roadPath.length < 2) continue;

      if (d.delayTimer > 0) {
        d.delayTimer = Math.max(0, d.delayTimer - dt);
        continue;
      }

      let remainingKm = d.speedKmS * dt;
      while (remainingKm > 0 && d.pathIndex < d.roadPath.length) {
        const targetPt = d.roadPath[d.pathIndex];
        const delta = geoDeltaKm(d, targetPt);
        const segDist = Math.hypot(delta.dxKm, delta.dyKm);

        if (segDist <= remainingKm) {
          d.lat = targetPt.lat;
          d.lng = targetPt.lng;
          remainingKm -= segDist;
          d.pathIndex += 1;
        } else {
          d.dirX = delta.dxKm / (segDist || 1);
          d.dirY = delta.dyKm / (segDist || 1);
          const moved = moveGeoByKm(d, d.dirX, d.dirY, remainingKm);
          d.lat = moved.lat;
          d.lng = moved.lng;
          remainingKm = 0;
        }
      }

      if (d.pathIndex >= d.roadPath.length || geoDistKm(d, targetBuilding) < 4) {
        if (!targetBuilding.droneStock) {
          targetBuilding.droneStock = {};
        }
        targetBuilding.droneStock[d.droneType] =
          (targetBuilding.droneStock[d.droneType] ?? 0) + 1;
        if (d.faction === this.playerFaction) {
          tacticalAudio.playSupplyDelivered();
        }
        this.roadDrones.splice(i, 1);
      }
    }
  }

  private updateDroneTrucks(dt: number): void {
    const truckDroneTypes: DroneType[] = ['FP_1', 'PALIANYTSIA'];

    for (let i = this.droneTrucks.length - 1; i >= 0; i--) {
      const t = this.droneTrucks[i];
      if (t.hp <= 0) {
        if (this.selectedTruckId === t.id) {
          this.selectedTruckId = null;
          this.truckDroneType = null;
          this.truckTargetPos = null;
        }
        this.droneTrucks.splice(i, 1);
        continue;
      }

      // Move along Google Maps road path if ordered by right-click
      if (t.roadPath.length >= 2 && t.pathIndex < t.roadPath.length) {
        let remainingKm = t.speedKmS * dt;
        while (remainingKm > 0 && t.pathIndex < t.roadPath.length) {
          const targetPt = t.roadPath[t.pathIndex];
          const delta = geoDeltaKm(t, targetPt);
          const segDist = Math.hypot(delta.dxKm, delta.dyKm);
          if (segDist <= remainingKm) {
            t.lat = targetPt.lat;
            t.lng = targetPt.lng;
            remainingKm -= segDist;
            t.pathIndex += 1;
          } else {
            t.dirX = delta.dxKm / (segDist || 1);
            t.dirY = delta.dyKm / (segDist || 1);
            const moved = moveGeoByKm(t, t.dirX, t.dirY, remainingKm);
            t.lat = moved.lat;
            t.lng = moved.lng;
            remainingKm = 0;
          }
        }
        if (t.pathIndex >= t.roadPath.length) {
          t.roadPath = [];
          t.pathIndex = 0;
        }
      }

      // Check if within supply radius (75 km) of any friendly DEPOT
      const nearbyDepots = this.buildings.filter(
        (b) =>
          b.faction === t.faction &&
          b.kind === 'DEPOT' &&
          geoDistKm(b, t) <= DEPOT_SUPPLY_RADIUS_KM
      );
      t.inDepotRange = nearbyDepots.length > 0;

      if (t.inDepotRange) {
        t.reloadTimer -= dt;
        if (t.reloadTimer <= 0) {
          t.reloadTimer = 0.55;
          for (const dtType of truckDroneTypes) {
            const cur = t.droneStock[dtType] ?? 0;
            if (cur >= 10) continue;
            const donor = nearbyDepots.find(
              (d) => (d.droneStock?.[dtType] ?? 0) > 0
            );
            if (donor && donor.droneStock) {
              donor.droneStock[dtType] = (donor.droneStock[dtType] ?? 1) - 1;
              t.droneStock[dtType] = cur + 1;
              if (t.faction === this.playerFaction) {
                tacticalAudio.playSupplyDelivered();
              }
              break;
            }
          }
        }
      }
    }
  }

  private dispatchSupplyTruck(
    factory: BuildingEntity,
    depots: BuildingEntity[]
  ): void {
    const friendlyDepots = depots.filter((d) => d.faction === factory.faction);
    if (friendlyDepots.length === 0) return;

    let best = friendlyDepots[0];
    let bestD = geoDistKm(factory, best);
    for (const d of friendlyDepots) {
      const dd = geoDistKm(factory, d);
      if (dd < bestD) {
        bestD = dd;
        best = d;
      }
    }

    const cachedPath = getCachedRoadRoute(
      { lat: factory.lat, lng: factory.lng },
      { lat: best.lat, lng: best.lng }
    );
    const delta = geoDeltaKm(factory, best);
    const len = Math.hypot(delta.dxKm, delta.dyKm) || 1;
    const truck: SupplyTruckEntity = {
      id: this.nextId++,
      faction: factory.faction,
      lat: factory.lat,
      lng: factory.lng,
      dirX: delta.dxKm / len,
      dirY: delta.dyKm / len,
      speedKmS: 14,
      cargoAmmo: 120,
      targetDepotId: best.id,
      roadPath: cachedPath ?? [],
      pathIndex: 1,
      roadReady: Boolean(cachedPath),
      hp: 30,
      visibleToPlayer: factory.faction === this.playerFaction,
    };
    this.trucks.push(truck);

    if (!cachedPath) {
      computeRoadRoute(
        { lat: factory.lat, lng: factory.lng },
        { lat: best.lat, lng: best.lng }
      ).then((roadPoints) => {
        if (!this.trucks.includes(truck)) return;
        if (roadPoints.length >= 2) {
          truck.roadPath = roadPoints;
          truck.pathIndex = 1;
          truck.roadReady = true;
        } else {
          truck.roadPath = [
            { lat: factory.lat, lng: factory.lng },
            { lat: best.lat, lng: best.lng },
          ];
          truck.pathIndex = 1;
          truck.roadReady = true;
        }
      });
    }
  }

  private updateTrucks(dt: number): void {
    for (let i = this.trucks.length - 1; i >= 0; i--) {
      const t = this.trucks[i];
      const depot = this.buildings.find((b) => b.id === t.targetDepotId);
      if (!depot || t.hp <= 0) {
        this.trucks.splice(i, 1);
        continue;
      }

      if (!t.roadReady || t.roadPath.length < 2) {
        continue;
      }

      let remainingKm = t.speedKmS * dt;
      while (remainingKm > 0 && t.pathIndex < t.roadPath.length) {
        const targetPt = t.roadPath[t.pathIndex];
        const delta = geoDeltaKm(t, targetPt);
        const segDist = Math.hypot(delta.dxKm, delta.dyKm);

        if (segDist <= remainingKm) {
          t.lat = targetPt.lat;
          t.lng = targetPt.lng;
          remainingKm -= segDist;
          t.pathIndex += 1;
        } else {
          t.dirX = delta.dxKm / (segDist || 1);
          t.dirY = delta.dyKm / (segDist || 1);
          const moved = moveGeoByKm(t, t.dirX, t.dirY, remainingKm);
          t.lat = moved.lat;
          t.lng = moved.lng;
          remainingKm = 0;
        }
      }

      if (t.pathIndex >= t.roadPath.length || geoDistKm(t, depot) < 4) {
        this.ammos[t.faction] += t.cargoAmmo;
        if (t.faction === this.playerFaction) {
          tacticalAudio.playSupplyDelivered();
        }
        this.trucks.splice(i, 1);
      }
    }
  }

  private updateAiController(dt: number): void {
    const aiFaction: Faction = this.playerFaction === 'UA' ? 'RU' : 'UA';
    const enemyFaction = this.playerFaction;

    this.aiDecisionTimer -= dt;
    if (this.aiDecisionTimer <= 0) {
      this.aiDecisionTimer = 4.6;
      const aiBuildings = this.buildings.filter((b) => b.faction === aiFaction);
      const aiRadars = this.radars.filter((r) => r.faction === aiFaction);
      const aiSams = this.samBatteries.filter((s) => s.faction === aiFaction);
      const aiJets = this.jets.filter((j) => j.faction === aiFaction);
      const aiHelis = this.helicopters.filter((h) => h.faction === aiFaction);
      const aiMaa = this.mobileAas.filter((m) => m.faction === aiFaction);

      const subs = aiBuildings.filter((b) => b.kind === 'SUBSTATION');
      const facs = aiBuildings.filter((b) => b.kind === 'FACTORY');
      const depots = aiBuildings.filter((b) => b.kind === 'DEPOT');

      const minLat = aiFaction === 'RU' ? 47.0 : 48.2;
      const maxLat = aiFaction === 'RU' ? 54.8 : 51.4;
      const minLng = aiFaction === 'RU' ? 36.2 : 24.5;
      const maxLng = aiFaction === 'RU' ? 42.0 : 34.5;

      if (subs.length < 2 && this.budgets[aiFaction] >= 800) {
        const plat = minLat + Math.random() * (maxLat - minLat);
        const plng = minLng + Math.random() * (maxLng - minLng);
        if (this.validateBuildSpot(plat, plng, 'SUB', aiFaction).valid) {
          this.budgets[aiFaction] -= 800;
          this.spawnBuilding(plat, plng, aiFaction, 'SUBSTATION');
          return;
        }
      }

      if (depots.length < 2 && this.budgets[aiFaction] >= 900) {
        const plat = minLat + Math.random() * (maxLat - minLat);
        const plng = minLng + Math.random() * (maxLng - minLng);
        if (this.validateBuildSpot(plat, plng, 'DEPOT', aiFaction).valid) {
          this.budgets[aiFaction] -= 900;
          this.spawnBuilding(plat, plng, aiFaction, 'DEPOT');
          return;
        }
      }

      if (facs.length < 2 && subs.length > 0 && this.budgets[aiFaction] >= 1500) {
        const sub = subs[Math.floor(Math.random() * subs.length)];
        const ang = Math.random() * Math.PI * 2;
        const pt = moveGeoByKm(sub, Math.cos(ang), Math.sin(ang), 45);
        if (this.validateBuildSpot(pt.lat, pt.lng, 'FAC', aiFaction).valid) {
          this.budgets[aiFaction] -= 1500;
          this.spawnBuilding(pt.lat, pt.lng, aiFaction, 'FACTORY');
          return;
        }
      }

      if (aiRadars.length < 3 && this.budgets[aiFaction] >= 1100) {
        const plat = minLat + Math.random() * (maxLat - minLat);
        const plng = minLng + Math.random() * (maxLng - minLng);
        if (this.validateBuildSpot(plat, plng, 'RADAR', aiFaction).valid) {
          const rType: RadarType = aiFaction === 'RU' ? 'S400_RADAR' : 'PATRIOT_RADAR';
          this.budgets[aiFaction] -= RADARS_CATALOG[rType].costBudget;
          this.spawnRadar(plat, plng, aiFaction, rType);
          return;
        }
      }

      if (aiSams.length < 3 && this.budgets[aiFaction] >= 1300) {
        const anchor = aiRadars[Math.floor(Math.random() * Math.max(1, aiRadars.length))];
        const plat = anchor ? anchor.lat + (Math.random() - 0.5) * 0.4 : minLat + Math.random() * (maxLat - minLat);
        const plng = anchor ? anchor.lng + (Math.random() - 0.5) * 0.4 : minLng + Math.random() * (maxLng - minLng);
        if (this.validateBuildSpot(plat, plng, 'SAM', aiFaction).valid) {
          const sType: SamType = aiFaction === 'RU' ? 'S400' : 'PATRIOT';
          this.budgets[aiFaction] -= SAMS_CATALOG[sType].costBudget;
          this.spawnSamBattery(plat, plng, aiFaction, sType);
          return;
        }
      }

      if (aiMaa.length < 3 && this.budgets[aiFaction] >= 750) {
        const plat = minLat + Math.random() * (maxLat - minLat);
        const plng = minLng + Math.random() * (maxLng - minLng);
        if (this.validateBuildSpot(plat, plng, 'MAA', aiFaction).valid) {
          const aaType: MobileAaType =
            aiFaction === 'RU'
              ? Math.random() > 0.45 ? 'PANTSIR_S1' : 'TUNGUSKA'
              : Math.random() > 0.45 ? 'GEPARD' : 'SKYNEX';
          this.budgets[aiFaction] -= 700;
          this.spawnMobileAa(plat, plng, aiFaction, aaType);
          return;
        }
      }

      if (aiHelis.length < 1 && this.budgets[aiFaction] >= 1800) {
        this.budgets[aiFaction] -= 1800;
        const heli = this.spawnHelicopter(
          aiFaction === 'RU' ? 51.3 : 50.0,
          aiFaction === 'RU' ? 38.8 : 32.6,
          aiFaction,
          aiFaction === 'RU' ? 'KA_52' : 'MI_24'
        );
        heli.isLanded = false;
        heli.landingStripId = null;
        heli.altitudeM = 140;
      }

      if (aiJets.length < 1 && this.budgets[aiFaction] >= 2700) {
        this.budgets[aiFaction] -= 2700;
        const jType: JetType =
          aiFaction === 'RU'
            ? Math.random() > 0.4 ? 'SU_30' : 'SU_34'
            : Math.random() > 0.4 ? 'F_16' : 'JAS_39';
        const jet = this.spawnJet(
          aiFaction === 'RU' ? 51.4 : 50.1,
          aiFaction === 'RU' ? 38.6 : 30.8,
          aiFaction,
          jType
        );
        jet.isLanded = false;
        jet.landingStripId = null;
        jet.altitudeM = 5000;
      }
    }

    // Coordinated strikes
    this.aiStrikeTimer -= dt;
    if (this.aiStrikeTimer <= 0) {
      this.aiStrikeTimer = 17 + Math.random() * 8;
      const playerTargets = this.buildings.filter(
        (b) => b.faction === enemyFaction
      );
      if (playerTargets.length === 0) return;
      const target =
        playerTargets[Math.floor(Math.random() * playerTargets.length)];

      // Launch interceptor drones if player has drones in flight
      const enemyDrones = this.drones.filter(
        (d) => d.faction === enemyFaction && !d.isInterceptor
      );
      if (enemyDrones.length >= 3 && this.ammos[aiFaction] >= 135) {
        this.ammos[aiFaction] -= 135;
        const origin = this.pickDroneLaunchOrigin(
          aiFaction,
          enemyDrones[0].lat,
          enemyDrones[0].lng
        );
        this.spawnDroneSwarm(
          origin.lat,
          origin.lng,
          [{ lat: enemyDrones[0].lat, lng: enemyDrones[0].lng }],
          aiFaction,
          aiFaction === 'RU' ? 'ELKA' : 'P1SUN',
          3
        );
      }

      if (this.ammos[aiFaction] >= 150) {
        this.ammos[aiFaction] -= 150;
        const origin = this.pickDroneLaunchOrigin(aiFaction, target.lat, target.lng);
        const flankLat = Math.random() > 0.5 ? -1.4 : 1.4;
        const midLat = clamp(
          (origin.lat + target.lat) * 0.5 + flankLat,
          THEATER_BOUNDS.minLat + 0.5,
          THEATER_BOUNDS.maxLat - 0.5
        );
        const midLng = (origin.lng + target.lng) * 0.5;
        const strikeTypes: DroneType[] =
          aiFaction === 'RU'
            ? ['STRIKE', 'SHAHED_136', 'SHAHED_236', 'LANCET']
            : ['LIUTYI', 'FP_1', 'HORNET'];
        const chosenDrone =
          strikeTypes[Math.floor(Math.random() * strikeTypes.length)];
        this.spawnDroneSwarm(
          origin.lat,
          origin.lng,
          [
            { lat: midLat, lng: midLng },
            { lat: target.lat, lng: target.lng },
          ],
          aiFaction,
          chosenDrone,
          5
        );
      }

      // Occasional AI cruise / ballistic missile strike
      if (this.budgets[aiFaction] >= 1400 && Math.random() < 0.35) {
        const origin = this.pickDroneLaunchOrigin(aiFaction, target.lat, target.lng);
        if (geoDistKm(origin, target) <= 320) {
          const mType: MissileType =
            aiFaction === 'RU'
              ? Math.random() > 0.5 ? 'ISKANDER' : 'KALIBR'
              : Math.random() > 0.5 ? 'NEPTUNE' : 'SAPSAN';
          this.budgets[aiFaction] -= MISSILES_CATALOG[mType].costBudget;
          this.spawnSpecialMissile(
            origin.lat,
            origin.lng,
            target.lat,
            target.lng,
            aiFaction,
            mType
          );
        }
      }

      const aiJets = this.jets.filter((j) => j.faction === aiFaction);
      const activePlayerRadars = this.radars.filter(
        (r) => r.faction === enemyFaction && r.radarActive
      );
      if (aiJets.length > 0 && activePlayerRadars.length > 0) {
        const jet = aiJets[0];
        if (jet.isLanded) {
          jet.isLanded = false;
          jet.landingStripId = null;
          jet.altitudeM = 5000;
        }
        const tr =
          activePlayerRadars[
            Math.floor(Math.random() * activePlayerRadars.length)
          ];
        jet.waypoint = moveGeoByKm(tr, aiFaction === 'RU' ? 1 : -1, 0, 110);
        if (jet.missiles > 0 && geoDistKm(jet, tr) < 230) {
          jet.missiles -= 1;
          this.spawnSpecialMissile(
            jet.lat,
            jet.lng,
            tr.lat,
            tr.lng,
            aiFaction,
            aiFaction === 'RU' ? 'KH_31P' : 'STORM_SHADOW'
          );
        }
      }
    }
  }

  private updateDrones(dt: number): void {
    for (let i = this.drones.length - 1; i >= 0; i--) {
      const d = this.drones[i];
      if (d.hp <= 0 || d.waypoints.length === 0) {
        this.drones.splice(i, 1);
        continue;
      }

      // Interceptor drones (P1Sun / Элка) actively hunt enemy drones in flight
      if (d.isInterceptor) {
        let targetDrone: DroneEntity | null = null;
        let bestDist = 260;
        for (const other of this.drones) {
          if (other.faction !== d.faction && !other.isInterceptor && other.hp > 0) {
            const dist = geoDistKm(d, other);
            if (dist < bestDist) {
              bestDist = dist;
              targetDrone = other;
            }
          }
        }
        if (targetDrone) {
          const delta = geoDeltaKm(d, targetDrone);
          const next = rotateToward(
            d.dirX,
            d.dirY,
            delta.dxKm,
            delta.dyKm,
            5.2 * dt
          );
          d.dirX = next.x;
          d.dirY = next.y;
          const moved = moveGeoByKm(d, d.dirX, d.dirY, d.speedKmS * dt);
          d.lat = moved.lat;
          d.lng = moved.lng;

          if (geoDistKm(d, targetDrone) < 10) {
            targetDrone.hp -= d.damage;
            this.dronesIntercepted += 1;
            if (d.visibleToPlayer || targetDrone.visibleToPlayer) {
              this.spawnExplosion(targetDrone.lat, targetDrone.lng, '#38BDF8', false);
            }
            this.drones.splice(i, 1);
          }
          continue;
        }
      }

      d.isJammed = this.ewStations.some(
        (ew) => ew.faction !== d.faction && geoDistKm(ew, d) <= ew.radiusKm
      );

      if (d.isJammed) {
        const wobble = (Math.random() * 2 - 1) * 2.1 * dt;
        const ang = Math.atan2(d.dirY, d.dirX) + wobble;
        d.dirX = Math.cos(ang);
        d.dirY = Math.sin(ang);
        d.ewTickTimer += dt;
        if (d.ewTickTimer >= 2.0) {
          d.ewTickTimer = 0;
          if (Math.random() <= 0.3) {
            this.dronesIntercepted += 1;
            if (d.visibleToPlayer) {
              this.spawnExplosion(d.lat, d.lng, '#FACC15', false);
            }
            this.drones.splice(i, 1);
            continue;
          }
        }
      } else {
        d.ewTickTimer = 0;
        const wp = d.waypoints[0];
        const delta = geoDeltaKm(d, wp);
        const next = rotateToward(
          d.dirX,
          d.dirY,
          delta.dxKm,
          delta.dyKm,
          3.2 * dt
        );
        d.dirX = next.x;
        d.dirY = next.y;
      }

      const moved = moveGeoByKm(d, d.dirX, d.dirY, d.speedKmS * dt);
      d.lat = moved.lat;
      d.lng = moved.lng;

      const wp = d.waypoints[0];
      if (geoDistKm(d, wp) < 10) {
        if (d.waypoints.length > 1) {
          d.waypoints.shift();
        } else {
          this.detonateDrone(d);
          this.drones.splice(i, 1);
        }
      }
    }
  }

  private detonateDrone(d: DroneEntity): void {
    let hitAny = false;
    for (let i = this.buildings.length - 1; i >= 0; i--) {
      const b = this.buildings[i];
      if (b.faction !== d.faction && geoDistKm(b, d) < 22) {
        b.hp -= d.damage;
        hitAny = true;
        if (b.hp <= 0) {
          if (b.faction !== this.playerFaction) this.enemyTargetsDestroyed += 1;
          this.spawnExplosion(b.lat, b.lng, '#F97316', true);
          this.buildings.splice(i, 1);
        }
        break;
      }
    }
    if (!hitAny) {
      for (let i = this.radars.length - 1; i >= 0; i--) {
        const r = this.radars[i];
        if (r.faction !== d.faction && geoDistKm(r, d) < 22) {
          r.hp -= d.damage * 0.85;
          hitAny = true;
          if (r.hp <= 0) {
            if (r.faction !== this.playerFaction) this.enemyTargetsDestroyed += 1;
            this.spawnExplosion(r.lat, r.lng, '#EF4444', true);
            this.radars.splice(i, 1);
          }
          break;
        }
      }
    }
    if (!hitAny) {
      for (let i = this.samBatteries.length - 1; i >= 0; i--) {
        const s = this.samBatteries[i];
        if (s.faction !== d.faction && geoDistKm(s, d) < 22) {
          s.hp -= d.damage * 0.85;
          hitAny = true;
          if (s.hp <= 0) {
            if (s.faction !== this.playerFaction) this.enemyTargetsDestroyed += 1;
            this.spawnExplosion(s.lat, s.lng, '#EF4444', true);
            this.samBatteries.splice(i, 1);
          }
          break;
        }
      }
    }
    if (!hitAny) {
      for (let i = this.himarsVehicles.length - 1; i >= 0; i--) {
        const h = this.himarsVehicles[i];
        if (h.faction !== d.faction && geoDistKm(h, d) < 20) {
          h.hp -= d.damage;
          hitAny = true;
          if (h.hp <= 0) {
            if (h.faction !== this.playerFaction) this.enemyTargetsDestroyed += 1;
            this.himarsVehicles.splice(i, 1);
          }
          break;
        }
      }
    }
    if (!hitAny) {
      for (let i = this.trucks.length - 1; i >= 0; i--) {
        const t = this.trucks[i];
        if (t.faction !== d.faction && geoDistKm(t, d) < 18) {
          t.hp -= d.damage;
          hitAny = true;
          if (t.hp <= 0) this.trucks.splice(i, 1);
          break;
        }
      }
    }
    if (!hitAny) {
      for (let i = this.droneTrucks.length - 1; i >= 0; i--) {
        const t = this.droneTrucks[i];
        if (t.faction !== d.faction && geoDistKm(t, d) < 18) {
          t.hp -= d.damage;
          hitAny = true;
          if (t.hp <= 0) this.droneTrucks.splice(i, 1);
          break;
        }
      }
    }
    if (d.visibleToPlayer || hitAny) {
      this.spawnExplosion(d.lat, d.lng, '#FB7185', false);
    }
  }

  private updateJets(dt: number): void {
    const airstrips = this.buildings.filter((b) => b.kind === 'AIRSTRIP');

    for (let i = this.jets.length - 1; i >= 0; i--) {
      const j = this.jets[i];
      if (j.hp <= 0) {
        if (j.faction !== this.playerFaction) this.enemyTargetsDestroyed += 1;
        this.spawnExplosion(j.lat, j.lng, '#F97316', true);
        if (this.selectedJetId === j.id) this.selectedJetId = null;
        this.jets.splice(i, 1);
        continue;
      }

      if (j.flareTimer > 0) j.flareTimer = Math.max(0, j.flareTimer - dt);

      if (j.landingStripId !== null) {
        const targetStrip = airstrips.find((s) => s.id === j.landingStripId);
        if (!targetStrip) {
          j.landingStripId = null;
          j.isLanded = false;
          j.altitudeM = 5000;
        } else {
          j.waypoint = { lat: targetStrip.lat, lng: targetStrip.lng };
          const distToStrip = geoDistKm(j, targetStrip);
          if (!j.isLanded && distToStrip < 10) {
            j.isLanded = true;
            j.lat = targetStrip.lat;
            j.lng = targetStrip.lng;
            j.altitudeM = 0;
            j.afterburner = false;
            j.dirX = 1;
            j.dirY = 0;
            if (j.faction === this.playerFaction) {
              this.showToast(`${j.name} совершил посадку на ВПП`);
            }
          } else if (!j.isLanded) {
            j.altitudeM = Math.round(5000 * clamp(distToStrip / 40, 0.08, 1));
          }
        }
      } else if (!j.isLanded) {
        j.altitudeM = 5000;
      }

      if (j.isLanded) {
        j.refueling = true;
        j.fuel = Math.min(j.maxFuel, j.fuel + 35 * dt);
        j.hp = Math.min(j.maxHp, j.hp + 8 * dt);
        const strip = airstrips.find((s) => s.id === j.landingStripId) ?? airstrips.find((s) => s.faction === j.faction && geoDistKm(s, j) < 18);
        const aamType = j.selectedAamType ?? (j.faction === 'UA' ? 'AIM_120' : 'R_77');
        const groundType = j.selectedGroundWeapon ?? (j.faction === 'UA' ? 'JDAM_ER' : 'KAB_500');
        if (j.missiles < j.maxMissiles && Math.random() < 2.2 * dt) {
          if (strip?.ordnanceStock && (strip.ordnanceStock[aamType] ?? 0) > 0) {
            strip.ordnanceStock[aamType] = (strip.ordnanceStock[aamType] ?? 1) - 1;
            j.missiles += 1;
          } else if (this.gameMode === 'SANDBOX' || Math.random() < 0.25) {
            j.missiles += 1;
          }
        }
        const maxG = j.maxGroundAmmo ?? 4;
        if ((j.groundAmmo ?? 0) < maxG && Math.random() < 2.0 * dt) {
          if (strip?.ordnanceStock && (strip.ordnanceStock[groundType] ?? 0) > 0) {
            strip.ordnanceStock[groundType] = (strip.ordnanceStock[groundType] ?? 1) - 1;
            j.groundAmmo = (j.groundAmmo ?? 0) + 1;
          } else if (this.gameMode === 'SANDBOX' || Math.random() < 0.25) {
            j.groundAmmo = (j.groundAmmo ?? 0) + 1;
          }
        }
        if (j.flares < j.maxFlares && Math.random() < 1.2 * dt) {
          j.flares += 1;
        }
        continue;
      }

      j.refueling = airstrips.some(
        (strip) => strip.faction === j.faction && geoDistKm(strip, j) < 26
      );
      if (j.refueling) {
        j.fuel = Math.min(j.maxFuel, j.fuel + 24 * dt);
        if (j.missiles < j.maxMissiles && Math.random() < 1.2 * dt) {
          j.missiles += 1;
        }
        if ((j.groundAmmo ?? 0) < (j.maxGroundAmmo ?? 4) && Math.random() < 1.0 * dt) {
          j.groundAmmo = (j.groundAmmo ?? 0) + 1;
        }
        if (j.flares < j.maxFlares && Math.random() < 0.9 * dt) {
          j.flares += 1;
        }
      } else {
        const burn = j.afterburner ? 1.45 : 0.42;
        j.fuel -= burn * dt;
        if (j.fuel <= 5) j.afterburner = false;
        if (j.fuel <= 0) {
          this.spawnExplosion(j.lat, j.lng, '#94A3B8', false);
          if (this.selectedJetId === j.id) this.selectedJetId = null;
          this.jets.splice(i, 1);
          continue;
        }
      }

      if (j.waypoint) {
        const d = geoDistKm(j, j.waypoint);
        if (d > 14 || j.landingStripId !== null) {
          const turnSpd = j.afterburner ? 1.55 : 2.35;
          const delta = geoDeltaKm(j, j.waypoint);
          const next = rotateToward(
            j.dirX,
            j.dirY,
            delta.dxKm,
            delta.dyKm,
            turnSpd * dt
          );
          j.dirX = next.x;
          j.dirY = next.y;
        } else {
          const next = rotateToward(j.dirX, j.dirY, -j.dirY, j.dirX, 0.95 * dt);
          j.dirX = next.x;
          j.dirY = next.y;
        }
      }

      const spd = j.afterburner ? j.afterburnerSpeedKmS : j.cruiseSpeedKmS;
      const moved = moveGeoByKm(j, j.dirX, j.dirY, spd * dt);
      j.lat = moved.lat;
      j.lng = moved.lng;
    }
  }

  private updateHelicopters(dt: number): void {
    const airstrips = this.buildings.filter((b) => b.kind === 'AIRSTRIP');

    for (let i = this.helicopters.length - 1; i >= 0; i--) {
      const h = this.helicopters[i];
      if (h.hp <= 0) {
        if (h.faction !== this.playerFaction) this.enemyTargetsDestroyed += 1;
        this.spawnExplosion(h.lat, h.lng, '#F97316', true);
        if (this.selectedHelicopterId === h.id) this.selectedHelicopterId = null;
        this.helicopters.splice(i, 1);
        continue;
      }

      if (h.flareTimer > 0) h.flareTimer = Math.max(0, h.flareTimer - dt);
      if (h.shotFlashTimer > 0) h.shotFlashTimer = Math.max(0, h.shotFlashTimer - dt);
      h.fireCooldown = Math.max(0, h.fireCooldown - dt);

      if (h.landingStripId !== null) {
        const targetStrip = airstrips.find((s) => s.id === h.landingStripId);
        if (!targetStrip) {
          h.landingStripId = null;
          h.isLanded = false;
          h.altitudeM = 150;
        } else {
          h.waypoint = { lat: targetStrip.lat, lng: targetStrip.lng };
          const distToStrip = geoDistKm(h, targetStrip);
          if (!h.isLanded && distToStrip < 8) {
            h.isLanded = true;
            h.lat = targetStrip.lat;
            h.lng = targetStrip.lng;
            h.altitudeM = 0;
            h.dirX = 1;
            h.dirY = 0;
            if (h.faction === this.playerFaction) {
              this.showToast(`${h.name} совершил посадку на ВПП`);
            }
          }
        }
      } else if (!h.isLanded) {
        h.altitudeM = 150;
      }

      if (h.isLanded) {
        h.refueling = true;
        h.fuel = Math.min(h.maxFuel, h.fuel + 32 * dt);
        h.hp = Math.min(h.maxHp, h.hp + 8 * dt);
        if (h.missiles < h.maxMissiles && Math.random() < 1.5 * dt) h.missiles += 1;
        if ((h.groundAmmo ?? 0) < (h.maxGroundAmmo ?? 4) && Math.random() < 1.5 * dt) {
          h.groundAmmo = (h.groundAmmo ?? 0) + 1;
        }
        if (h.flares < h.maxFlares && Math.random() < 1.0 * dt) h.flares += 1;
        continue;
      }

      h.refueling = airstrips.some(
        (strip) => strip.faction === h.faction && geoDistKm(strip, h) < 22
      );
      if (h.refueling) {
        h.fuel = Math.min(h.maxFuel, h.fuel + 22 * dt);
      } else {
        h.fuel -= 0.25 * dt;
        if (h.fuel <= 0) {
          this.spawnExplosion(h.lat, h.lng, '#94A3B8', false);
          if (this.selectedHelicopterId === h.id) this.selectedHelicopterId = null;
          this.helicopters.splice(i, 1);
          continue;
        }
      }

      if (h.waypoint) {
        const d = geoDistKm(h, h.waypoint);
        if (d > 8 || h.landingStripId !== null) {
          const delta = geoDeltaKm(h, h.waypoint);
          const next = rotateToward(h.dirX, h.dirY, delta.dxKm, delta.dyKm, 2.8 * dt);
          h.dirX = next.x;
          h.dirY = next.y;
          const moved = moveGeoByKm(h, h.dirX, h.dirY, h.cruiseSpeedKmS * dt);
          h.lat = moved.lat;
          h.lng = moved.lng;
        }
      }

      // Auto-engage enemy drones & ground vehicles
      if (h.fireCooldown <= 0) {
        let fired = false;
        for (const d of this.drones) {
          if (d.faction !== h.faction && geoDistKm(h, d) <= 36) {
            h.fireCooldown = 1.4;
            h.lastShotTarget = { lat: d.lat, lng: d.lng };
            h.shotFlashTimer = 0.2;
            d.hp -= 38;
            if (d.hp <= 0) {
              this.dronesIntercepted += 1;
              if (d.visibleToPlayer || h.visibleToPlayer) {
                this.spawnExplosion(d.lat, d.lng, '#FBBF24', false);
              }
            }
            if (h.visibleToPlayer) tacticalAudio.playFlakShot();
            fired = true;
            break;
          }
        }
        if (!fired && h.missiles > 0) {
          for (const aa of this.mobileAas) {
            if (aa.faction !== h.faction && geoDistKm(h, aa) <= 30) {
              h.fireCooldown = 2.6;
              h.missiles -= 1;
              h.lastShotTarget = { lat: aa.lat, lng: aa.lng };
              h.shotFlashTimer = 0.25;
              aa.hp -= 55;
              if (h.visibleToPlayer) {
                this.spawnExplosion(aa.lat, aa.lng, '#F59E0B', false);
              }
              break;
            }
          }
        }
      }
    }
  }

  private updateHimars(dt: number): void {
    for (let i = this.himarsVehicles.length - 1; i >= 0; i--) {
      const h = this.himarsVehicles[i];
      if (h.hp <= 0) {
        if (h.faction !== this.playerFaction) this.enemyTargetsDestroyed += 1;
        this.spawnExplosion(h.lat, h.lng, '#F97316', true);
        if (this.selectedHimarsId === h.id) this.selectedHimarsId = null;
        this.himarsVehicles.splice(i, 1);
        continue;
      }

      h.fireCooldown = Math.max(0, h.fireCooldown - dt);
      if (h.ammo === 0 && h.reloadTimer > 0) {
        h.reloadTimer = Math.max(0, h.reloadTimer - dt);
        if (h.reloadTimer === 0) {
          h.ammo = h.maxAmmo;
          if (h.faction === this.playerFaction) {
            this.showToast(`${h.name}: перезарядка завершена`);
          }
        }
      }

      if (h.roadPath.length >= 2 && h.pathIndex < h.roadPath.length) {
        let remainingKm = h.speedKmS * dt;
        while (remainingKm > 0 && h.pathIndex < h.roadPath.length) {
          const targetPt = h.roadPath[h.pathIndex];
          const delta = geoDeltaKm(h, targetPt);
          const segDist = Math.hypot(delta.dxKm, delta.dyKm);
          if (segDist <= remainingKm) {
            h.lat = targetPt.lat;
            h.lng = targetPt.lng;
            remainingKm -= segDist;
            h.pathIndex += 1;
          } else {
            h.dirX = delta.dxKm / (segDist || 1);
            h.dirY = delta.dyKm / (segDist || 1);
            const moved = moveGeoByKm(h, h.dirX, h.dirY, remainingKm);
            h.lat = moved.lat;
            h.lng = moved.lng;
            remainingKm = 0;
          }
        }
        if (h.pathIndex >= h.roadPath.length) {
          h.roadPath = [];
          h.pathIndex = 0;
        }
      }
    }
  }

  private updateRadarsAndAa(dt: number): void {
    const unrestricted120 = this.scanAltitudeM <= 300;

    // 1. Radars: detection & illumination only (separated from SAM launchers)
    for (let i = this.radars.length - 1; i >= 0; i--) {
      const r = this.radars[i];
      if (r.hp <= 0) {
        if (r.faction !== this.playerFaction) this.enemyTargetsDestroyed += 1;
        this.spawnExplosion(r.lat, r.lng, '#EF4444', true);
        if (this.selectedRadarId === r.id) this.selectedRadarId = null;
        this.radars.splice(i, 1);
      }
    }

    // 2. SAM Batteries: fire interceptors when linked to an active friendly Radar
    for (let i = this.samBatteries.length - 1; i >= 0; i--) {
      const s = this.samBatteries[i];
      if (s.hp <= 0) {
        if (s.faction !== this.playerFaction) this.enemyTargetsDestroyed += 1;
        this.spawnExplosion(s.lat, s.lng, '#EF4444', true);
        if (this.selectedSamId === s.id) this.selectedSamId = null;
        this.samBatteries.splice(i, 1);
        continue;
      }

      if (s.shotFlashTimer > 0) s.shotFlashTimer = Math.max(0, s.shotFlashTimer - dt);
      s.fireCooldown = Math.max(0, s.fireCooldown - dt);

      if (s.missiles < s.maxMissiles) {
        s.reloadTimer += dt;
        if (s.reloadTimer >= s.reloadDuration) {
          s.reloadTimer = 0;
          s.missiles += 1;
        }
      }

      // Find nearest active friendly radar within datalink radius (280 km)
      const activeRadars = this.radars.filter(
        (r) => r.faction === s.faction && r.radarActive && geoDistKm(r, s) <= 280
      );
      if (activeRadars.length > 0) {
        let bestR = activeRadars[0];
        let bestD = geoDistKm(bestR, s);
        for (const r of activeRadars) {
          const dd = geoDistKm(r, s);
          if (dd < bestD) {
            bestD = dd;
            bestR = r;
          }
        }
        s.linkedRadarId = bestR.id;
        s.hasRadarLock = true;
      } else {
        s.linkedRadarId = null;
        s.hasRadarLock = false;
      }

      if (!s.hasRadarLock || s.fireCooldown > 0 || s.missiles <= 0) continue;

      const isIlluminated = (pos: GeoPos, highAlt: boolean): boolean =>
        activeRadars.some((r) =>
          unrestricted120
            ? geoDistKm(r, pos) <= r.baseRangeKm
            : pointInGeoPolygon(pos.lat, pos.lng, highAlt ? r.polygonHigh : r.polygonLow)
        );

      let engaged = false;

      // Priority 1: Intercept incoming enemy cruise / ballistic / rocket / anti-radiation missiles
      for (let k = this.missiles.length - 1; k >= 0; k--) {
        const m = this.missiles[k];
        if (m.faction === s.faction) continue;
        if (geoDistKm(s, m) <= s.rangeKm && isIlluminated(m, true)) {
          s.fireCooldown = 1.6;
          s.missiles -= 1;
          s.lastShotTarget = { lat: m.lat, lng: m.lng };
          s.shotFlashTimer = 0.25;
          tacticalAudio.playSamLaunch();
          if (m.visibleToPlayer || s.visibleToPlayer) {
            this.spawnExplosion(m.lat, m.lng, '#38BDF8', false);
          }
          this.missiles.splice(k, 1);
          engaged = true;
          break;
        }
      }

      // Priority 2: Drones
      if (!engaged) {
        for (let k = this.drones.length - 1; k >= 0; k--) {
          const d = this.drones[k];
          if (d.faction === s.faction) continue;
          if (geoDistKm(s, d) <= s.rangeKm && isIlluminated(d, false)) {
            s.fireCooldown = 2.0;
            s.missiles -= 1;
            s.lastShotTarget = { lat: d.lat, lng: d.lng };
            s.shotFlashTimer = 0.25;
            d.hp -= 80;
            if (d.hp <= 0) this.dronesIntercepted += 1;
            tacticalAudio.playSamLaunch();
            if (d.visibleToPlayer || s.visibleToPlayer) {
              this.spawnExplosion(d.lat, d.lng, '#38BDF8', false);
            }
            engaged = true;
            break;
          }
        }
      }

      // Priority 3: Airborne enemy jets and helicopters
      if (!engaged) {
        for (const j of this.jets) {
          if (j.faction === s.faction || j.isLanded) continue;
          if (geoDistKm(s, j) <= s.rangeKm && isIlluminated(j, true)) {
            s.fireCooldown = 2.6;
            s.missiles -= 1;
            s.lastShotTarget = { lat: j.lat, lng: j.lng };
            s.shotFlashTimer = 0.28;
            if (j.flareTimer <= 0) {
              j.hp -= 65;
            }
            tacticalAudio.playSamLaunch();
            if (j.visibleToPlayer || s.visibleToPlayer) {
              this.spawnExplosion(j.lat, j.lng, '#F59E0B', false);
            }
            engaged = true;
            break;
          }
        }
      }

      if (!engaged) {
        for (const h of this.helicopters) {
          if (h.faction === s.faction || h.isLanded) continue;
          if (geoDistKm(s, h) <= s.rangeKm && isIlluminated(h, false)) {
            s.fireCooldown = 2.4;
            s.missiles -= 1;
            s.lastShotTarget = { lat: h.lat, lng: h.lng };
            s.shotFlashTimer = 0.25;
            if (h.flareTimer <= 0) h.hp -= 70;
            tacticalAudio.playSamLaunch();
            if (h.visibleToPlayer || s.visibleToPlayer) {
              this.spawnExplosion(h.lat, h.lng, '#F59E0B', false);
            }
            break;
          }
        }
      }
    }

    // 3. Mobile AA (Gepard, Skynex, Tunguska 8x 9M311, Pantsir-S1 12x 57E6, Stinger/Igla 4x pickups, P1Sun/Elka 8x drone pickups)
    for (let i = this.mobileAas.length - 1; i >= 0; i--) {
      const aa = this.mobileAas[i];
      if (aa.hp <= 0) {
        if (aa.faction !== this.playerFaction) this.enemyTargetsDestroyed += 1;
        this.spawnExplosion(aa.lat, aa.lng, '#F97316', true);
        if (this.selectedMaaId === aa.id) this.selectedMaaId = null;
        this.mobileAas.splice(i, 1);
        continue;
      }

      if (aa.roadPath && aa.roadPath.length >= 2 && (aa.pathIndex ?? 0) < aa.roadPath.length) {
        let remainingKm = (aa.speedKmS ?? 14) * dt;
        let idx = aa.pathIndex ?? 0;
        while (remainingKm > 0 && idx < aa.roadPath.length) {
          const targetPt = aa.roadPath[idx];
          const delta = geoDeltaKm(aa, targetPt);
          const segDist = Math.hypot(delta.dxKm, delta.dyKm);
          if (segDist <= remainingKm) {
            aa.lat = targetPt.lat;
            aa.lng = targetPt.lng;
            remainingKm -= segDist;
            idx += 1;
          } else {
            aa.dirX = delta.dxKm / (segDist || 1);
            aa.dirY = delta.dyKm / (segDist || 1);
            const moved = moveGeoByKm(aa, aa.dirX, aa.dirY, remainingKm);
            aa.lat = moved.lat;
            aa.lng = moved.lng;
            remainingKm = 0;
          }
        }
        aa.pathIndex = idx;
        if (idx >= aa.roadPath.length) {
          aa.roadPath = [];
          aa.pathIndex = 0;
        }
      }

      // Reloading magazines for missile/drone pickups & SPAA-SAM
      const maxAmmo = aa.maxAmmo ?? 0;
      if (maxAmmo > 0 && (aa.ammo ?? 0) < maxAmmo) {
        if (aa.aaType === 'STINGER_PICKUP' || aa.aaType === 'IGLA_PICKUP') {
          const key = aa.aaType === 'STINGER_PICKUP' ? 'STINGER' : 'IGLA';
          if (this.gameMode === 'SANDBOX' || this.manpadsStock[aa.faction][key] > 0) {
            aa.reloadTimer = (aa.reloadTimer ?? 0) + dt;
            if (aa.reloadTimer >= (aa.reloadDuration ?? 5)) {
              aa.reloadTimer = 0;
              if (this.gameMode !== 'SANDBOX') {
                this.manpadsStock[aa.faction][key] -= 1;
              }
              aa.ammo = (aa.ammo ?? 0) + 1;
            }
          }
        } else if (aa.aaType === 'P1SUN_PICKUP' || aa.aaType === 'ELKA_PICKUP') {
          aa.reloadTimer = (aa.reloadTimer ?? 0) + dt;
          const nearSupport = this.buildings.some(
            (b) =>
              b.faction === aa.faction &&
              (b.kind === 'DEPOT' || b.kind === 'DEPLOY_POST' || b.kind === 'AIRSTRIP') &&
              geoDistKm(b, aa) <= 85
          );
          const dur = nearSupport ? 6 : aa.reloadDuration ?? 11;
          if (aa.reloadTimer >= dur) {
            aa.reloadTimer = 0;
            aa.ammo = (aa.ammo ?? 0) + 1;
          }
        } else if ((aa.ammo ?? 0) === 0) {
          aa.reloadTimer = (aa.reloadTimer ?? 0) + dt;
          if (aa.reloadTimer >= (aa.reloadDuration ?? 12)) {
            aa.reloadTimer = 0;
            aa.ammo = maxAmmo;
          }
        }
      }

      if (aa.shotFlashTimer > 0) {
        aa.shotFlashTimer = Math.max(0, aa.shotFlashTimer - dt);
      }
      aa.fireCooldown = Math.max(0, aa.fireCooldown - dt);
      if (aa.fireCooldown > 0) continue;

      // Special case: Interceptor Drone Pickups (P1Sun / Элка, БК 8 дронов)
      if (aa.aaType === 'P1SUN_PICKUP' || aa.aaType === 'ELKA_PICKUP') {
        if ((aa.ammo ?? 0) > 0) {
          let targetDrone: DroneEntity | null = null;
          let bestDist = aa.opticRangeKm;
          for (const d of this.drones) {
            if (d.faction !== aa.faction && !d.isInterceptor && d.hp > 0) {
              const dist = geoDistKm(aa, d);
              if (dist <= bestDist) {
                bestDist = dist;
                targetDrone = d;
              }
            }
          }
          if (targetDrone) {
            aa.ammo = (aa.ammo ?? 1) - 1;
            aa.fireCooldown = 1.9;
            aa.lastShotTarget = { lat: targetDrone.lat, lng: targetDrone.lng };
            aa.shotFlashTimer = 0.2;
            const droneType: DroneType =
              aa.aaType === 'P1SUN_PICKUP' ? 'P1SUN' : 'ELKA';
            this.spawnDroneSwarm(
              aa.lat,
              aa.lng,
              [{ lat: targetDrone.lat, lng: targetDrone.lng }],
              aa.faction,
              droneType,
              1
            );
            if (aa.visibleToPlayer) tacticalAudio.playSamLaunch();
          }
        }
        continue;
      }

      // Special case: MANPADS Pickups (Stinger / Игла, БК 4 ракеты)
      if (aa.aaType === 'STINGER_PICKUP' || aa.aaType === 'IGLA_PICKUP') {
        if ((aa.ammo ?? 0) > 0) {
          const mType: MissileType =
            aa.aaType === 'STINGER_PICKUP' ? 'STINGER' : 'IGLA';
          let firedManpads = false;
          for (const d of this.drones) {
            if (d.faction !== aa.faction && geoDistKm(aa, d) <= aa.opticRangeKm) {
              aa.ammo = (aa.ammo ?? 1) - 1;
              aa.fireCooldown = 2.0;
              aa.lastShotTarget = { lat: d.lat, lng: d.lng };
              aa.shotFlashTimer = 0.22;
              this.spawnSpecialMissile(aa.lat, aa.lng, d.lat, d.lng, aa.faction, mType);
              if (aa.visibleToPlayer) tacticalAudio.playSamLaunch();
              firedManpads = true;
              break;
            }
          }
          if (!firedManpads) {
            for (const h of this.helicopters) {
              if (h.faction !== aa.faction && !h.isLanded && geoDistKm(aa, h) <= aa.opticRangeKm) {
                aa.ammo = (aa.ammo ?? 1) - 1;
                aa.fireCooldown = 2.2;
                aa.lastShotTarget = { lat: h.lat, lng: h.lng };
                aa.shotFlashTimer = 0.22;
                this.spawnSpecialMissile(aa.lat, aa.lng, h.lat, h.lng, aa.faction, mType);
                if (aa.visibleToPlayer) tacticalAudio.playSamLaunch();
                firedManpads = true;
                break;
              }
            }
          }
          if (!firedManpads) {
            for (const j of this.jets) {
              if (j.faction !== aa.faction && !j.isLanded && geoDistKm(aa, j) <= aa.opticRangeKm) {
                aa.ammo = (aa.ammo ?? 1) - 1;
                aa.fireCooldown = 2.2;
                aa.lastShotTarget = { lat: j.lat, lng: j.lng };
                aa.shotFlashTimer = 0.22;
                this.spawnSpecialMissile(aa.lat, aa.lng, j.lat, j.lng, aa.faction, mType);
                if (aa.visibleToPlayer) tacticalAudio.playSamLaunch();
                break;
              }
            }
          }
        }
        continue;
      }

      // Gun/Missile SPAA: Pantsir-S1 (12x 57E6 + 30mm), Tunguska (8x 9M311 + 30mm), Gepard, Skynex
      if ((aa.aaType === 'PANTSIR_S1' || aa.aaType === 'TUNGUSKA') && (aa.ammo ?? 0) > 0) {
        const samType: MissileType = aa.aaType === 'PANTSIR_S1' ? 'SAM_57E6' : 'SAM_9M311';
        let launchedSam = false;

        if (aa.aaType === 'PANTSIR_S1') {
          for (let k = this.missiles.length - 1; k >= 0; k--) {
            const m = this.missiles[k];
            if (m.faction !== aa.faction && geoDistKm(aa, m) <= aa.opticRangeKm) {
              aa.ammo = (aa.ammo ?? 1) - 1;
              aa.fireCooldown = 1.25;
              aa.lastShotTarget = { lat: m.lat, lng: m.lng };
              aa.shotFlashTimer = 0.22;
              if (m.visibleToPlayer || aa.visibleToPlayer) {
                this.spawnExplosion(m.lat, m.lng, '#38BDF8', false);
              }
              this.missiles.splice(k, 1);
              if (aa.visibleToPlayer) tacticalAudio.playSamLaunch();
              launchedSam = true;
              break;
            }
          }
        }
        if (!launchedSam) {
          for (const j of this.jets) {
            if (j.faction !== aa.faction && !j.isLanded && geoDistKm(aa, j) <= aa.opticRangeKm) {
              aa.ammo = (aa.ammo ?? 1) - 1;
              aa.fireCooldown = 1.6;
              aa.lastShotTarget = { lat: j.lat, lng: j.lng };
              aa.shotFlashTimer = 0.22;
              this.spawnSpecialMissile(aa.lat, aa.lng, j.lat, j.lng, aa.faction, samType);
              if (aa.visibleToPlayer) tacticalAudio.playSamLaunch();
              launchedSam = true;
              break;
            }
          }
        }
        if (!launchedSam) {
          for (const h of this.helicopters) {
            if (h.faction !== aa.faction && !h.isLanded && geoDistKm(aa, h) <= aa.opticRangeKm) {
              aa.ammo = (aa.ammo ?? 1) - 1;
              aa.fireCooldown = 1.5;
              aa.lastShotTarget = { lat: h.lat, lng: h.lng };
              aa.shotFlashTimer = 0.22;
              this.spawnSpecialMissile(aa.lat, aa.lng, h.lat, h.lng, aa.faction, samType);
              if (aa.visibleToPlayer) tacticalAudio.playSamLaunch();
              launchedSam = true;
              break;
            }
          }
        }
        if (!launchedSam) {
          for (const d of this.drones) {
            if (d.faction !== aa.faction && geoDistKm(aa, d) <= aa.opticRangeKm) {
              aa.ammo = (aa.ammo ?? 1) - 1;
              aa.fireCooldown = 1.35;
              aa.lastShotTarget = { lat: d.lat, lng: d.lng };
              aa.shotFlashTimer = 0.2;
              this.spawnSpecialMissile(aa.lat, aa.lng, d.lat, d.lng, aa.faction, samType);
              if (aa.visibleToPlayer) tacticalAudio.playSamLaunch();
              launchedSam = true;
              break;
            }
          }
        }
        if (launchedSam) continue;
      }

      // Autocannon fire (Gepard, Skynex, ZU-23, or Pantsir/Tunguska 30mm guns)
      const dmg =
        aa.aaType === 'SKYNEX' || aa.aaType === 'PANTSIR_S1'
          ? 24
          : aa.aaType === 'GEPARD' || aa.aaType === 'TUNGUSKA'
            ? 20
            : 16;
      const cooldown =
        aa.aaType === 'SKYNEX' || aa.aaType === 'GEPARD'
          ? 0.8
          : aa.aaType === 'PANTSIR_S1'
            ? 0.95
            : 1.25;

      let fired = false;
      for (const d of this.drones) {
        if (d.faction !== aa.faction && geoDistKm(aa, d) <= aa.opticRangeKm) {
          aa.fireCooldown = cooldown;
          aa.lastShotTarget = { lat: d.lat, lng: d.lng };
          aa.shotFlashTimer = 0.16;
          d.hp -= dmg;
          if (d.hp <= 0) {
            this.dronesIntercepted += 1;
            if (d.visibleToPlayer || aa.visibleToPlayer) {
              this.spawnExplosion(d.lat, d.lng, '#FBBF24', false);
            }
          }
          if (aa.visibleToPlayer) tacticalAudio.playFlakShot();
          fired = true;
          break;
        }
      }

      if (!fired) {
        for (const h of this.helicopters) {
          if (h.faction !== aa.faction && !h.isLanded && geoDistKm(aa, h) <= aa.opticRangeKm) {
            aa.fireCooldown = cooldown * 1.4;
            aa.lastShotTarget = { lat: h.lat, lng: h.lng };
            aa.shotFlashTimer = 0.2;
            h.hp -= dmg * 1.3;
            if (aa.visibleToPlayer) tacticalAudio.playFlakShot();
            fired = true;
            break;
          }
        }
      }
    }
  }

  private updateMissiles(dt: number): void {
    for (let i = this.missiles.length - 1; i >= 0; i--) {
      const m = this.missiles[i];
      m.fuelLeft -= dt;
      if (m.fuelLeft <= 0) {
        this.missiles.splice(i, 1);
        continue;
      }

      const dmg = m.damage ?? 110;
      const spec = m.missileType ? MISSILES_CATALOG[m.missileType] : null;
      const isGroundStrike =
        spec?.role === 'BALLISTIC' ||
        spec?.role === 'CRUISE' ||
        spec?.role === 'ROCKET' ||
        spec?.role === 'BOMB' ||
        spec?.role === 'GLIDE_BOMB';

      let targetPos: GeoPos | null = null;
      if (m.lockedTargetId !== null) {
        if (m.lockedTargetType === 'drone') {
          const d = this.drones.find((x) => x.id === m.lockedTargetId);
          if (d) targetPos = { lat: d.lat, lng: d.lng };
        } else if (m.lockedTargetType === 'jet') {
          const j = this.jets.find((x) => x.id === m.lockedTargetId);
          if (j && j.flareTimer <= 0) targetPos = { lat: j.lat, lng: j.lng };
        } else if (m.lockedTargetType === 'heli') {
          const h = this.helicopters.find((x) => x.id === m.lockedTargetId);
          if (h && h.flareTimer <= 0) targetPos = { lat: h.lat, lng: h.lng };
        } else if (m.lockedTargetType === 'radar') {
          const r = this.radars.find((x) => x.id === m.lockedTargetId);
          if (r && (!m.isAntiRadiation || r.radarActive)) {
            targetPos = { lat: r.lat, lng: r.lng };
          }
        } else if (m.lockedTargetType === 'building') {
          const b = this.buildings.find((x) => x.id === m.lockedTargetId);
          if (b) targetPos = { lat: b.lat, lng: b.lng };
        }
        if (!targetPos) {
          m.lockedTargetId = null;
          m.lockedTargetType = null;
        } else {
          m.targetPos = targetPos;
        }
      } else if (!isGroundStrike) {
        this.acquireMissileSeeker(m);
      }

      const delta = geoDeltaKm(m, m.targetPos);
      const next = rotateToward(
        m.dirX,
        m.dirY,
        delta.dxKm,
        delta.dyKm,
        m.turnRate * dt
      );
      m.dirX = next.x;
      m.dirY = next.y;
      const moved = moveGeoByKm(m, m.dirX, m.dirY, m.speedKmS * dt);
      m.lat = moved.lat;
      m.lng = moved.lng;

      if (m.lockedTargetId !== null && geoDistKm(m, m.targetPos) < 12) {
        if (m.lockedTargetType === 'drone') {
          const d = this.drones.find((x) => x.id === m.lockedTargetId);
          if (d) {
            d.hp -= dmg;
            if (d.hp <= 0) this.dronesIntercepted += 1;
          }
        } else if (m.lockedTargetType === 'jet') {
          const j = this.jets.find((x) => x.id === m.lockedTargetId);
          if (j) j.hp -= dmg;
        } else if (m.lockedTargetType === 'heli') {
          const h = this.helicopters.find((x) => x.id === m.lockedTargetId);
          if (h) h.hp -= dmg;
        } else if (m.lockedTargetType === 'radar') {
          const r = this.radars.find((x) => x.id === m.lockedTargetId);
          if (r) r.hp -= dmg;
        } else if (m.lockedTargetType === 'building') {
          const b = this.buildings.find((x) => x.id === m.lockedTargetId);
          if (b) b.hp -= dmg;
        }
        this.spawnExplosion(
          m.lat,
          m.lng,
          m.isAntiRadiation ? '#E879F9' : '#FBBF24',
          true
        );
        this.missiles.splice(i, 1);
        continue;
      }

      if (m.lockedTargetId === null && geoDistKm(m, m.targetPos) < 11) {
        if (isGroundStrike) {
          this.detonateStrikeMissile(m, dmg);
        }
        this.missiles.splice(i, 1);
      }
    }
  }

  private detonateStrikeMissile(m: GuidedMissileEntity, dmg: number): void {
    const mt = m.missileType;
    const splashKm =
      mt === 'FAB_1500' || mt === 'KAB_1500'
        ? 36
        : mt === 'ROCKET_S8' || mt === 'ROCKET_S5'
          ? 16
          : 25;
    for (let i = this.buildings.length - 1; i >= 0; i--) {
      const b = this.buildings[i];
      if (b.faction !== m.faction && geoDistKm(b, m) <= splashKm) {
        b.hp -= dmg;
        if (b.hp <= 0) {
          if (b.faction !== this.playerFaction) this.enemyTargetsDestroyed += 1;
          this.spawnExplosion(b.lat, b.lng, '#F97316', true);
          this.buildings.splice(i, 1);
        }
      }
    }
    for (let i = this.radars.length - 1; i >= 0; i--) {
      const r = this.radars[i];
      if (r.faction !== m.faction && geoDistKm(r, m) <= splashKm) {
        r.hp -= dmg;
        if (r.hp <= 0) {
          if (r.faction !== this.playerFaction) this.enemyTargetsDestroyed += 1;
          this.radars.splice(i, 1);
        }
      }
    }
    for (let i = this.samBatteries.length - 1; i >= 0; i--) {
      const s = this.samBatteries[i];
      if (s.faction !== m.faction && geoDistKm(s, m) <= splashKm) {
        s.hp -= dmg;
        if (s.hp <= 0) {
          if (s.faction !== this.playerFaction) this.enemyTargetsDestroyed += 1;
          this.samBatteries.splice(i, 1);
        }
      }
    }
    for (let i = this.mobileAas.length - 1; i >= 0; i--) {
      const aa = this.mobileAas[i];
      if (aa.faction !== m.faction && geoDistKm(aa, m) <= splashKm) {
        aa.hp -= dmg;
        if (aa.hp <= 0) {
          if (aa.faction !== this.playerFaction) this.enemyTargetsDestroyed += 1;
          this.mobileAas.splice(i, 1);
        }
      }
    }
    for (let i = this.himarsVehicles.length - 1; i >= 0; i--) {
      const h = this.himarsVehicles[i];
      if (h.faction !== m.faction && geoDistKm(h, m) <= splashKm) {
        h.hp -= dmg;
        if (h.hp <= 0) {
          if (h.faction !== this.playerFaction) this.enemyTargetsDestroyed += 1;
          this.himarsVehicles.splice(i, 1);
        }
      }
    }
    this.spawnExplosion(m.lat, m.lng, '#F97316', true);
  }

  private acquireMissileSeeker(m: GuidedMissileEntity): void {
    if (m.isAntiRadiation) {
      for (const r of this.radars) {
        if (r.faction !== m.faction && r.radarActive) {
          if (geoDistKm(m, r) < 115) {
            m.lockedTargetId = r.id;
            m.lockedTargetType = 'radar';
            return;
          }
        }
      }
    }

    let bestD = 75;
    for (const j of this.jets) {
      if (j.faction !== m.faction && !j.isLanded && j.flareTimer <= 0) {
        const d = geoDistKm(m, j);
        if (d < bestD) {
          bestD = d;
          m.lockedTargetId = j.id;
          m.lockedTargetType = 'jet';
        }
      }
    }
    for (const h of this.helicopters) {
      if (h.faction !== m.faction && !h.isLanded && h.flareTimer <= 0) {
        const d = geoDistKm(m, h);
        if (d < bestD) {
          bestD = d;
          m.lockedTargetId = h.id;
          m.lockedTargetType = 'heli';
        }
      }
    }
    for (const d of this.drones) {
      if (d.faction !== m.faction) {
        const dd = geoDistKm(m, d);
        if (dd < bestD) {
          bestD = dd;
          m.lockedTargetId = d.id;
          m.lockedTargetType = 'drone';
        }
      }
    }
  }

  private updateParticles(dt: number): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      const moved = moveGeoByKm(p, 1, 0, p.vxKmS * dt);
      const moved2 = moveGeoByKm(moved, 0, 1, p.vyKmS * dt);
      p.lat = moved2.lat;
      p.lng = moved2.lng;
    }
  }

  private updateFogOfWar(): void {
    const pf =
      this.gameMode === 'SANDBOX' ? this.sandboxFaction : this.playerFaction;
    const friendlyRadars = this.radars.filter(
      (r) => r.faction === pf && r.radarActive
    );
    const friendlyJets = this.jets.filter((j) => j.faction === pf);
    const friendlyHelis = this.helicopters.filter((h) => h.faction === pf);
    const friendlyMaas = this.mobileAas.filter((m) => m.faction === pf);

    const checkVisible = (
      pos: GeoPos,
      faction: Faction,
      isAirTarget: boolean
    ): boolean => {
      if (!this.fogOfWarEnabled || faction === pf) return true;
      for (const r of friendlyRadars) {
        const poly = isAirTarget ? r.polygonHigh : r.polygonLow;
        if (pointInGeoPolygon(pos.lat, pos.lng, poly)) return true;
      }
      for (const j of friendlyJets) {
        if (geoDistKm(j, pos) <= (isAirTarget ? 120 : 65)) return true;
      }
      for (const h of friendlyHelis) {
        if (geoDistKm(h, pos) <= (isAirTarget ? 70 : 50)) return true;
      }
      for (const m of friendlyMaas) {
        if (geoDistKm(m, pos) <= m.opticRangeKm * 1.25) return true;
      }
      return false;
    };

    for (const r of this.radars) {
      r.visibleToPlayer = checkVisible(r, r.faction, false);
    }
    for (const s of this.samBatteries) {
      s.visibleToPlayer = checkVisible(s, s.faction, false);
    }
    for (const d of this.drones) {
      d.visibleToPlayer = checkVisible(d, d.faction, false);
    }
    for (const j of this.jets) {
      j.visibleToPlayer = checkVisible(j, j.faction, true);
    }
    for (const h of this.helicopters) {
      h.visibleToPlayer = checkVisible(h, h.faction, false);
    }
    for (const hm of this.himarsVehicles) {
      hm.visibleToPlayer = checkVisible(hm, hm.faction, false);
    }
    for (const m of this.missiles) {
      m.visibleToPlayer = checkVisible(m, m.faction, true);
    }
    for (const e of this.ewStations) {
      e.visibleToPlayer = checkVisible(e, e.faction, false);
    }
    for (const a of this.mobileAas) {
      a.visibleToPlayer = checkVisible(a, a.faction, false);
    }
    for (const b of this.buildings) {
      b.visibleToPlayer = checkVisible(b, b.faction, false);
    }
    for (const t of this.trucks) {
      t.visibleToPlayer = checkVisible(t, t.faction, false);
    }
    for (const dt of this.droneTrucks) {
      dt.visibleToPlayer = checkVisible(dt, dt.faction, false);
    }
    for (const rd of this.roadDrones) {
      rd.visibleToPlayer = checkVisible(rd, rd.faction, false);
    }
  }

  private emitHud(force: boolean): void {
    if (!force && this.phase !== 'PLAYING') return;
    const pf = this.playerFaction;

    let generated = 0;
    let consumed = 0;
    let playerBuildingsCount = 0;
    let enemyVisibleCount = 0;
    let enemyCore = 0;

    for (const b of this.buildings) {
      if (b.faction === pf) {
        playerBuildingsCount += 1;
        if (b.kind === 'SUBSTATION') generated += 50;
        else if (b.kind === 'FACTORY') consumed += 25;
        else if (b.kind === 'DEPLOY_POST') consumed += 10;
      } else {
        if (b.visibleToPlayer) enemyVisibleCount += 1;
        if (b.kind === 'FACTORY' || b.kind === 'DEPOT') enemyCore += 1;
      }
    }

    const selJet = this.getSelectedJet();
    const selHeli = this.getSelectedHelicopter();
    const selRadar =
      this.radars.find((r) => r.id === this.selectedRadarId) ?? null;
    const selSam =
      this.samBatteries.find((s) => s.id === this.selectedSamId) ?? null;
    const selHimars =
      this.himarsVehicles.find((h) => h.id === this.selectedHimarsId) ?? null;
    const selMaa =
      this.mobileAas.find((m) => m.id === this.selectedMaaId) ?? null;
    const selDeployPost =
      this.selectedDeployPostId !== null
        ? this.buildings.find(
            (b) => b.id === this.selectedDeployPostId && b.kind === 'DEPLOY_POST'
          ) ?? null
        : null;
    if (this.selectedDeployPostId !== null && !selDeployPost) {
      this.selectedDeployPostId = null;
    }

    const selAirstrip =
      this.selectedAirstripId !== null
        ? this.buildings.find(
            (b) => b.id === this.selectedAirstripId && b.kind === 'AIRSTRIP'
          ) ?? null
        : null;
    if (this.selectedAirstripId !== null && !selAirstrip) {
      this.selectedAirstripId = null;
      this.airstripDroneType = null;
      this.airstripTargetPos = null;
    }

    const selDroneFactory =
      this.selectedDroneFactoryId !== null
        ? this.buildings.find(
            (b) =>
              b.id === this.selectedDroneFactoryId && b.kind === 'DRONE_FACTORY'
          ) ?? null
        : null;
    if (this.selectedDroneFactoryId !== null && !selDroneFactory) {
      this.selectedDroneFactoryId = null;
    }

    const selTruck =
      this.selectedTruckId !== null
        ? this.droneTrucks.find((t) => t.id === this.selectedTruckId) ?? null
        : null;
    if (this.selectedTruckId !== null && !selTruck) {
      this.selectedTruckId = null;
      this.truckDroneType = null;
      this.truckTargetPos = null;
    }

    const airstripStock = selAirstrip?.droneStock ?? {};
    const selectedAirstripStock = this.airstripDroneType
      ? airstripStock[this.airstripDroneType] ?? 0
      : 0;

    const truckStock = selTruck?.droneStock ?? {};
    const selectedTruckStock = this.truckDroneType
      ? truckStock[this.truckDroneType] ?? 0
      : 0;

    const factoryStripsCount = selDroneFactory
      ? this.buildings.filter(
          (b) => b.faction === selDroneFactory.faction && b.kind === 'AIRSTRIP'
        ).length
      : 0;

    const factoryDepotsCount = selDroneFactory
      ? this.buildings.filter(
          (b) => b.faction === selDroneFactory.faction && b.kind === 'DEPOT'
        ).length
      : 0;

    const linkedRadar = selSam?.linkedRadarId
      ? this.radars.find((r) => r.id === selSam.linkedRadarId) ?? null
      : null;

    this.onHudChange({
      phase: this.phase,
      playerFaction: pf,
      gameMode: this.gameMode,
      sandboxFaction: this.sandboxFaction,
      budget: this.budgets[pf],
      ammo: this.ammos[pf],
      stingerReserve: this.manpadsStock[pf].STINGER,
      iglaReserve: this.manpadsStock[pf].IGLA,
      energyNet: generated - consumed,
      energyGenerated: generated,
      energyConsumed: consumed,
      timeScale: this.timeScale,
      fogOfWarEnabled: this.fogOfWarEnabled,
      scanAltitudeM: this.scanAltitudeM,
      activeTool: this.activeTool,
      pendingWaypointsCount: this.pendingWaypoints.length,
      selectedJetType: this.selectedJetType,
      selectedHelicopterType: this.selectedHelicopterType,
      selectedSamType: this.selectedSamType,
      selectedRadarType: this.selectedRadarType,
      selectedMaaType: this.selectedMaaType,
      pendingStrikeMissile: this.pendingStrikeMissile,
      selectedJet: selJet
        ? {
            id: selJet.id,
            name: selJet.name,
            faction: selJet.faction,
            fuelPct: Math.round((selJet.fuel / selJet.maxFuel) * 100),
            missiles: selJet.missiles,
            flares: selJet.flares,
            primaryAamName: selJet.primaryAamName,
            selectedAamType:
              selJet.selectedAamType ??
              (selJet.faction === 'UA' ? 'AIM_120' : 'R_77'),
            selectedGroundWeapon:
              selJet.selectedGroundWeapon ??
              (selJet.faction === 'UA' ? 'JDAM_ER' : 'KAB_500'),
            groundAmmo: selJet.groundAmmo ?? 0,
            maxGroundAmmo: selJet.maxGroundAmmo ?? 4,
            heavyWeaponName: selJet.heavyWeaponName,
            afterburner: selJet.afterburner,
            altitudeM: selJet.altitudeM,
            isLanded: selJet.isLanded,
          }
        : null,
      selectedHelicopter: selHeli
        ? {
            id: selHeli.id,
            name: selHeli.name,
            faction: selHeli.faction,
            fuelPct: Math.round((selHeli.fuel / selHeli.maxFuel) * 100),
            missiles: selHeli.missiles,
            selectedGroundWeapon: selHeli.selectedGroundWeapon ?? 'ROCKET_S8',
            groundAmmo: selHeli.groundAmmo ?? 0,
            maxGroundAmmo: selHeli.maxGroundAmmo ?? 4,
            flares: selHeli.flares,
            altitudeM: selHeli.altitudeM,
            isLanded: selHeli.isLanded,
            hpPct: Math.round((selHeli.hp / selHeli.maxHp) * 100),
          }
        : null,
      selectedRadar: selRadar
        ? {
            id: selRadar.id,
            name: selRadar.name,
            faction: selRadar.faction,
            radarActive: selRadar.radarActive,
            isDeployed: selRadar.isDeployed,
            baseRangeKm: selRadar.baseRangeKm,
            scanAltitudeM: selRadar.scanAltitudeM,
          }
        : null,
      selectedSam: selSam
        ? {
            id: selSam.id,
            name: selSam.name,
            faction: selSam.faction,
            samType: selSam.samType,
            missiles: selSam.missiles,
            maxMissiles: selSam.maxMissiles,
            rangeKm: selSam.rangeKm,
            hasRadarLock: selSam.hasRadarLock,
            radarName: linkedRadar ? linkedRadar.name : null,
            hpPct: Math.round((selSam.hp / selSam.maxHp) * 100),
          }
        : null,
      selectedHimars: selHimars
        ? {
            id: selHimars.id,
            name: selHimars.name,
            faction: selHimars.faction,
            mode: selHimars.mode,
            ammo: selHimars.ammo,
            maxAmmo: selHimars.maxAmmo,
            reloadTimer: Math.ceil(selHimars.reloadTimer),
          }
        : null,
      selectedMaa: selMaa
        ? {
            id: selMaa.id,
            name: selMaa.name,
            faction: selMaa.faction,
            aaType: selMaa.aaType,
            hp: Math.round(selMaa.hp),
            maxHp: selMaa.maxHp,
            opticRangeKm: selMaa.opticRangeKm,
            ammo: selMaa.ammo ?? 0,
            maxAmmo: selMaa.maxAmmo ?? 0,
            missileName: selMaa.missileName ?? null,
            reloadTimer: Math.ceil(selMaa.reloadTimer ?? 0),
          }
        : null,
      selectedDeployPost: selDeployPost
        ? {
            id: selDeployPost.id,
            faction: selDeployPost.faction,
            hp: Math.round(selDeployPost.hp),
            maxHp: selDeployPost.maxHp,
            stingerReserve: this.manpadsStock[selDeployPost.faction].STINGER,
            iglaReserve: this.manpadsStock[selDeployPost.faction].IGLA,
          }
        : null,
      selectedAirstrip: selAirstrip
        ? {
            id: selAirstrip.id,
            faction: selAirstrip.faction,
            hp: Math.round(selAirstrip.hp),
            maxHp: selAirstrip.maxHp,
            stock: { ...airstripStock },
            selectedDroneType: this.airstripDroneType,
            pendingTarget: this.airstripTargetPos
              ? { ...this.airstripTargetPos }
              : null,
            pendingWaypointsCount: this.pendingWaypoints.length,
            launchCount: Math.min(5, selectedAirstripStock),
            ordnanceStock: { ...(selAirstrip.ordnanceStock ?? {}) },
            ordnanceBuildType: selAirstrip.ordnanceBuildType ?? null,
            ordnanceProgressPct:
              selAirstrip.ordnanceBuildType && selAirstrip.ordnanceBuildDuration
                ? Math.min(
                    100,
                    Math.round(
                      ((selAirstrip.ordnanceBuildTimer ?? 0) /
                        selAirstrip.ordnanceBuildDuration) *
                        100
                    )
                  )
                : 0,
          }
        : null,
      selectedDroneFactory: selDroneFactory
        ? {
            id: selDroneFactory.id,
            faction: selDroneFactory.faction,
            hp: Math.round(selDroneFactory.hp),
            maxHp: selDroneFactory.maxHp,
            buildingDroneType: selDroneFactory.droneBuildType ?? null,
            progressPct:
              selDroneFactory.droneBuildType &&
              selDroneFactory.droneBuildDuration
                ? Math.min(
                    100,
                    Math.round(
                      ((selDroneFactory.droneBuildTimer ?? 0) /
                        selDroneFactory.droneBuildDuration) *
                        100
                    )
                  )
                : 0,
            airstripsCount: factoryStripsCount,
            depotsCount: factoryDepotsCount,
          }
        : null,
      selectedDroneTruck: selTruck
        ? {
            id: selTruck.id,
            faction: selTruck.faction,
            hp: Math.round(selTruck.hp),
            maxHp: selTruck.maxHp,
            inDepotRange: selTruck.inDepotRange,
            stock: { ...truckStock },
            selectedDroneType: this.truckDroneType,
            pendingTarget: this.truckTargetPos
              ? { ...this.truckTargetPos }
              : null,
            pendingWaypointsCount: this.pendingWaypoints.length,
            launchCount: Math.min(5, selectedTruckStock),
          }
        : null,
      playerBuildingsCount,
      enemyBuildingsVisibleCount: enemyVisibleCount,
      enemyTotalCoreBuildings: enemyCore,
      dronesInAir: this.drones.filter((d) => d.visibleToPlayer).length,
      jetsInAir: this.jets.filter((j) => j.visibleToPlayer).length,
      helicoptersInAir: this.helicopters.filter((h) => h.visibleToPlayer).length,
      matchElapsedSec: Math.floor(this.matchElapsedSec),
      dronesIntercepted: this.dronesIntercepted,
      enemyTargetsDestroyed: this.enemyTargetsDestroyed,
      statusToast: this.statusToast,
    });
  }

  // ==================== PROJECTION & RENDERING ====================
  private project(pos: GeoPos): { x: number; y: number } | null {
    if (!this.projection) return null;
    const pt = this.projection.fromLatLngToContainerPixel(pos);
    if (!pt) return null;
    return { x: pt.x, y: pt.y };
  }

  private kmToScreenPx(pos: GeoPos, radiusKm: number): number {
    if (!this.projection) return 0;
    const c = this.project(pos);
    const north = this.project(moveGeoByKm(pos, 0, 1, radiusKm));
    if (!c || !north) return 0;
    return Math.hypot(north.x - c.x, north.y - c.y);
  }

  private drawOutlinedText(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    fillColor: string
  ): void {
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(7, 11, 16, 0.92)';
    ctx.lineWidth = 3.4;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = fillColor;
    ctx.fillText(text, x, y);
  }

  public render(): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (!this.projection) return;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    this.drawNonParticipatingCountries(ctx);
    this.drawCountryBoundaries(ctx);
    this.drawRadars(ctx);
    this.drawSamBatteries(ctx);
    this.drawEwStations(ctx);
    this.drawBuildings(ctx);
    this.drawMobileAas(ctx);
    this.drawHimars(ctx);
    this.drawTrucks(ctx);
    this.drawDroneTrucks(ctx);
    this.drawRoadDrones(ctx);
    this.drawDroneRoutesPreview(ctx);
    this.drawDrones(ctx);
    this.drawHelicopters(ctx);
    this.drawJets(ctx);
    this.drawMissiles(ctx);
    this.drawParticles(ctx);

    if (this.phase === 'PLAYING') {
      this.drawPlacementGhost(ctx);
    }

    this.drawSelectionBox(ctx);

    ctx.restore();
  }

  private getBurgundyHatchPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
    if (this.burgundyHatchPattern) return this.burgundyHatchPattern;
    const tile = document.createElement('canvas');
    tile.width = 14;
    tile.height = 14;
    const tctx = tile.getContext('2d');
    if (!tctx) return null;
    tctx.strokeStyle = 'rgba(159, 18, 57, 0.52)';
    tctx.lineWidth = 2;
    tctx.beginPath();
    tctx.moveTo(-2, 14);
    tctx.lineTo(14, -2);
    tctx.moveTo(0, 16);
    tctx.lineTo(16, 0);
    tctx.stroke();
    this.burgundyHatchPattern = ctx.createPattern(tile, 'repeat');
    return this.burgundyHatchPattern;
  }

  private traceGeoPolygon(ctx: CanvasRenderingContext2D, poly: GeoPos[]): boolean {
    ctx.beginPath();
    let started = false;
    for (const pt of poly) {
      const s = this.project(pt);
      if (!s) continue;
      if (!started) {
        ctx.moveTo(s.x, s.y);
        started = true;
      } else {
        ctx.lineTo(s.x, s.y);
      }
    }
    if (!started) return false;
    ctx.closePath();
    return true;
  }

  private drawNonParticipatingCountries(ctx: CanvasRenderingContext2D): void {
    const hatch = this.getBurgundyHatchPattern(ctx);
    const zoom = this.mapInstance?.getZoom() ?? 5;
    const SMALL_NEUTRAL_IDS = new Set([
      'slovenia',
      'montenegro',
      'albania',
      'north_macedonia',
      'armenia',
    ]);
    ctx.save();

    // 1. Hatch everything outside the 7 participating countries, leaving Black Sea and Azov Sea unhatched
    if (!this.hatchCanvas) {
      this.hatchCanvas = document.createElement('canvas');
      this.hatchCtx = this.hatchCanvas.getContext('2d');
    }
    const targetW = Math.max(1, Math.floor(this.viewW * this.dpr));
    const targetH = Math.max(1, Math.floor(this.viewH * this.dpr));
    if (this.hatchCanvas.width !== targetW || this.hatchCanvas.height !== targetH) {
      this.hatchCanvas.width = targetW;
      this.hatchCanvas.height = targetH;
    }

    const hctx = this.hatchCtx;
    if (hctx) {
      hctx.save();
      hctx.setTransform(1, 0, 0, 1, 0, 0);
      hctx.clearRect(0, 0, targetW, targetH);
      hctx.scale(this.dpr, this.dpr);

      hctx.globalCompositeOperation = 'source-over';
      hctx.fillStyle = 'rgba(136, 19, 55, 0.14)';
      hctx.fillRect(-4, -4, this.viewW + 8, this.viewH + 8);
      if (hatch) {
        hctx.fillStyle = hatch;
        hctx.fillRect(-4, -4, this.viewW + 8, this.viewH + 8);
      }

      // Cut out all 7 participating countries + Black Sea + Azov Sea without evenodd overlap artifacts
      hctx.globalCompositeOperation = 'destination-out';
      hctx.fillStyle = '#000';
      if (this.traceGeoPolygon(hctx, POLY_SEVEN_COUNTRIES_UNION)) {
        hctx.fill();
      }
      if (this.traceGeoPolygon(hctx, POLY_BLACK_SEA)) {
        hctx.fill();
      }
      if (this.traceGeoPolygon(hctx, POLY_AZOV_SEA)) {
        hctx.fill();
      }
      hctx.restore();

      ctx.drawImage(this.hatchCanvas, 0, 0, this.viewW, this.viewH);
    }

    // 2. Draw burgundy borders and labels for individual bordering/non-participating countries
    for (const c of NON_PARTICIPATING_COUNTRIES) {
      ctx.beginPath();
      let started = false;
      for (const pt of c.poly) {
        const s = this.project(pt);
        if (!s) continue;
        if (!started) {
          ctx.moveTo(s.x, s.y);
          started = true;
        } else {
          ctx.lineTo(s.x, s.y);
        }
      }
      if (!started) continue;
      ctx.closePath();

      ctx.strokeStyle = '#9F1239';
      ctx.lineWidth = 2.6;
      ctx.lineJoin = 'round';
      ctx.stroke();

      if (zoom >= 6 || !SMALL_NEUTRAL_IDS.has(c.id)) {
        const lp = this.project(c.labelPos);
        if (lp) {
          ctx.textAlign = 'center';
          ctx.font = '700 10px "Oswald", sans-serif';
          this.drawOutlinedText(ctx, c.name, lp.x, lp.y, '#FDA4AF');
        }
      }
    }
    ctx.textAlign = 'left';
    ctx.restore();
  }

  private factionColor(f: Faction): string {
    return f === 'UA' ? '#38BDF8' : '#F87171';
  }

  private drawCountryBoundaries(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.lineWidth = 1.6;
    ctx.setLineDash([7, 5]);
    for (const c of THEATER_COUNTRIES) {
      ctx.strokeStyle = c.stroke;
      ctx.beginPath();
      let started = false;
      for (const pt of c.poly) {
        const s = this.project(pt);
        if (!s) continue;
        if (!started) {
          ctx.moveTo(s.x, s.y);
          started = true;
        } else {
          ctx.lineTo(s.x, s.y);
        }
      }
      if (started) {
        ctx.closePath();
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);

    // Draw clean country names strictly for the 7 playable countries
    ctx.textAlign = 'center';
    for (const anchor of COUNTRY_LABEL_ANCHORS) {
      const p = this.project({ lat: anchor.lat, lng: anchor.lng });
      if (!p) continue;
      const isMinor = anchor.name.includes('КАЛИНИНГРАД');
      ctx.font = isMinor
        ? '700 10px "JetBrains Mono", monospace'
        : '700 13px "Oswald", sans-serif';
      this.drawOutlinedText(ctx, anchor.name, p.x, p.y, anchor.color);
    }
    ctx.textAlign = 'left';

    ctx.restore();
  }

  private drawRadars(ctx: CanvasRenderingContext2D): void {
    const alliedFaction =
      this.gameMode === 'SANDBOX' ? this.sandboxFaction : this.playerFaction;

    for (const r of this.radars) {
      if (!r.visibleToPlayer) continue;
      const center = this.project(r);
      if (!center) continue;

      const col = this.factionColor(r.faction);
      const isAllied = r.faction === alliedFaction;
      const isSelected = isAllied && r.id === this.selectedRadarId;

      if (!r.isDeployed) {
        ctx.save();
        ctx.translate(center.x, center.y);
        ctx.fillStyle = 'rgba(9, 14, 20, 0.94)';
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isSelected ? '#FBBF24' : col;
        ctx.lineWidth = isSelected ? 2.4 : 1.8;
        ctx.stroke();
        ctx.font = '700 10px "JetBrains Mono", monospace';
        this.drawOutlinedText(ctx, `${r.name} [СВЕРНУТ]`, -38, -14, '#94A3B8');
        ctx.restore();
        continue;
      }

      const showPolygon = isAllied && (isSelected || this.showAllRadarsOfType);
      const poly = this.scanAltitudeM <= 300 ? r.polygonLow : r.polygonHigh;

      if (r.radarActive && poly.length >= 3 && showPolygon) {
        ctx.fillStyle =
          r.faction === 'UA'
            ? isSelected
              ? 'rgba(37, 99, 235, 0.22)'
              : 'rgba(37, 99, 235, 0.13)'
            : isSelected
              ? 'rgba(220, 38, 38, 0.22)'
              : 'rgba(220, 38, 38, 0.13)';
        ctx.beginPath();
        let started = false;
        for (const p of poly) {
          const sp = this.project(p);
          if (!sp) continue;
          if (!started) {
            ctx.moveTo(sp.x, sp.y);
            started = true;
          } else {
            ctx.lineTo(sp.x, sp.y);
          }
        }
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle =
          r.faction === 'UA'
            ? isSelected
              ? 'rgba(37, 99, 235, 0.9)'
              : 'rgba(37, 99, 235, 0.55)'
            : isSelected
              ? 'rgba(220, 38, 38, 0.9)'
              : 'rgba(220, 38, 38, 0.55)';
        ctx.lineWidth = isSelected ? 2 : 1.3;
        ctx.stroke();

        // 360-degree rotating sweep beam
        const sweepAng = (this.elapsedReal * 1.8 + r.id * 0.7) % (Math.PI * 2);
        const sweepKm = r.baseRangeKm;
        const beamEnd = this.project(
          moveGeoByKm(r, Math.cos(sweepAng), Math.sin(sweepAng), sweepKm * 0.85)
        );
        if (beamEnd) {
          ctx.strokeStyle =
            r.faction === 'UA'
              ? 'rgba(56, 189, 248, 0.65)'
              : 'rgba(248, 113, 113, 0.65)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(center.x, center.y);
          ctx.lineTo(beamEnd.x, beamEnd.y);
          ctx.stroke();
        }

        if (isSelected) {
          const rPx = this.kmToScreenPx(r, r.baseRangeKm);
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
          ctx.setLineDash([5, 6]);
          ctx.beginPath();
          ctx.arc(center.x, center.y, rPx, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      if ((r.shotFlashTimer ?? 0) > 0 && r.lastShotTarget) {
        const tgt = this.project(r.lastShotTarget);
        if (tgt) {
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.95)';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(center.x, center.y);
          ctx.lineTo(tgt.x, tgt.y);
          ctx.stroke();
        }
      }

      // Tactical Radar station icon (dish)
      ctx.save();
      ctx.translate(center.x, center.y);
      ctx.fillStyle = 'rgba(9, 14, 20, 0.94)';
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isSelected ? '#FBBF24' : col;
      ctx.lineWidth = isSelected ? 2.4 : 1.8;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 3, 6.5, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 3);
      ctx.lineTo(0, -6);
      ctx.stroke();

      ctx.font = '700 10px "JetBrains Mono", monospace';
      const status = r.radarActive
        ? `${r.name} [РАЗВЕРНУТ]`
        : `${r.name} [ТИШИНА]`;
      this.drawOutlinedText(
        ctx,
        status,
        -42,
        -15,
        r.radarActive ? '#F8FAFC' : '#CBD5E1'
      );
      ctx.restore();
    }
  }

  private drawSamBatteries(ctx: CanvasRenderingContext2D): void {
    const alliedFaction =
      this.gameMode === 'SANDBOX' ? this.sandboxFaction : this.playerFaction;

    for (const s of this.samBatteries) {
      if (!s.visibleToPlayer) continue;
      const center = this.project(s);
      if (!center) continue;
      const col = this.factionColor(s.faction);
      const isAllied = s.faction === alliedFaction;
      const isSelected = isAllied && s.id === this.selectedSamId;
      const showRadius = isAllied && (isSelected || this.showAllSamBatteries);

      if (showRadius) {
        const rPx = this.kmToScreenPx(s, s.rangeKm);
        ctx.save();
        ctx.fillStyle =
          s.faction === 'UA'
            ? 'rgba(56, 189, 248, 0.08)'
            : 'rgba(248, 113, 113, 0.08)';
        ctx.beginPath();
        ctx.arc(center.x, center.y, rPx, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = col;
        ctx.globalAlpha = 0.7;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([7, 5]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        if (s.linkedRadarId !== null) {
          const rad = this.radars.find((r) => r.id === s.linkedRadarId);
          const radPx = rad ? this.project(rad) : null;
          if (radPx) {
            ctx.save();
            ctx.strokeStyle = 'rgba(52, 211, 153, 0.7)';
            ctx.lineWidth = 1.6;
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.moveTo(center.x, center.y);
            ctx.lineTo(radPx.x, radPx.y);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();
          }
        }
      }

      if (s.shotFlashTimer > 0 && s.lastShotTarget) {
        const tgt = this.project(s.lastShotTarget);
        if (tgt) {
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.95)';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(center.x, center.y);
          ctx.lineTo(tgt.x, tgt.y);
          ctx.stroke();
        }
      }

      ctx.save();
      ctx.translate(center.x, center.y);
      ctx.fillStyle = 'rgba(9, 14, 20, 0.94)';
      ctx.fillRect(-12, -8, 24, 16);
      ctx.strokeStyle = isSelected ? '#FBBF24' : col;
      ctx.lineWidth = isSelected ? 2.4 : 1.8;
      ctx.strokeRect(-12, -8, 24, 16);

      // Angled missile tubes
      ctx.strokeStyle = s.hasRadarLock ? '#34D399' : '#FB7185';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-6, 4);
      ctx.lineTo(4, -5);
      ctx.moveTo(-1, 4);
      ctx.lineTo(8, -5);
      ctx.stroke();

      ctx.font = '700 10px "JetBrains Mono", monospace';
      const label = s.hasRadarLock
        ? `${s.name} [${s.missiles}/${s.maxMissiles}]`
        : `${s.name} [НЕТ РЛС]`;
      this.drawOutlinedText(
        ctx,
        label,
        -40,
        -13,
        s.hasRadarLock ? '#F8FAFC' : '#FB7185'
      );
      ctx.restore();
    }
  }

  private drawEwStations(ctx: CanvasRenderingContext2D): void {
    const alliedFaction =
      this.gameMode === 'SANDBOX' ? this.sandboxFaction : this.playerFaction;

    for (const ew of this.ewStations) {
      if (!ew.visibleToPlayer) continue;
      const center = this.project(ew);
      if (!center) continue;
      const rPx = this.kmToScreenPx(ew, ew.radiusKm);
      const col = ew.faction === 'UA' ? '#14B8A6' : '#F97316';

      const isAllied = ew.faction === alliedFaction;
      const isSelected = isAllied && ew.id === this.selectedEwId;
      const showRadius = isAllied && (isSelected || this.showAllEwOfType);

      ctx.save();
      ctx.translate(center.x, center.y);
      if (showRadius) {
        ctx.fillStyle =
          ew.faction === 'UA'
            ? 'rgba(20, 184, 166, 0.10)'
            : 'rgba(249, 115, 22, 0.10)';
        ctx.beginPath();
        ctx.arc(0, 0, rPx, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = col;
        ctx.globalAlpha = 0.65;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }

      ctx.fillStyle = '#0B1219';
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(10, 0);
      ctx.lineTo(0, 10);
      ctx.lineTo(-10, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.font = '700 10px "JetBrains Mono", monospace';
      this.drawOutlinedText(ctx, 'РЭБ', -10, -14, col);
      ctx.restore();
    }
  }

  private drawBuildings(ctx: CanvasRenderingContext2D): void {
    const alliedFaction =
      this.gameMode === 'SANDBOX' ? this.sandboxFaction : this.playerFaction;

    for (const b of this.buildings) {
      if (!b.visibleToPlayer) continue;
      const center = this.project(b);
      if (!center) continue;
      const col = this.factionColor(b.faction);
      const isAllied = b.faction === alliedFaction;

      ctx.save();
      ctx.translate(center.x, center.y);

      if (b.kind === 'SUBSTATION') {
        const isSelected = isAllied && b.id === this.selectedSubstationId;
        const showPowerRadius = isAllied && (isSelected || this.showAllSubstations);
        if (showPowerRadius) {
          const rPx = this.kmToScreenPx(b, b.powerRadiusKm);
          ctx.fillStyle = 'rgba(16, 185, 129, 0.08)';
          ctx.beginPath();
          ctx.arc(0, 0, rPx, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(16, 185, 129, 0.45)';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }

        ctx.fillStyle = '#0E1A14';
        ctx.fillRect(-10, -10, 20, 20);
        ctx.strokeStyle = isSelected ? '#FBBF24' : '#34D399';
        ctx.lineWidth = isSelected ? 2.5 : 2;
        ctx.strokeRect(-10, -10, 20, 20);

        ctx.fillStyle = '#34D399';
        ctx.beginPath();
        ctx.moveTo(2, -6);
        ctx.lineTo(-4, 1);
        ctx.lineTo(0, 1);
        ctx.lineTo(-2, 7);
        ctx.lineTo(4, -1);
        ctx.lineTo(0, -1);
        ctx.closePath();
        ctx.fill();

        ctx.font = '700 10px "JetBrains Mono", monospace';
        this.drawOutlinedText(ctx, 'ЭНЕРГО +50', -28, -14, '#34D399');
      } else if (b.kind === 'FACTORY') {
        ctx.fillStyle = '#0D131A';
        ctx.fillRect(-13, -9, 26, 18);
        ctx.strokeStyle = b.isPowered ? col : '#64748B';
        ctx.lineWidth = 2;
        ctx.strokeRect(-13, -9, 26, 18);

        ctx.beginPath();
        ctx.moveTo(-10, 3);
        ctx.lineTo(-10, -4);
        ctx.lineTo(-3, 0);
        ctx.lineTo(-3, -4);
        ctx.lineTo(4, 0);
        ctx.lineTo(4, -4);
        ctx.lineTo(10, 0);
        ctx.lineTo(10, 3);
        ctx.stroke();

        ctx.font = '700 10px "JetBrains Mono", monospace';
        this.drawOutlinedText(
          ctx,
          b.isPowered ? 'ЗАВОД' : 'НЕТ ТОКА!',
          -22,
          -13,
          b.isPowered ? '#F8FAFC' : '#FB7185'
        );

        if (b.isPowered) {
          const pct = clamp(b.prodTimer / b.prodInterval, 0, 1);
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(-13, 12, 26, 4);
          ctx.fillStyle = '#34D399';
          ctx.fillRect(-13, 12, 26 * pct, 4);
        }
      } else if (b.kind === 'DRONE_FACTORY') {
        const isSelected = isAllied && (b.id === this.selectedDroneFactoryId || this.showAllDroneFactories);
        ctx.fillStyle = '#0D131A';
        ctx.fillRect(-13, -10, 26, 20);
        ctx.strokeStyle = isSelected ? '#FBBF24' : '#38BDF8';
        ctx.lineWidth = isSelected ? 2.4 : 2;
        ctx.strokeRect(-13, -10, 26, 20);

        // Mini drone emblem inside factory
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-7, 2);
        ctx.lineTo(0, -5);
        ctx.lineTo(7, 2);
        ctx.moveTo(0, -5);
        ctx.lineTo(0, 5);
        ctx.stroke();

        ctx.font = '700 10px "JetBrains Mono", monospace';
        this.drawOutlinedText(
          ctx,
          b.droneBuildType ? 'СБОРКА БПЛА' : 'ДРОН-ЗАВОД',
          -34,
          -14,
          b.droneBuildType ? '#FBBF24' : '#38BDF8'
        );

        if (b.droneBuildType && b.droneBuildDuration) {
          const pct = clamp(
            (b.droneBuildTimer ?? 0) / b.droneBuildDuration,
            0,
            1
          );
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(-13, 12, 26, 4);
          ctx.fillStyle = '#F59E0B';
          ctx.fillRect(-13, 12, 26 * pct, 4);
        }
      } else if (b.kind === 'DEPOT') {
        const isSelected = isAllied && b.id === this.selectedDepotId;
        const showSupplyRadius =
          isAllied &&
          (isSelected ||
            this.showAllDepots ||
            this.activeTool === 'DRONE_TRUCK' ||
            this.selectedTruckId !== null ||
            this.selectedDroneFactoryId !== null);
        if (showSupplyRadius) {
          const rPx = this.kmToScreenPx(b, DEPOT_SUPPLY_RADIUS_KM);
          ctx.fillStyle = 'rgba(56, 189, 248, 0.06)';
          ctx.beginPath();
          ctx.arc(0, 0, rPx, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
          ctx.lineWidth = 1.4;
          ctx.setLineDash([6, 4]);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        ctx.fillStyle = '#0D131A';
        ctx.fillRect(-11, -11, 22, 22);
        ctx.strokeStyle = isSelected ? '#FBBF24' : col;
        ctx.lineWidth = isSelected ? 2.5 : 2;
        ctx.strokeRect(-11, -11, 22, 22);
        ctx.beginPath();
        ctx.moveTo(-11, -11);
        ctx.lineTo(11, 11);
        ctx.moveTo(11, -11);
        ctx.lineTo(-11, 11);
        ctx.stroke();

        const depotDroneCount = Object.values(b.droneStock ?? {}).reduce(
          (sum, n) => sum + (n ?? 0),
          0
        );
        ctx.font = '700 10px "JetBrains Mono", monospace';
        this.drawOutlinedText(
          ctx,
          depotDroneCount > 0 ? `СКЛАД [БПЛА:${depotDroneCount}]` : 'СКЛАД',
          depotDroneCount > 0 ? -36 : -17,
          -15,
          depotDroneCount > 0 ? '#38BDF8' : '#F8FAFC'
        );
      } else if (b.kind === 'AIRSTRIP') {
        const isSelected = isAllied && (b.id === this.selectedAirstripId || this.showAllAirstrips);
        ctx.fillStyle = '#1E242B';
        ctx.fillRect(-26, -6, 52, 12);
        ctx.strokeStyle = isSelected ? '#FBBF24' : col;
        ctx.lineWidth = isSelected ? 2.4 : 1.6;
        ctx.strokeRect(-26, -6, 52, 12);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(-20, 0);
        ctx.lineTo(20, 0);
        ctx.stroke();
        ctx.setLineDash([]);

        const totalStock = Object.values(b.droneStock ?? {}).reduce(
          (sum, n) => sum + (n ?? 0),
          0
        );
        const label =
          totalStock > 0 ? `ВПП [БПЛА:${totalStock}]` : 'ВПП / ТРАССА';
        ctx.font = '700 10px "JetBrains Mono", monospace';
        this.drawOutlinedText(
          ctx,
          label,
          -36,
          -10,
          totalStock > 0 ? '#FBBF24' : '#E2E8F0'
        );
      } else if (b.kind === 'DEPLOY_POST') {
        const isSelected = isAllied && b.id === this.selectedDeployPostId;
        ctx.fillStyle = '#0B131C';
        ctx.fillRect(-13, -11, 26, 22);
        ctx.strokeStyle = isSelected ? '#FBBF24' : '#38BDF8';
        ctx.lineWidth = isSelected ? 2.5 : 2;
        ctx.strokeRect(-13, -11, 26, 22);

        ctx.strokeStyle = '#34D399';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-7, 4);
        ctx.lineTo(0, -6);
        ctx.lineTo(7, 4);
        ctx.stroke();

        ctx.font = '700 10px "JetBrains Mono", monospace';
        this.drawOutlinedText(ctx, 'РАЗВЕРТ.', -24, -15, '#34D399');
      }

      if (b.hp < b.maxHp) {
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(-14, 17, 28, 4);
        ctx.fillStyle = '#F87171';
        ctx.fillRect(-14, 17, 28 * clamp(b.hp / b.maxHp, 0, 1), 4);
      }

      ctx.restore();
    }
  }

  private drawMobileAas(ctx: CanvasRenderingContext2D): void {
    const alliedFaction =
      this.gameMode === 'SANDBOX' ? this.sandboxFaction : this.playerFaction;

    for (const aa of this.mobileAas) {
      if (!aa.visibleToPlayer) continue;
      const center = this.project(aa);
      if (!center) continue;
      const col = this.factionColor(aa.faction);
      const isAllied = aa.faction === alliedFaction;
      const isSelected = isAllied && aa.id === this.selectedMaaId;
      const showRadius = isAllied && (isSelected || this.showAllMaaOfType);
      const rPx = this.kmToScreenPx(aa, aa.opticRangeKm);

      if (isSelected && aa.roadPath && aa.roadPath.length >= 2) {
        ctx.save();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        let started = false;
        for (let idx = Math.max(0, (aa.pathIndex ?? 1) - 1); idx < aa.roadPath.length; idx++) {
          const sp = this.project(aa.roadPath[idx]);
          if (!sp) continue;
          if (!started) {
            ctx.moveTo(sp.x, sp.y);
            started = true;
          } else {
            ctx.lineTo(sp.x, sp.y);
          }
        }
        if (started) ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      if (aa.shotFlashTimer > 0 && aa.lastShotTarget) {
        const tgt = this.project(aa.lastShotTarget);
        if (tgt) {
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.95)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(center.x, center.y);
          ctx.lineTo(tgt.x, tgt.y);
          ctx.stroke();
        }
      }

      ctx.save();
      ctx.translate(center.x, center.y);

      if (showRadius) {
        ctx.strokeStyle = col;
        ctx.globalAlpha = 0.42;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, rPx, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      if (isSelected) {
        ctx.strokeStyle = '#FBBF24';
        ctx.lineWidth = 2;
        ctx.strokeRect(-9, -9, 18, 18);
      }

      ctx.fillStyle = '#0B1219';
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = '700 10px "JetBrains Mono", monospace';
      const hasAmmo = (aa.maxAmmo ?? 0) > 0;
      const maaLabel = hasAmmo
        ? `${aa.name} [${aa.ammo ?? 0}/${aa.maxAmmo}]`
        : aa.name;
      const maaCol =
        hasAmmo && (aa.ammo ?? 0) <= 0 ? '#FB7185' : '#F8FAFC';
      this.drawOutlinedText(ctx, maaLabel, -32, -11, maaCol);
      ctx.restore();
    }
  }

  private drawHimars(ctx: CanvasRenderingContext2D): void {
    const alliedFaction =
      this.gameMode === 'SANDBOX' ? this.sandboxFaction : this.playerFaction;

    for (const h of this.himarsVehicles) {
      if (!h.visibleToPlayer) continue;
      const center = this.project(h);
      if (!center) continue;
      const col = this.factionColor(h.faction);
      const isAllied = h.faction === alliedFaction;
      const isSelected = isAllied && h.id === this.selectedHimarsId;
      const showRange = isAllied && (isSelected || this.showAllHimars);

      if (showRange) {
        const rangeKm = h.faction === 'RU' ? 320 : h.mode === 'ATACMS' ? 300 : 150;
        const rPx = this.kmToScreenPx(h, rangeKm);
        ctx.save();
        ctx.strokeStyle = 'rgba(249, 115, 22, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(center.x, center.y, rPx, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      if (isSelected && h.roadPath.length >= 2) {
        ctx.save();
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.75)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        let started = false;
        for (let idx = Math.max(0, h.pathIndex - 1); idx < h.roadPath.length; idx++) {
          const sp = this.project(h.roadPath[idx]);
          if (!sp) continue;
          if (!started) {
            ctx.moveTo(sp.x, sp.y);
            started = true;
          } else {
            ctx.lineTo(sp.x, sp.y);
          }
        }
        if (started) ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      ctx.save();
      ctx.translate(center.x, center.y);
      if (isSelected) {
        ctx.strokeStyle = '#FBBF24';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, 16, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.save();
      ctx.rotate(Math.atan2(-h.dirY, h.dirX));
      ctx.fillStyle = '#090E14';
      ctx.fillRect(-10, -5, 20, 10);
      ctx.fillStyle = col;
      ctx.fillRect(-9, -4, 14, 8);
      ctx.fillStyle = '#FBBF24';
      ctx.fillRect(-7, -3, 8, 6);
      ctx.restore();

      ctx.font = '700 10px "JetBrains Mono", monospace';
      const label =
        h.faction === 'RU'
          ? `Искандер [${h.ammo}/${h.maxAmmo}]`
          : `HIMARS ${h.mode === 'ATACMS' ? 'ATACMS' : 'GMLRS'} [${h.ammo}/${h.maxAmmo}]`;
      this.drawOutlinedText(ctx, label, -38, -12, '#FBBF24');
      ctx.restore();
    }
  }

  private drawTrucks(ctx: CanvasRenderingContext2D): void {
    const drawnRoutes = new Set<number>();
    for (const t of this.trucks) {
      if (!t.visibleToPlayer || !t.roadReady) continue;

      if (t.roadPath.length >= 2 && !drawnRoutes.has(t.targetDepotId)) {
        drawnRoutes.add(t.targetDepotId);
        ctx.save();
        ctx.strokeStyle =
          t.faction === 'UA'
            ? 'rgba(52, 211, 153, 0.35)'
            : 'rgba(248, 113, 113, 0.35)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        let started = false;
        for (const pt of t.roadPath) {
          const sp = this.project(pt);
          if (!sp) continue;
          if (!started) {
            ctx.moveTo(sp.x, sp.y);
            started = true;
          } else {
            ctx.lineTo(sp.x, sp.y);
          }
        }
        if (started) ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      const center = this.project(t);
      if (!center) continue;
      const col = this.factionColor(t.faction);
      ctx.save();
      ctx.translate(center.x, center.y);
      ctx.rotate(Math.atan2(-t.dirY, t.dirX));
      ctx.fillStyle = '#090E14';
      ctx.fillRect(-6, -4, 12, 8);
      ctx.fillStyle = col;
      ctx.fillRect(-5, -3, 10, 6);
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(2, -2, 3, 4);
      ctx.restore();
    }
  }

  private drawDroneTrucks(ctx: CanvasRenderingContext2D): void {
    const alliedFaction =
      this.gameMode === 'SANDBOX' ? this.sandboxFaction : this.playerFaction;

    for (const t of this.droneTrucks) {
      if (!t.visibleToPlayer) continue;
      const center = this.project(t);
      if (!center) continue;
      const isAllied = t.faction === alliedFaction;
      const isSelected = isAllied && (t.id === this.selectedTruckId || this.showAllTrucks);

      if (isSelected && t.roadPath.length >= 2) {
        ctx.save();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        let started = false;
        for (let idx = Math.max(0, t.pathIndex - 1); idx < t.roadPath.length; idx++) {
          const sp = this.project(t.roadPath[idx]);
          if (!sp) continue;
          if (!started) {
            ctx.moveTo(sp.x, sp.y);
            started = true;
          } else {
            ctx.lineTo(sp.x, sp.y);
          }
        }
        if (started) ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      ctx.save();
      ctx.translate(center.x, center.y);

      if (isSelected) {
        ctx.strokeStyle = '#090E14';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(0, 0, 17, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#FBBF24';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 17, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.save();
      ctx.rotate(Math.atan2(-t.dirY, t.dirX));
      // Semi-truck trailer + cab
      ctx.fillStyle = '#090E14';
      ctx.fillRect(-11, -6, 22, 12);
      ctx.fillStyle = t.inDepotRange ? '#0EA5E9' : '#D97706';
      ctx.fillRect(-10, -5, 14, 10);
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(5, -4, 5, 8);
      ctx.restore();

      const totalStock = Object.values(t.droneStock).reduce(
        (sum, n) => sum + (n ?? 0),
        0
      );
      ctx.font = '700 10px "JetBrains Mono", monospace';
      const label = t.inDepotRange
        ? `ФУРА [${totalStock}]`
        : `ФУРА [${totalStock}] !`;
      this.drawOutlinedText(
        ctx,
        label,
        -24,
        -11,
        t.inDepotRange ? '#38BDF8' : '#FBBF24'
      );

      ctx.restore();
    }
  }

  private drawRoadDrones(ctx: CanvasRenderingContext2D): void {
    const drawnPaths = new Set<string>();
    for (const d of this.roadDrones) {
      if (!d.visibleToPlayer) continue;
      const pathKey = `${d.targetBuildingId}_${d.roadPath.length}`;
      if (!drawnPaths.has(pathKey) && d.roadPath.length >= 2) {
        drawnPaths.add(pathKey);
        ctx.save();
        ctx.strokeStyle =
          d.destinationKind === 'DEPOT'
            ? 'rgba(56, 189, 248, 0.55)'
            : 'rgba(251, 191, 36, 0.52)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        let started = false;
        for (const pt of d.roadPath) {
          const sp = this.project(pt);
          if (!sp) continue;
          if (!started) {
            ctx.moveTo(sp.x, sp.y);
            started = true;
          } else {
            ctx.lineTo(sp.x, sp.y);
          }
        }
        if (started) ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      if (d.delayTimer > 0) continue;
      const center = this.project(d);
      if (!center) continue;
      ctx.save();
      ctx.translate(center.x, center.y);
      ctx.rotate(Math.atan2(-d.dirY, d.dirX));

      // Ground transport carrying manufactured drone
      ctx.fillStyle = '#090E14';
      ctx.fillRect(-8, -5, 16, 10);
      ctx.fillStyle = d.destinationKind === 'DEPOT' ? '#38BDF8' : '#F59E0B';
      ctx.fillRect(-7, -4, 14, 8);

      // Drone wing silhouette on carrier bed
      ctx.fillStyle = '#090E14';
      ctx.beginPath();
      ctx.moveTo(5, 0);
      ctx.lineTo(-3, -3);
      ctx.lineTo(-3, 3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  private drawDroneRoutesPreview(ctx: CanvasRenderingContext2D): void {
    let originPos: GeoPos | null = null;
    let targetPos: GeoPos | null = null;

    if (this.selectedAirstripId !== null && this.airstripDroneType) {
      const airstrip = this.buildings.find(
        (b) => b.id === this.selectedAirstripId && b.kind === 'AIRSTRIP'
      );
      if (airstrip) {
        originPos = airstrip;
        targetPos = this.airstripTargetPos;
      }
    } else if (this.selectedTruckId !== null && this.truckDroneType) {
      const truck = this.droneTrucks.find((t) => t.id === this.selectedTruckId);
      if (truck) {
        originPos = truck;
        targetPos = this.truckTargetPos;
      }
    }

    if (!originPos) return;

    const endGeo = targetPos ?? this.mouseGeo;
    const originPx = this.project(originPos);
    const endPx = this.project(endGeo);
    if (!originPx || !endPx) return;

    ctx.save();
    ctx.strokeStyle = targetPos
      ? 'rgba(52, 211, 153, 0.95)'
      : 'rgba(245, 158, 11, 0.9)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.moveTo(originPx.x, originPx.y);
    for (const wp of this.pendingWaypoints) {
      const p = this.project(wp);
      if (p) ctx.lineTo(p.x, p.y);
    }
    ctx.lineTo(endPx.x, endPx.y);
    ctx.stroke();
    ctx.setLineDash([]);

    for (const wp of this.pendingWaypoints) {
      const p = this.project(wp);
      if (!p) continue;
      ctx.fillStyle = '#090E14';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    if (targetPos) {
      ctx.strokeStyle = '#34D399';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(endPx.x, endPx.y, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(endPx.x - 16, endPx.y);
      ctx.lineTo(endPx.x + 16, endPx.y);
      ctx.moveTo(endPx.x, endPx.y - 16);
      ctx.lineTo(endPx.x, endPx.y + 16);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawDrones(ctx: CanvasRenderingContext2D): void {
    for (const d of this.drones) {
      if (!d.visibleToPlayer) continue;
      const center = this.project(d);
      if (!center) continue;
      const col = d.isJammed ? '#FACC15' : this.factionColor(d.faction);

      ctx.save();
      ctx.translate(center.x, center.y);

      ctx.strokeStyle = col;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(d.dirX * 18, -d.dirY * 18);
      ctx.stroke();
      ctx.globalAlpha = 1;

      ctx.save();
      ctx.rotate(Math.atan2(-d.dirY, d.dirX));
      ctx.fillStyle = '#090E14';
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(-6, -6);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-6, 6);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(-5, -5);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-5, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.restore();
    }
  }

  private drawHelicopters(ctx: CanvasRenderingContext2D): void {
    const alliedFaction =
      this.gameMode === 'SANDBOX' ? this.sandboxFaction : this.playerFaction;

    for (const h of this.helicopters) {
      if (!h.visibleToPlayer) continue;
      const center = this.project(h);
      if (!center) continue;
      const col = this.factionColor(h.faction);
      const isAllied = h.faction === alliedFaction;
      const isSelected = isAllied && (h.id === this.selectedHelicopterId || this.showAllHelicopters);

      if (
        isSelected &&
        h.waypoint &&
        (h.faction === this.playerFaction || this.gameMode === 'SANDBOX')
      ) {
        const wpPx = this.project(h.waypoint);
        if (wpPx) {
          ctx.save();
          ctx.strokeStyle = '#34D399';
          ctx.lineWidth = 1.6;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.moveTo(center.x, center.y);
          ctx.lineTo(wpPx.x, wpPx.y);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }
      }

      if (h.shotFlashTimer > 0 && h.lastShotTarget) {
        const tgt = this.project(h.lastShotTarget);
        if (tgt) {
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.95)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(center.x, center.y);
          ctx.lineTo(tgt.x, tgt.y);
          ctx.stroke();
        }
      }

      ctx.save();
      ctx.translate(center.x, center.y);
      if (isSelected) {
        ctx.strokeStyle = '#FBBF24';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 17, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Helicopter body + spinning rotor
      ctx.save();
      ctx.rotate(Math.atan2(-h.dirY, h.dirX));
      ctx.fillStyle = '#090E14';
      ctx.fillRect(-10, -4, 16, 8);
      ctx.fillStyle = col;
      ctx.fillRect(-9, -3, 14, 6);
      ctx.fillRect(-13, -1, 5, 2);
      ctx.restore();

      const rotorAng = h.isLanded ? 0.5 : (this.elapsedReal * 18 + h.id) % (Math.PI * 2);
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(Math.cos(rotorAng) * 11, Math.sin(rotorAng) * 11);
      ctx.lineTo(-Math.cos(rotorAng) * 11, -Math.sin(rotorAng) * 11);
      ctx.moveTo(Math.cos(rotorAng + Math.PI / 2) * 11, Math.sin(rotorAng + Math.PI / 2) * 11);
      ctx.lineTo(-Math.cos(rotorAng + Math.PI / 2) * 11, -Math.sin(rotorAng + Math.PI / 2) * 11);
      ctx.stroke();

      const badge = h.isLanded ? 'НА ВПП' : 'В полете';
      ctx.font = '700 10px "JetBrains Mono", monospace';
      this.drawOutlinedText(ctx, `${h.name} [${badge}]`, 13, -8, '#34D399');
      ctx.restore();
    }
  }

  private drawJets(ctx: CanvasRenderingContext2D): void {
    const alliedFaction =
      this.gameMode === 'SANDBOX' ? this.sandboxFaction : this.playerFaction;

    for (const j of this.jets) {
      if (!j.visibleToPlayer) continue;
      const center = this.project(j);
      if (!center) continue;
      const col = this.factionColor(j.faction);
      const isAllied = j.faction === alliedFaction;
      const isSelected = isAllied && (j.id === this.selectedJetId || this.showAllJets);

      if (
        isSelected &&
        j.waypoint &&
        (j.faction === this.playerFaction || this.gameMode === 'SANDBOX')
      ) {
        const wpPx = this.project(j.waypoint);
        if (wpPx) {
          ctx.save();
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.7)';
          ctx.lineWidth = 2.6;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.moveTo(center.x, center.y);
          ctx.lineTo(wpPx.x, wpPx.y);
          ctx.stroke();

          ctx.strokeStyle = '#FBBF24';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(center.x, center.y);
          ctx.lineTo(wpPx.x, wpPx.y);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }
      }

      ctx.save();
      ctx.translate(center.x, center.y);

      if (isSelected) {
        ctx.strokeStyle = '#090E14';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(0, 0, 19, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#FBBF24';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, 19, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (j.flareTimer > 0) {
        for (let f = 0; f < 4; f++) {
          ctx.fillStyle = 'rgba(254, 240, 138, 0.95)';
          ctx.beginPath();
          ctx.arc(
            (Math.random() - 0.5) * 34,
            (Math.random() - 0.5) * 34,
            2.5,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
      }

      ctx.save();
      ctx.rotate(Math.atan2(-j.dirY, j.dirX));
      if (j.afterburner) {
        ctx.strokeStyle = '#FB923C';
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        ctx.moveTo(-8, 0);
        ctx.lineTo(-22, 0);
        ctx.stroke();
      }

      // Dark outline behind MiG silhouette for bright terrain contrast
      ctx.strokeStyle = '#090E14';
      ctx.lineWidth = 2.4;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(2, -3);
      ctx.lineTo(-7, -11);
      ctx.lineTo(-10, -11);
      ctx.lineTo(-6, -3);
      ctx.lineTo(-12, -5);
      ctx.lineTo(-10, 0);
      ctx.lineTo(-12, 5);
      ctx.lineTo(-6, 3);
      ctx.lineTo(-10, 11);
      ctx.lineTo(-7, 11);
      ctx.lineTo(2, 3);
      ctx.closePath();
      ctx.stroke();
      ctx.fill();
      ctx.restore();

      const fuelPct = Math.round((j.fuel / j.maxFuel) * 100);
      ctx.font = '700 10px "JetBrains Mono", monospace';
      const altBadge = j.isLanded ? 'НА ВПП' : 'В полете';
      this.drawOutlinedText(
        ctx,
        `${j.name} [${altBadge}] Т:${fuelPct}% Р:${j.missiles}`,
        14,
        -10,
        '#F8FAFC'
      );
      ctx.restore();
    }
  }

  private drawMissiles(ctx: CanvasRenderingContext2D): void {
    for (const m of this.missiles) {
      if (!m.visibleToPlayer) continue;
      const center = this.project(m);
      if (!center) continue;
      const mt = m.missileType;
      const isBomb =
        mt === 'FAB_250' ||
        mt === 'FAB_500' ||
        mt === 'FAB_1500' ||
        mt === 'KAB_250' ||
        mt === 'KAB_500' ||
        mt === 'KAB_1500' ||
        mt === 'JDAM_ER' ||
        mt === 'AASM_HAMMER' ||
        mt === 'GBU_39_SDB';
      const isRocketPod = mt === 'ROCKET_S8' || mt === 'ROCKET_S5';

      ctx.save();
      if (isBomb) {
        const isGlide =
          mt === 'KAB_250' ||
          mt === 'KAB_500' ||
          mt === 'KAB_1500' ||
          mt === 'JDAM_ER' ||
          mt === 'AASM_HAMMER' ||
          mt === 'GBU_39_SDB';
        ctx.translate(center.x, center.y);
        ctx.rotate(Math.atan2(-m.dirY, m.dirX));
        ctx.fillStyle = '#090E14';
        ctx.beginPath();
        ctx.moveTo(7, 0);
        ctx.lineTo(-2, isGlide ? -6 : -3);
        ctx.lineTo(-6, 0);
        ctx.lineTo(-2, isGlide ? 6 : 3);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = isGlide ? '#38BDF8' : '#FB923C';
        ctx.beginPath();
        ctx.moveTo(6, 0);
        ctx.lineTo(-2, isGlide ? -5 : -2.5);
        ctx.lineTo(-5, 0);
        ctx.lineTo(-2, isGlide ? 5 : 2.5);
        ctx.closePath();
        ctx.fill();
      } else {
        const col = m.isAntiRadiation
          ? '#E879F9'
          : isRocketPod
            ? '#FB923C'
            : '#FBBF24';
        ctx.strokeStyle = '#090E14';
        ctx.lineWidth = isRocketPod ? 3.2 : 4.2;
        ctx.beginPath();
        ctx.moveTo(center.x - m.dirX * (isRocketPod ? 8 : 12), center.y + m.dirY * (isRocketPod ? 8 : 12));
        ctx.lineTo(center.x + m.dirX * 5, center.y - m.dirY * 5);
        ctx.stroke();

        ctx.strokeStyle = col;
        ctx.lineWidth = isRocketPod ? 1.8 : 2.5;
        ctx.beginPath();
        ctx.moveTo(center.x - m.dirX * (isRocketPod ? 8 : 12), center.y + m.dirY * (isRocketPod ? 8 : 12));
        ctx.lineTo(center.x + m.dirX * 5, center.y - m.dirY * 5);
        ctx.stroke();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(center.x + m.dirX * 5, center.y - m.dirY * 5, isRocketPod ? 1.8 : 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      const center = this.project(p);
      if (!center) continue;
      const t = 1 - p.life / p.maxLife;
      const r = p.size + (p.endSize - p.size) * t;
      ctx.save();
      ctx.globalAlpha = clamp(p.alpha * (1 - t), 0, 1);
      if (p.kind === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(center.x, center.y, Math.max(1, r), 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(center.x, center.y, Math.max(0.5, r), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawPlacementGhost(ctx: CanvasRenderingContext2D): void {
    if (this.activeTool === 'SELECT') return;
    const center = this.project(this.mouseGeo);
    if (!center) return;

    let targetFaction: Faction =
      this.gameMode === 'SANDBOX' ? this.sandboxFaction : this.playerFaction;
    if (this.gameMode === 'SANDBOX') {
      const terr = getTerritoryAt(this.mouseGeo.lat, this.mouseGeo.lng);
      if (terr === 'RU' || terr === 'BY') targetFaction = 'RU';
      else if (terr === 'UA' || terr === 'PL' || terr === 'LT' || terr === 'LV' || terr === 'EE') {
        targetFaction = 'UA';
      }
    }

    const check = this.validateBuildSpot(
      this.mouseGeo.lat,
      this.mouseGeo.lng,
      this.activeTool,
      targetFaction
    );
    const col = check.valid ? '#10B981' : '#EF4444';

    ctx.save();
    ctx.translate(center.x, center.y);

    if (
      this.activeTool !== 'JET' &&
      this.activeTool !== 'HELICOPTER' &&
      this.activeTool !== 'DRONE_TRUCK' &&
      this.activeTool !== 'HIMARS' &&
      this.activeTool !== 'MAA'
    ) {
      const spacingKm =
        this.activeTool === 'AIRSTRIP'
          ? 24
          : this.activeTool === 'RADAR' || this.activeTool === 'SAM'
            ? 15
            : this.activeTool === 'SUB' ||
                this.activeTool === 'FAC' ||
                this.activeTool === 'DRONE_FAC' ||
                this.activeTool === 'DEPOT' ||
                this.activeTool === 'DEPLOY_POST'
              ? 20
              : 18;
      const spacingPx = this.kmToScreenPx(this.mouseGeo, spacingKm);
      ctx.strokeStyle = col;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, spacingPx, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (this.activeTool === 'SUB') {
      const rPx = this.kmToScreenPx(this.mouseGeo, 95);
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.55)';
      ctx.beginPath();
      ctx.arc(0, 0, rPx, 0, Math.PI * 2);
      ctx.stroke();
    } else if (this.activeTool === 'EW') {
      const rPx = this.kmToScreenPx(this.mouseGeo, 55);
      ctx.strokeStyle = 'rgba(20, 184, 166, 0.55)';
      ctx.beginPath();
      ctx.arc(0, 0, rPx, 0, Math.PI * 2);
      ctx.stroke();
    } else if (this.activeTool === 'MAA') {
      const rPx = this.kmToScreenPx(this.mouseGeo, 35);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.beginPath();
      ctx.arc(0, 0, rPx, 0, Math.PI * 2);
      ctx.stroke();
    } else if (this.activeTool === 'RADAR') {
      const rangeKm = RADARS_CATALOG[this.selectedRadarType]?.baseRangeKm ?? 160;
      const rPx = this.kmToScreenPx(this.mouseGeo, rangeKm);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.48)';
      ctx.beginPath();
      ctx.arc(0, 0, rPx, 0, Math.PI * 2);
      ctx.stroke();
    } else if (this.activeTool === 'SAM') {
      const rangeKm = SAMS_CATALOG[this.selectedSamType]?.rangeKm ?? 150;
      const rPx = this.kmToScreenPx(this.mouseGeo, rangeKm);
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
      ctx.beginPath();
      ctx.arc(0, 0, rPx, 0, Math.PI * 2);
      ctx.stroke();
    } else if (this.activeTool === 'HIMARS') {
      const rPx = this.kmToScreenPx(this.mouseGeo, targetFaction === 'RU' ? 320 : 300);
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.45)';
      ctx.beginPath();
      ctx.arc(0, 0, rPx, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.globalAlpha = 0.95;
    ctx.strokeStyle = '#090E14';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(-12, -10, 24, 20);
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.strokeRect(-12, -10, 24, 20);

    if (!check.valid && check.reason) {
      ctx.font = '700 11px "Manrope", sans-serif';
      this.drawOutlinedText(ctx, check.reason, 18, 4, '#FB7185');
    } else if (this.activeTool === 'DRONE_TRUCK') {
      const inDepotRange = this.buildings.some(
        (b) =>
          b.faction === targetFaction &&
          b.kind === 'DEPOT' &&
          geoDistKm(b, this.mouseGeo) <= DEPOT_SUPPLY_RADIUS_KM
      );
      ctx.font = '700 11px "Manrope", sans-serif';
      this.drawOutlinedText(
        ctx,
        inDepotRange
          ? 'В радиусе Склада (снабжение FP-1 / Паляницей)'
          : 'Вне радиуса Склада — поставьте в голубой круг Склада',
        18,
        4,
        inDepotRange ? '#38BDF8' : '#FBBF24'
      );
    }

    ctx.restore();
  }
}
