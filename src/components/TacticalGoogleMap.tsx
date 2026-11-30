import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  APILoadingStatus,
  Map as GoogleMap,
  useApiLoadingStatus,
  useMap,
} from '@vis.gl/react-google-maps';
import { IMPORTANT_CITIES } from '../game/geoTheater';
import { RtsEngine } from '../game/rtsEngine';
import {
  BuildTool,
  CityMarkerInfo,
  GamePhase,
  GeoPos,
  MapStyleMode,
} from '../game/types';

interface TacticalGoogleMapProps {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  engineRef: React.RefObject<RtsEngine | null>;
  mapTypeId: MapStyleMode;
  phase: GamePhase;
  activeTool: BuildTool;
  isAirstripTargeting: boolean;
  showCities: boolean;
  cameraTarget: { center: GeoPos; zoom?: number; seq: number } | null;
}

const COUNTRY_MARKER_THEME: Record<
  CityMarkerInfo['country'],
  { dot: string; ring: string; tag: string }
> = {
  UA: { dot: '#38BDF8', ring: '#0284C7', tag: 'UA' },
  RU: { dot: '#F87171', ring: '#DC2626', tag: 'RU' },
  BY: { dot: '#4ADE80', ring: '#16A34A', tag: 'BY' },
  PL: { dot: '#818CF8', ring: '#4F46E5', tag: 'PL' },
  LT: { dot: '#2DD4BF', ring: '#0D9488', tag: 'LT' },
  LV: { dot: '#2DD4BF', ring: '#0D9488', tag: 'LV' },
  EE: { dot: '#2DD4BF', ring: '#0D9488', tag: 'EE' },
};

/**
 * Clean Roadmap style:
 * - No terrain relief shading
 * - Hides all built-in Google Maps city, town, POI, road, and foreign country labels
 *   so only our 40 highlighted strategic cities & 7 theater countries are visible.
 */
const CLEAN_ROADMAP_STYLES: google.maps.MapTypeStyle[] = [
  {
    elementType: 'labels',
    stylers: [{ visibility: 'off' }],
  },
  {
    featureType: 'poi',
    stylers: [{ visibility: 'off' }],
  },
  {
    featureType: 'transit',
    stylers: [{ visibility: 'off' }],
  },
  {
    featureType: 'road.local',
    stylers: [{ visibility: 'off' }],
  },
  {
    featureType: 'road.arterial',
    elementType: 'geometry',
    stylers: [{ color: '#94a3b8' }, { weight: 0.9 }],
  },
  {
    featureType: 'road.highway',
    elementType: 'geometry',
    stylers: [{ color: '#64748b' }, { weight: 1.3 }],
  },
  {
    featureType: 'landscape.natural',
    elementType: 'geometry',
    stylers: [{ color: '#dce6df' }],
  },
  {
    featureType: 'water',
    elementType: 'geometry',
    stylers: [{ color: '#93c5fd' }],
  },
  {
    featureType: 'administrative.country',
    elementType: 'geometry.stroke',
    stylers: [{ visibility: 'on' }, { color: '#475569' }, { weight: 1.4 }],
  },
];

const THEATER_CAMERA_BOUNDS: google.maps.LatLngBoundsLiteral = {
  north: 63.5,
  south: 39.5,
  west: 7.5,
  east: 51.0,
};

