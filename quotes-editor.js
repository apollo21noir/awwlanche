/**
 * AWWLANCHE — Interactive Quote Editor
 * Edits categorized game quotes with live pixel-font preview, shuffle-bag test,
 * bulk edit mode, localStorage auto-save, and standalone quotes.js download.
 */
(function (global) {
  'use strict';

  const Q = global.Quotes;
  const Font = global.PixelFont;

  let quotes = Q.loadQuotes();
  let activeCat = Q.CATEGORY_META[0].id;
  let bulkMode = false;
  let previewText = '';

  // DOM refs
  const catListEl = document.getElementById('category-list');
  const totalCountEl = document.getElementById('total-quotes-count');
  const catTitleEl = document.getElementById('cat-title');
  const catDescEl = document.getElementById('cat-desc');
  const quotesListEl = document.getElementById('quotes-list');
  const addFormEl = document.getElementById('add-form');
  const inputNewQuote = document.getElementById('input-new-quote');
  const listModeEl = document.getElementById('list-mode');
  const bulkModeEl = document.getElementById('bulk-mode');
  const bulkTextarea = document.getElementById('bulk-textarea');
  const btnModeToggle = document.getElementById('btn-mode-toggle');
  const previewCanvas = document.getElementById('pixel-preview');
  const previewCtx = previewCanvas.getContext('2d');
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

  function getMeta(catId) {
    return Q.CATEGORY_META.find(function (m) { return m.id === catId; }) || Q.CATEGORY_META[0];
  }

  function isCatModified(catId) {
    const def = Q.DEFAULT_QUOTES[catId] || [];
    const cur = quotes[catId] || [];
    if (def.length !== cur.length) return true;
    for (let i = 0; i < def.length; i++) {
      if (def[i] !== cur[i]) return true;
    }
    return false;
  }

  function persist() {
    const ok = Q.saveQuotes(quotes);
    Q.reload();
    saveStatusEl.textContent = ok ? 'Automaticky uloženo pro hru ✓' : 'LocalStorage nedostupné';
    renderCategoryList();
  }

  function renderPixelPreview(text) {
    previewText = text || (quotes[activeCat] && quotes[activeCat][0]) || '';
    previewCtx.imageSmoothingEnabled = false;
    previewCtx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);

    if (!previewText) return;

    const colorByCat = {
      crashTree: '#ffae5c',
      crashRock: '#ffae5c',
      crashHead: '#ff4d6d',
      crashGrab: '#ff4d6d',
      crashAvalanche: '#ff4d6d',
      graze: '#ff4d6d',
      roughLand: '#ff8c42',
      comboHype: '#a8ff3e',
      staleTrick: '#ff9b54',
      superJump: '#4ef2ff',
      energyBoost: '#2ce8f5'
    };

    const str = previewText.toUpperCase();
    const w2 = Font.measureText(str, 2);
    const scale = w2 <= previewCanvas.width - 12 ? 2 : 1;
    const y = scale === 2 ? 10 : 12;

    Font.drawText(previewCtx, str, previewCanvas.width / 2, y, {
      align: 'center',
      color: colorByCat[activeCat] || '#ffe761',
      scale: scale
    });
  }

  function renderCategoryList() {
    catListEl.innerHTML = '';
    let total = 0;

    Q.CATEGORY_META.forEach(function (meta) {
      const list = quotes[meta.id] || [];
      total += list.length;

      const btn = document.createElement('button');
      btn.className = 'cat-item' + (meta.id === activeCat ? ' active' : '');

      const nameSpan = document.createElement('span');
      nameSpan.className = 'cat-item-name';
      nameSpan.textContent = meta.title;
      if (isCatModified(meta.id)) {
        const dot = document.createElement('span');
        dot.className = 'mod-dot';
        dot.title = 'Upraveno oproti výchozím hláškám';
        nameSpan.appendChild(dot);
      }

      const countSpan = document.createElement('span');
      countSpan.className = 'cat-count';
      countSpan.textContent = String(list.length);

      btn.appendChild(nameSpan);
      btn.appendChild(countSpan);

      btn.addEventListener('click', function () {
        activeCat = meta.id;
        renderAll();
      });

      catListEl.appendChild(btn);
    });

    totalCountEl.textContent = String(total);
  }

  function renderQuotesList() {
    const meta = getMeta(activeCat);
    const list = quotes[activeCat] || [];

    catTitleEl.textContent = meta.title;
    catDescEl.textContent = meta.desc + ' (Doporučená délka max ' + meta.maxHint + ' znaků)';

    quotesListEl.innerHTML = '';

    list.forEach(function (text, idx) {
      const row = document.createElement('div');
      row.className = 'quote-row';

      const idxEl = document.createElement('span');
      idxEl.className = 'quote-idx';
      idxEl.textContent = String(idx + 1);

      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'quote-input';
      input.value = text;
      input.maxLength = 44;

      const badge = document.createElement('span');
      badge.className = 'char-badge' + (text.length > meta.maxHint ? ' warn' : '');
      badge.textContent = text.length + ' zn.';

      input.addEventListener('focus', function () {
        renderPixelPreview(input.value);
      });

      input.addEventListener('input', function () {
        const val = input.value.toUpperCase();
        quotes[activeCat][idx] = val.trim();
        badge.textContent = val.trim().length + ' zn.';
        badge.classList.toggle('warn', val.trim().length > meta.maxHint);
        renderPixelPreview(val);
        persist();
      });

      const previewBtn = document.createElement('button');
      previewBtn.type = 'button';
      previewBtn.className = 'icon-btn';
      previewBtn.textContent = '👁';
      previewBtn.title = 'Zobrazit v pixelovém náhledu';
      previewBtn.addEventListener('click', function () {
        renderPixelPreview(input.value);
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'icon-btn del';
      delBtn.textContent = '✕';
      delBtn.title = 'Smazat hlášku';
      delBtn.addEventListener('click', function () {
        if (quotes[activeCat].length <= 1) {
          showToast('V kategorii musí zůstat alespoň 1 hláška.');
          return;
        }
        quotes[activeCat].splice(idx, 1);
        persist();
        renderAll();
      });

      row.appendChild(idxEl);
      row.appendChild(input);
      row.appendChild(badge);
      row.appendChild(previewBtn);
      row.appendChild(delBtn);
      quotesListEl.appendChild(row);
    });

    bulkTextarea.value = list.join('\n');
    renderPixelPreview(list[0] || '');
  }

  function renderAll() {
    renderCategoryList();
    renderQuotesList();
  }

  // --- Export Complete Drop-In quotes.js ---
  function buildDropInQuotesJs() {
    const cleanQuotes = Q.normalizeQuotes(quotes);
    const quotesJson = JSON.stringify(cleanQuotes, null, 2)
      .split('\n')
      .map(function (line, i) { return i === 0 ? line : '  ' + line; })
      .join('\n');

    const metaJson = JSON.stringify(Q.CATEGORY_META, null, 2)
      .split('\n')
      .map(function (line, i) { return i === 0 ? line : '  ' + line; })
      .join('\n');

    return (
      '/**\n' +
      ' * AWWLANCHE — Randomized Game Quotes Engine (No-Repeat Shuffle Bag)\n' +
      ' * Exported from AWWLANCHE Quote Editor (drop-in replacement for quotes.js).\n' +
      ' */\n' +
      '(function (global) {\n' +
      "  'use strict';\n\n" +
      "  const STORAGE_KEY = 'awwlanche_custom_quotes_v1';\n\n" +
      '  const CATEGORY_META = ' + metaJson + ';\n\n' +
      '  const DEFAULT_QUOTES = ' + quotesJson + ';\n\n' +
      '  const cloneQuotes = ' + Q.cloneQuotes.toString() + ';\n' +
      '  const normalizeQuotes = ' + Q.normalizeQuotes.toString() + ';\n' +
      '  const loadQuotes = ' + Q.loadQuotes.toString() + ';\n' +
      '  const saveQuotes = ' + Q.saveQuotes.toString() + ';\n' +
      '  const resetSavedQuotes = ' + Q.resetSavedQuotes.toString() + ';\n\n' +
      '  let activeBank = loadQuotes();\n' +
      '  const shuffleBags = {};\n' +
      '  const lastPicked = {};\n\n' +
      '  function reload() {\n' +
      '    activeBank = loadQuotes();\n' +
      '    Object.keys(shuffleBags).forEach(function (k) { delete shuffleBags[k]; });\n' +
      '  }\n\n' +
      '  function shuffleArray(arr) {\n' +
      '    const copy = arr.slice();\n' +
      '    for (let i = copy.length - 1; i > 0; i--) {\n' +
      '      const j = Math.floor(Math.random() * (i + 1));\n' +
      '      const tmp = copy[i]; copy[i] = copy[j]; copy[j] = tmp;\n' +
      '    }\n' +
      '    return copy;\n' +
      '  }\n\n' +
      '  function pick(category, fallback) {\n' +
      '    const list = activeBank[category] || DEFAULT_QUOTES[category];\n' +
      "    if (!list || list.length === 0) return fallback || '';\n" +
      '    if (list.length === 1) return list[0];\n' +
      '    let bag = shuffleBags[category];\n' +
      '    if (!bag || bag.length === 0) {\n' +
      '      bag = shuffleArray(list);\n' +
      '      if (lastPicked[category] && bag[bag.length - 1] === lastPicked[category]) {\n' +
      '        const swapIdx = Math.floor(Math.random() * (bag.length - 1));\n' +
      '        const tmp = bag[bag.length - 1]; bag[bag.length - 1] = bag[swapIdx]; bag[swapIdx] = tmp;\n' +
      '      }\n' +
      '      shuffleBags[category] = bag;\n' +
      '    }\n' +
      '    const chosen = bag.pop();\n' +
      '    lastPicked[category] = chosen;\n' +
      '    return chosen;\n' +
      '  }\n\n' +
      '  global.Quotes = {\n' +
      '    STORAGE_KEY, CATEGORY_META, DEFAULT_QUOTES,\n' +
      '    cloneQuotes, normalizeQuotes, loadQuotes, saveQuotes, resetSavedQuotes, reload, pick\n' +
      '  };\n' +
      '})(window);\n'
    );
  }

  // --- Wire Events ---
  addFormEl.addEventListener('submit', function (e) {
    e.preventDefault();
    const val = inputNewQuote.value.trim().toUpperCase();
    if (!val) return;
    quotes[activeCat].push(val);
    inputNewQuote.value = '';
    persist();
    renderQuotesList();
    renderPixelPreview(val);
    showToast('Hláška přidána!');
  });

  btnModeToggle.addEventListener('click', function () {
    bulkMode = !bulkMode;
    listModeEl.classList.toggle('hidden', bulkMode);
    bulkModeEl.classList.toggle('hidden', !bulkMode);
    btnModeToggle.textContent = bulkMode ? '📋 Režim seznamu' : '📝 Hromadná úprava';
    if (!bulkMode) {
      renderQuotesList();
    } else {
      bulkTextarea.value = (quotes[activeCat] || []).join('\n');
    }
  });

  bulkTextarea.addEventListener('input', function () {
    const lines = bulkTextarea.value
      .split(/\r?\n/)
      .map(function (s) { return s.trim().toUpperCase(); })
      .filter(function (s) { return s.length > 0; });
    if (lines.length > 0) {
      quotes[activeCat] = lines;
      persist();
      renderPixelPreview(lines[lines.length - 1]);
    }
  });

  document.getElementById('btn-roll-preview').addEventListener('click', function () {
    const rolled = Q.pick(activeCat);
    renderPixelPreview(rolled);
  });

  document.getElementById('btn-reset-cat').addEventListener('click', function () {
    quotes[activeCat] = Q.DEFAULT_QUOTES[activeCat].slice();
    persist();
    renderAll();
    showToast('Kategorie obnovena do výchozího stavu.');
  });

  document.getElementById('btn-reset-all').addEventListener('click', function () {
    if (!confirm('Obnovit VŠECHNY kategorie hlášek na výchozí texty?')) return;
    quotes = Q.resetSavedQuotes();
    Q.reload();
    renderAll();
    saveStatusEl.textContent = 'Výchozí hlášky obnoveny';
    showToast('Všechny hlášky obnoveny.');
  });

  document.getElementById('btn-copy-js').addEventListener('click', function () {
    const text = 'const DEFAULT_QUOTES = ' + JSON.stringify(Q.normalizeQuotes(quotes), null, 2) + ';';
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        showToast('JS objekt hlášek zkopírován!');
      }).catch(function () {
        showToast('Použij tlačítko Stáhnout quotes.js.');
      });
    } else {
      showToast('Použij tlačítko Stáhnout quotes.js.');
    }
  });

  document.getElementById('btn-download-js').addEventListener('click', function () {
    const src = buildDropInQuotesJs();
    const blob = new Blob([src], { type: 'application/javascript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'quotes.js';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Soubor quotes.js stažen!');
  });

  // Boot editor
  renderAll();
})(window);
