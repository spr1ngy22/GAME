import {
  BuildTool,
  BuildingKind,
  DroneDestinationKind,
  DroneType,
  Faction,
  HelicopterType,
  JetType,
  MissileType,
  MobileAaType,
  RadarType,
  SamType,
} from './types';

export interface UnitBlueprint {
  id: string;
  name: string;
  faction: Faction | 'BOTH';
  costBudget: number;
  costAmmo?: number;
  maxSpeedKmS: number;
  afterburnerSpeedKmS?: number;
  altitudeM: number;
  rcsM2: number;
  radarRangeKm?: number;
  hp: number;
  primaryWeapon?: string;
  heavyWeapon?: string;
}

export interface BuildingBlueprint {
  kind: BuildingKind;
  name: string;
  shortLabel: string;
  costBudget: number;
  powerDeltaMw: number;
  powerRadiusKm: number;
  hp: number;
  minSpacingKm: number;
}

export interface DroneTypeSpec {
  type: DroneType;
  faction: Faction;
  name: string;
  shortName: string;
  description: string;
  deliveryTarget: DroneDestinationKind;
  launchFromLabel: string;
  batchSize: number;
  costAmmo: number;
  buildDurationSec: number;
  speedKmS: number;
  altitudeM: number;
  rcsM2: number;
  hp: number;
  damage: number;
  isInterceptor?: boolean;
}

export interface MissileBlueprint {
  type: MissileType;
  name: string;
  faction: Faction | 'BOTH';
  role: 'AAM' | 'CRUISE' | 'BALLISTIC' | 'ANTI_RAD' | 'ROCKET' | 'SAM' | 'MANPADS' | 'BOMB' | 'GLIDE_BOMB';
  rangeKm: number;
  speedKmS: number;
  damage: number;
  costBudget: number;
  costAmmo?: number;
  batchSize?: number;
  description: string;
}

export const DEPOT_SUPPLY_RADIUS_KM = 75;