const TacticalMapBridge: React.FC<{
  engineRef: React.RefObject<RtsEngine | null>;
  phase: GamePhase;
  activeTool: BuildTool;
  isAirstripTargeting: boolean;
  showCities: boolean;
  cameraTarget: { center: GeoPos; zoom?: number; seq: number } | null;
}> = ({
  engineRef,
  phase,
  activeTool,
  isAirstripTargeting,
  showCities,
  cameraTarget,
}) => {
  const map = useMap();
  const [markerPane, setMarkerPane] = useState<HTMLDivElement | null>(null);
  const cityNodeRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const showCitiesRef = useRef(showCities);
  const overlayRef = useRef<google.maps.OverlayView | null>(null);

  showCitiesRef.current = showCities;

  const updateCityPositions = (proj: google.maps.MapCanvasProjection | null) => {
    if (!proj) return;
    const placedBoxes: { x: number; y: number; w: number; h: number }[] = [];
    const CAPITAL_IDS = new Set([
      'warsaw',
      'vilnius',
      'riga',
      'tallinn',
      'minsk',
      'kyiv',
      'moscow',
      'kaliningrad',
    ]);

    // National capitals + Kaliningrad first, then priority 1, then priority 2
    const ordered = [...IMPORTANT_CITIES].sort((a, b) => {
      const aRank = CAPITAL_IDS.has(a.id) ? 0 : a.priority === 1 ? 1 : 2;
      const bRank = CAPITAL_IDS.has(b.id) ? 0 : b.priority === 1 ? 1 : 2;
      return aRank - bRank;
    });

    for (const city of ordered) {
      const el = cityNodeRefs.current[city.id];
      if (!el) continue;
      if (!showCitiesRef.current) {
        el.style.display = 'none';
        continue;
      }

      const pt = proj.fromLatLngToDivPixel(
        new google.maps.LatLng(city.lat, city.lng)
      );
      if (!pt) {
        el.style.display = 'none';
        continue;
      }

      const boxW = Math.max(82, city.name.length * 7.4 + 38);
      const boxH = 24;
      const box = { x: pt.x - 8, y: pt.y - 12, w: boxW, h: boxH };

      const isMustShow = CAPITAL_IDS.has(city.id);
      let collides = false;
      if (!isMustShow) {
        for (const other of placedBoxes) {
          const overlapX = box.x < other.x + other.w && box.x + box.w > other.x;
          const overlapY = box.y < other.y + other.h && box.y + box.h > other.y;
          if (overlapX && overlapY) {
            collides = true;
            break;
          }
        }
      }

      if (collides) {
        el.style.display = 'none';
      } else {
        placedBoxes.push(box);
        el.style.display = 'flex';
        el.style.transform = `translate3d(${Math.round(pt.x)}px, ${Math.round(pt.y)}px, 0) translate(-7px, -50%)`;
      }
    }
  };

  useEffect(() => {
    if (!map) return;

    let localPane: HTMLDivElement | null = null;

    class ProjectionAndCitiesOverlay extends google.maps.OverlayView {
      onAdd(): void {
        const panes = this.getPanes();
        if (panes?.overlayMouseTarget) {
          localPane = document.createElement('div');
          localPane.style.position = 'absolute';
          localPane.style.left = '0';
          localPane.style.top = '0';
          localPane.style.pointerEvents = 'none';
          panes.overlayMouseTarget.appendChild(localPane);
          setMarkerPane(localPane);
        }
        const proj = this.getProjection();
        if (proj) {
          engineRef.current?.setMapBindings(map, proj);
          updateCityPositions(proj);
        }
      }

      draw(): void {
        const proj = this.getProjection();
        if (proj) {
          engineRef.current?.setMapBindings(map, proj);
          updateCityPositions(proj);
        }
      }

      onRemove(): void {
        engineRef.current?.setMapBindings(null, null);
        if (localPane && localPane.parentNode) {
          localPane.parentNode.removeChild(localPane);
        }
        localPane = null;
        setMarkerPane(null);
      }
    }

    const overlay = new ProjectionAndCitiesOverlay();
    overlay.setMap(map);
    overlayRef.current = overlay;

    const boundsListener = map.addListener('bounds_changed', () => {
      const proj = overlay.getProjection();
      if (proj) {
        engineRef.current?.setProjection(proj);
        updateCityPositions(proj);
      }
    });

    const mouseMoveListener = map.addListener(
      'mousemove',
      (e: google.maps.MapMouseEvent) => {
        if (!e.latLng) return;
        engineRef.current?.handleMapMouseMove(e.latLng.lat(), e.latLng.lng());
      }
    );

    const clickListener = map.addListener(
      'click',
      (e: google.maps.MapMouseEvent) => {
        if (!e.latLng) return;
        const domEvent = e.domEvent as MouseEvent | undefined;
        engineRef.current?.handleMapClick(
          e.latLng.lat(),
          e.latLng.lng(),
          Boolean(domEvent?.shiftKey)
        );
      }
    );

    const dblClickListener = map.addListener(
      'dblclick',
      (e: google.maps.MapMouseEvent) => {
        if (!e.latLng) return;
        engineRef.current?.handleMapDoubleClick(e.latLng.lat(), e.latLng.lng());
      }
    );

    const rightClickListener = map.addListener(
      'rightclick',
      (e: google.maps.MapMouseEvent) => {
        if (!e.latLng) return;
        engineRef.current?.handleMapRightClick(e.latLng.lat(), e.latLng.lng());
      }
    );

    return () => {
      boundsListener.remove();
      mouseMoveListener.remove();
      clickListener.remove();
      dblClickListener.remove();
      rightClickListener.remove();
      overlay.setMap(null);
      overlayRef.current = null;
    };
  }, [map, engineRef]);

  useEffect(() => {
    const proj = overlayRef.current?.getProjection() ?? null;
    updateCityPositions(proj);
  }, [showCities]);

  useEffect(() => {
    if (!map) return;
    map.setOptions({
      draggableCursor:
        phase === 'PLAYING' && (activeTool !== 'SELECT' || isAirstripTargeting)
          ? 'crosshair'
          : null,
    });
  }, [map, phase, activeTool, isAirstripTargeting]);

  useEffect(() => {
    if (!map || !cameraTarget) return;
    map.panTo(cameraTarget.center);
    if (typeof cameraTarget.zoom === 'number') {
      map.setZoom(cameraTarget.zoom);
    }
  }, [map, cameraTarget]);

  if (!markerPane) return null;

  return createPortal(
    <>
      {IMPORTANT_CITIES.map((city) => {
        const theme = COUNTRY_MARKER_THEME[city.country];
        const isMajor = city.priority === 1;
        return (
          <div
            key={city.id}
            ref={(el) => {
              cityNodeRefs.current[city.id] = el;
            }}
            style={{ position: 'absolute', left: 0, top: 0 }}
            className={`items-center select-none pointer-events-none ${
              isMajor ? 'z-20' : 'z-10'
            }`}
          >
            <div
              className={`rounded-full shrink-0 ${
                isMajor ? 'w-3.5 h-3.5' : 'w-2.5 h-2.5'
              }`}
              style={{
                backgroundColor: theme.dot,
                border: '2px solid #090E14',
                boxShadow: `0 0 0 1.5px ${theme.ring}, 0 2px 6px rgba(0,0,0,0.65)`,
              }}
            />
            <div
              className={`ml-1.5 px-1.5 py-0.5 rounded-sm border text-[11px] leading-none font-semibold tracking-tight whitespace-nowrap shadow-md ${
                isMajor
                  ? 'bg-[#090E14]/90 border-[#334155] text-[#F8FAFC]'
                  : 'bg-[#090E14]/82 border-[#1E293B] text-[#E2E8F0]'
              }`}
            >
              <span
                className="font-mono text-[9px] mr-1 font-bold"
                style={{ color: theme.dot }}
              >
                {theme.tag}
              </span>
              {city.name}
            </div>
          </div>
        );
      })}
    </>,
    markerPane
  );
};

