import React, { useState } from 'react';
import {
  BuildTool,
  DroneType,
  Faction,
  HelicopterType,
  HudSnapshot,
  JetType,
  MapStyleMode,
  MissileType,
  MobileAaType,
  RadarType,
  SamType,
} from '../game/types';
import {
  DRONE_TYPES_CATALOG,
  MISSILES_CATALOG,
  RADARS_CATALOG,
  SAMS_CATALOG,
  TOOL_LABELS,
  UNITS_CATALOG,
  getAirstripOrdnanceForFaction,
  getDroneTypesForAirstrip,
  getDroneTypesForFactory,
  getDroneTypesForTruck,
  getJetCompatibleAams,
  getJetCompatibleGroundWeapons,
  getMaaCatalogKey,
} from '../game/unitsConfig';

type CatalogTab = 'BUILDINGS' | 'ARSENAL' | null;

interface TacticalHudProps {
  hud: HudSnapshot;
  mapTypeId: MapStyleMode;
  showControlsHint: boolean;
  onSelectTool: (tool: BuildTool) => void;
  onSetTimeScale: (scale: number) => void;
  onToggleFog: () => void;
  onSetScanAlt: (altM: number) => void;
  onToggleRadar: () => void;
  onToggleAfterburner: () => void;
  onFireMissile: (antiRad: boolean) => void;
  onRedirectMissiles: () => void;
  onDeployFlares: () => void;
  onOpenSettings: () => void;
  onTogglePause: () => void;
  onChangeMapType: (mode: MapStyleMode) => void;
  onToggleControlsHint: () => void;
  onToggleSandboxFaction: () => void;
  onCloseBuilding: () => void;
  onSelectAirstripDroneType: (type: DroneType | null) => void;
  onSelectTruckDroneType: (type: DroneType | null) => void;
  onConfirmDroneLaunch: () => void;
  onCancelDroneLaunch: () => void;
  onOrderDroneProduction: (type: DroneType) => void;
  onSetJetSubtype: (type: JetType) => void;
  onSetHelicopterSubtype: (type: HelicopterType) => void;
  onSetSamSubtype: (type: SamType) => void;
  onSetRadarSubtype: (type: RadarType) => void;
  onSetMaaSubtype: (type: MobileAaType) => void;
  onDeployUnitFromPost: (
    category: 'MAA' | 'HIMARS' | 'SAM' | 'RADAR' | 'JET' | 'HELI',
    subType: string
  ) => void;
  onArmStrikeMissile: (type: MissileType) => void;
  onToggleHimarsMode: () => void;
  onFireHelicopterWeapon: () => void;
  onProduceManpadsBatch: (type: 'STINGER' | 'IGLA') => void;
  onOrderAirstripOrdnance: (type: MissileType) => void;
  onSetJetAam: (type: MissileType) => void;
  onSetJetGroundWeapon: (type: MissileType) => void;
  onSetHelicopterGroundWeapon: (type: MissileType) => void;
  onFireJetGroundWeapon: () => void;
  onFireHelicopterRockets: () => void;
  onToggleRadarDeployment: () => void;
}

const BUILDINGS_CATALOG_TOOLS: { tool: BuildTool; subText: string }[] = [
  { tool: 'SUB', subText: '800$ · +50 МВт' },
  { tool: 'FAC', subText: '1500$ · -25 МВт' },
  { tool: 'DRONE_FAC', subText: '1300$ · БПЛА' },
  { tool: 'DEPOT', subText: '900$ · +120 БК' },
  { tool: 'AIRSTRIP', subText: '700$ · ВПП/Авиа' },
  { tool: 'DEPLOY_POST', subText: '1100$ · Штаб/Ракеты' },
];

const ARSENAL_TOOLS: { tool: BuildTool; subText: string }[] = [
  { tool: 'RADAR', subText: '900-1100$ · РЛС' },
  { tool: 'SAM', subText: '1100-1300$ · ЗРК' },
  { tool: 'MAA', subText: '350-850$ · ЗСУ/ПЗРК' },
  { tool: 'HIMARS', subText: '1800-2000$ · ОТРК' },
  { tool: 'EW', subText: '600$ · РЭБ' },
  { tool: 'JET', subText: '2200-2900$ · Авиа' },
  { tool: 'HELICOPTER', subText: '1500-2000$ · Верт.' },
  { tool: 'DRONE_TRUCK', subText: '450$ · Фура БПЛА' },
];

const BUILDING_TOOL_SET = new Set<BuildTool>([
  'SUB',
  'FAC',
  'DRONE_FAC',
  'DEPOT',
  'AIRSTRIP',
  'DEPLOY_POST',
]);
const ARSENAL_TOOL_SET = new Set<BuildTool>([
  'RADAR',
  'SAM',
  'EW',
  'MAA',
  'HIMARS',
  'JET',
  'HELICOPTER',
  'DRONE_TRUCK',
]);

