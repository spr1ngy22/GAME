import { CityMarkerInfo, CountryCode, Faction, GeoPos } from './types';

export const KM_PER_DEG_LAT = 111.32;

export const THEATER_BOUNDS = {
  minLat: 43.2,
  maxLat: 60.2,
  minLng: 13.8,
  maxLng: 46.8,
};

export function kmPerDegLng(lat: number): number {
  return KM_PER_DEG_LAT * Math.max(0.25, Math.cos((lat * Math.PI) / 180));
}

export function geoDistKm(a: GeoPos, b: GeoPos): number {
  const avgLat = (a.lat + b.lat) * 0.5;
  const dy = (b.lat - a.lat) * KM_PER_DEG_LAT;
  const dx = (b.lng - a.lng) * kmPerDegLng(avgLat);
  return Math.hypot(dx, dy);
}

/**
 * Computes East (+X) and North (+Y) delta in km from `from` to `to`.
 */
export function geoDeltaKm(from: GeoPos, to: GeoPos): { dxKm: number; dyKm: number } {
  const avgLat = (from.lat + to.lat) * 0.5;
  return {
    dxKm: (to.lng - from.lng) * kmPerDegLng(avgLat),
    dyKm: (to.lat - from.lat) * KM_PER_DEG_LAT,
  };
}

/**
 * Moves a coordinate by `distKm` along unit vector (dirX = East, dirY = North).
 */
export function moveGeoByKm(
  pos: GeoPos,
  dirX: number,
  dirY: number,
  distKm: number
): GeoPos {
  const dLat = (dirY * distKm) / KM_PER_DEG_LAT;
  const dLng = (dirX * distKm) / kmPerDegLng(pos.lat);
  return {
    lat: Math.max(THEATER_BOUNDS.minLat, Math.min(THEATER_BOUNDS.maxLat, pos.lat + dLat)),
    lng: Math.max(THEATER_BOUNDS.minLng, Math.min(THEATER_BOUNDS.maxLng, pos.lng + dLng)),
  };
}

