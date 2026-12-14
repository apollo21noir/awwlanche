/**
 * Crisp 5x7 bitmap pixel font with Czech diacritics support.
 * Base characters occupy rows 2..6 (5x5), diacritics occupy rows 0..1,
 * keeping every line aligned on a clean pixel grid.
 */
(function (global) {
  'use strict';

  const BASE_GLYPHS = {
    ' ': ['.....', '.....', '.....', '.....', '.....'],
    'A': ['.###.', '#...#', '#####', '#...#', '#...#'],
    'B': ['####.', '#...#', '####.', '#...#', '####.'],
    'C': ['.####', '#....', '#....', '#....', '.####'],
    'D': ['####.', '#...#', '#...#', '#...#', '####.'],
    'E': ['#####', '#....', '####.', '#....', '#####'],
    'F': ['#####', '#....', '####.', '#....', '#....'],
    'G': ['.####', '#....', '#..##', '#...#', '.###.'],
    'H': ['#...#', '#...#', '#####', '#...#', '#...#'],
    'I': ['.###.', '..#..', '..#..', '..#..', '.###.'],
    'J': ['..###', '...#.', '...#.', '#..#.', '.##..'],
    'K': ['#...#', '#..#.', '###..', '#..#.', '#...#'],
    'L': ['#....', '#....', '#....', '#....', '#####'],
    'M': ['#...#', '##.##', '#.#.#', '#...#', '#...#'],
    'N': ['#...#', '##..#', '#.#.#', '#..##', '#...#'],
    'O': ['.###.', '#...#', '#...#', '#...#', '.###.'],
    'P': ['####.', '#...#', '####.', '#....', '#....'],
    'Q': ['.###.', '#...#', '#.#.#', '#..#.', '.##.#'],
    'R': ['####.', '#...#', '####.', '#..#.', '#...#'],
    'S': ['.####', '#....', '.###.', '....#', '####.'],
    'T': ['#####', '..#..', '..#..', '..#..', '..#..'],
    'U': ['#...#', '#...#', '#...#', '#...#', '.###.'],
    'V': ['#...#', '#...#', '#...#', '.#.#.', '..#..'],
    'W': ['#...#', '#...#', '#.#.#', '##.##', '#...#'],
    'X': ['#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
    'Y': ['#...#', '.#.#.', '..#..', '..#..', '..#..'],
    'Z': ['#####', '...#.', '..#..', '.#...', '#####'],
    '0': ['.###.', '#..##', '#.#.#', '##..#', '.###.'],
    '1': ['..#..', '.##..', '..#..', '..#..', '.###.'],
    '2': ['####.', '....#', '.###.', '#....', '#####'],
    '3': ['####.', '....#', '.###.', '....#', '####.'],
    '4': ['#...#', '#...#', '#####', '....#', '....#'],
    '5': ['#####', '#....', '####.', '....#', '####.'],
    '6': ['.###.', '#....', '####.', '#...#', '.###.'],
    '7': ['#####', '....#', '...#.', '..#..', '..#..'],
    '8': ['.###.', '#...#', '.###.', '#...#', '.###.'],
    '9': ['.###.', '#...#', '.####', '....#', '.###.'],
    '!': ['..#..', '..#..', '..#..', '.....', '..#..'],
    '?': ['.###.', '....#', '..##.', '.....', '..#..'],
    '.': ['.....', '.....', '.....', '.....', '..#..'],
    ',': ['.....', '.....', '.....', '..#..', '.#...'],
    ':': ['.....', '..#..', '.....', '..#..', '.....'],
    '-': ['.....', '.....', '.###.', '.....', '.....'],
    '+': ['.....', '..#..', '.###.', '..#..', '.....'],
    '/': ['....#', '...#.', '..#..', '.#...', '#....'],
    '(': ['...#.', '..#..', '..#..', '..#..', '...#.'],
    ')': ['.#...', '..#..', '..#..', '..#..', '.#...'],
    '|': ['..#..', '..#..', '..#..', '..#..', '..#..'],
    '=': ['.....', '.###.', '.....', '.###.', '.....'],
    '&': ['.##..', '#..#.', '.##.#', '#..#.', '.##.#'],
    'X_MULT': ['.....', '.#.#.', '..#..', '.#.#.', '.....']
  };

  // Diacritic marks rendered in the 2-pixel header above base glyphs
  const ACCENTS = {
    acute: ['...#.', '..#..'],
    caron: ['.#.#.', '..#..'],
    ring:  ['..#..', '.#.#.']
  };

  const CZECH_MAP = {
    'Á': ['A', 'acute'],
    'Č': ['C', 'caron'],
    'Ď': ['D', 'caron'],
    'É': ['E', 'acute'],
    'Ě': ['E', 'caron'],
    'Í': ['I', 'acute'],
    'Ň': ['N', 'caron'],
    'Ó': ['O', 'acute'],
    'Ř': ['R', 'caron'],
    'Š': ['S', 'caron'],
    'Ť': ['T', 'caron'],
    'Ú': ['U', 'acute'],
    'Ů': ['U', 'ring'],
    'Ý': ['Y', 'acute'],
    'Ž': ['Z', 'caron']
  };

  function getGlyph(char) {
    const upper = char.toUpperCase();
    if (CZECH_MAP[upper]) {
      const [baseChar, accentName] = CZECH_MAP[upper];
      return {
        accent: ACCENTS[accentName],
        base: BASE_GLYPHS[baseChar] || BASE_GLYPHS[' ']
      };
    }
    return {
      accent: null,
      base: BASE_GLYPHS[upper] || BASE_GLYPHS[' ']
    };
  }

  function measureText(text, scale) {
    const s = scale || 1;
    if (!text) return 0;
    return (text.length * 6 - 1) * s;
  }

  /**
   * Draw crisp pixel text onto a 2D canvas context.
   * @param {CanvasRenderingContext2D} ctx
   * @param {string} text
   * @param {number} x
   * @param {number} y - top of the 5px base glyph (accents draw 2*scale above y)
   * @param {object} [opts]
   */
  function drawText(ctx, text, x, y, opts) {
    const options = opts || {};
    const scale = options.scale || 1;
    const color = options.color || '#ffffff';
    const shadow = options.shadow !== undefined ? options.shadow : 'rgba(9, 18, 32, 0.85)';
    const align = options.align || 'left';
    const str = String(text);

    const totalW = measureText(str, scale);
    let startX = Math.round(x);
    if (align === 'center') startX = Math.round(x - totalW / 2);
    else if (align === 'right') startX = Math.round(x - totalW);

    const baseY = Math.round(y);

    function renderPass(offsetX, offsetY, fill) {
      ctx.fillStyle = fill;
      let cursorX = startX + offsetX;
      for (let i = 0; i < str.length; i++) {
        const glyph = getGlyph(str[i]);
        if (glyph.accent) {
          for (let r = 0; r < 2; r++) {
            const row = glyph.accent[r];
            for (let c = 0; c < 5; c++) {
              if (row[c] === '#') {
                ctx.fillRect(cursorX + c * scale, baseY + (r - 2) * scale + offsetY, scale, scale);
              }
            }
          }
        }
        const rows = glyph.base;
        for (let r = 0; r < 5; r++) {
          const row = rows[r];
          for (let c = 0; c < 5; c++) {
            if (row[c] === '#') {
              ctx.fillRect(cursorX + c * scale, baseY + r * scale + offsetY, scale, scale);
            }
          }
        }
        cursorX += 6 * scale;
      }
    }

    if (shadow) {
      renderPass(scale, scale, shadow);
    }
    renderPass(0, 0, color);
  }

  global.PixelFont = {
    drawText,
    measureText
  };
})(window);
