import { geoDistKm } from './geoTheater';
import { GeoPos } from './types';

const routeCache = new Map<string, GeoPos[]>();
const pendingRequests = new Map<string, Promise<GeoPos[]>>();

function makeRouteKey(a: GeoPos, b: GeoPos): string {
  return `${a.lat.toFixed(3)},${a.lng.toFixed(3)}->${b.lat.toFixed(3)},${b.lng.toFixed(3)}`;
}

function downsamplePath(points: GeoPos[], maxPoints = 110): GeoPos[] {
  if (points.length <= maxPoints) return points;
  const result: GeoPos[] = [points[0]];
  const step = (points.length - 1) / (maxPoints - 1);
  for (let i = 1; i < maxPoints - 1; i++) {
    result.push(points[Math.round(i * step)]);
  }
  result.push(points[points.length - 1]);
  return result;
}

function buildFallbackPath(origin: GeoPos, destination: GeoPos): GeoPos[] {
  const dist = geoDistKm(origin, destination);
  const steps = Math.max(4, Math.min(20, Math.ceil(dist / 15)));
  const pts: GeoPos[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    pts.push({
      lat: origin.lat + (destination.lat - origin.lat) * t,
      lng: origin.lng + (destination.lng - origin.lng) * t,
    });
  }
  return pts;
}

export function getCachedRoadRoute(
  origin: GeoPos,
  destination: GeoPos
): GeoPos[] | null {
  const key = makeRouteKey(origin, destination);
  const cached = routeCache.get(key);
  return cached && cached.length >= 2 ? cached : null;
}

/**
 * Computes a driving route along actual Google Maps roads using the modern
 * Routes library (`google.maps.routes.Route.computeRoutes`).
 */
export async function computeRoadRoute(
  origin: GeoPos,
  destination: GeoPos
): Promise<GeoPos[]> {
  const key = makeRouteKey(origin, destination);
  const cached = routeCache.get(key);
  if (cached && cached.length >= 2) {
    return cached;
  }

  const inflight = pendingRequests.get(key);
  if (inflight) {
    return inflight;
  }

  const task = (async (): Promise<GeoPos[]> => {
    try {
      if (typeof google === 'undefined' || !google.maps?.importLibrary) {
        return buildFallbackPath(origin, destination);
      }

      const routesLib = (await google.maps.importLibrary(
        'routes'
      )) as google.maps.RoutesLibrary;

      const { routes } = await routesLib.Route.computeRoutes({
        origin: { lat: origin.lat, lng: origin.lng },
        destination: { lat: destination.lat, lng: destination.lng },
        travelMode: google.maps.TravelMode.DRIVING,
        fields: ['path'],
        internalUsageAttributionIds: ['gmp_mcp_codeassist_v1_aistudio'],
      });

      const primary = routes?.[0];
      const rawPath = primary?.path;
      if (rawPath && rawPath.length >= 2) {
        const extracted: GeoPos[] = rawPath.map((pt) => {
          const lat =
            typeof (pt as unknown as { lat: () => number }).lat === 'function'
              ? (pt as unknown as { lat: () => number }).lat()
              : (pt as unknown as { lat: number }).lat;
          const lng =
            typeof (pt as unknown as { lng: () => number }).lng === 'function'
              ? (pt as unknown as { lng: () => number }).lng()
              : (pt as unknown as { lng: number }).lng;
          return { lat, lng };
        });

        // Ensure exact start & end connection to the building coordinates
        const path: GeoPos[] = [
          { lat: origin.lat, lng: origin.lng },
          ...downsamplePath(extracted, 110),
          { lat: destination.lat, lng: destination.lng },
        ];
        routeCache.set(key, path);
        return path;
      }
    } catch (err) {
      const msg = String(err ?? '');
      if (
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('OVER_QUERY_LIMIT')
      ) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
    } finally {
      pendingRequests.delete(key);
    }

    const fallback = buildFallbackPath(origin, destination);
    return fallback;
  })();

  pendingRequests.set(key, task);
  return task;
}
