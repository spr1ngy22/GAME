/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { APIProvider } from '@vis.gl/react-google-maps';
import { useCallback, useEffect, useRef, useState } from 'react';
import { RtsEndModal, RtsPauseModal, SettingsModal } from './components/RtsModals';
import { TacticalGoogleMap } from './components/TacticalGoogleMap';
import { TacticalHud } from './components/TacticalHud';
import { TitleScreen } from './components/TitleScreen';
import { tacticalAudio } from './game/audio';
import { RtsEngine } from './game/rtsEngine';
import {
  BuildTool,
  DroneType,
  Faction,
  GameMode,
  GeoPos,
  HelicopterType,
  HudSnapshot,
  JetType,
  MapStyleMode,
  MissileType,
  MobileAaType,
  RadarType,
  SamType,
} from './game/types';

const MAPS_API_KEY =
  import.meta.env.VITE_GOOGLE_MAPS_API_KEY ||
  (process.env.GOOGLE_MAPS_API_KEY as string) ||
  '';

const INITIAL_HUD: HudSnapshot = {
  phase: 'TITLE_MENU',
  playerFaction: 'UA',
  gameMode: 'PVE',
  sandboxFaction: 'UA',
  budget: 6500,
  ammo: 600,
  stingerReserve: 6,
  iglaReserve: 0,
  energyNet: 25,
  energyGenerated: 50,
  energyConsumed: 25,
  timeScale: 1,
  fogOfWarEnabled: true,
  scanAltitudeM: 120,
  activeTool: 'SELECT',
  pendingWaypointsCount: 0,
  selectedJetType: 'F_16',
  selectedHelicopterType: 'MI_24',
  selectedSamType: 'PATRIOT',
  selectedRadarType: 'PATRIOT_RADAR',
  selectedMaaType: 'GEPARD',
  pendingStrikeMissile: null,
  selectedJet: null,
  selectedHelicopter: null,
  selectedRadar: null,
  selectedSam: null,
  selectedHimars: null,
  selectedMaa: null,
  selectedDeployPost: null,
  selectedAirstrip: null,
  selectedDroneFactory: null,
  selectedDroneTruck: null,
  playerBuildingsCount: 0,
  enemyBuildingsVisibleCount: 0,
  enemyTotalCoreBuildings: 0,
  dronesInAir: 0,
  jetsInAir: 0,
  helicoptersInAir: 0,
  matchElapsedSec: 0,
  dronesIntercepted: 0,
  enemyTargetsDestroyed: 0,
  statusToast: null,
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<RtsEngine | null>(null);
  const cameraSeqRef = useRef(0);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [selectedFaction, setSelectedFaction] = useState<Faction>('UA');
  const [selectedMode, setSelectedMode] = useState<GameMode>('PVE');
  const [isMuted, setIsMuted] = useState<boolean>(() => tacticalAudio.isMuted());
  const [audioVolume, setAudioVolume] = useState<number>(() => tacticalAudio.getVolume());
  const [showSettings, setShowSettings] = useState(false);
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  const [mapTypeId, setMapTypeId] = useState<MapStyleMode>('roadmap');
  const [showControlsHint, setShowControlsHint] = useState(false);
  const [cameraTarget, setCameraTarget] = useState<{
    center: GeoPos;
    zoom?: number;
    seq: number;
  } | null>(null);

  useEffect(() => {
    const onQuotaExceeded = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new RtsEngine(
      canvas,
      (snapshot) => {
        setHud(snapshot);
      },
      (center, zoom) => {
        cameraSeqRef.current += 1;
        setCameraTarget({ center, zoom, seq: cameraSeqRef.current });
      }
    );
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const handleStart = useCallback(() => {
    engineRef.current?.startMatch(selectedFaction, selectedMode);
  }, [selectedFaction, selectedMode]);

  const handleTogglePause = useCallback(() => {
    engineRef.current?.togglePause();
  }, []);

  const handleReturnToTitle = useCallback(() => {
    engineRef.current?.returnToTitle();
  }, []);

  const handleSelectTool = useCallback((tool: BuildTool) => {
    engineRef.current?.setTool(tool);
  }, []);

  const handleSetTimeScale = useCallback((scale: number) => {
    engineRef.current?.setTimeScale(scale);
  }, []);

  const handleToggleFog = useCallback(() => {
    engineRef.current?.toggleFogOfWar();
  }, []);

  const handleSetScanAlt = useCallback((altM: number) => {
    engineRef.current?.setScanAltitude(altM);
  }, []);

  const handleToggleRadar = useCallback(() => {
    engineRef.current?.toggleSelectedRadar();
  }, []);

  const handleToggleRadarDeployment = useCallback(() => {
    engineRef.current?.toggleSelectedRadarDeployment();
  }, []);

  const handleToggleAfterburner = useCallback(() => {
    engineRef.current?.toggleJetAfterburner();
  }, []);

  const handleFireMissile = useCallback((antiRad: boolean) => {
    engineRef.current?.fireJetMissile(antiRad);
  }, []);

  const handleRedirectMissiles = useCallback(() => {
    engineRef.current?.redirectMissiles();
  }, []);

  const handleDeployFlares = useCallback(() => {
    engineRef.current?.deployJetFlares();
  }, []);

  const handleToggleMute = useCallback(() => {
    setIsMuted(tacticalAudio.toggleMute());
  }, []);

  const handleChangeVolume = useCallback((vol: number) => {
    const clamped = tacticalAudio.setVolume(vol);
    setAudioVolume(clamped);
    if (clamped > 0 && tacticalAudio.isMuted()) {
      setIsMuted(tacticalAudio.setMuted(false));
    } else if (clamped === 0 && !tacticalAudio.isMuted()) {
      setIsMuted(tacticalAudio.setMuted(true));
    }
  }, []);

  const handleToggleControlsHint = useCallback(() => {
    setShowControlsHint((prev) => !prev);
  }, []);

  const handleToggleSandboxFaction = useCallback(() => {
    engineRef.current?.toggleSandboxFaction();
  }, []);

  const handleCloseBuilding = useCallback(() => {
    engineRef.current?.clearBuildingSelection();
  }, []);

  const handleSelectAirstripDroneType = useCallback((type: DroneType | null) => {
    engineRef.current?.selectAirstripDroneType(type);
  }, []);

  const handleSelectTruckDroneType = useCallback((type: DroneType | null) => {
    engineRef.current?.selectTruckDroneType(type);
  }, []);

  const handleConfirmDroneLaunch = useCallback(() => {
    engineRef.current?.confirmDroneLaunch();
  }, []);

  const handleCancelDroneLaunch = useCallback(() => {
    engineRef.current?.cancelDroneLaunch();
  }, []);

  const handleOrderDroneProduction = useCallback((type: DroneType) => {
    engineRef.current?.orderDroneProduction(type);
  }, []);

  const handleSetJetSubtype = useCallback((type: JetType) => {
    engineRef.current?.setJetSubtype(type);
  }, []);

  const handleSetHelicopterSubtype = useCallback((type: HelicopterType) => {
    engineRef.current?.setHelicopterSubtype(type);
  }, []);

  const handleSetSamSubtype = useCallback((type: SamType) => {
    engineRef.current?.setSamSubtype(type);
  }, []);

  const handleSetRadarSubtype = useCallback((type: RadarType) => {
    engineRef.current?.setRadarSubtype(type);
  }, []);

  const handleSetMaaSubtype = useCallback((type: MobileAaType) => {
    engineRef.current?.setMaaSubtype(type);
  }, []);

  const handleDeployUnitFromPost = useCallback(
    (category: 'MAA' | 'HIMARS' | 'SAM' | 'RADAR' | 'JET' | 'HELI', subType: string) => {
      engineRef.current?.deployUnitFromPost(category, subType);
    },
    []
  );

  const handleArmStrikeMissile = useCallback((type: MissileType) => {
    engineRef.current?.armStrikeMissile(type);
  }, []);

  const handleToggleHimarsMode = useCallback(() => {
    engineRef.current?.toggleHimarsMode();
  }, []);

  const handleFireHelicopterWeapon = useCallback(() => {
    engineRef.current?.fireHelicopterWeapon();
  }, []);

  const handleProduceManpadsBatch = useCallback((type: 'STINGER' | 'IGLA') => {
    engineRef.current?.produceManpadsBatch(type);
  }, []);

  const handleOrderAirstripOrdnance = useCallback((type: MissileType) => {
    engineRef.current?.orderAirstripOrdnance(type);
  }, []);

  const handleSetJetAam = useCallback((type: MissileType) => {
    engineRef.current?.setJetSelectedAam(type);
  }, []);

  const handleSetJetGroundWeapon = useCallback((type: MissileType) => {
    engineRef.current?.setJetSelectedGroundWeapon(type);
  }, []);

  const handleSetHelicopterGroundWeapon = useCallback((type: MissileType) => {
    engineRef.current?.setHelicopterSelectedGroundWeapon(type);
  }, []);

  const handleFireJetGroundWeapon = useCallback(() => {
    engineRef.current?.fireJetGroundWeapon();
  }, []);

  const handleFireHelicopterRockets = useCallback(() => {
    engineRef.current?.fireHelicopterRockets();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;
      const phase = engine.getPhase();

      if (e.code === 'KeyM') {
        handleToggleMute();
        return;
      }

      if (phase === 'TITLE_MENU') {
        if (e.code === 'Enter') {
          e.preventDefault();
          engine.startMatch(selectedFaction, selectedMode);
        }
        return;
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault();
        engine.togglePause();
        return;
      }

      if (phase !== 'PLAYING') {
        if ((phase === 'VICTORY' || phase === 'DEFEAT') && e.code === 'Enter') {
          e.preventDefault();
          engine.startMatch(selectedFaction, selectedMode);
        }
        return;
      }

      switch (e.code) {
        case 'KeyK':
          if (!e.repeat) {
            e.preventDefault();
            setShowControlsHint((prev) => !prev);
          }
          break;
        case 'Digit1':
          engine.setScanAltitude(120);
          break;
        case 'Digit2':
          engine.setScanAltitude(5000);
          break;
        case 'KeyR':
          engine.toggleSelectedRadar();
          break;
        case 'KeyV':
          engine.toggleFogOfWar();
          break;
        case 'KeyF':
          engine.toggleJetAfterburner();
          break;
        case 'KeyX':
          engine.deployJetFlares();
          break;
        case 'Space':
          e.preventDefault();
          engine.fireJetMissile(false);
          engine.fireHelicopterWeapon();
          break;
        case 'KeyH':
          engine.fireJetMissile(true);
          break;
        case 'KeyG':
          engine.fireJetGroundWeapon();
          engine.fireHelicopterRockets();
          break;
        case 'KeyT':
          engine.redirectMissiles();
          break;
        case 'KeyQ':
          engine.setTool('SELECT');
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleToggleMute, selectedFaction, selectedMode]);

  return (
    <APIProvider apiKey={MAPS_API_KEY} language="ru">
      <main className="relative w-screen h-screen overflow-hidden bg-[#070B10]">
        {quotaExceeded && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-950 hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
          </div>
        )}

        <TacticalGoogleMap
          canvasRef={canvasRef}
          engineRef={engineRef}
          mapTypeId={mapTypeId}
          phase={hud.phase}
          activeTool={hud.activeTool}
          isAirstripTargeting={Boolean(
            hud.selectedAirstrip?.selectedDroneType ||
              hud.selectedDroneTruck?.selectedDroneType ||
              hud.pendingStrikeMissile
          )}
          showCities={true}
          cameraTarget={cameraTarget}
        />

        {hud.phase === 'TITLE_MENU' && (
          <TitleScreen
            selectedFaction={selectedFaction}
            selectedMode={selectedMode}
            onSelectFaction={setSelectedFaction}
            onSelectMode={setSelectedMode}
            onStart={handleStart}
            onOpenSettings={() => setShowSettings(true)}
          />
        )}

        {(hud.phase === 'PLAYING' || hud.phase === 'PAUSED') && (
          <TacticalHud
            hud={hud}
            mapTypeId={mapTypeId}
            showControlsHint={showControlsHint}
            onSelectTool={handleSelectTool}
            onSetTimeScale={handleSetTimeScale}
            onToggleFog={handleToggleFog}
            onSetScanAlt={handleSetScanAlt}
            onToggleRadar={handleToggleRadar}
            onToggleAfterburner={handleToggleAfterburner}
            onFireMissile={handleFireMissile}
            onRedirectMissiles={handleRedirectMissiles}
            onDeployFlares={handleDeployFlares}
            onOpenSettings={() => setShowSettings(true)}
            onTogglePause={handleTogglePause}
            onChangeMapType={setMapTypeId}
            onToggleControlsHint={handleToggleControlsHint}
            onToggleSandboxFaction={handleToggleSandboxFaction}
            onCloseBuilding={handleCloseBuilding}
            onSelectAirstripDroneType={handleSelectAirstripDroneType}
            onSelectTruckDroneType={handleSelectTruckDroneType}
            onConfirmDroneLaunch={handleConfirmDroneLaunch}
            onCancelDroneLaunch={handleCancelDroneLaunch}
            onOrderDroneProduction={handleOrderDroneProduction}
            onSetJetSubtype={handleSetJetSubtype}
            onSetHelicopterSubtype={handleSetHelicopterSubtype}
            onSetSamSubtype={handleSetSamSubtype}
            onSetRadarSubtype={handleSetRadarSubtype}
            onSetMaaSubtype={handleSetMaaSubtype}
            onDeployUnitFromPost={handleDeployUnitFromPost}
            onArmStrikeMissile={handleArmStrikeMissile}
            onToggleHimarsMode={handleToggleHimarsMode}
            onFireHelicopterWeapon={handleFireHelicopterWeapon}
            onProduceManpadsBatch={handleProduceManpadsBatch}
            onOrderAirstripOrdnance={handleOrderAirstripOrdnance}
            onSetJetAam={handleSetJetAam}
            onSetJetGroundWeapon={handleSetJetGroundWeapon}
            onSetHelicopterGroundWeapon={handleSetHelicopterGroundWeapon}
            onFireJetGroundWeapon={handleFireJetGroundWeapon}
            onFireHelicopterRockets={handleFireHelicopterRockets}
            onToggleRadarDeployment={handleToggleRadarDeployment}
          />
        )}

        {hud.phase === 'PAUSED' && (
          <RtsPauseModal
            onResume={handleTogglePause}
            onOpenSettings={() => setShowSettings(true)}
            onRestart={handleStart}
            onReturnToTitle={handleReturnToTitle}
          />
        )}

        {showSettings && (
          <SettingsModal
            isMuted={isMuted}
            volume={audioVolume}
            onToggleMute={handleToggleMute}
            onChangeVolume={handleChangeVolume}
            onClose={() => setShowSettings(false)}
          />
        )}

        {(hud.phase === 'VICTORY' || hud.phase === 'DEFEAT') && (
          <RtsEndModal
            hud={hud}
            isVictory={hud.phase === 'VICTORY'}
            onPlayAgain={handleStart}
            onReturnToTitle={handleReturnToTitle}
          />
        )}
      </main>
    </APIProvider>
  );
}
