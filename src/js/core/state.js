/**
 * Centralized simulation, scene, lifecycle, and economy state container.
 */
(function (Aqua) {
  'use strict';

  const isMobileDevice = typeof window !== 'undefined' && (
    (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
    window.innerWidth <= 860 ||
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '')
  );

  const sim = {
    speed: 1,
    simMinutes: 8 * 60,
    day: 1,

    temp: 25.6,
    ph: 7.22,
    nh3: 0.0,
    no2: 0.0,
    no3: 5.0,
    doLevel: 8.1,
    algae: 4.0,
    filterDirt: 5.0,
    bacteria: 92.0,
    salt: 0.0,
    co2Level: 18.0,

    meds: {
      methyleneBlue: 0,
      antibiotic: 0
    },

    equip: {
      heaterOn: true,
      targetTemp: 26.0,
      heaterActive: false,
      filterOn: true,
      oxygenOn: true,
      co2On: true,
      tankLightOn: true,
      autoDayNight: false,
      realTimeLight: false,
      lightMode: 'day',
      lightColorMode: 'natural',
      lightCustomColor: '#e6fbff',
      lightIntensity: 100
    },

    panelOpen: typeof window !== 'undefined' ? (window.innerWidth >= 1200 && window.innerHeight >= 640) : true,
    zenMode: false,
    lifeCollapsed: typeof window !== 'undefined' ? (window.innerWidth < 1200 || window.innerHeight < 640) : false,
    telemetryCollapsed: typeof window !== 'undefined' ? (window.innerWidth < 1200 || window.innerHeight < 640) : false,
    autoMaintain: true,
    setupMode: false,
    sculptMode: 'none',
    careTool: 'none',
    foodType: 'floating',
    showcaseMode: false,
    showcaseTimer: 0,
    showcaseAngle: 0,
    pointerFollowOn: true,
    graphics: {
      quality: isMobileDevice ? 'low' : 'high',
      shadows: !isMobileDevice
    },
    currentSaveSlot: 1,
    stats: {
      totalBorn: 0,
      totalEarnedCoins: 0,
      totalFeedings: 0,
      totalWaterChanges: 0,
      lineageLog: []
    },
    setup: {
      preset: 'natural',
      tankSize: 'standard',
      tankFrame: 'black',
      substrate: 'sand',
      backdrop: 'none',
      roomTheme: 'living_room',
      weather: 'clear'
    },
    sleepTimerSec: 0,
    achievements: [],
    viewMode: 'overview',
    followedFish: null,
    nextFishId: 1,

    history: { temp: [], nh3: [], no3: [] },
    historyTimer: 0,
    uiSyncTimer: 0,
    activeAlerts: [],
    logs: []
  };

  const runtime = {
    scene: null,
    camera: null,
    renderer: null,
    controls: null,
    clock: null,
    container: null,

    ambientLight: null,
    hemiLight: null,
    sunLight: null,
    rimLight: null,
    nightGlowLight: null,

    waterMesh: null,
    waterBaseY: [],
    causticsTexture: null,
    causticsMesh: null,
    godRaysGroup: null,
    godRaysMat: null,
    planktonPoints: null,
    planktonGeo: null,
    wastePoints: null,
    wasteGeo: null,

    algaeGlassMeshes: [],
    heaterLedMat: null,
    heaterCoilMat: null,
    filterLedMat: null,
    filterStreamMesh: null,
    ledBarMat: null,
    tankSpotLights: [],
    tankFillLight: null,
    tankLightBeams: [],

    fishes: [],
    fishPickMeshes: [],
    cleanupCrew: [],
    seaweeds: [],
    corals: [],
    bubbles: [],
    co2Bubbles: [],
    pearlBubbles: [],
    foodPellets: [],
    waterRipples: [],
    actionBubbles: [],
    airStonePos: null,
    co2DiffuserPos: null,
    obstacles: [],
    shelters: [],

    roomGroup: null,
    roomLampLight: null,
    roomLampShadeMat: null,
    roomWallMat: null,

    tankObjectsGroup: null,
    tankStructureGroup: null,
    sandGroup: null,
    toolCursorMesh: null,
    sandMesh: null,
    sandBlock: null,
    sandHeights: null,
    pebblesMesh: null,
    pebbleSpecs: [],
    backdropMesh: null,
    pointerTarget: null,
    pointerActive: false,
    propItems: [],
    equipmentItems: {},
    setupPickMeshes: [],
    selectedSetupItem: null,
    selectionGizmo: null,

    cameraTransition: {
      active: false,
      targetPos: null,
      targetLook: null,
      speed: 4.5
    },

    speciesAssetCache: {},
    sharedScaleMaps: null
  };

  function addLog(text, type = 'info') {
    const hh = String(Math.floor(sim.simMinutes / 60)).padStart(2, '0');
    const mm = String(Math.floor(sim.simMinutes % 60)).padStart(2, '0');
    sim.logs.unshift({ time: `N${sim.day} ${hh}:${mm}`, text, type });
    if (sim.logs.length > 40) sim.logs.pop();

    const logEl = document.getElementById('activity-log');
    if (!logEl) return;
    logEl.innerHTML = sim.logs.map((l) => {
      const color =
        l.type === 'danger' ? 'text-rose-300' :
        l.type === 'warn' ? 'text-amber-300' :
        l.type === 'good' ? 'text-emerald-300' : 'text-slate-300';
      return `<div class="border-b border-white/5 pb-1"><span class="text-slate-500 t-mono mr-1.5">[${l.time}]</span><span class="${color}">${l.text}</span></div>`;
    }).join('');
  }

  Aqua.State = { sim, runtime, isMobileDevice, addLog };
})(window.Aqua = window.Aqua || {});
