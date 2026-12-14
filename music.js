/**
 * LAVINA — 4-Layer Web Audio DnB & Chiptune Sequencer Engine
 * Exported from LAVINA Music Editor (drop-in replacement for music.js).
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'lavina_custom_music_v1';
  const TRACK_STORAGE_KEY = 'lavina_selected_track_v1';
  const STEPS_PER_PATTERN = 16;
  function note(n, len) { return { n: n, len: len || 1 }; }
  function midiToFreq(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }
  function clamp(v, min, max) { return v < min ? min : (v > max ? max : v); }
  function cloneSong(s) { return JSON.parse(JSON.stringify(s)); }
  const parseNoteSlot = function parseNoteSlot(slot) {
    if (slot === null || slot === undefined) return null;
    if (typeof slot === 'number') {
      return { n: slot, len: 1 };
    }
    if (typeof slot === 'object' && typeof slot.n === 'number') {
      return {
        n: slot.n,
        len: clamp(Math.floor(slot.len || 1), 1, STEPS_PER_PATTERN)
      };
    }
    return null;
  };

  const DEFAULT_SONG = {
    "name": "Můj DnB Track",
    "bpm": 172,
    "swing": 0,
    "volume": 0.55,
    "lead": {
      "wave": "sawtooth",
      "volume": 0.56,
      "delay": true,
      "muted": false
    },
    "bass": {
      "style": "reese",
      "cutoff": 680,
      "volume": 0.8,
      "muted": false
    },
    "pad": {
      "style": "fifth",
      "cutoff": 2720,
      "volume": 0.45,
      "delay": true,
      "muted": false
    },
    "drums": {
      "volume": 0.85,
      "muted": false
    },
    "arrangement": [
      "A",
      "B",
      "A",
      "C"
    ],
    "patterns": {
      "A": {
        "lead": [
          null,
          null,
          {
            "n": 74,
            "len": 2
          },
          null,
          null,
          null,
          {
            "n": 74,
            "len": 2
          },
          null,
          null,
          null,
          {
            "n": 76,
            "len": 2
          },
          null,
          null,
          null,
          {
            "n": 74,
            "len": 2
          },
          null
        ],
        "bass": [
          {
            "n": 38,
            "len": 4
          },
          null,
          null,
          null,
          {
            "n": 38,
            "len": 2
          },
          null,
          {
            "n": 41,
            "len": 2
          },
          null,
          {
            "n": 41,
            "len": 2
          },
          null,
          {
            "n": 38,
            "len": 2
          },
          null,
          {
            "n": 34,
            "len": 4
          },
          null,
          null,
          null
        ],
        "bassCutoff": [
          null,
          null,
          null,
          null,
          null,
          1380,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          860,
          1160,
          1160
        ],
        "pad": [
          {
            "n": 50,
            "len": 8
          },
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null
        ],
        "drums": {
          "kick": [
            1,
            0,
            1,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            1,
            1,
            0,
            0,
            0,
            0
          ],
          "snare": [
            0,
            0,
            0,
            0,
            1,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            1,
            0,
            0,
            0
          ],
          "ghost": [
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            1,
            0,
            1,
            0,
            0,
            0,
            0,
            0,
            1
          ],
          "chh": [
            1,
            0,
            1,
            0,
            1,
            0,
            1,
            0,
            1,
            0,
            1,
            0,
            1,
            0,
            1,
            0
          ],
          "ohh": [
            0,
            0,
            1,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            1,
            0,
            0,
            0,
            1,
            0
          ]
        }
      },
      "B": {
        "lead": [
          null,
          null,
          {
            "n": 77,
            "len": 2
          },
          null,
          {
            "n": 74,
            "len": 2
          },
          null,
          {
            "n": 76,
            "len": 2
          },
          null,
          null,
          null,
          {
            "n": 76,
            "len": 2
          },
          null,
          null,
          null,
          {
            "n": 70,
            "len": 2
          },
          null
        ],
        "bass": [
          {
            "n": 38,
            "len": 4
          },
          null,
          null,
          null,
          {
            "n": 38,
            "len": 2
          },
          null,
          {
            "n": 41,
            "len": 2
          },
          null,
          {
            "n": 41,
            "len": 2
          },
          null,
          {
            "n": 38,
            "len": 2
          },
          null,
          {
            "n": 33,
            "len": 2
          },
          null,
          {
            "n": 33,
            "len": 2
          },
          null
        ],
        "bassCutoff": [
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null
        ],
        "pad": [
          {
            "n": 57,
            "len": 8
          },
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null
        ],
        "drums": {
          "kick": [
            1,
            0,
            1,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            1,
            1,
            0,
            0,
            0,
            1
          ],
          "snare": [
            0,
            0,
            0,
            0,
            1,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            1,
            0,
            1,
            0
          ],
          "ghost": [
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            1,
            0,
            1,
            0,
            0,
            0,
            0,
            0,
            1
          ],
          "chh": [
            1,
            0,
            1,
            0,
            1,
            0,
            1,
            0,
            1,
            0,
            1,
            0,
            1,
            0,
            1,
            0
          ],
          "ohh": [
            0,
            0,
            1,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            1,
            0,
            0,
            0,
            1,
            0
          ]
        }
      },
      "C": {
        "lead": [
          null,
          null,
          {
            "n": 77,
            "len": 2
          },
          null,
          {
            "n": 74,
            "len": 2
          },
          null,
          {
            "n": 76,
            "len": 2
          },
          null,
          null,
          null,
          {
            "n": 76,
            "len": 2
          },
          null,
          {
            "n": 81,
            "len": 2
          },
          null,
          {
            "n": 79,
            "len": 2
          },
          null
        ],
        "bass": [
          {
            "n": 38,
            "len": 4
          },
          null,
          null,
          null,
          {
            "n": 38,
            "len": 2
          },
          null,
          {
            "n": 41,
            "len": 2
          },
          null,
          {
            "n": 41,
            "len": 2
          },
          null,
          {
            "n": 38,
            "len": 2
          },
          null,
          {
            "n": 46,
            "len": 2
          },
          null,
          {
            "n": 46,
            "len": 2
          },
          null
        ],
        "bassCutoff": [
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          320,
          440,
          1070,
          1160
        ],
        "pad": [
          {
            "n": 53,
            "len": 12
          },
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null
        ],
        "drums": {
          "kick": [
            1,
            0,
            1,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            1,
            1,
            0,
            1,
            0,
            1
          ],
          "snare": [
            0,
            0,
            0,
            0,
            1,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            1,
            0,
            1,
            0
          ],
          "ghost": [
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            1,
            0,
            1,
            0,
            0,
            0,
            1,
            0,
            1
          ],
          "chh": [
            1,
            0,
            1,
            0,
            1,
            0,
            1,
            0,
            1,
            0,
            1,
            0,
            1,
            0,
            1,
            0
          ],
          "ohh": [
            0,
            0,
            1,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            1,
            0,
            0,
            1,
            1,
            0
          ]
        }
      },
      "D": {
        "lead": [
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null
        ],
        "bass": [
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null
        ],
        "bassCutoff": [
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null
        ],
        "pad": [
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          null
        ],
        "drums": {
          "kick": [
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0
          ],
          "snare": [
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0
          ],
          "ghost": [
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0
          ],
          "chh": [
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0
          ],
          "ohh": [
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0,
            0
          ]
        }
      }
    }
  };

  const TRACK_LIST = [
    { id: 'custom', label: 'CUSTOM DNB' },
    { id: 'alpine', label: 'ALPINE DNB' },
    { id: 'neuro',  label: 'NEURO DNB' },
    { id: 'liquid', label: 'LIQUID DNB' }
  ];

  const PRESET_SONGS = {
    alpine: {
      name: 'Alpine Rush DnB',
      bpm: 172,
      swing: 0.0,
      volume: 0.55,
      lead: { wave: 'square', volume: 0.56, delay: true, muted: false },
      bass: { style: 'reese', cutoff: 680, volume: 0.78, muted: false },
      pad: { style: 'chord', cutoff: 1450, volume: 0.44, delay: true, muted: false },
      drums: { volume: 0.85, muted: false },
      arrangement: ['A', 'B', 'A', 'C'],
      patterns: {
        A: {
          lead: [note(69, 2), null, note(72, 2), null, note(76, 2), null, note(72, 1), note(74, 2), null, note(76, 2), null, note(79, 1), note(76, 2), null, note(72, 2), null],
          bass: [note(33, 3), null, null, note(33, 3), null, null, note(45, 4), null, null, null, note(33, 4), null, null, null, note(36, 2), null],
          bassCutoff: [420, 620, 920, 520, 700, 1050, 1280, 960, 680, 500, 480, 760, 1120, 1380, 900, 620],
          pad: [note(57, 8), null, null, null, null, null, null, null, note(60, 8), null, null, null, null, null, null, null],
          drums: {
            kick:  [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
            snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
            ghost: [0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1],
            chh:   [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1],
            ohh:   [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0]
          }
        },
        B: {
          lead: [note(65, 2), null, note(69, 2), null, note(72, 2), null, note(74, 1), note(72, 2), null, note(69, 2), null, note(72, 1), note(74, 2), null, note(71, 2), null],
          bass: [note(29, 3), null, null, note(29, 3), null, null, note(41, 4), null, null, null, note(29, 4), null, null, null, note(31, 2), null],
          bassCutoff: [380, 560, 860, 480, 720, 1020, 1320, 980, 720, 520, 460, 740, 1040, 1280, 920, 600],
          pad: [note(53, 8), null, null, null, null, null, null, null, note(55, 8), null, null, null, null, null, null, null],
          drums: {
            kick:  [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
            snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
            ghost: [0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0],
            chh:   [1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0],
            ohh:   [0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0]
          }
        },
        C: {
          lead: [note(72, 2), null, note(76, 2), null, note(79, 2), null, note(76, 1), note(74, 1), note(72, 2), null, note(71, 2), null, note(74, 2), null, note(76, 2), null],
          bass: [note(36, 3), null, null, note(36, 3), null, null, note(31, 4), null, null, null, note(31, 2), null, note(28, 2), null, note(31, 2), null],
          bassCutoff: [540, 820, 1180, 620, 960, 1340, 1520, 1100, 780, 560, 840, 1200, 1480, 1720, 1280, 860],
          pad: [note(60, 8), null, null, null, null, null, null, null, note(55, 4), null, null, null, note(52, 4), null, null, null],
          drums: {
            kick:  [1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0],
            snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0],
            ghost: [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1],
            chh:   [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 0],
            ohh:   [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1]
          }
        },
        D: {
          lead: [note(76, 3), null, null, note(74, 1), note(72, 2), null, note(71, 2), null, note(69, 2), null, note(72, 2), null, note(74, 2), null, note(76, 2), null],
          bass: [note(33, 4), null, null, null, note(33, 4), null, null, null, note(31, 4), null, null, null, note(28, 2), null, note(31, 2), null],
          bassCutoff: new Array(STEPS_PER_PATTERN).fill(null),
          pad: [note(57, 16), null, null, null, null, null, null, null, null, null, null, null, null, null, null, null],
          drums: {
            kick:  [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
            snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
            ghost: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 1],
            chh:   [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
            ohh:   [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0]
          }
        }
      }
    },
    neuro: {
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
          drums: {
            kick:  [1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0],
            snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
            ghost: [0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1],
            chh:   [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
            ohh:   [0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0]
          }
        },
        B: {
          lead: [note(62, 2), null, note(65, 2), null, note(69, 2), null, note(70, 2), null, note(69, 2), null, note(65, 2), null, note(64, 2), null, note(62, 2), null],
          bass: [note(38, 4), null, null, null, note(41, 4), null, null, null, note(45, 4), null, null, null, note(41, 2), null, note(39, 2), null],
          bassCutoff: [320, 950, 1650, 880, 340, 1100, 1850, 920, 320, 980, 1750, 860, 360, 1250, 2100, 1050],
          pad: [note(50, 8), null, null, null, null, null, null, null, note(53, 8), null, null, null, null, null, null, null],
          drums: {
            kick:  [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
            snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
            ghost: [0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1],
            chh:   [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1],
            ohh:   [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0]
          }
        },
        C: {
          lead: [note(74, 2), null, note(72, 2), null, note(70, 2), null, note(69, 2), null, note(65, 2), null, note(64, 2), null, note(62, 2), null, note(69, 2), null],
          bass: [note(34, 6), null, null, null, null, null, note(36, 6), null, null, null, null, null, note(38, 4), null, null, null],
          bassCutoff: [220, 260, 320, 390, 480, 580, 700, 840, 1000, 1180, 1380, 1600, 1850, 2100, 2350, 2550],
          pad: [note(58, 8), null, null, null, null, null, null, null, note(57, 8), null, null, null, null, null, null, null],
          drums: {
            kick:  [1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
            snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0],
            ghost: [0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 1],
            chh:   [1, 1, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 0, 1],
            ohh:   [0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0]
          }
        },
        D: {
          lead: new Array(STEPS_PER_PATTERN).fill(null),
          bass: new Array(STEPS_PER_PATTERN).fill(null),
          bassCutoff: new Array(STEPS_PER_PATTERN).fill(null),
          pad: new Array(STEPS_PER_PATTERN).fill(null),
          drums: { kick: new Array(16).fill(0), snare: new Array(16).fill(0), ghost: new Array(16).fill(0), chh: new Array(16).fill(0), ohh: new Array(16).fill(0) }
        }
      }
    },
    liquid: {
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
          drums: {
            kick:  [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
            snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
            ghost: [0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1],
            chh:   [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1],
            ohh:   [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0]
          }
        },
        B: {
          lead: [note(68, 2), null, note(72, 2), null, note(75, 2), null, note(77, 2), null, note(75, 2), null, note(72, 2), null, note(70, 2), null, note(72, 2), null],
          bass: [note(32, 8), null, null, null, null, null, null, null, note(34, 6), null, null, null, null, null, note(36, 2), null],
          bassCutoff: new Array(STEPS_PER_PATTERN).fill(null),
          pad: [note(56, 8), null, null, null, null, null, null, null, note(58, 8), null, null, null, null, null, null, null],
          drums: {
            kick:  [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0],
            snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
            ghost: [0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1],
            chh:   [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1],
            ohh:   [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0]
          }
        },
        C: {
          lead: [note(77, 2), null, note(75, 2), null, note(72, 2), null, note(70, 2), null, note(68, 2), null, note(70, 2), null, note(72, 2), null, note(65, 2), null],
          bass: [note(34, 6), null, null, null, null, null, note(36, 4), null, null, null, note(29, 6), null, null, null, null, null],
          bassCutoff: [420, 680, 1150, 1520, 500, 780, 1280, 920, 440, 720, 1340, 1720, 560, 980, 1620, 840],
          pad: [note(58, 8), null, null, null, null, null, null, null, note(60, 8), null, null, null, null, null, null, null],
          drums: {
            kick:  [1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0],
            snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
            ghost: [0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1],
            chh:   [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
            ohh:   [0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0]
          }
        },
        D: {
          lead: new Array(STEPS_PER_PATTERN).fill(null),
          bass: new Array(STEPS_PER_PATTERN).fill(null),
          bassCutoff: new Array(STEPS_PER_PATTERN).fill(null),
          pad: new Array(STEPS_PER_PATTERN).fill(null),
          drums: { kick: new Array(16).fill(0), snare: new Array(16).fill(0), ghost: new Array(16).fill(0), chh: new Array(16).fill(0), ohh: new Array(16).fill(0) }
        }
      }
    }
  };

  function getSelectedTrackId() {
    try {
      const saved = localStorage.getItem(TRACK_STORAGE_KEY);
      if (saved && TRACK_LIST.some(function (t) { return t.id === saved; })) {
        return saved;
      }
    } catch (_) {}
    return 'custom';
  }

  function setSelectedTrackId(id) {
    if (!TRACK_LIST.some(function (t) { return t.id === id; })) return getSelectedTrackId();
    try {
      localStorage.setItem(TRACK_STORAGE_KEY, id);
    } catch (_) {}
    return id;
  }

  function getTrackInfo(id) {
    const target = id || getSelectedTrackId();
    return TRACK_LIST.find(function (t) { return t.id === target; }) || TRACK_LIST[0];
  }

  function cycleTrack() {
    const cur = getSelectedTrackId();
    const idx = TRACK_LIST.findIndex(function (t) { return t.id === cur; });
    const next = TRACK_LIST[(idx + 1) % TRACK_LIST.length];
    setSelectedTrackId(next.id);
    return next;
  }

  function getTrackSong(id) {
    const target = id || getSelectedTrackId();
    if (target === 'custom') {
      return loadSong();
    }
    if (PRESET_SONGS[target]) {
      return normalizeSong(cloneSong(PRESET_SONGS[target]));
    }
    return loadSong();
  }

  const normalizeSong = function normalizeSong(rawSong) {
    const base = cloneSong(DEFAULT_SONG);
    const merged = Object.assign({}, base, rawSong);
    merged.lead = Object.assign({}, base.lead, rawSong.lead || {});
    merged.bass = Object.assign({}, base.bass, rawSong.bass || {});
    merged.pad = Object.assign({}, base.pad, rawSong.pad || {});
    merged.drums = Object.assign({}, base.drums, rawSong.drums || {});

    const patKeys = Object.keys(merged.patterns || {});
    patKeys.forEach(function (k) {
      const p = merged.patterns[k];
      if (!p) return;
      if (!Array.isArray(p.lead)) p.lead = new Array(STEPS_PER_PATTERN).fill(null);
      if (!Array.isArray(p.bass)) p.bass = new Array(STEPS_PER_PATTERN).fill(null);
      if (!Array.isArray(p.pad)) p.pad = new Array(STEPS_PER_PATTERN).fill(null);
      if (!Array.isArray(p.bassCutoff)) p.bassCutoff = new Array(STEPS_PER_PATTERN).fill(null);
    });
    return merged;
  };
  const loadSong = function loadSong() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return cloneSong(DEFAULT_SONG);
      const parsed = JSON.parse(raw);
      if (parsed && parsed.patterns && Array.isArray(parsed.arrangement)) {
        return normalizeSong(parsed);
      }
    } catch (_) {
      // Ignore storage errors
    }
    return cloneSong(DEFAULT_SONG);
  };
  const saveSong = function saveSong(song) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(song));
      return true;
    } catch (_) {
      return false;
    }
  };
  const resetSavedSong = function resetSavedSong() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (_) {}
    return cloneSong(DEFAULT_SONG);
  };

  const MusicPlayer = class MusicPlayer {
    constructor(song) {
      this.song = song ? normalizeSong(song) : loadSong();
      this.ctx = null;
      this.outputNode = null;
      this.musicGain = null;
      this.delayNode = null;
      this.delayFeedback = null;
      this.delayWet = null;
      this.noiseBuffer = null;

      this.isPlaying = false;
      this.muted = false;
      this.loopMode = 'song'; // 'song' | 'pattern'
      this.activePatternKey = 'A';

      // Scheduler state
      this.arrIndex = 0;
      this.stepIndex = 0;
      this.nextNoteTime = 0;
      this.timerId = null;
      this.scheduleAheadTime = 0.12; // seconds
      this.lookaheadMs = 25;

      // Dynamic tempo multiplier (e.g., game speed boost)
      this.tempoScale = 1.0;

      // Optional UI callback: fn({ patternKey, arrIndex, stepIndex })
      this.onStep = null;
    }

    attachContext(audioCtx, destinationNode) {
      if (this.ctx === audioCtx && this.musicGain) return;
      this.ctx = audioCtx;
      this.outputNode = destinationNode || audioCtx.destination;

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.muted ? 0 : (this.song.volume || 0.55);
      this.musicGain.connect(this.outputNode);

      // Slapback/dub echo bus for Lead & Atmospheric Pad
      this.delayNode = this.ctx.createDelay(1.0);
      this.delayNode.delayTime.value = (60 / (this.song.bpm || 172)) * 0.75;
      this.delayFeedback = this.ctx.createGain();
      this.delayFeedback.gain.value = 0.30;
      this.delayWet = this.ctx.createGain();
      this.delayWet.gain.value = 0.28;

      const delayFilter = this.ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.value = 2600;

      this.delayNode.connect(delayFilter);
      delayFilter.connect(this.delayFeedback);
      this.delayFeedback.connect(this.delayNode);
      delayFilter.connect(this.delayWet);
      this.delayWet.connect(this.musicGain);

      this.noiseBuffer = this._createNoiseBuffer(1.0);
    }

    ensureStandaloneContext() {
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return false;
        const ctx = new AudioCtx();
        this.attachContext(ctx, ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(function () {});
      }
      return true;
    }

    _createNoiseBuffer(seconds) {
      const length = Math.floor(this.ctx.sampleRate * seconds);
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return buffer;
    }

    setSong(song) {
      this.song = normalizeSong(song);
      this.updateMix();
    }

    setMuted(isMuted) {
      this.muted = Boolean(isMuted);
      this.updateMix();
    }

    setTempoScale(scale) {
      this.tempoScale = clamp(scale || 1.0, 0.85, 1.18);
    }

    updateMix() {
      if (!this.ctx || !this.musicGain) return;
      const now = this.ctx.currentTime;
      const targetVol = this.muted ? 0 : (this.song.volume !== undefined ? this.song.volume : 0.55);
      this.musicGain.gain.setTargetAtTime(targetVol, now, 0.02);

      if (this.delayNode) {
        const effBpm = (this.song.bpm || 172) * this.tempoScale;
        const dottedEighth = (60 / effBpm) * 0.75;
        this.delayNode.delayTime.setTargetAtTime(Math.min(0.95, dottedEighth), now, 0.04);
      }
    }

    start(fromStart) {
      if (!this.ctx) {
        if (!this.ensureStandaloneContext()) return;
      } else if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(function () {});
      }

      if (this.isPlaying && !fromStart) return;
      this.stop();

      this.isPlaying = true;
      this.arrIndex = 0;
      this.stepIndex = 0;
      this.nextNoteTime = this.ctx.currentTime + 0.04;
      this.updateMix();

      this._schedule();
      this.timerId = global.setInterval(() => this._schedule(), this.lookaheadMs);
    }

    stop() {
      this.isPlaying = false;
      if (this.timerId !== null) {
        global.clearInterval(this.timerId);
        this.timerId = null;
      }
    }

    _getCurrentPatternKey() {
      if (this.loopMode === 'pattern') {
        return this.activePatternKey;
      }
      const arr = this.song.arrangement;
      if (!arr || arr.length === 0) return 'A';
      return arr[this.arrIndex % arr.length] || 'A';
    }

    _schedule() {
      if (!this.isPlaying || !this.ctx) return;

      while (this.nextNoteTime < this.ctx.currentTime + this.scheduleAheadTime) {
        const patKey = this._getCurrentPatternKey();
        const pattern = this.song.patterns[patKey];
        const step = this.stepIndex;
        const arrIdx = this.arrIndex;

        if (pattern) {
          this._scheduleStep(pattern, step, this.nextNoteTime);
        }

        if (this.onStep) {
          const delayMs = Math.max(0, (this.nextNoteTime - this.ctx.currentTime) * 1000);
          const cb = this.onStep;
          global.setTimeout(function () {
            cb({ patternKey: patKey, arrIndex: arrIdx, stepIndex: step });
          }, delayMs);
        }

        this._advanceStep();
      }
    }

    _advanceStep() {
      const effBpm = (this.song.bpm || 172) * this.tempoScale;
      const baseStepDur = 60 / effBpm / 4;
      const swing = this.song.swing || 0;
      const stepDur = (this.stepIndex % 2 === 0)
        ? baseStepDur * (1 + swing * 0.35)
        : baseStepDur * (1 - swing * 0.35);

      this.nextNoteTime += Math.max(0.03, stepDur);
      this.stepIndex++;

      if (this.stepIndex >= STEPS_PER_PATTERN) {
        this.stepIndex = 0;
        if (this.loopMode === 'song' && this.song.arrangement && this.song.arrangement.length > 0) {
          this.arrIndex = (this.arrIndex + 1) % this.song.arrangement.length;
        }
      }
    }

    _effectiveStepLen(trackArr, step, requestedLen) {
      let eff = Math.min(requestedLen, STEPS_PER_PATTERN - step);
      for (let k = 1; k < eff; k++) {
        if (trackArr[step + k] !== null && trackArr[step + k] !== undefined) {
          eff = k;
          break;
        }
      }
      return Math.max(1, eff);
    }

    _scheduleStep(pattern, step, time) {
      const effBpm = (this.song.bpm || 172) * this.tempoScale;
      const stepDur = 60 / effBpm / 4;

      // 1. Drums
      if (!this.song.drums.muted && pattern.drums) {
        const dv = this.song.drums.volume;
        if (pattern.drums.kick && pattern.drums.kick[step]) this.triggerKick(time, dv);
        if (pattern.drums.snare && pattern.drums.snare[step]) this.triggerSnare(time, dv, false);
        if (pattern.drums.ghost && pattern.drums.ghost[step]) this.triggerSnare(time, dv * 0.42, true);
        if (pattern.drums.chh && pattern.drums.chh[step]) this.triggerHat(time, dv * 0.52, false);
        if (pattern.drums.ohh && pattern.drums.ohh[step]) this.triggerHat(time, dv * 0.56, true);
      }

      // 2. Reese / Sub Bass (with variable duration + per-step filter cutoff automation!)
      if (!this.song.bass.muted && pattern.bass) {
        const noteObj = parseNoteSlot(pattern.bass[step]);
        if (noteObj) {
          const effSteps = this._effectiveStepLen(pattern.bass, step, noteObj.len);
          const dur = Math.max(stepDur * 0.92, effSteps * stepDur * 0.96);

          // Collect per-step cutoff automation points covering this note's duration
          const cutoffAuto = [];
          const autoArr = pattern.bassCutoff;
          const globalCut = (this.song.bass && this.song.bass.cutoff) || 680;
          for (let k = 0; k < effSteps; k++) {
            const val = (autoArr && typeof autoArr[step + k] === 'number') ? autoArr[step + k] : globalCut;
            cutoffAuto.push(val);
          }

          this.triggerBass(noteObj.n, time, dur, cutoffAuto, stepDur);
        }
      }

      // 3. Atmospheric Pad (4th Layer, supports long sustained chords up to 16 steps!)
      if (this.song.pad && !this.song.pad.muted && pattern.pad) {
        const padObj = parseNoteSlot(pattern.pad[step]);
        if (padObj) {
          const effSteps = this._effectiveStepLen(pattern.pad, step, padObj.len);
          const dur = effSteps * stepDur;
          this.triggerPad(padObj.n, time, dur);
        }
      }

      // 4. Synth Lead (supports variable duration!)
      if (!this.song.lead.muted && pattern.lead) {
        const leadObj = parseNoteSlot(pattern.lead[step]);
        if (leadObj) {
          const effSteps = this._effectiveStepLen(pattern.lead, step, leadObj.len);
          const dur = effSteps === 1 ? stepDur * 1.15 : effSteps * stepDur * 0.94;
          this.triggerLead(leadObj.n, time, dur);
        }
      }
    }

    // --- Synth Voices ---

    triggerKick(time, vol) {
      if (!this.ctx) return;
      const t = time || this.ctx.currentTime;
      const v = (vol !== undefined ? vol : 0.85) * 0.55;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(165, t);
      osc.frequency.exponentialRampToValueAtTime(52, t + 0.045);
      osc.frequency.exponentialRampToValueAtTime(38, t + 0.14);

      gain.gain.setValueAtTime(v, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);

      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(t);
      osc.stop(t + 0.17);

      const click = this.ctx.createOscillator();
      const clickGain = this.ctx.createGain();
      click.type = 'triangle';
      click.frequency.setValueAtTime(420, t);
      click.frequency.exponentialRampToValueAtTime(90, t + 0.018);
      clickGain.gain.setValueAtTime(v * 0.45, t);
      clickGain.gain.exponentialRampToValueAtTime(0.001, t + 0.02);
      click.connect(clickGain);
      clickGain.connect(this.musicGain);
      click.start(t);
      click.stop(t + 0.025);
    }

    triggerSnare(time, vol, isGhost) {
      if (!this.ctx) return;
      const t = time || this.ctx.currentTime;
      const v = (vol !== undefined ? vol : 0.85) * 0.44;
      const dur = isGhost ? 0.065 : 0.13;

      const body = this.ctx.createOscillator();
      const bodyGain = this.ctx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(isGhost ? 260 : 225, t);
      body.frequency.exponentialRampToValueAtTime(isGhost ? 155 : 125, t + 0.055);
      bodyGain.gain.setValueAtTime(v * 0.85, t);
      bodyGain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);

      body.connect(bodyGain);
      bodyGain.connect(this.musicGain);
      body.start(t);
      body.stop(t + 0.08);

      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = isGhost ? 2400 : 1950;
      filter.Q.value = 0.8;

      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(v, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + dur);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.musicGain);
      noise.start(t);
      noise.stop(t + dur + 0.01);
    }

    triggerHat(time, vol, isOpen) {
      if (!this.ctx) return;
      const t = time || this.ctx.currentTime;
      const v = (vol !== undefined ? vol : 0.5) * 0.24;
      const dur = isOpen ? 0.14 : 0.038;

      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;

      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = isOpen ? 6200 : 7800;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(v, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

      noise.connect(hp);
      hp.connect(gain);
      gain.connect(this.musicGain);
      noise.start(t);
      noise.stop(t + dur + 0.01);
    }

    /**
     * Synthesizes DnB Reese / Sub / Acid bass with optional per-step filter cutoff automation.
     * @param {number} midi
     * @param {number|null} time
     * @param {number} duration
     * @param {number[]|number} [cutoffAuto] - array of cutoff Hz per covered step, or single Hz
     * @param {number} [stepDur]
     */
    triggerBass(midi, time, duration, cutoffAuto, stepDur) {
      if (!this.ctx) return;
      const t = time || this.ctx.currentTime;
      const dur = duration || 0.24;
      const freq = midiToFreq(midi);
      const style = (this.song.bass && this.song.bass.style) || 'reese';
      const baseCut = (this.song.bass && this.song.bass.cutoff) || 680;
      const v = ((this.song.bass && this.song.bass.volume) || 0.78) * 0.34;

      let cutPoints;
      if (Array.isArray(cutoffAuto) && cutoffAuto.length > 0) {
        cutPoints = cutoffAuto;
      } else if (typeof cutoffAuto === 'number') {
        cutPoints = [cutoffAuto];
      } else {
        cutPoints = [baseCut];
      }

      const startCut = clamp(cutPoints[0], 110, 3200);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = style === 'acid' ? 6.8 : (style === 'reese' ? 2.6 : 1.4);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(v, t + 0.008);
      gain.gain.setValueAtTime(v * 0.92, t + Math.max(0.02, dur - 0.03));
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.025);

      filter.connect(gain);
      gain.connect(this.musicGain);

      // Schedule initial filter value + smooth automation ramps across sustained steps
      if (style === 'acid') {
        filter.frequency.setValueAtTime(clamp(startCut * 2.5, 160, 3800), t);
        filter.frequency.exponentialRampToValueAtTime(startCut, t + Math.min(0.09, dur * 0.6));
      } else if (style === 'sub') {
        filter.frequency.setValueAtTime(clamp(startCut * 0.85, 110, 900), t);
      } else {
        filter.frequency.setValueAtTime(clamp(startCut * 1.15, 120, 3400), t);
        filter.frequency.exponentialRampToValueAtTime(startCut, t + Math.min(0.04, dur * 0.5));
      }

      if (cutPoints.length > 1 && stepDur) {
        for (let k = 1; k < cutPoints.length; k++) {
          const targetHz = style === 'sub'
            ? clamp(cutPoints[k] * 0.85, 110, 900)
            : clamp(cutPoints[k], 110, 3400);
          filter.frequency.exponentialRampToValueAtTime(targetHz, t + k * stepDur);
        }
      }

      if (style === 'reese') {
        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const sub = this.ctx.createOscillator();
        osc1.type = 'sawtooth';
        osc2.type = 'sawtooth';
        sub.type = 'sine';

        osc1.frequency.setValueAtTime(freq, t);
        osc2.frequency.setValueAtTime(freq, t);
        osc1.detune.setValueAtTime(-12, t);
        osc2.detune.setValueAtTime(12, t);
        sub.frequency.setValueAtTime(freq, t);

        const sawGain = this.ctx.createGain();
        sawGain.gain.value = 0.48;
        osc1.connect(sawGain);
        osc2.connect(sawGain);
        sawGain.connect(filter);
        sub.connect(filter);

        osc1.start(t);
        osc2.start(t);
        sub.start(t);
        osc1.stop(t + dur + 0.035);
        osc2.stop(t + dur + 0.035);
        sub.stop(t + dur + 0.035);
      } else if (style === 'sub') {
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        osc.connect(filter);
        osc.start(t);
        osc.stop(t + dur + 0.035);
      } else {
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, t);
        osc.connect(filter);
        osc.start(t);
        osc.stop(t + dur + 0.035);
      }
    }

    /**
     * 4th Layer: Lush Atmospheric DnB Synth Pad (supports long chords & washes).
     */
    triggerPad(midi, time, duration) {
      if (!this.ctx) return;
      const t = time || this.ctx.currentTime;
      const dur = Math.max(0.18, duration || 0.55);
      const padCfg = this.song.pad || { style: 'chord', cutoff: 1450, volume: 0.44, delay: true };
      const style = padCfg.style || 'chord';
      const cutoff = clamp(padCfg.cutoff || 1450, 260, 4800);
      const v = (padCfg.volume !== undefined ? padCfg.volume : 0.44) * 0.14;

      // Chord voicings per style
      let intervals;
      let wave = 'sawtooth';
      if (style === 'chord') {
        // Lush Liquid DnB minor chord (root, minor 3rd, 5th)
        intervals = [0, 3, 7];
        wave = 'sawtooth';
      } else if (style === 'fifth') {
        // Classic 90s Jungle / Atmospheric DnB 5th + octave pad
        intervals = [0, 7, 12];
        wave = 'sawtooth';
      } else if (style === 'retro') {
        // 8-bit strings/choir wash
        intervals = [0, 12];
        wave = 'square';
      } else {
        // Warm detuned unison pad
        intervals = [0, 0];
        wave = 'triangle';
      }

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = 1.6;
      filter.frequency.setValueAtTime(Math.max(220, cutoff * 0.55), t);
      filter.frequency.exponentialRampToValueAtTime(cutoff, t + Math.min(0.28, dur * 0.5));
      filter.frequency.exponentialRampToValueAtTime(Math.max(240, cutoff * 0.72), t + dur + 0.18);

      const attack = Math.min(0.14, dur * 0.35);
      const release = Math.min(0.32, Math.max(0.14, dur * 0.3));
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(v, t + attack);
      gain.gain.setValueAtTime(v * 0.88, t + Math.max(attack + 0.02, dur - 0.04));
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur + release);

      filter.connect(gain);
      gain.connect(this.musicGain);
      if (padCfg.delay && this.delayNode) {
        gain.connect(this.delayNode);
      }

      intervals.forEach((semi, idx) => {
        const osc = this.ctx.createOscillator();
        osc.type = wave;
        osc.frequency.setValueAtTime(midiToFreq(midi + semi), t);
        // Gentle analog detune spread across voices
        osc.detune.setValueAtTime((idx - (intervals.length - 1) / 2) * 9, t);

        const voiceGain = this.ctx.createGain();
        voiceGain.gain.value = 1 / intervals.length;
        osc.connect(voiceGain);
        voiceGain.connect(filter);

        osc.start(t);
        osc.stop(t + dur + release + 0.03);
      });
    }

    triggerLead(midi, time, duration) {
      if (!this.ctx) return;
      const t = time || this.ctx.currentTime;
      const dur = duration || 0.14;
      const freq = midiToFreq(midi);
      const wave = (this.song.lead && this.song.lead.wave) || 'square';
      const v = ((this.song.lead && this.song.lead.volume) || 0.58) * 0.20;

      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      if (wave === 'liquid') {
        osc.type = 'triangle';
        const osc2 = this.ctx.createOscillator();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(freq * 2, t);
        const g2 = this.ctx.createGain();
        g2.gain.value = 0.25;
        osc2.connect(g2);
        g2.connect(filter);
        osc2.start(t);
        osc2.stop(t + dur + 0.06);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(4200, t);
        filter.frequency.exponentialRampToValueAtTime(1100, t + dur);
      } else {
        osc.type = wave;
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(wave === 'sawtooth' ? 3200 : 4800, t);
      }

      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(v, t + 0.006);
      // Hold cleanly for longer notes before gentle release
      if (dur > 0.16) {
        gain.gain.setValueAtTime(v * 0.85, t + dur - 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.05);
      } else {
        gain.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.04);
      }

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);

      if (this.song.lead && this.song.lead.delay && this.delayNode) {
        gain.connect(this.delayNode);
      }

      osc.start(t);
      osc.stop(t + dur + 0.06);
    }
  };

  global.MusicEngine = {
    STORAGE_KEY, TRACK_STORAGE_KEY, STEPS_PER_PATTERN, DEFAULT_SONG, PRESET_SONGS, TRACK_LIST,
    cloneSong, normalizeSong, parseNoteSlot, loadSong, saveSong, resetSavedSong,
    getSelectedTrackId, setSelectedTrackId, getTrackInfo, cycleTrack, getTrackSong,
    midiToFreq, MusicPlayer
  };
})(window);