export const DRONE_TYPES_CATALOG: Record<DroneType, DroneTypeSpec> = {
  FP_1: {
    type: 'FP_1',
    faction: 'UA',
    name: 'FP-1',
    shortName: 'FP-1',
    description: 'Дальний ударный БПЛА · едет на Склад · пуск с Фуры',
    deliveryTarget: 'DEPOT',
    launchFromLabel: 'Склад → Фура',
    batchSize: 5,
    costAmmo: 130,
    buildDurationSec: 4.5,
    speedKmS: 17,
    altitudeM: 110,
    rcsM2: 0.09,
    hp: 26,
    damage: 185,
  },
  LIUTYI: {
    type: 'LIUTYI',
    faction: 'UA',
    name: 'Лютый (АН-196)',
    shortName: 'Лютый',
    description: 'Основной ударный БПЛА · едет на ВПП · пуск с ВПП',
    deliveryTarget: 'AIRSTRIP',
    launchFromLabel: 'ВПП / Аэродром',
    batchSize: 5,
    costAmmo: 120,
    buildDurationSec: 4.5,
    speedKmS: 17,
    altitudeM: 120,
    rcsM2: 0.12,
    hp: 25,
    damage: 165,
  },
  PALIANYTSIA: {
    type: 'PALIANYTSIA',
    faction: 'UA',
    name: 'Паляница',
    shortName: 'Паляница',
    description: 'Реактивная ракета-дрон · едет на Склад · пуск с Фуры',
    deliveryTarget: 'DEPOT',
    launchFromLabel: 'Склад → Фура',
    batchSize: 5,
    costAmmo: 190,
    buildDurationSec: 5.5,
    speedKmS: 32,
    altitudeM: 90,
    rcsM2: 0.14,
    hp: 34,
    damage: 250,
  },
  VALKYRIA: {
    type: 'VALKYRIA',
    faction: 'UA',
    name: 'Валькирия',
    shortName: 'Валькирия',
    description: 'Лёгкий малозаметный БПЛА · едет на ВПП · пуск с ВПП',
    deliveryTarget: 'AIRSTRIP',
    launchFromLabel: 'ВПП / Аэродром',
    batchSize: 5,
    costAmmo: 90,
    buildDurationSec: 3.5,
    speedKmS: 21,
    altitudeM: 150,
    rcsM2: 0.06,
    hp: 18,
    damage: 110,
  },
  P1SUN: {
    type: 'P1SUN',
    faction: 'UA',
    name: 'P1Sun (Перехватчик)',
    shortName: 'P1Sun',
    description: 'Скоростной дрон-перехватчик для охоты на вражеские БПЛА в воздухе',
    deliveryTarget: 'AIRSTRIP',
    launchFromLabel: 'ВПП / Аэродром',
    batchSize: 4,
    costAmmo: 135,
    buildDurationSec: 4.0,
    speedKmS: 38,
    altitudeM: 140,
    rcsM2: 0.05,
    hp: 22,
    damage: 190,
    isInterceptor: true,
  },
  HORNET: {
    type: 'HORNET',
    faction: 'UA',
    name: 'Hornet (Малый БПЛА)',
    shortName: 'Hornet',
    description: 'Малый тактический дрон для точечных ударов по ПВО и технике',
    deliveryTarget: 'DEPOT',
    launchFromLabel: 'Склад → Фура',
    batchSize: 5,
    costAmmo: 85,
    buildDurationSec: 3.0,
    speedKmS: 26,
    altitudeM: 70,
    rcsM2: 0.04,
    hp: 16,
    damage: 130,
  },
  STRIKE: {
    type: 'STRIKE',
    faction: 'RU',
    name: 'Герань-2',
    shortName: 'Герань-2',
    description: 'Основной ударный дрон · едет на ВПП',
    deliveryTarget: 'AIRSTRIP',
    launchFromLabel: 'ВПП / Аэродром',
    batchSize: 5,
    costAmmo: 120,
    buildDurationSec: 4.5,
    speedKmS: 16,
    altitudeM: 120,
    rcsM2: 0.12,
    hp: 24,
    damage: 155,
  },
  SHAHED_136: {
    type: 'SHAHED_136',
    faction: 'RU',
    name: 'Shahed-136',
    shortName: 'Shahed-136',
    description: 'Дальний дрон-камикадзе с 50-кг боевой частью',
    deliveryTarget: 'AIRSTRIP',
    launchFromLabel: 'ВПП / Аэродром',
    batchSize: 5,
    costAmmo: 125,
    buildDurationSec: 4.5,
    speedKmS: 16,
    altitudeM: 110,
    rcsM2: 0.09,
    hp: 26,
    damage: 175,
  },
  SHAHED_236: {
    type: 'SHAHED_236',
    faction: 'RU',
    name: 'Shahed-236 (Оптический)',
    shortName: 'Shahed-236',
    description: 'Модернизированный Шахед с оптической головкой самонаведения',
    deliveryTarget: 'AIRSTRIP',
    launchFromLabel: 'ВПП / Аэродром',
    batchSize: 5,
    costAmmo: 155,
    buildDurationSec: 5.0,
    speedKmS: 18,
    altitudeM: 95,
    rcsM2: 0.09,
    hp: 29,
    damage: 210,
  },
  LANCET: {
    type: 'LANCET',
    faction: 'RU',
    name: 'Ланцет',
    shortName: 'Ланцет',
    description: 'Барражирующий боеприпас малого радиуса — охотник на РЛС и позиции ЗРК',
    deliveryTarget: 'AIRSTRIP',
    launchFromLabel: 'ВПП / Аэродром',
    batchSize: 5,
    costAmmo: 110,
    buildDurationSec: 3.5,
    speedKmS: 28,
    altitudeM: 80,
    rcsM2: 0.04,
    hp: 18,
    damage: 210,
  },
  ELKA: {
    type: 'ELKA',
    faction: 'RU',
    name: 'Элка (Перехватчик)',
    shortName: 'Элка',
    description: 'Скоростной БПЛА-перехватчик для охоты на украинские беспилотники',
    deliveryTarget: 'AIRSTRIP',
    launchFromLabel: 'ВПП / Аэродром',
    batchSize: 4,
    costAmmo: 135,
    buildDurationSec: 4.0,
    speedKmS: 36,
    altitudeM: 140,
    rcsM2: 0.05,
    hp: 22,
    damage: 180,
    isInterceptor: true,
  },
  DECOY: {
    type: 'DECOY',
    faction: 'RU',
    name: 'БПЛА-ловушка',
    shortName: 'Ловушка',
    description: 'Повышенная ЭПР и скорость — отвлекает ракеты ПВО',
    deliveryTarget: 'AIRSTRIP',
    launchFromLabel: 'ВПП / Аэродром',
    batchSize: 5,
    costAmmo: 80,
    buildDurationSec: 3.5,
    speedKmS: 22,
    altitudeM: 200,
    rcsM2: 1.8,
    hp: 15,
    damage: 45,
  },
  HEAVY: {
    type: 'HEAVY',
    faction: 'RU',
    name: 'Тяжёлый БПЛА',
    shortName: 'Тяжёлый',
    description: 'Низкий профиль 80 м, малая ЭПР и усиленная БЧ',
    deliveryTarget: 'AIRSTRIP',
    launchFromLabel: 'ВПП / Аэродром',
    batchSize: 5,
    costAmmo: 180,
    buildDurationSec: 6.0,
    speedKmS: 14,
    altitudeM: 80,
    rcsM2: 0.05,
    hp: 42,
    damage: 240,
  },
};

export const UA_FACTORY_DRONE_TYPES: DroneType[] = [
  'FP_1',
  'LIUTYI',
  'PALIANYTSIA',
  'VALKYRIA',
  'P1SUN',
  'HORNET',
];
export const UA_AIRSTRIP_DRONE_TYPES: DroneType[] = ['LIUTYI', 'VALKYRIA', 'P1SUN'];
export const UA_TRUCK_DRONE_TYPES: DroneType[] = ['FP_1', 'PALIANYTSIA', 'HORNET'];

export const RU_FACTORY_DRONE_TYPES: DroneType[] = [
  'STRIKE',
  'SHAHED_136',
  'SHAHED_236',
  'LANCET',
  'ELKA',
  'DECOY',
  'HEAVY',
];
export const RU_AIRSTRIP_DRONE_TYPES: DroneType[] = [
  'STRIKE',
  'SHAHED_136',
  'SHAHED_236',
  'LANCET',
  'ELKA',
  'DECOY',
  'HEAVY',
];

export function getDroneTypesForFactory(faction: Faction): DroneType[] {
  return faction === 'UA' ? UA_FACTORY_DRONE_TYPES : RU_FACTORY_DRONE_TYPES;
}

export function getDroneTypesForAirstrip(faction: Faction): DroneType[] {
  return faction === 'UA' ? UA_AIRSTRIP_DRONE_TYPES : RU_AIRSTRIP_DRONE_TYPES;
}

export function getDroneTypesForTruck(): DroneType[] {
  return UA_TRUCK_DRONE_TYPES;
}

export const TOOL_LABELS: Record<
  BuildTool,
  { label: string; costText: string; hint: string }
