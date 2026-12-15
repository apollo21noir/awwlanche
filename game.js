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

  // Mid-air Grab definitions (Arrow Keys) — riskier timing, bigger points & flip combos
  const GRABS = {
    ArrowUp:    { id: 'indy',   name: 'INDY',   sprite: 'riderGrabIndy',   basePts: 150, tilt: -0.22, color: '#4ef2ff' },
    ArrowDown:  { id: 'method', name: 'METHOD', sprite: 'riderGrabMethod', basePts: 180, tilt: 0.30,  color: '#ff70e0' },
    ArrowLeft:  { id: 'tail',   name: 'TAIL',   sprite: 'riderGrabTail',   basePts: 165, tilt: -0.34, color: '#a8ff3e' },
    ArrowRight: { id: 'nose',   name: 'NOSE',   sprite: 'riderGrabNose',   basePts: 165, tilt: 0.34,  color: '#ffae42' }
  };
  const GRAB_MIN_HOLD = 0.14;       // seconds required to lock in grab points
  const GRAB_RELEASE_GRACE = 0.085; // seconds needed to un-tuck before landing cleanly
  const GRAB_SPIN_MULT = 1.18;      // tighter tuck speeds up backflip rotation (harder to time!)

  // Variety Combo & Stale Trick decay constants
  const COMBO_DURATION = 6.2;       // seconds on snow to chain next trick (paused while airborne)
  const MAX_COMBO_MULT = 5;         // max combo multiplier (X1..X5)
  const RECENT_TRICK_WINDOW = 3;    // number of recent tricks checked for repetition decay

  // Beer Mug temporary spin-speed buff (+30% faster backflips for limited time!)
  const BEER_SPIN_DURATION = 7.5;   // seconds
  const BEER_SPIN_MULT = 1.30;      // +30% flip rotation speed

  // Experimental Nosepress & Tailpress (Butter/Manual on landing!)
  const PRESS_WINDOW = 0.15;             // strict 0.15s window after clean landing to initiate press
  const PRESS_JUMP_MULT = 0.89;          // ~21% lower jump height (0.89^2 ≈ 0.79) out of press
  const PRESS_JUMP_PENALTY_GRACE = 0.18; // brief recovery so releasing 1 frame before jump still has lower pop
  const PRESS_PTS_PER_SEC = 160;         // continuous style points/sec while holding press

  // LocalStorage keys
  const HIGHSCORE_KEY = 'lavina_snowboard_highscore_v1';
  const MOBILE_CTRL_KEY = 'awwlanche_mobile_controls_v1';

  // UI button hitboxes in 320x180 virtual pixels
  const MUTE_BTN = { x: WIDTH - 20, y: 5, w: 15, h: 13 };
  const PHONE_BTN = { x: WIDTH - 37, y: 5, w: 14, h: 13 };
  const BOARD_BTN = { x: WIDTH - 54, y: 5, w: 14, h: 13 };
  const TRACK_BTN = { x: WIDTH - 135, y: 5, w: 78, h: 13 };

  // On-screen mobile touch controls (bottom-left grab D-pad + bottom-right jump/flip pad)
  const MOBILE_GRAB_BTNS = [
    { code: 'ArrowUp',    icon: 'arrowUp',    x: 28, y: 114, w: 22, h: 19, color: '#4ef2ff' },
    { code: 'ArrowLeft',  icon: 'arrowLeft',  x: 6,  y: 134, w: 22, h: 19, color: '#a8ff3e' },
    { code: 'ArrowRight', icon: 'arrowRight', x: 50, y: 134, w: 22, h: 19, color: '#ffae42' },
    { code: 'ArrowDown',  icon: 'arrowDown',  x: 28, y: 154, w: 22, h: 19, color: '#ff70e0' }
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

  // Ambient falling snowflakes (2 depth layers)
  const snowflakes = [];
  for (let i = 0; i < 64; i++) {
    const isNear = i < 24;
    snowflakes.push({
      x: randRange(0, WIDTH),
      y: randRange(0, HEIGHT),
      vx: isNear ? randRange(-26, -14) : randRange(-12, -5),
      vy: isNear ? randRange(24, 38) : randRange(11, 20),
      size: isNear ? 2 : 1,
      alpha: isNear ? 0.9 : 0.55
    });
  }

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
    return input.keyGrabStack.length > 0 ? input.keyGrabStack[input.keyGrabStack.length - 1] : null;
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
    airGrabs: [],
    airGrabLastName: '',
    airGrabHoldTotal: 0,
    // Variety combo & anti-spam state
    comboMult: 1,
    comboTimer: 0,
    recentTricks: [],
    lastTrickKey: '',
    sameTrickStreak: 0,
    lastStaleLevel: 0,
    // Nosepress / Tailpress state
    pressWindowTimer: 0,
    activePress: null,       // null | 'tail' | 'nose'
    pressKey: null,          // 'ArrowLeft' | 'ArrowRight'
    pressTime: 0,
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
    player.airGrabs = [];
    player.airGrabLastName = '';
    player.airGrabHoldTotal = 0;
    player.comboMult = 1;
    player.comboTimer = 0;
    player.recentTricks = [];
    player.lastTrickKey = '';
    player.sameTrickStreak = 0;
    player.lastStaleLevel = 0;
    player.pressWindowTimer = 0;
    player.activePress = null;
    player.pressKey = null;
    player.pressTime = 0;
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
    input.touchGrabPointers.clear();
    audio.startMusic();
  }

  function triggerGameOver(reason) {
    if (gameState === STATE.GAME_OVER) return;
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

    // Update clouds & snowfall in all states so the mountain feels alive
    for (let i = 0; i < clouds.length; i++) {
      const c = clouds[i];
      c.x -= c.speed * dt;
      if (c.x + c.w < -10) {
        c.x = WIDTH + randRange(8, 30);
        c.y = randRange(10, 46);
      }
    }

    const windBoost = gameState === STATE.PLAYING ? (player.vx / START_SPEED) : 0.7;
    for (let i = 0; i < snowflakes.length; i++) {
      const f = snowflakes[i];
      f.x += f.vx * windBoost * dt;
      f.y += f.vy * dt;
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
        endPress(true);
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

      // Update press window & jump penalty timers
      if (player.pressWindowTimer > 0) {
        player.pressWindowTimer = Math.max(0, player.pressWindowTimer - dt);
      }
      if (player.pressJumpPenaltyTimer > 0) {
        player.pressJumpPenaltyTimer = Math.max(0, player.pressJumpPenaltyTimer - dt);
      }

      // Trigger Tailpress (Left) or Nosepress (Right) ONLY on fresh press inside the 0.15s landing window!
      if (!player.activePress && player.pressWindowTimer > 0) {
        if (input.justPressedGrab === 'ArrowLeft' || input.justPressedGrab === 'ArrowRight') {
          player.activePress = input.justPressedGrab === 'ArrowLeft' ? 'tail' : 'nose';
          player.pressKey = input.justPressedGrab;
          player.pressWindowTimer = 0;
          player.pressTime = 0;
          player.pressScoreBank = 0;
          player.pressScoreAwarded = 0;
          audio.playPressLock();
          spawnSnowBurst(player.x, groundY, 10, 0.75);
          spawnSparkles(player.x, groundY - 4, [player.activePress === 'tail' ? '#a8ff3e' : '#ffae42', '#ffffff'], 8);
        }
      }

      // Sustain active Nosepress / Tailpress while key/touch stays held
      if (player.activePress) {
        if (isPressKeyHeld(player.pressKey)) {
          player.pressTime += dt;
          const styleRate = PRESS_PTS_PER_SEC * (1 + (player.comboMult - 1) * 0.35);
          player.pressScoreBank += styleRate * dt;
          const wholePts = Math.floor(player.pressScoreBank);
          if (wholePts > player.pressScoreAwarded) {
            trickScore += (wholePts - player.pressScoreAwarded);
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
          endPress(true);
        }
      }

      // Drain combo chain timer while grounded (PAUSED while holding a clean Nosepress/Tailpress!)
      if (player.comboTimer > 0 && !player.activePress) {
        player.comboTimer = Math.max(0, player.comboTimer - dt);
        if (player.comboTimer === 0) {
          player.comboMult = 1;
          player.lastStaleLevel = 0;
        }
      }
    } else {
      // Airborne physics
      player.airTime += dt;
      player.vy += GRAVITY * dt;
      player.y += player.vy * dt;

      // Arrow-key Grab handling while airborne (solo or combined with Backflip!)
      const heldGrabKey = getHeldGrabKey();
      if (heldGrabKey && GRABS[heldGrabKey]) {
        const targetGrab = GRABS[heldGrabKey];
        if (!player.activeGrab || player.activeGrab.id !== targetGrab.id) {
          player.activeGrab = targetGrab;
          player.grabHoldTime = 0;
          player.grabLocked = false;
        }
        player.grabHoldTime += dt;
        player.grabRecoveryTimer = 0;

        if (!player.grabLocked && player.grabHoldTime >= GRAB_MIN_HOLD) {
          player.grabLocked = true;
          if (player.airGrabs.indexOf(targetGrab.id) === -1) {
            player.airGrabs.push(targetGrab.id);
          }
          player.airGrabLastName = targetGrab.name;
          audio.playGrabLock(player.airGrabs.length);
          spawnSparkles(player.x, player.y - 6, [targetGrab.color, '#ffffff'], 8);
        }

        if (player.grabLocked) {
          player.airGrabHoldTotal += dt;
          if (Math.random() < 0.45) {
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
      } else if (player.activeGrab) {
        // Grab released — brief un-tuck recovery needed before clean touchdown
        player.activeGrab = null;
        player.grabHoldTime = 0;
        player.grabLocked = false;
        player.grabRecoveryTimer = GRAB_RELEASE_GRACE;
      } else if (player.grabRecoveryTimer > 0) {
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

  function endPress(announce) {
    if (!player.activePress) return;
    const type = player.activePress;
    const pts = player.pressScoreAwarded;
    const held = player.pressTime;

    player.activePress = null;
    player.pressKey = null;
    player.pressTime = 0;
    player.pressScoreBank = 0;
    player.pressScoreAwarded = 0;
    player.pressJumpPenaltyTimer = PRESS_JUMP_PENALTY_GRACE;

    if (announce && held >= 0.18 && pts >= 25) {
      const label = '+' + pts + (type === 'nose' ? ' NOSEPRESS!' : ' TAILPRESS!');
      addPopup(player.x, player.y - 24, label, type === 'nose' ? '#ffae42' : '#a8ff3e');
    }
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

  function breakCombo() {
    player.comboMult = 1;
    player.comboTimer = 0;
    player.lastStaleLevel = 0;
  }

  function handleLanding(groundY, slopeAngle) {
    const relAngle = Math.abs(normalizeAngle(player.angle - slopeAngle));
    const landedHoldingGrab = player.activeGrab !== null && player.grabHoldTime >= 0.04;
    const lateGrabRelease = !landedHoldingGrab && player.grabRecoveryTimer > 0;
    const airGrabsSnapshot = player.airGrabs.slice();
    const airGrabLastName = player.airGrabLastName;
    const airGrabHoldTotal = player.airGrabHoldTotal;

    player.y = groundY;
    player.activeGrab = null;
    player.grabHoldTime = 0;
    player.grabLocked = false;
    player.grabRecoveryTimer = 0;
    player.airGrabs = [];
    player.airGrabLastName = '';
    player.airGrabHoldTotal = 0;

    // 1a. Landing while still holding a grab -> Crash!
    if (landedHoldingGrab) {
      player.grounded = true;
      breakCombo();
      triggerGameOver(pickQuote('crashGrab', 'NEPUSTIL JSI GRAB!'));
      return;
    }

    // 1b. Head-first / upside-down crash -> Game Over
    if (relAngle > ROUGH_LAND_RAD) {
      player.grounded = true;
      breakCombo();
      triggerGameOver(pickQuote('crashHead', 'PÁD NA HLAVU!'));
      return;
    }

    const completedFlips = Math.floor((player.totalSpin + 0.52) / (Math.PI * 2));
    const impactSpeed = Math.max(0, player.vy - player.vx * getTerrainSlope(player.x));

    // 2. Rough / sloppy landing (bad angle OR released grab a split-second too late)
    if (relAngle > CLEAN_LAND_RAD || lateGrabRelease) {
      player.grounded = true;
      player.angle = slopeAngle;
      player.angVel = 0;
      player.spinning = false;
      breakCombo();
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
    // Open the strict 0.15s window to lock into Tailpress (Left) or Nosepress (Right)
    player.pressWindowTimer = PRESS_WINDOW;

    const grabCount = airGrabsSnapshot.length;
    const hadGrab = grabCount > 0;
    const burstCount = clamp(Math.floor(10 + impactSpeed * 0.08), 10, 26);
    spawnSnowBurst(player.x, groundY, burstCount, 0.95);
    snowTrail.push([{ x: player.x, y: groundY }]);

    if (completedFlips > 0 || hadGrab) {
      flipsLanded += completedFlips;
      grabsLanded += grabCount;

      // Evaluate trick freshness vs. repetition spam (Variety Combo!)
      const trickKey = buildTrickSignature(completedFlips, airGrabsSnapshot);
      const isConsecutiveRepeat = trickKey === player.lastTrickKey;
      player.sameTrickStreak = isConsecutiveRepeat ? (player.sameTrickStreak + 1) : 1;

      let recentCount = 0;
      for (let i = 0; i < player.recentTricks.length; i++) {
        if (player.recentTricks[i] === trickKey) recentCount++;
      }

      // 0 = FRESH (100% + raises combo), 1 = REPEAT (50%, freezes combo), 2 = STALE (25%, drops combo)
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

      let freshnessMult = 1.0;
      if (staleLevel === 0) {
        if (player.comboTimer > 0) {
          player.comboMult = Math.min(MAX_COMBO_MULT, player.comboMult + 1);
        } else {
          player.comboMult = 1;
        }
        player.comboTimer = COMBO_DURATION;
        freshnessMult = 1.0;
      } else if (staleLevel === 1) {
        // Repeated trick: 50% points, multiplier doesn't climb, partial timer refresh
        freshnessMult = 0.5;
        player.comboTimer = Math.max(player.comboTimer, COMBO_DURATION * 0.55);
      } else {
        // Spammed stale trick: 25% points, multiplier drops!
        freshnessMult = 0.25;
        player.comboMult = Math.max(1, player.comboMult - 1);
        player.comboTimer = Math.min(player.comboTimer, COMBO_DURATION * 0.40);
      }

      if (player.comboMult > maxCombo) {
        maxCombo = player.comboMult;
      }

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

      // In-air combination multiplier (Backflip + Grab / Multi-Grab)
      let airMult = 1.0;
      if (completedFlips > 0 && grabCount >= 2) airMult = 2.0;
      else if (completedFlips > 0 && grabCount === 1) airMult = 1.5;
      else if (grabCount >= 2) airMult = 1.4;

      const earned = Math.max(25, Math.round((flipPts + grabPts) * airMult * player.comboMult * freshnessMult));
      trickScore += earned;

      // Speed boost & avalanche pushback scale down when repeating the same trick
      const baseBoost = (completedFlips > 0 && hadGrab) ? 1.75 : (completedFlips > 0 ? 1.35 : 0.95);
      const baseAvPush = (completedFlips * 0.16) + (grabCount * 0.10) + ((completedFlips > 0 && hadGrab) ? 0.08 : 0);
      player.boostTimer = Math.max(player.boostTimer, baseBoost * freshnessMult);
      avalancheThreat = Math.max(0.04, avalancheThreat - baseAvPush * freshnessMult);

      audio.playLand(false, completedFlips, hadGrab, player.comboMult, staleLevel);

      let label;
      let popupColor = '#ffe761';
      if (staleLevel === 2) {
        label = '+' + earned + ' ' + pickQuote('staleTrick', 'OJETÝ TRIK!');
        popupColor = '#d47a88';
      } else if (staleLevel === 1) {
        label = '+' + earned + ' ' + pickQuote('staleTrick', 'OPAK! 50%');
        popupColor = '#ff9b54';
      } else {
        const comboTag = player.comboMult > 1 ? (' X' + player.comboMult) : '';
        if (completedFlips > 0 && hadGrab) {
          const flipPrefix = completedFlips === 1 ? 'FLIP' : (completedFlips + 'X FLIP');
          const grabSuffix = grabCount >= 2 ? 'MULTI GRAB' : airGrabLastName;
          label = '+' + earned + ' ' + flipPrefix + '+' + grabSuffix + comboTag + '!';
          popupColor = '#ff70e0';
        } else if (completedFlips > 0) {
          const flipName = completedFlips === 1 ? 'BACKFLIP' : (completedFlips === 2 ? 'DOUBLE FLIP' : 'MEGA FLIP');
          label = '+' + earned + ' ' + flipName + comboTag + '!';
        } else {
          const grabName = grabCount >= 2 ? 'MULTI GRAB' : (airGrabLastName + ' GRAB');
          label = '+' + earned + ' ' + grabName + comboTag + '!';
          popupColor = '#4ef2ff';
        }
      }

      addPopup(player.x, groundY - 24, label, popupColor);
      if (staleLevel === 0) {
        if (player.comboMult >= 2) {
          addPopup(player.x, groundY - 35, pickQuote('comboHype', 'ČISTÝ STYL!'), '#a8ff3e');
        }
        spawnSparkles(player.x, groundY - 10, [popupColor, '#ffe761', '#ffffff', '#4ef2ff'], hadGrab ? 18 : 14);
        addCameraShake(0.11, (completedFlips > 0 && hadGrab) ? 2.2 : 1.6);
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
            if (player.activePress) endPress(true);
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

        // 1. Tap / bonk the skier from above -> SPEED BOOST + bounce + bonus points!
        if (riderBottomY > obTapTopY && riderBottomY <= obCoreTopY + 3) {
          ob.hitState = 'bonked';
          ob.vx = 0;
          trickScore += 150;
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

        // 2. Direct slam into the skier -> slow down & stumble just like a sketchy landing!
        if (Math.abs(dx) <= halfSkierW && riderBottomY > obCoreTopY + 3 && riderTopY < obBaseY - 1) {
          ob.hitState = 'crashed';
          ob.vx = 0;
          if (player.activePress) endPress(false);
          breakCombo();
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
        triggerGameOver(ob.isPine ? pickQuote('crashTree', 'NÁRAZ DO STROMU!') : pickQuote('crashRock', 'NÁRAZ DO SKÁLY!'));
        return;
      }

      // 2. Check top graze zone (skimming the top of a pine or boulder)
      if (!ob.grazed && Math.abs(dx) <= halfCoreW + 1 && riderBottomY > obGrazeTopY && riderBottomY <= obCoreTopY + 3) {
        ob.grazed = true;
        breakCombo();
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

    drawSky();
    drawParallaxLayer(farMountains, 0.06, 98, '#5373a8', '#8bb0db', false);
    drawParallaxLayer(midMountains, 0.17, 118, '#365280', '#698ec2', false);
    drawParallaxLayer(nearHills, 0.36, 138, '#95b9db', '#c5dff5', true);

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
      if (mobileControlsEnabled) drawMobileControls(0.55);
    } else if (gameState === STATE.PLAYING) {
      drawPlayingHUD();
      if (mobileControlsEnabled) drawMobileControls(1.0);
    } else if (gameState === STATE.GAME_OVER) {
      drawPlayingHUD();
      drawGameOverOverlay();
    }

    drawTrackButton();
    drawBoardButton();
    drawPhoneButton();
    drawMuteButton();
  }

  function drawSky() {
    // Crisp banded alpine winter sky with warm alpenglow near the horizon
    const bands = [
      { y: 0,   h: 22, color: '#1b3563' },
      { y: 22,  h: 22, color: '#274d85' },
      { y: 44,  h: 22, color: '#3b6ca8' },
      { y: 66,  h: 22, color: '#5c93c9' },
      { y: 88,  h: 20, color: '#8abae0' },
      { y: 108, h: 20, color: '#c2dcf0' },
      { y: 128, h: 52, color: '#f5dec9' }
    ];
    for (let i = 0; i < bands.length; i++) {
      ctx.fillStyle = bands[i].color;
      ctx.fillRect(0, bands[i].y, WIDTH, bands[i].h);
    }

    // Retro pixel winter sun
    const sunX = 252;
    const sunY = 34;
    ctx.fillStyle = 'rgba(255, 240, 196, 0.22)';
    ctx.fillRect(sunX - 13, sunY - 13, 26, 26);
    ctx.fillStyle = 'rgba(255, 244, 210, 0.42)';
    ctx.fillRect(sunX - 9, sunY - 9, 18, 18);
    ctx.fillStyle = '#fff6d6';
    ctx.fillRect(sunX - 6, sunY - 6, 12, 12);

    // Pixel clouds
    for (let i = 0; i < clouds.length; i++) {
      const c = clouds[i];
      const cx = Math.round(c.x);
      const cy = Math.round(c.y);
      ctx.fillStyle = '#d9ebf9';
      ctx.fillRect(cx + 3, cy, c.w - 6, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx, cy + 2, c.w, 4);
      ctx.fillStyle = '#b4d0eb';
      ctx.fillRect(cx + 2, cy + 5, c.w - 4, 2);
    }
  }

  function drawParallaxLayer(layer, parallaxFactor, baseScreenY, bodyColor, snowCapColor, withTinyPines) {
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
      ctx.fillStyle = '#5d83a8';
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
    // Draw column-by-column in 1px crisp pixel strips for razor-sharp sloped snow
    for (let sx = 0; sx < WIDTH; sx++) {
      const wx = cam.x + sx;
      const gy = Math.round(getTerrainY(wx) - cam.y);
      if (gy >= HEIGHT) continue;

      // Top bright snow crust (3px)
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx, gy, 1, 3);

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
        if (player.activeGrab) {
          liveLabel += (liveLabel ? '+' : '') + player.activeGrab.name;
          liveColor = player.grabLocked ? player.activeGrab.color : '#ffffff';
        } else if (player.airGrabs.length > 0 && player.announcedFlips === 0) {
          liveLabel = player.airGrabLastName + ' OK';
          liveColor = '#a8ff3e';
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
    for (let i = 0; i < snowflakes.length; i++) {
      const f = snowflakes[i];
      ctx.fillStyle = f.alpha > 0.7 ? '#ffffff' : '#d6eaf8';
      ctx.fillRect(Math.round(f.x), Math.round(f.y), f.size, f.size);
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

    // 1. Bottom-left 4-way Grab / Press D-Pad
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

    // Live Variety Combo & Freshness Bar in top-right below Track/Mute controls
    if (player.comboTimer > 0) {
      const tierColors = ['#9fd0f5', '#4ef2ff', '#ffe761', '#ff70e0', '#a8ff3e'];
      const accent = player.lastStaleLevel >= 1
        ? '#ff8c42'
        : tierColors[clamp(player.comboMult - 1, 0, tierColors.length - 1)];

      const cx = WIDTH - 103;
      const cy = 21;
      const cw = 98;
      const ch = 18;

      ctx.fillStyle = 'rgba(11, 21, 38, 0.68)';
      ctx.fillRect(cx, cy, cw, ch);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1;
      ctx.strokeRect(cx + 0.5, cy + 0.5, cw - 1, ch - 1);

      const comboTitle = 'COMBO X' + player.comboMult;
      global.PixelFont.drawText(ctx, comboTitle, cx + 4, cy + 4, {
        color: accent,
        scale: 1
      });

      if (player.lastStaleLevel >= 1 && Math.floor(globalTime * 8) % 2 === 0) {
        global.PixelFont.drawText(ctx, 'MIX!', cx + cw - 4, cy + 4, {
          align: 'right',
          color: '#ff4d6d',
          scale: 1
        });
      } else if (player.comboMult >= MAX_COMBO_MULT) {
        global.PixelFont.drawText(ctx, 'MAX', cx + cw - 4, cy + 4, {
          align: 'right',
          color: '#a8ff3e',
          scale: 1
        });
      }

      // Draining combo chain timer bar
      const barW = cw - 8;
      const ratio = clamp(player.comboTimer / COMBO_DURATION, 0, 1);
      ctx.fillStyle = '#1b2c47';
      ctx.fillRect(cx + 4, cy + 12, barW, 3);
      ctx.fillStyle = accent;
      ctx.fillRect(cx + 4, cy + 12, Math.round(barW * ratio), 3);
    }

    // Beer Spin Boost HUD indicator (+30% flip speed countdown, stacked cleanly below Combo)
    if (player.beerSpinTimer > 0) {
      const blinkingLow = player.beerSpinTimer < 1.5 && Math.floor(globalTime * 10) % 2 === 0;
      const bx = WIDTH - 103;
      const by = player.comboTimer > 0 ? 42 : 21;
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
    const boxY = 21;
    const boxW = WIDTH - 104;
    const boxH = 136;

    ctx.fillStyle = '#122138';
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeStyle = '#8db9dc';
    ctx.lineWidth = 1;
    ctx.strokeRect(boxX + 0.5, boxY + 0.5, boxW - 1, boxH - 1);
    ctx.strokeStyle = '#2b4a75';
    ctx.strokeRect(boxX + 2.5, boxY + 2.5, boxW - 5, boxH - 5);

    global.PixelFont.drawText(ctx, 'GAME OVER', WIDTH / 2, boxY + 11, {
      align: 'center',
      color: '#ff4d6d',
      scale: 2
    });

    global.PixelFont.drawText(ctx, gameOverReason, WIDTH / 2, boxY + 27, {
      align: 'center',
      color: '#ffae5c',
      scale: 1
    });

    // Divider line
    ctx.fillStyle = '#2b4a75';
    ctx.fillRect(boxX + 14, boxY + 37, boxW - 28, 1);

    // Score breakdown
    const leftCol = boxX + 16;
    const rightCol = boxX + boxW - 16;

    global.PixelFont.drawText(ctx, 'VZDÁLENOST:', leftCol, boxY + 45, { color: '#9fd0f5' });
    global.PixelFont.drawText(ctx, Math.floor(distanceMeters) + ' M', rightCol, boxY + 45, { align: 'right', color: '#ffffff' });

    global.PixelFont.drawText(ctx, 'TRIKY & BONUSY:', leftCol, boxY + 56, { color: '#9fd0f5' });
    global.PixelFont.drawText(ctx, '+' + trickScore, rightCol, boxY + 56, { align: 'right', color: '#4ef2ff' });

    global.PixelFont.drawText(ctx, 'SALTA / GRABY:', leftCol, boxY + 67, { color: '#9fd0f5' });
    global.PixelFont.drawText(ctx, flipsLanded + ' / ' + grabsLanded, rightCol, boxY + 67, { align: 'right', color: '#ffffff' });

    global.PixelFont.drawText(ctx, 'MAX COMBO:', leftCol, boxY + 78, { color: '#9fd0f5' });
    global.PixelFont.drawText(ctx, 'X' + maxCombo, rightCol, boxY + 78, { align: 'right', color: '#ff70e0' });

    ctx.fillStyle = '#2b4a75';
    ctx.fillRect(boxX + 14, boxY + 88, boxW - 28, 1);

    global.PixelFont.drawText(ctx, 'CELKEM SKÓRE:', leftCol, boxY + 95, { color: '#ffffff' });
    global.PixelFont.drawText(ctx, String(totalScore), rightCol, boxY + 95, { align: 'right', color: '#ffe761' });

    global.PixelFont.drawText(ctx, 'NEJVYŠŠÍ SKÓRE:', leftCol, boxY + 106, { color: '#ffe761' });
    global.PixelFont.drawText(ctx, String(highScore), rightCol, boxY + 106, { align: 'right', color: '#ffe761' });

    if (newRecordFlag && Math.floor(globalTime * 5) % 2 === 0) {
      global.PixelFont.drawText(ctx, 'NOVÝ REKORD!', WIDTH / 2, boxY - 10, {
        align: 'center',
        color: '#a8ff3e',
        scale: 1
      });
    }

    if (gameOverCooldown <= 0 && Math.floor(globalTime * 2.8) % 2 === 0) {
      global.PixelFont.drawText(ctx, 'MEZERNÍK / KLIK PRO RESTART', WIDTH / 2, boxY + 122, {
        align: 'center',
        color: '#ffffff',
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
    return isPointInRect(vx, vy, MUTE_BTN, 3);
  }

  function isPointInPhone(vx, vy) {
    return isPointInRect(vx, vy, PHONE_BTN, 2);
  }

  function isPointInBoard(vx, vy) {
    return isPointInRect(vx, vy, BOARD_BTN, 2);
  }

  function isPointInTrack(vx, vy) {
    return isPointInRect(vx, vy, TRACK_BTN, 2);
  }

  function isLeaderboardBlocking() {
    return Boolean(global.Leaderboard && global.Leaderboard.isOverlayBlockingInput && global.Leaderboard.isOverlayBlockingInput());
  }

  function hitTestMobileGrab(vx, vy) {
    if (!mobileControlsEnabled) return null;
    for (let i = 0; i < MOBILE_GRAB_BTNS.length; i++) {
      if (isPointInRect(vx, vy, MOBILE_GRAB_BTNS[i], 3)) {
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
