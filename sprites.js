/**
 * Pixel art sprites defined directly as 2D character matrices in JavaScript.
 * Each matrix is baked once into a 1:1 native offscreen canvas with zero smoothing
 * for crisp 60+ FPS rendering on the 320x180 playfield.
 */
(function (global) {
  'use strict';

  const PALETTE = {
    '.': null,
    // Outline / dark
    'k': '#121826',
    'K': '#232e42',
    // Snow & ice
    'w': '#ffffff',
    's': '#cfe6f7',
    'i': '#8db9dc',
    // Rider outfit
    'o': '#ff6b2b', // jacket highlight
    'O': '#d9451c', // jacket shade
    'r': '#ff2e4c', // red scarf bright
    'R': '#b81d38', // red scarf shade
    'b': '#274372', // pants
    'B': '#1a2d4f', // pants shade
    'p': '#f7c9a6', // face skin
    'c': '#4ef2ff', // goggles / cyan glow
    'C': '#18a8c7', // cyan shade
    'l': '#a8ff3e', // snowboard neon lime
    'L': '#58b824', // snowboard shade
    // Pine trees
    '1': '#12382b', // deepest pine shadow
    '2': '#1e5c42', // mid pine green
    '3': '#33855c', // bright pine needles
    // Wood / trunks
    't': '#75442b', // wood light
    'T': '#4a2819', // wood dark
    // Rocks
    'd': '#313d4f', // dark rock
    'm': '#52627a', // mid rock
    'g': '#7a8ca6', // light rock
    // Gold coin
    'y': '#ffe761', // gold bright
    'Y': '#f5a623', // gold mid
    'u': '#b86812', // gold dark
    // Energy can
    'e': '#2ce8f5', // electric cyan
    'E': '#0095e9', // deep electric blue
    'a': '#cbd7e6', // aluminum
    'A': '#7d8fa3', // aluminum shade
    // UI
    'v': '#ff4d6d'  // red cross / mute
  };

  const MATRICES = {
    // Snowboarder riding (frame 1: scarf up)
    riderRide1: [
      '......kkkk......',
      '.....kKKKKk.....',
      '.....kppcck.....',
      '.rrr.kppppk.....',
      'rRRrkkkooOk.....',
      '....kkoooOok....',
      '.....koOOoOk....',
      '.....koOOok.....',
      '......kbbk......',
      '.....kbbBbk.....',
      '....kbb..bbk....',
      '....kBk..kBk....',
      '..kkkkkkkkkkkk..',
      '.klLLLLLLLLLLlk.',
      '..kkkkkkkkkkkk..',
      '................'
    ],

    // Snowboarder riding (frame 2: scarf wave)
    riderRide2: [
      '......kkkk......',
      '.....kKKKKk.....',
      '.....kppcck.....',
      '.....kppppk.....',
      'rrrkkkoooOk.....',
      '.RRrkkoooOok....',
      '.....koOOoOk....',
      '.....koOOok.....',
      '......kbbk......',
      '.....kbbBbk.....',
      '....kbb..bbk....',
      '....kBk..kBk....',
      '..kkkkkkkkkkkk..',
      '.klLLLLLLLLLLlk.',
      '..kkkkkkkkkkkk..',
      '................'
    ],

    // Snowboarder airborne ollie / grab pose
    riderJump: [
      '.....kkkk.......',
      '....kKKKKk......',
      '....kppcck......',
      'rr..kppppk......',
      '.RRkkoooOkk.....',
      '...kkoooOokk....',
      '....koOOok.k....',
      '....kbbbbk......',
      '...kbbkbbk......',
      '...kBkkBkk......',
      '..kkkkkkkkkk....',
      '.klLLLLLLLLlk...',
      '..kkkkkkkkkk....',
      '................',
      '................',
      '................'
    ],

    // Snowboarder tucked for backflip spin
    riderSpin: [
      '....kkkk......',
      '...kKKKKk.....',
      '..kKppcck.....',
      '.rkkoooOk.....',
      'rRkkoOOOk.....',
      '...kbbBbk.....',
      '..kbbkbbk.....',
      '..kBkkBkk.....',
      '.kkkkkkkkkk...',
      'klLLLLLLLLlk..',
      '.kkkkkkkkkk...',
      '..............'
    ],

    // Grab UP: Indy Grab (compact crouch, hand reaching down to center of board)
    riderGrabIndy: [
      '.....kkkk.......',
      '....kKKKKk......',
      '....kppcck......',
      'rrr.kppppk......',
      '.RRkkoooOk......',
      '...kkoOOokk.....',
      '...kbbkOokk.....',
      '..kbb.kpkbbk....',
      '..kBkkppkkBk....',
      '.kkkkkkkkkkkk...',
      'klLLLLppLLLLlk..',
      '.kkkkkkkkkkkk...',
      '................',
      '................'
    ],

    // Grab DOWN: Method Grab (iconic tweaked-out arch, board kicked up behind, free arm out)
    riderGrabMethod: [
      '......kkkk......',
      '.....kKKKKk..kk.',
      '..rr.kppcck.klk.',
      '.rRRkkoooOk.kLk.',
      '...kkoooOokkLlk.',
      '....koOOokpkLk..',
      '....kbbbbkppk...',
      '...kbbBbbkLk....',
      '..kBk..kBklk....',
      '..kk....kkk.....',
      '................',
      '................',
      '................',
      '................'
    ],

    // Grab LEFT: Tail Grab (reaching back to tail of angled board, nose kicked high)
    riderGrabTail: [
      '......kkkk..kk..',
      '.....kKKKKkklk..',
      '.....kppcckkLk..',
      '.rr..kppppkkLk..',
      'rRRkkoooOkkLlk..',
      '...kkoOOok.kLk..',
      '..kpkbbBbk.kLk..',
      '.kppkbb.bbkkLk..',
      '.kpkBk..kBklk...',
      '.klLkkkkkkk.....',
      '..kkk...........',
      '................',
      '................',
      '................'
    ],

    // Grab RIGHT: Nose Grab (leaning forward grabbing curved nose of board)
    riderGrabNose: [
      '.......kkkk.....',
      '......kKKKKk....',
      '..rr..kppcck....',
      '.rRRkkoooOkk....',
      '....kkoOOoOkk...',
      '....kbbBbkOokk..',
      '...kbb..bbkppk..',
      '..kBk...kBkkpk..',
      '.kkkkkkkkkkppk..',
      'klLLLLLLLLLllk..',
      '.kkkkkkkkkkkk...',
      '................',
      '................',
      '................'
    ],

    // Diagonal Grab UP+RIGHT: Mute Grab (cross-body front hand grabs toe edge, free arm up)
    riderGrabMute: [
      '.....kkkk...kk..',
      '....kKKKKk.kok..',
      '....kppcckkoOk..',
      'rr..kppppkoOk...',
      '.RRkkoooOOkk....',
      '...kkoOOoOk.....',
      '...kbbkpok......',
      '..kbb.kppkbbk...',
      '..kBkkkppkkBk...',
      '.kkkkkkkkkkkk...',
      'klLLLLLppLLLlk..',
      '.kkkkkkkkkkkk...',
      '................',
      '................'
    ],

    // Diagonal Grab UP+LEFT: Stalefish (reaching back behind heel edge, front arm extended)
    riderGrabStalefish: [
      '..kk...kkkk.....',
      '.kok..kKKKKk....',
      '.kOkk.kppcck....',
      '..kOokppppk.rr..',
      '...kkoooOkkRRr..',
      '....kkoOOok.....',
      '...kpkbbBbk.....',
      '..kppkbb.bbk....',
      '..kppkBk..kBk...',
      '.kkkkkkkkkkkk...',
      'klLLppLLLLLLlk..',
      '.kkkkkkkkkkkk...',
      '................',
      '................'
    ],

    // Diagonal Grab DOWN+RIGHT: Japan Air (knees tucked up high, board pulled behind back)
    riderGrabJapan: [
      '.....kkkk..kkk..',
      '....kKKKKkklLk..',
      '.rr.kppcckkLlk..',
      'rRRkkoooOkkLlk..',
      '...kkoOOokpLk...',
      '....kbbBbkppk...',
      '...kbb..bbkLk...',
      '...kBk...kBkk...',
      '....kk....kk....',
      '................',
      '................',
      '................',
      '................',
      '................'
    ],

    // Diagonal Grab DOWN+LEFT: Roast Beef (deep split squat, hand reaching between legs)
    riderGrabRoastbeef: [
      '.....kkkk.......',
      '....kKKKKk......',
      'rr..kppcck......',
      '.RRkkoooOkk.....',
      '...kkoOOoOkk....',
      '..kbbkOOokbbk...',
      '.kbb.kppk..bbk..',
      '.kBk.kppk..kBk..',
      'kkkkkkkkkkkkkkk.',
      'klLLLLppLLLLLlk.',
      'kkkkkkkkkkkkkkk.',
      '................',
      '................',
      '................'
    ],

    // Tailpress (leaning back over tail, nose lifted high off the snow, 16x16)
    riderTailPress: [
      '....kkkk........',
      '...kKKKKk.......',
      '...kppcck.......',
      'rr.kppppk.......',
      'RRkkkooOk.......',
      '...kkoooOkk.....',
      '...koOOoOkk.....',
      '....kbbBbk...kk.',
      '...kbb..bbk.klk.',
      '...kBk...kBkkLk.',
      '...kBk....kkLlk.',
      '...kBk...kkLlk..',
      '..kkkkkkkLLlk...',
      '.klLLLLLLLkk....',
      '..kkkkkkkk......',
      '................'
    ],

    // Nosepress (leaning forward over nose, tail kicked high into the air, 16x16)
    riderNosePress: [
      '........kkkk....',
      '.......kKKKKk...',
      '..rr...kppcck...',
      '.rRRkkkoooOkk...',
      '....kkoooOOkk...',
      '.....koOOoOk....',
      '.kk...kbbBbk....',
      '.klk.kbb..bbk...',
      '.kLkkBk...kBk...',
      '..kLlkk...kBk...',
      '...kLlkk..kBk...',
      '....kLLkkkkkkk..',
      '.....kkLLLLLLlk.',
      '.......kkkkkkk..',
      '................',
      '................'
    ],

    // Snowboarder wiped out in snow
    riderCrash: [
      '..........kk....',
      '.........klk....',
      '........kLlk....',
      '..kkkk..kLk.....',
      '.kKKKKk.kk......',
      '.kppcckkoOk.....',
      'rrkoooOObbk.....',
      '.kkoOObbbbk.....',
      '..kkkkkkkkkk....',
      '.wwwwwwwwwwww...',
      '................',
      '................'
    ],

    // Downhill Skier obstacle (frame 1: poles forward, 16x16)
    skier1: [
      '......kkkk......',
      '.....kyYYyk.....',
      '.....kppkkK.....',
      '.....kppppk.....',
      '....kkeeeeEk....',
      '...keeewwEEek...',
      '...kEeeeEEeak...',
      '....kEEEEk.ak...',
      '.....kbbk..ak...',
      '....kbbBbk..ak..',
      '....kBk.kBk.ak..',
      '...kBk...kBkk...',
      '.kkkkkkkkkkkkkk.',
      'kyYYYYYYYYYYYYyk',
      '.kkkkkkkkkkkkkk.',
      '................'
    ],

    // Downhill Skier obstacle (frame 2: poles pushing back, 16x16)
    skier2: [
      '......kkkk......',
      '.....kyYYyk.....',
      '.....kppkkK.....',
      '.....kppppk.....',
      '....kkeeeeEk....',
      '...keeewwEEek...',
      '..kaEEeeEEek....',
      '..ka.kEEEEk.....',
      '.ka...kbbk......',
      '.ka..kbbBbk.....',
      'ka...kBk.kBk....',
      'kk..kBk...kBk...',
      '.kkkkkkkkkkkkkk.',
      'kyYYYYYYYYYYYYyk',
      '.kkkkkkkkkkkkkk.',
      '................'
    ],

    // Knocked-down Skier yard-sale wipeout (16x12)
    skierCrash: [
      '..kk........kk..',
      '...kyk....kyk...',
      '....kYk..kYk....',
      '.....kYkkYk.....',
      '..kkkkkEek......',
      '.kyYYykeeEk.....',
      '.kppkkkeEEbbk...',
      '..kkoeeEEbbbk...',
      '...kkkkkkkkkk...',
      '.wwwwwwwwwwwwww.',
      '................',
      '................'
    ],

    // Granny Skier variant (frame 1: poles forward, red babushka + white bun + wooden skis, 16x16)
    granny1: [
      '.....kkkkk......',
      '....krrrrrk.....',
      '...kwkrrpcck....',
      '...kskRppppk....',
      '....kkRRRpk.....',
      '...krRrrRRkk....',
      '...kRRwwRRRak...',
      '....kRRRRk.ak...',
      '...kbbBBbbk.ak..',
      '...kbbBBbbk.ak..',
      '...kBkk.kBk.ak..',
      '...kBk...kBkk...',
      '.kkkkkkkkkkkkkk.',
      'kttTTTTTTTTTTttk',
      '.kkkkkkkkkkkkkk.',
      '................'
    ],

    // Granny Skier variant (frame 2: poles pushing back, 16x16)
    granny2: [
      '.....kkkkk......',
      '....krrrrrk.....',
      '...kwkrrpcck....',
      '...kskRppppk....',
      '....kkRRRpk.....',
      '...krRrrRRkk....',
      '..kaRRwwRRRk....',
      '..ka.kRRRRk.....',
      '.ka.kbbBBbbk....',
      '.ka.kbbBBbbk....',
      'ka..kBkk.kBk....',
      'kk..kBk...kBk...',
      '.kkkkkkkkkkkkkk.',
      'kttTTTTTTTTTTttk',
      '.kkkkkkkkkkkkkk.',
      '................'
    ],

    // Knocked-down Granny Skier wipeout (16x12)
    grannyCrash: [
      '..kk........kk..',
      '...ktk....ktk...',
      '....kTk..kTk....',
      '.....kTkkTk.....',
      '..kkkkkrrk......',
      '.krrrrkRRRk.....',
      '.kwpcckRRbbbk...',
      '..kkRRRbbbbbk...',
      '...kkkkkkkkkk...',
      '.wwwwwwwwwwwwww.',
      '................',
      '................'
    ],

    // Small snowy pine tree (15x20)
    pineSmall: [
      '.......w.......',
      '......www......',
      '.....wwsww.....',
      '.....23322.....',
      '....ww222ww....',
      '...wws333sww...',
      '...223332211...',
      '..ww2222211ww..',
      '.wws3332221sww.',
      '.2233322211111.',
      '..w222221111w..',
      '.wws3322211sww.',
      'wws332221111sww',
      '223322211111111',
      '.1122211111111.',
      '.....ktTk......',
      '.....ktTk......',
      '.....ktTk......',
      '....wwssww.....',
      '...............'
    ],

    // Medium snowy pine tree (19x26)
    pineMedium: [
      '.........w.........',
      '........www........',
      '.......wwsww.......',
      '.......23322.......',
      '......ww332ww......',
      '.....wws332sww.....',
      '.....223322211.....',
      '....ww3322211ww....',
      '...wws3322211sww...',
      '...2233222111111...',
      '....22222111111....',
      '...ww332221111ww...',
      '..wws332221111sww..',
      '..223322211111111..',
      '...2222211111111...',
      '..ww33222111111ww..',
      '.wws33222111111sww.',
      'wws3322211111111sww',
      '2233222111111111111',
      '.11222111111111111.',
      '.......kttTk.......',
      '.......kttTk.......',
      '.......kttTk.......',
      '.......kttTk.......',
      '......wwwswww......',
      '...................'
    ],

    // Tall snowy pine tree (21x32)
    pineTall: [
      '..........w..........',
      '.........www.........',
      '........wwsww........',
      '........23322........',
      '.......ww332ww.......',
      '......wws332sww......',
      '......223322211......',
      '.....ww3322211ww.....',
      '....wws3322211sww....',
      '....2233222111111....',
      '.....22222111111.....',
      '....ww332221111ww....',
      '...wws332221111sww...',
      '...223322211111111...',
      '....2222211111111....',
      '...ww33222111111ww...',
      '..wws33222111111sww..',
      '..22332221111111111..',
      '...222221111111111...',
      '..ww3322211111111ww..',
      '.wws3322211111111sww.',
      '.2233222111111111111.',
      '..22222111111111111..',
      '.ww332221111111111ww.',
      'wws332221111111111sww',
      '223322211111111111111',
      '.1122211111111111111.',
      '........kttTk........',
      '........kttTk........',
      '........kttTk........',
      '........kttTk........',
      '.......wwwswww.......'
    ],

    // Small snowy rock (14x10)
    rockSmall: [
      '....wwwwww....',
      '..wwwwwsswww..',
      '.wwssggggssww.',
      '.kggggmmmdddk.',
      'kgggmmmmdddddk',
      'kggmmmmddddddk',
      'kmmmmddddddddk',
      'kmmddddddddddk',
      '.kkkkkkkkkkkk.',
      '..............'
    ],

    // Large jagged snowy rock (20x14)
    rockLarge: [
      '.......wwwww........',
      '.....wwwwswwww......',
      '....wwwssggssww.....',
      '...wwssggggmmssww...',
      '..wwsggggmmmmddsww..',
      '..kggggmmmmddddmdk..',
      '.kggggmmmmddddddmdk.',
      '.kgggmmmmdddddddddk.',
      'kgggmmmmdddddddddddk',
      'kggmmmmddddddddddddk',
      'kmmmmmdddddddddddddk',
      'kmmmdddddddddddddddk',
      '.kkkkkkkkkkkkkkkkkk.',
      '....................'
    ],

    // Snow/wood kicker ramp (26x13) - rises gently from left to right
    ramp: [
      '......................wwww',
      '....................wwwwss',
      '..................wwwwssii',
      '................wwwwssiiTk',
      '..............wwwwssiiTttk',
      '............wwwwssiiTttork',
      '..........wwwwssiiTttorrrk',
      '........wwwwssiiTttorrrTTk',
      '......wwwwssiiTttorrrTTttk',
      '....wwwwssiiTttorrrTTttttk',
      '..wwwwssiiTttorrrTTttttTTk',
      'wwwwssiiTttorrrTTttttTTttk',
      'kkkkkkkkkkkkkkkkkkkkkkkkkk'
    ],

    // Spinning gold coin (4 frames, 9x9)
    coin0: [
      '..kkkkk..',
      '.kyyyYYk.',
      'kyywwYYuk',
      'kyywYYYuk',
      'kyyYYYYuk',
      'kyYYYYuuk',
      'kYYYYuuuk',
      '.kYYuuuk.',
      '..kkkkk..'
    ],
    coin1: [
      '...kkk...',
      '..kyYYk..',
      '.kywYYuk.',
      '.kyYYYuk.',
      '.kyYYYuk.',
      '.kYYYuuk.',
      '.kYYuuuk.',
      '..kYuuk..',
      '...kkk...'
    ],
    coin2: [
      '...kkk...',
      '...kyk...',
      '...kYk...',
      '...kYk...',
      '...kYk...',
      '...kYk...',
      '...kuk...',
      '...kuk...',
      '...kkk...'
    ],
    coin3: [
      '...kkk...',
      '..kYYyk..',
      '.kuYYwyk.',
      '.kuYYYyk.',
      '.kuYYYyk.',
      '.kuuYYYk.',
      '.kuuuYYk.',
      '..kuuYk..',
      '...kkk...'
    ],

    // Czech half-liter beer mug / půllitr piva (12x12)
    energyCan: [
      '..kkkkkk....',
      '.kwwwwwwk...',
      'kwwwwsswwk..',
      'kwkwwwwwkk..',
      '.kkyyYYukkk.',
      '.kkywYYuk.ak',
      '.kkyyYYuk.ak',
      '.kkywYYuk.ak',
      '.kkyyYYukak.',
      '.kkYYYYukk..',
      '.kkaaAAak...',
      '..kkkkkk....'
    ],

    // Sound ON icon (11x9)
    soundOn: [
      '....kk.....',
      '...kwwk..w.',
      '.kkwwwk...w',
      'kwwwwwk.w.w',
      'kwwwwwk.w.w',
      'kwwwwwk.w.w',
      '.kkwwwk...w',
      '...kwwk..w.',
      '....kk.....'
    ],

    // Sound OFF icon (11x9)
    soundOff: [
      '....kk.....',
      '...kwwk....',
      '.kkwwwk.v.v',
      'kwwwwwk..v.',
      'kwwwwwk.v.v',
      'kwwwwwk....',
      '.kkwwwk....',
      '...kwwk....',
      '....kk.....'
    ],

    // Music note icon (7x7) for track switcher HUD button
    musicNote: [
      '..ccccc',
      '..c...c',
      '..c...c',
      '..c...c',
      '.cc..cc',
      'ccc.ccc',
      '.c...c.'
    ],

    // Mobile controls ON icon (7x9)
    phoneOn: [
      '.kkkkk.',
      'kcccccK',
      'kcwwwck',
      'kccccck',
      'kccccck',
      'kccccck',
      'kKKKKKk',
      'kKKwKKk',
      '.kkkkk.'
    ],

    // Mobile controls OFF icon (7x9)
    phoneOff: [
      '.kkkkk.',
      'kdddddK',
      'kdggddk',
      'kdddddk',
      'kdddddk',
      'kdddddk',
      'kKKKKKk',
      'kKKgKKk',
      '.kkkkk.'
    ],

    // Trophy icon (9x9) for Top 10 leaderboard HUD button
    trophy: [
      '.kkkkkkk.',
      'kyywwYYyk',
      'kkyyYYykk',
      '.kkyYYyk.',
      '..kYYuk..',
      '...kYk...',
      '..kYYYk..',
      '.kYYYYuk.',
      '.kkkkkkk.'
    ],

    // Lightbulb icon (9x9) for quick-guide HUD button
    lightbulb: [
      '..kkkkk..',
      '.kyywYYk.',
      'kywyyYYYk',
      'kyyyyyYYk',
      '.kyyYYYk.',
      '..kYYYk..',
      '..kaAAk..',
      '..kAAak..',
      '...kkk...'
    ],

    // Bespoke 9x9 pixel icons for native Quick Guide bullets
    iconTrick: [
      '....k....',
      '...kck...',
      '..kcwck..',
      '.kccccck.',
      '...kck...',
      '.kkckckk.',
      'klllllllk',
      '.kLLLLLk.',
      '..kkkkk..'
    ],
    iconFresh: [
      '....k....',
      '...kvk...',
      '.k.kwk.k.',
      'kykvwvkYk',
      '.kvwwwvk.',
      'kykvwvkYk',
      '.k.kyk.k.',
      '...kYk...',
      '....k....'
    ],
    iconPress: [
      '......kk.',
      '.....kllk',
      '....kllLk',
      '...kllLk.',
      '..kllLk..',
      '.kllLk.w.',
      'kllLk.w.w',
      '.kkk.www.',
      'sssssssss'
    ],
    iconHazard: [
      '...k.....',
      '..kwk....',
      '.kw32k...',
      '.k3221k..',
      'kw3221k..',
      'k32211kkk',
      '.kkTkkggk',
      '..kTkgmdk',
      '..kkkkkkk'
    ],
    iconSkier: [
      '...kkk...',
      '..kccck..',
      '..kpppk..',
      '.kkooOkk.',
      'a.koOOk.a',
      'a..kBk..a',
      'a.kB.Bk.a',
      'kkrrrrrkk',
      '.kkkkkkk.'
    ],
    iconBeer: [
      '.kkkkk...',
      'kwwswwk..',
      'kwyYwwkk.',
      '.kywYuk.k',
      '.kyYYuk.k',
      '.kyYYukk.',
      '.kYYYuk..',
      '.kaAAak..',
      '..kkkk...'
    ],

    // Crisp 7x7 directional arrow icons for mobile grab D-pad
    arrowUp: [
      '...w...',
      '..www..',
      '.wwwww.',
      'wwwwwww',
      '..www..',
      '..www..',
      '..www..'
    ],
    arrowDown: [
      '..www..',
      '..www..',
      '..www..',
      'wwwwwww',
      '.wwwww.',
      '..www..',
      '...w...'
    ],
    arrowLeft: [
      '...w...',
      '..ww...',
      '.wwwwww',
      'wwwwwww',
      '.wwwwww',
      '..ww...',
      '...w...'
    ],
    arrowRight: [
      '...w...',
      '...ww..',
      'wwwwww.',
      'wwwwwww',
      'wwwwww.',
      '...ww..',
      '...w...'
    ],
    arrowUL: [
      'wwwww..',
      'wwww...',
      'wwww...',
      'ww.ww..',
      'w...ww.',
      '.....w.',
      '.......'
    ],
    arrowUR: [
      '..wwwww',
      '...wwww',
      '...wwww',
      '..ww.ww',
      '.ww...w',
      '.w.....',
      '.......'
    ],
    arrowDL: [
      '.......',
      '.....w.',
      'w...ww.',
      'ww.ww..',
      'wwww...',
      'wwww...',
      'wwwww..'
    ],
    arrowDR: [
      '.......',
      '.w.....',
      '.ww...w',
      '..ww.ww',
      '...wwww',
      '...wwww',
      '..wwwww'
    ]
  };

  const STORAGE_KEY = 'lavina_custom_sprites_v1';

  // Deep snapshot of factory defaults so the sprite editor can always reset
  const DEFAULT_PALETTE = Object.assign({}, PALETTE);
  const DEFAULT_MATRICES = {};
  Object.keys(MATRICES).forEach(function (key) {
    DEFAULT_MATRICES[key] = MATRICES[key].slice();
  });

  function loadCustomOverrides() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (data && data.palette && typeof data.palette === 'object') {
        Object.keys(data.palette).forEach(function (ch) {
          PALETTE[ch] = data.palette[ch];
        });
      }
      if (data && data.matrices && typeof data.matrices === 'object') {
        Object.keys(data.matrices).forEach(function (name) {
          const m = data.matrices[name];
          if (Array.isArray(m) && m.length > 0 && typeof m[0] === 'string') {
            MATRICES[name] = m.slice();
          }
        });
      }
    } catch (_) {
      // Ignore malformed or unavailable localStorage
    }
  }

  const CACHE = {};

  /**
   * Renders a 2D pixel matrix onto an offscreen canvas at exact 1:1 pixel scale.
   */
  function bakeMatrix(matrix) {
    const height = matrix.length;
    const width = matrix[0].length;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    for (let y = 0; y < height; y++) {
      const row = matrix[y];
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        const color = PALETTE[ch];
        if (color) {
          ctx.fillStyle = color;
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    return canvas;
  }

  function initSprites() {
    Object.keys(CACHE).forEach(function (key) {
      delete CACHE[key];
    });
    Object.keys(MATRICES).forEach(function (key) {
      CACHE[key] = bakeMatrix(MATRICES[key]);
    });
  }

  function getSprite(name) {
    if (!CACHE[name] && MATRICES[name]) {
      CACHE[name] = bakeMatrix(MATRICES[name]);
    }
    return CACHE[name];
  }

  /**
   * Draws a baked pixel sprite onto the target context.
   * @param {CanvasRenderingContext2D} ctx
   * @param {string} name
   * @param {number} x
   * @param {number} y
   * @param {object} [opts] - { anchorX, anchorY, rotation, flipX, scale }
   */
  function drawSprite(ctx, name, x, y, opts) {
    const sprite = getSprite(name);
    if (!sprite) return;

    const options = opts || {};
    const anchorX = options.anchorX !== undefined ? options.anchorX : 0.5;
    const anchorY = options.anchorY !== undefined ? options.anchorY : 0.5;
    const rotation = options.rotation || 0;
    const flipX = Boolean(options.flipX);
    const scale = options.scale || 1;

    const dx = -Math.round(sprite.width * anchorX);
    const dy = -Math.round(sprite.height * anchorY);

    if (rotation === 0 && !flipX && scale === 1) {
      ctx.drawImage(sprite, Math.round(x) + dx, Math.round(y) + dy);
      return;
    }

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(x), Math.round(y));
    if (rotation !== 0) ctx.rotate(rotation);
    if (flipX || scale !== 1) ctx.scale(flipX ? -scale : scale, scale);
    ctx.drawImage(sprite, dx, dy);
    ctx.restore();
  }

  loadCustomOverrides();
  initSprites();

  global.Sprites = {
    STORAGE_KEY,
    MATRICES,
    PALETTE,
    DEFAULT_MATRICES,
    DEFAULT_PALETTE,
    bakeMatrix,
    initSprites,
    getSprite,
    drawSprite
  };
})(window);