> = {
  SELECT: {
    label: 'Курсор / Приказ',
    costText: 'Выбор',
    hint: 'ЛКМ выбрать самолет/ПВО/ВПП/Штаб/Фуру · ПКМ задать курс · ЛКМ в пустоту — сброс',
  },
  RADAR: {
    label: 'РЛС обнаружения',
    costText: '1000$',
    hint: 'РЛС Patriot / С-300 / С-400 — выдает целеуказание для союзных ЗРК и авиации',
  },
  SAM: {
    label: 'ЗРК ПУ (Батарея)',
    costText: '1200$',
    hint: 'Пусковая установка Patriot / С-300 / С-400 — ведет огонь при подсвете союзной РЛС',
  },
  EW: {
    label: 'Станция РЭБ',
    costText: '600$',
    hint: 'Радиус 55 км: сбивает БПЛА с курса и глушит электронику',
  },
  MAA: {
    label: 'ЗСУ / Пикапы',
    costText: '350-850$',
    hint: 'Gepard, Skynex, Тунгуска, Панцирь-С1, пикапы ПЗРК (4 БК) и дроны-перехватчики (8 БК)',
  },
  HIMARS: {
    label: 'HIMARS / ОТРК',
    costText: '1800$',
    hint: 'РСЗО M142 HIMARS (1× ATACMS или 6× GMLRS-ER) / ОТРК Искандер-М',
  },
  JET: {
    label: 'Авиация / Истребитель',
    costText: '2500$',
    hint: 'F-16, Gripen, Су-27, Су-25, Су-24, Су-30, Су-34, МиГ: форсаж [F], ракеты В-В [Space], ПРР [H]',
  },
  HELICOPTER: {
    label: 'Вертолет',
    costText: '1600$',
    hint: 'Ми-8, Ми-24 / Ми-17, Ка-52: низковысотный перехватчик дронов и поддержка',
  },
  DEPLOY_POST: {
    label: 'Пункт развертывания',
    costText: '1100$',
    hint: 'Штаб развертывания наземных систем: HIMARS, ЗСУ Gepard/Skynex/Панцирь, пикапы ПЗРК',
  },
  SUB: {
    label: 'Энергоузел',
    costText: '800$',
    hint: 'Дает +50 МВт в радиусе 95 км для заводов БК',
  },
  FAC: {
    label: 'Завод БК',
    costText: '1500$',
    hint: 'Производит БК (-25 МВт) и шлет грузовики на склад',
  },
  DRONE_FAC: {
    label: 'Дроновый завод',
    costText: '1300$',
    hint: 'Собирает БПЛА для отправки на Склад и ВПП',
  },
  DEPOT: {
    label: 'Тыловой склад',
    costText: '900$',
    hint: 'Принимает БК и БПЛА и снабжает мобильные фуры в радиусе 75 км',
  },
  AIRSTRIP: {
    label: 'Аэродром / ВПП',
    costText: '700$',
    hint: 'Базирование самолетов/вертолетов и пусковая площадка БПЛА',
  },
  DRONE_TRUCK: {
    label: 'Фура БПЛА',
    costText: '450$',
    hint: 'Мобильная ПУ для FP-1, Паляницы и Hornet в 75 км от Склада',
  },
  MISSILE_PLANT: {
    label: 'Ракетный завод',
    costText: '4000$',
    hint: 'Производство крылатых и баллистических ракет дальнего действия',
  },
  AIRCRAFT_PLANT: {
    label: 'Авиазавод',
    costText: '3000$',
    hint: 'Строительство боевой авиации и штурмовиков',
  },
  STRAT_HUB: {
    label: 'Стратегический хаб',
    costText: '5000$',
    hint: 'Координация логистики и генерация дохода (+350$)',
  },
  REFINERY: {
    label: 'Нефтеперерабатывающий завод',
    costText: '16000$',
    hint: 'Топливный комплекс высокой производительности (+1200$)',
  },
};

