/**
 * LAVINA — Interactive 4-Layer Web Audio DnB & 8-bit Music Editor
 * Supports:
 *  - 4 layers: DnB Breakbeat Drums, Reese/Sub/Acid Bass, Atmospheric Pad, Synth Lead
 *  - Variable note lengths (1 to 16 steps) via click-drag stretching or default length selector
 *  - Easy per-step Bass Filter Cutoff automation bar lane with live real-time sweeps
 *  - Auto-save to localStorage for instant playback in index.html + full drop-in music.js export
 */
(function (global) {
  'use strict';

  const ME = global.MusicEngine;
  const STEPS = ME.STEPS_PER_PATTERN;

  const AUTO_MIN_HZ = 140;
  const AUTO_MAX_HZ = 2800;

  const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

  function midiToLabel(midi) {
    const name = NOTE_NAMES[midi % 12];
    const oct = Math.floor(midi / 12) - 1;
    return name + oct;
  }

  function isSharp(midi) {
    return NOTE_NAMES[midi % 12].indexOf('#') !== -1;
  }

  function normToHz(norm) {
    const n = Math.max(0, Math.min(1, norm));
    const hz = AUTO_MIN_HZ * Math.pow(AUTO_MAX_HZ / AUTO_MIN_HZ, n);
    return Math.round(hz / 10) * 10;
  }

  function hzToNorm(hz) {
    const clamped = Math.max(AUTO_MIN_HZ, Math.min(AUTO_MAX_HZ, hz));
    return Math.log(clamped / AUTO_MIN_HZ) / Math.log(AUTO_MAX_HZ / AUTO_MIN_HZ);
  }

  const SCALES = {
    Am: { root: 9, intervals: [0, 2, 3, 5, 7, 8, 10] },
    Fm: { root: 5, intervals: [0, 2, 3, 5, 7, 8, 10] },
    Dm: { root: 2, intervals: [0, 2, 3, 5, 7, 8, 10] },
    Em: { root: 4, intervals: [0, 2, 3, 5, 7, 8, 10] },
    chromatic: { root: 0, intervals: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] }
  };

  function buildNotesInRange(scaleKey, minMidi, maxMidi) {
    const sc = SCALES[scaleKey] || SCALES.Am;
    const list = [];
    for (let m = maxMidi; m >= minMidi; m--) {
      const rel = ((m - sc.root) % 12 + 12) % 12;
      if (sc.intervals.indexOf(rel) !== -1) {
        list.push(m);
      }
    }
    return list;
  }

  const DRUM_LANES = [
    { key: 'kick',  label: 'KICK',  css: 'active-kick' },
    { key: 'snare', label: 'SNARE', css: 'active-snare' },
    { key: 'ghost', label: 'GHOST', css: 'active-ghost' },
    { key: 'chh',   label: 'CHH',   css: 'active-chh' },
    { key: 'ohh',   label: 'OHH',   css: 'active-ohh' }
  ];

  const BEAT_PRESETS = {
    twostep: {
      kick:  [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      ghost: [0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1],
      chh:   [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1],
      ohh:   [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0]
    },
    amen: {
      kick:  [1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      ghost: [0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1],
      chh:   [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      ohh:   [0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0]
    },
    jungle: {
      kick:  [1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0],
      ghost: [0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 1],
      chh:   [1, 1, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 0, 1],
      ohh:   [0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0]
    },
    halftime: {
      kick:  [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      ghost: [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 1],
      chh:   [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1],
      ohh:   [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0]
    },
    clear: {
      kick:  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      ghost: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      chh:   [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      ohh:   [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    }
  };

  const AUTO_PRESETS = {
    sweepUp:   [220, 260, 320, 390, 480, 580, 700, 840, 1000, 1180, 1380, 1600, 1850, 2100, 2350, 2550],
    sweepDown: [2400, 2100, 1820, 1560, 1320, 1120, 940, 790, 660, 560, 470, 400, 340, 290, 240, 200],
    wobble:    [320, 950, 1650, 880, 340, 1100, 1850, 920, 320, 980, 1750, 860, 360, 1250, 2100, 1050],
    pump:      [420, 680, 1150, 1520, 500, 780, 1280, 920, 440, 720, 1340, 1720, 560, 980, 1620, 840],
    reset:     new Array(STEPS).fill(null)
  };

  function note(n, len) {
    return { n: n, len: len || 1 };
  }

  function makeEmptyPattern() {
    return {
      lead: new Array(STEPS).fill(null),
      bass: new Array(STEPS).fill(null),
      bassCutoff: new Array(STEPS).fill(null),
      pad: new Array(STEPS).fill(null),
      drums: {
        kick:  new Array(STEPS).fill(0),
        snare: new Array(STEPS).fill(0),
        ghost: new Array(STEPS).fill(0),
        chh:   new Array(STEPS).fill(0),
        ohh:   new Array(STEPS).fill(0)
      }
    };
  }

  function makeSongPreset(presetName) {
    if (presetName === 'alpine') {
      return ME.PRESET_SONGS && ME.PRESET_SONGS.alpine
        ? ME.cloneSong(ME.PRESET_SONGS.alpine)
        : ME.cloneSong(ME.DEFAULT_SONG);
    }

    if (presetName === 'neuro') {
      return {
        name: 'Dark Neuro DnB',
        bpm: 174,
        swing: 0.0,
        volume: 0.58,
        lead: { wave: 'sawtooth', volume: 0.44, delay: true, muted: false },
        bass: { style: 'reese', cutoff: 900, volume: 0.88, muted: false },
        pad: { style: 'fifth', cutoff: 1100, volume: 0.36, delay: true, muted: false },
        drums: { volume: 0.90, muted: false },
        arrangement: ['A', 'A', 'B', 'C'],
        patterns: {
          A: {
            lead: [note(62, 2), null, null, note(65, 2), null, null, note(69, 2), null, note(62, 2), null, null, note(70, 1), note(69, 2), null, note(65, 2), null],
            bass: [note(38, 6), null, null, null, null, null, note(39, 4), null, null, null, note(38, 4), null, null, null, note(36, 2), null],
            bassCutoff: [340, 620, 1180, 1820, 1450, 760, 480, 1120, 1980, 1200, 420, 880, 1650, 2240, 1400, 620],
            pad: [note(50, 16), null, null, null, null, null, null, null, null, null, null, null, null, null, null, null],
            drums: JSON.parse(JSON.stringify(BEAT_PRESETS.amen))
          },
          B: {
            lead: [note(62, 2), null, note(65, 2), null, note(69, 2), null, note(70, 2), null, note(69, 2), null, note(65, 2), null, note(64, 2), null, note(62, 2), null],
            bass: [note(38, 4), null, null, null, note(41, 4), null, null, null, note(45, 4), null, null, null, note(41, 2), null, note(39, 2), null],
            bassCutoff: AUTO_PRESETS.wobble.slice(),
            pad: [note(50, 8), null, null, null, null, null, null, null, note(53, 8), null, null, null, null, null, null, null],
            drums: JSON.parse(JSON.stringify(BEAT_PRESETS.twostep))
          },
          C: {
            lead: [note(74, 2), null, note(72, 2), null, note(70, 2), null, note(69, 2), null, note(65, 2), null, note(64, 2), null, note(62, 2), null, note(69, 2), null],
            bass: [note(34, 6), null, null, null, null, null, note(36, 6), null, null, null, null, null, note(38, 4), null, null, null],
            bassCutoff: AUTO_PRESETS.sweepUp.slice(),
            pad: [note(58, 8), null, null, null, null, null, null, null, note(57, 8), null, null, null, null, null, null, null],
            drums: JSON.parse(JSON.stringify(BEAT_PRESETS.jungle))
          },
          D: makeEmptyPattern()
        }
      };
    }

    if (presetName === 'liquid') {
      return {
        name: 'Chill Liquid DnB',
        bpm: 170,
        swing: 0.08,
        volume: 0.56,
        lead: { wave: 'liquid', volume: 0.64, delay: true, muted: false },
        bass: { style: 'sub', cutoff: 440, volume: 0.84, muted: false },
        pad: { style: 'chord', cutoff: 1650, volume: 0.54, delay: true, muted: false },
        drums: { volume: 0.78, muted: false },
        arrangement: ['A', 'B', 'A', 'C'],
        patterns: {
          A: {
            lead: [note(65, 2), null, note(68, 2), null, note(72, 2), null, note(75, 2), null, note(72, 2), null, note(68, 2), null, note(70, 2), null, note(68, 2), null],
            bass: [note(29, 8), null, null, null, null, null, null, null, note(32, 6), null, null, null, null, null, note(34, 2), null],
            bassCutoff: [320, 360, 420, 480, 520, 480, 420, 360, 380, 460, 560, 620, 540, 460, 520, 420],
            pad: [note(53, 8), null, null, null, null, null, null, null, note(56, 8), null, null, null, null, null, null, null],
            drums: JSON.parse(JSON.stringify(BEAT_PRESETS.twostep))
          },
          B: {
            lead: [note(68, 2), null, note(72, 2), null, note(75, 2), null, note(77, 2), null, note(75, 2), null, note(72, 2), null, note(70, 2), null, note(72, 2), null],
            bass: [note(32, 8), null, null, null, null, null, null, null, note(34, 6), null, null, null, null, null, note(36, 2), null],
            bassCutoff: new Array(STEPS).fill(null),
            pad: [note(56, 8), null, null, null, null, null, null, null, note(58, 8), null, null, null, null, null, null, null],
            drums: JSON.parse(JSON.stringify(BEAT_PRESETS.twostep))
          },
          C: {
            lead: [note(77, 2), null, note(75, 2), null, note(72, 2), null, note(70, 2), null, note(68, 2), null, note(70, 2), null, note(72, 2), null, note(65, 2), null],
            bass: [note(34, 6), null, null, null, null, null, note(36, 4), null, null, null, note(29, 6), null, null, null, null, null],
            bassCutoff: AUTO_PRESETS.pump.slice(),
            pad: [note(58, 8), null, null, null, null, null, null, null, note(60, 8), null, null, null, null, null, null, null],
            drums: JSON.parse(JSON.stringify(BEAT_PRESETS.amen))
          },
          D: makeEmptyPattern()
        }
      };
    }

    return {
      name: 'Můj DnB Track',
      bpm: 172,
      swing: 0.0,
      volume: 0.55,
      lead: { wave: 'square', volume: 0.56, delay: true, muted: false },
      bass: { style: 'reese', cutoff: 680, volume: 0.80, muted: false },
      pad: { style: 'chord', cutoff: 1450, volume: 0.45, delay: true, muted: false },
      drums: { volume: 0.85, muted: false },
      arrangement: ['A', 'A', 'B', 'B'],
      patterns: {
        A: makeEmptyPattern(),
        B: makeEmptyPattern(),
        C: makeEmptyPattern(),
        D: makeEmptyPattern()
      }
    };
  }

  // --- Editor State ---
  let song = ME.loadSong();
  const player = new ME.MusicPlayer(song);

  let activePattern = 'A';
  let activeScale = 'Am';
  let currentPlayheadStep = -1;
  let currentPlayheadArr = -1;

  // Default step lengths for single-click stamping
  const defaultLen = {
    bass: 2,
    pad: 8,
    lead: 2
  };

  // Drag state for drums, piano rolls (stretch/erase), and automation lane
  let dragState = null;

  // --- DOM Elements ---
  const btnPlay = document.getElementById('btn-play');
  const btnLoopMode = document.getElementById('btn-loop-mode');
  const inputBpm = document.getElementById('input-bpm');
  const rangeMasterVol = document.getElementById('range-master-vol');
  const rangeSwing = document.getElementById('range-swing');
  const selectScale = document.getElementById('select-scale');
  const selectPreset = document.getElementById('select-preset');
  const saveStatusEl = document.getElementById('save-status');

  const patternTabsEl = document.getElementById('pattern-tabs');
  const arrangementStripEl = document.getElementById('arrangement-strip');
  const stepRulerEl = document.getElementById('step-ruler');
  const drumGridEl = document.getElementById('drum-grid');
  const bassGridEl = document.getElementById('bass-grid');
  const bassAutoLaneEl = document.getElementById('bass-auto-lane');
  const autoHoverValEl = document.getElementById('auto-hover-val');
  const padGridEl = document.getElementById('pad-grid');
  const leadGridEl = document.getElementById('lead-grid');

  const selectBassLen = document.getElementById('select-bass-len');
  const selectBassStyle = document.getElementById('select-bass-style');
  const rangeBassCutoff = document.getElementById('range-bass-cutoff');
  const labelBassCutoff = document.getElementById('label-bass-cutoff');

  const selectPadLen = document.getElementById('select-pad-len');
  const selectPadStyle = document.getElementById('select-pad-style');
  const rangePadCutoff = document.getElementById('range-pad-cutoff');
  const labelPadCutoff = document.getElementById('label-pad-cutoff');
  const chkPadDelay = document.getElementById('chk-pad-delay');

  const selectLeadLen = document.getElementById('select-lead-len');
  const selectLeadWave = document.getElementById('select-lead-wave');
  const chkLeadDelay = document.getElementById('chk-lead-delay');

  const toastEl = document.getElementById('toast');
  let toastTimer = null;

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.classList.remove('show');
    }, 2200);
  }

  function getPat() {
    if (!song.patterns[activePattern]) {
      song.patterns[activePattern] = makeEmptyPattern();
    }
    const p = song.patterns[activePattern];
    if (!Array.isArray(p.pad)) p.pad = new Array(STEPS).fill(null);
    if (!Array.isArray(p.bassCutoff)) p.bassCutoff = new Array(STEPS).fill(null);
    return p;
  }

  function persistSong() {
    player.setSong(song);
    const ok = ME.saveSong(song);
    saveStatusEl.textContent = ok ? 'Uloženo pro hru ✓' : 'Uložení selhalo';
  }

  // --- Note Span Helpers (for multi-step sustained notes) ---
  function findNoteCoveringStep(trackArr, step) {
    for (let s = step; s >= 0; s--) {
      const parsed = ME.parseNoteSlot(trackArr[s]);
      if (parsed) {
        if (s + parsed.len > step) {
          return { startStep: s, noteObj: parsed };
        }
        return null;
      }
    }
    return null;
  }

  function setNoteWithLen(trackArr, startStep, midi, desiredLen) {
    // 1. If an earlier note overlaps startStep, trim it cleanly right before startStep
    const covering = findNoteCoveringStep(trackArr, startStep);
    if (covering && covering.startStep < startStep) {
      trackArr[covering.startStep] = {
        n: covering.noteObj.n,
        len: startStep - covering.startStep
      };
    }

    // 2. Clamp length within pattern and clear any notes inside its span
    const clampedLen = Math.max(1, Math.min(desiredLen, STEPS - startStep));
    trackArr[startStep] = { n: midi, len: clampedLen };
    for (let s = startStep + 1; s < startStep + clampedLen; s++) {
      trackArr[s] = null;
    }
  }

  function deleteNoteAtStep(trackArr, step) {
    const covering = findNoteCoveringStep(trackArr, step);
    if (covering) {
      trackArr[covering.startStep] = null;
      return true;
    }
    return false;
  }

  // --- Live Audio Preview Helpers ---
  function previewDrum(drumKey) {
    player.ensureStandaloneContext();
    const dv = song.drums.volume;
    if (drumKey === 'kick') player.triggerKick(null, dv);
    else if (drumKey === 'snare') player.triggerSnare(null, dv, false);
    else if (drumKey === 'ghost') player.triggerSnare(null, dv * 0.45, true);
    else if (drumKey === 'chh') player.triggerHat(null, dv * 0.55, false);
    else if (drumKey === 'ohh') player.triggerHat(null, dv * 0.6, true);
  }

  function previewBass(midi, step) {
    player.ensureStandaloneContext();
    const pat = getPat();
    const autoHz = (step !== undefined && pat.bassCutoff && typeof pat.bassCutoff[step] === 'number')
      ? pat.bassCutoff[step]
      : song.bass.cutoff;
    player.triggerBass(midi, null, 0.28, autoHz);
  }

  function previewPad(midi) {
    player.ensureStandaloneContext();
    player.triggerPad(midi, null, 0.65);
  }

  function previewLead(midi) {
    player.ensureStandaloneContext();
    player.triggerLead(midi, null, 0.20);
  }

  // --- Rendering UI ---
  function syncControlsFromSong() {
    inputBpm.value = String(song.bpm || 172);
    rangeMasterVol.value = String(song.volume !== undefined ? song.volume : 0.55);
    rangeSwing.value = String(song.swing || 0);

    selectBassStyle.value = song.bass.style || 'reese';
    rangeBassCutoff.value = String(song.bass.cutoff || 680);
    labelBassCutoff.textContent = (song.bass.cutoff || 680) + ' Hz';

    selectPadStyle.value = (song.pad && song.pad.style) || 'chord';
    rangePadCutoff.value = String((song.pad && song.pad.cutoff) || 1450);
    labelPadCutoff.textContent = ((song.pad && song.pad.cutoff) || 1450) + ' Hz';
    chkPadDelay.checked = Boolean(song.pad && song.pad.delay);

    selectLeadWave.value = song.lead.wave || 'square';
    chkLeadDelay.checked = Boolean(song.lead.delay);

    document.querySelectorAll('.track-vol').forEach(function (el) {
      const tr = el.dataset.track;
      if (song[tr]) el.value = String(song[tr].volume);
    });
    document.querySelectorAll('.mute-btn').forEach(function (el) {
      const tr = el.dataset.track;
      el.classList.toggle('muted', Boolean(song[tr] && song[tr].muted));
    });
  }

  function renderPatternTabs() {
    patternTabsEl.querySelectorAll('.pat-tab').forEach(function (btn) {
      btn.classList.toggle('active', btn.dataset.pat === activePattern);
    });
  }

  function renderArrangement() {
    arrangementStripEl.innerHTML = '';
    const keys = ['A', 'B', 'C', 'D'];

    song.arrangement.forEach(function (patKey, idx) {
      const btn = document.createElement('button');
      btn.className = 'arr-slot';
      if (player.isPlaying && player.loopMode === 'song' && idx === currentPlayheadArr) {
        btn.classList.add('playing-bar');
      }
      btn.textContent = patKey;
      btn.title = 'Takt ' + (idx + 1) + ': kliknutím přepneš pattern (A→B→C→D)';

      btn.addEventListener('click', function () {
        const nextKey = keys[(keys.indexOf(patKey) + 1) % keys.length];
        song.arrangement[idx] = nextKey;
        persistSong();
        renderArrangement();
      });

      arrangementStripEl.appendChild(btn);
    });
  }

  function renderStepRuler() {
    stepRulerEl.innerHTML = '';
    const spacer = document.createElement('div');
    spacer.className = 'ruler-cell';
    spacer.textContent = 'KROK';
    stepRulerEl.appendChild(spacer);

    for (let s = 0; s < STEPS; s++) {
      const cell = document.createElement('div');
      cell.className = 'ruler-cell' + (s % 4 === 0 ? ' beat-start' : '');
      cell.dataset.step = String(s);
      cell.textContent = s % 4 === 0 ? String(s / 4 + 1) : '·';
      stepRulerEl.appendChild(cell);
    }
  }

  function renderDrumGrid() {
    const pat = getPat();
    drumGridEl.innerHTML = '';

    DRUM_LANES.forEach(function (lane) {
      const rowEl = document.createElement('div');
      rowEl.className = 'grid-row';

      const labelBtn = document.createElement('button');
      labelBtn.className = 'row-label';
      labelBtn.textContent = lane.label;
      labelBtn.title = 'Poslechnout ' + lane.label;
      labelBtn.addEventListener('click', function () {
        previewDrum(lane.key);
      });
      rowEl.appendChild(labelBtn);

      for (let s = 0; s < STEPS; s++) {
        const cell = document.createElement('div');
        const isBeatAlt = Math.floor(s / 4) % 2 === 1;
        cell.className = 'step-cell' + (isBeatAlt ? ' beat-alt' : '');
        cell.dataset.track = 'drums';
        cell.dataset.drum = lane.key;
        cell.dataset.step = String(s);

        if (pat.drums[lane.key] && pat.drums[lane.key][s]) {
          cell.classList.add(lane.css);
        }

        cell.addEventListener('contextmenu', function (e) { e.preventDefault(); });
        cell.addEventListener('pointerdown', function (e) {
          e.preventDefault();
          const curVal = pat.drums[lane.key][s] ? 1 : 0;
          const erase = (e.button === 2) || curVal === 1;
          dragState = { mode: 'drum', drumKey: lane.key, erase: erase };
          applyDrumCell(lane.key, s, erase ? 0 : 1);
        });
        cell.addEventListener('pointerenter', function () {
          if (dragState && dragState.mode === 'drum' && dragState.drumKey === lane.key) {
            applyDrumCell(lane.key, s, dragState.erase ? 0 : 1);
          }
        });

        rowEl.appendChild(cell);
      }

      drumGridEl.appendChild(rowEl);
    });
  }

  function applyDrumCell(drumKey, step, value) {
    const pat = getPat();
    if (pat.drums[drumKey][step] === value) return;
    pat.drums[drumKey][step] = value;
    if (value === 1 && !player.isPlaying) {
      previewDrum(drumKey);
    }
    persistSong();
    const lane = DRUM_LANES.find(function (l) { return l.key === drumKey; });
    const cell = drumGridEl.querySelector('[data-drum="' + drumKey + '"][data-step="' + step + '"]');
    if (cell && lane) cell.classList.toggle(lane.css, Boolean(value));
  }

  function paintPianoClasses(containerEl, trackName, activeClass) {
    const trackArr = getPat()[trackName];
    // Pre-compute step -> { midi, isHead, isTail, isEnd, hasTail, len }
    const stepMap = new Array(STEPS).fill(null);
    for (let s = 0; s < STEPS; s++) {
      const parsed = ME.parseNoteSlot(trackArr[s]);
      if (!parsed) continue;
      let effLen = Math.min(parsed.len, STEPS - s);
      for (let k = 1; k < effLen; k++) {
        if (trackArr[s + k] !== null && trackArr[s + k] !== undefined) {
          effLen = k;
          break;
        }
      }
      for (let k = 0; k < effLen; k++) {
        stepMap[s + k] = {
          midi: parsed.n,
          isHead: k === 0,
          isTail: k > 0,
          isEnd: k === effLen - 1,
          hasTail: effLen > 1,
          len: effLen
        };
      }
    }

    containerEl.querySelectorAll('.step-cell').forEach(function (cell) {
      const s = parseInt(cell.dataset.step, 10);
      const m = parseInt(cell.dataset.midi, 10);
      const info = stepMap[s];
      const match = info && info.midi === m;

      cell.classList.toggle(activeClass, Boolean(match));
      cell.classList.toggle('note-head', Boolean(match && info.isHead));
      cell.classList.toggle('note-has-tail', Boolean(match && info.isHead && info.hasTail));
      cell.classList.toggle('note-tail', Boolean(match && info.isTail));
      cell.classList.toggle('note-end', Boolean(match && info.isTail && info.isEnd));

      if (match && info.isHead && info.len > 1) {
        cell.setAttribute('data-len-badge', String(info.len));
      } else {
        cell.removeAttribute('data-len-badge');
      }
    });
  }

  function renderPianoGrid(containerEl, trackName, minMidi, maxMidi, activeClass) {
    const notes = buildNotesInRange(activeScale, minMidi, maxMidi);
    const rootPc = (SCALES[activeScale] || SCALES.Am).root;

    containerEl.innerHTML = '';

    notes.forEach(function (midi) {
      const rowEl = document.createElement('div');
      rowEl.className = 'grid-row';

      const labelBtn = document.createElement('button');
      const sharp = isSharp(midi);
      const isRoot = activeScale !== 'chromatic' && (midi % 12 === rootPc);
      labelBtn.className = 'row-label' + (isRoot ? ' root-note' : '') + (sharp ? ' sharp-note' : '');
      labelBtn.textContent = midiToLabel(midi);
      labelBtn.title = 'Poslechnout tón ' + midiToLabel(midi);
      labelBtn.addEventListener('click', function () {
        if (trackName === 'bass') previewBass(midi);
        else if (trackName === 'pad') previewPad(midi);
        else previewLead(midi);
      });
      rowEl.appendChild(labelBtn);

      for (let s = 0; s < STEPS; s++) {
        const cell = document.createElement('div');
        const isBeatAlt = Math.floor(s / 4) % 2 === 1;
        cell.className = 'step-cell' + (isBeatAlt ? ' beat-alt' : '');
        cell.dataset.track = trackName;
        cell.dataset.midi = String(midi);
        cell.dataset.step = String(s);

        cell.addEventListener('contextmenu', function (e) { e.preventDefault(); });

        cell.addEventListener('pointerdown', function (e) {
          e.preventDefault();
          const trackArr = getPat()[trackName];
          const covering = findNoteCoveringStep(trackArr, s);

          // Right click always erases the note covering this step
          if (e.button === 2) {
            dragState = { mode: 'pianoErase', track: trackName, containerEl: containerEl, activeClass: activeClass };
            if (deleteNoteAtStep(trackArr, s)) {
              persistSong();
              paintPianoClasses(containerEl, trackName, activeClass);
            }
            return;
          }

          // Clicking the HEAD of the exact same note -> toggle it OFF
          if (covering && covering.startStep === s && covering.noteObj.n === midi) {
            trackArr[s] = null;
            dragState = { mode: 'pianoErase', track: trackName, containerEl: containerEl, activeClass: activeClass };
            persistSong();
            paintPianoClasses(containerEl, trackName, activeClass);
            return;
          }

          // Clicking the TAIL of the exact same note -> resize its length right here & allow dragging!
          if (covering && covering.startStep < s && covering.noteObj.n === midi) {
            const newLen = s - covering.startStep + 1;
            setNoteWithLen(trackArr, covering.startStep, midi, newLen);
            dragState = {
              mode: 'pianoStretch',
              track: trackName,
              startStep: covering.startStep,
              midi: midi,
              containerEl: containerEl,
              activeClass: activeClass
            };
            persistSong();
            paintPianoClasses(containerEl, trackName, activeClass);
            return;
          }

          // Otherwise place a new note with default length and allow dragging right to stretch it!
          const initLen = defaultLen[trackName] || 1;
          setNoteWithLen(trackArr, s, midi, initLen);
          if (!player.isPlaying) {
            if (trackName === 'bass') previewBass(midi, s);
            else if (trackName === 'pad') previewPad(midi);
            else previewLead(midi);
          }

          dragState = {
            mode: 'pianoStretch',
            track: trackName,
            startStep: s,
            midi: midi,
            containerEl: containerEl,
            activeClass: activeClass
          };
          persistSong();
          paintPianoClasses(containerEl, trackName, activeClass);
        });

        cell.addEventListener('pointerenter', function () {
          if (!dragState) return;
          const trackArr = getPat()[trackName];

          if (dragState.mode === 'pianoErase' && dragState.track === trackName) {
            if (deleteNoteAtStep(trackArr, s)) {
              persistSong();
              paintPianoClasses(containerEl, trackName, activeClass);
            }
          } else if (dragState.mode === 'pianoStretch' && dragState.track === trackName) {
            if (s >= dragState.startStep) {
              const newLen = s - dragState.startStep + 1;
              setNoteWithLen(trackArr, dragState.startStep, dragState.midi, newLen);
              persistSong();
              paintPianoClasses(containerEl, trackName, activeClass);
            }
          }
        });

        rowEl.appendChild(cell);
      }

      containerEl.appendChild(rowEl);
    });

    paintPianoClasses(containerEl, trackName, activeClass);
  }

  // --- Bass Filter Cutoff Automation Lane ---
  function renderBassAutoLane() {
    bassAutoLaneEl.innerHTML = '';

    const label = document.createElement('div');
    label.className = 'auto-label';
    label.innerHTML = '<span>2.8k</span><span>FILTR</span><span>140Hz</span>';
    bassAutoLaneEl.appendChild(label);

    for (let s = 0; s < STEPS; s++) {
      const slot = document.createElement('div');
      const isBeatAlt = Math.floor(s / 4) % 2 === 1;
      slot.className = 'auto-bar-slot' + (isBeatAlt ? ' beat-alt' : '');
      slot.dataset.step = String(s);

      const fill = document.createElement('div');
      fill.className = 'auto-bar-fill';
      const cap = document.createElement('div');
      cap.className = 'auto-bar-cap';
      slot.appendChild(fill);
      slot.appendChild(cap);

      slot.addEventListener('contextmenu', function (e) { e.preventDefault(); });

      slot.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        if (e.button === 2) {
          dragState = { mode: 'autoReset' };
          setBassAutoStep(s, null);
        } else {
          dragState = { mode: 'autoDraw' };
          const hz = getHzFromSlotEvent(slot, e);
          setBassAutoStep(s, hz);
        }
      });

      slot.addEventListener('pointermove', function (e) {
        if (dragState && dragState.mode === 'autoDraw') {
          const hz = getHzFromSlotEvent(slot, e);
          setBassAutoStep(s, hz);
        } else if (dragState && dragState.mode === 'autoReset') {
          setBassAutoStep(s, null);
        }
        updateAutoReadout(s);
      });

      slot.addEventListener('pointerenter', function (e) {
        if (dragState && dragState.mode === 'autoDraw') {
          const hz = getHzFromSlotEvent(slot, e);
          setBassAutoStep(s, hz);
        } else if (dragState && dragState.mode === 'autoReset') {
          setBassAutoStep(s, null);
        }
        updateAutoReadout(s);
      });

      slot.addEventListener('pointerleave', function () {
        if (!dragState) autoHoverValEl.textContent = '';
      });

      bassAutoLaneEl.appendChild(slot);
    }

    updateBassAutoVisuals();
  }

  function getHzFromSlotEvent(slotEl, e) {
    const rect = slotEl.getBoundingClientRect();
    const norm = 1 - (e.clientY - rect.top) / rect.height;
    return normToHz(norm);
  }

  function setBassAutoStep(step, hzOrNull) {
    const pat = getPat();
    if (pat.bassCutoff[step] === hzOrNull) return;
    pat.bassCutoff[step] = hzOrNull;
    persistSong();
    updateBassAutoVisuals();
    updateAutoReadout(step);
  }

  function updateAutoReadout(step) {
    const pat = getPat();
    const val = pat.bassCutoff[step];
    if (typeof val === 'number') {
      autoHoverValEl.textContent = 'Krok ' + (step + 1) + ': ' + val + ' Hz';
    } else {
      autoHoverValEl.textContent = 'Krok ' + (step + 1) + ': zákl. (' + song.bass.cutoff + ' Hz)';
    }
  }

  function updateBassAutoVisuals() {
    const pat = getPat();
    const globalCut = song.bass.cutoff || 680;

    bassAutoLaneEl.querySelectorAll('.auto-bar-slot').forEach(function (slot) {
      const s = parseInt(slot.dataset.step, 10);
      const customHz = pat.bassCutoff[s];
      const isDefault = typeof customHz !== 'number';
      const displayHz = isDefault ? globalCut : customHz;
      const pct = Math.round(hzToNorm(displayHz) * 100);

      slot.classList.toggle('is-default', isDefault);
      const fill = slot.querySelector('.auto-bar-fill');
      const cap = slot.querySelector('.auto-bar-cap');
      fill.style.height = pct + '%';
      cap.style.bottom = Math.max(0, Math.min(96, pct)) + '%';
    });
  }

  function renderAllGrids() {
    renderPatternTabs();
    renderArrangement();
    renderDrumGrid();
    renderPianoGrid(bassGridEl, 'bass', 28, 48, 'active-bass');
    renderBassAutoLane();
    renderPianoGrid(padGridEl, 'pad', 48, 69, 'active-pad');
    renderPianoGrid(leadGridEl, 'lead', 62, 81, 'active-lead');
    highlightPlayhead(currentPlayheadStep);
  }

  function highlightPlayhead(step) {
    document.querySelectorAll('.ruler-cell.playhead').forEach(function (el) {
      el.classList.remove('playhead');
    });
    document.querySelectorAll('.playhead-col').forEach(function (el) {
      el.classList.remove('playhead-col');
    });

    if (step < 0 || !player.isPlaying) return;

    const rulerCell = stepRulerEl.querySelector('[data-step="' + step + '"]');
    if (rulerCell) rulerCell.classList.add('playhead');

    document.querySelectorAll('.step-cell[data-step="' + step + '"], .auto-bar-slot[data-step="' + step + '"]').forEach(function (el) {
      el.classList.add('playhead-col');
    });
  }

  // --- Transport Controls ---
  function togglePlayback() {
    if (player.isPlaying) {
      player.stop();
      currentPlayheadStep = -1;
      currentPlayheadArr = -1;
      btnPlay.textContent = '▶ Přehrát';
      btnPlay.classList.remove('playing');
      highlightPlayhead(-1);
      renderArrangement();
    } else {
      player.activePatternKey = activePattern;
      player.setSong(song);
      player.start(true);
      btnPlay.textContent = '⏹ Stop';
      btnPlay.classList.add('playing');
    }
  }

  player.onStep = function (info) {
    if (!player.isPlaying) return;
    currentPlayheadStep = info.stepIndex;
    currentPlayheadArr = info.arrIndex;
    renderArrangement();
    highlightPlayhead(info.stepIndex);
  };

  // --- Export Complete Drop-In music.js ---
  function buildCompleteDropInMusicJs() {
    const songJson = JSON.stringify(song, null, 2)
      .split('\n')
      .map(function (line, i) { return i === 0 ? line : '  ' + line; })
      .join('\n');

    const presetsJson = JSON.stringify(ME.PRESET_SONGS || {}, null, 2)
      .split('\n')
      .map(function (line, i) { return i === 0 ? line : '  ' + line; })
      .join('\n');

    const trackListJson = JSON.stringify(ME.TRACK_LIST || [], null, 2)
      .split('\n')
      .map(function (line, i) { return i === 0 ? line : '  ' + line; })
      .join('\n');

    return (
      '/**\n' +
      ' * AWWLANCHE — 4-Layer Web Audio DnB & Chiptune Sequencer Engine\n' +
      ' * Exported from AWWLANCHE Music Editor (drop-in replacement for music.js).\n' +
      ' */\n' +
      '(function (global) {\n' +
      "  'use strict';\n\n" +
      "  const STORAGE_KEY = 'lavina_custom_music_v1';\n" +
      "  const TRACK_STORAGE_KEY = 'lavina_selected_track_v1';\n" +
      '  const STEPS_PER_PATTERN = 16;\n' +
      '  function midiToFreq(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }\n' +
      '  function clamp(v, min, max) { return v < min ? min : (v > max ? max : v); }\n' +
      '  function cloneSong(s) { return JSON.parse(JSON.stringify(s)); }\n' +
      '  const parseNoteSlot = ' + ME.parseNoteSlot.toString() + ';\n\n' +
      '  const DEFAULT_SONG = ' + songJson + ';\n\n' +
      '  const TRACK_LIST = ' + trackListJson + ';\n\n' +
      '  const PRESET_SONGS = ' + presetsJson + ';\n\n' +
      '  const getSelectedTrackId = ' + ME.getSelectedTrackId.toString() + ';\n' +
      '  const setSelectedTrackId = ' + ME.setSelectedTrackId.toString() + ';\n' +
      '  const getTrackInfo = ' + ME.getTrackInfo.toString() + ';\n' +
      '  const cycleTrack = ' + ME.cycleTrack.toString() + ';\n' +
      '  const getTrackSong = ' + ME.getTrackSong.toString() + ';\n' +
      '  const normalizeSong = ' + ME.normalizeSong.toString() + ';\n' +
      '  const loadSong = ' + ME.loadSong.toString() + ';\n' +
      '  const saveSong = ' + ME.saveSong.toString() + ';\n' +
      '  const resetSavedSong = ' + ME.resetSavedSong.toString() + ';\n\n' +
      '  const MusicPlayer = ' + ME.MusicPlayer.toString() + ';\n\n' +
      '  global.MusicEngine = {\n' +
      '    STORAGE_KEY, TRACK_STORAGE_KEY, STEPS_PER_PATTERN, DEFAULT_SONG, PRESET_SONGS, TRACK_LIST,\n' +
      '    cloneSong, normalizeSong, parseNoteSlot, loadSong, saveSong, resetSavedSong,\n' +
      '    getSelectedTrackId, setSelectedTrackId, getTrackInfo, cycleTrack, getTrackSong,\n' +
      '    midiToFreq, MusicPlayer\n' +
      '  };\n' +
      '})(window);\n'
    );
  }

  function copySongObject() {
    const text = 'const DEFAULT_SONG = ' + JSON.stringify(song, null, 2) + ';';
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        showToast('JS objekt skladby zkopírován do schránky!');
      }).catch(function () {
        showToast('Kopírování selhalo — použij Stáhnout music.js.');
      });
    } else {
      showToast('Použij tlačítko Stáhnout music.js.');
    }
  }

  // --- Wire UI Events ---
  global.addEventListener('pointerup', function () {
    if (dragState && (dragState.mode === 'autoDraw' || dragState.mode === 'autoReset')) {
      autoHoverValEl.textContent = '';
    }
    dragState = null;
  });
  global.addEventListener('pointercancel', function () { dragState = null; });

  btnPlay.addEventListener('click', togglePlayback);

  btnLoopMode.addEventListener('click', function () {
    player.loopMode = player.loopMode === 'song' ? 'pattern' : 'song';
    player.activePatternKey = activePattern;
    btnLoopMode.textContent = player.loopMode === 'song' ? '🔁 Celá skladba' : '🔁 Jen pattern ' + activePattern;
    renderArrangement();
  });

  inputBpm.addEventListener('input', function () {
    const v = parseInt(inputBpm.value, 10);
    if (Number.isFinite(v) && v >= 60 && v <= 240) {
      song.bpm = v;
      persistSong();
    }
  });

  document.querySelectorAll('.chip[data-bpm]').forEach(function (chip) {
    chip.addEventListener('click', function () {
      song.bpm = parseInt(chip.dataset.bpm, 10);
      inputBpm.value = String(song.bpm);
      persistSong();
      showToast('Tempo nastaveno na ' + song.bpm + ' BPM');
    });
  });

  rangeMasterVol.addEventListener('input', function () {
    song.volume = parseFloat(rangeMasterVol.value);
    persistSong();
  });

  rangeSwing.addEventListener('input', function () {
    song.swing = parseFloat(rangeSwing.value);
    persistSong();
  });

  // Pattern selection
  patternTabsEl.querySelectorAll('.pat-tab').forEach(function (btn) {
    btn.addEventListener('click', function () {
      activePattern = btn.dataset.pat;
      player.activePatternKey = activePattern;
      if (player.loopMode === 'pattern') {
        btnLoopMode.textContent = '🔁 Jen pattern ' + activePattern;
      }
      renderAllGrids();
    });
  });

  document.getElementById('btn-copy-pat').addEventListener('click', function () {
    const target = prompt('Zkopírovat pattern ' + activePattern + ' do slotu (A, B, C nebo D):', 'B');
    if (!target) return;
    const key = target.trim().toUpperCase();
    if (['A', 'B', 'C', 'D'].indexOf(key) === -1) {
      showToast('Zadej A, B, C nebo D.');
      return;
    }
    song.patterns[key] = JSON.parse(JSON.stringify(getPat()));
    persistSong();
    activePattern = key;
    renderAllGrids();
    showToast('Pattern zkopírován do ' + key);
  });

  document.getElementById('btn-clear-pat').addEventListener('click', function () {
    if (!confirm('Vyčistit všechny stopy v patternu ' + activePattern + '?')) return;
    song.patterns[activePattern] = makeEmptyPattern();
    persistSong();
    renderAllGrids();
  });

  // Arrangement +/-
  document.getElementById('btn-arr-add').addEventListener('click', function () {
    if (song.arrangement.length >= 16) {
      showToast('Maximum je 16 taktů.');
      return;
    }
    song.arrangement.push(activePattern);
    persistSong();
    renderArrangement();
  });

  document.getElementById('btn-arr-rem').addEventListener('click', function () {
    if (song.arrangement.length <= 1) return;
    song.arrangement.pop();
    persistSong();
    renderArrangement();
  });

  // Scale & Song Presets
  selectScale.addEventListener('change', function () {
    activeScale = selectScale.value;
    renderAllGrids();
  });

  selectPreset.addEventListener('change', function () {
    const val = selectPreset.value;
    if (!val) return;
    song = makeSongPreset(val);
    if (val === 'neuro') activeScale = 'Dm';
    else if (val === 'liquid') activeScale = 'Fm';
    else if (val === 'alpine') activeScale = 'Am';
    selectScale.value = activeScale;

    persistSong();
    syncControlsFromSong();
    renderAllGrids();
    selectPreset.value = '';
    showToast('Načtena šablona: ' + song.name);
  });

  // Drum beat presets
  document.querySelectorAll('.beat-preset').forEach(function (btn) {
    btn.addEventListener('click', function () {
      const preset = BEAT_PRESETS[btn.dataset.beat];
      if (!preset) return;
      getPat().drums = JSON.parse(JSON.stringify(preset));
      persistSong();
      renderDrumGrid();
      highlightPlayhead(currentPlayheadStep);
      showToast('Aplikován bicí pattern: ' + btn.textContent);
    });
  });

  // Bass Filter Automation Presets
  document.querySelectorAll('.auto-preset').forEach(function (btn) {
    btn.addEventListener('click', function () {
      const preset = AUTO_PRESETS[btn.dataset.auto];
      if (!preset) return;
      getPat().bassCutoff = preset.slice();
      persistSong();
      updateBassAutoVisuals();
      showToast('Automatizace filtru: ' + btn.textContent);
    });
  });

  // Track mutes & volumes
  document.querySelectorAll('.mute-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      const tr = btn.dataset.track;
      song[tr].muted = !song[tr].muted;
      btn.classList.toggle('muted', song[tr].muted);
      persistSong();
    });
  });

  document.querySelectorAll('.track-vol').forEach(function (el) {
    el.addEventListener('input', function () {
      const tr = el.dataset.track;
      song[tr].volume = parseFloat(el.value);
      persistSong();
    });
  });

  // Default note lengths
  selectBassLen.addEventListener('change', function () {
    defaultLen.bass = parseInt(selectBassLen.value, 10) || 1;
  });
  selectPadLen.addEventListener('change', function () {
    defaultLen.pad = parseInt(selectPadLen.value, 10) || 8;
  });
  selectLeadLen.addEventListener('change', function () {
    defaultLen.lead = parseInt(selectLeadLen.value, 10) || 1;
  });

  // Bass synth controls
  selectBassStyle.addEventListener('change', function () {
    song.bass.style = selectBassStyle.value;
    persistSong();
    previewBass(33);
  });

  rangeBassCutoff.addEventListener('input', function () {
    const hz = parseInt(rangeBassCutoff.value, 10);
    song.bass.cutoff = hz;
    labelBassCutoff.textContent = hz + ' Hz';
    persistSong();
    updateBassAutoVisuals();
  });

  document.getElementById('btn-clear-bass').addEventListener('click', function () {
    getPat().bass = new Array(STEPS).fill(null);
    persistSong();
    paintPianoClasses(bassGridEl, 'bass', 'active-bass');
  });

  // Pad synth controls
  selectPadStyle.addEventListener('change', function () {
    song.pad.style = selectPadStyle.value;
    persistSong();
    previewPad(57);
  });

  rangePadCutoff.addEventListener('input', function () {
    const hz = parseInt(rangePadCutoff.value, 10);
    song.pad.cutoff = hz;
    labelPadCutoff.textContent = hz + ' Hz';
    persistSong();
  });

  chkPadDelay.addEventListener('change', function () {
    song.pad.delay = chkPadDelay.checked;
    persistSong();
  });

  document.getElementById('btn-clear-pad').addEventListener('click', function () {
    getPat().pad = new Array(STEPS).fill(null);
    persistSong();
    paintPianoClasses(padGridEl, 'pad', 'active-pad');
  });

  // Lead synth controls
  selectLeadWave.addEventListener('change', function () {
    song.lead.wave = selectLeadWave.value;
    persistSong();
    previewLead(69);
  });

  chkLeadDelay.addEventListener('change', function () {
    song.lead.delay = chkLeadDelay.checked;
    persistSong();
  });

  document.getElementById('btn-clear-lead').addEventListener('click', function () {
    getPat().lead = new Array(STEPS).fill(null);
    persistSong();
    paintPianoClasses(leadGridEl, 'lead', 'active-lead');
  });

  // Copy & Download
  document.getElementById('btn-copy-song').addEventListener('click', copySongObject);

  document.getElementById('btn-download-js').addEventListener('click', function () {
    const src = buildCompleteDropInMusicJs();
    const blob = new Blob([src], { type: 'application/javascript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'music.js';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Soubor music.js stažen!');
  });

  // Spacebar toggles playback
  global.addEventListener('keydown', function (e) {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
    if (e.code === 'Space' || e.key === ' ') {
      e.preventDefault();
      togglePlayback();
    }
  });

  // Boot studio
  renderStepRuler();
  syncControlsFromSong();
  renderAllGrids();
})(window);
