/**
 * LAVINA Pixel Sprite Editor
 * Edits 2D character matrices directly compatible with sprites.js,
 * auto-saves live overrides to localStorage for instant testing in index.html,
 * and exports formatted JS matrices or a complete standalone sprites.js file.
 */
(function (global) {
  'use strict';

  const Sprites = global.Sprites;

  // Animation groups that preview as looping sprites
  const ANIM_GROUPS = [
    { frames: ['riderRide1', 'riderRide2'], fps: 8, label: 'Jízda (2 snímky)' },
    { frames: ['coin0', 'coin1', 'coin2', 'coin3'], fps: 8, label: 'Mince (4 snímky)' }
  ];

  // State
  let currentName = Object.keys(Sprites.MATRICES)[0];
  let activeTool = 'pencil'; // pencil | eraser | fill | picker
  let activeChar = 'o';
  let cellSize = 22;
  let showGrid = true;
  let hoverPixel = null;

  let isPointerDown = false;
  let pointerEraseMode = false;
  let lastPaintPixel = null;
  let strokeSnapshot = null;

  // Per-sprite Undo / Redo stacks
  const historyMap = {};
  const MAX_HISTORY = 60;

  // Animation preview state
  let animPlaying = true;
  let animTimer = 0;
  let animFrameIdx = 0;

  // DOM refs
  const spriteListEl = document.getElementById('sprite-list');
  const spriteCountEl = document.getElementById('sprite-count');
  const editorCanvas = document.getElementById('editor-canvas');
  const editorCtx = editorCanvas.getContext('2d');
  const preview1x = document.getElementById('preview-1x');
  const preview1xCtx = preview1x.getContext('2d');
  const preview4x = document.getElementById('preview-4x');
  const preview4xCtx = preview4x.getContext('2d');
  const previewBox = document.getElementById('preview-box');
  const previewAnimLabel = document.getElementById('preview-anim-label');
  const animControls = document.getElementById('anim-controls');
  const btnAnimToggle = document.getElementById('btn-anim-toggle');
  const animFramesInfo = document.getElementById('anim-frames-info');

  const paletteGridEl = document.getElementById('palette-grid');
  const activeSwatchEl = document.getElementById('active-swatch');
  const activeKeyEl = document.getElementById('active-key');
  const activeHexEl = document.getElementById('active-hex');
  const colorPickerEl = document.getElementById('color-picker');

  const codeOutputEl = document.getElementById('code-output');
  const inputWidth = document.getElementById('input-width');
  const inputHeight = document.getElementById('input-height');
  const statusSpriteEl = document.getElementById('status-sprite');
  const statusCoordsEl = document.getElementById('status-coords');
  const saveStatusEl = document.getElementById('save-status');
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

  // --- Helpers for working with 2D character matrices ---
  function getMatrix(name) {
    return Sprites.MATRICES[name || currentName];
  }

  function cloneMatrix(matrix) {
    return matrix.slice();
  }

  function getHistory(name) {
    if (!historyMap[name]) {
      historyMap[name] = { undo: [], redo: [] };
    }
    return historyMap[name];
  }

  function pushUndo(name, previousMatrix) {
    const h = getHistory(name);
    h.undo.push(cloneMatrix(previousMatrix));
    if (h.undo.length > MAX_HISTORY) h.undo.shift();
    h.redo = [];
  }

  function isSpriteModified(name) {
    const def = Sprites.DEFAULT_MATRICES[name];
    const cur = Sprites.MATRICES[name];
    if (!def) return true; // Newly created sprite
    if (def.length !== cur.length) return true;
    for (let i = 0; i < def.length; i++) {
      if (def[i] !== cur[i]) return true;
    }
    return false;
  }

  function setPixelInMatrix(matrix, x, y, ch) {
    if (y < 0 || y >= matrix.length) return false;
    const row = matrix[y];
    if (x < 0 || x >= row.length) return false;
    if (row[x] === ch) return false;
    matrix[y] = row.slice(0, x) + ch + row.slice(x + 1);
    return true;
  }

  function saveToLocalStorage() {
    try {
      const payload = {
        palette: Sprites.PALETTE,
        matrices: Sprites.MATRICES
      };
      localStorage.setItem(Sprites.STORAGE_KEY, JSON.stringify(payload));
      saveStatusEl.textContent = 'Uloženo pro živý náhled hry ✓';
    } catch (_) {
      saveStatusEl.textContent = 'LocalStorage nedostupné';
    }
  }

  function commitChanges() {
    Sprites.initSprites();
    saveToLocalStorage();
    renderAll();
  }

  // --- Drawing Tools ---
  function paintLine(x0, y0, x1, y1, ch) {
    const matrix = getMatrix();
    let changed = false;
    let dx = Math.abs(x1 - x0);
    let dy = Math.abs(y1 - y0);
    let sx = x0 < x1 ? 1 : -1;
    let sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;

    while (true) {
      if (setPixelInMatrix(matrix, x0, y0, ch)) changed = true;
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        x0 += sx;
      }
      if (e2 < dx) {
        err += dx;
        y0 += sy;
      }
    }
    return changed;
  }

  function floodFill(startX, startY, replacementChar) {
    const matrix = getMatrix();
    const h = matrix.length;
    const w = matrix[0].length;
    if (startX < 0 || startX >= w || startY < 0 || startY >= h) return false;

    const targetChar = matrix[startY][startX];
    if (targetChar === replacementChar) return false;

    const stack = [[startX, startY]];
    while (stack.length > 0) {
      const pair = stack.pop();
      const x = pair[0];
      const y = pair[1];
      if (x < 0 || x >= w || y < 0 || y >= h) continue;
      if (matrix[y][x] !== targetChar) continue;

      setPixelInMatrix(matrix, x, y, replacementChar);
      stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
    }
    return true;
  }

  function flipSprite(horizontal) {
    const matrix = getMatrix();
    pushUndo(currentName, matrix);
    if (horizontal) {
      for (let y = 0; y < matrix.length; y++) {
        matrix[y] = matrix[y].split('').reverse().join('');
      }
    } else {
      matrix.reverse();
    }
    commitChanges();
  }

  function nudgeSprite(dx, dy) {
    const matrix = getMatrix();
    const h = matrix.length;
    const w = matrix[0].length;
    pushUndo(currentName, matrix);

    const next = [];
    for (let y = 0; y < h; y++) {
      let row = '';
      for (let x = 0; x < w; x++) {
        const srcX = x - dx;
        const srcY = y - dy;
        if (srcX >= 0 && srcX < w && srcY >= 0 && srcY < h) {
          row += matrix[srcY][srcX];
        } else {
          row += '.';
        }
      }
      next.push(row);
    }
    Sprites.MATRICES[currentName] = next;
    commitChanges();
  }

  function clearSprite() {
    const matrix = getMatrix();
    pushUndo(currentName, matrix);
    const blankRow = '.'.repeat(matrix[0].length);
    for (let y = 0; y < matrix.length; y++) {
      matrix[y] = blankRow;
    }
    commitChanges();
  }

  function resizeSprite(newW, newH) {
    const w = Math.max(4, Math.min(48, Math.floor(newW)));
    const h = Math.max(4, Math.min(48, Math.floor(newH)));
    const matrix = getMatrix();
    pushUndo(currentName, matrix);

    const next = [];
    for (let y = 0; y < h; y++) {
      const oldRow = matrix[y] || '';
      if (oldRow.length >= w) {
        next.push(oldRow.slice(0, w));
      } else {
        next.push(oldRow + '.'.repeat(w - oldRow.length));
      }
    }
    Sprites.MATRICES[currentName] = next;
    commitChanges();
    showToast('Velikost změněna na ' + w + '×' + h);
  }

  function undo() {
    const h = getHistory(currentName);
    if (h.undo.length === 0) return;
    h.redo.push(cloneMatrix(getMatrix()));
    Sprites.MATRICES[currentName] = h.undo.pop();
    commitChanges();
  }

  function redo() {
    const h = getHistory(currentName);
    if (h.redo.length === 0) return;
    h.undo.push(cloneMatrix(getMatrix()));
    Sprites.MATRICES[currentName] = h.redo.pop();
    commitChanges();
  }

  // --- Rendering ---
  function renderAll() {
    renderSpriteList();
    renderEditorCanvas();
    renderPreview();
    renderPalette();
    renderCodeOutput();
    updateStatusBar();
  }

  function renderSpriteList() {
    const names = Object.keys(Sprites.MATRICES);
    spriteCountEl.textContent = String(names.length);
    spriteListEl.innerHTML = '';

    names.forEach(function (name) {
      const matrix = Sprites.MATRICES[name];
      const w = matrix[0].length;
      const h = matrix.length;

      const btn = document.createElement('button');
      btn.className = 'sprite-item' + (name === currentName ? ' active' : '');

      const thumbWrap = document.createElement('div');
      thumbWrap.className = 'sprite-thumb';
      const thumbCanvas = Sprites.bakeMatrix(matrix);
      const scale = Math.max(1, Math.floor(30 / Math.max(w, h)));
      thumbCanvas.style.width = (w * scale) + 'px';
      thumbCanvas.style.height = (h * scale) + 'px';
      thumbWrap.appendChild(thumbCanvas);

      const meta = document.createElement('div');
      meta.className = 'sprite-meta';

      const nameDiv = document.createElement('div');
      nameDiv.className = 'sprite-name';
      nameDiv.textContent = name;
      if (isSpriteModified(name)) {
        const dot = document.createElement('span');
        dot.className = 'modified-dot';
        dot.title = 'Upraveno oproti výchozí verzi';
        nameDiv.appendChild(dot);
      }

      const dimDiv = document.createElement('div');
      dimDiv.className = 'sprite-dim';
      dimDiv.textContent = w + '×' + h + ' px';

      meta.appendChild(nameDiv);
      meta.appendChild(dimDiv);

      btn.appendChild(thumbWrap);
      btn.appendChild(meta);

      btn.addEventListener('click', function () {
        selectSprite(name);
      });

      spriteListEl.appendChild(btn);
    });
  }

  function renderEditorCanvas() {
    const matrix = getMatrix();
    const h = matrix.length;
    const w = matrix[0].length;
    const cw = w * cellSize;
    const ch = h * cellSize;

    if (editorCanvas.width !== cw || editorCanvas.height !== ch) {
      editorCanvas.width = cw;
      editorCanvas.height = ch;
    }

    editorCtx.imageSmoothingEnabled = false;

    // Draw checkerboard background + pixels
    for (let y = 0; y < h; y++) {
      const row = matrix[y];
      for (let x = 0; x < w; x++) {
        const px = x * cellSize;
        const py = y * cellSize;

        // Checkerboard cell
        editorCtx.fillStyle = ((x + y) % 2 === 0) ? '#1a263b' : '#131d2f';
        editorCtx.fillRect(px, py, cellSize, cellSize);

        // Pixel color
        const key = row[x];
        const color = Sprites.PALETTE[key];
        if (color) {
          editorCtx.fillStyle = color;
          editorCtx.fillRect(px, py, cellSize, cellSize);
        }
      }
    }

    // Crisp pixel grid
    if (showGrid && cellSize >= 10) {
      editorCtx.strokeStyle = 'rgba(255, 255, 255, 0.11)';
      editorCtx.lineWidth = 1;
      editorCtx.beginPath();
      for (let x = 1; x < w; x++) {
        editorCtx.moveTo(x * cellSize + 0.5, 0);
        editorCtx.lineTo(x * cellSize + 0.5, ch);
      }
      for (let y = 1; y < h; y++) {
        editorCtx.moveTo(0, y * cellSize + 0.5);
        editorCtx.lineTo(cw, y * cellSize + 0.5);
      }
      editorCtx.stroke();
    }

    // Center crosshair guides (subtle)
    editorCtx.strokeStyle = 'rgba(78, 242, 255, 0.25)';
    editorCtx.lineWidth = 1;
    editorCtx.beginPath();
    editorCtx.moveTo(Math.floor(w / 2) * cellSize + 0.5, 0);
    editorCtx.lineTo(Math.floor(w / 2) * cellSize + 0.5, ch);
    editorCtx.stroke();

    // Hover cursor outline
    if (hoverPixel && hoverPixel.x >= 0 && hoverPixel.x < w && hoverPixel.y >= 0 && hoverPixel.y < h) {
      const hx = hoverPixel.x * cellSize;
      const hy = hoverPixel.y * cellSize;
      editorCtx.strokeStyle = '#ffffff';
      editorCtx.lineWidth = 2;
      editorCtx.strokeRect(hx + 1, hy + 1, cellSize - 2, cellSize - 2);
      editorCtx.strokeStyle = '#0c1424';
      editorCtx.lineWidth = 1;
      editorCtx.strokeRect(hx + 2.5, hy + 2.5, cellSize - 5, cellSize - 5);
    }
  }

  function getAnimGroup(name) {
    for (let i = 0; i < ANIM_GROUPS.length; i++) {
      if (ANIM_GROUPS[i].frames.indexOf(name) !== -1) {
        return ANIM_GROUPS[i];
      }
    }
    return null;
  }

  function renderPreview() {
    const animGroup = getAnimGroup(currentName);
    let displayName = currentName;

    if (animGroup) {
      animControls.classList.remove('hidden');
      animFramesInfo.textContent = animGroup.label;
      if (animPlaying) {
        displayName = animGroup.frames[animFrameIdx % animGroup.frames.length];
      }
      previewAnimLabel.textContent = animPlaying ? '4× animace' : '4× snímek';
    } else {
      animControls.classList.add('hidden');
      previewAnimLabel.textContent = '4× náhled';
    }

    const spriteCanvas = Sprites.getSprite(displayName);
    if (!spriteCanvas) return;

    const w = spriteCanvas.width;
    const h = spriteCanvas.height;

    // 1x native preview
    preview1x.width = w;
    preview1x.height = h;
    preview1x.style.width = w + 'px';
    preview1x.style.height = h + 'px';
    preview1xCtx.imageSmoothingEnabled = false;
    preview1xCtx.clearRect(0, 0, w, h);
    preview1xCtx.drawImage(spriteCanvas, 0, 0);

    // 4x crisp preview (capped cleanly for tall trees)
    const scale = Math.max(2, Math.min(4, Math.floor(88 / Math.max(w, h))));
    preview4x.width = w * scale;
    preview4x.height = h * scale;
    preview4x.style.width = (w * scale) + 'px';
    preview4x.style.height = (h * scale) + 'px';
    preview4xCtx.imageSmoothingEnabled = false;
    preview4xCtx.clearRect(0, 0, preview4x.width, preview4x.height);
    preview4xCtx.drawImage(spriteCanvas, 0, 0, w * scale, h * scale);
  }

  function renderPalette() {
    paletteGridEl.innerHTML = '';
    const keys = Object.keys(Sprites.PALETTE);

    keys.forEach(function (ch) {
      const color = Sprites.PALETTE[ch];
      const btn = document.createElement('button');
      btn.className = 'swatch-btn' + (ch === activeChar ? ' active' : '');

      if (color === null) {
        btn.classList.add('transparent-swatch');
        btn.title = 'Průhledná (znak ".")';
      } else {
        btn.style.backgroundColor = color;
        btn.title = 'Znak "' + ch + '" (' + color + ')';
      }

      const tag = document.createElement('span');
      tag.className = 'swatch-key';
      tag.textContent = ch;
      btn.appendChild(tag);

      btn.addEventListener('click', function () {
        selectColorChar(ch);
        if (activeTool === 'eraser' && ch !== '.') {
          setTool('pencil');
        }
      });

      paletteGridEl.appendChild(btn);
    });

    updateActiveColorDisplay();
  }

  function updateActiveColorDisplay() {
    const color = Sprites.PALETTE[activeChar];
    activeKeyEl.textContent = activeChar === '.' ? '. (průhledná)' : activeChar;
    if (color) {
      activeSwatchEl.style.background = color;
      activeHexEl.textContent = color;
      colorPickerEl.value = normalizeHex(color);
      colorPickerEl.disabled = false;
    } else {
      activeSwatchEl.style.background = 'repeating-conic-gradient(#536580 0% 25%, #27354c 0% 50%) 50% / 8px 8px';
      activeHexEl.textContent = 'null (průhledná)';
      colorPickerEl.disabled = true;
    }
  }

  function normalizeHex(hex) {
    if (/^#[0-9a-fA-F]{6}$/.test(hex)) return hex;
    return '#ffffff';
  }

  function formatMatrixJS(name, matrix) {
    const lines = matrix.map(function (row) {
      return "      '" + row + "'";
    });
    return '    ' + name + ': [\n' + lines.join(',\n') + '\n    ]';
  }

  function renderCodeOutput() {
    codeOutputEl.value = formatMatrixJS(currentName, getMatrix());
  }

  function updateStatusBar() {
    const m = getMatrix();
    statusSpriteEl.textContent = currentName + ' (' + m[0].length + '×' + m.length + ' px)';
    inputWidth.value = String(m[0].length);
    inputHeight.value = String(m.length);
  }

  // --- Selection & Tool Switching ---
  function selectSprite(name) {
    if (!Sprites.MATRICES[name]) return;
    currentName = name;
    hoverPixel = null;
    animFrameIdx = 0;

    // Auto-pick a comfortable zoom for tall sprites
    const m = getMatrix();
    const maxDim = Math.max(m.length, m[0].length);
    const idealZoom = maxDim > 26 ? 14 : (maxDim > 18 ? 18 : 24);
    cellSize = idealZoom;
    document.getElementById('range-zoom').value = String(cellSize);

    renderAll();
  }

  function selectColorChar(ch) {
    if (!(ch in Sprites.PALETTE)) return;
    activeChar = ch;
    renderPalette();
  }

  function setTool(tool) {
    activeTool = tool;
    document.querySelectorAll('.tool-btn[data-tool]').forEach(function (btn) {
      btn.classList.toggle('active', btn.dataset.tool === tool);
    });
  }

  // --- Export Full sprites.js File ---
  function buildFullSpritesJsSource() {
    const paletteEntries = Object.keys(Sprites.PALETTE).map(function (ch) {
      const val = Sprites.PALETTE[ch];
      const serialized = val === null ? 'null' : "'" + val + "'";
      return "    '" + ch + "': " + serialized;
    });

    const matrixEntries = Object.keys(Sprites.MATRICES).map(function (name) {
      return formatMatrixJS(name, Sprites.MATRICES[name]);
    });

    return [
      '/**',
      ' * Pixel art sprites defined directly as 2D character matrices in JavaScript.',
      ' * Generated by LAVINA Sprite Editor.',
      ' */',
      '(function (global) {',
      "  'use strict';",
      '',
      '  const PALETTE = {',
      paletteEntries.join(',\n'),
      '  };',
      '',
      '  const MATRICES = {',
      matrixEntries.join(',\n\n'),
      '  };',
      '',
      "  const STORAGE_KEY = 'lavina_custom_sprites_v1';",
      '  const DEFAULT_PALETTE = Object.assign({}, PALETTE);',
      '  const DEFAULT_MATRICES = {};',
      '  Object.keys(MATRICES).forEach(function (key) {',
      '    DEFAULT_MATRICES[key] = MATRICES[key].slice();',
      '  });',
      '',
      '  function loadCustomOverrides() {',
      '    try {',
      '      const raw = localStorage.getItem(STORAGE_KEY);',
      '      if (!raw) return;',
      '      const data = JSON.parse(raw);',
      "      if (data && data.palette && typeof data.palette === 'object') {",
      '        Object.keys(data.palette).forEach(function (ch) { PALETTE[ch] = data.palette[ch]; });',
      '      }',
      "      if (data && data.matrices && typeof data.matrices === 'object') {",
      '        Object.keys(data.matrices).forEach(function (name) {',
      '          const m = data.matrices[name];',
      "          if (Array.isArray(m) && m.length > 0 && typeof m[0] === 'string') MATRICES[name] = m.slice();",
      '        });',
      '      }',
      '    } catch (_) {}',
      '  }',
      '',
      '  const CACHE = {};',
      '',
      '  function bakeMatrix(matrix) {',
      '    const height = matrix.length;',
      '    const width = matrix[0].length;',
      "    const canvas = document.createElement('canvas');",
      '    canvas.width = width;',
      '    canvas.height = height;',
      "    const ctx = canvas.getContext('2d');",
      '    ctx.imageSmoothingEnabled = false;',
      '    for (let y = 0; y < height; y++) {',
      '      const row = matrix[y];',
      '      for (let x = 0; x < row.length; x++) {',
      '        const color = PALETTE[row[x]];',
      '        if (color) { ctx.fillStyle = color; ctx.fillRect(x, y, 1, 1); }',
      '      }',
      '    }',
      '    return canvas;',
      '  }',
      '',
      '  function initSprites() {',
      '    Object.keys(CACHE).forEach(function (k) { delete CACHE[k]; });',
      '    Object.keys(MATRICES).forEach(function (k) { CACHE[k] = bakeMatrix(MATRICES[k]); });',
      '  }',
      '',
      '  function getSprite(name) {',
      '    if (!CACHE[name] && MATRICES[name]) CACHE[name] = bakeMatrix(MATRICES[name]);',
      '    return CACHE[name];',
      '  }',
      '',
      '  function drawSprite(ctx, name, x, y, opts) {',
      '    const sprite = getSprite(name);',
      '    if (!sprite) return;',
      '    const options = opts || {};',
      '    const anchorX = options.anchorX !== undefined ? options.anchorX : 0.5;',
      '    const anchorY = options.anchorY !== undefined ? options.anchorY : 0.5;',
      '    const rotation = options.rotation || 0;',
      '    const flipX = Boolean(options.flipX);',
      '    const scale = options.scale || 1;',
      '    const dx = -Math.round(sprite.width * anchorX);',
      '    const dy = -Math.round(sprite.height * anchorY);',
      '    if (rotation === 0 && !flipX && scale === 1) {',
      '      ctx.drawImage(sprite, Math.round(x) + dx, Math.round(y) + dy);',
      '      return;',
      '    }',
      '    ctx.save();',
      '    ctx.imageSmoothingEnabled = false;',
      '    ctx.translate(Math.round(x), Math.round(y));',
      '    if (rotation !== 0) ctx.rotate(rotation);',
      '    if (flipX || scale !== 1) ctx.scale(flipX ? -scale : scale, scale);',
      '    ctx.drawImage(sprite, dx, dy);',
      '    ctx.restore();',
      '  }',
      '',
      '  loadCustomOverrides();',
      '  initSprites();',
      '',
      '  global.Sprites = {',
      '    STORAGE_KEY, MATRICES, PALETTE, DEFAULT_MATRICES, DEFAULT_PALETTE,',
      '    bakeMatrix, initSprites, getSprite, drawSprite',
      '  };',
      '})(window);',
      ''
    ].join('\n');
  }

  function copyToClipboard(text, message) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        showToast(message);
      }).catch(function () {
        fallbackCopy(text, message);
      });
    } else {
      fallbackCopy(text, message);
    }
  }

  function fallbackCopy(text, message) {
    codeOutputEl.value = text;
    codeOutputEl.select();
    try {
      document.execCommand('copy');
      showToast(message);
    } catch (_) {
      showToast('Zkopíruj text ručně z pole JS matice');
    }
  }

  // --- Canvas Pointer Events ---
  function getPixelFromEvent(e) {
    const rect = editorCanvas.getBoundingClientRect();
    const x = Math.floor((e.clientX - rect.left) / cellSize);
    const y = Math.floor((e.clientY - rect.top) / cellSize);
    const m = getMatrix();
    if (x < 0 || x >= m[0].length || y < 0 || y >= m.length) return null;
    return { x: x, y: y };
  }

  editorCanvas.addEventListener('contextmenu', function (e) {
    e.preventDefault();
  });

  editorCanvas.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    const pt = getPixelFromEvent(e);
    if (!pt) return;

    const matrix = getMatrix();

    // Alt+click or Eyedropper picks color from canvas
    if (e.altKey || activeTool === 'picker') {
      const picked = matrix[pt.y][pt.x];
      selectColorChar(picked);
      setTool('pencil');
      showToast('Vybrána barva "' + picked + '"');
      return;
    }

    // Flood fill
    if (activeTool === 'fill') {
      const fillChar = (e.button === 2) ? '.' : activeChar;
      const before = cloneMatrix(matrix);
      if (floodFill(pt.x, pt.y, fillChar)) {
        pushUndo(currentName, before);
        commitChanges();
      }
      return;
    }

    // Pencil or Eraser stroke
    isPointerDown = true;
    pointerEraseMode = (e.button === 2) || activeTool === 'eraser';
    strokeSnapshot = cloneMatrix(matrix);
    lastPaintPixel = pt;

    const paintChar = pointerEraseMode ? '.' : activeChar;
    if (setPixelInMatrix(matrix, pt.x, pt.y, paintChar)) {
      Sprites.initSprites();
      renderEditorCanvas();
      renderPreview();
      renderCodeOutput();
    }
  });

  editorCanvas.addEventListener('pointermove', function (e) {
    const pt = getPixelFromEvent(e);
    hoverPixel = pt;

    if (pt) {
      const ch = getMatrix()[pt.y][pt.x];
      statusCoordsEl.textContent = 'X: ' + pt.x + ', Y: ' + pt.y + '  |  znak: "' + ch + '"';
    } else {
      statusCoordsEl.textContent = 'X: —, Y: —';
    }

    if (isPointerDown && pt) {
      const paintChar = pointerEraseMode ? '.' : activeChar;
      const from = lastPaintPixel || pt;
      if (paintLine(from.x, from.y, pt.x, pt.y, paintChar)) {
        Sprites.initSprites();
        renderPreview();
        renderCodeOutput();
      }
      lastPaintPixel = pt;
    }

    renderEditorCanvas();
  });

  editorCanvas.addEventListener('pointerleave', function () {
    hoverPixel = null;
    statusCoordsEl.textContent = 'X: —, Y: —';
    renderEditorCanvas();
  });

  function endStroke() {
    if (!isPointerDown) return;
    isPointerDown = false;
    lastPaintPixel = null;

    // Push undo only if something actually changed during the stroke
    if (strokeSnapshot) {
      const cur = getMatrix();
      let changed = false;
      for (let i = 0; i < cur.length; i++) {
        if (cur[i] !== strokeSnapshot[i]) {
          changed = true;
          break;
        }
      }
      if (changed) {
        pushUndo(currentName, strokeSnapshot);
        saveToLocalStorage();
        renderSpriteList();
      }
      strokeSnapshot = null;
    }
  }

  global.addEventListener('pointerup', endStroke);
  global.addEventListener('pointercancel', endStroke);

  // --- Toolbar & UI Event Wiring ---
  document.querySelectorAll('.tool-btn[data-tool]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      setTool(btn.dataset.tool);
    });
  });

  document.getElementById('btn-undo').addEventListener('click', undo);
  document.getElementById('btn-redo').addEventListener('click', redo);
  document.getElementById('btn-flip-h').addEventListener('click', function () { flipSprite(true); });
  document.getElementById('btn-flip-v').addEventListener('click', function () { flipSprite(false); });
  document.getElementById('btn-clear').addEventListener('click', function () {
    if (confirm('Opravdu vymazat všechny pixely spritu "' + currentName + '"?')) {
      clearSprite();
    }
  });

  document.querySelectorAll('.nudge-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      nudgeSprite(parseInt(btn.dataset.dx, 10), parseInt(btn.dataset.dy, 10));
    });
  });

  document.getElementById('chk-grid').addEventListener('change', function (e) {
    showGrid = e.target.checked;
    renderEditorCanvas();
  });

  document.getElementById('range-zoom').addEventListener('input', function (e) {
    cellSize = parseInt(e.target.value, 10);
    renderEditorCanvas();
  });

  // Preview background switcher
  document.querySelectorAll('.bg-pill').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('.bg-pill').forEach(function (b) { b.classList.remove('active'); });
      btn.classList.add('active');
      previewBox.className = 'preview-box bg-' + btn.dataset.bg;
    });
  });

  btnAnimToggle.addEventListener('click', function () {
    animPlaying = !animPlaying;
    btnAnimToggle.textContent = animPlaying ? '⏸ Pozastavit animaci' : '▶ Přehrát animaci';
    renderPreview();
  });

  // Live palette hex tweaking
  colorPickerEl.addEventListener('input', function (e) {
    if (activeChar === '.') return;
    Sprites.PALETTE[activeChar] = e.target.value;
    commitChanges();
  });

  // Add new color to palette
  document.getElementById('btn-add-color').addEventListener('click', function () {
    const candidates = 'xzqfjnhu456789@#$%&*ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    let freeChar = '';
    for (let i = 0; i < candidates.length; i++) {
      if (!(candidates[i] in Sprites.PALETTE)) {
        freeChar = candidates[i];
        break;
      }
    }
    const ch = prompt('Zadej 1 unikátní znak pro novou barvu:', freeChar);
    if (!ch || ch.length !== 1 || ch === "'" || ch === '\\') {
      if (ch !== null) showToast('Zadej právě jeden povolený znak.');
      return;
    }
    if (ch in Sprites.PALETTE) {
      selectColorChar(ch);
      showToast('Znak "' + ch + '" už v paletě existuje — vybrán.');
      return;
    }
    Sprites.PALETTE[ch] = '#ff55cc';
    activeChar = ch;
    commitChanges();
    showToast('Přidána nová barva pod znakem "' + ch + '"');
  });

  // New custom sprite
  document.getElementById('btn-new-sprite').addEventListener('click', function () {
    const name = prompt('Název nového spritu (např. skier1, cabin):', 'customSprite');
    if (!name) return;
    const cleanName = name.replace(/[^a-zA-Z0-9_]/g, '');
    if (!cleanName) {
      showToast('Neplatný název spritu.');
      return;
    }
    if (Sprites.MATRICES[cleanName]) {
      selectSprite(cleanName);
      showToast('Sprite "' + cleanName + '" už existuje.');
      return;
    }
    const blank = [];
    for (let i = 0; i < 16; i++) blank.push('.'.repeat(16));
    Sprites.MATRICES[cleanName] = blank;
    commitChanges();
    selectSprite(cleanName);
    showToast('Vytvořen sprite "' + cleanName + '" (16×16)');
  });

  // Resize sprite
  document.getElementById('btn-resize').addEventListener('click', function () {
    const w = parseInt(inputWidth.value, 10);
    const h = parseInt(inputHeight.value, 10);
    if (!Number.isFinite(w) || !Number.isFinite(h)) return;
    resizeSprite(w, h);
  });

  // Reset single sprite
  document.getElementById('btn-reset-sprite').addEventListener('click', function () {
    const def = Sprites.DEFAULT_MATRICES[currentName];
    if (!def) {
      if (confirm('Smazat vlastní sprite "' + currentName + '"?')) {
        delete Sprites.MATRICES[currentName];
        currentName = Object.keys(Sprites.MATRICES)[0];
        commitChanges();
        showToast('Vlastní sprite smazán.');
      }
      return;
    }
    pushUndo(currentName, getMatrix());
    Sprites.MATRICES[currentName] = def.slice();
    commitChanges();
    showToast('Sprite "' + currentName + '" obnoven do výchozí podoby.');
  });

  // Reset all sprites & palette
  document.getElementById('btn-reset-all').addEventListener('click', function () {
    if (!confirm('Obnovit VŠECHNY sprity i paletu do původního stavu?')) return;
    Object.keys(Sprites.PALETTE).forEach(function (k) { delete Sprites.PALETTE[k]; });
    Object.assign(Sprites.PALETTE, Sprites.DEFAULT_PALETTE);

    Object.keys(Sprites.MATRICES).forEach(function (k) { delete Sprites.MATRICES[k]; });
    Object.keys(Sprites.DEFAULT_MATRICES).forEach(function (k) {
      Sprites.MATRICES[k] = Sprites.DEFAULT_MATRICES[k].slice();
    });

    try {
      localStorage.removeItem(Sprites.STORAGE_KEY);
    } catch (_) {}

    if (!Sprites.MATRICES[currentName]) {
      currentName = Object.keys(Sprites.MATRICES)[0];
    }
    Sprites.initSprites();
    renderAll();
    saveStatusEl.textContent = 'Výchozí sprity obnoveny';
    showToast('Všechny sprity a barvy obnoveny.');
  });

  // Copy & Download exports
  document.getElementById('btn-copy-matrix').addEventListener('click', function () {
    copyToClipboard(formatMatrixJS(currentName, getMatrix()), 'Matice "' + currentName + '" zkopírována!');
  });

  document.getElementById('btn-copy-inline').addEventListener('click', function () {
    copyToClipboard(formatMatrixJS(currentName, getMatrix()), 'Matice "' + currentName + '" zkopírována!');
  });

  document.getElementById('btn-download-js').addEventListener('click', function () {
    const src = buildFullSpritesJsSource();
    const blob = new Blob([src], { type: 'application/javascript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sprites.js';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Soubor sprites.js stažen!');
  });

  // Keyboard shortcuts
  global.addEventListener('keydown', function (e) {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      redo();
      return;
    }

    const k = e.key.toLowerCase();
    if (k === 'b') setTool('pencil');
    else if (k === 'e') setTool('eraser');
    else if (k === 'g') setTool('fill');
    else if (k === 'i') setTool('picker');
  });

  // Live animation loop for multi-frame sprites
  let lastAnimTime = 0;
  function animLoop(ts) {
    if (!lastAnimTime) lastAnimTime = ts;
    const dt = (ts - lastAnimTime) / 1000;
    lastAnimTime = ts;

    const group = getAnimGroup(currentName);
    if (group && animPlaying) {
      animTimer += dt;
      if (animTimer >= 1 / group.fps) {
        animTimer = 0;
        animFrameIdx = (animFrameIdx + 1) % group.frames.length;
        renderPreview();
      }
    }
    global.requestAnimationFrame(animLoop);
  }

  // Boot editor
  selectSprite(currentName);
  global.requestAnimationFrame(animLoop);
})(window);