export const UNITS_CATALOG: Record<string, UnitBlueprint> = {
  // Aircraft UA
  f_16: {
    id: 'f_16',
    name: 'F-16 Fighting Falcon',
    faction: 'UA',
    costBudget: 2700,
    maxSpeedKmS: 36,
    afterburnerSpeedKmS: 68,
    altitudeM: 5500,
    rcsM2: 1.2,
    radarRangeKm: 130,
    hp: 110,
    primaryWeapon: 'AIM-120',
    heavyWeapon: 'AIM-9',
  },
  jas_39: {
    id: 'jas_39',
    name: 'JAS-39 Gripen',
    faction: 'UA',
    costBudget: 2600,
    maxSpeedKmS: 35,
    afterburnerSpeedKmS: 66,
    altitudeM: 5200,
    rcsM2: 0.9,
    radarRangeKm: 125,
    hp: 105,
    primaryWeapon: 'AIM-120',
    heavyWeapon: 'AIM-9',
  },
  su_27_ua: {
    id: 'su_27_ua',
    name: 'Су-27',
    faction: 'UA',
    costBudget: 2600,
    maxSpeedKmS: 35,
    afterburnerSpeedKmS: 67,
    altitudeM: 5400,
    rcsM2: 3.2,
    radarRangeKm: 120,
    hp: 125,
    primaryWeapon: 'Р-27',
    heavyWeapon: 'Р-73',
  },
  su_25: {
    id: 'su_25',
    name: 'Су-25 «Грач»',
    faction: 'UA',
    costBudget: 2200,
    maxSpeedKmS: 26,
    afterburnerSpeedKmS: 34,
    altitudeM: 2800,
    rcsM2: 4.0,
    radarRangeKm: 60,
    hp: 160,
    primaryWeapon: 'Р-73',
    heavyWeapon: 'С-25 НАР',
  },
  su_24: {
    id: 'su_24',
    name: 'Су-24М (Storm Shadow)',
    faction: 'UA',
    costBudget: 2800,
    maxSpeedKmS: 32,
    afterburnerSpeedKmS: 60,
    altitudeM: 4500,
    rcsM2: 5.0,
    radarRangeKm: 90,
    hp: 140,
    primaryWeapon: 'Р-73',
    heavyWeapon: 'Storm Shadow',
  },
  mig_29: {
    id: 'mig_29',
    name: 'МиГ-29',
    faction: 'UA',
    costBudget: 2500,
    maxSpeedKmS: 34,
    afterburnerSpeedKmS: 64,
    altitudeM: 5000,
    rcsM2: 3.0,
    radarRangeKm: 110,
    hp: 100,
    primaryWeapon: 'Р-73',
    heavyWeapon: 'Р-27',
  },

  // Aircraft RU
  su_30: {
    id: 'su_30',
    name: 'Су-30СМ',
    faction: 'RU',
    costBudget: 2700,
    maxSpeedKmS: 36,
    afterburnerSpeedKmS: 68,
    altitudeM: 5500,
    rcsM2: 2.2,
    radarRangeKm: 135,
    hp: 125,
    primaryWeapon: 'Р-77',
    heavyWeapon: 'Р-73',
  },
  su_27_ru: {
    id: 'su_27_ru',
    name: 'Су-27',
    faction: 'RU',
    costBudget: 2600,
    maxSpeedKmS: 35,
    afterburnerSpeedKmS: 67,
    altitudeM: 5400,
    rcsM2: 3.2,
    radarRangeKm: 120,
    hp: 120,
    primaryWeapon: 'Р-27',
    heavyWeapon: 'Р-73',
  },
  su_34: {
    id: 'su_34',
    name: 'Су-34 «Утёнок»',
    faction: 'RU',
    costBudget: 2900,
    maxSpeedKmS: 33,
    afterburnerSpeedKmS: 62,
    altitudeM: 4800,
    rcsM2: 3.8,
    radarRangeKm: 120,
    hp: 150,
    primaryWeapon: 'Х-31П (ПРР)',
    heavyWeapon: 'Х-101',
  },
  mig_35: {
    id: 'mig_35',
    name: 'МиГ-35',
    faction: 'RU',
    costBudget: 2500,
    maxSpeedKmS: 36,
    afterburnerSpeedKmS: 68,
    altitudeM: 5000,
    rcsM2: 1.8,
    radarRangeKm: 120,
    hp: 110,
    primaryWeapon: 'Р-77',
    heavyWeapon: 'Р-73',
  },

  // Helicopters UA
  mi_8: {
    id: 'mi_8',
    name: 'Ми-8МТ',
    faction: 'UA',
    costBudget: 1500,
    maxSpeedKmS: 18,
    altitudeM: 180,
    rcsM2: 3.5,
    hp: 110,
    primaryWeapon: 'Б-8 НАР / Пулеметы',
  },
  mi_24: {
    id: 'mi_24',
    name: 'Ми-24 «Крокодил»',
    faction: 'UA',
    costBudget: 1800,
    maxSpeedKmS: 22,
    altitudeM: 140,
    rcsM2: 2.8,
    hp: 140,
    primaryWeapon: '30мм ГШ-2-30 / ПТУР',
  },

  // Helicopters RU
  mi_17: {
    id: 'mi_17',
    name: 'Ми-17',
    faction: 'RU',
    costBudget: 1500,
    maxSpeedKmS: 18,
    altitudeM: 180,
    rcsM2: 3.5,
    hp: 115,
    primaryWeapon: 'НАР С-8 / Пулеметы',
  },
  ka_52: {
    id: 'ka_52',
    name: 'Ка-52 «Аллигатор»',
    faction: 'RU',
    costBudget: 2000,
    maxSpeedKmS: 24,
    altitudeM: 120,
    rcsM2: 2.2,
    hp: 145,
    primaryWeapon: '30мм 2А42 / ПТУР Вихрь',
  },

  // Mobile AA UA
  gepard: {
    id: 'gepard',
    name: 'ЗСУ Gepard (35мм)',
    faction: 'UA',
    costBudget: 650,
    maxSpeedKmS: 12,
    altitudeM: 0,
    rcsM2: 3.0,
    radarRangeKm: 35,
    hp: 95,
  },
  skynex: {
    id: 'skynex',
    name: 'ЗСУ Skynex (35мм AHEAD)',
    faction: 'UA',
    costBudget: 750,
    maxSpeedKmS: 10,
    altitudeM: 0,
    rcsM2: 2.5,
    radarRangeKm: 30,
    hp: 90,
  },
  pickup_stinger: {
    id: 'pickup_stinger',
    name: 'Пикап с ПЗРК Stinger (4 БК)',
    faction: 'UA',
    costBudget: 350,
    maxSpeedKmS: 18,
    altitudeM: 0,
    rcsM2: 1.2,
    hp: 55,
  },
  pickup_p1sun: {
    id: 'pickup_p1sun',
    name: 'Пикап P1Sun (8 дронов)',
    faction: 'UA',
    costBudget: 520,
    maxSpeedKmS: 18,
    altitudeM: 0,
    rcsM2: 1.2,
    radarRangeKm: 60,
    hp: 60,
  },

  // Mobile AA RU
  tunguska: {
    id: 'tunguska',
    name: '2К22 Тунгуска (8× 9М311)',
    faction: 'RU',
    costBudget: 700,
    maxSpeedKmS: 12,
    altitudeM: 0,
    rcsM2: 3.2,
    radarRangeKm: 35,
    hp: 100,
  },
  pantsir_s1: {
    id: 'pantsir_s1',
    name: 'Панцирь-С1 (12× 57Э6)',
    faction: 'RU',
    costBudget: 850,
    maxSpeedKmS: 14,
    altitudeM: 0,
    rcsM2: 3.0,
    radarRangeKm: 40,
    hp: 105,
  },
  pickup_igla: {
    id: 'pickup_igla',
    name: 'Пикап с ПЗРК Игла (4 БК)',
    faction: 'RU',
    costBudget: 350,
    maxSpeedKmS: 18,
    altitudeM: 0,
    rcsM2: 1.2,
    hp: 55,
  },
  pickup_elka: {
    id: 'pickup_elka',
    name: 'Пикап Элка (8 дронов)',
    faction: 'RU',
    costBudget: 520,
    maxSpeedKmS: 18,
    altitudeM: 0,
    rcsM2: 1.2,
    radarRangeKm: 60,
    hp: 60,
  },
  mobile_aa_pickup: {
    id: 'mobile_aa_pickup',
    name: 'МВГ (Пикап ЗУ-23-2)',
    faction: 'BOTH',
    costBudget: 300,
    maxSpeedKmS: 18,
    altitudeM: 0,
    rcsM2: 1.5,
    hp: 65,
  },
  mobile_radar: {
    id: 'mobile_radar',
    name: 'Мобильная РЛС (360°)',
    faction: 'BOTH',
    costBudget: 2500,
    maxSpeedKmS: 18,
    altitudeM: 0,
    rcsM2: 3.5,
    radarRangeKm: 160,
    hp: 150,
  },

  // Artillery / Rocket systems
  himars: {
    id: 'himars',
    name: 'M142 HIMARS',
    faction: 'UA',
    costBudget: 1800,
    maxSpeedKmS: 16,
    altitudeM: 0,
    rcsM2: 3.5,
    hp: 90,
  },
  iskander: {
    id: 'iskander',
    name: 'ОТРК Искандер-М',
    faction: 'RU',
    costBudget: 2000,
    maxSpeedKmS: 14,
    altitudeM: 0,
    rcsM2: 4.5,
    hp: 100,
  },
};

