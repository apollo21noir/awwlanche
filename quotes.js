/**
 * AWWLANCHE — Randomized Game Quotes Engine (No-Repeat Shuffle Bag)
 * Exported from AWWLANCHE Quote Editor (drop-in replacement for quotes.js).
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'awwlanche_custom_quotes_v1';

  const CATEGORY_META = [
    {
      "id": "crashTree",
      "title": "Náraz do stromu",
      "desc": "Zobrazí se na Game Over po nárazu do borovice.",
      "maxHint": 28
    },
    {
      "id": "crashRock",
      "title": "Náraz do skály",
      "desc": "Zobrazí se na Game Over po nárazu do kamene.",
      "maxHint": 28
    },
    {
      "id": "crashHead",
      "title": "Pád na hlavu",
      "desc": "Nedotočené salto a pád hlavou napřed.",
      "maxHint": 28
    },
    {
      "id": "crashGrab",
      "title": "Nepuštěný grab",
      "desc": "Dopad se stále drženou šipkou (grabem).",
      "maxHint": 28
    },
    {
      "id": "crashAvalanche",
      "title": "Smetla tě lavina",
      "desc": "Když tě zleva dožene sněhová bouře.",
      "maxHint": 28
    },
    {
      "id": "graze",
      "title": "Zavadění o překážku",
      "desc": "Krátká hláška při škrtnutí vršku stromu/skály.",
      "maxHint": 20
    },
    {
      "id": "roughLand",
      "title": "Těsný / pozdní dopad",
      "desc": "Hláška při nepovedeném dopadu na hraně.",
      "maxHint": 20
    },
    {
      "id": "comboHype",
      "title": "Úspěch v kombu (X2+)",
      "desc": "Hype hláška při zřetězení čerstvých komb.",
      "maxHint": 22
    },
    {
      "id": "staleTrick",
      "title": "Opakovaný trik",
      "desc": "Popichování, když hráč spamuje stejný trik.",
      "maxHint": 20
    },
    {
      "id": "superJump",
      "title": "Super skok na rampě",
      "desc": "Hláška při odrazu ze skokánku.",
      "maxHint": 20
    },
    {
      "id": "energyBoost",
      "title": "Půllitr piva (boost)",
      "desc": "Hláška po sebrání půllitru piva ve vzduchu.",
      "maxHint": 20
    },
    {
      "id": "skierHit",
      "title": "Srážka s lyžařem",
      "desc": "Čelní srážka s lyžařem (zpomalí jako těsný dopad).",
      "maxHint": 22
    },
    {
      "id": "skierTap",
      "title": "Ťuknutí o lyžaře (boost)",
      "desc": "Když o lyžaře jen ťukneš a zrychlí tě to.",
      "maxHint": 20
    }
  ];

  const DEFAULT_QUOTES = {
    "crashTree": [
      "BUM ROVNOU DO PUSY!",
      "STROM 1 : TY 0!",
      "KÁMO, TO BYL SMRK!",
      "KŮROVEC JE SUROVEC!",
      "POJIŠTĚNÍ JSI MĚL?"
    ],
    "crashRock": [
      "PĚKNĚ NA SCHUMACHERA!",
      "KÁMEN ÚRAZU!",
      "60 ÉČEK ZA SERVIS!",
      "GEOLOGICKÝ PRŮZKUM UKONČEN!",
      "ROCK AND HOSPITAL!",
      "TOMU KAMENI JSEM ZACHRÁNIL ŽIVOT!"
    ],
    "crashHead": [
      "ZLOMSIVAZ!",
      "DOKOLEČKA DOKOLA, ZEMĚ VOLÁ DEBILA!",
      "PUNK IS DEAD!",
      "HOMERŮV SPINÁLNÍ VÁLEC NEEDED!",
      "GRACEFUL JAK BOHDALKA!"
    ],
    "crashGrab": [
      "PRSTY V HAJZLU!",
      "TO PRKNO MUSÍŠ I PUSTIT!",
      "PUSŤ TO PRKNO, MAGORE!",
      "FURT TOLIK EGA A TAK MÁLO ČASU!",
      "TROCHU DOBRÝ, TROCHU NAHOVNO!"
    ],
    "crashAvalanche": [
      "SEŠ POMALEJ JAK LYŽAŘ!",
      "ŠKODA, ŽE NEJEDEŠ RYCHLE!",
      "RYCHLEJŠÍ JE I TVOJE BÁBA!",
      "TOMUHLE SES MĚL VYHNOUT!",
      "CRYSTAL MAIDEN!",
      "MRAZIVÝ SMUTEK HLADOVÍ!"
    ],
    "graze": [
      "TĚSNĚ VEDLE!",
      "BACHA NA CHYBU!",
      "FUUU, PAK SI SKOČ NA WILLIEHO!",
      "TRÍČEK NEBO ŠTĚSTÍČKO?",
      "BOŽE, HOĎ TAM TU SŮL NA NĚKOHO!"
    ],
    "roughLand": [
      "TOS NECHTĚL, ALE UZNÁM TO!",
      "SKETCHY!",
      "KOLENO V HAJZLU!",
      "NEBREČ, TO PŘEŽIJEŠ!",
      "PŘEŽILS TO JEN OMYLEM!",
      "ZEJTRA BUDEŠ KULHAT!",
      "VEČER TO VEM DO SERVISU!"
    ],
    "comboHype": [
      "STŘÍKEEEEJ!",
      "WICKED SICK!",
      "SNOW IS ON FIRE!",
      "NEHORÁZNEJ DIKTÁT!",
      "HODNĚ VYSOKO MÍŘÍŠ!",
      "UNSTOPPABLE!",
      "ROZDÁVÁŠ JAK LADY DEE!",
      "ZA KRÁLE LICHŮ!",
      "ZEJTRA VOLÁ REDBULL!"
    ],
    "staleTrick": [
      "NUDA JAK ULICE!",
      "NEBUĎ JAK PRKNO!",
      "UMÍŠ MÍŇ TRICKŮ NEŽ JÁ!",
      "MAČKEJ JINÝ TLAČÍKA!",
      "SEŠ NUDNEJ? FATE? JSI TO TY?"
    ],
    "superJump": [
      "LETÍŠ JAK MAGOR!",
      "FULL SEND!",
      "TAK TO JE MOC!",
      "SEJMI LYŽAŘE!",
      "2 SEKUNDY SLÁVY!",
      "VYSOKO MÍŘÍŠ!"
    ],
    "energyBoost": [
      "PIVO, PIVKO, PIVÍČKO, PIVO!",
      "PLNEJ KOTEL!",
      "JEDINĚ BUDVAR!",
      "PER TO DO MĚ, AŤ JE PO MĚ!",
      "PIŠ TO NA PEJPA!"
    ],
    "skierHit": [
      "TADY VIDIM VELKÝ ŠPATNÝ!",
      "ZA TO MOHL LYŽAŘ!",
      "FUJ, LAŽAŘ!",
      "HRANOLKÁŘ TĚ SEJMUL!",
      "KLASICKEJ LYŽAŘ!",
      "JEŠTĚŽE SE NIKOMU NIC NESTALO!"
    ],
    "skierTap": [
      "TADY MÁŠ TY SVÝ PROCENTA!",
      "JE TO REBEL!",
      "KONČNĚ BYL K NĚČEMU!",
      "BĚDA, JAK MAM ŠKRÁBLÝ PRKNO!",
      "LYŽAŘ--"
    ]
  };

  const cloneQuotes = function cloneQuotes(obj) {
    const out = {};
    Object.keys(obj).forEach(function (k) {
      out[k] = Array.isArray(obj[k]) ? obj[k].slice() : [];
    });
    return out;
  };
  const normalizeQuotes = function normalizeQuotes(raw) {
    const out = cloneQuotes(DEFAULT_QUOTES);
    if (!raw || typeof raw !== 'object') return out;
    Object.keys(DEFAULT_QUOTES).forEach(function (k) {
      if (Array.isArray(raw[k])) {
        const cleaned = raw[k]
          .map(function (s) { return String(s).trim(); })
          .filter(function (s) { return s.length > 0; });
        if (cleaned.length > 0) {
          out[k] = cleaned;
        }
      }
    });
    return out;
  };
  const loadQuotes = function loadQuotes() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return cloneQuotes(DEFAULT_QUOTES);
      return normalizeQuotes(JSON.parse(raw));
    } catch (_) {
      return cloneQuotes(DEFAULT_QUOTES);
    }
  };
  const saveQuotes = function saveQuotes(quotesObj) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(quotesObj));
      return true;
    } catch (_) {
      return false;
    }
  };
  const resetSavedQuotes = function resetSavedQuotes() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (_) {}
    return cloneQuotes(DEFAULT_QUOTES);
  };

  let activeBank = loadQuotes();
  const shuffleBags = {};
  const lastPicked = {};

  function reload() {
    activeBank = loadQuotes();
    Object.keys(shuffleBags).forEach(function (k) { delete shuffleBags[k]; });
  }

  function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i]; copy[i] = copy[j]; copy[j] = tmp;
    }
    return copy;
  }

  function pick(category, fallback) {
    const list = activeBank[category] || DEFAULT_QUOTES[category];
    if (!list || list.length === 0) return fallback || '';
    if (list.length === 1) return list[0];
    let bag = shuffleBags[category];
    if (!bag || bag.length === 0) {
      bag = shuffleArray(list);
      if (lastPicked[category] && bag[bag.length - 1] === lastPicked[category]) {
        const swapIdx = Math.floor(Math.random() * (bag.length - 1));
        const tmp = bag[bag.length - 1]; bag[bag.length - 1] = bag[swapIdx]; bag[swapIdx] = tmp;
      }
      shuffleBags[category] = bag;
    }
    const chosen = bag.pop();
    lastPicked[category] = chosen;
    return chosen;
  }

  global.Quotes = {
    STORAGE_KEY, CATEGORY_META, DEFAULT_QUOTES,
    cloneQuotes, normalizeQuotes, loadQuotes, saveQuotes, resetSavedQuotes, reload, pick
  };
})(window);
