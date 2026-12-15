/**
 * LAVINA — 2D Pixel-Art Endless Downhill Snowboarding Game
 * Native 320x180 canvas, one-button controls (Space / Click / Touch),
 * procedural safe-spaced terrain & obstacles, backflip tricks, snow trail,
 * particle effects, parallax alpine layers, avalanche chase, and Web Audio 8-bit SFX.
 */
(function (global) {
  'use strict';

  // --- Virtual Pixel Resolution ---
  const WIDTH = 320;
  const HEIGHT = 180;

  // --- Physics & Gameplay Constants ---
  const BASE_SLOPE = Math.tan(17 * Math.PI / 180); // ~0.3057 (17 degrees downhill)
  const GRAVITY = 390;           // px/s^2
  const JUMP_IMPULSE = 166;      // px/s perpendicular-up from slope
  const RAMP_IMPULSE = 234;      // px/s off a ramp
  const RAMP_SUPER_IMPULSE = 264;// px/s when jumping off a ramp lip
  const START_SPEED = 108;       // px/s
  const MAX_SPEED = 212;         // px/s
  const FLIP_SPEED = -8.9;       // rad/s (~510 deg/s counter-clockwise backflip)
  const HOLD_SPIN_DELAY = 0.13;  // seconds after jump before holding triggers spin
  const COYOTE_TIME = 0.085;     // seconds grace after leaving ground
  const JUMP_BUFFER_TIME = 0.11; // seconds input buffer before landing

  // Landing angle thresholds (radians relative to local terrain slope)
  const CLEAN_LAND_RAD = 46 * Math.PI / 180;
  const ROUGH_LAND_RAD = 80 * Math.PI / 180;

  // Mid-air Grab definitions (4 Cardinal + 4 Diagonal Arrow Combinations!)
  const GRABS = {
    ArrowUp:       { id: 'indy',      name: 'INDY',       sprite: 'riderGrabIndy',      basePts: 150, tilt: -0.22, color: '#4ef2ff', isDiag: false },
    ArrowDown:     { id: 'method',    name: 'METHOD',     sprite: 'riderGrabMethod',    basePts: 180, tilt: 0.30,  color: '#ff70e0', isDiag: false },
    ArrowLeft:     { id: 'tail',      name: 'TAIL',       sprite: 'riderGrabTail',      basePts: 165, tilt: -0.34, color: '#a8ff3e', isDiag: false },
    ArrowRight:    { id: 'nose',      name: 'NOSE',       sprite: 'riderGrabNose',      basePts: 165, tilt: 0.34,  color: '#ffae42', isDiag: false },
    DiagUpRight:   { id: 'mute',      name: 'MUTE',       sprite: 'riderGrabMute',      basePts: 210, tilt: 0.24,  color: '#72f5b0', isDiag: true  },
    DiagUpLeft:    { id: 'stalefish', name: 'STALEFISH',  sprite: 'riderGrabStalefish', basePts: 210, tilt: -0.28, color: '#ff9068', isDiag: true  },
    DiagDownRight: { id: 'japan',     name: 'JAPAN',      sprite: 'riderGrabJapan',     basePts: 230, tilt: 0.38,  color: '#d18cff', isDiag: true  },
    DiagDownLeft:  { id: 'roastbeef', name: 'ROAST BEEF', sprite: 'riderGrabRoastbeef', basePts: 230, tilt: -0.36, color: '#ffe761', isDiag: true  }
  };
  const GRAB_MIN_HOLD = 0.12;       // seconds required to lock in grab (snappy for 3+ multi-grabs!)
  const GRAB_RELEASE_GRACE = 0.085; // seconds needed to un-tuck before landing cleanly
  const DIAG_RELEASE_GRACE = 0.095; // grace when releasing 1 of 2 diagonal arrow keys before landing
  const GRAB_SPIN_MULT = 1.18;      // tighter tuck speeds up backflip rotation (harder to time!)

  // Tony Hawk-style Press-Linked Combo & Stale Trick decay constants
  const MAX_COMBO_MULT = 10;        // max THPS combo multiplier (X1..X10!)
  const RECENT_TRICK_WINDOW = 3;    // number of recent tricks checked for repetition decay

  // Beer Mug temporary spin-speed buff (+30% faster backflips for limited time!)
  const BEER_SPIN_DURATION = 7.5;   // seconds
  const BEER_SPIN_MULT = 1.30;      // +30% flip rotation speed

  // Nosepress & Tailpress (THPS Manual/Butter to link combos!)
  const PRESS_WINDOW = 0.15;             // strict 0.15s window after clean landing to bridge combo into press
  const PRESS_RELEASE_GRACE = 0.12;      // brief 0.12s window after releasing press to ollie into next trick or bank
  const PRESS_JUMP_MULT = 0.89;          // ~21% lower jump height (0.89^2 ≈ 0.79) out of press
  const PRESS_JUMP_PENALTY_GRACE = 0.18; // brief recovery so releasing 1 frame before jump still has lower pop
  const PRESS_PTS_PER_SEC = 160;         // continuous style points/sec into Combo Bank while holding press

  // LocalStorage keys
  const HIGHSCORE_KEY = 'lavina_snowboard_highscore_v1';
  const MOBILE_CTRL_KEY = 'awwlanche_mobile_controls_v1';

  // UI button hitboxes in 320x180 virtual pixels
  const MUTE_BTN  = { x: WIDTH - 19,  y: 5, w: 15, h: 13 };
  const PHONE_BTN = { x: WIDTH - 35,  y: 5, w: 14, h: 13 };
  const BOARD_BTN = { x: WIDTH - 51,  y: 5, w: 14, h: 13 };
  const HELP_BTN  = { x: WIDTH - 67,  y: 5, w: 14, h: 13 };
  const TRACK_BTN = { x: WIDTH - 120, y: 5, w: 51, h: 13 };

  // On-screen 8-way mobile touch pad (3x3 grid: 4 cardinal + 4 diagonal grabs) + jump/flip pad
  const MOBILE_GRAB_BTNS = [
    { code: 'DiagUpLeft',    icon: 'arrowUL',    x: 5,  y: 114, w: 20, h: 19, color: '#ff9068', isDiag: true  },
    { code: 'ArrowUp',       icon: 'arrowUp',    x: 29, y: 114, w: 20, h: 19, color: '#4ef2ff', isDiag: false },
    { code: 'DiagUpRight',   icon: 'arrowUR',    x: 53, y: 114, w: 20, h: 19, color: '#72f5b0', isDiag: true  },
    { code: 'ArrowLeft',     icon: 'arrowLeft',  x: 5,  y: 135, w: 20, h: 19, color: '#a8ff3e', isDiag: false },
    { code: 'ArrowRight',    icon: 'arrowRight', x: 53, y: 135, w: 20, h: 19, color: '#ffae42', isDiag: false },
    { code: 'DiagDownLeft',  icon: 'arrowDL',    x: 5,  y: 156, w: 20, h: 19, color: '#ffe761', isDiag: true  },
    { code: 'ArrowDown',     icon: 'arrowDown',  x: 29, y: 156, w: 20, h: 19, color: '#ff70e0', isDiag: false },
    { code: 'DiagDownRight', icon: 'arrowDR',    x: 53, y: 156, w: 20, h: 19, color: '#d18cff', isDiag: true  }
  ];
  const MOBILE_JUMP_BTN = { x: WIDTH - 58, y: 134, w: 52, h: 38 };

  function loadMobileControlsEnabled() {
    try {
      const saved = localStorage.getItem(MOBILE_CTRL_KEY);
      if (saved === '1') return true;
      if (saved === '0') return false;
    } catch (_) {}
    // Auto-enable on touch-primary devices if user hasn't explicitly chosen yet
    try {
      return Boolean(global.matchMedia && global.matchMedia('(pointer: coarse)').matches);
    } catch (_) {
      return false;
    }
  }

  function saveMobileControlsEnabled(enabled) {
    try {
      localStorage.setItem(MOBILE_CTRL_KEY, enabled ? '1' : '0');
    } catch (_) {}
  }

  let mobileControlsEnabled = loadMobileControlsEnabled();
  let trackFlashTimer = 0;
  let helpModalOpen = false;

  const lbSubmitBarEl = document.getElementById('lb-submit-bar');

  function openHelpModal() {
    helpModalOpen = true;
    if (lbSubmitBarEl) lbSubmitBarEl.style.visibility = 'hidden';
    // Release held gameplay inputs so nothing sticks while reading the guide
    input.spaceHeld = false;
    input.actionPointers.clear();
    input.keyGrabStack.length = 0;
    input.touchGrabPointers.clear();
    syncActionHolding();
  }

  function closeHelpModal() {
    helpModalOpen = false;
    if (lbSubmitBarEl) lbSubmitBarEl.style.visibility = '';
  }

  function toggleHelpModal() {
    if (helpModalOpen) closeHelpModal();
    else openHelpModal();
  }

  // Game States
  const STATE = {
    TITLE: 'TITLE',
    PLAYING: 'PLAYING',
    GAME_OVER: 'GAME_OVER'
  };

  // --- DOM & Subsystems ---
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const audio = new global.AudioEngine();

  function pickQuote(category, fallback) {
    return (global.Quotes && global.Quotes.pick) ? global.Quotes.pick(category, fallback) : fallback;
  }

  // --- Utility Helpers ---
  function clamp(v, min, max) {
    return v < min ? min : (v > max ? max : v);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function randRange(min, max) {
    return min + Math.random() * (max - min);
  }

  function normalizeAngle(rad) {
    let a = rad % (Math.PI * 2);
    if (a > Math.PI) a -= Math.PI * 2;
    if (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function loadHighScore() {
    try {
      const val = parseInt(localStorage.getItem(HIGHSCORE_KEY), 10);
      return Number.isFinite(val) && val > 0 ? val : 0;
    } catch (_) {
      return 0;
    }
  }

  function saveHighScore(score) {
    try {
      localStorage.setItem(HIGHSCORE_KEY, String(Math.floor(score)));
    } catch (_) {
      // Ignore storage errors
    }
  }

  // --- Terrain Math (Smooth ~17 deg Downhill Slope with Gentle Undulations) ---
  function getTerrainY(worldX) {
    return (
      worldX * BASE_SLOPE +
      Math.sin(worldX * 0.013) * 5.2 +
      Math.sin(worldX * 0.029 + 1.1) * 2.1
    );
  }

  function getTerrainSlope(worldX) {
    return (
      BASE_SLOPE +
      Math.cos(worldX * 0.013) * 5.2 * 0.013 +
      Math.cos(worldX * 0.029 + 1.1) * 2.1 * 0.029
    );
  }

  function getTerrainAngle(worldX) {
    return Math.atan(getTerrainSlope(worldX));
  }

  // --- Parallax Background Pre-generated Mountain Profiles ---
  function createMountainLayer(seed, period, baseAmp, detailAmp) {
    const points = new Float32Array(period);
    for (let i = 0; i < period; i++) {
      const t = (i / period) * Math.PI * 2;
      // Sharp alpine ridge peaks using abs(sin)
      const peak1 = Math.abs(Math.sin(t * 3 + seed)) * baseAmp;
      const peak2 = Math.abs(Math.sin(t * 7 + seed * 1.7)) * detailAmp;
      const peak3 = Math.sin(t * 13 + seed * 2.3) * (detailAmp * 0.35);
      points[i] = peak1 + peak2 + peak3;
    }
    return { points, period };
  }

  const farMountains = createMountainLayer(0.6, 512, 34, 14);
  const midMountains = createMountainLayer(2.4, 512, 26, 12);
  const nearHills = createMountainLayer(4.1, 384, 15, 7);

  // Subtle decorative background pines on the near parallax hill
  const bgPineOffsets = [];
  for (let i = 0; i < 384; i += 14) {
    if (((i * 37) % 10) > 2) {
      bgPineOffsets.push({
        x: i + ((i * 13) % 7),
        h: 5 + ((i * 7) % 5)
      });
    }
  }

  // Drifting pixel clouds
  const clouds = [];
  for (let i = 0; i < 7; i++) {
    clouds.push({
      x: i * 54 + randRange(0, 20),
      y: randRange(12, 46),
      w: Math.floor(randRange(18, 36)),
      speed: randRange(3, 7)
    });
  }

  // Ambient falling snowflakes pool (dynamically scales from light flurries to heavy snow at 5k+)
  const MAX_SNOWFLAKES = 160;
  const snowflakes = [];
  for (let i = 0; i < MAX_SNOWFLAKES; i++) {
    const isNear = i < 24 || (i >= 64 && (i % 3 === 0));
    snowflakes.push({
      x: randRange(0, WIDTH),
      y: randRange(0, HEIGHT),
      vx: isNear ? randRange(-26, -14) : randRange(-12, -5),
      vy: isNear ? randRange(24, 38) : randRange(11, 20),
      size: isNear ? 2 : 1,
      alpha: isNear ? 0.9 : 0.55
    });
  }

  // --- Dynamic Score-Driven Weather & Sky System ---
  function parseHexRgb(hex) {
    const h = hex.charAt(0) === '#' ? hex.slice(1) : hex;
    return [
      parseInt(h.slice(0, 2), 16),
      parseInt(h.slice(2, 4), 16),
      parseInt(h.slice(4, 6), 16)
    ];
  }

  function lerpRgb(a, b, t) {
    return [
      Math.round(a[0] + (b[0] - a[0]) * t),
      Math.round(a[1] + (b[1] - a[1]) * t),
      Math.round(a[2] + (b[2] - a[2]) * t)
    ];
  }

  function rgbCss(c) {
    return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
  }

  function rgbaCss(c, a) {
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a.toFixed(3) + ')';
  }

  const SKY_BAND_BOUNDS = [
    { y: 0,   h: 22 },
    { y: 22,  h: 22 },
    { y: 44,  h: 22 },
    { y: 66,  h: 22 },
    { y: 88,  h: 20 },
    { y: 108, h: 20 },
    { y: 128, h: 52 }
  ];

  const WEATHER_STAGES = [
    {
      minScore: 0,
      id: 'morning',
      announce: '',
      announceColor: '#ffffff',
      sky: ['#1b3563', '#274d85', '#3b6ca8', '#5c93c9', '#8abae0', '#c2dcf0', '#e8eef5'].map(parseHexRgb),
      cloudTop: parseHexRgb('#d9ebf9'),
      cloudMid: parseHexRgb('#ffffff'),
      cloudBot: parseHexRgb('#b4d0eb'),
      farBody: parseHexRgb('#5373a8'),
      farCap: parseHexRgb('#8bb0db'),
      midBody: parseHexRgb('#365280'),
      midCap: parseHexRgb('#698ec2'),
      nearBody: parseHexRgb('#95b9db'),
      nearCap: parseHexRgb('#c5dff5'),
      bgPine: parseHexRgb('#5d83a8'),
      snowCount: 64,
      snowSpeed: 1.0,
      snowWind: 1.0,
      starAlpha: 0.0,
      heroStarAlpha: 0.0,
      sunAlpha: 0.24,
      sunRayAlpha: 0.0,
      sunY: 38,
      sunColor: parseHexRgb('#eef6ff'),
      sunGlow: parseHexRgb('#d4e8fc'),
      alpenglowAlpha: 0.0,
      auroraAlpha: 0.0
    },
    {
      minScore: 5000,
      id: 'snowfall',
      announce: '5K! HUSTĚ SNĚŽÍ',
      announceColor: '#cfe8ff',
      sky: ['#152847', '#203a63', '#315280', '#4a6e99', '#7091b5', '#9ab5cf', '#c4d7e6'].map(parseHexRgb),
      cloudTop: parseHexRgb('#bfd4e6'),
      cloudMid: parseHexRgb('#dfecf7'),
      cloudBot: parseHexRgb('#8faac7'),
      farBody: parseHexRgb('#455e87'),
      farCap: parseHexRgb('#7b9abd'),
      midBody: parseHexRgb('#2d4369'),
      midCap: parseHexRgb('#5b7ca3'),
      nearBody: parseHexRgb('#85a6c7'),
      nearCap: parseHexRgb('#b4cfe6'),
      bgPine: parseHexRgb('#4e7091'),
      snowCount: 148,
      snowSpeed: 1.38,
      snowWind: 1.55,
      starAlpha: 0.0,
      heroStarAlpha: 0.0,
      sunAlpha: 0.05,
      sunRayAlpha: 0.0,
      sunY: 40,
      sunColor: parseHexRgb('#dcebf7'),
      sunGlow: parseHexRgb('#b9d4eb'),
      alpenglowAlpha: 0.0,
      auroraAlpha: 0.0
    },
    {
      minScore: 10000,
      id: 'starlight',
      announce: '10K! HVĚZDNÉ NEBE',
      announceColor: '#ffe761',
      sky: ['#0b1530', '#13244d', '#1d366e', '#2c4f8c', '#456fa8', '#6e96c7', '#a6c4e0'].map(parseHexRgb),
      cloudTop: parseHexRgb('#8aa8cc'),
      cloudMid: parseHexRgb('#b8d0eb'),
      cloudBot: parseHexRgb('#5d7da6'),
      farBody: parseHexRgb('#2a3e6b'),
      farCap: parseHexRgb('#5b7ab0'),
      midBody: parseHexRgb('#1c2c52'),
      midCap: parseHexRgb('#426091'),
      nearBody: parseHexRgb('#6889b3'),
      nearCap: parseHexRgb('#9dbce0'),
      bgPine: parseHexRgb('#3b5780'),
      snowCount: 46,
      snowSpeed: 0.85,
      snowWind: 0.85,
      starAlpha: 0.95,
      heroStarAlpha: 1.0,
      sunAlpha: 0.0,
      sunRayAlpha: 0.0,
      sunY: 46,
      sunColor: parseHexRgb('#fff6d6'),
      sunGlow: parseHexRgb('#ffe8a6'),
      alpenglowAlpha: 0.0,
      auroraAlpha: 0.0
    },
    {
      minScore: 15000,
      id: 'sunshine',
      announce: '15K! ZIMNÍ SLUNCE',
      announceColor: '#fff2a6',
      sky: ['#1e4278', '#2d5fa1', '#4580c2', '#6ea8db', '#9ccae8', '#d4e9f5', '#f9e5cc'].map(parseHexRgb),
      cloudTop: parseHexRgb('#eef7ff'),
      cloudMid: parseHexRgb('#ffffff'),
      cloudBot: parseHexRgb('#d4e4f2'),
      farBody: parseHexRgb('#5c7db0'),
      farCap: parseHexRgb('#b5cde8'),
      midBody: parseHexRgb('#3c5c8f'),
      midCap: parseHexRgb('#89aed6'),
      nearBody: parseHexRgb('#a3c4e0'),
      nearCap: parseHexRgb('#e3f0fa'),
      bgPine: parseHexRgb('#5e86ad'),
      snowCount: 52,
      snowSpeed: 0.9,
      snowWind: 0.9,
      starAlpha: 0.0,
      heroStarAlpha: 0.0,
      sunAlpha: 1.0,
      sunRayAlpha: 0.85,
      sunY: 32,
      sunColor: parseHexRgb('#fff9db'),
      sunGlow: parseHexRgb('#ffe599'),
      alpenglowAlpha: 0.08,
      auroraAlpha: 0.0
    },
    {
      minScore: 25000,
      id: 'alpenglow',
      announce: '25K! ČERVÁNKY',
      announceColor: '#ff9668',
      sky: ['#231942', '#472557', '#7d315c', '#b8495c', '#e37452', '#f7a665', '#ffe0a3'].map(parseHexRgb),
      cloudTop: parseHexRgb('#ffd3b8'),
      cloudMid: parseHexRgb('#ffebd4'),
      cloudBot: parseHexRgb('#cc6f78'),
      farBody: parseHexRgb('#5e3a66'),
      farCap: parseHexRgb('#d98b92'),
      midBody: parseHexRgb('#3f264f'),
      midCap: parseHexRgb('#b56377'),
      nearBody: parseHexRgb('#9e6e8a'),
      nearCap: parseHexRgb('#f2b8b3'),
      bgPine: parseHexRgb('#5c3c5c'),
      snowCount: 58,
      snowSpeed: 0.95,
      snowWind: 1.0,
      starAlpha: 0.28,
      heroStarAlpha: 0.35,
      sunAlpha: 1.0,
      sunRayAlpha: 0.52,
      sunY: 72,
      sunColor: parseHexRgb('#ffe38a'),
      sunGlow: parseHexRgb('#ff8a54'),
      alpenglowAlpha: 0.24,
      auroraAlpha: 0.0
    },
    {
      minScore: 40000,
      id: 'aurora',
      announce: '40K! POLÁRNÍ ZÁŘE',
      announceColor: '#4ef2b8',
      sky: ['#070f24', '#0d1c3d', '#142b52', '#1d3e66', '#2c587d', '#477a99', '#75a3ba'].map(parseHexRgb),
      cloudTop: parseHexRgb('#6d99a8'),
      cloudMid: parseHexRgb('#94bfcc'),
      cloudBot: parseHexRgb('#3d6078'),
      farBody: parseHexRgb('#1e3354'),
      farCap: parseHexRgb('#559e96'),
      midBody: parseHexRgb('#132440'),
      midCap: parseHexRgb('#3d7d82'),
      nearBody: parseHexRgb('#507894'),
      nearCap: parseHexRgb('#8cc7c4'),
      bgPine: parseHexRgb('#2c4d66'),
      snowCount: 64,
      snowSpeed: 0.9,
      snowWind: 0.95,
      starAlpha: 1.0,
      heroStarAlpha: 1.0,
      sunAlpha: 0.0,
      sunRayAlpha: 0.0,
      sunY: 88,
      sunColor: parseHexRgb('#9effd6'),
      sunGlow: parseHexRgb('#4ef2ff'),
      alpenglowAlpha: 0.0,
      auroraAlpha: 1.0
    }
  ];

  const WEATHER_TRANSITION_DURATION = 4.0; // smooth 4s atmospheric cross-fade

  function cloneWeatherValues(src) {
    return {
      sky: src.sky.map(function (c) { return c.slice(); }),
      cloudTop: src.cloudTop.slice(),
      cloudMid: src.cloudMid.slice(),
      cloudBot: src.cloudBot.slice(),
      farBody: src.farBody.slice(),
      farCap: src.farCap.slice(),
      midBody: src.midBody.slice(),
      midCap: src.midCap.slice(),
      nearBody: src.nearBody.slice(),
      nearCap: src.nearCap.slice(),
      bgPine: src.bgPine.slice(),
      snowCount: src.snowCount,
      snowSpeed: src.snowSpeed,
      snowWind: src.snowWind,
      starAlpha: src.starAlpha,
      heroStarAlpha: src.heroStarAlpha,
      sunAlpha: src.sunAlpha,
      sunRayAlpha: src.sunRayAlpha,
      sunY: src.sunY,
      sunColor: src.sunColor.slice(),
      sunGlow: src.sunGlow.slice(),
      alpenglowAlpha: src.alpenglowAlpha,
      auroraAlpha: src.auroraAlpha
    };
  }

  function refreshWeatherCss(w) {
    w.skyCss = w.sky.map(rgbCss);
    w.cloudTopCss = rgbCss(w.cloudTop);
    w.cloudMidCss = rgbCss(w.cloudMid);
    w.cloudBotCss = rgbCss(w.cloudBot);
    w.farBodyCss = rgbCss(w.farBody);
    w.farCapCss = rgbCss(w.farCap);
    w.midBodyCss = rgbCss(w.midBody);
    w.midCapCss = rgbCss(w.midCap);
    w.nearBodyCss = rgbCss(w.nearBody);
    w.nearCapCss = rgbCss(w.nearCap);
    w.bgPineCss = rgbCss(w.bgPine);
    w.sunColorCss = rgbCss(w.sunColor);
    return w;
  }

  const weatherState = {
    stageIndex: 0,
    blend: 1,
    from: cloneWeatherValues(WEATHER_STAGES[0]),
    to: WEATHER_STAGES[0],
    current: refreshWeatherCss(cloneWeatherValues(WEATHER_STAGES[0]))
  };

  function resetWeather() {
    weatherState.stageIndex = 0;
    weatherState.blend = 1;
    weatherState.from = cloneWeatherValues(WEATHER_STAGES[0]);
    weatherState.to = WEATHER_STAGES[0];
    weatherState.current = refreshWeatherCss(cloneWeatherValues(WEATHER_STAGES[0]));
    shootingStar.active = false;
    shootingStar.cooldown = 4.5;
  }

  function updateWeather(dt) {
    if (gameState === STATE.PLAYING) {
      let targetIdx = 0;
      for (let i = WEATHER_STAGES.length - 1; i >= 0; i--) {
        if (totalScore >= WEATHER_STAGES[i].minScore) {
          targetIdx = i;
          break;
        }
      }
      if (targetIdx > weatherState.stageIndex) {
        weatherState.from = cloneWeatherValues(weatherState.current);
        weatherState.to = WEATHER_STAGES[targetIdx];
        weatherState.stageIndex = targetIdx;
        weatherState.blend = 0;
        const stage = WEATHER_STAGES[targetIdx];
        if (stage.announce) {
          addPopup(player.x, player.y - 32, stage.announce, stage.announceColor);
        }
      }
    }

    if (weatherState.blend < 1) {
      weatherState.blend = Math.min(1, weatherState.blend + dt / WEATHER_TRANSITION_DURATION);
      const b = weatherState.blend;
      const s = b * b * (3 - 2 * b); // smoothstep easing
      const a = weatherState.from;
      const z = weatherState.to;
      const cur = weatherState.current;

      for (let i = 0; i < cur.sky.length; i++) {
        cur.sky[i] = lerpRgb(a.sky[i], z.sky[i], s);
      }
      cur.cloudTop = lerpRgb(a.cloudTop, z.cloudTop, s);
      cur.cloudMid = lerpRgb(a.cloudMid, z.cloudMid, s);
      cur.cloudBot = lerpRgb(a.cloudBot, z.cloudBot, s);
      cur.farBody = lerpRgb(a.farBody, z.farBody, s);
      cur.farCap = lerpRgb(a.farCap, z.farCap, s);
      cur.midBody = lerpRgb(a.midBody, z.midBody, s);
      cur.midCap = lerpRgb(a.midCap, z.midCap, s);
      cur.nearBody = lerpRgb(a.nearBody, z.nearBody, s);
      cur.nearCap = lerpRgb(a.nearCap, z.nearCap, s);
      cur.bgPine = lerpRgb(a.bgPine, z.bgPine, s);
      cur.sunColor = lerpRgb(a.sunColor, z.sunColor, s);
      cur.sunGlow = lerpRgb(a.sunGlow, z.sunGlow, s);

      cur.snowCount = lerp(a.snowCount, z.snowCount, s);
      cur.snowSpeed = lerp(a.snowSpeed, z.snowSpeed, s);
      cur.snowWind = lerp(a.snowWind, z.snowWind, s);
      cur.starAlpha = lerp(a.starAlpha, z.starAlpha, s);
      cur.heroStarAlpha = lerp(a.heroStarAlpha, z.heroStarAlpha, s);
      cur.sunAlpha = lerp(a.sunAlpha, z.sunAlpha, s);
      cur.sunRayAlpha = lerp(a.sunRayAlpha, z.sunRayAlpha, s);
      cur.sunY = lerp(a.sunY, z.sunY, s);
      cur.alpenglowAlpha = lerp(a.alpenglowAlpha, z.alpenglowAlpha, s);
      cur.auroraAlpha = lerp(a.auroraAlpha, z.auroraAlpha, s);

      refreshWeatherCss(cur);
    }

    // Subtle occasional shooting star when starlight is visible
    if (weatherState.current.starAlpha > 0.65) {
      if (shootingStar.active) {
        shootingStar.life -= dt;
        shootingStar.x += shootingStar.vx * dt;
        shootingStar.y += shootingStar.vy * dt;
        if (shootingStar.life <= 0) {
          shootingStar.active = false;
          shootingStar.cooldown = randRange(7, 13);
        }
      } else {
        shootingStar.cooldown -= dt;
        if (shootingStar.cooldown <= 0) {
          shootingStar.active = true;
          shootingStar.x = randRange(120, 295);
          shootingStar.y = randRange(8, 28);
          shootingStar.vx = -randRange(78, 112);
          shootingStar.vy = randRange(24, 42);
          shootingStar.maxLife = randRange(0.55, 0.85);
          shootingStar.life = shootingStar.maxLife;
        }
      }
    } else {
      shootingStar.active = false;
    }
  }

  // Background twinkling pixel stars (upper sky)
  const skyStars = [];
  for (let i = 0; i < 28; i++) {
    const sx = ((i * 53 + 19) % 304) + 8;
    const sy = ((i * 29 + 7) % 66) + 5;
    // Keep clear margin around the bright hero star at (248, 28)
    if (Math.abs(sx - 248) < 16 && Math.abs(sy - 28) < 14) continue;
    skyStars.push({
      x: sx,
      y: sy,
      phase: (i * 1.37) % (Math.PI * 2),
      speed: 1.6 + (i % 5) * 0.55,
      bright: (i % 4) === 0
    });
  }

  const shootingStar = {
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    life: 0,
    maxLife: 0.7,
    cooldown: 4.5
  };

  // --- Main Game State ---
  let gameState = STATE.TITLE;
  let highScore = loadHighScore();
  let newRecordFlag = false;
  let globalTime = 0;
  let gameOverCooldown = 0;
  let gameOverReason = '';

  // Input state (supports simultaneous keyboard + multi-touch pointers!)
  const input = {
    holding: false,
    justPressed: false,
    justPressedGrab: null,     // Freshly pressed ArrowLeft/ArrowRight this frame (for strict 0.15s press window)
    holdDuration: 0,
    spaceHeld: false,
    actionPointers: new Set(),
    keyGrabStack: [],          // Active keyboard arrow keys in press order
    touchGrabPointers: new Map() // pointerId -> Arrow key code
  };

  function isPressKeyHeld(code) {
    if (!code) return false;
    if (input.keyGrabStack.indexOf(code) !== -1) return true;
    let found = false;
    input.touchGrabPointers.forEach(function (val) {
      if (val === code) found = true;
    });
    return found;
  }

  function syncActionHolding() {
    input.holding = input.spaceHeld || input.actionPointers.size > 0;
  }

  function getHeldGrabKey() {
    if (input.touchGrabPointers.size > 0) {
      let last = null;
      input.touchGrabPointers.forEach(function (code) { last = code; });
      return last;
    }
    if (input.keyGrabStack.length === 0) return null;

    // Combine latest held vertical + latest held horizontal arrow into 8-way diagonal grab!
    let vert = null;
    let horiz = null;
    for (let i = 0; i < input.keyGrabStack.length; i++) {
      const k = input.keyGrabStack[i];
      if (k === 'ArrowUp' || k === 'ArrowDown') vert = k;
      if (k === 'ArrowLeft' || k === 'ArrowRight') horiz = k;
    }
    if (vert && horiz) {
      if (vert === 'ArrowUp' && horiz === 'ArrowRight') return 'DiagUpRight';
      if (vert === 'ArrowUp' && horiz === 'ArrowLeft') return 'DiagUpLeft';
      if (vert === 'ArrowDown' && horiz === 'ArrowRight') return 'DiagDownRight';
      if (vert === 'ArrowDown' && horiz === 'ArrowLeft') return 'DiagDownLeft';
    }
    return vert || horiz || null;
  }

  // Player state
  const player = {
    x: 0,
    y: 0,
    vx: START_SPEED,
    vy: 0,
    angle: 0,
    angVel: 0,
    grounded: true,
    spinning: false,
    airTime: 0,
    holdAirTime: 0,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    totalSpin: 0,
    announcedFlips: 0,
    // Grab state
    activeGrab: null,
    grabHoldTime: 0,
    grabLocked: false,
    grabRecoveryTimer: 0,
    diagReleaseGraceTimer: 0,
    airGrabs: [],
    airGrabLastName: '',
    airGrabHoldTotal: 0,
    // Tony Hawk-style Press-Linked Combo Bank & anti-spam state
    comboBankPts: 0,
    comboMult: 0,
    comboLineCount: 0,
    recentTricks: [],
    lastTrickKey: '',
    sameTrickStreak: 0,
    lastStaleLevel: 0,
    // Nosepress / Tailpress state
    pressWindowTimer: 0,
    pressReleaseGraceTimer: 0,
    activePress: null,       // null | 'tail' | 'nose'
    pressKey: null,          // 'ArrowLeft' | 'ArrowRight'
    pressTime: 0,
    pressFreshMult: 1.0,
    pressScoreBank: 0,
    pressScoreAwarded: 0,
    pressJumpPenaltyTimer: 0,
    beerSpinTimer: 0,
    boostTimer: 0,
    stumbleTimer: 0,
    animTimer: 0,
    lastRampId: -1,
    crashed: false
  };

  // Score & progression
  let startX = 0;
  let distanceMeters = 0;
  let trickScore = 0;
  let totalScore = 0;
  let flipsLanded = 0;
  let grabsLanded = 0;
  let maxCombo = 1;
  let coinsCollected = 0;

  // Avalanche threat: 0.0 (safe at far left edge) -> 1.0 (engulfs player -> Game Over)
  let avalancheThreat = 0.08;
  let avalancheDisplay = 0.08;

  // Camera & Juice
  const cam = {
    x: 0,
    y: 0,
    shakeTime: 0,
    shakeMag: 0
  };

  // Dynamic world entities
  let obstacles = [];
  let collectibles = [];
  let particles = [];
  let popups = [];
  let snowTrail = []; // Array of polylines: each polyline is [{x, y}, ...]
  let nextObstacleX = 240;
  let obstacleIdCounter = 1;
  let obstaclesSinceRamp = 0;

  // Avalanche billowing puff animation seeds
  const avPuffs = [];
  for (let i = 0; i < 16; i++) {
    avPuffs.push({
      yRatio: i / 15,
      phase: randRange(0, Math.PI * 2),
      speed: randRange(2.4, 4.6),
      radius: randRange(10, 18)
    });
  }

  // --- Initialization / Reset ---
  function resetWorld(forTitle) {
    startX = 0;
    player.x = 0;
    player.y = getTerrainY(0);
    player.vx = START_SPEED;
    player.vy = player.vx * getTerrainSlope(0);
    player.angle = getTerrainAngle(0);
    player.angVel = 0;
    player.grounded = true;
    player.spinning = false;
    player.airTime = 0;
    player.holdAirTime = 0;
    player.coyoteTimer = COYOTE_TIME;
    player.jumpBufferTimer = 0;
    player.totalSpin = 0;
    player.announcedFlips = 0;
    player.activeGrab = null;
    player.grabHoldTime = 0;
    player.grabLocked = false;
    player.grabRecoveryTimer = 0;
    player.diagReleaseGraceTimer = 0;
    player.airGrabs = [];
    player.airGrabLastName = '';
    player.airGrabHoldTotal = 0;
    player.comboBankPts = 0;
    player.comboMult = 0;
    player.comboLineCount = 0;
    player.recentTricks = [];
    player.lastTrickKey = '';
    player.sameTrickStreak = 0;
    player.lastStaleLevel = 0;
    player.pressWindowTimer = 0;
    player.pressReleaseGraceTimer = 0;
    player.activePress = null;
    player.pressKey = null;
    player.pressTime = 0;
    player.pressFreshMult = 1.0;
    player.pressScoreBank = 0;
    player.pressScoreAwarded = 0;
    player.pressJumpPenaltyTimer = 0;
    player.beerSpinTimer = 0;
    player.boostTimer = 0;
    player.stumbleTimer = 0;
    player.animTimer = 0;
    player.lastRampId = -1;
    player.crashed = false;

    distanceMeters = 0;
    trickScore = 0;
    totalScore = 0;
    flipsLanded = 0;
    grabsLanded = 0;
    maxCombo = 1;
    coinsCollected = 0;
    newRecordFlag = false;
    gameOverReason = '';
    gameOverCooldown = 0;

    avalancheThreat = 0.06;
    avalancheDisplay = 0.06;
    resetWeather();

    obstacles = [];
    collectibles = [];
    particles = [];
    popups = [];
    snowTrail = [[{ x: player.x, y: player.y }]];
    obstacleIdCounter = 1;
    obstaclesSinceRamp = 0;
    nextObstacleX = forTitle ? 260 : 210;

    cam.x = player.x - 94;
    cam.y = player.y - 104;
    cam.shakeTime = 0;
    cam.shakeMag = 0;

    if (!forTitle) {
      populateAhead();
    }
  }

  function startGame() {
    audio.unlock();
    if (global.Quotes && global.Quotes.reload) global.Quotes.reload();
    if (global.Leaderboard && global.Leaderboard.hideGameOverSubmit) {
      global.Leaderboard.hideGameOverSubmit();
    }
    resetWorld(false);
    gameState = STATE.PLAYING;
    input.justPressed = false;
    input.holding = false;
    input.holdDuration = 0;
    input.spaceHeld = false;
    input.actionPointers.clear();
    input.keyGrabStack.length = 0;
    input.touchGrabPointers.clear();
    audio.startMusic();
  }

  function triggerGameOver(reason) {
    if (gameState === STATE.GAME_OVER) return;
    bailCombo(false);
    gameState = STATE.GAME_OVER;
    gameOverReason = reason;
    gameOverCooldown = 0.42;
    player.crashed = true;
    player.spinning = false;
    audio.stopMusic();
    audio.playCrash();
    addCameraShake(0.35, 5.5);

    // Big snow wipeout explosion
    spawnSnowBurst(player.x, player.y - 4, 34, 1.5);

    // Finalize & persist high score
    totalScore = Math.floor(distanceMeters) + trickScore;
    if (totalScore > highScore) {
      highScore = totalScore;
      newRecordFlag = true;
      saveHighScore(highScore);
    }

    if (totalScore > 0 && global.Leaderboard && global.Leaderboard.showGameOverSubmit) {
      global.Leaderboard.showGameOverSubmit({
        score: totalScore,
        distance: Math.floor(distanceMeters),
        flips: flipsLanded,
        grabs: grabsLanded,
        maxCombo: maxCombo
      });
    }
  }

  function addCameraShake(duration, magnitude) {
    cam.shakeTime = Math.max(cam.shakeTime, duration);
    cam.shakeMag = Math.max(cam.shakeMag, magnitude);
  }

  // --- Floating Text Popups & Readable Callout Banners ---
  function addPopup(worldX, worldY, text, color, isSmallWorld) {
    if (isSmallWorld) {
      // Lightweight floating "+100" coin popup in screen-relative space (gentle drift, never buried by avalanche)
      const sx = clamp(worldX - cam.x, 18, WIDTH - 18);
      const sy = clamp(worldY - cam.y, 24, HEIGHT - 16);
      popups.push({
        x: sx,
        y: sy,
        vx: -16,
        vy: -22,
        text: text,
        color: color || '#ffe761',
        life: 1.05,
        maxLife: 1.05,
        fadeWindow: 0.35,
        isBadge: false
      });
      return;
    }

    // Readable screen-space callout banner in open upper-center sky (never dragged into avalanche!)
    const startY = 58;
    // Push existing callout banners neatly upward so simultaneous quotes never overlap
    let badgeCount = 0;
    for (let i = popups.length - 1; i >= 0; i--) {
      if (popups[i].isBadge) {
        badgeCount++;
        popups[i].y = Math.min(popups[i].y, startY - badgeCount * 15);
        if (badgeCount >= 3) {
          popups[i].life = Math.min(popups[i].life, 0.25);
        }
      }
    }

    popups.push({
      x: WIDTH / 2,
      y: startY,
      vx: 0,
      vy: -14,
      text: text,
      color: color || '#ffe761',
      life: 2.05,
      maxLife: 2.05,
      fadeWindow: 0.55,
      isBadge: true
    });
  }

  // --- Particle Spawners ---
  function spawnCarveSnow(x, y, speed) {
    const count = Math.random() < 0.75 ? 1 : 2;
    for (let i = 0; i < count; i++) {
      particles.push({
        x: x - randRange(4, 8),
        y: y - randRange(0, 2),
        vx: -randRange(18, 45) - speed * 0.12,
        vy: -randRange(12, 34),
        life: randRange(0.22, 0.42),
        maxLife: 0.42,
        size: Math.random() < 0.7 ? 1 : 2,
        color: Math.random() < 0.65 ? '#ffffff' : '#cfe6f7',
        gravity: 120
      });
    }
  }

  function spawnSnowBurst(x, y, count, intensity) {
    const power = intensity || 1;
    for (let i = 0; i < count; i++) {
      const ang = randRange(-Math.PI * 0.92, -Math.PI * 0.08);
      const spd = randRange(25, 95) * power;
      particles.push({
        x: x + randRange(-5, 5),
        y: y + randRange(-3, 1),
        vx: Math.cos(ang) * spd + player.vx * 0.25,
        vy: Math.sin(ang) * spd,
        life: randRange(0.3, 0.65),
        maxLife: 0.65,
        size: Math.random() < 0.55 ? 2 : 1,
        color: Math.random() < 0.7 ? '#ffffff' : '#b7d9f2',
        gravity: 210
      });
    }
  }

  function spawnGrazeParticles(x, y, isPine) {
    const palette = isPine
      ? ['#1e5c42', '#33855c', '#ffffff', '#cfe6f7']
      : ['#52627a', '#7a8ca6', '#ffffff', '#cfe6f7'];
    for (let i = 0; i < 18; i++) {
      const ang = randRange(-Math.PI, 0);
      const spd = randRange(30, 88);
      particles.push({
        x: x + randRange(-4, 4),
        y: y + randRange(-4, 2),
        vx: Math.cos(ang) * spd + player.vx * 0.3,
        vy: Math.sin(ang) * spd - 10,
        life: randRange(0.28, 0.55),
        maxLife: 0.55,
        size: Math.random() < 0.6 ? 2 : 1,
        color: palette[Math.floor(Math.random() * palette.length)],
        gravity: 220
      });
    }
  }

  function spawnSparkles(x, y, colors, count) {
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + randRange(-0.2, 0.2);
      const spd = randRange(22, 65);
      particles.push({
        x: x,
        y: y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: randRange(0.24, 0.48),
        maxLife: 0.48,
        size: Math.random() < 0.6 ? 1 : 2,
        color: colors[i % colors.length],
        gravity: 60
      });
    }
  }

  // --- Procedural Obstacle & Collectible Spawner (Guaranteed Clearable Spacing) ---
  function populateAhead() {
    const spawnHorizon = cam.x + WIDTH + 260;

    while (nextObstacleX < spawnHorizon) {
      const x = nextObstacleX;
      const estimatedSpeed = clamp(
        START_SPEED + Math.max(0, (x - startX) / 14) * 0.145,
        START_SPEED,
        MAX_SPEED
      );

      // Decide obstacle kind — guarantee regular ramps for fun flips & collectibles
      let kind;
      if (obstaclesSinceRamp >= 3 || (obstaclesSinceRamp >= 1 && Math.random() < 0.27)) {
        kind = 'ramp';
        obstaclesSinceRamp = 0;
      } else {
        obstaclesSinceRamp++;
        const r = Math.random();
        if (r < 0.18) kind = 'rockSmall';
        else if (r < 0.35) kind = 'rockLarge';
        else if (r < 0.54) kind = 'pineSmall';
        else if (r < 0.71) kind = 'pineMedium';
        else if (r < 0.80) kind = 'pineTall';
        else kind = 'skier';
      }

      const groundY = getTerrainY(x);
      const id = obstacleIdCounter++;

      if (kind === 'ramp') {
        obstacles.push({
          id: id,
          type: 'ramp',
          sprite: 'ramp',
          x: x,
          y: groundY,
          w: 26,
          h: 13,
          grazed: false
        });

        // Compute parabolic ramp flight arc for placing aerial coins / energy cans
        const rampAirTime = (2 * RAMP_IMPULSE) / GRAVITY; // ~1.20s
        const flightDist = estimatedSpeed * rampAirTime;
        const launchX = x + 10;

        // Spawn either an Energy Can at the peak (+2 coins) or an inviting arc of 4 gold coins
        const spawnCan = Math.random() < 0.42;
        if (spawnCan) {
          const arcPoints = [0.28, 0.50, 0.72];
          arcPoints.forEach(function (u, idx) {
            const cx = launchX + flightDist * u;
            const t = rampAirTime * u;
            const heightAboveSlope = RAMP_IMPULSE * t - 0.5 * GRAVITY * t * t;
            const cy = getTerrainY(cx) - heightAboveSlope - 6;
            collectibles.push({
              type: idx === 1 ? 'energyCan' : 'coin',
              x: cx,
              y: cy,
              collected: false,
              phase: idx * 1.1
            });
          });
        } else {
          const coinCount = 4;
          for (let i = 0; i < coinCount; i++) {
            const u = 0.22 + (i / (coinCount - 1)) * 0.56;
            const cx = launchX + flightDist * u;
            const t = rampAirTime * u;
            const heightAboveSlope = RAMP_IMPULSE * t - 0.5 * GRAVITY * t * t;
            const cy = getTerrainY(cx) - heightAboveSlope - 4;
            collectibles.push({
              type: 'coin',
              x: cx,
              y: cy,
              collected: false,
              phase: i * 0.9
            });
          }
        }

        // Guaranteed safe clear landing zone past the ramp flight arc
        const safeLandingPad = Math.max(78, estimatedSpeed * 0.48);
        nextObstacleX = launchX + flightDist + safeLandingPad + randRange(12, 42);
      } else if (kind === 'skier') {
        const isGranny = Math.random() < 0.5;
        obstacles.push({
          id: id,
          type: 'skier',
          variant: isGranny ? 'granny' : 'skier',
          sprite: isGranny ? 'granny1' : 'skier1',
          x: x,
          y: groundY,
          w: 16,
          h: 16,
          coreW: 10,
          coreH: 9,
          grazeH: 9,
          vx: randRange(24, 36),
          animTimer: randRange(0, 1),
          hitState: null, // null | 'crashed' | 'bonked'
          grazed: false
        });

        const normalAirTime = (2 * JUMP_IMPULSE) / GRAVITY;
        const normalJumpDist = estimatedSpeed * normalAirTime;
        const minSafeGap = Math.max(115, normalJumpDist * 0.85 + estimatedSpeed * 0.36);
        nextObstacleX = x + minSafeGap + randRange(28, 72);
      } else {
        // Pine trees & snowy rocks with fair lethal core + forgiving top graze zone
        const specs = {
          rockSmall:  { w: 14, h: 10, coreW: 9,  coreH: 5,  grazeH: 4, isPine: false },
          rockLarge:  { w: 20, h: 14, coreW: 13, coreH: 8,  grazeH: 5, isPine: false },
          pineSmall:  { w: 15, h: 20, coreW: 7,  coreH: 12, grazeH: 6, isPine: true  },
          pineMedium: { w: 19, h: 26, coreW: 8,  coreH: 16, grazeH: 7, isPine: true  },
          pineTall:   { w: 21, h: 32, coreW: 9,  coreH: 20, grazeH: 8, isPine: true  }
        }[kind];

        obstacles.push({
          id: id,
          type: kind,
          sprite: kind,
          x: x,
          y: groundY,
          w: specs.w,
          h: specs.h,
          coreW: specs.coreW,
          coreH: specs.coreH,
          grazeH: specs.grazeH,
          isPine: specs.isPine,
          grazed: false
        });

        // Occasionally place a tempting coin right above the obstacle jump peak
        if (Math.random() < 0.34) {
          collectibles.push({
            type: 'coin',
            x: x,
            y: groundY - specs.h - 14,
            collected: false,
            phase: Math.random() * Math.PI * 2
          });
        }

        // Guaranteed clearable gap: accounts for normal jump arc + landing recovery + reaction time
        const normalAirTime = (2 * JUMP_IMPULSE) / GRAVITY; // ~0.85s
        const normalJumpDist = estimatedSpeed * normalAirTime;
        const minSafeGap = Math.max(94, normalJumpDist * 0.80 + estimatedSpeed * 0.30);
        nextObstacleX = x + minSafeGap + randRange(16, 68);
      }
    }
  }

  // --- Player Jump Helper ---
  function executeJump(impulse, fromRamp) {
    const slope = getTerrainSlope(player.x);
    const groundVy = player.vx * slope;
    player.vy = groundVy - impulse;
    player.grounded = false;
    player.coyoteTimer = 0;
    player.jumpBufferTimer = 0;
    player.airTime = 0;
    player.holdAirTime = 0;
    player.totalSpin = 0;
    player.announcedFlips = 0;
    player.spinning = false;
    player.activeGrab = null;
    player.grabHoldTime = 0;
    player.grabLocked = false;
    player.grabRecoveryTimer = 0;
    player.diagReleaseGraceTimer = 0;
    player.airGrabs = [];
    player.airGrabLastName = '';
    player.airGrabHoldTotal = 0;

    // Slight nose-up pop
    player.angle = getTerrainAngle(player.x) - 0.16;
    player.angVel = 0;

    // End current snow trail segment so the trail breaks cleanly in mid-air
    snowTrail.push([]);

    if (fromRamp) {
      spawnSnowBurst(player.x, player.y, 14, 1.0);
    } else {
      audio.playJump();
      spawnSnowBurst(player.x, player.y, 8, 0.7);
    }
  }

  // --- Update Simulation ---
  function update(dt) {
    globalTime += dt;

    // Update dynamic weather transitions & atmospheric effects
    updateWeather(dt);

    const w = weatherState.current;

    // Update clouds & snowfall in all states so the mountain feels alive
    for (let i = 0; i < clouds.length; i++) {
      const c = clouds[i];
      c.x -= c.speed * (0.7 + w.snowWind * 0.3) * dt;
      if (c.x + c.w < -10) {
        c.x = WIDTH + randRange(8, 30);
        c.y = randRange(10, 46);
      }
    }

    const windBoost = (gameState === STATE.PLAYING ? (player.vx / START_SPEED) : 0.7) * w.snowWind;
    const activeFlakes = clamp(Math.ceil(w.snowCount), 16, snowflakes.length);
    for (let i = 0; i < activeFlakes; i++) {
      const f = snowflakes[i];
      f.x += f.vx * windBoost * dt;
      f.y += f.vy * w.snowSpeed * dt;
      if (f.x < -4) f.x = WIDTH + 2;
      if (f.y > HEIGHT + 4) {
        f.y = -3;
        f.x = randRange(0, WIDTH);
      }
    }

    // Camera shake decay
    if (cam.shakeTime > 0) {
      cam.shakeTime = Math.max(0, cam.shakeTime - dt);
    }
    if (trackFlashTimer > 0) {
      trackFlashTimer = Math.max(0, trackFlashTimer - dt);
    }

    // Update particles & popups even on Game Over for smooth wipeout polish
    updateParticles(dt);
    updatePopups(dt);

    if (gameState === STATE.TITLE) {
      updateTitleDemo(dt);
      audio.updateContinuous(false, false, 0, 0);
      input.justPressedGrab = null;
      return;
    }

    if (gameState === STATE.GAME_OVER) {
      if (gameOverCooldown > 0) {
        gameOverCooldown = Math.max(0, gameOverCooldown - dt);
      }
      // Smoothly let avalanche surge visually if engulfed
      avalancheDisplay = lerp(avalancheDisplay, avalancheThreat, clamp(dt * 4, 0, 1));
      audio.updateContinuous(false, false, 0, 0);

      if (input.justPressed && gameOverCooldown <= 0) {
        startGame();
      }
      input.justPressed = false;
      input.justPressedGrab = null;
      return;
    }

    // --- PLAYING STATE ---
    if (helpModalOpen || isLeaderboardBlocking()) {
      audio.updateContinuous(false, false, 0, 0);
      input.justPressed = false;
      input.justPressedGrab = null;
      return;
    }

    updatePlaying(dt);
    input.justPressed = false;
    input.justPressedGrab = null;
  }

  function updateTitleDemo(dt) {
    // Gentle scenic cruise on the snow slope in the background of the Title Screen
    player.vx = 68;
    player.x += player.vx * dt;
    player.y = getTerrainY(player.x);
    player.angle = getTerrainAngle(player.x);
    player.animTimer += dt;

    // Record scenic snow trail
    appendTrailPoint(player.x, player.y);
    if (Math.random() < 0.45) {
      spawnCarveSnow(player.x, player.y, player.vx);
    }

    cam.x = player.x - 94;
    cam.y = player.y - 106;
    cleanupBehind();

    if (input.justPressed) {
      startGame();
    }
  }

  function updatePlaying(dt) {
    player.animTimer += dt;

    // Track hold duration
    if (input.holding) {
      input.holdDuration += dt;
    } else {
      input.holdDuration = 0;
    }

    // Input jump buffering
    if (input.justPressed) {
      player.jumpBufferTimer = JUMP_BUFFER_TIME;
    } else if (player.jumpBufferTimer > 0) {
      player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);
    }

    // Progressive downhill speed scaling
    distanceMeters = Math.max(0, (player.x - startX) / 14);
    let targetSpeed = clamp(START_SPEED + distanceMeters * 0.145, START_SPEED, MAX_SPEED);

    if (player.boostTimer > 0) {
      player.boostTimer = Math.max(0, player.boostTimer - dt);
      targetSpeed += 34;
    }
    if (player.beerSpinTimer > 0) {
      player.beerSpinTimer = Math.max(0, player.beerSpinTimer - dt);
    }
    if (player.stumbleTimer > 0) {
      player.stumbleTimer = Math.max(0, player.stumbleTimer - dt);
      targetSpeed -= 24;
    }

    // Ease horizontal velocity smoothly toward target speed
    const accelRate = player.vx < targetSpeed ? 2.4 : 1.8;
    player.vx = lerp(player.vx, targetSpeed, clamp(dt * accelRate, 0, 1));

    // Coyote timer
    if (player.grounded) {
      player.coyoteTimer = COYOTE_TIME;
    } else if (player.coyoteTimer > 0) {
      player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
    }

    // Execute Jump if buffered and grounded/coyote (20% lower jump height out of Nosepress/Tailpress!)
    if (player.jumpBufferTimer > 0 && player.coyoteTimer > 0) {
      const penalized = (player.activePress !== null) || (player.pressJumpPenaltyTimer > 0);
      if (player.activePress) {
        // Jumping out of a press bridges the THPS combo into the next air!
        endPress(true);
      } else if (player.pressReleaseGraceTimer > 0) {
        // Released press a split-second before jumping -> still bridges the combo!
        player.pressReleaseGraceTimer = 0;
      } else if (player.comboBankPts > 0) {
        // Jumped without a press -> cash out previous trick cleanly before starting a new line
        player.pressWindowTimer = 0;
        bankCombo();
      }
      const impulse = penalized ? JUMP_IMPULSE * PRESS_JUMP_MULT : JUMP_IMPULSE;
      executeJump(impulse, false);
    }

    // Move player
    const prevY = player.y;
    player.x += player.vx * dt;

    const groundY = getTerrainY(player.x);
    const slopeAngle = getTerrainAngle(player.x);

    if (player.grounded) {
      player.y = groundY;
      player.vy = player.vx * getTerrainSlope(player.x);
      player.angle = lerp(player.angle, slopeAngle, clamp(dt * 18, 0, 1));
      player.angVel = 0;
      player.spinning = false;

      // Leave carved snow trail & spray snow from board tail
      appendTrailPoint(player.x, player.y);
      if (Math.random() < 0.72) {
        spawnCarveSnow(player.x, player.y, player.vx);
      }

      // Clean riding slowly pushes the avalanche back
      avalancheThreat = Math.max(0.05, avalancheThreat - 0.036 * dt);

      // Update press window, post-press grace & jump penalty timers
      if (player.pressWindowTimer > 0) {
        player.pressWindowTimer = Math.max(0, player.pressWindowTimer - dt);
      }
      if (player.pressReleaseGraceTimer > 0) {
        player.pressReleaseGraceTimer = Math.max(0, player.pressReleaseGraceTimer - dt);
      }
      if (player.pressJumpPenaltyTimer > 0) {
        player.pressJumpPenaltyTimer = Math.max(0, player.pressJumpPenaltyTimer - dt);
      }

      // Trigger Tailpress (Left) or Nosepress (Right) ONLY on fresh press inside the strict 0.15s landing window!
      if (!player.activePress && player.pressWindowTimer > 0) {
        if (input.justPressedGrab === 'ArrowLeft' || input.justPressedGrab === 'ArrowRight') {
          const pressType = input.justPressedGrab === 'ArrowLeft' ? 'tail' : 'nose';
          const fresh = evaluateTrickFreshness('press:' + pressType);

          player.activePress = pressType;
          player.pressKey = input.justPressedGrab;
          player.pressWindowTimer = 0;
          player.pressReleaseGraceTimer = 0;
          player.pressTime = 0;
          player.pressFreshMult = fresh.freshnessMult;
          player.pressScoreBank = 0;
          player.pressScoreAwarded = 0;

          // Bridge the THPS Combo Line just like a Tony Hawk Manual!
          const starterPts = Math.round(45 * fresh.freshnessMult);
          player.comboBankPts += starterPts;
          player.comboLineCount++;
          if (player.comboMult === 0) {
            player.comboMult = 1;
          } else if (fresh.staleLevel === 0) {
            player.comboMult = Math.min(MAX_COMBO_MULT, player.comboMult + 1);
          }

          audio.playPressLock();
          spawnSnowBurst(player.x, groundY, 10, 0.75);
          spawnSparkles(player.x, groundY - 4, [pressType === 'tail' ? '#a8ff3e' : '#ffae42', '#ffffff'], 8);
        }
      }

      // Sustain active Nosepress / Tailpress while key/touch stays held (feeds live THPS Combo Bank!)
      if (player.activePress) {
        if (isPressKeyHeld(player.pressKey)) {
          player.pressTime += dt;
          const styleRate = PRESS_PTS_PER_SEC * player.pressFreshMult;
          player.pressScoreBank += styleRate * dt;
          const wholePts = Math.floor(player.pressScoreBank);
          if (wholePts > player.pressScoreAwarded) {
            player.comboBankPts += (wholePts - player.pressScoreAwarded);
            player.pressScoreAwarded = wholePts;
          }

          // Extra edgy snow spray + style sparks while pressing
          if (Math.random() < 0.75) {
            spawnCarveSnow(player.x, player.y, player.vx * 1.3);
          }
          if (Math.random() < 0.35) {
            particles.push({
              x: player.x + (player.activePress === 'nose' ? 5 : -5),
              y: player.y - 2,
              vx: -player.vx * 0.25 + randRange(-12, 12),
              vy: -randRange(14, 32),
              life: 0.26,
              maxLife: 0.26,
              size: 1,
              color: player.activePress === 'tail' ? '#a8ff3e' : '#ffae42',
              gravity: 110
            });
          }
        } else {
          // Released press on flat snow -> brief 0.12s grace to jump or safely cash out!
          endPress(false);
        }
      }

      // Auto-bank (Cash Out!) THPS Combo once landing link window & post-press grace expire cleanly on snow
      if (!player.activePress && player.comboBankPts > 0 && player.pressWindowTimer <= 0 && player.pressReleaseGraceTimer <= 0) {
        bankCombo();
      }
    } else {
      // Airborne physics
      player.airTime += dt;
      player.vy += GRAVITY * dt;
      player.y += player.vy * dt;

      if (player.diagReleaseGraceTimer > 0) {
        player.diagReleaseGraceTimer = Math.max(0, player.diagReleaseGraceTimer - dt);
      }

      // 8-way Arrow-key Grab handling (4 cardinal + 4 diagonal grabs, with clean diagonal release guard!)
      const heldGrabKey = getHeldGrabKey();
      const targetGrab = (heldGrabKey && GRABS[heldGrabKey]) ? GRABS[heldGrabKey] : null;

      if (targetGrab) {
        // Guard: if player just released 1 of 2 keys from a diagonal grab, pause briefly instead of
        // accidentally triggering a brand-new cardinal grab milliseconds before touchdown!
        const droppingFromDiag = player.activeGrab && player.activeGrab.isDiag && !targetGrab.isDiag;
        if (droppingFromDiag) {
          player.activeGrab = null;
          player.grabHoldTime = 0;
          player.grabLocked = false;
          player.diagReleaseGraceTimer = DIAG_RELEASE_GRACE;
          player.grabRecoveryTimer = GRAB_RELEASE_GRACE;
        } else if (player.diagReleaseGraceTimer <= 0 || targetGrab.isDiag) {
          player.diagReleaseGraceTimer = 0;
          if (!player.activeGrab || player.activeGrab.id !== targetGrab.id) {
            player.activeGrab = targetGrab;
            player.grabHoldTime = 0;
            player.grabLocked = false;
          }
          player.grabHoldTime += dt;
          player.grabRecoveryTimer = 0;

          if (!player.grabLocked && player.grabHoldTime >= GRAB_MIN_HOLD) {
            player.grabLocked = true;
            const isNewGrabInAir = player.airGrabs.indexOf(targetGrab.id) === -1;
            if (isNewGrabInAir) {
              player.airGrabs.push(targetGrab.id);
            }
            player.airGrabLastName = targetGrab.name;
            audio.playGrabLock(player.airGrabs.length);
            spawnSparkles(player.x, player.y - 6, [targetGrab.color, '#ffffff', '#ffe761'], player.airGrabs.length >= 3 ? 14 : 8);
          }

          if (player.grabLocked) {
            player.airGrabHoldTotal += dt;
            if (Math.random() < 0.48) {
              particles.push({
                x: player.x + randRange(-5, 5),
                y: player.y - 5 + randRange(-4, 4),
                vx: -player.vx * 0.14 + randRange(-10, 10),
                vy: randRange(-12, 10),
                life: 0.26,
                maxLife: 0.26,
                size: 1,
                color: targetGrab.color,
                gravity: 20
              });
            }
          }
        }
      } else if (player.activeGrab) {
        // Grab released — brief un-tuck recovery needed before clean touchdown
        player.activeGrab = null;
        player.grabHoldTime = 0;
        player.grabLocked = false;
        player.grabRecoveryTimer = GRAB_RELEASE_GRACE;
      }

      if (!player.activeGrab && player.grabRecoveryTimer > 0) {
        player.grabRecoveryTimer = Math.max(0, player.grabRecoveryTimer - dt);
      }

      // Holding the button in the air triggers a stylish Backflip spin
      if (input.holding) {
        player.holdAirTime += dt;
      }

      const wantsSpin = input.holding && (player.holdAirTime >= HOLD_SPIN_DELAY || player.airTime >= 0.16);

      if (wantsSpin) {
        player.spinning = true;
        // Grabbing tucks tighter (+18%) and Beer Buff speeds up spin (+30%) for extra flips!
        let spinMult = 1.0;
        if (player.activeGrab) spinMult *= GRAB_SPIN_MULT;
        if (player.beerSpinTimer > 0) spinMult *= BEER_SPIN_MULT;
        const targetSpinSpeed = FLIP_SPEED * spinMult;
        player.angVel = lerp(player.angVel, targetSpinSpeed, clamp(dt * 20, 0, 1));
        const deltaSpin = player.angVel * dt;
        player.angle += deltaSpin;
        player.totalSpin += Math.abs(deltaSpin);

        // Emit sparkle trail during spin (richer golden foam trail while beer spin buff is active!)
        if (Math.random() < (player.beerSpinTimer > 0 ? 0.85 : 0.55)) {
          particles.push({
            x: player.x + randRange(-5, 5),
            y: player.y - 6 + randRange(-5, 5),
            vx: -player.vx * 0.15 + randRange(-14, 14),
            vy: randRange(-14, 14),
            life: player.beerSpinTimer > 0 ? 0.30 : 0.24,
            maxLife: 0.30,
            size: (player.beerSpinTimer > 0 && Math.random() < 0.45) ? 2 : 1,
            color: player.beerSpinTimer > 0
              ? (Math.random() < 0.6 ? '#ffe761' : '#f5a623')
              : (Math.random() < 0.5 ? '#ffe761' : '#ffffff'),
            gravity: 20
          });
        }

        // Play audio feedback when each full 360° backflip locks in mid-air
        const completedNow = Math.floor((player.totalSpin + 0.52) / (Math.PI * 2));
        if (completedNow > player.announcedFlips) {
          player.announcedFlips = completedNow;
          audio.playFlipTick(completedNow);
        }
      } else {
        player.spinning = false;
        // Rapid angular damping when button is released
        player.angVel *= Math.pow(0.015, dt);
        player.angle += player.angVel * dt;

        if (player.activeGrab) {
          // Holding a grab disables auto-leveling and tweaks the board angle!
          const rel = normalizeAngle(player.angle - (slopeAngle + player.activeGrab.tilt));
          if (Math.abs(rel) < 1.1 && Math.abs(player.angVel) < 2.2) {
            player.angle = lerp(player.angle, player.angle - rel, clamp(dt * 5.0, 0, 1));
          }
        } else if (player.grabRecoveryTimer <= 0) {
          // Gentle auto-leveling only when grab is released and near safe landing angle
          const rel = normalizeAngle(player.angle - slopeAngle);
          if (Math.abs(rel) < 0.92 && Math.abs(player.angVel) < 2.2) {
            player.angle = lerp(player.angle, player.angle - rel, clamp(dt * 8.5, 0, 1));
          }
        }
      }

      // Check landing on the snow slope
      if (player.y >= groundY && player.vy > player.vx * getTerrainSlope(player.x) - 10) {
        handleLanding(groundY, slopeAngle, prevY);
      }
    }

    // Check collisions with ramps, obstacles, and collectibles
    if (gameState === STATE.PLAYING) {
      updateSkiers(dt);
      checkObstacles();
      checkCollectibles();
      populateAhead();
      cleanupBehind();

      // Update live score
      totalScore = Math.floor(distanceMeters) + trickScore;
      if (totalScore > highScore) {
        highScore = totalScore;
        newRecordFlag = true;
      }

      // Check if avalanche caught up to the rider
      if (avalancheThreat >= 1.0) {
        avalancheThreat = 1.0;
        triggerGameOver(pickQuote('crashAvalanche', 'SMETLA TĚ LAVINA!'));
        return;
      }
    }

    // Smoothly track avalanche visual wall
    avalancheDisplay = lerp(avalancheDisplay, avalancheThreat, clamp(dt * 5.2, 0, 1));

    // Smooth camera tracking
    const playerScreenX = 94 + avalancheDisplay * 16;
    cam.x = player.x - playerScreenX;

    // Follow terrain smoothly, lifting gently on big ramp jumps so rider stays inside frame
    const desiredGroundScreenY = 106;
    const airHeight = Math.max(0, groundY - player.y);
    const liftOffset = airHeight > 22 ? (airHeight - 22) * 0.65 : 0;
    const targetCamY = groundY - desiredGroundScreenY - liftOffset;
    cam.y = lerp(cam.y, targetCamY, clamp(dt * 9.0, 0, 1));

    // Update continuous Web Audio loops (snow hiss & avalanche rumble)
    const speedRatio = clamp((player.vx - START_SPEED) / (MAX_SPEED - START_SPEED), 0, 1);
    audio.updateContinuous(true, player.grounded, speedRatio, avalancheDisplay, player.activePress !== null);
  }

  function endPress(keepComboOpen) {
    if (!player.activePress) return;
    player.activePress = null;
    player.pressKey = null;
    player.pressTime = 0;
    player.pressFreshMult = 1.0;
    player.pressScoreBank = 0;
    player.pressScoreAwarded = 0;
    player.pressJumpPenaltyTimer = PRESS_JUMP_PENALTY_GRACE;

    if (!keepComboOpen && player.comboBankPts > 0) {
      // Brief grace so releasing press on flat snow lets you ollie OR safely bank the combo!
      player.pressReleaseGraceTimer = PRESS_RELEASE_GRACE;
    }
  }

  function evaluateTrickFreshness(trickKey) {
    const isConsecutiveRepeat = trickKey === player.lastTrickKey;
    player.sameTrickStreak = isConsecutiveRepeat ? (player.sameTrickStreak + 1) : 1;

    let recentCount = 0;
    for (let i = 0; i < player.recentTricks.length; i++) {
      if (player.recentTricks[i] === trickKey) recentCount++;
    }

    // 0 = FRESH (100% + raises combo), 1 = REPEAT (50%, freezes combo), 2 = STALE (25%, caps combo)
    let staleLevel = 0;
    if (player.sameTrickStreak >= 3 || recentCount >= 2) {
      staleLevel = 2;
    } else if (isConsecutiveRepeat || recentCount >= 1) {
      staleLevel = 1;
    }

    player.lastTrickKey = trickKey;
    player.recentTricks.push(trickKey);
    if (player.recentTricks.length > RECENT_TRICK_WINDOW) {
      player.recentTricks.shift();
    }
    player.lastStaleLevel = staleLevel;

    const freshnessMult = staleLevel === 0 ? 1.0 : (staleLevel === 1 ? 0.5 : 0.25);
    return { staleLevel: staleLevel, freshnessMult: freshnessMult };
  }

  function buildTrickSignature(flips, grabs) {
    const flipPart = flips > 0 ? ('f' + Math.min(flips, 3)) : '';
    let grabPart = '';
    if (grabs.length === 1) {
      grabPart = 'g:' + grabs[0];
    } else if (grabs.length >= 2) {
      grabPart = 'g:' + grabs.slice().sort().join('+');
    }
    if (flipPart && grabPart) return flipPart + '_' + grabPart;
    return flipPart || grabPart;
  }

  function bankCombo() {
    if (player.comboBankPts <= 0) return;
    const mult = Math.max(1, player.comboMult);
    const totalEarned = Math.round(player.comboBankPts * mult);
    const wasMultiPart = player.comboLineCount >= 2 || mult >= 2;

    trickScore += totalEarned;
    if (mult > maxCombo) {
      maxCombo = mult;
    }

    if (wasMultiPart) {
      // Big Tony Hawk cash-out celebration!
      player.boostTimer = Math.max(player.boostTimer, Math.min(2.6, 1.0 + mult * 0.22));
      avalancheThreat = Math.max(0.04, avalancheThreat - Math.min(0.45, 0.08 * mult));
      audio.playComboCashout(mult);
      addPopup(player.x, player.y - 24, '+' + totalEarned + ' COMBO X' + mult + '!', '#ffe761');
      addPopup(player.x, player.y - 38, pickQuote('comboHype', 'ČISTÝ STYL!'), '#a8ff3e');
      spawnSparkles(player.x, player.y - 10, ['#ffe761', '#ff70e0', '#4ef2ff', '#a8ff3e'], 22);
      addCameraShake(0.14, 2.4);
    }

    player.comboBankPts = 0;
    player.comboMult = 0;
    player.comboLineCount = 0;
    player.lastStaleLevel = 0;
  }

  function bailCombo(showNotice) {
    const lostBigCombo = player.comboBankPts > 0 && (player.comboLineCount >= 2 || player.comboMult >= 2 || player.activePress !== null);
    if (player.activePress) {
      player.activePress = null;
      player.pressKey = null;
      player.pressTime = 0;
      player.pressScoreBank = 0;
      player.pressScoreAwarded = 0;
    }
    player.comboBankPts = 0;
    player.comboMult = 0;
    player.comboLineCount = 0;
    player.pressWindowTimer = 0;
    player.pressReleaseGraceTimer = 0;
    player.lastStaleLevel = 0;

    if (showNotice && lostBigCombo) {
      audio.playComboBail();
      addPopup(player.x, player.y - 34, 'COMBO ZTRACENO!', '#ff4d6d');
    }
  }

  function handleLanding(groundY, slopeAngle) {
    const relAngle = Math.abs(normalizeAngle(player.angle - slopeAngle));
    const landedHoldingGrab = player.activeGrab !== null && player.grabHoldTime >= 0.04 && player.diagReleaseGraceTimer <= 0;
    const lateGrabRelease = !landedHoldingGrab && player.grabRecoveryTimer > 0 && player.diagReleaseGraceTimer <= 0;
    const airGrabsSnapshot = player.airGrabs.slice();
    const airGrabLastName = player.airGrabLastName;
    const airGrabHoldTotal = player.airGrabHoldTotal;

    player.y = groundY;
    player.activeGrab = null;
    player.grabHoldTime = 0;
    player.grabLocked = false;
    player.grabRecoveryTimer = 0;
    player.diagReleaseGraceTimer = 0;
    player.airGrabs = [];
    player.airGrabLastName = '';
    player.airGrabHoldTotal = 0;

    // 1a. Landing while still holding a grab -> Crash!
    if (landedHoldingGrab) {
      player.grounded = true;
      bailCombo(false);
      triggerGameOver(pickQuote('crashGrab', 'NEPUSTIL JSI GRAB!'));
      return;
    }

    // 1b. Head-first / upside-down crash -> Game Over
    if (relAngle > ROUGH_LAND_RAD) {
      player.grounded = true;
      bailCombo(false);
      triggerGameOver(pickQuote('crashHead', 'PÁD NA HLAVU!'));
      return;
    }

    const completedFlips = Math.floor((player.totalSpin + 0.52) / (Math.PI * 2));
    const impactSpeed = Math.max(0, player.vy - player.vx * getTerrainSlope(player.x));

    // 2. Rough / sloppy landing (bad angle OR released grab a split-second too late) -> BAIL COMBO!
    if (relAngle > CLEAN_LAND_RAD || lateGrabRelease) {
      player.grounded = true;
      player.angle = slopeAngle;
      player.angVel = 0;
      player.spinning = false;
      bailCombo(true);
      player.stumbleTimer = 0.65;
      player.vx = Math.max(START_SPEED * 0.78, player.vx - 30);
      avalancheThreat = Math.min(1.0, avalancheThreat + 0.30);

      audio.playLand(true, 0, false, 1, 0);
      addCameraShake(0.22, 3.2);
      spawnSnowBurst(player.x, groundY, 24, 1.2);
      addPopup(player.x, groundY - 22, lateGrabRelease ? 'POZDNÍ PUŠTĚNÍ!' : pickQuote('roughLand', 'TĚSNÝ DOPAD!'), '#ff8c42');
      snowTrail.push([{ x: player.x, y: groundY }]);
      return;
    }

    // 3. Clean landing!
    player.grounded = true;
    player.angle = slopeAngle;
    player.angVel = 0;
    player.spinning = false;
    // Open the strict 0.15s window to lock into Tailpress (Left) or Nosepress (Right) and bridge the combo!
    player.pressWindowTimer = PRESS_WINDOW;

    const grabCount = airGrabsSnapshot.length;
    const hadGrab = grabCount > 0;
    const burstCount = clamp(Math.floor(10 + impactSpeed * 0.08), 10, 26);
    spawnSnowBurst(player.x, groundY, burstCount, 0.95);
    snowTrail.push([{ x: player.x, y: groundY }]);

    if (completedFlips > 0 || hadGrab) {
      flipsLanded += completedFlips;
      grabsLanded += grabCount;

      const trickKey = buildTrickSignature(completedFlips, airGrabsSnapshot);
      const fresh = evaluateTrickFreshness(trickKey);
      const staleLevel = fresh.staleLevel;
      const freshnessMult = fresh.freshnessMult;

      let flipPts = 0;
      if (completedFlips > 0) {
        flipPts = completedFlips === 1 ? 250 : (completedFlips === 2 ? 600 : 1100 + (completedFlips - 3) * 500);
      }

      let grabPts = 0;
      if (hadGrab) {
        Object.keys(GRABS).forEach(function (k) {
          if (airGrabsSnapshot.indexOf(GRABS[k].id) !== -1) {
            grabPts += GRABS[k].basePts;
          }
        });
        grabPts += Math.round(airGrabHoldTotal * 220);
      }

      // Escalating Multi-Grab bonus & air multiplier for 2, 3, 4+ distinct grabs in ONE jump!
      let multiGrabBonus = 0;
      let airMult = 1.0;
      if (grabCount === 1) {
        airMult = completedFlips > 0 ? 1.5 : 1.0;
      } else if (grabCount === 2) {
        airMult = completedFlips > 0 ? 2.0 : 1.4;
        multiGrabBonus = 100;
      } else if (grabCount === 3) {
        airMult = completedFlips > 0 ? 2.6 : 1.85;
        multiGrabBonus = 300;
      } else if (grabCount >= 4) {
        airMult = (completedFlips > 0 ? 3.2 : 2.3) + (grabCount - 4) * 0.45;
        multiGrabBonus = 600 + (grabCount - 4) * 250;
      }

      const baseEarned = Math.max(25, Math.round((flipPts + grabPts + multiGrabBonus) * airMult * freshnessMult));

      // Feed into live THPS Combo Bank! (Will cash out in 0.15s unless bridged via Tailpress/Nosepress!)
      player.comboBankPts += baseEarned;
      player.comboLineCount++;
      if (player.comboMult === 0) {
        player.comboMult = 1;
      } else if (staleLevel === 0) {
        player.comboMult = Math.min(MAX_COMBO_MULT, player.comboMult + 1);
      }

      // Speed boost & avalanche pushback on clean trick stomp
      const baseBoost = (completedFlips > 0 && hadGrab) ? 1.75 : (completedFlips > 0 ? 1.35 : 0.95);
      const baseAvPush = (completedFlips * 0.16) + (grabCount * 0.10) + ((completedFlips > 0 && hadGrab) ? 0.08 : 0);
      player.boostTimer = Math.max(player.boostTimer, baseBoost * freshnessMult);
      avalancheThreat = Math.max(0.04, avalancheThreat - baseAvPush * freshnessMult);

      audio.playLand(false, completedFlips, hadGrab, player.comboMult, staleLevel);

      let label;
      let popupColor = '#ffe761';
      if (staleLevel === 2) {
        label = '+' + baseEarned + ' ' + pickQuote('staleTrick', 'OJETÝ TRIK!');
        popupColor = '#d47a88';
      } else if (staleLevel === 1) {
        label = '+' + baseEarned + ' ' + pickQuote('staleTrick', 'OPAK! 50%');
        popupColor = '#ff9b54';
      } else {
        let grabLabel = airGrabLastName;
        if (grabCount === 2) grabLabel = 'DOUBLE GRAB';
        else if (grabCount === 3) grabLabel = 'TRIPLE GRAB';
        else if (grabCount >= 4) grabLabel = grabCount + 'X MEGA GRAB';

        if (completedFlips > 0 && hadGrab) {
          const flipPrefix = completedFlips === 1 ? 'FLIP' : (completedFlips + 'X FLIP');
          label = '+' + baseEarned + ' ' + flipPrefix + '+' + grabLabel + '!';
          popupColor = '#ff70e0';
        } else if (completedFlips > 0) {
          const flipName = completedFlips === 1 ? 'BACKFLIP' : (completedFlips === 2 ? 'DOUBLE FLIP' : 'MEGA FLIP');
          label = '+' + baseEarned + ' ' + flipName + '!';
        } else {
          label = '+' + baseEarned + ' ' + (grabCount === 1 ? (airGrabLastName + ' GRAB') : grabLabel) + '!';
          popupColor = grabCount >= 3 ? '#ff70e0' : '#4ef2ff';
        }
      }

      addPopup(player.x, groundY - 24, label, popupColor);
      if (staleLevel === 0) {
        spawnSparkles(player.x, groundY - 10, [popupColor, '#ffe761', '#ffffff', '#4ef2ff'], grabCount >= 3 ? 24 : (hadGrab ? 18 : 14));
        addCameraShake(0.11, (grabCount >= 3 || (completedFlips > 0 && hadGrab)) ? 2.2 : 1.6);
      }
    } else {
      audio.playLand(false, 0, false, 1, 0);
      if (impactSpeed > 140) {
        addCameraShake(0.08, 1.2);
      }
    }
  }

  function updateSkiers(dt) {
    for (let i = 0; i < obstacles.length; i++) {
      const ob = obstacles[i];
      if (ob.type !== 'skier' || ob.hitState !== null) continue;

      // Stop sliding forward if close to the next obstacle ahead so skiers never clip into trees/rocks
      let canSlide = true;
      for (let j = i + 1; j < obstacles.length; j++) {
        const ahead = obstacles[j];
        if (ahead.x > ob.x && ahead.x - ob.x < 34) {
          canSlide = false;
          break;
        }
      }

      if (canSlide) {
        ob.x += ob.vx * dt;
        ob.y = getTerrainY(ob.x);
        ob.animTimer += dt;

        // Subtle snow puffs behind moving skis
        if (Math.random() < 0.22 && ob.x > cam.x - 10 && ob.x < cam.x + WIDTH + 10) {
          particles.push({
            x: ob.x - 6,
            y: ob.y - 1,
            vx: -randRange(6, 16),
            vy: -randRange(5, 14),
            life: 0.22,
            maxLife: 0.22,
            size: 1,
            color: '#ffffff',
            gravity: 90
          });
        }
      }
    }
  }

  function checkObstacles() {
    // Rider collision capsule center (above board contact point)
    const riderCenterX = player.x;
    const riderBottomY = player.y;
    const riderHeight = player.spinning ? 10 : 13;
    const riderTopY = riderBottomY - riderHeight;

    for (let i = 0; i < obstacles.length; i++) {
      const ob = obstacles[i];
      const dx = riderCenterX - ob.x;

      if (ob.type === 'ramp') {
        // Trigger launch smoothly as rider travels over the ramp surface
        if (ob.id !== player.lastRampId && dx >= -11 && dx <= 13) {
          const heightAboveGround = ob.y - riderBottomY;
          if (heightAboveGround <= 10 && player.vy >= player.vx * getTerrainSlope(player.x) - 40) {
            player.lastRampId = ob.id;
            if (player.activePress) {
              endPress(true);
            } else if (player.pressReleaseGraceTimer > 0) {
              player.pressReleaseGraceTimer = 0;
            } else if (player.comboBankPts > 0) {
              player.pressWindowTimer = 0;
              bankCombo();
            }
            const isSuper = player.jumpBufferTimer > 0 || input.holding;
            const impulse = isSuper ? RAMP_SUPER_IMPULSE : RAMP_IMPULSE;
            executeJump(impulse, true);
            audio.playRampBoost(isSuper);
            if (isSuper) {
              addPopup(player.x, player.y - 22, pickQuote('superJump', 'SUPER SKOK!'), '#4ef2ff');
            }
          }
        }
        continue;
      }

      if (ob.type === 'skier') {
        if (ob.hitState !== null) continue;
        const halfSkierW = ob.coreW * 0.5 + 3;
        if (Math.abs(dx) > halfSkierW + 2) continue;

        const obBaseY = ob.y;
        const obCoreTopY = obBaseY - ob.coreH;
        const obTapTopY = obBaseY - ob.coreH - ob.grazeH;

        // 1. Tap / bonk the skier from above -> SPEED BOOST + bounce + links into THPS Combo!
        if (riderBottomY > obTapTopY && riderBottomY <= obCoreTopY + 3) {
          ob.hitState = 'bonked';
          ob.vx = 0;
          player.comboBankPts += 150;
          player.comboLineCount++;
          player.comboMult = player.comboMult === 0 ? 1 : Math.min(MAX_COMBO_MULT, player.comboMult + 1);
          player.boostTimer = Math.max(player.boostTimer, 1.65);
          player.vx = Math.min(MAX_SPEED + 26, player.vx + 24);
          avalancheThreat = Math.max(0.04, avalancheThreat - 0.12);

          const groundVy = player.vx * getTerrainSlope(player.x);
          player.vy = Math.min(player.vy, groundVy - 116);
          player.grounded = false;

          audio.playSkierBonk();
          addCameraShake(0.10, 1.8);
          spawnSparkles(ob.x, obCoreTopY, ['#ffe761', '#4ef2ff', '#ffffff'], 16);
          addPopup(ob.x, obTapTopY - 12, '+150 ' + pickQuote('skierTap', 'BONK! TURBO!'), '#4ef2ff');
          continue;
        }

        // 2. Direct slam into the skier -> slow down & bail unbanked combo!
        if (Math.abs(dx) <= halfSkierW && riderBottomY > obCoreTopY + 3 && riderTopY < obBaseY - 1) {
          ob.hitState = 'crashed';
          ob.vx = 0;
          bailCombo(true);
          player.stumbleTimer = 0.65;
          player.vx = Math.max(START_SPEED * 0.78, player.vx - 30);
          avalancheThreat = Math.min(1.0, avalancheThreat + 0.30);

          audio.playLand(true, 0, false, 1, 0);
          audio.playGraze();
          addCameraShake(0.24, 3.4);
          spawnSnowBurst(ob.x, ob.y - 3, 24, 1.25);
          spawnSparkles(ob.x, ob.y - 6, ['#ffe761', '#2ce8f5', '#ffffff'], 10);
          addPopup(ob.x, ob.y - 22, pickQuote('skierHit', 'SRAZIL JSI LYŽAŘE!'), '#ff8c42');
        }
        continue;
      }

      // Skip if horizontally outside obstacle bounds
      const halfCoreW = ob.coreW * 0.5 + 3;
      if (Math.abs(dx) > halfCoreW + 2) continue;

      const obBaseY = ob.y;
      const obCoreTopY = obBaseY - ob.coreH;
      const obGrazeTopY = obBaseY - ob.coreH - ob.grazeH;

      // 1. Check lethal core collision
      if (Math.abs(dx) <= halfCoreW && riderBottomY > obCoreTopY + 2 && riderTopY < obBaseY - 1) {
        bailCombo(false);
        triggerGameOver(ob.isPine ? pickQuote('crashTree', 'NÁRAZ DO STROMU!') : pickQuote('crashRock', 'NÁRAZ DO SKÁLY!'));
        return;
      }

      // 2. Check top graze zone (skimming the top of a pine or boulder)
      if (!ob.grazed && Math.abs(dx) <= halfCoreW + 1 && riderBottomY > obGrazeTopY && riderBottomY <= obCoreTopY + 3) {
        ob.grazed = true;
        bailCombo(true);
        player.stumbleTimer = 0.65;
        player.vx = Math.max(START_SPEED * 0.78, player.vx - 24);
        avalancheThreat = Math.min(1.0, avalancheThreat + 0.30);

        // Give a tiny hop so the rider clears the grazed top cleanly
        const groundVy = player.vx * getTerrainSlope(player.x);
        player.vy = Math.min(player.vy, groundVy - 68);
        player.grounded = false;

        audio.playGraze();
        addCameraShake(0.20, 3.0);
        spawnGrazeParticles(ob.x, obGrazeTopY + 2, ob.isPine);
        addPopup(ob.x, obGrazeTopY - 12, pickQuote('graze', 'ZAVADIL!'), '#ff4d6d');
      }
    }
  }

  function checkCollectibles() {
    const rx = player.x;
    const ry = player.y - 7;

    for (let i = 0; i < collectibles.length; i++) {
      const c = collectibles[i];
      if (c.collected) continue;

      const dx = rx - c.x;
      const dy = ry - c.y;
      const hitRadius = c.type === 'energyCan' ? 12 : 11;

      if (dx * dx + dy * dy <= hitRadius * hitRadius) {
        c.collected = true;
        coinsCollected++;

        if (c.type === 'energyCan') {
          trickScore += 250;
          player.boostTimer = Math.max(player.boostTimer, 1.8);
          player.beerSpinTimer = BEER_SPIN_DURATION;
          avalancheThreat = Math.max(0.04, avalancheThreat - 0.16);
          audio.playEnergyCan();
          spawnSparkles(c.x, c.y, ['#ffe761', '#f5a623', '#ffffff'], 14);
          addPopup(c.x, c.y - 10, '+250 ' + pickQuote('energyBoost', 'PIVO!'), '#ffe761');
        } else {
          trickScore += 100;
          audio.playCoin();
          spawnSparkles(c.x, c.y, ['#ffe761', '#f5a623', '#ffffff'], 10);
          addPopup(c.x, c.y - 8, '+100', '#ffe761', true);
        }
      }
    }
  }

  function appendTrailPoint(x, y) {
    if (snowTrail.length === 0) {
      snowTrail.push([]);
    }
    const seg = snowTrail[snowTrail.length - 1];
    if (seg.length === 0 || x - seg[seg.length - 1].x >= 3) {
      seg.push({ x: x, y: y });
    }
  }

  function cleanupBehind() {
    const cullX = cam.x - 90;

    while (obstacles.length > 0 && obstacles[0].x < cullX) {
      obstacles.shift();
    }
    while (collectibles.length > 0 && collectibles[0].x < cullX) {
      collectibles.shift();
    }

    // Trim old snow trail segments off-screen
    while (snowTrail.length > 0) {
      const seg = snowTrail[0];
      if (seg.length === 0) {
        if (snowTrail.length > 1) snowTrail.shift();
        else break;
      } else if (seg[seg.length - 1].x < cullX) {
        snowTrail.shift();
      } else {
        while (seg.length > 2 && seg[1].x < cullX) {
          seg.shift();
        }
        break;
      }
    }
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  function updatePopups(dt) {
    for (let i = popups.length - 1; i >= 0; i--) {
      const p = popups[i];
      p.life -= dt;
      if (p.life <= 0) {
        popups.splice(i, 1);
        continue;
      }
      p.x += (p.vx || 0) * dt;
      p.y += p.vy * dt;
      p.vy *= Math.pow(p.isBadge ? 0.14 : 0.2, dt);
    }
  }

  // --- Rendering (Pixel-Sharp 320x180) ---
  function render() {
    ctx.imageSmoothingEnabled = false;

    // Calculate screen shake offset
    let shakeX = 0;
    let shakeY = 0;
    if (cam.shakeTime > 0) {
      shakeX = Math.round(randRange(-cam.shakeMag, cam.shakeMag));
      shakeY = Math.round(randRange(-cam.shakeMag, cam.shakeMag));
    }

    ctx.save();
    ctx.translate(shakeX, shakeY);

    const w = weatherState.current;
    drawSky();
    drawParallaxLayer(farMountains, 0.06, 98, w.farBodyCss, w.farCapCss, false, w.bgPineCss);
    drawParallaxLayer(midMountains, 0.17, 118, w.midBodyCss, w.midCapCss, false, w.bgPineCss);
    drawParallaxLayer(nearHills, 0.36, 138, w.nearBodyCss, w.nearCapCss, true, w.bgPineCss);

    drawTerrain();
    drawSnowTrail();
    drawObstacles();
    drawCollectibles();
    drawPlayer();
    drawParticles();
    drawAvalanche();
    drawSnowfall();

    ctx.restore();

    // Draw readable callout popups ABOVE avalanche & snowstorm (un-shaken)
    drawPopups();

    // Crisp un-shaken HUD & overlays
    if (gameState === STATE.TITLE) {
      drawTitleOverlay();
      if (mobileControlsEnabled && !helpModalOpen) drawMobileControls(0.55);
    } else if (gameState === STATE.PLAYING) {
      drawPlayingHUD();
      if (mobileControlsEnabled && !helpModalOpen) drawMobileControls(1.0);
    } else if (gameState === STATE.GAME_OVER) {
      drawPlayingHUD();
      drawGameOverOverlay();
    }

    if (helpModalOpen) {
      drawHelpOverlay();
    }

    drawTrackButton();
    drawHelpButton();
    drawBoardButton();
    drawPhoneButton();
    drawMuteButton();
  }

  function drawSky() {
    const w = weatherState.current;

    // 1. Crisp banded alpine sky transitioning smoothly across weather stages
    for (let i = 0; i < SKY_BAND_BOUNDS.length; i++) {
      ctx.fillStyle = w.skyCss[i];
      ctx.fillRect(0, SKY_BAND_BOUNDS[i].y, WIDTH, SKY_BAND_BOUNDS[i].h);
    }

    // 2. Aurora Borealis ribbons (40k+ secret polar sky)
    if (w.auroraAlpha > 0.02) {
      for (let x = 0; x < WIDTH; x += 4) {
        const wave1 = Math.sin(x * 0.032 + globalTime * 0.9) * 9;
        const wave2 = Math.cos(x * 0.019 - globalTime * 0.55) * 6;
        const topY = Math.round(14 + wave1 + wave2);
        const ribbonH = Math.round(22 + Math.sin(x * 0.045 + globalTime * 1.2) * 8);
        const pulse = 0.55 + 0.45 * Math.sin(x * 0.06 + globalTime * 1.5);
        const a = w.auroraAlpha * pulse;
        ctx.fillStyle = 'rgba(78, 242, 184, ' + (a * 0.24).toFixed(3) + ')';
        ctx.fillRect(x, topY, 4, ribbonH);
        ctx.fillStyle = 'rgba(78, 242, 255, ' + (a * 0.20).toFixed(3) + ')';
        ctx.fillRect(x, topY + Math.floor(ribbonH * 0.45), 4, Math.floor(ribbonH * 0.45));
        ctx.fillStyle = 'rgba(184, 107, 255, ' + (a * 0.16).toFixed(3) + ')';
        ctx.fillRect(x, Math.max(0, topY - 4), 4, 6);
      }
    }

    // 3. Twinkling night stars + bright evening Hero Star (10k+ & faint dusk at 25k)
    if (w.starAlpha > 0.02) {
      for (let i = 0; i < skyStars.length; i++) {
        const st = skyStars[i];
        const tw = 0.45 + 0.55 * Math.sin(globalTime * st.speed + st.phase);
        const alpha = w.starAlpha * tw;
        if (alpha < 0.08) continue;
        ctx.fillStyle = st.bright
          ? ('rgba(255, 246, 206, ' + alpha.toFixed(3) + ')')
          : ('rgba(214, 234, 255, ' + (alpha * 0.85).toFixed(3) + ')');
        ctx.fillRect(st.x, st.y, 1, 1);
      }

      // Subtle shooting star streak
      if (shootingStar.active) {
        const lifeRatio = clamp(shootingStar.life / shootingStar.maxLife, 0, 1);
        const sa = w.starAlpha * lifeRatio;
        const sx = Math.round(shootingStar.x);
        const sy = Math.round(shootingStar.y);
        ctx.fillStyle = 'rgba(255, 255, 255, ' + sa.toFixed(3) + ')';
        ctx.fillRect(sx, sy, 2, 1);
        ctx.fillStyle = 'rgba(200, 232, 255, ' + (sa * 0.65).toFixed(3) + ')';
        ctx.fillRect(sx + 2, sy - 1, 2, 1);
        ctx.fillStyle = 'rgba(145, 200, 255, ' + (sa * 0.35).toFixed(3) + ')';
        ctx.fillRect(sx + 5, sy - 2, 2, 1);
      }
    }

    // Prominent twinkling Evening Star (Večernice) at 10k+
    if (w.heroStarAlpha > 0.02) {
      const hx = 248;
      const hy = 28;
      const pulse = 0.78 + 0.22 * Math.sin(globalTime * 3.1);
      const ha = w.heroStarAlpha * pulse;
      const arm = Math.sin(globalTime * 2.4) > 0.2 ? 5 : 4;

      // Soft outer halo
      ctx.fillStyle = 'rgba(180, 224, 255, ' + (ha * 0.22).toFixed(3) + ')';
      ctx.fillRect(hx - 4, hy - 4, 10, 10);
      ctx.fillStyle = 'rgba(255, 246, 200, ' + (ha * 0.38).toFixed(3) + ')';
      ctx.fillRect(hx - 2, hy - 2, 6, 6);

      // 4-point crisp pixel sparkle cross
      ctx.fillStyle = 'rgba(255, 248, 214, ' + (ha * 0.92).toFixed(3) + ')';
      ctx.fillRect(hx - arm, hy, arm * 2 + 2, 2);
      ctx.fillRect(hx, hy - arm, 2, arm * 2 + 2);

      // Diagonal glints
      ctx.fillStyle = 'rgba(255, 231, 97, ' + (ha * 0.85).toFixed(3) + ')';
      ctx.fillRect(hx - 2, hy - 2, 1, 1);
      ctx.fillRect(hx + 3, hy - 2, 1, 1);
      ctx.fillRect(hx - 2, hy + 3, 1, 1);
      ctx.fillRect(hx + 3, hy + 3, 1, 1);

      // Pure white 2x2 core
      ctx.fillStyle = 'rgba(255, 255, 255, ' + clamp(ha * 1.1, 0, 1).toFixed(3) + ')';
      ctx.fillRect(hx, hy, 2, 2);
    }

    // 4. Retro pixel winter sun & gentle diagonal sunbeams (emerges warmly at 15k, sets into červánky at 25k)
    if (w.sunAlpha > 0.02) {
      const sunX = 252;
      const sunY = Math.round(w.sunY);

      // Gentle stepped diagonal pixel sunbeams (drawn behind mountains for atmospheric silhouette)
      if (w.sunRayAlpha > 0.02) {
        const rayPulse = 0.85 + 0.15 * Math.sin(globalTime * 1.3);
        const rayAlpha = w.sunRayAlpha * rayPulse * 0.11;
        ctx.fillStyle = rgbaCss(w.sunGlow, rayAlpha);
        const rayOffsets = [-18, 4, 24];
        const rayWidths = [10, 14, 8];
        for (let r = 0; r < rayOffsets.length; r++) {
          for (let stepY = 0; stepY < 96; stepY += 4) {
            const ry = sunY + 4 + stepY;
            if (ry >= HEIGHT) break;
            const rx = Math.round(sunX + rayOffsets[r] - stepY * 0.72);
            ctx.fillRect(rx, ry, rayWidths[r], 4);
          }
        }
      }

      // Layered concentric pixel sun glow
      ctx.fillStyle = rgbaCss(w.sunGlow, w.sunAlpha * 0.18);
      ctx.fillRect(sunX - 15, sunY - 15, 30, 30);
      ctx.fillStyle = rgbaCss(w.sunGlow, w.sunAlpha * 0.34);
      ctx.fillRect(sunX - 10, sunY - 10, 20, 20);
      ctx.fillStyle = rgbaCss(w.sunColor, w.sunAlpha * 0.96);
      ctx.fillRect(sunX - 6, sunY - 6, 12, 12);
      ctx.fillStyle = 'rgba(255, 255, 255, ' + (w.sunAlpha * 0.72).toFixed(3) + ')';
      ctx.fillRect(sunX - 4, sunY - 4, 8, 8);
    }

    // 5. Warm horizon alpenglow shimmer (25k+ červánky)
    if (w.alpenglowAlpha > 0.02) {
      ctx.fillStyle = 'rgba(255, 138, 88, ' + (w.alpenglowAlpha * 0.28).toFixed(3) + ')';
      ctx.fillRect(0, 74, WIDTH, 34);
      ctx.fillStyle = 'rgba(255, 202, 128, ' + (w.alpenglowAlpha * 0.24).toFixed(3) + ')';
      ctx.fillRect(0, 96, WIDTH, 26);
    }

    // 6. Pixel clouds tinted by active weather palette
    for (let i = 0; i < clouds.length; i++) {
      const c = clouds[i];
      const cx = Math.round(c.x);
      const cy = Math.round(c.y);
      ctx.fillStyle = w.cloudTopCss;
      ctx.fillRect(cx + 3, cy, c.w - 6, 3);
      ctx.fillStyle = w.cloudMidCss;
      ctx.fillRect(cx, cy + 2, c.w, 4);
      ctx.fillStyle = w.cloudBotCss;
      ctx.fillRect(cx + 2, cy + 5, c.w - 4, 2);
    }
  }

  function drawParallaxLayer(layer, parallaxFactor, baseScreenY, bodyColor, snowCapColor, withTinyPines, bgPineColor) {
    const scroll = cam.x * parallaxFactor;
    const period = layer.period;

    // Slight gentle downhill tilt in background peaks to harmonize with the mountain slope
    ctx.fillStyle = bodyColor;
    for (let sx = 0; sx < WIDTH; sx += 2) {
      const idx = ((Math.floor(sx + scroll) % period) + period) % period;
      const ridgeH = layer.points[idx];
      const slopeTilt = (sx - WIDTH * 0.5) * 0.05;
      const topY = Math.round(baseScreenY - ridgeH + slopeTilt);

      // Fill mountain silhouette to bottom
      if (topY < HEIGHT) {
        ctx.fillRect(sx, topY, 2, HEIGHT - topY);
        // Crisp snow highlight cap near ridges
        ctx.fillStyle = snowCapColor;
        ctx.fillRect(sx, topY, 2, Math.min(8, Math.max(3, Math.floor(ridgeH * 0.28))));
        ctx.fillStyle = bodyColor;
      }
    }

    // Tiny distant pixel pine silhouettes along the near foothills
    if (withTinyPines) {
      ctx.fillStyle = bgPineColor || '#5d83a8';
      for (let i = 0; i < bgPineOffsets.length; i++) {
        const pine = bgPineOffsets[i];
        let sx = ((pine.x - scroll) % period + period) % period;
        // Wrap around viewport
        if (sx > WIDTH + 10) sx -= period;
        if (sx < -6 || sx > WIDTH + 6) continue;

        const idx = ((Math.floor(pine.x) % period) + period) % period;
        const ridgeH = layer.points[idx];
        const slopeTilt = (sx - WIDTH * 0.5) * 0.05;
        const baseY = Math.round(baseScreenY - ridgeH + slopeTilt) + 2;
        const px = Math.round(sx);
        const h = pine.h;

        ctx.fillRect(px, baseY - h, 1, h);
        ctx.fillRect(px - 1, baseY - h + 2, 3, Math.max(1, h - 3));
        ctx.fillRect(px - 2, baseY - 2, 5, 2);
      }
    }
  }

  function drawTerrain() {
    const w = weatherState.current;
    const hasAlpenglow = w.alpenglowAlpha > 0.04;
    const hasAurora = w.auroraAlpha > 0.04;
    const alpenglowRim = hasAlpenglow ? ('rgba(255, 178, 132, ' + (w.alpenglowAlpha * 0.42).toFixed(3) + ')') : null;
    const auroraRim = hasAurora ? ('rgba(102, 245, 200, ' + (w.auroraAlpha * 0.22).toFixed(3) + ')') : null;

    // Draw column-by-column in 1px crisp pixel strips for razor-sharp sloped snow
    for (let sx = 0; sx < WIDTH; sx++) {
      const wx = cam.x + sx;
      const gy = Math.round(getTerrainY(wx) - cam.y);
      if (gy >= HEIGHT) continue;

      // Top bright snow crust (3px)
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx, gy, 1, 3);
      if (alpenglowRim) {
        ctx.fillStyle = alpenglowRim;
        ctx.fillRect(sx, gy, 1, 2);
      } else if (auroraRim) {
        ctx.fillStyle = auroraRim;
        ctx.fillRect(sx, gy, 1, 2);
      }

      // Soft upper snow layer (8px)
      ctx.fillStyle = '#e0f0fc';
      ctx.fillRect(sx, gy + 3, 1, 8);

      // Mid snow bank (16px)
      ctx.fillStyle = '#bddaf0';
      ctx.fillRect(sx, gy + 11, 1, 16);

      // Deep shaded alpine snowpack to bottom of viewport
      ctx.fillStyle = '#97bede';
      if (gy + 27 < HEIGHT) {
        ctx.fillRect(sx, gy + 27, 1, HEIGHT - (gy + 27));
      }

      // Subtle repeating snow sparkle & drift texture pixels inside the slope
      const hash = ((Math.floor(wx) * 73) ^ (Math.floor(wx * 0.5) * 19)) & 31;
      if (hash === 3 && gy + 7 < HEIGHT) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx, gy + 6, 1, 1);
      } else if (hash === 17 && gy + 18 < HEIGHT) {
        ctx.fillStyle = '#d3e9fa';
        ctx.fillRect(sx, gy + 18, 2, 1);
      }
    }
  }

  function drawSnowTrail() {
    for (let s = 0; s < snowTrail.length; s++) {
      const seg = snowTrail[s];
      if (seg.length < 2) continue;

      for (let i = 0; i < seg.length - 1; i++) {
        const p1 = seg[i];
        const p2 = seg[i + 1];
        const x1 = Math.round(p1.x - cam.x);
        const y1 = Math.round(p1.y - cam.y);
        const x2 = Math.round(p2.x - cam.x);
        const y2 = Math.round(p2.y - cam.y);

        if (x2 < -4 || x1 > WIDTH + 4) continue;

        // Bresenham-style pixel stepping for crisp un-antialiased carved groove
        const steps = Math.max(1, Math.abs(x2 - x1));
        for (let st = 0; st <= steps; st++) {
          const t = st / steps;
          const px = Math.round(lerp(x1, x2, t));
          const py = Math.round(lerp(y1, y2, t));
          // Shadowed carved groove + crisp snow lip
          ctx.fillStyle = '#89b7db';
          ctx.fillRect(px, py + 1, 1, 1);
          ctx.fillStyle = '#b4d6f0';
          ctx.fillRect(px, py + 2, 1, 1);
        }
      }
    }
  }

  function drawObstacles() {
    for (let i = 0; i < obstacles.length; i++) {
      const ob = obstacles[i];
      const sx = ob.x - cam.x;
      const sy = ob.y - cam.y;

      if (sx < -36 || sx > WIDTH + 36) continue;

      if (ob.type === 'ramp') {
        const slopeAng = getTerrainAngle(ob.x);
        global.Sprites.drawSprite(ctx, 'ramp', sx, sy + 3, {
          anchorX: 0.5,
          anchorY: 0.85,
          rotation: slopeAng
        });
      } else if (ob.type === 'skier') {
        const slopeAng = getTerrainAngle(ob.x);
        ctx.fillStyle = 'rgba(52, 86, 124, 0.35)';
        ctx.fillRect(Math.round(sx - 6), Math.round(sy + 1), 12, 2);

        const prefix = ob.variant === 'granny' ? 'granny' : 'skier';
        const skierSprite = ob.hitState !== null
          ? (prefix + 'Crash')
          : ((Math.floor(ob.animTimer * 6) % 2 === 0) ? (prefix + '1') : (prefix + '2'));
        global.Sprites.drawSprite(ctx, skierSprite, sx, sy + 1, {
          anchorX: 0.5,
          anchorY: ob.hitState !== null ? 0.85 : 0.90,
          rotation: slopeAng
        });
      } else {
        // Subtle pixel contact shadow on the snow under each tree/rock
        ctx.fillStyle = 'rgba(72, 108, 148, 0.35)';
        ctx.fillRect(Math.round(sx - ob.w * 0.35), Math.round(sy + 1), Math.round(ob.w * 0.7), 2);

        global.Sprites.drawSprite(ctx, ob.sprite, sx, sy + 2, {
          anchorX: 0.5,
          anchorY: 1.0
        });
      }
    }
  }

  function drawCollectibles() {
    const coinFrame = Math.floor(globalTime * 8) % 4;
    for (let i = 0; i < collectibles.length; i++) {
      const c = collectibles[i];
      if (c.collected) continue;

      const sx = c.x - cam.x;
      const bob = Math.sin(globalTime * 5 + c.phase) * 2;
      const sy = c.y - cam.y + bob;

      if (sx < -16 || sx > WIDTH + 16) continue;

      if (c.type === 'energyCan') {
        // Subtle golden beer glow pixel halo
        if (Math.floor(globalTime * 10) % 2 === 0) {
          ctx.fillStyle = 'rgba(255, 224, 92, 0.32)';
          ctx.fillRect(Math.round(sx - 7), Math.round(sy - 7), 14, 14);
        }
        global.Sprites.drawSprite(ctx, 'energyCan', sx, sy, {
          anchorX: 0.5,
          anchorY: 0.5
        });
      } else {
        global.Sprites.drawSprite(ctx, 'coin' + coinFrame, sx, sy, {
          anchorX: 0.5,
          anchorY: 0.5
        });
      }
    }
  }

  function drawPlayer() {
    const sx = player.x - cam.x;
    const sy = player.y - cam.y;
    const groundSy = getTerrainY(player.x) - cam.y;

    // Grounded or projected air shadow on the snow below the rider
    if (!player.crashed) {
      const height = Math.max(0, groundSy - sy);
      const shadowW = clamp(Math.round(12 - height * 0.08), 4, 12);
      ctx.fillStyle = 'rgba(52, 86, 124, 0.35)';
      ctx.fillRect(Math.round(sx - shadowW / 2), Math.round(groundSy + 1), shadowW, 2);
    }

    // Choose sprite based on player state
    let spriteName = 'riderRide1';
    if (player.crashed) {
      spriteName = 'riderCrash';
    } else if (!player.grounded) {
      if (player.activeGrab) {
        spriteName = player.activeGrab.sprite;
      } else {
        spriteName = player.spinning ? 'riderSpin' : 'riderJump';
      }
    } else if (player.activePress) {
      spriteName = player.activePress === 'tail' ? 'riderTailPress' : 'riderNosePress';
    } else {
      spriteName = (Math.floor(player.animTimer * 9) % 2 === 0) ? 'riderRide1' : 'riderRide2';
    }

    // Visual boost aura when speed-boosted from backflip or energy can
    if (player.boostTimer > 0 && !player.crashed) {
      ctx.fillStyle = 'rgba(78, 242, 255, 0.45)';
      ctx.fillRect(Math.round(sx - 12), Math.round(sy - 8), 6, 1);
      ctx.fillRect(Math.round(sx - 15), Math.round(sy - 5), 8, 1);
    }

    if (player.crashed) {
      global.Sprites.drawSprite(ctx, spriteName, sx, sy + 1, {
        anchorX: 0.5,
        anchorY: 0.85,
        rotation: getTerrainAngle(player.x)
      });
    } else if (!player.grounded) {
      // Rotate seamlessly around rider's center of mass while airborne
      global.Sprites.drawSprite(ctx, spriteName, sx, sy - 6, {
        anchorX: 0.5,
        anchorY: 0.5,
        rotation: player.angle
      });
    } else {
      // Pivot around snowboard base so the board sits crisply on the slope
      global.Sprites.drawSprite(ctx, spriteName, sx, sy + 1, {
        anchorX: 0.5,
        anchorY: 0.90,
        rotation: player.angle
      });
    }

    // Grounded live Nosepress / Tailpress style readout above rider
    if (gameState === STATE.PLAYING && player.grounded && player.activePress) {
      const pressText = (player.activePress === 'tail' ? 'TAILPRESS +' : 'NOSEPRESS +') + player.pressScoreAwarded;
      global.PixelFont.drawText(ctx, pressText, sx, sy - 24, {
        align: 'center',
        color: player.activePress === 'tail' ? '#a8ff3e' : '#ffae42',
        scale: 1
      });
    }

    // Mid-air live trick indicator (Backflip / Grab / Release Warning!)
    if (gameState === STATE.PLAYING && !player.grounded) {
      const heightAboveSnow = groundSy - sy;
      const dangerHoldingGrab = player.activeGrab && heightAboveSnow < 24 && player.vy > 0;

      if (dangerHoldingGrab && Math.floor(globalTime * 16) % 2 === 0) {
        global.PixelFont.drawText(ctx, 'PUSŤ GRAB!', sx, sy - 26, {
          align: 'center',
          color: '#ff4d6d',
          scale: 1
        });
      } else if (player.activeGrab || player.announcedFlips > 0 || player.airGrabs.length > 0) {
        let liveLabel = '';
        let liveColor = '#ffe761';
        if (player.announcedFlips > 0) {
          liveLabel = player.announcedFlips + 'X FLIP';
        }
        const gCount = player.airGrabs.length;
        if (player.activeGrab) {
          const countTag = gCount >= 2 ? (gCount + 'X ') : '';
          liveLabel += (liveLabel ? '+' : '') + countTag + player.activeGrab.name;
          liveColor = player.grabLocked ? player.activeGrab.color : '#ffffff';
        } else if (gCount > 0 && player.announcedFlips === 0) {
          liveLabel = gCount >= 2 ? (gCount + 'X GRAB OK') : (player.airGrabLastName + ' OK');
          liveColor = gCount >= 3 ? '#ff70e0' : '#a8ff3e';
        }
        if (liveLabel) {
          global.PixelFont.drawText(ctx, liveLabel, sx, sy - 25, {
            align: 'center',
            color: liveColor,
            scale: 1
          });
        }
      }
    }
  }

  function drawParticles() {
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const sx = Math.round(p.x - cam.x);
      const sy = Math.round(p.y - cam.y);
      if (sx < -4 || sx > WIDTH + 4 || sy < -4 || sy > HEIGHT + 4) continue;

      ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.fillStyle = p.color;
      ctx.fillRect(sx, sy, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawPopups() {
    for (let i = 0; i < popups.length; i++) {
      const p = popups[i];
      const textW = global.PixelFont.measureText(p.text, 1);
      const halfW = Math.ceil(textW * 0.5) + 6;
      const sx = Math.round(clamp(p.x, halfW, WIDTH - halfW));
      const sy = Math.round(clamp(p.y, 12, HEIGHT - 14));
      const fadeWin = p.fadeWindow || 0.45;
      ctx.globalAlpha = clamp(p.life / fadeWin, 0, 1);

      if (p.isBadge) {
        // High-contrast pixel pill so quotes stay crisp over sky, snow, and avalanche
        const padX = 4;
        const boxW = textW + padX * 2;
        const boxH = 12;
        const bx = Math.round(sx - boxW * 0.5);
        const by = sy - 4;

        ctx.fillStyle = 'rgba(11, 21, 38, 0.82)';
        ctx.fillRect(bx, by, boxW, boxH);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1;
        ctx.strokeRect(bx + 0.5, by + 0.5, boxW - 1, boxH - 1);
      }

      global.PixelFont.drawText(ctx, p.text, sx, sy, {
        align: 'center',
        color: p.color,
        scale: 1
      });
    }
    ctx.globalAlpha = 1;
  }

  function drawAvalanche() {
    // Rolling pixel snowstorm wall advancing from the left edge
    const wallReach = Math.round(10 + avalancheDisplay * 96);

    // Translucent icy whiteout mist leading edge
    ctx.fillStyle = 'rgba(218, 238, 255, 0.24)';
    ctx.fillRect(0, 0, wallReach + 18, HEIGHT);

    ctx.fillStyle = 'rgba(235, 246, 255, 0.42)';
    ctx.fillRect(0, 0, wallReach + 6, HEIGHT);

    // Churning multi-layered pixel cloud billows (3 depth layers)
    for (let i = 0; i < avPuffs.length; i++) {
      const puff = avPuffs[i];
      const py = Math.round(puff.yRatio * HEIGHT);
      const surge = Math.sin(globalTime * puff.speed + puff.phase) * 7;
      const px = Math.round(wallReach - 6 + surge);
      const r = Math.round(puff.radius * (0.75 + avalancheDisplay * 0.55));

      // Outer icy shadow
      ctx.fillStyle = '#b9d8f0';
      ctx.fillRect(0, py - r, Math.max(0, px + r), r * 2);

      // Mid bright snow
      ctx.fillStyle = '#e5f3fc';
      ctx.fillRect(0, py - r + 2, Math.max(0, px + r - 4), Math.max(2, r * 2 - 4));

      // Core dense whiteout
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, py - r + 4, Math.max(0, px + r - 9), Math.max(2, r * 2 - 8));
    }

    // Horizontal blizzard wind streaks shooting out of the avalanche front
    const streakCount = Math.floor(6 + avalancheDisplay * 16);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    for (let i = 0; i < streakCount; i++) {
      const sy = Math.floor(((i * 37 + globalTime * 45) % HEIGHT));
      const sx = Math.floor(((globalTime * 190 + i * 53) % (wallReach + 34)));
      const len = 4 + (i % 6);
      ctx.fillRect(sx, sy, len, 1);
    }
  }

  function drawSnowfall() {
    const snowCount = weatherState.current.snowCount;
    const activeFlakes = clamp(Math.ceil(snowCount), 16, snowflakes.length);
    for (let i = 0; i < activeFlakes; i++) {
      const f = snowflakes[i];
      const fade = clamp(snowCount - i, 0, 1);
      if (fade <= 0.05) continue;
      if (fade < 0.99) {
        ctx.globalAlpha = fade;
      }
      ctx.fillStyle = f.alpha > 0.7 ? '#ffffff' : '#d6eaf8';
      ctx.fillRect(Math.round(f.x), Math.round(f.y), f.size, f.size);
      if (fade < 0.99) {
        ctx.globalAlpha = 1;
      }
    }
  }

  function drawTrackButton() {
    const b = TRACK_BTN;
    const info = audio.getTrackInfo();
    const isFlashing = trackFlashTimer > 0;
    const isCustom = info.id === 'custom';

    ctx.fillStyle = isFlashing ? 'rgba(32, 74, 114, 0.92)' : 'rgba(13, 24, 43, 0.72)';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = isFlashing ? '#ffe761' : (isCustom ? '#ff70e0' : '#7da7d1');
    ctx.lineWidth = 1;
    ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);

    global.Sprites.drawSprite(ctx, 'musicNote', b.x + 6.5, b.y + 6.5, {
      anchorX: 0.5,
      anchorY: 0.5
    });

    global.PixelFont.drawText(ctx, info.label, b.x + 13, b.y + 4, {
      color: isFlashing ? '#ffe761' : (isCustom ? '#ffaae0' : '#e0f0fc'),
      scale: 1,
      shadow: 'rgba(9, 18, 32, 0.9)'
    });
  }

  function drawHelpButton() {
    const b = HELP_BTN;
    ctx.fillStyle = helpModalOpen ? 'rgba(32, 74, 114, 0.92)' : 'rgba(13, 24, 43, 0.72)';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = helpModalOpen ? '#ffffff' : '#ffe761';
    ctx.lineWidth = 1;
    ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);

    global.Sprites.drawSprite(ctx, 'lightbulb', b.x + 7, b.y + 6.5, {
      anchorX: 0.5,
      anchorY: 0.5
    });
  }

  function drawBoardButton() {
    const b = BOARD_BTN;
    ctx.fillStyle = 'rgba(13, 24, 43, 0.72)';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = '#ffe761';
    ctx.lineWidth = 1;
    ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);

    global.Sprites.drawSprite(ctx, 'trophy', b.x + 7, b.y + 6.5, {
      anchorX: 0.5,
      anchorY: 0.5
    });
  }

  function drawPhoneButton() {
    const b = PHONE_BTN;
    ctx.fillStyle = mobileControlsEnabled ? 'rgba(24, 62, 96, 0.85)' : 'rgba(13, 24, 43, 0.72)';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = mobileControlsEnabled ? '#4ef2ff' : '#7da7d1';
    ctx.lineWidth = 1;
    ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);

    const icon = mobileControlsEnabled ? 'phoneOn' : 'phoneOff';
    global.Sprites.drawSprite(ctx, icon, b.x + 7, b.y + 6.5, {
      anchorX: 0.5,
      anchorY: 0.5
    });
  }

  function drawMobileControls(alphaScale) {
    const activeGrabCode = getHeldGrabKey();
    const inAir = gameState === STATE.PLAYING && !player.grounded;
    const pressReady = gameState === STATE.PLAYING && player.grounded && (player.pressWindowTimer > 0 || player.activePress !== null);
    const baseGrabAlpha = (inAir ? 0.86 : 0.48) * (alphaScale || 1);

    // 1. Bottom-left 8-way Grab / Press Pad (4 cardinal + 4 diagonal)
    ctx.save();
    for (let i = 0; i < MOBILE_GRAB_BTNS.length; i++) {
      const btn = MOBILE_GRAB_BTNS[i];
      const isPressed = activeGrabCode === btn.code;
      const isPressBtn = pressReady && (btn.code === 'ArrowLeft' || btn.code === 'ArrowRight');

      ctx.globalAlpha = isPressed ? 0.96 : (isPressBtn ? 0.84 * (alphaScale || 1) : baseGrabAlpha);
      ctx.fillStyle = isPressed ? 'rgba(32, 74, 118, 0.92)' : 'rgba(11, 21, 38, 0.72)';
      ctx.fillRect(btn.x, btn.y, btn.w, btn.h);

      ctx.strokeStyle = isPressed ? btn.color : ((inAir || isPressBtn) ? btn.color : '#688cb3');
      ctx.lineWidth = 1;
      ctx.strokeRect(btn.x + 0.5, btn.y + 0.5, btn.w - 1, btn.h - 1);

      global.Sprites.drawSprite(ctx, btn.icon, btn.x + btn.w * 0.5, btn.y + btn.h * 0.5, {
        anchorX: 0.5,
        anchorY: 0.5
      });
    }

    // Center "GRAB" badge inside D-pad cross
    ctx.globalAlpha = baseGrabAlpha * 0.85;
    global.PixelFont.drawText(ctx, 'GRAB', 39, 141, {
      align: 'center',
      color: inAir ? '#ffe761' : '#9fd0f5',
      scale: 1
    });

    // 2. Bottom-right Jump / Backflip Touch Button
    const jb = MOBILE_JUMP_BTN;
    const jumpPressed = input.holding;
    ctx.globalAlpha = (jumpPressed ? 0.96 : 0.72) * (alphaScale || 1);
    ctx.fillStyle = jumpPressed ? 'rgba(32, 78, 114, 0.92)' : 'rgba(11, 21, 38, 0.68)';
    ctx.fillRect(jb.x, jb.y, jb.w, jb.h);
    ctx.strokeStyle = jumpPressed ? '#ffe761' : '#4ef2ff';
    ctx.lineWidth = 1;
    ctx.strokeRect(jb.x + 0.5, jb.y + 0.5, jb.w - 1, jb.h - 1);

    const jumpLabel = (gameState === STATE.PLAYING && !player.grounded) ? 'SALTO' : 'SKOK';
    global.PixelFont.drawText(ctx, jumpLabel, jb.x + jb.w * 0.5, jb.y + 16, {
      align: 'center',
      color: jumpPressed ? '#ffe761' : '#ffffff',
      scale: 1
    });
    ctx.restore();
  }

  function drawMuteButton() {
    const b = MUTE_BTN;
    ctx.fillStyle = 'rgba(13, 24, 43, 0.72)';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = '#7da7d1';
    ctx.lineWidth = 1;
    ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);

    const icon = audio.isMuted() ? 'soundOff' : 'soundOn';
    global.Sprites.drawSprite(ctx, icon, b.x + 7.5, b.y + 6.5, {
      anchorX: 0.5,
      anchorY: 0.5
    });
  }

  function drawPlayingHUD() {
    // Score & Best Score in top-left with crisp bitmap font
    const scoreStr = String(totalScore).padStart(5, '0');
    const bestStr = String(highScore).padStart(5, '0');

    // Subtle dark backing pill for readability over bright sky/snow
    ctx.fillStyle = 'rgba(11, 21, 38, 0.56)';
    ctx.fillRect(5, 4, 82, 30);

    global.PixelFont.drawText(ctx, 'SKÓRE ' + scoreStr, 9, 8, {
      color: '#ffffff',
      scale: 1
    });
    global.PixelFont.drawText(ctx, 'REKORD ' + bestStr, 9, 17, {
      color: '#ffe761',
      scale: 1
    });
    global.PixelFont.drawText(ctx, Math.floor(distanceMeters) + 'M', 9, 26, {
      color: '#9fd0f5',
      scale: 1,
      shadow: 'rgba(11, 21, 38, 0.9)'
    });

    // Live THPS Combo Bank HUD in top-right (bridged by Nosepress/Tailpress!)
    const hasLiveCombo = player.comboBankPts > 0;
    if (hasLiveCombo) {
      const tierColors = ['#9fd0f5', '#4ef2ff', '#ffe761', '#ff70e0', '#a8ff3e', '#ffae42', '#72f5b0', '#d18cff', '#ff4d6d', '#ffffff'];
      const mult = Math.max(1, player.comboMult);
      const accent = player.lastStaleLevel >= 1
        ? '#ff8c42'
        : tierColors[clamp(mult - 1, 0, tierColors.length - 1)];

      const cx = WIDTH - 103;
      const cy = 21;
      const cw = 98;
      const ch = 20;

      ctx.fillStyle = 'rgba(11, 21, 38, 0.76)';
      ctx.fillRect(cx, cy, cw, ch);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1;
      ctx.strokeRect(cx + 0.5, cy + 0.5, cw - 1, ch - 1);

      const bankStr = Math.floor(player.comboBankPts) + ' X' + mult;
      global.PixelFont.drawText(ctx, bankStr, cx + 4, cy + 4, {
        color: accent,
        scale: 1
      });

      let stateBadge = '';
      let badgeColor = '#9fd0f5';
      if (player.lastStaleLevel >= 1 && Math.floor(globalTime * 8) % 2 === 0) {
        stateBadge = 'MIX!';
        badgeColor = '#ff4d6d';
      } else if (player.activePress) {
        stateBadge = 'PRESS';
        badgeColor = player.activePress === 'tail' ? '#a8ff3e' : '#ffae42';
      } else if (!player.grounded) {
        stateBadge = 'AIR';
        badgeColor = '#4ef2ff';
      } else if (player.pressWindowTimer > 0) {
        stateBadge = 'PRESS!';
        badgeColor = '#ffe761';
      }

      if (stateBadge) {
        global.PixelFont.drawText(ctx, stateBadge, cx + cw - 4, cy + 4, {
          align: 'right',
          color: badgeColor,
          scale: 1
        });
      }

      // Live total potential cash-out score
      const potential = Math.round(player.comboBankPts * mult);
      global.PixelFont.drawText(ctx, '= ' + potential, cx + 4, cy + 12, {
        color: '#ffffff',
        scale: 1
      });
    }

    // Beer Spin Boost HUD indicator (+30% flip speed countdown, stacked cleanly below Combo)
    if (player.beerSpinTimer > 0) {
      const blinkingLow = player.beerSpinTimer < 1.5 && Math.floor(globalTime * 10) % 2 === 0;
      const bx = WIDTH - 103;
      const by = hasLiveCombo ? 44 : 21;
      const bw = 98;
      const bh = 18;

      ctx.fillStyle = 'rgba(11, 21, 38, 0.72)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = blinkingLow ? '#ff8c42' : '#ffe761';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);

      global.Sprites.drawSprite(ctx, 'energyCan', bx + 9, by + 9, {
        anchorX: 0.5,
        anchorY: 0.5,
        scale: 0.75
      });

      global.PixelFont.drawText(ctx, 'SPIN +30%', bx + 18, by + 4, {
        color: blinkingLow ? '#ff8c42' : '#ffe761',
        scale: 1
      });

      const barW = bw - 22;
      const ratio = clamp(player.beerSpinTimer / BEER_SPIN_DURATION, 0, 1);
      ctx.fillStyle = '#1b2c47';
      ctx.fillRect(bx + 18, by + 12, barW, 3);
      ctx.fillStyle = blinkingLow ? '#ff8c42' : '#f5a623';
      ctx.fillRect(bx + 18, by + 12, Math.round(barW * ratio), 3);
    }

    // Avalanche danger alert if storm is surging close
    if (avalancheDisplay > 0.48 && Math.floor(globalTime * 7) % 2 === 0) {
      global.PixelFont.drawText(ctx, '! POZOR LAVINA !', WIDTH / 2, 23, {
        align: 'center',
        color: '#ff4d6d',
        scale: 1
      });
    }
  }

  function drawTitleOverlay() {
    // Soft translucent banner panel
    ctx.fillStyle = 'rgba(11, 21, 38, 0.58)';
    ctx.fillRect(34, 16, WIDTH - 68, 86);
    ctx.strokeStyle = '#8db9dc';
    ctx.lineWidth = 1;
    ctx.strokeRect(34.5, 16.5, WIDTH - 69, 85);

    // Main title
    global.PixelFont.drawText(ctx, 'AWWLANCHE', WIDTH / 2, 26, {
      align: 'center',
      color: '#ffffff',
      shadow: '#1b3563',
      scale: 3
    });

    // Subtitle
    global.PixelFont.drawText(ctx, 'DOWNHILL MAYHEM', WIDTH / 2, 49, {
      align: 'center',
      color: '#4ef2ff',
      scale: 1
    });

    // Controls legend
    global.PixelFont.drawText(ctx, 'KLIK / MEZERNÍK = SKOK', WIDTH / 2, 62, {
      align: 'center',
      color: '#e0f0fc',
      scale: 1
    });
    global.PixelFont.drawText(ctx, 'PODRŽ VE VZDUCHU = SALTO', WIDTH / 2, 73, {
      align: 'center',
      color: '#ffe761',
      scale: 1
    });
    global.PixelFont.drawText(ctx, 'ŠIPKY VE VZDUCHU = GRAB', WIDTH / 2, 84, {
      align: 'center',
      color: '#ff70e0',
      scale: 1
    });

    // Best score badge if player has one
    if (highScore > 0) {
      global.PixelFont.drawText(ctx, 'NEJVYŠŠÍ SKÓRE: ' + highScore, WIDTH / 2, 111, {
        align: 'center',
        color: '#ffe761',
        scale: 1
      });
    }

    // Blinking Start prompt
    if (Math.floor(globalTime * 2.5) % 2 === 0) {
      ctx.fillStyle = 'rgba(11, 21, 38, 0.72)';
      ctx.fillRect(58, 146, WIDTH - 116, 17);
      global.PixelFont.drawText(ctx, 'STISKNI MEZERNÍK PRO START', WIDTH / 2, 152, {
        align: 'center',
        color: '#ffffff',
        scale: 1
      });
    }
  }

  function drawGameOverOverlay() {
    ctx.fillStyle = 'rgba(9, 17, 30, 0.62)';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    const boxX = 52;
    const boxY = 18;
    const boxW = WIDTH - 104;
    const boxH = 104;

    ctx.fillStyle = '#122138';
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeStyle = '#8db9dc';
    ctx.lineWidth = 1;
    ctx.strokeRect(boxX + 0.5, boxY + 0.5, boxW - 1, boxH - 1);
    ctx.strokeStyle = '#2b4a75';
    ctx.strokeRect(boxX + 2.5, boxY + 2.5, boxW - 5, boxH - 5);

    global.PixelFont.drawText(ctx, 'GAME OVER', WIDTH / 2, boxY + 8, {
      align: 'center',
      color: '#ff4d6d',
      scale: 2
    });

    global.PixelFont.drawText(ctx, gameOverReason, WIDTH / 2, boxY + 22, {
      align: 'center',
      color: '#ffae5c',
      scale: 1
    });

    // Divider line
    ctx.fillStyle = '#2b4a75';
    ctx.fillRect(boxX + 14, boxY + 30, boxW - 28, 1);

    // Score breakdown
    const leftCol = boxX + 16;
    const rightCol = boxX + boxW - 16;

    global.PixelFont.drawText(ctx, 'VZDÁLENOST:', leftCol, boxY + 36, { color: '#9fd0f5' });
    global.PixelFont.drawText(ctx, Math.floor(distanceMeters) + ' M', rightCol, boxY + 36, { align: 'right', color: '#ffffff' });

    global.PixelFont.drawText(ctx, 'TRIKY & BONUSY:', leftCol, boxY + 46, { color: '#9fd0f5' });
    global.PixelFont.drawText(ctx, '+' + trickScore, rightCol, boxY + 46, { align: 'right', color: '#4ef2ff' });

    global.PixelFont.drawText(ctx, 'SALTA / GRABY:', leftCol, boxY + 56, { color: '#9fd0f5' });
    global.PixelFont.drawText(ctx, flipsLanded + ' / ' + grabsLanded, rightCol, boxY + 56, { align: 'right', color: '#ffffff' });

    global.PixelFont.drawText(ctx, 'MAX COMBO:', leftCol, boxY + 66, { color: '#9fd0f5' });
    global.PixelFont.drawText(ctx, 'X' + maxCombo, rightCol, boxY + 66, { align: 'right', color: '#ff70e0' });

    ctx.fillStyle = '#2b4a75';
    ctx.fillRect(boxX + 14, boxY + 74, boxW - 28, 1);

    global.PixelFont.drawText(ctx, 'CELKEM SKÓRE:', leftCol, boxY + 81, { color: '#ffffff' });
    global.PixelFont.drawText(ctx, String(totalScore), rightCol, boxY + 81, { align: 'right', color: '#ffe761' });

    global.PixelFont.drawText(ctx, 'NEJVYŠŠÍ SKÓRE:', leftCol, boxY + 91, { color: '#ffe761' });
    global.PixelFont.drawText(ctx, String(highScore), rightCol, boxY + 91, { align: 'right', color: '#ffe761' });

    if (newRecordFlag && Math.floor(globalTime * 5) % 2 === 0) {
      global.PixelFont.drawText(ctx, 'NOVÝ REKORD!', WIDTH / 2, 8, {
        align: 'center',
        color: '#a8ff3e',
        scale: 1
      });
    }

    // Space below stats frame (y = 125..151) is occupied by the docked Leaderboard submit panel
    if (gameOverCooldown <= 0 && Math.floor(globalTime * 2.8) % 2 === 0) {
      global.PixelFont.drawText(ctx, 'MEZERNÍK / KLIK PRO RESTART', WIDTH / 2, 162, {
        align: 'center',
        color: '#ffffff',
        scale: 1
      });
    }
  }

  function drawHelpOverlay() {
    ctx.fillStyle = 'rgba(9, 17, 30, 0.76)';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    const boxX = 8;
    const boxY = 19;
    const boxW = WIDTH - 16; // 304px
    const boxH = 145;        // 19..164

    ctx.fillStyle = '#122138';
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeStyle = '#8db9dc';
    ctx.lineWidth = 1;
    ctx.strokeRect(boxX + 0.5, boxY + 0.5, boxW - 1, boxH - 1);
    ctx.strokeStyle = '#2b4a75';
    ctx.strokeRect(boxX + 2.5, boxY + 2.5, boxW - 5, boxH - 5);

    // Header: pixel lightbulb sprite + title
    global.Sprites.drawSprite(ctx, 'lightbulb', WIDTH / 2 - 31, boxY + 9, {
      anchorX: 0.5,
      anchorY: 0.5
    });
    global.PixelFont.drawText(ctx, 'JAK NA TO', WIDTH / 2 - 22, boxY + 7, {
      align: 'left',
      color: '#ffe761',
      scale: 1
    });

    // Top divider
    ctx.fillStyle = '#2b4a75';
    ctx.fillRect(boxX + 8, boxY + 15, boxW - 16, 1);

    // Crisp 1:1 native 9x9 pixel icons + 5x7 bitmap copy
    const iconX = boxX + 12;
    const textX = boxX + 22;

    const items = [
      {
        icon: 'iconTrick',
        iconY: boxY + 24,
        color: '#4ef2ff',
        lines: [
          { y: boxY + 22, text: 'MEZERNÍKEM SKÁČEŠ, ŠIPKAMA DĚLÁŠ TRIKY.' }
        ]
      },
      {
        icon: 'iconFresh',
        iconY: boxY + 43,
        color: '#ff70e0',
        lines: [
          { y: boxY + 34, text: 'VÍC TRIKŮ, VÍC KOMB, VÍC BODŮ.' },
          { y: boxY + 43, text: 'OPAKOVÁNÍM SE TI KAZÍ STYL,' },
          { y: boxY + 52, text: 'ZKOUŠEJ NOVÝ VĚCI AŤ SEŠ FRESH.' }
        ]
      },
      {
        icon: 'iconPress',
        iconY: boxY + 67,
        color: '#a8ff3e',
        lines: [
          { y: boxY + 65, text: 'MANUÁLY PO DOPADU LEPÍ KOMBA K SOBĚ.' }
        ]
      },
      {
        icon: 'iconHazard',
        iconY: boxY + 80,
        color: '#ff8c69',
        lines: [
          { y: boxY + 78, text: 'KDYŽ TREFÍŠ STROM NEBO ŠUTR, JE TO BLBÝ.' }
        ]
      },
      {
        icon: 'iconSkier',
        iconY: boxY + 93,
        color: '#9fd0f5',
        lines: [
          { y: boxY + 91, text: 'KDYŽ TREFÍŠ LYŽAŘE, VLASTNĚ SE NIC NEDĚJE.' }
        ]
      },
      {
        icon: 'iconBeer',
        iconY: boxY + 106,
        color: '#ffe761',
        lines: [
          { y: boxY + 104, text: 'PIVKO TI DÁVÁ SÍLU.' }
        ]
      }
    ];

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      global.Sprites.drawSprite(ctx, it.icon, iconX, it.iconY, {
        anchorX: 0.5,
        anchorY: 0.5
      });
      for (let j = 0; j < it.lines.length; j++) {
        global.PixelFont.drawText(ctx, it.lines[j].text, textX, it.lines[j].y, {
          align: 'left',
          color: it.color,
          scale: 1
        });
      }
    }

    // Bottom divider + punchline section
    ctx.fillStyle = '#2b4a75';
    ctx.fillRect(boxX + 8, boxY + 114, boxW - 16, 1);

    global.PixelFont.drawText(ctx, 'ZBYTEK ZJISTÍŠ NA SVAHU.', WIDTH / 2, boxY + 121, {
      align: 'center',
      color: '#cfe6f7',
      scale: 1
    });
    global.PixelFont.drawText(ctx, 'STŘÍKEJ!', WIDTH / 2, boxY + 132, {
      align: 'center',
      color: '#ffffff',
      scale: 1
    });

    // Blinking close prompt underneath the pixel frame
    if (Math.floor(globalTime * 2.8) % 2 === 0) {
      global.PixelFont.drawText(ctx, 'KLIK / MEZERNÍK / ESC PRO ZAVŘENÍ', WIDTH / 2, 171, {
        align: 'center',
        color: '#9fd0f5',
        scale: 1
      });
    }
  }

  // --- Input Handling (Spacebar, Mouse, Touch, Mute Button) ---
  function clientToVirtual(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const canvasAspect = WIDTH / HEIGHT;
    const rectAspect = rect.width / rect.height;

    let renderW, renderH, offsetX, offsetY;
    if (rectAspect > canvasAspect) {
      renderH = rect.height;
      renderW = renderH * canvasAspect;
      offsetX = (rect.width - renderW) * 0.5;
      offsetY = 0;
    } else {
      renderW = rect.width;
      renderH = renderW / canvasAspect;
      offsetX = 0;
      offsetY = (rect.height - renderH) * 0.5;
    }

    return {
      x: ((clientX - rect.left - offsetX) / renderW) * WIDTH,
      y: ((clientY - rect.top - offsetY) / renderH) * HEIGHT
    };
  }

  function isPointInRect(vx, vy, r, pad) {
    const p = pad || 2;
    return vx >= r.x - p && vx <= r.x + r.w + p && vy >= r.y - p && vy <= r.y + r.h + p;
  }

  function isPointInMute(vx, vy) {
    return isPointInRect(vx, vy, MUTE_BTN, 1);
  }

  function isPointInPhone(vx, vy) {
    return isPointInRect(vx, vy, PHONE_BTN, 1);
  }

  function isPointInBoard(vx, vy) {
    return isPointInRect(vx, vy, BOARD_BTN, 1);
  }

  function isPointInHelp(vx, vy) {
    return isPointInRect(vx, vy, HELP_BTN, 1);
  }

  function isPointInTrack(vx, vy) {
    return isPointInRect(vx, vy, TRACK_BTN, 1);
  }

  function isLeaderboardBlocking() {
    return Boolean(global.Leaderboard && global.Leaderboard.isOverlayBlockingInput && global.Leaderboard.isOverlayBlockingInput());
  }

  function isOverlayBlocking() {
    return helpModalOpen || isLeaderboardBlocking();
  }

  function hitTestMobileGrab(vx, vy) {
    if (!mobileControlsEnabled) return null;
    for (let i = 0; i < MOBILE_GRAB_BTNS.length; i++) {
      if (isPointInRect(vx, vy, MOBILE_GRAB_BTNS[i], 1)) {
        return MOBILE_GRAB_BTNS[i].code;
      }
    }
    return null;
  }

  function toggleMobileControls() {
    audio.unlock();
    mobileControlsEnabled = !mobileControlsEnabled;
    saveMobileControlsEnabled(mobileControlsEnabled);
    if (!mobileControlsEnabled) {
      input.touchGrabPointers.clear();
    }
  }

  function switchMusicTrack() {
    audio.unlock();
    audio.cycleTrack();
    trackFlashTimer = 0.85;
  }

  function triggerActionPress() {
    audio.unlock();
    if (!input.holding) {
      input.justPressed = true;
    }
    syncActionHolding();
  }

  global.addEventListener('keydown', function (e) {
    if (helpModalOpen) {
      if (
        e.key === 'Escape' ||
        e.code === 'Space' || e.key === ' ' ||
        e.key === 'Enter' ||
        e.code === 'KeyH' || e.key === 'h' || e.key === 'H'
      ) {
        e.preventDefault();
        closeHelpModal();
      }
      return;
    }
    if (isLeaderboardBlocking()) return;
    if (e.code === 'Space' || e.key === ' ') {
      e.preventDefault();
      if (!e.repeat) {
        input.spaceHeld = true;
        triggerActionPress();
      }
    } else if (GRABS[e.code]) {
      e.preventDefault();
      if (!e.repeat) {
        input.justPressedGrab = e.code;
      }
      if (input.keyGrabStack.indexOf(e.code) === -1) {
        input.keyGrabStack.push(e.code);
      }
    } else if (e.code === 'KeyM' || e.key === 'm' || e.key === 'M') {
      audio.unlock();
      audio.toggleMute();
    } else if (e.code === 'KeyN' || e.key === 'n' || e.key === 'N') {
      audio.unlock();
      audio.toggleMusic();
    } else if (e.code === 'KeyT' || e.key === 't' || e.key === 'T') {
      switchMusicTrack();
    } else if (e.code === 'KeyH' || e.key === 'h' || e.key === 'H') {
      e.preventDefault();
      audio.unlock();
      openHelpModal();
    }
  });

  global.addEventListener('keyup', function (e) {
    if (e.code === 'Space' || e.key === ' ') {
      e.preventDefault();
      input.spaceHeld = false;
      syncActionHolding();
    } else if (GRABS[e.code]) {
      e.preventDefault();
      const idx = input.keyGrabStack.indexOf(e.code);
      if (idx !== -1) input.keyGrabStack.splice(idx, 1);
    }
  });

  canvas.addEventListener('pointerdown', function (e) {
    if (isLeaderboardBlocking()) return;
    e.preventDefault();
    const pos = clientToVirtual(e.clientX, e.clientY);
    if (helpModalOpen) {
      closeHelpModal();
      return;
    }
    if (isPointInMute(pos.x, pos.y)) {
      audio.unlock();
      audio.toggleMute();
      return;
    }
    if (isPointInPhone(pos.x, pos.y)) {
      toggleMobileControls();
      return;
    }
    if (isPointInBoard(pos.x, pos.y)) {
      audio.unlock();
      if (global.Leaderboard && global.Leaderboard.openModal) {
        global.Leaderboard.openModal();
      }
      return;
    }
    if (isPointInHelp(pos.x, pos.y)) {
      audio.unlock();
      toggleHelpModal();
      return;
    }
    if (isPointInTrack(pos.x, pos.y)) {
      switchMusicTrack();
      return;
    }

    // While playing with mobile controls ON, left D-pad controls grabs & presses independently via pointerId
    if (gameState === STATE.PLAYING && mobileControlsEnabled) {
      const grabCode = hitTestMobileGrab(pos.x, pos.y);
      if (grabCode) {
        audio.unlock();
        input.justPressedGrab = grabCode;
        input.touchGrabPointers.set(e.pointerId, grabCode);
        return;
      }
    }

    input.actionPointers.add(e.pointerId);
    triggerActionPress();
  });

  canvas.addEventListener('pointermove', function (e) {
    if (!input.touchGrabPointers.has(e.pointerId)) return;
    const pos = clientToVirtual(e.clientX, e.clientY);
    const grabCode = hitTestMobileGrab(pos.x, pos.y);
    if (grabCode) {
      input.touchGrabPointers.set(e.pointerId, grabCode);
    } else {
      input.touchGrabPointers.delete(e.pointerId);
    }
  });

  function releasePointer(e) {
    if (input.touchGrabPointers.has(e.pointerId)) {
      input.touchGrabPointers.delete(e.pointerId);
    }
    if (input.actionPointers.has(e.pointerId)) {
      input.actionPointers.delete(e.pointerId);
      syncActionHolding();
    }
  }

  global.addEventListener('pointerup', releasePointer);
  global.addEventListener('pointercancel', releasePointer);

  global.addEventListener('blur', function () {
    input.spaceHeld = false;
    input.actionPointers.clear();
    input.keyGrabStack.length = 0;
    input.touchGrabPointers.clear();
    syncActionHolding();
  });

  // --- Main Frame-Rate Independent Loop (requestAnimationFrame + deltaTime) ---
  let lastTimestamp = 0;

  function frame(timestamp) {
    if (!lastTimestamp) lastTimestamp = timestamp;
    const rawDt = (timestamp - lastTimestamp) / 1000;
    lastTimestamp = timestamp;

    // Clamp deltaTime to avoid huge jumps when switching browser tabs
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    update(dt);
    render();

    global.requestAnimationFrame(frame);
  }

  // Boot game on Title Screen
  resetWorld(true);
  global.requestAnimationFrame(frame);
})(window);