export const RADARS_CATALOG: Record<
  RadarType,
  { name: string; faction: Faction; baseRangeKm: number; costBudget: number }
> = {
  PATRIOT_RADAR: {
    name: 'РЛС Patriot (AN/MPQ-65)',
    faction: 'UA',
    baseRangeKm: 175,
    costBudget: 1000,
  },
  S300_RADAR_UA: {
    name: 'РЛС С-300 (36Д6)',
    faction: 'UA',
    baseRangeKm: 150,
    costBudget: 900,
  },
  S300_RADAR_RU: {
    name: 'РЛС С-300 (64Н6)',
    faction: 'RU',
    baseRangeKm: 160,
    costBudget: 950,
  },
  S400_RADAR: {
    name: 'РЛС С-400 (91Н6Е)',
    faction: 'RU',
    baseRangeKm: 185,
    costBudget: 1100,
  },
};

export const SAMS_CATALOG: Record<
  SamType,
  {
    name: string;
    faction: Faction;
    rangeKm: number;
    maxMissiles: number;
    costBudget: number;
    minAltM: number;
    maxAltM: number;
  }
> = {
  PATRIOT: {
    name: 'ЗРК Patriot (PAC-3)',
    faction: 'UA',
    rangeKm: 160,
    maxMissiles: 4,
    costBudget: 1200,
    minAltM: 60,
    maxAltM: 30000,
  },
  S300_UA: {
    name: 'ЗРК С-300ПС (ПУ)',
    faction: 'UA',
    rangeKm: 140,
    maxMissiles: 4,
    costBudget: 1100,
    minAltM: 50,
    maxAltM: 27000,
  },
  S300_RU: {
    name: 'ЗРК С-300ПМ2 (ПУ)',
    faction: 'RU',
    rangeKm: 145,
    maxMissiles: 4,
    costBudget: 1100,
    minAltM: 50,
    maxAltM: 28000,
  },
  S400: {
    name: 'ЗРК С-400 (ПУ)',
    faction: 'RU',
    rangeKm: 175,
    maxMissiles: 8,
    costBudget: 1300,
    minAltM: 40,
    maxAltM: 35000,
  },
};

