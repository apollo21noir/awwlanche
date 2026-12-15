/**
 * AWWLANCHE — Online Top 10 Leaderboard (Firebase Cloud Firestore Modular SDK)
 * Uses official Firebase v11 Modular Web SDK via CDN with graceful offline fallback.
 */
(function (global) {
  'use strict';

  const FIREBASE_CONFIG = {
    projectId: 'awwlanche-game',
    appId: '1:977108260737:web:ac2de77d7ecc4af1bb3a80',
    storageBucket: 'awwlanche-game.firebasestorage.app',
    apiKey: 'AIzaSyB5giSjz3Epk4li-ZvWdR8gEFMFfpK8fEk',
    authDomain: 'awwlanche-game.firebaseapp.com',
    messagingSenderId: '977108260737'
  };

  const COLLECTION_NAME = 'leaderboard';
  const NAME_STORAGE_KEY = 'awwlanche_player_name_v1';
  const LOCAL_FALLBACK_KEY = 'awwlanche_local_leaderboard_v1';

  let sdkPromise = null;
  let firestoreApi = null;
  let db = null;
  let isOnline = false;

  function loadSavedName() {
    try {
      return (localStorage.getItem(NAME_STORAGE_KEY) || '').trim().slice(0, 16);
    } catch (_) {
      return '';
    }
  }

  function savePlayerName(name) {
    try {
      localStorage.setItem(NAME_STORAGE_KEY, sanitizeName(name));
    } catch (_) {}
  }

  function sanitizeName(raw) {
    return String(raw || '')
      .replace(/[\r\n\t]+/g, ' ')
      .replace(/[^0-9A-Za-zÁČĎÉĚÍŇÓŘŠŤÚŮÝŽáčďéěíňóřšťúůýž _.\-!]/g, '')
      .trim()
      .slice(0, 16);
  }

  function loadLocalEntries() {
    try {
      const raw = localStorage.getItem(LOCAL_FALLBACK_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function saveLocalEntry(entry) {
    try {
      const list = loadLocalEntries();
      list.push(entry);
      list.sort(function (a, b) { return b.score - a.score; });
      localStorage.setItem(LOCAL_FALLBACK_KEY, JSON.stringify(list.slice(0, 20)));
    } catch (_) {}
  }

  async function initFirebase() {
    if (db && firestoreApi) return true;
    if (sdkPromise) return sdkPromise;

    sdkPromise = (async function () {
      try {
        const appMod = await import('https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js');
        const fsMod = await import('https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js');

        const app = appMod.initializeApp(FIREBASE_CONFIG);
        db = fsMod.getFirestore(app);
        firestoreApi = fsMod;
        isOnline = true;
        return true;
      } catch (err) {
        console.warn('[AWWLANCHE Leaderboard] Offline fallback active:', err);
        isOnline = false;
        return false;
      }
    })();

    return sdkPromise;
  }

  /**
   * Fetches Top N scores from Cloud Firestore (falls back to local storage if offline).
   */
  async function fetchTop(count) {
    const maxItems = Math.max(1, Math.min(50, count || 10));
    const ok = await initFirebase();

    if (ok && db && firestoreApi) {
      try {
        const q = firestoreApi.query(
          firestoreApi.collection(db, COLLECTION_NAME),
          firestoreApi.orderBy('score', 'desc'),
          firestoreApi.limit(maxItems)
        );
        const snap = await firestoreApi.getDocs(q);
        const rows = [];
        snap.forEach(function (docSnap) {
          const d = docSnap.data();
          rows.push({
            id: docSnap.id,
            name: String(d.name || 'JEZDEC'),
            score: Math.floor(Number(d.score) || 0),
            distance: Math.floor(Number(d.distance) || 0),
            flips: Math.floor(Number(d.flips) || 0),
            grabs: Math.floor(Number(d.grabs) || 0),
            maxCombo: Math.floor(Number(d.maxCombo) || 1)
          });
        });
        isOnline = true;
        return { online: true, entries: rows };
      } catch (err) {
        console.warn('[AWWLANCHE Leaderboard] Firestore read failed:', err);
        isOnline = false;
      }
    }

    const local = loadLocalEntries().slice(0, maxItems);
    return { online: false, entries: local };
  }

  /**
   * Submits a run to Cloud Firestore (strictly matching firestore.rules schema).
   */
  async function submitScore(payload) {
    const cleanName = sanitizeName(payload.name);
    if (!cleanName) {
      throw new Error('Zadej prosím přezdívku (1–16 znaků).');
    }

    const score = Math.max(1, Math.min(999999, Math.floor(Number(payload.score) || 0)));
    const distance = Math.max(0, Math.min(250000, Math.floor(Number(payload.distance) || 0)));
    const flips = Math.max(0, Math.min(5000, Math.floor(Number(payload.flips) || 0)));
    const grabs = Math.max(0, Math.min(5000, Math.floor(Number(payload.grabs) || 0)));
    const maxCombo = Math.max(1, Math.min(10, Math.floor(Number(payload.maxCombo) || 1)));

    savePlayerName(cleanName);

    const localRecord = {
      id: 'local_' + Date.now(),
      name: cleanName,
      score: score,
      distance: distance,
      flips: flips,
      grabs: grabs,
      maxCombo: maxCombo
    };

    const ok = await initFirebase();
    if (ok && db && firestoreApi) {
      try {
        const docRef = await firestoreApi.addDoc(
          firestoreApi.collection(db, COLLECTION_NAME),
          {
            name: cleanName,
            score: score,
            distance: distance,
            flips: flips,
            grabs: grabs,
            maxCombo: maxCombo,
            createdAt: firestoreApi.serverTimestamp()
          }
        );
        localRecord.id = docRef.id;
        saveLocalEntry(localRecord);
        return { online: true, id: docRef.id, entry: localRecord };
      } catch (err) {
        console.warn('[AWWLANCHE Leaderboard] Firestore write failed:', err);
        saveLocalEntry(localRecord);
        return { online: false, id: localRecord.id, entry: localRecord, error: err };
      }
    }

    saveLocalEntry(localRecord);
    return { online: false, id: localRecord.id, entry: localRecord };
  }

  // --- UI Controller for Game Over Submit Bar & Top 10 Modal ---
  let uiBound = false;
  let modalOpen = false;
  let lastSubmittedId = null;
  let currentRunStats = null;
  let alreadySubmittedRun = false;

  const ui = {};

  function bindUI() {
    if (uiBound) return;
    ui.submitBar = document.getElementById('lb-submit-bar');
    ui.nameInput = document.getElementById('lb-name-input');
    ui.submitBtn = document.getElementById('lb-submit-btn');
    ui.openBtn = document.getElementById('lb-open-btn');
    ui.submitMsg = document.getElementById('lb-submit-msg');

    ui.modal = document.getElementById('lb-modal');
    ui.closeBtn = document.getElementById('lb-close-btn');
    ui.refreshBtn = document.getElementById('lb-refresh-btn');
    ui.statusBadge = document.getElementById('lb-status-badge');
    ui.tableBody = document.getElementById('lb-table-body');

    if (!ui.modal || !ui.submitBar) return;
    uiBound = true;

    ui.nameInput.value = loadSavedName();

    ui.submitBtn.addEventListener('click', handleSubmitClick);
    ui.nameInput.addEventListener('keydown', function (e) {
      e.stopPropagation();
      if (e.key === 'Enter') {
        e.preventDefault();
        handleSubmitClick();
      }
    });
    ui.nameInput.addEventListener('keyup', function (e) { e.stopPropagation(); });

    ui.openBtn.addEventListener('click', function () {
      openModal();
    });
    ui.closeBtn.addEventListener('click', closeModal);
    ui.refreshBtn.addEventListener('click', refreshModalList);

    ui.modal.addEventListener('click', function (e) {
      if (e.target === ui.modal) closeModal();
    });

    global.addEventListener('resize', positionSubmitBar);
    global.addEventListener('orientationchange', positionSubmitBar);

    global.addEventListener('keydown', function (e) {
      if (modalOpen && e.key === 'Escape') {
        e.preventDefault();
        closeModal();
      }
    });
  }

  /**
   * Aligns the leaderboard submit panel directly underneath the canvas Game Over stats frame
   * (virtual coordinates x=52..268, y=126..151 inside the 320x180 playfield).
   */
  function positionSubmitBar() {
    if (!ui.submitBar || ui.submitBar.classList.contains('hidden')) return;
    const canvas = document.getElementById('game');
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const canvasAspect = 320 / 180;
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

    const scale = renderW / 320;
    const boxLeft = rect.left + offsetX + 52 * scale;
    const boxTop = rect.top + offsetY + 125 * scale;
    const boxWidth = 216 * scale;

    ui.submitBar.style.left = Math.round(boxLeft) + 'px';
    ui.submitBar.style.top = Math.round(boxTop) + 'px';
    ui.submitBar.style.width = Math.round(boxWidth) + 'px';
    ui.submitBar.style.setProperty('--px', Math.max(1.5, scale).toFixed(2) + 'px');
  }

  async function handleSubmitClick() {
    if (!currentRunStats || alreadySubmittedRun) return;
    const rawName = ui.nameInput.value;
    const clean = sanitizeName(rawName);
    if (!clean) {
      ui.submitMsg.textContent = 'ZADEJ PŘEZDÍVKU!';
      ui.submitMsg.className = 'lb-msg error';
      ui.nameInput.focus();
      return;
    }

    ui.submitBtn.disabled = true;
    ui.submitBtn.textContent = 'UKLÁDÁM…';
    ui.submitMsg.textContent = '';
    ui.submitMsg.className = 'lb-msg hidden';

    try {
      const res = await submitScore({
        name: clean,
        score: currentRunStats.score,
        distance: currentRunStats.distance,
        flips: currentRunStats.flips,
        grabs: currentRunStats.grabs,
        maxCombo: currentRunStats.maxCombo
      });
      alreadySubmittedRun = true;
      lastSubmittedId = res.id;
      ui.submitBtn.textContent = '✓ ULOŽENO';
      ui.submitMsg.textContent = res.online ? 'ZAPSÁNO DO ONLINE TOP 10!' : 'ULOŽENO LOKÁLNĚ (OFFLINE)';
      ui.submitMsg.className = 'lb-msg ok';
      await openModal();
    } catch (err) {
      ui.submitBtn.disabled = false;
      ui.submitBtn.textContent = 'ULOŽIT';
      ui.submitMsg.textContent = err.message || 'CHYBA PŘI UKLÁDÁNÍ';
      ui.submitMsg.className = 'lb-msg error';
    }
  }

  function showGameOverSubmit(stats) {
    bindUI();
    if (!ui.submitBar) return;
    currentRunStats = stats;
    alreadySubmittedRun = false;
    ui.submitBtn.disabled = false;
    ui.submitBtn.textContent = 'ULOŽIT';
    ui.submitMsg.textContent = '';
    ui.submitMsg.className = 'lb-msg hidden';
    if (!ui.nameInput.value) {
      ui.nameInput.value = loadSavedName();
    }
    ui.submitBar.classList.remove('hidden');
    positionSubmitBar();
  }

  function hideGameOverSubmit() {
    bindUI();
    if (!ui.submitBar) return;
    ui.submitBar.classList.add('hidden');
    if (ui.nameInput && document.activeElement === ui.nameInput) {
      ui.nameInput.blur();
    }
  }

  async function openModal() {
    bindUI();
    if (!ui.modal) return;
    modalOpen = true;
    ui.modal.classList.remove('hidden');
    await refreshModalList();
  }

  function closeModal() {
    bindUI();
    if (!ui.modal) return;
    modalOpen = false;
    ui.modal.classList.add('hidden');
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  async function refreshModalList() {
    if (!ui.tableBody) return;
    ui.statusBadge.textContent = 'NAČÍTÁM…';
    ui.statusBadge.className = 'lb-badge';
    ui.tableBody.innerHTML = '<tr><td colspan="5" class="lb-empty">Načítám nejlepší sjezdy…</td></tr>';

    const res = await fetchTop(10);
    ui.statusBadge.textContent = res.online ? 'ONLINE (FIREBASE)' : 'OFFLINE (LOKÁLNÍ)';
    ui.statusBadge.className = 'lb-badge ' + (res.online ? 'online' : 'offline');

    if (!res.entries || res.entries.length === 0) {
      ui.tableBody.innerHTML = '<tr><td colspan="5" class="lb-empty">Zatím žádná skóre — buď první na svahu!</td></tr>';
      return;
    }

    ui.tableBody.innerHTML = res.entries.map(function (row, idx) {
      const rank = idx + 1;
      const medal = rank === 1 ? '🥇' : (rank === 2 ? '🥈' : (rank === 3 ? '🥉' : String(rank) + '.'));
      const isHighlight = lastSubmittedId && row.id === lastSubmittedId;
      return (
        '<tr class="' + (isHighlight ? 'lb-me' : '') + '">' +
        '<td class="col-rank">' + medal + '</td>' +
        '<td class="col-name">' + escapeHtml(row.name) + '</td>' +
        '<td class="col-score">' + row.score + '</td>' +
        '<td class="col-dist">' + row.distance + ' m</td>' +
        '<td class="col-combo">X' + row.maxCombo + '</td>' +
        '</tr>'
      );
    }).join('');
  }

  function isOverlayBlockingInput() {
    if (modalOpen) return true;
    if (ui.nameInput && document.activeElement === ui.nameInput) return true;
    return false;
  }

  // Kick off background SDK warm-up cleanly
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindUI);
  } else {
    bindUI();
  }

  global.Leaderboard = {
    initFirebase,
    fetchTop,
    submitScore,
    showGameOverSubmit,
    hideGameOverSubmit,
    openModal,
    closeModal,
    isOverlayBlockingInput
  };
})(window);