export function pointInGeoPolygon(lat: number, lng: number, poly: GeoPos[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].lng;
    const yi = poly[i].lat;
    const xj = poly[j].lng;
    const yj = poly[j].lat;
    const intersect =
      yi > lat !== yj > lat &&
      lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

// ==================== COUNTRY & SEA POLYGONS (STRICTLY 7 COUNTRIES) ====================

export const POLY_POLAND: GeoPos[] = [
  { lat: 54.45, lng: 14.2 },
  { lat: 54.83, lng: 18.35 },
  { lat: 54.45, lng: 19.65 },
  { lat: 54.35, lng: 22.79 },
  { lat: 53.96, lng: 23.51 },
  { lat: 52.68, lng: 23.85 },
  { lat: 51.51, lng: 23.62 },
  { lat: 50.45, lng: 24.08 },
  { lat: 49.08, lng: 22.85 },
  { lat: 49.45, lng: 20.5 },
  { lat: 49.55, lng: 18.85 },
  { lat: 49.95, lng: 17.5 },
  { lat: 50.85, lng: 14.82 },
  { lat: 52.6, lng: 14.58 },
  { lat: 53.9, lng: 14.22 },
];

export const POLY_KALININGRAD: GeoPos[] = [
  { lat: 54.45, lng: 19.65 },
  { lat: 54.96, lng: 20.22 },
  { lat: 55.28, lng: 20.96 },
  { lat: 55.08, lng: 22.79 },
  { lat: 54.35, lng: 22.79 },
];

export const POLY_LITHUANIA: GeoPos[] = [
  { lat: 56.07, lng: 21.06 },
  { lat: 56.4, lng: 22.5 },
  { lat: 56.44, lng: 24.85 },
  { lat: 55.68, lng: 26.63 },
  { lat: 54.9, lng: 25.95 },
  { lat: 54.15, lng: 25.6 },
  { lat: 53.96, lng: 23.51 },
  { lat: 54.35, lng: 22.79 },
  { lat: 55.08, lng: 22.79 },
  { lat: 55.28, lng: 20.96 },
];

export const POLY_LATVIA: GeoPos[] = [
  { lat: 57.58, lng: 21.85 },
  { lat: 57.87, lng: 24.36 },
  { lat: 57.9, lng: 25.25 },
  { lat: 57.52, lng: 27.35 },
  { lat: 56.85, lng: 27.95 },
  { lat: 56.17, lng: 28.15 },
  { lat: 55.68, lng: 26.63 },
  { lat: 56.44, lng: 24.85 },
  { lat: 56.4, lng: 22.5 },
  { lat: 56.07, lng: 21.06 },
];

export const POLY_ESTONIA: GeoPos[] = [
  { lat: 59.05, lng: 23.55 },
  { lat: 59.58, lng: 25.0 },
  { lat: 59.46, lng: 28.04 },
  { lat: 58.85, lng: 27.8 },
  { lat: 57.82, lng: 27.78 },
  { lat: 57.52, lng: 27.35 },
  { lat: 57.9, lng: 25.25 },
  { lat: 57.87, lng: 24.36 },
  { lat: 58.45, lng: 22.0 },
];

export const POLY_BELARUS: GeoPos[] = [
  { lat: 56.17, lng: 28.15 },
  { lat: 55.68, lng: 30.85 },
  { lat: 54.45, lng: 31.3 },
  { lat: 53.3, lng: 32.75 },
  { lat: 52.11, lng: 31.78 },
  { lat: 51.55, lng: 30.55 },
  { lat: 51.82, lng: 27.5 },
  { lat: 51.51, lng: 23.62 },
  { lat: 52.68, lng: 23.85 },
  { lat: 53.96, lng: 23.51 },
  { lat: 54.15, lng: 25.6 },
  { lat: 54.9, lng: 25.95 },
  { lat: 55.68, lng: 26.63 },
];

export const POLY_UKRAINE: GeoPos[] = [
  { lat: 51.51, lng: 23.62 },
  { lat: 51.82, lng: 27.5 },
  { lat: 51.55, lng: 30.55 },
  { lat: 52.11, lng: 31.78 },
  { lat: 52.36, lng: 33.4 },
  { lat: 51.25, lng: 35.1 },
  { lat: 50.3, lng: 36.6 },
  { lat: 49.95, lng: 38.2 },
  { lat: 49.35, lng: 40.15 },
  { lat: 48.0, lng: 39.85 },
  { lat: 47.12, lng: 38.22 },
  { lat: 47.08, lng: 37.55 },
  { lat: 46.75, lng: 36.79 },
  { lat: 46.36, lng: 35.38 },
  { lat: 46.17, lng: 34.81 },
  { lat: 45.29, lng: 35.48 },
  { lat: 45.35, lng: 36.48 },
  { lat: 45.03, lng: 35.38 },
  { lat: 44.68, lng: 34.42 },
  { lat: 44.39, lng: 33.78 },
  { lat: 44.61, lng: 33.52 },
  { lat: 45.19, lng: 33.36 },
  { lat: 45.35, lng: 32.5 },
  { lat: 45.78, lng: 33.15 },
  { lat: 46.12, lng: 33.65 },
  { lat: 46.06, lng: 32.85 },
  { lat: 46.6, lng: 32.2 },
  { lat: 46.61, lng: 31.55 },
  { lat: 46.48, lng: 30.74 },
  { lat: 46.06, lng: 30.46 },
  { lat: 45.2, lng: 29.68 },
  { lat: 45.45, lng: 28.2 },
  { lat: 46.4, lng: 29.0 },
  { lat: 47.9, lng: 28.9 },
  { lat: 48.4, lng: 26.6 },
  { lat: 47.9, lng: 25.0 },
  { lat: 48.05, lng: 22.9 },
  { lat: 48.4, lng: 22.15 },
  { lat: 49.08, lng: 22.85 },
  { lat: 50.45, lng: 24.08 },
];

export const POLY_RUSSIA_WEST: GeoPos[] = [
  { lat: 60.15, lng: 28.4 },
  { lat: 61.5, lng: 30.2 },
  { lat: 64.5, lng: 30.0 },
  { lat: 66.5, lng: 29.0 },
  { lat: 66.5, lng: 56.0 },
  { lat: 51.0, lng: 56.0 },
  { lat: 51.2, lng: 51.4 },
  { lat: 51.8, lng: 48.5 },
  { lat: 51.0, lng: 47.0 },
  { lat: 48.5, lng: 46.4 },
  { lat: 46.2, lng: 47.0 },
  { lat: 43.8, lng: 46.8 },
  { lat: 42.5, lng: 46.2 },
  { lat: 42.8, lng: 43.2 },
  { lat: 43.39, lng: 40.0 },
  { lat: 43.58, lng: 39.72 },
  { lat: 44.1, lng: 39.07 },
  { lat: 44.72, lng: 37.77 },
  { lat: 44.89, lng: 37.31 },
  { lat: 45.28, lng: 36.68 },
  { lat: 45.33, lng: 37.38 },
  { lat: 46.04, lng: 38.15 },
  { lat: 46.71, lng: 38.27 },
  { lat: 47.08, lng: 39.32 },
  { lat: 47.2, lng: 38.94 },
  { lat: 47.12, lng: 38.22 },
  { lat: 48.0, lng: 39.85 },
  { lat: 49.35, lng: 40.15 },
  { lat: 49.95, lng: 38.2 },
  { lat: 50.3, lng: 36.6 },
  { lat: 51.25, lng: 35.1 },
  { lat: 52.36, lng: 33.4 },
  { lat: 52.11, lng: 31.78 },
  { lat: 53.3, lng: 32.75 },
  { lat: 54.45, lng: 31.3 },
  { lat: 55.68, lng: 30.85 },
  { lat: 56.17, lng: 28.15 },
  { lat: 56.85, lng: 27.95 },
  { lat: 57.52, lng: 27.35 },
  { lat: 57.82, lng: 27.78 },
  { lat: 58.85, lng: 27.8 },
  { lat: 59.46, lng: 28.04 },
];

/** Single simple perimeter of all 7 participating countries (PL, LT, LV, EE, BY, UA, RU + Kaliningrad) */
export const POLY_SEVEN_COUNTRIES_UNION: GeoPos[] = [
  { lat: 54.45, lng: 14.2 },
  { lat: 53.9, lng: 14.22 },
  { lat: 52.6, lng: 14.58 },
  { lat: 50.85, lng: 14.82 },
  { lat: 49.95, lng: 17.5 },
  { lat: 49.55, lng: 18.85 },
  { lat: 49.45, lng: 20.5 },
  { lat: 49.08, lng: 22.85 },
  { lat: 48.4, lng: 22.15 },
  { lat: 48.05, lng: 22.9 },
  { lat: 47.9, lng: 25.0 },
  { lat: 48.4, lng: 26.6 },
  { lat: 47.9, lng: 28.9 },
  { lat: 46.4, lng: 29.0 },
  { lat: 45.45, lng: 28.2 },
  { lat: 45.2, lng: 29.68 },
  { lat: 46.06, lng: 30.46 },
  { lat: 46.48, lng: 30.74 },
  { lat: 46.61, lng: 31.55 },
  { lat: 46.6, lng: 32.2 },
  { lat: 46.06, lng: 32.85 },
  { lat: 46.12, lng: 33.65 },
  { lat: 45.78, lng: 33.15 },
  { lat: 45.35, lng: 32.5 },
  { lat: 45.19, lng: 33.36 },
  { lat: 44.61, lng: 33.52 },
  { lat: 44.39, lng: 33.78 },
  { lat: 44.68, lng: 34.42 },
  { lat: 45.03, lng: 35.38 },
  { lat: 45.35, lng: 36.48 },
  { lat: 45.29, lng: 35.48 },
  { lat: 46.17, lng: 34.81 },
  { lat: 46.36, lng: 35.38 },
  { lat: 46.75, lng: 36.79 },
  { lat: 47.08, lng: 37.55 },
  { lat: 47.12, lng: 38.22 },
  { lat: 47.2, lng: 38.94 },
  { lat: 47.08, lng: 39.32 },
  { lat: 46.71, lng: 38.27 },
  { lat: 46.04, lng: 38.15 },
  { lat: 45.33, lng: 37.38 },
  { lat: 45.28, lng: 36.68 },
  { lat: 44.89, lng: 37.31 },
  { lat: 44.72, lng: 37.77 },
  { lat: 44.1, lng: 39.07 },
  { lat: 43.58, lng: 39.72 },
  { lat: 43.39, lng: 40.0 },
  { lat: 42.8, lng: 43.2 },
  { lat: 42.5, lng: 46.2 },
  { lat: 43.8, lng: 46.8 },
  { lat: 46.2, lng: 47.0 },
  { lat: 48.5, lng: 46.4 },
  { lat: 51.0, lng: 47.0 },
  { lat: 51.8, lng: 48.5 },
  { lat: 51.2, lng: 51.4 },
  { lat: 51.0, lng: 56.0 },
  { lat: 66.5, lng: 56.0 },
  { lat: 66.5, lng: 29.0 },
  { lat: 64.5, lng: 30.0 },
  { lat: 61.5, lng: 30.2 },
  { lat: 60.15, lng: 28.4 },
  { lat: 59.46, lng: 28.04 },
  { lat: 59.58, lng: 25.0 },
  { lat: 59.05, lng: 23.55 },
  { lat: 58.45, lng: 22.0 },
  { lat: 57.87, lng: 24.36 },
  { lat: 57.58, lng: 21.85 },
  { lat: 56.07, lng: 21.06 },
  { lat: 55.28, lng: 20.96 },
  { lat: 54.96, lng: 20.22 },
  { lat: 54.45, lng: 19.65 },
  { lat: 54.83, lng: 18.35 },
];

export const POLY_BLACK_SEA: GeoPos[] = [
  { lat: 45.2, lng: 29.68 },
  { lat: 44.88, lng: 29.62 },
  { lat: 44.17, lng: 28.66 },
  { lat: 43.75, lng: 28.58 },
  { lat: 43.2, lng: 27.94 },
  { lat: 42.5, lng: 27.48 },
  { lat: 41.98, lng: 28.03 },
  { lat: 41.88, lng: 28.0 },
  { lat: 41.22, lng: 29.12 },
  { lat: 41.45, lng: 31.78 },
  { lat: 42.03, lng: 35.15 },
  { lat: 41.3, lng: 36.35 },
  { lat: 41.01, lng: 39.73 },
  { lat: 41.52, lng: 41.55 },
  { lat: 41.65, lng: 41.63 },
  { lat: 42.15, lng: 41.66 },
  { lat: 43.0, lng: 41.02 },
  { lat: 43.39, lng: 40.0 },
  { lat: 43.58, lng: 39.72 },
  { lat: 44.1, lng: 39.07 },
  { lat: 44.72, lng: 37.77 },
  { lat: 44.89, lng: 37.31 },
  { lat: 45.28, lng: 36.68 },
  { lat: 45.35, lng: 36.48 },
  { lat: 45.03, lng: 35.38 },
  { lat: 44.68, lng: 34.42 },
  { lat: 44.39, lng: 33.78 },
  { lat: 44.61, lng: 33.52 },
  { lat: 45.19, lng: 33.36 },
  { lat: 45.35, lng: 32.5 },
  { lat: 45.78, lng: 33.15 },
  { lat: 46.12, lng: 33.65 },
  { lat: 46.06, lng: 32.85 },
  { lat: 46.6, lng: 32.2 },
  { lat: 46.61, lng: 31.55 },
  { lat: 46.48, lng: 30.74 },
  { lat: 46.06, lng: 30.46 },
];

export const POLY_AZOV_SEA: GeoPos[] = [
  { lat: 45.35, lng: 36.48 },
  { lat: 45.29, lng: 35.48 },
  { lat: 46.17, lng: 34.81 },
  { lat: 46.36, lng: 35.38 },
  { lat: 46.75, lng: 36.79 },
  { lat: 47.08, lng: 37.55 },
  { lat: 47.12, lng: 38.22 },
  { lat: 47.2, lng: 38.94 },
  { lat: 47.08, lng: 39.32 },
  { lat: 46.71, lng: 38.27 },
  { lat: 46.04, lng: 38.15 },
  { lat: 45.33, lng: 37.38 },
  { lat: 45.28, lng: 36.68 },
];

const POLY_BALTIC_SEA: GeoPos[] = [
  { lat: 59.9, lng: 27.2 },
  { lat: 59.6, lng: 23.5 },
  { lat: 58.4, lng: 21.0 },
  { lat: 56.2, lng: 20.2 },
  { lat: 55.0, lng: 18.5 },
  { lat: 55.0, lng: 14.4 },
  { lat: 54.45, lng: 14.2 },
  { lat: 54.83, lng: 18.35 },
  { lat: 54.45, lng: 19.65 },
  { lat: 54.96, lng: 20.22 },
  { lat: 55.28, lng: 20.96 },
  { lat: 56.07, lng: 21.06 },
  { lat: 57.58, lng: 21.85 },
  { lat: 57.87, lng: 24.36 },
  { lat: 58.45, lng: 22.0 },
  { lat: 59.05, lng: 23.55 },
  { lat: 59.58, lng: 25.0 },
  { lat: 59.46, lng: 28.04 },
];

// ==================== BORDERING NON-PARTICIPATING COUNTRIES ====================

export const NON_PARTICIPATING_COUNTRIES: {
  id: string;
  name: string;
  labelPos: GeoPos;
  poly: GeoPos[];
}[] = [
  {
    id: 'germany',
    name: 'ГЕРМАНИЯ',
    labelPos: { lat: 52.0, lng: 12.2 },
    poly: [
      { lat: 54.45, lng: 14.2 },
      { lat: 53.9, lng: 14.22 },
      { lat: 52.6, lng: 14.58 },
      { lat: 50.85, lng: 14.82 },
      { lat: 50.3, lng: 12.1 },
      { lat: 48.75, lng: 13.8 },
      { lat: 47.6, lng: 10.2 },
      { lat: 53.8, lng: 8.6 },
      { lat: 54.8, lng: 9.5 },
    ],
  },
  {
    id: 'czechia',
    name: 'ЧЕХИЯ',
    labelPos: { lat: 49.85, lng: 15.3 },
    poly: [
      { lat: 50.85, lng: 14.82 },
      { lat: 49.95, lng: 17.5 },
      { lat: 49.55, lng: 18.85 },
      { lat: 48.62, lng: 16.95 },
      { lat: 48.75, lng: 13.8 },
      { lat: 50.3, lng: 12.1 },
    ],
  },
  {
    id: 'slovakia',
    name: 'СЛОВАКИЯ',
    labelPos: { lat: 48.7, lng: 19.6 },
    poly: [
      { lat: 49.55, lng: 18.85 },
      { lat: 49.45, lng: 20.5 },
      { lat: 49.08, lng: 22.85 },
      { lat: 48.4, lng: 22.15 },
      { lat: 47.8, lng: 18.7 },
      { lat: 48.0, lng: 17.15 },
      { lat: 48.62, lng: 16.95 },
    ],
  },
  {
    id: 'hungary',
    name: 'ВЕНГРИЯ',
    labelPos: { lat: 47.15, lng: 19.3 },
    poly: [
      { lat: 48.0, lng: 17.15 },
      { lat: 47.8, lng: 18.7 },
      { lat: 48.4, lng: 22.15 },
      { lat: 48.05, lng: 22.9 },
      { lat: 46.15, lng: 20.3 },
      { lat: 45.95, lng: 18.9 },
      { lat: 46.45, lng: 16.15 },
      { lat: 46.85, lng: 16.1 },
      { lat: 47.7, lng: 16.5 },
    ],
  },
  {
    id: 'romania',
    name: 'РУМЫНИЯ',
    labelPos: { lat: 45.85, lng: 24.8 },
    poly: [
      { lat: 48.05, lng: 22.9 },
      { lat: 47.9, lng: 25.0 },
      { lat: 48.4, lng: 26.6 },
      { lat: 46.5, lng: 28.15 },
      { lat: 45.45, lng: 28.2 },
      { lat: 45.2, lng: 29.68 },
      { lat: 44.88, lng: 29.62 },
      { lat: 44.17, lng: 28.66 },
      { lat: 43.75, lng: 28.58 },
      { lat: 44.12, lng: 27.3 },
      { lat: 43.72, lng: 24.9 },
      { lat: 44.55, lng: 22.5 },
      { lat: 46.15, lng: 20.3 },
    ],
  },
  {
    id: 'moldova',
    name: 'МОЛДОВА',
    labelPos: { lat: 47.15, lng: 28.35 },
    poly: [
      { lat: 48.4, lng: 26.6 },
      { lat: 47.9, lng: 28.9 },
      { lat: 46.4, lng: 29.0 },
      { lat: 45.45, lng: 28.2 },
      { lat: 46.5, lng: 28.15 },
    ],
  },
  {
    id: 'denmark',
    name: 'ДАНИЯ',
    labelPos: { lat: 55.9, lng: 10.1 },
    poly: [
      { lat: 54.8, lng: 9.5 },
      { lat: 55.6, lng: 8.1 },
      { lat: 57.1, lng: 8.6 },
      { lat: 57.7, lng: 10.6 },
      { lat: 56.1, lng: 12.6 },
      { lat: 55.0, lng: 12.2 },
      { lat: 54.6, lng: 11.4 },
    ],
  },
  {
    id: 'sweden',
    name: 'ШВЕЦИЯ',
    labelPos: { lat: 59.35, lng: 15.2 },
    poly: [
      { lat: 55.35, lng: 12.8 },
      { lat: 56.1, lng: 12.6 },
      { lat: 57.7, lng: 11.8 },
      { lat: 59.0, lng: 11.4 },
      { lat: 61.5, lng: 12.2 },
      { lat: 65.0, lng: 14.5 },
      { lat: 65.0, lng: 22.5 },
      { lat: 60.5, lng: 18.0 },
      { lat: 59.3, lng: 18.8 },
      { lat: 57.6, lng: 16.7 },
      { lat: 56.1, lng: 15.6 },
      { lat: 55.35, lng: 14.2 },
    ],
  },
  {
    id: 'norway',
    name: 'НОРВЕГИЯ',
    labelPos: { lat: 60.6, lng: 9.2 },
    poly: [
      { lat: 59.0, lng: 11.4 },
      { lat: 58.0, lng: 7.5 },
      { lat: 59.0, lng: 5.5 },
      { lat: 62.5, lng: 5.8 },
      { lat: 65.0, lng: 11.0 },
      { lat: 65.0, lng: 14.5 },
      { lat: 61.5, lng: 12.2 },
    ],
  },
  {
    id: 'switzerland',
    name: 'ШВЕЙЦАРИЯ',
    labelPos: { lat: 46.8, lng: 8.3 },
    poly: [
      { lat: 47.6, lng: 10.2 },
      { lat: 46.6, lng: 10.45 },
      { lat: 45.85, lng: 9.0 },
      { lat: 46.2, lng: 6.1 },
      { lat: 47.55, lng: 7.5 },
    ],
  },
  {
    id: 'austria',
    name: 'АВСТРИЯ',
    labelPos: { lat: 47.65, lng: 14.1 },
    poly: [
      { lat: 47.6, lng: 10.2 },
      { lat: 48.75, lng: 13.8 },
      { lat: 48.62, lng: 16.95 },
      { lat: 48.0, lng: 17.15 },
      { lat: 47.7, lng: 16.5 },
      { lat: 46.85, lng: 16.1 },
      { lat: 46.5, lng: 13.8 },
      { lat: 46.6, lng: 10.45 },
    ],
  },
  {
    id: 'slovenia',
    name: 'СЛОВЕНИЯ',
    labelPos: { lat: 46.15, lng: 14.8 },
    poly: [
      { lat: 46.85, lng: 16.1 },
      { lat: 46.45, lng: 16.15 },
      { lat: 45.45, lng: 15.2 },
      { lat: 45.55, lng: 13.7 },
      { lat: 46.5, lng: 13.8 },
    ],
  },
  {
    id: 'italy',
    name: 'ИТАЛИЯ',
    labelPos: { lat: 44.3, lng: 11.4 },
    poly: [
      { lat: 46.6, lng: 10.45 },
      { lat: 46.5, lng: 13.8 },
      { lat: 45.55, lng: 13.7 },
      { lat: 45.5, lng: 12.4 },
      { lat: 43.9, lng: 12.9 },
      { lat: 40.2, lng: 18.4 },
      { lat: 40.0, lng: 9.0 },
      { lat: 45.85, lng: 9.0 },
    ],
  },
  {
    id: 'croatia',
    name: 'ХОРВАТИЯ',
    labelPos: { lat: 45.45, lng: 16.8 },
    poly: [
      { lat: 46.45, lng: 16.15 },
      { lat: 45.95, lng: 18.9 },
      { lat: 45.15, lng: 19.2 },
      { lat: 45.1, lng: 16.5 },
      { lat: 44.2, lng: 16.2 },
      { lat: 42.5, lng: 18.5 },
      { lat: 44.1, lng: 15.2 },
      { lat: 45.45, lng: 13.6 },
      { lat: 45.45, lng: 15.2 },
    ],
  },
  {
    id: 'bosnia',
    name: 'БОСНИЯ',
    labelPos: { lat: 44.15, lng: 17.7 },
    poly: [
      { lat: 45.1, lng: 16.5 },
      { lat: 45.15, lng: 19.2 },
      { lat: 44.0, lng: 19.5 },
      { lat: 42.7, lng: 18.4 },
      { lat: 44.2, lng: 16.2 },
    ],
  },
  {
    id: 'serbia',
    name: 'СЕРБИЯ',
    labelPos: { lat: 44.25, lng: 20.9 },
    poly: [
      { lat: 46.15, lng: 20.3 },
      { lat: 44.55, lng: 22.5 },
      { lat: 42.3, lng: 22.35 },
      { lat: 42.2, lng: 20.3 },
      { lat: 43.1, lng: 19.6 },
      { lat: 44.0, lng: 19.5 },
      { lat: 45.15, lng: 19.2 },
      { lat: 45.95, lng: 18.9 },
    ],
  },
  {
    id: 'montenegro',
    name: 'ЧЕРНОГОРИЯ',
    labelPos: { lat: 42.75, lng: 19.25 },
    poly: [
      { lat: 43.1, lng: 19.6 },
      { lat: 42.2, lng: 20.3 },
      { lat: 41.85, lng: 19.35 },
      { lat: 42.5, lng: 18.5 },
      { lat: 42.7, lng: 18.4 },
    ],
  },
  {
    id: 'albania',
    name: 'АЛБАНИЯ',
    labelPos: { lat: 41.2, lng: 20.1 },
    poly: [
      { lat: 42.2, lng: 20.3 },
      { lat: 40.85, lng: 20.95 },
      { lat: 39.7, lng: 20.0 },
      { lat: 41.85, lng: 19.35 },
    ],
  },
  {
    id: 'north_macedonia',
    name: 'С. МАКЕДОНИЯ',
    labelPos: { lat: 41.6, lng: 21.7 },
    poly: [
      { lat: 42.3, lng: 22.35 },
      { lat: 41.35, lng: 22.95 },
      { lat: 40.85, lng: 20.95 },
      { lat: 42.2, lng: 20.3 },
    ],
  },
  {
    id: 'bulgaria',
    name: 'БОЛГАРИЯ',
    labelPos: { lat: 42.75, lng: 25.3 },
    poly: [
      { lat: 44.55, lng: 22.5 },
      { lat: 43.72, lng: 24.9 },
      { lat: 44.12, lng: 27.3 },
      { lat: 43.75, lng: 28.58 },
      { lat: 43.2, lng: 27.94 },
      { lat: 42.5, lng: 27.48 },
      { lat: 41.98, lng: 28.03 },
      { lat: 41.7, lng: 26.5 },
      { lat: 41.35, lng: 22.95 },
      { lat: 42.3, lng: 22.35 },
    ],
  },
  {
    id: 'greece',
    name: 'ГРЕЦИЯ',
    labelPos: { lat: 40.6, lng: 22.8 },
    poly: [
      { lat: 41.35, lng: 22.95 },
      { lat: 41.7, lng: 26.5 },
      { lat: 40.7, lng: 26.0 },
      { lat: 39.5, lng: 23.0 },
      { lat: 39.7, lng: 20.0 },
      { lat: 40.85, lng: 20.95 },
    ],
  },
  {
    id: 'turkey',
    name: 'ТУРЦИЯ',
    labelPos: { lat: 40.5, lng: 34.0 },
    poly: [
      { lat: 41.98, lng: 28.03 },
      { lat: 41.88, lng: 28.0 },
      { lat: 41.22, lng: 29.12 },
      { lat: 41.45, lng: 31.78 },
      { lat: 42.03, lng: 35.15 },
      { lat: 41.3, lng: 36.35 },
      { lat: 41.01, lng: 39.73 },
      { lat: 41.52, lng: 41.55 },
      { lat: 40.8, lng: 43.6 },
      { lat: 39.5, lng: 44.5 },
      { lat: 39.5, lng: 26.0 },
      { lat: 40.7, lng: 26.0 },
      { lat: 41.7, lng: 26.5 },
    ],
  },
  {
    id: 'finland',
    name: 'ФИНЛЯНДИЯ',
    labelPos: { lat: 61.3, lng: 26.0 },
    poly: [
      { lat: 60.15, lng: 28.4 },
      { lat: 61.5, lng: 30.2 },
      { lat: 64.5, lng: 30.0 },
      { lat: 64.5, lng: 22.0 },
      { lat: 60.5, lng: 21.2 },
      { lat: 59.82, lng: 22.9 },
      { lat: 60.15, lng: 24.9 },
      { lat: 60.45, lng: 26.8 },
    ],
  },
  {
    id: 'georgia',
    name: 'ГРУЗИЯ',
    labelPos: { lat: 42.15, lng: 43.5 },
    poly: [
      { lat: 43.39, lng: 40.0 },
      { lat: 42.8, lng: 43.2 },
      { lat: 42.5, lng: 46.2 },
      { lat: 41.3, lng: 46.5 },
      { lat: 41.2, lng: 45.3 },
      { lat: 41.2, lng: 43.5 },
      { lat: 41.52, lng: 41.55 },
      { lat: 41.65, lng: 41.63 },
      { lat: 42.15, lng: 41.66 },
      { lat: 43.0, lng: 41.02 },
    ],
  },
  {
    id: 'armenia',
    name: 'АРМЕНИЯ',
    labelPos: { lat: 40.4, lng: 44.7 },
    poly: [
      { lat: 41.2, lng: 43.5 },
      { lat: 41.2, lng: 45.3 },
      { lat: 39.5, lng: 46.2 },
      { lat: 40.0, lng: 43.6 },
    ],
  },
  {
    id: 'azerbaijan',
    name: 'АЗЕРБАЙДЖАН',
    labelPos: { lat: 40.7, lng: 47.4 },
    poly: [
      { lat: 42.5, lng: 46.2 },
      { lat: 41.8, lng: 48.6 },
      { lat: 39.5, lng: 49.5 },
      { lat: 39.5, lng: 46.2 },
      { lat: 41.2, lng: 45.3 },
      { lat: 41.3, lng: 46.5 },
    ],
  },
  {
    id: 'kazakhstan',
    name: 'КАЗАХСТАН',
    labelPos: { lat: 48.9, lng: 49.5 },
    poly: [
      { lat: 46.2, lng: 47.0 },
      { lat: 48.5, lng: 46.4 },
      { lat: 51.0, lng: 47.0 },
      { lat: 51.8, lng: 48.5 },
      { lat: 51.2, lng: 51.4 },
      { lat: 51.0, lng: 56.0 },
      { lat: 45.5, lng: 56.0 },
      { lat: 46.2, lng: 47.0 },
    ],
  },
];

export function getNonParticipatingCountryAt(lat: number, lng: number): string | null {
  for (const c of NON_PARTICIPATING_COUNTRIES) {
    if (pointInGeoPolygon(lat, lng, c.poly)) {
      return c.name[0] + c.name.slice(1).toLowerCase();
    }
  }
  return null;
}

export const THEATER_COUNTRIES: {
  code: Exclude<CountryCode, 'SEA' | 'OTHER'>;
  name: string;
  poly: GeoPos[];
  stroke: string;
}[] = [
  { code: 'PL', name: 'Польша', poly: POLY_POLAND, stroke: 'rgba(79, 70, 229, 0.72)' },
  { code: 'LT', name: 'Литва', poly: POLY_LITHUANIA, stroke: 'rgba(13, 148, 136, 0.72)' },
  { code: 'LV', name: 'Латвия', poly: POLY_LATVIA, stroke: 'rgba(13, 148, 136, 0.72)' },
  { code: 'EE', name: 'Эстония', poly: POLY_ESTONIA, stroke: 'rgba(13, 148, 136, 0.72)' },
  { code: 'BY', name: 'Беларусь', poly: POLY_BELARUS, stroke: 'rgba(22, 163, 74, 0.78)' },
  { code: 'UA', name: 'Украина', poly: POLY_UKRAINE, stroke: 'rgba(2, 132, 199, 0.85)' },
  { code: 'RU', name: 'Россия', poly: POLY_KALININGRAD, stroke: 'rgba(220, 38, 38, 0.78)' },
  { code: 'RU', name: 'Россия', poly: POLY_RUSSIA_WEST, stroke: 'rgba(220, 38, 38, 0.78)' },
];

export const COUNTRY_LABEL_ANCHORS: {
  name: string;
  lat: number;
  lng: number;
  color: string;
}[] = [
  { name: 'ПОЛЬША', lat: 52.85, lng: 19.2, color: '#6366F1' },
  { name: 'ЛИТВА', lat: 55.55, lng: 23.6, color: '#14B8A6' },
  { name: 'ЛАТВИЯ', lat: 57.15, lng: 26.0, color: '#14B8A6' },
  { name: 'ЭСТОНИЯ', lat: 58.9, lng: 25.3, color: '#14B8A6' },
  { name: 'БЕЛАРУСЬ', lat: 52.95, lng: 26.6, color: '#22C55E' },
  { name: 'УКРАИНА', lat: 48.7, lng: 30.8, color: '#38BDF8' },
  { name: 'РОССИЯ', lat: 54.0, lng: 41.2, color: '#F87171' },
];

export function getTerritoryAt(lat: number, lng: number): CountryCode {
  if (pointInGeoPolygon(lat, lng, POLY_UKRAINE)) return 'UA';
  if (pointInGeoPolygon(lat, lng, POLY_BELARUS)) return 'BY';
  if (pointInGeoPolygon(lat, lng, POLY_POLAND)) return 'PL';
  if (pointInGeoPolygon(lat, lng, POLY_LITHUANIA)) return 'LT';
  if (pointInGeoPolygon(lat, lng, POLY_LATVIA)) return 'LV';
  if (pointInGeoPolygon(lat, lng, POLY_ESTONIA)) return 'EE';
  if (
    pointInGeoPolygon(lat, lng, POLY_KALININGRAD) ||
    pointInGeoPolygon(lat, lng, POLY_RUSSIA_WEST)
  ) {
    return 'RU';
  }
  if (
    pointInGeoPolygon(lat, lng, POLY_BLACK_SEA) ||
    pointInGeoPolygon(lat, lng, POLY_AZOV_SEA) ||
    pointInGeoPolygon(lat, lng, POLY_BALTIC_SEA)
  ) {
    return 'SEA';
  }
  return 'OTHER';
}

export function getCountryLabel(code: CountryCode): string {
  switch (code) {
    case 'PL':
      return 'Польша';
    case 'LT':
      return 'Литва';
    case 'LV':
      return 'Латвия';
    case 'EE':
      return 'Эстония';
    case 'BY':
      return 'Беларусь';
    case 'UA':
      return 'Украина';
    case 'RU':
      return 'Россия';
    case 'SEA':
      return 'Акватория моря';
    default:
      return 'Соседний сектор';
  }
}

export function isTerritoryBuildableForFaction(
  territory: CountryCode,
  faction: Faction,
  isSandbox: boolean
): boolean {
  if (territory === 'SEA' || territory === 'OTHER') return false;
  if (isSandbox) return true;
  if (faction === 'UA') {
    return territory === 'UA' || territory === 'PL' || territory === 'LT' || territory === 'LV' || territory === 'EE';
  }
  return territory === 'RU' || territory === 'BY';
}

// ==================== HIGHLIGHTED IMPORTANT CITIES ====================

export const IMPORTANT_CITIES: CityMarkerInfo[] = [
  // Польша
  { id: 'warsaw', name: 'Варшава', country: 'PL', role: 'Столица · Узел ПВО', priority: 1, lat: 52.2297, lng: 21.0122 },
  { id: 'krakow', name: 'Краков', country: 'PL', role: 'Южный хаб', priority: 1, lat: 50.0647, lng: 19.945 },
  { id: 'gdansk', name: 'Гданьск', country: 'PL', role: 'Балтийский порт', priority: 1, lat: 54.352, lng: 18.6466 },
  { id: 'wroclaw', name: 'Вроцлав', country: 'PL', role: 'Западный узел', priority: 2, lat: 51.1079, lng: 17.0385 },
  { id: 'poznan', name: 'Познань', country: 'PL', role: 'Логистика', priority: 2, lat: 52.4064, lng: 16.9252 },
  { id: 'lublin', name: 'Люблин', country: 'PL', role: 'Восточный рубеж', priority: 2, lat: 51.2465, lng: 22.5684 },
  { id: 'rzeszow', name: 'Жешув', country: 'PL', role: 'Авиабаза снабжения', priority: 1, lat: 50.0412, lng: 21.9991 },
  { id: 'bialystok', name: 'Белосток', country: 'PL', role: 'Сувалкский коридор', priority: 2, lat: 53.1325, lng: 23.1688 },

  // Литва
  { id: 'vilnius', name: 'Вильнюс', country: 'LT', role: 'Столица', priority: 1, lat: 54.6872, lng: 25.2797 },
  { id: 'kaunas', name: 'Каунас', country: 'LT', role: 'Центр ПВО', priority: 2, lat: 54.8985, lng: 23.9036 },
  { id: 'klaipeda', name: 'Клайпеда', country: 'LT', role: 'Балтийский порт', priority: 2, lat: 55.7033, lng: 21.1443 },

  // Латвия
  { id: 'riga', name: 'Рига', country: 'LV', role: 'Столица · Порт', priority: 1, lat: 56.9496, lng: 24.1052 },
  { id: 'daugavpils', name: 'Даугавпилс', country: 'LV', role: 'Восточный узел', priority: 2, lat: 55.8747, lng: 26.5362 },

  // Эстония
  { id: 'tallinn', name: 'Таллин', country: 'EE', role: 'Столица · Порт', priority: 1, lat: 59.437, lng: 24.7536 },
  { id: 'tartu', name: 'Тарту', country: 'EE', role: 'Авиабаза', priority: 2, lat: 58.378, lng: 26.729 },
  { id: 'narva', name: 'Нарва', country: 'EE', role: 'Восточный рубеж', priority: 2, lat: 59.3772, lng: 28.1903 },

  // Беларусь
  { id: 'minsk', name: 'Минск', country: 'BY', role: 'Столица · Штаб ПВО', priority: 1, lat: 53.9006, lng: 27.559 },
  { id: 'brest', name: 'Брест', country: 'BY', role: 'Западный узел', priority: 2, lat: 52.0976, lng: 23.7341 },
  { id: 'grodno', name: 'Гродно', country: 'BY', role: 'Погрансектор', priority: 2, lat: 53.6694, lng: 23.8131 },
  { id: 'vitebsk', name: 'Витебск', country: 'BY', role: 'Северный узел', priority: 2, lat: 55.1848, lng: 30.2016 },
  { id: 'mogilev', name: 'Могилёв', country: 'BY', role: 'Промцентр', priority: 2, lat: 53.8945, lng: 30.3307 },
  { id: 'gomel', name: 'Гомель', country: 'BY', role: 'Южный узел', priority: 2, lat: 52.4412, lng: 30.9878 },

  // Украина
  { id: 'kyiv', name: 'Киев', country: 'UA', role: 'Столица · Центральный узел', priority: 1, lat: 50.4501, lng: 30.5234 },
  { id: 'lviv', name: 'Львов', country: 'UA', role: 'Западный хаб', priority: 1, lat: 49.8397, lng: 24.0297 },
  { id: 'odesa', name: 'Одесса', country: 'UA', role: 'Черноморский порт', priority: 1, lat: 46.4825, lng: 30.7233 },
  { id: 'dnipro', name: 'Днепр', country: 'UA', role: 'Промцентр', priority: 1, lat: 48.4647, lng: 35.0462 },
  { id: 'kharkiv', name: 'Харьков', country: 'UA', role: 'Восточный рубеж', priority: 1, lat: 49.9935, lng: 36.2304 },
  { id: 'poltava', name: 'Полтава', country: 'UA', role: 'Авиабаза', priority: 2, lat: 49.5883, lng: 34.5514 },
  { id: 'zaporizhzhia', name: 'Запорожье', country: 'UA', role: 'Энергоузел', priority: 2, lat: 47.8388, lng: 35.1396 },
  { id: 'mykolaiv', name: 'Николаев', country: 'UA', role: 'Южный узел', priority: 2, lat: 46.975, lng: 31.9946 },
  { id: 'donetsk', name: 'Донецк', country: 'UA', role: 'Промцентр', priority: 2, lat: 48.0159, lng: 37.8028 },
  { id: 'sevastopol', name: 'Севастополь', country: 'UA', role: 'Военно-морской узел', priority: 2, lat: 44.6166, lng: 33.5254 },
  { id: 'chernihiv', name: 'Чернигов', country: 'UA', role: 'Северный узел', priority: 2, lat: 51.4938, lng: 31.2893 },

  // Россия
  { id: 'moscow', name: 'Москва', country: 'RU', role: 'Столица · Главный эшелон ПВО', priority: 1, lat: 55.7558, lng: 37.6173 },
  { id: 'kaliningrad', name: 'Калининград', country: 'RU', role: 'Балтийский анклав', priority: 1, lat: 54.7104, lng: 20.4522 },
  { id: 'smolensk', name: 'Смоленск', country: 'RU', role: 'Западный узел', priority: 2, lat: 54.7818, lng: 32.0401 },
  { id: 'bryansk', name: 'Брянск', country: 'RU', role: 'Западный узел', priority: 2, lat: 53.2435, lng: 34.3635 },
  { id: 'kursk', name: 'Курск', country: 'RU', role: 'Погрансектор', priority: 2, lat: 51.7373, lng: 36.1873 },
  { id: 'belgorod', name: 'Белгород', country: 'RU', role: 'Приграничный рубеж', priority: 2, lat: 50.5997, lng: 36.5983 },
  { id: 'voronezh', name: 'Воронеж', country: 'RU', role: 'Авиабаза', priority: 1, lat: 51.672, lng: 39.1843 },
  { id: 'rostov', name: 'Ростов-на-Дону', country: 'RU', role: 'Южный штаб', priority: 1, lat: 47.2357, lng: 39.7015 },
  { id: 'volgograd', name: 'Волгоград', country: 'RU', role: 'Волжский узел', priority: 1, lat: 48.708, lng: 44.5133 },
  { id: 'krasnodar', name: 'Краснодар', country: 'RU', role: 'Кубанский хаб', priority: 1, lat: 45.0355, lng: 38.9753 },
  { id: 'sochi', name: 'Сочи', country: 'RU', role: 'Черноморский рубеж', priority: 2, lat: 43.6028, lng: 39.7342 },
  { id: 'stpetersburg', name: 'Санкт-Петербург', country: 'RU', role: 'Северная столица · Порт', priority: 1, lat: 59.9343, lng: 30.3351 },
  { id: 'pskov', name: 'Псков', country: 'RU', role: 'Северо-Западный узел', priority: 2, lat: 57.8194, lng: 28.3318 },
  { id: 'novgorod', name: 'Великий Новгород', country: 'RU', role: 'Исторический центр', priority: 2, lat: 58.5213, lng: 31.2755 },
];

// ==================== FAST 60FPS ELEVATION & RADAR OCCLUSION ====================

function gaussianRidge(
  lat: number,
  lng: number,
  cLat: number,
  cLng: number,
  rLat: number,
  rLng: number,
  peakM: number
): number {
  const dLat = (lat - cLat) / rLat;
  const dLng = (lng - cLng) / rLng;
  const d2 = dLat * dLat + dLng * dLng;
  if (d2 > 5.5) return 0;
  return peakM * Math.exp(-d2);
}

function hash2D(ix: number, iy: number): number {
  const n = Math.sin(ix * 127.1 + iy * 311.7 + 42.0) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2D(ix, iy);
  const b = hash2D(ix + 1, iy);
  const c = hash2D(ix, iy + 1);
  const d = hash2D(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

export function getElevationAt(lat: number, lng: number): number {
  if (getTerritoryAt(lat, lng) === 'SEA') return 0;

  // Multi-octave rolling relief (50m..240m)
  const n1 = valueNoise(lng * 1.45, lat * 1.9);
  const n2 = valueNoise(lng * 3.1, lat * 4.0);
  let h = 45 + Math.pow(n1 * 0.7 + n2 * 0.3, 1.45) * 195;

  // Carpathians (S Poland / SW Ukraine)
  h += gaussianRidge(lat, lng, 48.7, 23.0, 1.0, 2.2, 820);
  h += gaussianRidge(lat, lng, 49.3, 20.1, 0.7, 1.5, 760);

  // Crimean Mountains
  h += gaussianRidge(lat, lng, 44.68, 34.4, 0.3, 0.9, 640);

  // Caucasus Mountains (Sochi / Krasnodar south)
  h += gaussianRidge(lat, lng, 43.4, 42.2, 0.9, 3.8, 1750);

  // Central Russian & Podolian Uplands
  h += gaussianRidge(lat, lng, 51.7, 36.8, 1.8, 2.5, 115);
  h += gaussianRidge(lat, lng, 49.2, 27.6, 1.1, 2.0, 120);
  h += gaussianRidge(lat, lng, 57.2, 33.2, 1.2, 1.8, 110);

  return h;
}

export function getEffectiveRadarRangeKm(
  baseRangeKm: number,
  targetRcsM2: number
): number {
  if (targetRcsM2 <= 0.0001) return 0;
  return baseRangeKm * Math.pow(targetRcsM2, 0.25);
}

export function castRadarRayGeo(
  origin: GeoPos,
  mastHeightM: number,
  dirX: number,
  dirY: number,
  maxRangeKm: number,
  targetAltitudeM: number,
  stepKm = 6
): GeoPos {
  const radarAsl = getElevationAt(origin.lat, origin.lng) + mastHeightM;
  let maxSlopeAngle = -999999;
  let currentDistKm = stepKm;

  while (currentDistKm <= maxRangeKm) {
    const sample = moveGeoByKm(origin, dirX, dirY, currentDistKm);
    const terrainH = getElevationAt(sample.lat, sample.lng);
    const terrainAngle = (terrainH - radarAsl) / (currentDistKm * 1000);
    if (terrainAngle > maxSlopeAngle) {
      maxSlopeAngle = terrainAngle;
    }

    const targetAngle = (targetAltitudeM - radarAsl) / (currentDistKm * 1000);
    if (targetAngle < maxSlopeAngle) {
      return sample;
    }
    currentDistKm += stepKm;
  }

  return moveGeoByKm(origin, dirX, dirY, maxRangeKm);
}

export function buildRadarPolygonGeo(
  lat: number,
  lng: number,
  baseRangeKm: number,
  scanAltitudeM: number,
  rayCount = 128
): GeoPos[] {
  const pts: GeoPos[] = [];
  const stepAng = (Math.PI * 2) / rayCount;
  const origin = { lat, lng };

  // At 120m echelon, disable terrain relief occlusion, altitude cap, and radius reduction
  if (scanAltitudeM <= 300) {
    for (let i = 0; i < rayCount; i++) {
      const ang = i * stepAng;
      pts.push(moveGeoByKm(origin, Math.cos(ang), Math.sin(ang), baseRangeKm));
    }
    return pts;
  }

  for (let i = 0; i < rayCount; i++) {
    const ang = i * stepAng;
    pts.push(
      castRadarRayGeo(
        origin,
        25,
        Math.cos(ang),
        Math.sin(ang),
        baseRangeKm,
        scanAltitudeM,
        7
      )
    );
  }
  return pts;
}