export const MISSILES_CATALOG: Record<MissileType, MissileBlueprint> = {
  AIM_9: {
    type: 'AIM_9',
    name: 'AIM-9 Sidewinder',
    faction: 'UA',
    role: 'AAM',
    rangeKm: 35,
    speedKmS: 55,
    damage: 120,
    costBudget: 150,
    costAmmo: 70,
    batchSize: 2,
    description: 'Маневренная ракета ближнего боя с ИК-наведением',
  },
  AIM_120: {
    type: 'AIM_120',
    name: 'AIM-120 AMRAAM',
    faction: 'UA',
    role: 'AAM',
    rangeKm: 105,
    speedKmS: 65,
    damage: 180,
    costBudget: 350,
    costAmmo: 140,
    batchSize: 2,
    description: 'Всепогодная ракета средней дальности с активной радиолокационной ГСН',
  },
  R_73: {
    type: 'R_73',
    name: 'Р-73',
    faction: 'BOTH',
    role: 'AAM',
    rangeKm: 30,
    speedKmS: 52,
    damage: 115,
    costBudget: 140,
    costAmmo: 65,
    batchSize: 2,
    description: 'Высокоманевренная ракета ближнего боя с нашлемным целеуказанием',
  },
  R_27: {
    type: 'R_27',
    name: 'Р-27',
    faction: 'BOTH',
    role: 'AAM',
    rangeKm: 80,
    speedKmS: 58,
    damage: 160,
    costBudget: 280,
    costAmmo: 115,
    batchSize: 2,
    description: 'Ракета средней дальности с полуактивным радиолокационным наведением',
  },
  R_77: {
    type: 'R_77',
    name: 'Р-77',
    faction: 'RU',
    role: 'AAM',
    rangeKm: 100,
    speedKmS: 64,
    damage: 175,
    costBudget: 340,
    costAmmo: 135,
    batchSize: 2,
    description: 'Ракета средней дальности с активной радиолокационной ГСН («выстрелил-забыл»)',
  },
  KH_31P: {
    type: 'KH_31P',
    name: 'Х-31П (ПРР)',
    faction: 'RU',
    role: 'ANTI_RAD',
    rangeKm: 110,
    speedKmS: 75,
    damage: 260,
    costBudget: 420,
    costAmmo: 180,
    batchSize: 1,
    description: 'Сверхзвуковая противорадиолокационная ракета для поражения активных РЛС',
  },
  STORM_SHADOW: {
    type: 'STORM_SHADOW',
    name: 'Storm Shadow',
    faction: 'UA',
    role: 'CRUISE',
    rangeKm: 250,
    speedKmS: 32,
    damage: 480,
    costBudget: 600,
    costAmmo: 240,
    batchSize: 1,
    description: 'Малозаметная крылатая ракета воздушного базирования с тандемной БЧ',
  },
  NEPTUNE: {
    type: 'NEPTUNE',
    name: 'Р-360 «Нептун»',
    faction: 'UA',
    role: 'CRUISE',
    rangeKm: 280,
    speedKmS: 28,
    damage: 380,
    costBudget: 480,
    description: 'Крылатая ракета наземного пуска для поражения наземных и морских целей',
  },
  FP_5: {
    type: 'FP_5',
    name: 'FP-5',
    faction: 'UA',
    role: 'CRUISE',
    rangeKm: 220,
    speedKmS: 30,
    damage: 320,
    costBudget: 380,
    description: 'Тяжелая ударная ракета-дрон увеличенной дальности',
  },
  SAPSAN: {
    type: 'SAPSAN',
    name: 'ОТРК «Сапсан» (Гром-2)',
    faction: 'UA',
    role: 'BALLISTIC',
    rangeKm: 280,
    speedKmS: 85,
    damage: 550,
    costBudget: 700,
    description: 'Оперативно-тактический ракетный комплекс с квазибаллистической траекторией',
  },
  ATACMS: {
    type: 'ATACMS',
    name: 'MGM-140 ATACMS',
    faction: 'UA',
    role: 'BALLISTIC',
    rangeKm: 300,
    speedKmS: 90,
    damage: 600,
    costBudget: 750,
    description: 'Высокоточная баллистическая ракета для пуска из M142 HIMARS (1 шт.)',
  },
  GMLRS_ER: {
    type: 'GMLRS_ER',
    name: 'GMLRS-ER (Сальво)',
    faction: 'UA',
    role: 'ROCKET',
    rangeKm: 150,
    speedKmS: 60,
    damage: 180,
    costBudget: 450,
    description: 'Пакет из 6 управляемых реактивных снарядов увеличенной дальности',
  },
  S200: {
    type: 'S200',
    name: 'С-200 (Конверсия)',
    faction: 'UA',
    role: 'BALLISTIC',
    rangeKm: 300,
    speedKmS: 80,
    damage: 520,
    costBudget: 550,
    description: 'Тяжелая ракета с осколочно-фугасной боевой частью 220 кг',
  },
  ISKANDER: {
    type: 'ISKANDER',
    name: '9М723 «Искандер-М»',
    faction: 'RU',
    role: 'BALLISTIC',
    rangeKm: 320,
    speedKmS: 92,
    damage: 620,
    costBudget: 750,
    description: 'Квазибаллистическая ракета с маневрированием на конечном участке',
  },
  KH_101: {
    type: 'KH_101',
    name: 'Х-101',
    faction: 'RU',
    role: 'CRUISE',
    rangeKm: 350,
    speedKmS: 26,
    damage: 460,
    costBudget: 580,
    costAmmo: 220,
    batchSize: 1,
    description: 'Стратегическая крылатая ракета большой дальности со сниженной ЭПР',
  },
  KALIBR: {
    type: 'KALIBR',
    name: '3М-14 «Калибр»',
    faction: 'RU',
    role: 'CRUISE',
    rangeKm: 320,
    speedKmS: 27,
    damage: 440,
    costBudget: 540,
    description: 'Высокоточная крылатая ракета с огибанием рельефа местности',
  },
  SAM: {
    type: 'SAM',
    name: 'ЗУР ПВО',
    faction: 'BOTH',
    role: 'SAM',
    rangeKm: 160,
    speedKmS: 70,
    damage: 180,
    costBudget: 200,
    description: 'Зенитная управляемая ракета для перехвата воздушных целей',
  },
  SAM_57E6: {
    type: 'SAM_57E6',
    name: '57Э6 (Панцирь-С1)',
    faction: 'RU',
    role: 'SAM',
    rangeKm: 40,
    speedKmS: 72,
    damage: 135,
    costBudget: 120,
    costAmmo: 60,
    batchSize: 4,
    description: 'Бикалиберная сверхзвуковая ЗУР комплекса Панцирь-С1 (БК 12 ракет)',
  },
  SAM_9M311: {
    type: 'SAM_9M311',
    name: '9М311 (Тунгуска)',
    faction: 'RU',
    role: 'SAM',
    rangeKm: 35,
    speedKmS: 62,
    damage: 115,
    costBudget: 100,
    costAmmo: 50,
    batchSize: 4,
    description: 'Зенитная управляемая ракета ЗСУ 2К22 «Тунгуска» (БК 8 ракет)',
  },
  STINGER: {
    type: 'STINGER',
    name: 'FIM-92 Stinger',
    faction: 'UA',
    role: 'MANPADS',
    rangeKm: 32,
    speedKmS: 52,
    damage: 95,
    costBudget: 120,
    costAmmo: 70,
    batchSize: 2,
    description: 'Ракета ПЗРК с ИК ГСН (производство по 2 ракеты, на пикапе 4 БК)',
  },
  IGLA: {
    type: 'IGLA',
    name: '9М39 «Игла»',
    faction: 'RU',
    role: 'MANPADS',
    rangeKm: 32,
    speedKmS: 52,
    damage: 95,
    costBudget: 120,
    costAmmo: 70,
    batchSize: 2,
    description: 'Ракета ПЗРК с ИК ГСН (производство по 2 ракеты, на пикапе 4 БК)',
  },
  FAB_250: {
    type: 'FAB_250',
    name: 'ФАБ-250',
    faction: 'BOTH',
    role: 'BOMB',
    rangeKm: 26,
    speedKmS: 24,
    damage: 280,
    costBudget: 110,
    costAmmo: 75,
    batchSize: 4,
    description: 'Фугасная авиабомба 250 кг (свободнопадающая / ближний сброс)',
  },
  FAB_500: {
    type: 'FAB_500',
    name: 'ФАБ-500',
    faction: 'BOTH',
    role: 'BOMB',
    rangeKm: 24,
    speedKmS: 23,
    damage: 460,
    costBudget: 160,
    costAmmo: 105,
    batchSize: 2,
    description: 'Фугасная авиабомба 500 кг для поражения укреплений и складов',
  },
  FAB_1500: {
    type: 'FAB_1500',
    name: 'ФАБ-1500',
    faction: 'RU',
    role: 'BOMB',
    rangeKm: 22,
    speedKmS: 22,
    damage: 860,
    costBudget: 280,
    costAmmo: 190,
    batchSize: 1,
    description: 'Сверхтяжелая фугасная авиабомба 1500 кг с огромным радиусом поражения',
  },
  KAB_250: {
    type: 'KAB_250',
    name: 'КАБ-250',
    faction: 'RU',
    role: 'GLIDE_BOMB',
    rangeKm: 65,
    speedKmS: 29,
    damage: 310,
    costBudget: 180,
    costAmmo: 115,
    batchSize: 4,
    description: 'Корректируемая планирующая авиабомба 250 кг повышенной точности',
  },
  KAB_500: {
    type: 'KAB_500',
    name: 'КАБ-500',
    faction: 'RU',
    role: 'GLIDE_BOMB',
    rangeKm: 70,
    speedKmS: 28,
    damage: 530,
    costBudget: 240,
    costAmmo: 155,
    batchSize: 2,
    description: 'Корректируемая авиабомба 500 кг для точных ударов вне зоны ближнего ПВО',
  },
  KAB_1500: {
    type: 'KAB_1500',
    name: 'КАБ-1500',
    faction: 'RU',
    role: 'GLIDE_BOMB',
    rangeKm: 65,
    speedKmS: 26,
    damage: 940,
    costBudget: 360,
    costAmmo: 240,
    batchSize: 1,
    description: 'Тяжелая корректируемая авиабомба 1500 кг с мощнейшей БЧ',
  },
  JDAM_ER: {
    type: 'JDAM_ER',
    name: 'JDAM-ER',
    faction: 'UA',
    role: 'GLIDE_BOMB',
    rangeKm: 75,
    speedKmS: 29,
    damage: 490,
    costBudget: 230,
    costAmmo: 150,
    batchSize: 2,
    description: 'Высокоточная планирующая авиабомба с комплектом крыльев и GPS/INS',
  },
  AASM_HAMMER: {
    type: 'AASM_HAMMER',
    name: 'AASM Hammer',
    faction: 'UA',
    role: 'GLIDE_BOMB',
    rangeKm: 70,
    speedKmS: 32,
    damage: 450,
    costBudget: 220,
    costAmmo: 145,
    batchSize: 2,
    description: 'Французская корректируемая бомба с ракетным ускорителем',
  },
  GBU_39_SDB: {
    type: 'GBU_39_SDB',
    name: 'GBU-39 SDB',
    faction: 'UA',
    role: 'GLIDE_BOMB',
    rangeKm: 110,
    speedKmS: 33,
    damage: 240,
    costBudget: 210,
    costAmmo: 140,
    batchSize: 4,
    description: 'Малозаметная планирующая бомба малого диаметра (дальность до 110 км)',
  },
  ROCKET_S8: {
    type: 'ROCKET_S8',
    name: 'Блок НАР С-8',
    faction: 'BOTH',
    role: 'ROCKET',
    rangeKm: 28,
    speedKmS: 48,
    damage: 110,
    costBudget: 95,
    costAmmo: 65,
    batchSize: 4,
    description: 'Блок неуправляемых авиационных ракет С-8 (залп по наземным целям)',
  },
  ROCKET_S5: {
    type: 'ROCKET_S5',
    name: 'Блок НАР С-5',
    faction: 'BOTH',
    role: 'ROCKET',
    rangeKm: 22,
    speedKmS: 44,
    damage: 80,
    costBudget: 75,
    costAmmo: 50,
    batchSize: 4,
    description: 'Блок неуправляемых авиационных ракет С-5 (штурмовка с малых высот)',
  },
};