const THEATER_CAMERA_RESTRICTION: google.maps.MapRestriction = {
  latLngBounds: THEATER_CAMERA_BOUNDS,
  strictBounds: false,
};

export const TacticalGoogleMap: React.FC<TacticalGoogleMapProps> = ({
  canvasRef,
  engineRef,
  mapTypeId,
  phase,
  activeTool,
  isAirstripTargeting,
  showCities,
  cameraTarget,
}) => {
  const apiStatus = useApiLoadingStatus();
  const panOrigin = useRef<{ x: number; y: number } | null>(null);
  const downPos = useRef<{ x: number; y: number } | null>(null);

  // Arrow keys map panning
  useEffect(() => {
    const handleKeyPan = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      const map = engineRef.current?.getMapInstance();
      if (!map) return;
      const step = 80;
      if (e.key === 'ArrowLeft') {
        map.panBy(-step, 0);
      } else if (e.key === 'ArrowRight') {
        map.panBy(step, 0);
      } else if (e.key === 'ArrowUp') {
        map.panBy(0, -step);
      } else if (e.key === 'ArrowDown') {
        map.panBy(0, step);
      }
    };
    window.addEventListener('keydown', handleKeyPan);
    return () => window.removeEventListener('keydown', handleKeyPan);
  }, [engineRef]);

  const handleMouseDown = (e: React.MouseEvent) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (e.button === 0) {
      downPos.current = { x: e.clientX, y: e.clientY };
      if (activeTool === 'SELECT') {
        engineRef.current?.startBoxSelection(x, y);
      }
    } else if (e.button === 1) {
      // Middle mouse button drag to pan the map
      e.preventDefault();
      panOrigin.current = { x: e.clientX, y: e.clientY };
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // Middle mouse button panning
    if (panOrigin.current) {
      const dx = e.clientX - panOrigin.current.x;
      const dy = e.clientY - panOrigin.current.y;
      engineRef.current?.getMapInstance()?.panBy(-dx, -dy);
      panOrigin.current = { x: e.clientX, y: e.clientY };
      return;
    }

    // Box selection update
    if (downPos.current && activeTool === 'SELECT') {
      engineRef.current?.updateBoxSelection(x, y);
    }

    // Mouse geo tracking for overlays
    const geo = engineRef.current?.containerPixelToGeo(x, y);
    if (geo) {
      engineRef.current?.handleMapMouseMove(geo.lat, geo.lng);
    }
  };

  const handleMouseUp = (e: React.MouseEvent) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (e.button === 0) {
      if (downPos.current) {
        const dist = Math.hypot(
          e.clientX - downPos.current.x,
          e.clientY - downPos.current.y
        );
        downPos.current = null;

        if (dist < 6) {
          // Single click (unit/building selection or target point)
          const geo = engineRef.current?.containerPixelToGeo(x, y);
          if (geo) {
            engineRef.current?.handleMapClick(geo.lat, geo.lng, e.shiftKey);
          }
        } else if (activeTool === 'SELECT') {
          // Box selection complete
          engineRef.current?.endBoxSelection();
        }
      }
    } else if (e.button === 1) {
      panOrigin.current = null;
    }
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const geo = engineRef.current?.containerPixelToGeo(x, y);
    if (geo) {
      engineRef.current?.handleMapRightClick(geo.lat, geo.lng);
    }
  };

  const handleDoubleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const geo = engineRef.current?.containerPixelToGeo(x, y);
    if (geo) {
      engineRef.current?.handleMapDoubleClick(geo.lat, geo.lng);
    }
  };

  return (
    <div
      className="relative w-full h-full bg-[#090E14] select-none"
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onContextMenu={handleContextMenu}
      onDoubleClick={handleDoubleClick}
    >
      <GoogleMap
        mapTypeId={mapTypeId}
        styles={CLEAN_ROADMAP_STYLES}
        defaultCenter={{ lat: 52.3, lng: 28.5 }}
        defaultZoom={5}
        minZoom={5}
        maxZoom={11}
        restriction={THEATER_CAMERA_RESTRICTION}
        gestureHandling="none"
        disableDefaultUI={true}
        clickableIcons={false}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        style={{ width: '100%', height: '100%' }}
      >
        <TacticalMapBridge
          engineRef={engineRef}
          phase={phase}
          activeTool={activeTool}
          isAirstripTargeting={isAirstripTargeting}
          showCities={showCities}
          cameraTarget={cameraTarget}
        />
      </GoogleMap>

      {/* Synchronized 60fps RTS Tactical Canvas Layer */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none fixed inset-0 w-full h-full z-[5]"
      />

      {(apiStatus === APILoadingStatus.FAILED ||
        apiStatus === APILoadingStatus.AUTH_FAILURE) && (
        <div className="fixed inset-x-0 top-12 z-40 mx-auto max-w-lg px-4">
          <div className="bg-[#0B1219]/95 border border-[#EF4444]/60 rounded-md px-4 py-3 text-xs text-[#FCA5A5] shadow-xl">
            Не удалось загрузить слой Google Maps. Проверьте ключ API или ограничения домена.
          </div>
        </div>
      )}
    </div>
  );
};