const MAP_MODES: { id: MapStyleMode; label: string }[] = [
  { id: 'roadmap', label: 'Схема' },
  { id: 'satellite', label: 'Спутник' },
];

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const TacticalHud: React.FC<TacticalHudProps> = ({
  hud,
  mapTypeId,
  showControlsHint,
  onSelectTool,
  onSetTimeScale,
  onToggleFog,
  onSetScanAlt,
  onToggleRadar,
  onToggleAfterburner,
  onFireMissile,
  onRedirectMissiles,
  onDeployFlares,
  onOpenSettings,
  onTogglePause,
  onChangeMapType,
  onToggleControlsHint,
  onToggleSandboxFaction,
  onCloseBuilding,
  onSelectAirstripDroneType,
  onSelectTruckDroneType,
  onConfirmDroneLaunch,
  onCancelDroneLaunch,
  onOrderDroneProduction,
  onSetJetSubtype,
  onSetHelicopterSubtype,
  onSetSamSubtype,
  onSetRadarSubtype,
  onSetMaaSubtype,
  onDeployUnitFromPost,
  onArmStrikeMissile,
  onToggleHimarsMode,
  onFireHelicopterWeapon,
  onProduceManpadsBatch,
  onOrderAirstripOrdnance,
  onSetJetAam,
  onSetJetGroundWeapon,
  onSetHelicopterGroundWeapon,
  onFireJetGroundWeapon,
  onFireHelicopterRockets,
  onToggleRadarDeployment,
}) => {
  const [openCatalog, setOpenCatalog] = useState<CatalogTab>(null);

  const activeFaction: Faction =
    hud.gameMode === 'SANDBOX' ? hud.sandboxFaction : hud.playerFaction;
  const factionLabel = hud.playerFaction === 'UA' ? 'Украина (UA)' : 'Россия (RU)';
  const factionColor =
    hud.playerFaction === 'UA' ? 'text-[#38BDF8]' : 'text-[#F87171]';
  const energySign = hud.energyNet >= 0 ? '+' : '';
  const activeMeta = TOOL_LABELS[hud.activeTool];

  const handleToggleCatalog = (tab: Exclude<CatalogTab, null>) => {
    setOpenCatalog((prev) => (prev === tab ? null : tab));
  };

  const selectedAirstrip = hud.selectedAirstrip;
  const selectedDroneFactory = hud.selectedDroneFactory;
  const selectedDroneTruck = hud.selectedDroneTruck;
  const selectedDeployPost = hud.selectedDeployPost;

  const pendingLaunch =
    selectedAirstrip &&
    selectedAirstrip.selectedDroneType &&
    selectedAirstrip.pendingTarget
      ? {
          droneType: selectedAirstrip.selectedDroneType,
          target: selectedAirstrip.pendingTarget,
          count: selectedAirstrip.launchCount,
          waypointsCount: selectedAirstrip.pendingWaypointsCount,
          launcherLabel: 'Аэродром / ВПП',
        }
      : selectedDroneTruck &&
          selectedDroneTruck.selectedDroneType &&
          selectedDroneTruck.pendingTarget
        ? {
            droneType: selectedDroneTruck.selectedDroneType,
            target: selectedDroneTruck.pendingTarget,
            count: selectedDroneTruck.launchCount,
            waypointsCount: selectedDroneTruck.pendingWaypointsCount,
            launcherLabel: 'Фура БПЛА',
          }
        : null;

  const visibleArsenalTools = ARSENAL_TOOLS.filter(
    ({ tool }) =>
      tool !== 'DRONE_TRUCK' ||
      hud.playerFaction === 'UA' ||
      hud.gameMode === 'SANDBOX'
  );

  const radarChoices: RadarType[] =
    activeFaction === 'UA'
      ? ['PATRIOT_RADAR', 'S300_RADAR_UA']
      : ['S400_RADAR', 'S300_RADAR_RU'];
  const samChoices: SamType[] =
    activeFaction === 'UA' ? ['PATRIOT', 'S300_UA'] : ['S400', 'S300_RU'];
  const maaChoices: MobileAaType[] =
    activeFaction === 'UA'
      ? ['GEPARD', 'SKYNEX', 'STINGER_PICKUP', 'P1SUN_PICKUP']
      : ['PANTSIR_S1', 'TUNGUSKA', 'IGLA_PICKUP', 'ELKA_PICKUP'];
  const jetChoices: JetType[] =
    activeFaction === 'UA'
      ? ['F_16', 'JAS_39', 'SU_27_UA', 'SU_25', 'SU_24', 'MIG_29']
      : ['SU_30', 'SU_27_RU', 'SU_34', 'MIG_35'];
  const heliChoices: HelicopterType[] =
    activeFaction === 'UA' ? ['MI_24', 'MI_8'] : ['KA_52', 'MI_17'];

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 md:p-4 pb-6">
      {/* Top-Center Score / Strength Bar between warring factions */}
      <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 pointer-events-auto flex flex-col items-center gap-1">
        <div className="flex items-center gap-3 bg-[#0B1219]/92 border border-[#1E2E3E] rounded-md px-4 py-1.5 text-xs font-mono shadow-md">
          <span className="text-[#38BDF8] font-bold">Украина</span>
          <div className="w-48 h-2.5 bg-[#1E293B] rounded-sm overflow-hidden flex">
            <div
              className="h-full bg-[#38BDF8] transition-all"
              style={{
                width: `${Math.max(
                  15,
                  Math.min(
                    85,
                    (hud.playerBuildingsCount /
                      Math.max(1, hud.playerBuildingsCount + hud.enemyBuildingsVisibleCount)) *
                      100
                  )
                )}%`,
              }}
            />
            <div
              className="h-full bg-[#F87171] transition-all"
              style={{ flex: 1 }}
            />
          </div>
          <span className="text-[#F87171] font-bold">Россия</span>
        </div>
      </div>

      {/* Top Perimeter Row: Right = Resources & Controls */}
      <div className="flex items-start justify-end gap-3">
        {/* Top-Right Corner: Money, Energy, Depot Ammo + Tactical Controls */}
        <div className="flex flex-col items-end gap-1.5 ml-auto">
          <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-3 md:gap-4 bg-[#0B1219]/92 border border-[#1E2E3E] rounded-md px-3.5 py-2 text-xs font-mono tabular-nums">
            <span className={`font-bold whitespace-nowrap ${factionColor}`}>{factionLabel}</span>
            <span className="text-[#334155]" aria-hidden="true">·</span>
            <span className="text-[#E2E8F0] whitespace-nowrap">
              Деньги <strong className="text-[#FBBF24]">{hud.budget}$</strong>
            </span>
            <span className="text-[#334155]" aria-hidden="true">·</span>
            <span className="text-[#E2E8F0] whitespace-nowrap">
              Энергия{' '}
              <strong
                className={
                  hud.energyNet >= 0 ? 'text-[#34D399]' : 'text-[#FB7185]'
                }
              >
                {energySign}{hud.energyNet} МВт
              </strong>
            </span>
            <span className="text-[#334155]" aria-hidden="true">·</span>
            <span className="text-[#E2E8F0] whitespace-nowrap">
              БК склада <strong className="text-[#38BDF8]">{hud.ammo}</strong>
            </span>
            <span className="text-[#334155] hidden xl:inline" aria-hidden="true">·</span>
            <span className="text-[#94A3B8] hidden xl:inline whitespace-nowrap">
              {formatTime(hud.matchElapsedSec)} · Сбито БПЛА: {hud.dronesIntercepted}
            </span>
          </div>

          <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5">
            {hud.gameMode === 'SANDBOX' && (
              <button
                type="button"
                onClick={onToggleSandboxFaction}
                title="Переключить сторону размещения в песочнице"
                className={`px-2.5 py-1.5 rounded-md border text-xs font-mono font-semibold cursor-pointer whitespace-nowrap ${
                  hud.sandboxFaction === 'UA'
                    ? 'bg-[#0F2744]/95 border-[#38BDF8] text-[#38BDF8]'
                    : 'bg-[#3B151B]/95 border-[#F87171] text-[#F87171]'
                }`}
              >
                Спавн: {hud.sandboxFaction === 'UA' ? 'UA/Союз' : 'RU/BY'}
              </button>
            )}

            <div className="flex items-center bg-[#0B1219]/92 border border-[#1E2E3E] rounded-md p-0.5 text-xs font-mono">
              <button
                type="button"
                onClick={() => onSetScanAlt(120)}
                title="РЛС 120м без учета рельефа и ограничения радиуса (Клавиша 1)"
                className={`px-2.5 py-1.5 rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                  hud.scanAltitudeM <= 300
                    ? 'bg-[#1D354D] text-[#38BDF8] font-bold'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                РЛС 120м [1]
              </button>
              <button
                type="button"
                onClick={() => onSetScanAlt(5000)}
                title="Показать зоны РЛС для авиации на 5000м с рельефом (Клавиша 2)"
                className={`px-2.5 py-1.5 rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                  hud.scanAltitudeM > 300
                    ? 'bg-[#1D354D] text-[#38BDF8] font-bold'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                5000м [2]
              </button>
            </div>

            <button
              type="button"
              onClick={onToggleFog}
              title="Переключить Туман войны (Клавиша V)"
              className={`px-2.5 py-1.5 rounded-md border text-xs font-mono transition-colors cursor-pointer whitespace-nowrap ${
                hud.fogOfWarEnabled
                  ? 'bg-[#0B1219]/92 border-[#1E2E3E] text-[#CBD5E1] hover:border-[#38BDF8]'
                  : 'bg-[#1B2B22] border-[#34D399] text-[#34D399]'
              }`}
            >
              {hud.fogOfWarEnabled ? 'Туман: ВКЛ [V]' : 'Обзор [V]'}
            </button>

            <div className="flex items-center bg-[#0B1219]/92 border border-[#1E2E3E] rounded-md p-0.5 text-xs font-mono">
              {[
                { label: '||', scale: 0 },
                { label: '1x', scale: 1 },
                { label: '2x', scale: 2 },
                { label: '4x', scale: 4 },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => onSetTimeScale(item.scale)}
                  className={`px-2.5 py-1.5 rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                    hud.timeScale === item.scale
                      ? 'bg-[#F59E0B] text-[#090E14] font-bold'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onToggleControlsHint}
              title="Показать / скрыть подсказки управления (Клавиша K)"
              className={`px-2.5 h-8 flex items-center justify-center rounded-md border text-xs font-mono transition-colors cursor-pointer whitespace-nowrap ${
                showControlsHint
                  ? 'bg-[#17304A] border-[#38BDF8] text-[#38BDF8] font-bold'
                  : 'bg-[#0B1219]/92 border-[#1E2E3E] text-[#CBD5E1] hover:border-[#38BDF8]'
              }`}
            >
              Подсказки [K]
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              title="Настройки звука и игры"
              className="px-3 h-8 flex items-center justify-center rounded-md bg-[#0B1219]/92 border border-[#1E2E3E] text-xs font-semibold text-[#CBD5E1] hover:border-[#38BDF8] hover:text-white cursor-pointer whitespace-nowrap"
            >
              Настройки
            </button>

            <button
              type="button"
              onClick={onTogglePause}
              title="Меню / Пауза (Esc)"
              className="px-3 h-8 flex items-center justify-center rounded-md bg-[#0B1219]/92 border border-[#1E2E3E] text-xs font-semibold text-[#E2E8F0] hover:border-[#F59E0B] cursor-pointer whitespace-nowrap"
            >
              Меню
            </button>
          </div>

          <div className="pointer-events-auto flex items-center bg-[#0B1219]/90 border border-[#1E2E3E] rounded-md p-0.5 text-[11px] font-mono">
            {MAP_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onChangeMapType(m.id)}
                className={`px-2 py-1 rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                  mapTypeId === m.id
                    ? 'bg-[#1D354D] text-[#38BDF8] font-bold'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Right-Side Drone Launch Confirmation Window (Пуск / Отмена) */}
      {pendingLaunch && (
        <div className="fixed right-3 md:right-4 top-1/2 -translate-y-1/2 z-20 pointer-events-auto w-72 bg-[#0B1219]/96 border border-[#F59E0B]/80 rounded-md p-4 shadow-2xl">
          <div className="flex items-center justify-between gap-2 pb-2 mb-3 border-b border-[#1E2E3E]">
            <span className="font-display text-base font-bold tracking-wide text-[#FBBF24] uppercase">
              Подтверждение пуска
            </span>
            <span className="font-mono text-[11px] text-[#34D399]">
              {pendingLaunch.count} шт.
            </span>
          </div>

          <div className="space-y-1.5 text-xs mb-4">
            <div className="flex items-center justify-between text-[#CBD5E1]">
              <span className="text-[#94A3B8]">Платформа:</span>
              <span className="text-[#34D399] font-medium">
                {pendingLaunch.launcherLabel}
              </span>
            </div>
            <div className="flex items-center justify-between text-[#CBD5E1]">
              <span className="text-[#94A3B8]">Тип БПЛА:</span>
              <strong className="text-white">
                {DRONE_TYPES_CATALOG[pendingLaunch.droneType].name}
              </strong>
            </div>
            <div className="flex items-center justify-between text-[#CBD5E1]">
              <span className="text-[#94A3B8]">Количество:</span>
              <strong className="font-mono text-[#38BDF8]">
                {pendingLaunch.count} ед.
              </strong>
            </div>
            <div className="flex items-center justify-between text-[#CBD5E1]">
              <span className="text-[#94A3B8]">Цель на карте:</span>
              <span className="font-mono text-[11px] text-[#E2E8F0] tabular-nums">
                {pendingLaunch.target.lat.toFixed(2)}°N,{' '}
                {pendingLaunch.target.lng.toFixed(2)}°E
              </span>
            </div>
            {pendingLaunch.waypointsCount > 0 && (
              <div className="flex items-center justify-between text-[#CBD5E1]">
                <span className="text-[#94A3B8]">Точек обхода:</span>
                <span className="font-mono text-[#FACC15]">
                  {pendingLaunch.waypointsCount}
                </span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onConfirmDroneLaunch}
              className="py-2 px-3 rounded-sm bg-[#10B981] hover:bg-[#34D399] text-[#05130D] font-bold text-xs transition-colors cursor-pointer whitespace-nowrap"
            >
              Пуск
            </button>
            <button
              type="button"
              onClick={onCancelDroneLaunch}
              className="py-2 px-3 rounded-sm bg-[#1E293B] hover:bg-[#334155] border border-[#334155] text-[#F1F5F9] font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
            >
              Отмена
            </button>
          </div>
        </div>
      )}

      {/* Transient Toast Banner */}
      {hud.statusToast && (
        <div className="mx-auto my-2 bg-[#0B1219]/94 border border-[#334155] rounded-md px-4 py-1.5 text-xs font-medium text-[#FBBF24]">
          {hud.statusToast}
        </div>
      )}

      {/* Bottom Dock Row */}
      <div className="flex items-end justify-between gap-4 mt-auto">
        {/* Bottom-Left: Collapsible Mutually-Exclusive Catalogs (Постройки / Арсенал) */}
        <div className="flex flex-col items-start gap-1.5 mb-6 shrink-0">
          {openCatalog === 'BUILDINGS' && (
            <div className="pointer-events-auto bg-[#0B1219]/95 border border-[#243647] rounded-md p-2.5 shadow-2xl w-[320px]">
              <div className="flex items-center justify-between gap-3 mb-2 pb-1.5 border-b border-[#1E2E3E]">
                <span className="text-xs font-semibold text-[#E2E8F0] whitespace-nowrap">
                  Постройки и логистика
                </span>
                <span
                  className={`text-[11px] font-mono tabular-nums whitespace-nowrap ${
                    hud.energyNet >= 0 ? 'text-[#34D399]' : 'text-[#FB7185]'
                  }`}
                >
                  {energySign}{hud.energyNet} МВт ({hud.energyGenerated}/{hud.energyConsumed})
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {BUILDINGS_CATALOG_TOOLS.map(({ tool, subText }) => {
                  const info = TOOL_LABELS[tool];
                  const active = hud.activeTool === tool;
                  return (
                    <button
                      key={tool}
                      type="button"
                      onClick={() => onSelectTool(tool)}
                      title={info.hint}
                      className={`flex flex-col items-start px-2.5 py-2 rounded-sm border text-left transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#38BDF8] ${
                        active
                          ? 'bg-[#17304A] border-[#38BDF8] text-white'
                          : 'bg-[#0E1722] border-[#192636] text-[#CBD5E1] hover:bg-[#132030] hover:text-white'
                      }`}
                    >
                      <span className="text-xs font-semibold leading-tight">
                        {info.label}
                      </span>
                      <span
                        className={`text-[10px] font-mono tabular-nums mt-0.5 ${
                          active ? 'text-[#FBBF24]' : 'text-[#8FA4B8]'
                        }`}
                      >
                        {subText}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {openCatalog === 'ARSENAL' && (
            <div className="pointer-events-auto bg-[#0B1219]/95 border border-[#243647] rounded-md p-2.5 shadow-2xl w-[340px]">
              <div className="flex items-center justify-between gap-3 mb-2 pb-1.5 border-b border-[#1E2E3E]">
                <span className="text-xs font-semibold text-[#E2E8F0] whitespace-nowrap">
                  Арсенал и боевые силы
                </span>
                <span className="text-[11px] font-mono text-[#94A3B8] whitespace-nowrap">
                  {activeMeta.label}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {visibleArsenalTools.map(({ tool, subText }) => {
                  const info = TOOL_LABELS[tool];
                  const active = hud.activeTool === tool;
                  return (
                    <button
                      key={tool}
                      type="button"
                      onClick={() => onSelectTool(tool)}
                      title={info.hint}
                      className={`flex flex-col items-start px-2.5 py-2 rounded-sm border text-left transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#38BDF8] ${
                        active
                          ? 'bg-[#17304A] border-[#38BDF8] text-white'
                          : 'bg-[#0E1722] border-[#192636] text-[#CBD5E1] hover:bg-[#132030] hover:text-white'
                      }`}
                    >
                      <span className="text-xs font-semibold leading-tight">
                        {info.label}
                      </span>
                      <span
                        className={`text-[10px] font-mono tabular-nums mt-0.5 ${
                          active ? 'text-[#FBBF24]' : 'text-[#8FA4B8]'
                        }`}
                      >
                        {subText}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Subtype selector when placing RADAR / SAM / MAA / JET / HELICOPTER */}
          {(hud.activeTool === 'RADAR' ||
            hud.activeTool === 'SAM' ||
            hud.activeTool === 'MAA' ||
            hud.activeTool === 'JET' ||
            hud.activeTool === 'HELICOPTER') && (
            <div className="pointer-events-auto bg-[#0B1219]/96 border border-[#38BDF8]/60 rounded-md p-2 shadow-xl w-[340px]">
              <div className="text-[11px] font-mono text-[#38BDF8] mb-1.5">
                Модификация ({activeMeta.label}):
              </div>
              <div className="flex flex-wrap gap-1">
                {hud.activeTool === 'RADAR' &&
                  radarChoices.map((rt) => {
                    const spec = RADARS_CATALOG[rt];
                    const active = hud.selectedRadarType === rt;
                    return (
                      <button
                        key={rt}
                        type="button"
                        onClick={() => onSetRadarSubtype(rt)}
                        className={`px-2 py-1 rounded-sm border text-[11px] font-mono cursor-pointer ${
                          active
                            ? 'bg-[#17304A] border-[#F59E0B] text-[#FBBF24] font-bold'
                            : 'bg-[#0E1722] border-[#1E2E3E] text-[#CBD5E1] hover:text-white'
                        }`}
                      >
                        {spec.name} ({spec.costBudget}$)
                      </button>
                    );
                  })}

                {hud.activeTool === 'SAM' &&
                  samChoices.map((st) => {
                    const spec = SAMS_CATALOG[st];
                    const active = hud.selectedSamType === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => onSetSamSubtype(st)}
                        className={`px-2 py-1 rounded-sm border text-[11px] font-mono cursor-pointer ${
                          active
                            ? 'bg-[#17304A] border-[#F59E0B] text-[#FBBF24] font-bold'
                            : 'bg-[#0E1722] border-[#1E2E3E] text-[#CBD5E1] hover:text-white'
                        }`}
                      >
                        {spec.name} ({spec.costBudget}$)
                      </button>
                    );
                  })}

                {hud.activeTool === 'MAA' &&
                  maaChoices.map((mt) => {
                    const spec = UNITS_CATALOG[getMaaCatalogKey(mt)];
                    const active = hud.selectedMaaType === mt;
                    return (
                      <button
                        key={mt}
                        type="button"
                        onClick={() => onSetMaaSubtype(mt)}
                        className={`px-2 py-1 rounded-sm border text-[11px] font-mono cursor-pointer ${
                          active
                            ? 'bg-[#17304A] border-[#F59E0B] text-[#FBBF24] font-bold'
                            : 'bg-[#0E1722] border-[#1E2E3E] text-[#CBD5E1] hover:text-white'
                        }`}
                      >
                        {spec.name} ({spec.costBudget}$)
                      </button>
                    );
                  })}

                {hud.activeTool === 'JET' &&
                  jetChoices.map((jt) => {
                    const spec = UNITS_CATALOG[jt.toLowerCase()];
                    const active = hud.selectedJetType === jt;
                    return (
                      <button
                        key={jt}
                        type="button"
                        onClick={() => onSetJetSubtype(jt)}
                        className={`px-2 py-1 rounded-sm border text-[11px] font-mono cursor-pointer ${
                          active
                            ? 'bg-[#17304A] border-[#F59E0B] text-[#FBBF24] font-bold'
                            : 'bg-[#0E1722] border-[#1E2E3E] text-[#CBD5E1] hover:text-white'
                        }`}
                      >
                        {spec.name} ({spec.costBudget}$)
                      </button>
                    );
                  })}

                {hud.activeTool === 'HELICOPTER' &&
                  heliChoices.map((ht) => {
                    const spec = UNITS_CATALOG[ht.toLowerCase()];
                    const active = hud.selectedHelicopterType === ht;
                    return (
                      <button
                        key={ht}
                        type="button"
                        onClick={() => onSetHelicopterSubtype(ht)}
                        className={`px-2 py-1 rounded-sm border text-[11px] font-mono cursor-pointer ${
                          active
                            ? 'bg-[#17304A] border-[#F59E0B] text-[#FBBF24] font-bold'
                            : 'bg-[#0E1722] border-[#1E2E3E] text-[#CBD5E1] hover:text-white'
                        }`}
                      >
                        {spec.name} ({spec.costBudget}$)
                      </button>
                    );
                  })}
              </div>
            </div>
          )}

          {/* Bottom-Left Tab Triggers */}
          <div className="pointer-events-auto flex items-center gap-1 bg-[#0B1219]/94 border border-[#1E2E3E] rounded-md p-1 shadow-lg">
            <button
              type="button"
              onClick={() => handleToggleCatalog('BUILDINGS')}
              className={`px-3 py-2 rounded-sm border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                openCatalog === 'BUILDINGS'
                  ? 'bg-[#17304A] border-[#38BDF8] text-white'
                  : BUILDING_TOOL_SET.has(hud.activeTool)
                    ? 'bg-[#122436] border-[#34D399]/70 text-[#34D399]'
                    : 'bg-[#0E1722] border-transparent text-[#CBD5E1] hover:bg-[#132030] hover:text-white'
              }`}
            >
              Постройки {openCatalog === 'BUILDINGS' ? '▼' : '▲'}
            </button>

            <button
              type="button"
              onClick={() => handleToggleCatalog('ARSENAL')}
              className={`px-3 py-2 rounded-sm border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                openCatalog === 'ARSENAL'
                  ? 'bg-[#17304A] border-[#38BDF8] text-white'
                  : ARSENAL_TOOL_SET.has(hud.activeTool)
                    ? 'bg-[#122436] border-[#F59E0B]/70 text-[#FBBF24]'
                    : 'bg-[#0E1722] border-transparent text-[#CBD5E1] hover:bg-[#132030] hover:text-white'
              }`}
            >
              Арсенал {openCatalog === 'ARSENAL' ? '▼' : '▲'}
            </button>

            <button
              type="button"
              onClick={() => onSelectTool('SELECT')}
              title="Режим выбора и приказов (Клавиша Q)"
              className={`px-2.5 py-2 rounded-sm border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                hud.activeTool === 'SELECT'
                  ? 'bg-[#17304A] border-[#38BDF8] text-white'
                  : 'bg-[#0E1722] border-transparent text-[#94A3B8] hover:bg-[#132030] hover:text-white'
              }`}
            >
              Курсор [Q]
            </button>
          </div>
        </div>

        {/* Center Bottom Area: Control Hints + Airstrip UI / Drone Factory UI / Selected Unit */}
        <div className="flex-1 flex flex-col items-center gap-1.5 mb-2">
          {showControlsHint && (
            <div className="pointer-events-auto w-full max-w-2xl bg-[#0B1219]/95 border border-[#2A3F54] rounded-md p-3.5 text-xs shadow-2xl">
              <div className="flex items-center justify-between gap-4 pb-2 mb-2.5 border-b border-[#1E2E3E]">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-white">Подсказки управления</span>
                  <span className="text-[#64748B]" aria-hidden="true">·</span>
                  <span className="text-[11px] font-mono text-[#38BDF8]">
                    {activeMeta.label}: {activeMeta.hint}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onToggleControlsHint}
                  title="Скрыть подсказки (K)"
                  className="text-[#94A3B8] hover:text-white text-xs font-mono px-1.5 py-0.5 cursor-pointer whitespace-nowrap"
                >
                  [K] ✕
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[11px] leading-relaxed">
                <div className="space-y-1">
                  <div className="font-semibold text-[#94A3B8] mb-1">Карта и постройка</div>
                  <div className="text-[#CBD5E1]"><span className="font-mono text-[#FBBF24]">ЛКМ</span> · Выбор объекта / постройка</div>
                  <div className="text-[#CBD5E1]"><span className="font-mono text-[#FBBF24]">ПКМ</span> · Курс МиГ (по ВПП — посадка)</div>
                  <div className="text-[#CBD5E1]"><span className="font-mono text-[#FBBF24]">Тянуть</span> · Сдвиг карты</div>
                  <div className="text-[#CBD5E1]"><span className="font-mono text-[#FBBF24]">Q</span> · Курсор выбора</div>
                </div>
                <div className="space-y-1">
                  <div className="font-semibold text-[#94A3B8] mb-1">БПЛА, Склады и Фуры</div>
                  <div className="text-[#CBD5E1]"><span className="font-mono text-[#38BDF8]">Дроновый завод</span> · Лютый/Валькирия → ВПП, FP-1/Паляница → Склад</div>
                  <div className="text-[#CBD5E1]"><span className="font-mono text-[#38BDF8]">Фура (Арсенал)</span> · В 75 км от Склада грузит FP-1/Паляницу (ПКМ ехать)</div>
                  <div className="text-[#CBD5E1]"><span className="font-mono text-[#38BDF8]">ВПП / Фура</span> · Выбор БПЛА → ЛКМ цель → Пуск</div>
                  <div className="text-[#CBD5E1]"><span className="font-mono text-[#38BDF8]">1 / 2 · R / V</span> · РЛС 120м/5000м · Тишина/Туман</div>
                </div>
                <div className="space-y-1">
                  <div className="font-semibold text-[#94A3B8] mb-1">Авиация и система</div>
                  <div className="text-[#CBD5E1]"><span className="font-mono text-[#34D399]">F</span> · Форсаж самолета</div>
                  <div className="text-[#CBD5E1]"><span className="font-mono text-[#34D399]">Space / G / H</span> · В-В / Бомбы-НАР / ПРР</div>
                  <div className="text-[#CBD5E1]"><span className="font-mono text-[#34D399]">T / X</span> · Перенацелить / ЛТЦ</div>
                  <div className="text-[#CBD5E1]"><span className="font-mono text-[#34D399]">K / M / Esc</span> · Подсказки / Звук / Пауза</div>
                </div>
              </div>
            </div>
          )}

          {/* Deploy Post (Пункт развертывания юнитов и ракет) Panel */}
          {selectedDeployPost && (() => {
            const pf = selectedDeployPost.faction;
            const postMaa: { sub: MobileAaType; key: string }[] =
              pf === 'UA'
                ? [
                    { sub: 'GEPARD', key: 'gepard' },
                    { sub: 'SKYNEX', key: 'skynex' },
                    { sub: 'STINGER_PICKUP', key: 'pickup_stinger' },
                    { sub: 'P1SUN_PICKUP', key: 'pickup_p1sun' },
                  ]
                : [
                    { sub: 'TUNGUSKA', key: 'tunguska' },
                    { sub: 'PANTSIR_S1', key: 'pantsir_s1' },
                    { sub: 'IGLA_PICKUP', key: 'pickup_igla' },
                    { sub: 'ELKA_PICKUP', key: 'pickup_elka' },
                  ];
            const postMissiles: MissileType[] =
              pf === 'UA'
                ? ['NEPTUNE', 'STORM_SHADOW', 'FP_5', 'SAPSAN', 'ATACMS', 'GMLRS_ER', 'S200']
                : ['ISKANDER', 'KH_101', 'KALIBR', 'KH_31P'];
            const manpadsType: 'STINGER' | 'IGLA' = pf === 'UA' ? 'STINGER' : 'IGLA';
            const manpadsSpec = MISSILES_CATALOG[manpadsType];
            const manpadsReserve =
              pf === 'UA'
                ? selectedDeployPost.stingerReserve
                : selectedDeployPost.iglaReserve;
            return (
              <div className="pointer-events-auto w-full max-w-2xl bg-[#0B1219]/96 border border-[#34D399]/75 rounded-md p-3.5 text-xs shadow-2xl max-h-[65vh] overflow-y-auto">
                <div className="flex items-center justify-between gap-4 pb-2 mb-2.5 border-b border-[#1E2E3E]">
                  <div className="flex items-center gap-2">
                    <span className="font-display text-sm font-bold tracking-wide text-[#34D399] uppercase">
                      Пункт развертывания юнитов и ракет
                    </span>
                    <span className="font-mono text-[11px] text-[#94A3B8]">
                      HP {selectedDeployPost.hp}/{selectedDeployPost.maxHp}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onCloseBuilding}
                    className="text-[#94A3B8] hover:text-white text-xs px-1.5 py-0.5 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                <div className="text-[11px] font-mono text-[#94A3B8] mb-1">
                  Развернуть технику, ПЗРК и дронобойные пикапы:
                </div>
                <div className="flex flex-wrap gap-1.5 mb-3">
                  {postMaa.map(({ sub, key }) => {
                    const spec = UNITS_CATALOG[key];
                    return (
                      <button
                        key={sub}
                        type="button"
                        onClick={() => onDeployUnitFromPost('MAA', sub)}
                        className="px-2.5 py-1.5 rounded-sm bg-[#0F1824] hover:bg-[#17304A] border border-[#1E2E3E] hover:border-[#38BDF8] text-[#E2E8F0] text-[11px] font-mono cursor-pointer"
                      >
                        {spec.name} · <span className="text-[#FBBF24]">{spec.costBudget}$</span>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() =>
                      onDeployUnitFromPost('HIMARS', pf === 'UA' ? 'HIMARS' : 'ISKANDER')
                    }
                    className="px-2.5 py-1.5 rounded-sm bg-[#0F1824] hover:bg-[#17304A] border border-[#1E2E3E] hover:border-[#F59E0B] text-[#E2E8F0] text-[11px] font-mono cursor-pointer"
                  >
                    {pf === 'UA' ? 'M142 HIMARS (1800$)' : 'ОТРК Искандер-М (2000$)'}
                  </button>
                  {(pf === 'UA'
                    ? (['PATRIOT_RADAR', 'S300_RADAR_UA'] as RadarType[])
                    : (['S400_RADAR', 'S300_RADAR_RU'] as RadarType[])
                  ).map((rt) => (
                    <button
                      key={rt}
                      type="button"
                      onClick={() => onDeployUnitFromPost('RADAR', rt)}
                      className="px-2.5 py-1.5 rounded-sm bg-[#0F1824] hover:bg-[#17304A] border border-[#1E2E3E] hover:border-[#38BDF8] text-[#38BDF8] text-[11px] font-mono cursor-pointer"
                    >
                      {RADARS_CATALOG[rt].name} ({RADARS_CATALOG[rt].costBudget}$)
                    </button>
                  ))}
                  {(pf === 'UA'
                    ? (['PATRIOT', 'S300_UA'] as SamType[])
                    : (['S400', 'S300_RU'] as SamType[])
                  ).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => onDeployUnitFromPost('SAM', st)}
                      className="px-2.5 py-1.5 rounded-sm bg-[#0F1824] hover:bg-[#17304A] border border-[#1E2E3E] hover:border-[#34D399] text-[#34D399] text-[11px] font-mono cursor-pointer"
                    >
                      {SAMS_CATALOG[st].name} ({SAMS_CATALOG[st].costBudget}$)
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-[#1E2E3E]">
                  <div className="text-[11px] font-mono text-[#38BDF8]">
                    Резерв ракет ПЗРК ({manpadsSpec.name}):{' '}
                    <strong className="text-[#FBBF24]">{manpadsReserve} шт.</strong>
                  </div>
                  <button
                    type="button"
                    onClick={() => onProduceManpadsBatch(manpadsType)}
                    title={manpadsSpec.description}
                    className="px-3 py-1 rounded-sm bg-[#10263A] hover:bg-[#1A3B58] border border-[#38BDF8]/70 text-[#E0F2FE] text-[11px] font-mono font-semibold cursor-pointer"
                  >
                    Произвести +2× {manpadsSpec.name} ({manpadsSpec.costBudget}$ / {manpadsSpec.costAmmo ?? 50} БК)
                  </button>
                </div>

                <div className="text-[11px] font-mono text-[#F59E0B] mb-1">
                  Производство и пуск ракет (наведите ЛКМ на цель):
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {postMissiles.map((mt) => {
                    const spec = MISSILES_CATALOG[mt];
                    const armed = hud.pendingStrikeMissile === mt;
                    return (
                      <button
                        key={mt}
                        type="button"
                        onClick={() => onArmStrikeMissile(mt)}
                        title={spec.description}
                        className={`px-2.5 py-1.5 rounded-sm border text-[11px] font-mono cursor-pointer transition-colors ${
                          armed
                            ? 'bg-[#7C2D12] border-[#F59E0B] text-white font-bold'
                            : 'bg-[#121A24] border-[#243647] text-[#FDE68A] hover:border-[#F59E0B]'
                        }`}
                      >
                        {spec.name} · {spec.costBudget}$
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* Airstrip / Runway Drone, Aviation & Ordnance Production Panel */}
          {selectedAirstrip && (() => {
            const airstripTypes = getDroneTypesForAirstrip(selectedAirstrip.faction);
            const totalStock = airstripTypes.reduce(
              (acc, t) => acc + (selectedAirstrip.stock[t] ?? 0),
              0
            );
            const pf = selectedAirstrip.faction;
            const stripJets: JetType[] =
              pf === 'UA'
                ? ['F_16', 'JAS_39', 'SU_27_UA', 'SU_25', 'SU_24']
                : ['SU_30', 'SU_27_RU', 'SU_34'];
            const stripHelis: HelicopterType[] =
              pf === 'UA' ? ['MI_8', 'MI_24'] : ['MI_17', 'KA_52'];
            const ordnance = getAirstripOrdnanceForFaction(pf);
            const activeOrdBuild = selectedAirstrip.ordnanceBuildType
              ? MISSILES_CATALOG[selectedAirstrip.ordnanceBuildType]
              : null;

            const renderOrdBtn = (mt: MissileType, accentClass: string) => {
              const spec = MISSILES_CATALOG[mt];
              const count = selectedAirstrip.ordnanceStock[mt] ?? 0;
              const costAmmo = spec.costAmmo ?? 80;
              const batch = spec.batchSize ?? 1;
              const busy = Boolean(selectedAirstrip.ordnanceBuildType);
              const disabled =
                busy || (hud.gameMode !== 'SANDBOX' && hud.ammo < costAmmo);
              return (
                <button
                  key={mt}
                  type="button"
                  disabled={disabled}
                  onClick={() => onOrderAirstripOrdnance(mt)}
                  title={`${spec.description} (+${batch} шт. за ${costAmmo} БК)`}
                  className={`px-2 py-1 rounded-sm border text-[10px] font-mono transition-colors ${
                    disabled
                      ? 'bg-[#0C131C] border-[#182330] text-[#64748B] cursor-not-allowed'
                      : `bg-[#0E1722] hover:bg-[#17304A] border-[#1E2E3E] hover:border-[#38BDF8] ${accentClass} cursor-pointer`
                  }`}
                >
                  {spec.name} [{count}] · +{batch} ({hud.gameMode === 'SANDBOX' ? '0' : costAmmo} БК)
                </button>
              );
            };

            return (
              <div className="pointer-events-auto w-full max-w-2xl bg-[#0B1219]/96 border border-[#F59E0B]/70 rounded-md p-3.5 text-xs shadow-2xl max-h-[68vh] overflow-y-auto">
                <div className="flex items-center justify-between gap-4 pb-2 mb-2.5 border-b border-[#1E2E3E]">
                  <div className="flex items-center gap-2">
                    <span className="font-display text-sm font-bold tracking-wide text-white uppercase">
                      Аэродром / ВПП
                    </span>
                    <span className="font-mono text-[11px] text-[#94A3B8]">
                      HP {selectedAirstrip.hp}/{selectedAirstrip.maxHp}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onCloseBuilding}
                    className="text-[#94A3B8] hover:text-white text-xs px-1.5 py-0.5 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                <div
                  className={`grid grid-cols-1 ${
                    airstripTypes.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-3'
                  } gap-2 mb-2`}
                >
                  {airstripTypes.map((type) => {
                    const spec = DRONE_TYPES_CATALOG[type];
                    const count = selectedAirstrip.stock[type] ?? 0;
                    const isActive = selectedAirstrip.selectedDroneType === type;
                    return (
                      <button
                        key={type}
                        type="button"
                        disabled={count <= 0}
                        onClick={() =>
                          onSelectAirstripDroneType(isActive ? null : type)
                        }
                        className={`flex flex-col items-start p-2.5 rounded-sm border text-left transition-colors ${
                          count <= 0
                            ? 'bg-[#0C131C] border-[#182330] text-[#64748B] cursor-not-allowed'
                            : isActive
                              ? 'bg-[#17304A] border-[#F59E0B] text-white cursor-pointer'
                              : 'bg-[#0F1824] border-[#1E2E3E] text-[#CBD5E1] hover:border-[#38BDF8] cursor-pointer'
                        }`}
                      >
                        <div className="w-full flex items-center justify-between gap-1 mb-0.5">
                          <span className="font-semibold text-xs">{spec.shortName}</span>
                          <span
                            className={`font-mono text-[11px] font-bold ${
                              count > 0 ? 'text-[#FBBF24]' : 'text-[#64748B]'
                            }`}
                          >
                            {count} шт.
                          </span>
                        </div>
                        <span className="text-[10px] text-[#94A3B8] leading-snug">
                          {spec.altitudeM}м · Урон {spec.damage}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="pt-2 mt-2 border-t border-[#1E2E3E]">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[10px] font-mono text-[#FBBF24] font-semibold">
                      Производство боеприпасов (ВПП):
                    </span>
                    {activeOrdBuild && (
                      <span className="text-[10px] font-mono text-[#38BDF8]">
                        Сборка {activeOrdBuild.name}: {selectedAirstrip.ordnanceProgressPct}%
                      </span>
                    )}
                  </div>
                  {activeOrdBuild && (
                    <div className="w-full h-1.5 bg-[#070B10] rounded-sm overflow-hidden mb-2">
                      <div
                        className="h-full bg-[#38BDF8] transition-all"
                        style={{ width: `${selectedAirstrip.ordnanceProgressPct}%` }}
                      />
                    </div>
                  )}
                  <div className="space-y-1.5 mb-2">
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="text-[10px] font-mono text-[#94A3B8] mr-1">В-В:</span>
                      {ordnance.aams.map((mt) => renderOrdBtn(mt, 'text-[#38BDF8]'))}
                    </div>
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="text-[10px] font-mono text-[#94A3B8] mr-1">Бомбы:</span>
                      {ordnance.bombs.map((mt) => renderOrdBtn(mt, 'text-[#FB923C]'))}
                    </div>
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="text-[10px] font-mono text-[#94A3B8] mr-1">Блоки НАР:</span>
                      {ordnance.rockets.map((mt) => renderOrdBtn(mt, 'text-[#FDE68A]'))}
                    </div>
                  </div>
                </div>

                <div className="pt-2 mt-2 border-t border-[#1E2E3E]">
                  <div className="text-[10px] font-mono text-[#94A3B8] mb-1">
                    Заказать авиацию и вертолеты на ВПП:
                  </div>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {stripJets.map((jt) => {
                      const spec = UNITS_CATALOG[jt.toLowerCase()];
                      return (
                        <button
                          key={jt}
                          type="button"
                          onClick={() => onDeployUnitFromPost('JET', jt)}
                          className="px-2 py-1 rounded-sm bg-[#0E1722] hover:bg-[#17304A] border border-[#1E2E3E] hover:border-[#38BDF8] text-[#CBD5E1] text-[10px] font-mono cursor-pointer"
                        >
                          {spec.name} · {spec.costBudget}$
                        </button>
                      );
                    })}
                    {stripHelis.map((ht) => {
                      const spec = UNITS_CATALOG[ht.toLowerCase()];
                      return (
                        <button
                          key={ht}
                          type="button"
                          onClick={() => onDeployUnitFromPost('HELI', ht)}
                          className="px-2 py-1 rounded-sm bg-[#0E1722] hover:bg-[#17304A] border border-[#1E2E3E] hover:border-[#34D399] text-[#34D399] text-[10px] font-mono cursor-pointer"
                        >
                          {spec.name} · {spec.costBudget}$
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="text-[11px] font-mono text-[#38BDF8]">
                  {selectedAirstrip.selectedDroneType
                    ? selectedAirstrip.pendingTarget
                      ? 'Цель указана — подтвердите пуск в окне справа'
                      : 'Нажмите ЛКМ по карте, чтобы выбрать точку удара (Shift+ЛКМ — точка обхода)'
                    : totalStock > 0
                      ? 'Выберите тип БПЛА выше для наведения по карте'
                      : 'На ВПП нет БПЛА — закажите сборку на Дроновом заводе'}
                </div>
              </div>
            );
          })()}

          {/* Drone Truck (Фура БПЛА) Launch & Resupply Panel */}
          {selectedDroneTruck && (() => {
            const truckTypes = getDroneTypesForTruck();
            const totalStock = truckTypes.reduce(
              (acc, t) => acc + (selectedDroneTruck.stock[t] ?? 0),
              0
            );
            return (
              <div className="pointer-events-auto w-full max-w-xl bg-[#0B1219]/96 border border-[#38BDF8]/80 rounded-md p-3.5 text-xs shadow-2xl">
                <div className="flex items-center justify-between gap-4 pb-2 mb-2.5 border-b border-[#1E2E3E]">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-display text-sm font-bold tracking-wide text-white uppercase">
                      Фура БПЛА
                    </span>
                    <span className="font-mono text-[11px] text-[#94A3B8]">
                      HP {selectedDroneTruck.hp}/{selectedDroneTruck.maxHp}
                    </span>
                    <span
                      className={`font-mono text-[11px] px-1.5 py-0.5 rounded-sm border ${
                        selectedDroneTruck.inDepotRange
                          ? 'bg-[#0F2A22] border-[#34D399]/60 text-[#34D399]'
                          : 'bg-[#2C1F0E] border-[#F59E0B]/60 text-[#FBBF24]'
                      }`}
                    >
                      {selectedDroneTruck.inDepotRange
                        ? 'В радиусе Склада (снабжение)'
                        : 'Вне радиуса Склада (>75 км)'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onCloseBuilding}
                    className="text-[#94A3B8] hover:text-white text-xs px-1.5 py-0.5 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-2">
                  {truckTypes.map((type) => {
                    const spec = DRONE_TYPES_CATALOG[type];
                    const count = selectedDroneTruck.stock[type] ?? 0;
                    const isActive = selectedDroneTruck.selectedDroneType === type;
                    return (
                      <button
                        key={type}
                        type="button"
                        disabled={count <= 0}
                        onClick={() =>
                          onSelectTruckDroneType(isActive ? null : type)
                        }
                        className={`flex flex-col items-start p-2.5 rounded-sm border text-left transition-colors ${
                          count <= 0
                            ? 'bg-[#0C131C] border-[#182330] text-[#64748B] cursor-not-allowed'
                            : isActive
                              ? 'bg-[#17304A] border-[#F59E0B] text-white cursor-pointer'
                              : 'bg-[#0F1824] border-[#1E2E3E] text-[#CBD5E1] hover:border-[#38BDF8] cursor-pointer'
                        }`}
                      >
                        <div className="w-full flex items-center justify-between gap-1 mb-0.5">
                          <span className="font-semibold text-xs">{spec.name}</span>
                          <span
                            className={`font-mono text-[11px] font-bold ${
                              count > 0 ? 'text-[#FBBF24]' : 'text-[#64748B]'
                            }`}
                          >
                            {count} шт.
                          </span>
                        </div>
                        <span className="text-[10px] text-[#94A3B8] leading-snug">
                          {spec.altitudeM}м · Урон {spec.damage} · Загрузка со Склада
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="text-[11px] font-mono text-[#38BDF8]">
                  {selectedDroneTruck.selectedDroneType
                    ? selectedDroneTruck.pendingTarget
                      ? 'Цель указана — подтвердите пуск в окне справа'
                      : 'Нажмите ЛКМ по карте для выбора цели (ПКМ переместить фуру)'
                    : totalStock > 0
                      ? 'Выберите FP-1 или Паляницу для пуска · ПКМ — перегнать фуру по дороге'
                      : selectedDroneTruck.inDepotRange
                        ? 'Ожидает поступления FP-1 / Паляницы на Склад с Дронового завода'
                        : 'Подгоните фуру ПКМ в радиус Тылового склада (75 км) для загрузки БПЛА'}
                </div>
              </div>
            );
          })()}

          {/* Drone Factory Production Panel */}
          {selectedDroneFactory && (() => {
            const factoryTypes = getDroneTypesForFactory(selectedDroneFactory.faction);
            const activeBuildSpec = selectedDroneFactory.buildingDroneType
              ? DRONE_TYPES_CATALOG[selectedDroneFactory.buildingDroneType]
              : null;
            return (
              <div className="pointer-events-auto w-full max-w-2xl bg-[#0B1219]/96 border border-[#38BDF8]/70 rounded-md p-3.5 text-xs shadow-2xl">
                <div className="flex items-center justify-between gap-4 pb-2 mb-2.5 border-b border-[#1E2E3E]">
                  <div className="flex items-center gap-2">
                    <span className="font-display text-sm font-bold tracking-wide text-white uppercase">
                      Дроновый завод
                    </span>
                    <span className="font-mono text-[11px] text-[#94A3B8]">
                      HP {selectedDroneFactory.hp}/{selectedDroneFactory.maxHp} · Партия 5 шт.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onCloseBuilding}
                    className="text-[#94A3B8] hover:text-white text-xs px-1.5 py-0.5 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                {activeBuildSpec ? (
                  <div className="bg-[#0F1824] border border-[#1E2E3E] rounded-sm p-3">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[#E2E8F0] font-semibold">
                        Сборка 5× {activeBuildSpec.name}
                      </span>
                      <span className="font-mono text-[#FBBF24]">
                        {selectedDroneFactory.progressPct}%
                      </span>
                    </div>
                    <div className="w-full h-2 bg-[#070B10] rounded-sm overflow-hidden mb-1.5">
                      <div
                        className="h-full bg-[#F59E0B] transition-all"
                        style={{ width: `${selectedDroneFactory.progressPct}%` }}
                      />
                    </div>
                    <div className="text-[11px] text-[#94A3B8]">
                      {activeBuildSpec.deliveryTarget === 'DEPOT'
                        ? 'После сборки 5 БПЛА автоматически отправятся по дорогам на Тыловой склад (для Фур)'
                        : 'После сборки 5 БПЛА автоматически отправятся по дорогам на Аэродром / ВПП'}
                    </div>
                  </div>
                ) : (
                  <>
                    <div
                      className={`grid grid-cols-1 sm:grid-cols-2 ${
                        factoryTypes.length >= 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'
                      } gap-2 mb-2`}
                    >
                      {factoryTypes.map((type) => {
                        const spec = DRONE_TYPES_CATALOG[type];
                        const missingDestination =
                          spec.deliveryTarget === 'DEPOT'
                            ? selectedDroneFactory.depotsCount === 0
                            : selectedDroneFactory.airstripsCount === 0;
                        const disabled =
                          missingDestination ||
                          (hud.gameMode !== 'SANDBOX' && hud.ammo < spec.costAmmo);
                        return (
                          <button
                            key={type}
                            type="button"
                            disabled={disabled}
                            onClick={() => onOrderDroneProduction(type)}
                            className={`flex flex-col items-start p-2.5 rounded-sm border text-left transition-colors ${
                              disabled
                                ? 'bg-[#0C131C] border-[#182330] text-[#64748B] cursor-not-allowed'
                                : 'bg-[#0F1824] border-[#1E2E3E] text-[#CBD5E1] hover:border-[#38BDF8] hover:text-white cursor-pointer'
                            }`}
                          >
                            <div className="w-full flex items-center justify-between gap-1 mb-0.5">
                              <span className="font-semibold text-xs">{spec.shortName}</span>
                              <span className="font-mono text-[11px] font-bold text-[#38BDF8]">
                                {hud.gameMode === 'SANDBOX' ? '5 шт.' : `${spec.costAmmo} БК`}
                              </span>
                            </div>
                            <span
                              className={`font-mono text-[10px] mb-1 ${
                                spec.deliveryTarget === 'DEPOT'
                                  ? 'text-[#38BDF8]'
                                  : 'text-[#FBBF24]'
                              }`}
                            >
                              → {spec.launchFromLabel}
                            </span>
                            <span className="text-[10px] text-[#94A3B8] leading-snug">
                              {spec.altitudeM}м · Урон {spec.damage}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <div className="text-[11px] font-mono text-[#94A3B8]">
                      {selectedDroneFactory.depotsCount === 0 && selectedDroneFactory.airstripsCount === 0
                        ? 'Постройте Тыловой склад (для FP-1 / Паляницы) и ВПП (для Лютого / Валькирии)'
                        : 'Выберите БПЛА: завод соберёт 5 шт. и отправит по дорогам на Склад или ВПП'}
                    </div>
                  </>
                )}
              </div>
            );
          })()}

          {hud.selectedJet && (
            <div className="pointer-events-auto flex flex-col gap-1.5 bg-[#0B1219]/95 border border-[#2A3F54] rounded-md px-3 py-2 text-xs max-w-3xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono font-bold text-[#38BDF8]">
                  {hud.selectedJet.name}
                  {hud.selectedJet.isLanded ? ' [НА ВПП]' : ''} · Т:{hud.selectedJet.fuelPct}% · В-В:{hud.selectedJet.missiles} · Б/Н:{hud.selectedJet.groundAmmo}/{hud.selectedJet.maxGroundAmmo} · ЛТЦ:{hud.selectedJet.flares}
                </span>
                <span className="text-[#334155]" aria-hidden="true">|</span>
                <button
                  type="button"
                  onClick={onToggleAfterburner}
                  className={`px-2 py-1 rounded-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    hud.selectedJet.afterburner
                      ? 'bg-[#EA580C] text-white'
                      : 'bg-[#162230] text-[#CBD5E1] hover:text-white'
                  }`}
                >
                  Форсаж [F]
                </button>
                <button
                  type="button"
                  onClick={() => onFireMissile(false)}
                  className="px-2 py-1 rounded-sm bg-[#162230] hover:bg-[#1E3246] text-[#FBBF24] font-medium cursor-pointer whitespace-nowrap"
                >
                  {MISSILES_CATALOG[hud.selectedJet.selectedAamType]?.name ?? hud.selectedJet.primaryAamName} [Space]
                </button>
                <button
                  type="button"
                  onClick={onFireJetGroundWeapon}
                  className="px-2 py-1 rounded-sm bg-[#162230] hover:bg-[#1E3246] text-[#FB923C] font-medium cursor-pointer whitespace-nowrap"
                >
                  {MISSILES_CATALOG[hud.selectedJet.selectedGroundWeapon]?.name ?? 'Сброс'} [G]
                </button>
                <button
                  type="button"
                  onClick={() => onFireMissile(true)}
                  className="px-2 py-1 rounded-sm bg-[#162230] hover:bg-[#1E3246] text-[#E879F9] font-medium cursor-pointer whitespace-nowrap"
                >
                  {hud.selectedJet.heavyWeaponName ?? 'ПРР по РЛС'} [H]
                </button>
                <button
                  type="button"
                  onClick={onRedirectMissiles}
                  className="px-2 py-1 rounded-sm bg-[#162230] hover:bg-[#1E3246] text-[#CBD5E1] font-medium cursor-pointer whitespace-nowrap"
                >
                  Перенацелить [T]
                </button>
                <button
                  type="button"
                  onClick={onDeployFlares}
                  className="px-2 py-1 rounded-sm bg-[#162230] hover:bg-[#1E3246] text-[#FDE68A] font-medium cursor-pointer whitespace-nowrap"
                >
                  ЛТЦ [X]
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-[#1E2E3E]/80 text-[10px] font-mono">
                <span className="text-[#94A3B8] mr-1">В-В:</span>
                {getJetCompatibleAams(hud.selectedJet.faction).map((mt) => {
                  const active = hud.selectedJet!.selectedAamType === mt;
                  return (
                    <button
                      key={mt}
                      type="button"
                      onClick={() => onSetJetAam(mt)}
                      className={`px-1.5 py-0.5 rounded-sm border cursor-pointer ${
                        active
                          ? 'bg-[#17304A] border-[#38BDF8] text-[#38BDF8] font-bold'
                          : 'bg-[#0E1722] border-[#1E2E3E] text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {MISSILES_CATALOG[mt].name}
                    </button>
                  );
                })}
                <span className="text-[#94A3B8] ml-2 mr-1">Бомбы/НАР:</span>
                {getJetCompatibleGroundWeapons(hud.selectedJet.faction).map((mt) => {
                  const active = hud.selectedJet!.selectedGroundWeapon === mt;
                  return (
                    <button
                      key={mt}
                      type="button"
                      onClick={() => onSetJetGroundWeapon(mt)}
                      className={`px-1.5 py-0.5 rounded-sm border cursor-pointer ${
                        active
                          ? 'bg-[#3B1F0F] border-[#FB923C] text-[#FDBA74] font-bold'
                          : 'bg-[#0E1722] border-[#1E2E3E] text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {MISSILES_CATALOG[mt].name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {!hud.selectedJet && hud.selectedHelicopter && (
            <div className="pointer-events-auto flex flex-wrap items-center gap-2 bg-[#0B1219]/94 border border-[#34D399]/60 rounded-md px-3 py-1.5 text-xs">
              <span className="font-mono font-bold text-[#34D399]">
                {hud.selectedHelicopter.name}
                {hud.selectedHelicopter.isLanded ? ' [НА ВПП]' : ''} · Т:{hud.selectedHelicopter.fuelPct}% · ПТУР:{hud.selectedHelicopter.missiles} · НАР:{hud.selectedHelicopter.groundAmmo}/{hud.selectedHelicopter.maxGroundAmmo}
              </span>
              <span className="text-[#334155]" aria-hidden="true">|</span>
              <button
                type="button"
                onClick={onFireHelicopterWeapon}
                className="px-2.5 py-1 rounded-sm bg-[#162230] hover:bg-[#1E3246] text-[#FBBF24] font-medium cursor-pointer whitespace-nowrap"
              >
                Пуск ПТУР [Space]
              </button>
              <div className="flex items-center gap-1 font-mono text-[11px]">
                {(['ROCKET_S8', 'ROCKET_S5'] as MissileType[]).map((mt) => {
                  const active = hud.selectedHelicopter!.selectedGroundWeapon === mt;
                  return (
                    <button
                      key={mt}
                      type="button"
                      onClick={() => onSetHelicopterGroundWeapon(mt)}
                      className={`px-1.5 py-0.5 rounded-sm border cursor-pointer ${
                        active
                          ? 'bg-[#3B1F0F] border-[#FB923C] text-[#FDBA74] font-bold'
                          : 'bg-[#0E1722] border-[#1E2E3E] text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {mt === 'ROCKET_S8' ? 'С-8' : 'С-5'}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={onFireHelicopterRockets}
                className="px-2.5 py-1 rounded-sm bg-[#162230] hover:bg-[#1E3246] text-[#FB923C] font-medium cursor-pointer whitespace-nowrap"
              >
                Залп НАР [G]
              </button>
              <span className="text-[11px] font-mono text-[#94A3B8]">
                ПКМ — полёт / по ВПП — посадка
              </span>
            </div>
          )}

          {!hud.selectedJet &&
            !hud.selectedHelicopter &&
            !selectedAirstrip &&
            !selectedDroneFactory &&
            !selectedDroneTruck &&
            !selectedDeployPost &&
            hud.selectedRadar && (
              <div className="pointer-events-auto flex items-center gap-3 bg-[#0B1219]/94 border border-[#2A3F54] rounded-md px-3.5 py-1.5 text-xs">
                <span className="font-mono font-bold text-[#38BDF8]">
                  {hud.selectedRadar.name} · {hud.selectedRadar.baseRangeKm} км · {hud.selectedRadar.isDeployed ? 'Развернута' : 'Свернута'}
                </span>
                <button
                  type="button"
                  onClick={onToggleRadarDeployment}
                  className={`px-3 py-1 rounded-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    hud.selectedRadar.isDeployed
                      ? 'bg-[#0F2A22] border border-[#34D399] text-[#34D399]'
                      : 'bg-[#2C1F0E] border border-[#F59E0B] text-[#FBBF24]'
                  }`}
                >
                  {hud.selectedRadar.isDeployed ? 'Свернуть РЛС' : 'Развернуть РЛС'}
                </button>
                <button
                  type="button"
                  onClick={onToggleRadar}
                  className={`px-3 py-1 rounded-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    hud.selectedRadar.radarActive
                      ? 'bg-[#1D4ED8] text-white'
                      : 'bg-[#334155] text-[#CBD5E1]'
                  }`}
                >
                  {hud.selectedRadar.radarActive
                    ? 'Выкл. излучение [R]'
                    : 'Вкл. излучение [R]'}
                </button>
              </div>
            )}

          {!hud.selectedJet &&
            !hud.selectedHelicopter &&
            !selectedAirstrip &&
            !selectedDroneFactory &&
            !selectedDroneTruck &&
            !selectedDeployPost &&
            !hud.selectedRadar &&
            hud.selectedSam && (
              <div className="pointer-events-auto flex flex-wrap items-center gap-3 bg-[#0B1219]/94 border border-[#2A3F54] rounded-md px-3.5 py-1.5 text-xs">
                <span className="font-mono font-bold text-[#E2E8F0]">
                  {hud.selectedSam.name} · ЗУР: {hud.selectedSam.missiles}/{hud.selectedSam.maxMissiles} · Радиус {hud.selectedSam.rangeKm} км
                </span>
                <span
                  className={`font-mono text-[11px] px-2 py-0.5 rounded-sm border ${
                    hud.selectedSam.hasRadarLock
                      ? 'bg-[#0F2A22] border-[#34D399]/60 text-[#34D399]'
                      : 'bg-[#3B151B] border-[#FB7185]/60 text-[#FB7185]'
                  }`}
                >
                  {hud.selectedSam.hasRadarLock
                    ? `Подсвет: ${hud.selectedSam.radarName ?? 'РЛС'}`
                    : 'НЕТ ПОДСВЕТА РЛС! Поставьте или включите РЛС'}
                </span>
              </div>
            )}

          {!hud.selectedJet &&
            !hud.selectedHelicopter &&
            !selectedAirstrip &&
            !selectedDroneFactory &&
            !selectedDroneTruck &&
            !selectedDeployPost &&
            !hud.selectedRadar &&
            !hud.selectedSam &&
            hud.selectedHimars && (
              <div className="pointer-events-auto flex flex-wrap items-center gap-2.5 bg-[#0B1219]/94 border border-[#F59E0B]/70 rounded-md px-3.5 py-1.5 text-xs">
                <span className="font-mono font-bold text-[#FBBF24]">
                  {hud.selectedHimars.name} · БК: {hud.selectedHimars.ammo}/{hud.selectedHimars.maxAmmo}
                  {hud.selectedHimars.ammo === 0 && hud.selectedHimars.reloadTimer > 0
                    ? ` (перезарядка ${hud.selectedHimars.reloadTimer}с)`
                    : ''}
                </span>
                {hud.selectedHimars.faction === 'UA' && (
                  <button
                    type="button"
                    onClick={onToggleHimarsMode}
                    className="px-2.5 py-1 rounded-sm bg-[#162230] hover:bg-[#1E3246] text-[#38BDF8] font-mono font-semibold cursor-pointer"
                  >
                    Режим: {hud.selectedHimars.mode === 'ATACMS' ? '1× ATACMS (300 км)' : '6× GMLRS-ER (150 км)'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    onArmStrikeMissile(
                      hud.selectedHimars!.faction === 'RU'
                        ? 'ISKANDER'
                        : hud.selectedHimars!.mode === 'ATACMS'
                          ? 'ATACMS'
                          : 'GMLRS_ER'
                    )
                  }
                  className={`px-3 py-1 rounded-sm font-semibold cursor-pointer ${
                    hud.pendingStrikeMissile
                      ? 'bg-[#EA580C] text-white'
                      : 'bg-[#F59E0B] text-[#090E14] hover:bg-[#FBBF24]'
                  }`}
                >
                  {hud.pendingStrikeMissile ? 'Укажите цель ЛКМ...' : 'Удар по цели'}
                </button>
                <span className="text-[11px] font-mono text-[#94A3B8]">
                  ПКМ — переехать по дорогам
                </span>
              </div>
            )}

          {!hud.selectedJet &&
            !hud.selectedHelicopter &&
            !selectedAirstrip &&
            !selectedDroneFactory &&
            !selectedDroneTruck &&
            !selectedDeployPost &&
            !hud.selectedRadar &&
            !hud.selectedSam &&
            !hud.selectedHimars &&
            hud.selectedMaa && (
              <div className="pointer-events-auto flex flex-wrap items-center gap-3 bg-[#0B1219]/94 border border-[#2A3F54] rounded-md px-3.5 py-1.5 text-xs">
                <span className="font-mono font-bold text-[#E2E8F0]">
                  {hud.selectedMaa.name} · HP {hud.selectedMaa.hp}/{hud.selectedMaa.maxHp} · Радиус {hud.selectedMaa.opticRangeKm} км
                </span>
                {hud.selectedMaa.maxAmmo > 0 && (
                  <span className="font-mono text-[#FBBF24] font-semibold">
                    БК: {hud.selectedMaa.ammo}/{hud.selectedMaa.maxAmmo}
                    {hud.selectedMaa.missileName ? ` (${hud.selectedMaa.missileName})` : ''}
                    {hud.selectedMaa.reloadTimer > 0
                      ? ` · перезарядка ${hud.selectedMaa.reloadTimer}с`
                      : ''}
                  </span>
                )}
                <span className="text-[11px] font-mono text-[#94A3B8]">
                  ПКМ по карте — смена позиции
                </span>
              </div>
            )}
        </div>
      </div>
    </div>
  );
};