export function getMaaCatalogKey(m: MobileAaType): string {
  switch (m) {
    case 'GEPARD':
      return 'gepard';
    case 'SKYNEX':
      return 'skynex';
    case 'STINGER_PICKUP':
      return 'pickup_stinger';
    case 'P1SUN_PICKUP':
      return 'pickup_p1sun';
    case 'TUNGUSKA':
      return 'tunguska';
    case 'PANTSIR_S1':
      return 'pantsir_s1';
    case 'IGLA_PICKUP':
      return 'pickup_igla';
    case 'ELKA_PICKUP':
      return 'pickup_elka';
    case 'MOBILE_RADAR':
      return 'mobile_radar';
    default:
      return 'mobile_aa_pickup';
  }
}

export function getAirstripOrdnanceForFaction(faction: Faction): {
  aams: MissileType[];
  bombs: MissileType[];
  rockets: MissileType[];
} {
  if (faction === 'UA') {
    return {
      aams: ['AIM_9', 'AIM_120', 'R_73', 'R_27'],
      bombs: ['FAB_250', 'FAB_500', 'JDAM_ER', 'AASM_HAMMER', 'GBU_39_SDB'],
      rockets: ['ROCKET_S8', 'ROCKET_S5'],
    };
  }
  return {
    aams: ['R_73', 'R_77', 'R_27'],
    bombs: ['FAB_250', 'FAB_500', 'FAB_1500', 'KAB_250', 'KAB_500', 'KAB_1500'],
    rockets: ['ROCKET_S8', 'ROCKET_S5'],
  };
}

export function getJetCompatibleAams(faction: Faction): MissileType[] {
  return faction === 'UA'
    ? ['AIM_120', 'AIM_9', 'R_27', 'R_73']
    : ['R_77', 'R_27', 'R_73'];
}

export function getJetCompatibleGroundWeapons(faction: Faction): MissileType[] {
  return faction === 'UA'
    ? ['JDAM_ER', 'AASM_HAMMER', 'GBU_39_SDB', 'FAB_500', 'FAB_250', 'ROCKET_S8', 'ROCKET_S5']
    : ['KAB_500', 'KAB_250', 'KAB_1500', 'FAB_1500', 'FAB_500', 'FAB_250', 'ROCKET_S8', 'ROCKET_S5'];
}

export const BUILDINGS_CATALOG: Record<BuildingKind, BuildingBlueprint> = {
  SUBSTATION: {
    kind: 'SUBSTATION',
    name: 'Распределительный энергоузел',
    shortLabel: 'Энергоузел',
    costBudget: 3000,
    powerDeltaMw: 50,
    powerRadiusKm: 95,
    hp: 260,
    minSpacingKm: 20,
  },
  FACTORY: {
    kind: 'FACTORY',
    name: 'Завод БК',
    shortLabel: 'Завод БК',
    costBudget: 1500,
    powerDeltaMw: -25,
    powerRadiusKm: 0,
    hp: 420,
    minSpacingKm: 20,
  },
  DRONE_FACTORY: {
    kind: 'DRONE_FACTORY',
    name: 'Завод дронов',
    shortLabel: 'Завод дронов',
    costBudget: 1500,
    powerDeltaMw: 0,
    powerRadiusKm: 0,
    hp: 380,
    minSpacingKm: 20,
  },
  DEPOT: {
    kind: 'DEPOT',
    name: 'Тыловой склад боеприпасов',
    shortLabel: 'Склад',
    costBudget: 2500,
    powerDeltaMw: 0,
    powerRadiusKm: 0,
    hp: 520,
    minSpacingKm: 20,
  },
  AIRSTRIP: {
    kind: 'AIRSTRIP',
    name: 'Аэродром / ВПП',
    shortLabel: 'Аэродром',
    costBudget: 3000,
    powerDeltaMw: 0,
    powerRadiusKm: 0,
    hp: 3500,
    minSpacingKm: 24,
  },
  DEPLOY_POST: {
    kind: 'DEPLOY_POST',
    name: 'Военная база',
    shortLabel: 'Военная база',
    costBudget: 2000,
    powerDeltaMw: -10,
    powerRadiusKm: 0,
    hp: 3500,
    minSpacingKm: 16,
  },
  MISSILE_PLANT: {
    kind: 'MISSILE_PLANT',
    name: 'Ракетный завод',
    shortLabel: 'Ракетный завод',
    costBudget: 4000,
    powerDeltaMw: -30,
    powerRadiusKm: 0,
    hp: 1800,
    minSpacingKm: 20,
  },
  AIRCRAFT_PLANT: {
    kind: 'AIRCRAFT_PLANT',
    name: 'Авиазавод',
    shortLabel: 'Авиазавод',
    costBudget: 3000,
    powerDeltaMw: -20,
    powerRadiusKm: 0,
    hp: 2000,
    minSpacingKm: 24,
  },
  STRAT_HUB: {
    kind: 'STRAT_HUB',
    name: 'Стратегический хаб',
    shortLabel: 'Стратегический хаб',
    costBudget: 5000,
    powerDeltaMw: -15,
    powerRadiusKm: 60,
    hp: 2500,
    minSpacingKm: 30,
  },
  REFINERY: {
    kind: 'REFINERY',
    name: 'Нефтеперерабатывающий завод',
    shortLabel: 'НПЗ',
    costBudget: 16000,
    powerDeltaMw: -40,
    powerRadiusKm: 0,
    hp: 3000,
    minSpacingKm: 40,
  },
};
