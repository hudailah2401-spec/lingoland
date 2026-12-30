/**
 * Lingo Land ดินแดนภาษา — RoV-Style Lane Arena Engine v2
 * - Splash screen -> Setup screen -> Arena -> Result Summary
 * - ใช้ไฟล์สไปรต์ PNG ที่ตัดแยกพื้นหลังโปร่งใสแล้วใน ./assets/sprites/ (Zero 404)
 * - ความเร็วเดินลดลง 35%: HERO_SPEED = 13.0 (เดิม 20.0), MINION_SPEED = 5.4 (เดิม ~8.5)
 * - ฮีโร่: เดินได้ทั้งบนเลนและในป่า/ด้านในสนาม (ห้ามทะลุขอบแมพ)
 * - ทหารบริวาร: เดินได้เฉพาะบนเส้นเลนอย่างเดียว
 * - เวฟทหารสไตล์ RoV: เวฟแรก 0:10, ต่อไปทุก 30 วิ, นาที 4:00 มีรถถัง+เร็วขึ้น, นาที 10:00 อัปเกรด, ป้อมในแตกปล่อยซุปเปอร์ครีป
 * - คำถามไม่ซ้ำในตาเดียวด้วย Set (usedWordIds) และปิดโมดอลทันทีเมื่อคลิกคำตอบ แสดงผลด้วย Toast ลอยมุมบน
 */
(function () {
  // ========== Tunable Constants ==========
  const HERO_SPEED = 13.0;           // เดิม 20.0 -> ใหม่ 13.0 (ลด 35%)
  const MINION_SPEED = (window.LingoBots && window.LingoBots.MINION_SPEED) || 5.4; // เดิม ~8.5 -> ใหม่ 5.4 (ลด ~36%)
  const RESPAWN_SEC = 5;
  const MINION_FIRST_WAVE_SEC = 10;  // เวฟแรกออกที่วินาที 0:10
  const MINION_WAVE_INTERVAL = 30;   // จากนั้นเกิดใหม่ทุกๆ 30 วินาที (0:40, 1:10, ...)
  const MINION_SIEGE_TIME_SEC = 240; // นาทีที่ 4:00 เป็นต้นไป: เดินเร็วขึ้น + รถถัง
  const MINION_UPGRADE_TIME_SEC = 600; // นาทีที่ 10:00 เป็นต้นไป: อัปเกรด HP & โจมตี
  const BASE_MAX_HP = 500;
  const TOWER_MAX_HP = 260;
  const HERO_MAX_HP = 150;
  const BREAK_MIN = (window.GAME_DATA.meta && window.GAME_DATA.meta.breakReminderMinutes) || 20;
  const STORAGE_KEY = "lingoLand_v2_state";

  // อุปกรณ์แฟนตาซีประจำกาย 1 อย่างต่อฮีโร่
  const HERO_WEAPONS = {
    mochi: { nameTh: "คทาแสง", nameEn: "Light Wand", emoji: "✨", color: "#5BC8F5", damage: 26, cooldown: 0.45, range: 26, speed: 46 },
    bubu:  { nameTh: "หนังสือเวท", nameEn: "Magic Book", emoji: "📘", color: "#7ED957", damage: 24, cooldown: 0.50, range: 24, speed: 42 },
    finn:  { nameTh: "ลูกบอลดาว", nameEn: "Star Orb", emoji: "🌟", color: "#FFD93D", damage: 23, cooldown: 0.40, range: 27, speed: 52 },
    pip:   { nameTh: "ขนนกดารา", nameEn: "Astral Feather", emoji: "🪶", color: "#9B7EDE", damage: 25, cooldown: 0.44, range: 29, speed: 48 },
    luna:  { nameTh: "ปืนฟองสบู่", nameEn: "Bubble Blaster", emoji: "🫧", color: "#FF99C8", damage: 22, cooldown: 0.42, range: 25, speed: 44 },
    coco:  { nameTh: "เครื่องยิงรุ้ง", nameEn: "Rainbow Shot", emoji: "🌈", color: "#38BDF8", damage: 27, cooldown: 0.48, range: 26, speed: 47 },
  };

  const MAP_IMAGES = {
    village_greet: "./images/map-village.webp.png",
    animal_forest: "./images/map-forest.webp.png",
    yummy_town: "./images/map-market.webp.png",
    sky_school: "./images/map-school.webp.png",
    space_station: "./images/map-space.webp.png",
  };

  const MAP_ICONS = {
    village_greet: "🏡",
    animal_forest: "🌳",
    yummy_town: "🍰",
    sky_school: "☁️",
    space_station: "🚀",
  };

  const CATEGORY_LABELS_TH = {
    greeting: "ทักทาย/ครอบครัว/ตัวเลข",
    animal: "สัตว์/สี/ธรรมชาติ",
    food: "อาหาร/ผลไม้",
    school: "โรงเรียน/สิ่งของ",
    travel: "เดินทาง/สถานที่",
  };

  const CATEGORY_SHORT_TH = {
    greeting: "ทักทาย",
    animal: "สัตว์/ธรรมชาติ",
    food: "อาหาร/ผลไม้",
    school: "โรงเรียน",
    travel: "เดินทาง",
  };

  // พิกัดเลน (สำหรับทหารบริวารเดินตามเส้นเลนเท่านั้น)
  const MAP_PATHS = {
    village_greet: {
      laneHalfWidth: 7.5,
      baseRadius: 11,
      top: [{ x: 10, y: 50 }, { x: 20, y: 28 }, { x: 50, y: 22 }, { x: 80, y: 28 }, { x: 90, y: 50 }],
      bottom: [{ x: 10, y: 50 }, { x: 20, y: 72 }, { x: 50, y: 78 }, { x: 80, y: 72 }, { x: 90, y: 50 }],
      mid: [{ x: 50, y: 22 }, { x: 50, y: 50 }, { x: 50, y: 78 }],
    },
    animal_forest: {
      laneHalfWidth: 7.2,
      baseRadius: 11,
      top: [{ x: 10, y: 50 }, { x: 24, y: 26 }, { x: 50, y: 20 }, { x: 76, y: 26 }, { x: 90, y: 50 }],
      bottom: [{ x: 10, y: 50 }, { x: 24, y: 74 }, { x: 50, y: 80 }, { x: 76, y: 74 }, { x: 90, y: 50 }],
      mid: [{ x: 50, y: 20 }, { x: 50, y: 50 }, { x: 50, y: 80 }],
    },
    yummy_town: {
      laneHalfWidth: 7.6,
      baseRadius: 11,
      top: [{ x: 10, y: 50 }, { x: 22, y: 27 }, { x: 50, y: 22 }, { x: 78, y: 27 }, { x: 90, y: 50 }],
      bottom: [{ x: 10, y: 50 }, { x: 22, y: 73 }, { x: 50, y: 78 }, { x: 78, y: 73 }, { x: 90, y: 50 }],
      mid: [{ x: 50, y: 22 }, { x: 50, y: 50 }, { x: 50, y: 78 }],
    },
    sky_school: {
      laneHalfWidth: 7.2,
      baseRadius: 11,
      top: [{ x: 10, y: 50 }, { x: 23, y: 24 }, { x: 50, y: 18 }, { x: 77, y: 24 }, { x: 90, y: 50 }],
      bottom: [{ x: 10, y: 50 }, { x: 23, y: 76 }, { x: 50, y: 82 }, { x: 77, y: 76 }, { x: 90, y: 50 }],
      mid: [{ x: 50, y: 18 }, { x: 50, y: 50 }, { x: 50, y: 82 }],
    },
    space_station: {
      laneHalfWidth: 7.2,
      baseRadius: 11,
      top: [{ x: 10, y: 50 }, { x: 21, y: 25 }, { x: 50, y: 19 }, { x: 79, y: 25 }, { x: 90, y: 50 }],
      bottom: [{ x: 10, y: 50 }, { x: 21, y: 75 }, { x: 50, y: 81 }, { x: 79, y: 75 }, { x: 90, y: 50 }],
      mid: [{ x: 50, y: 19 }, { x: 50, y: 50 }, { x: 50, y: 81 }],
    },
  };

  const ART = {
    village_greet: [5, 43, 18.8, 27, 64, 27, 66],
    animal_forest: [5, 48, 19, 27, 70, 27, 75],
    yummy_town: [6, 43, 20.2, 29, 62, 25, 72],
    sky_school: [6, 47, 20.6, 23, 63, 19, 71],
    space_station: [6, 45, 22, 23, 68, 21, 76],
  };
  Object.values(GAME_DATA.maps).forEach((m) => {
    const a = ART[m.id];
    if (!a) return;
    const [bx, by, tx, ty, ty2, ry, ry2] = a;
    m.bases = { star: { x: bx, y: by }, leaf: { x: 100 - bx, y: by } };
    ["star", "leaf"].forEach((team) => m.towers[team].forEach((t, i) => {
      t.x = team === "star" ? tx : 100 - tx;
      t.y = i === 0 ? ty : ty2;
    }));
    const lane = (y) => [{ x: bx, y: by }, { x: 22, y }, { x: 50, y }, { x: 78, y }, { x: 100 - bx, y: by }];
    Object.assign(MAP_PATHS[m.id], { top: lane(ry), bottom: lane(ry2), mid: [{ x: 50, y: ry }, { x: 50, y: 50 }, { x: 50, y: ry2 }] });
  });

  function getMapPaths(mapId) {
    return MAP_PATHS[mapId] || MAP_PATHS.village_greet;
  }

  function nearestPointOnSegment(px, py, ax, ay, bx, by) {
    const abx = bx - ax;
    const aby = by - ay;
    const lenSq = abx * abx + aby * aby;
    if (lenSq < 0.0001) return { x: ax, y: ay, d: Math.hypot(px - ax, py - ay) };
    const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
    const cx = ax + abx * t;
    const cy = ay + aby * t;
    return { x: cx, y: cy, d: Math.hypot(px - cx, py - cy) };
  }

  // ทหารบริวาร: เดินได้เฉพาะบนเส้นเลนอย่างเดียว ห้ามออกนอกเลน
  function clampMinionToLane(mapId, x, y, bases) {
    const mp = getMapPaths(mapId);
    const halfW = mp.laneHalfWidth;
    const baseR = mp.baseRadius;
    if (bases) {
      for (const b of [bases.star, bases.leaf]) {
        if (b && Math.hypot(x - b.x, y - b.y) <= baseR) return { x, y };
      }
    }
    let best = { x, y, d: Infinity };
    for (const laneKey of ["top", "bottom", "mid"]) {
      const pts = mp[laneKey];
      if (!pts) continue;
      for (let i = 0; i < pts.length - 1; i++) {
        const res = nearestPointOnSegment(x, y, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
        if (res.d < best.d) best = res;
      }
    }
    if (best.d <= halfW) return { x, y };
    const ratio = halfW / Math.max(0.0001, best.d);
    return { x: best.x + (x - best.x) * ratio, y: best.y + (y - best.y) * ratio };
  }

  // ฮีโร่: เดินได้ทั้ง "บนเส้นเลน" และ "ในป่า/พื้นที่ด้านในสนาม" ได้อิสระ แต่ห้ามทะลุกำแพง/ขอบแมพ
  function clampHeroToArena(x, y, towers) {
    let cx = Math.max(4.5, Math.min(95.5, x));
    let cy = Math.max(11, Math.min(89, y));
    // กันเดินทะลุฐานป้อมที่ยังไม่พัง (เมื่อป้อมพังแล้วเดินผ่านได้เลย)
    if (Array.isArray(towers)) {
      for (const tw of towers) {
        if (!tw || tw.hp <= 0) continue;
        const dx = cx - tw.x;
        const dy = cy - tw.y;
        const d = Math.hypot(dx, dy);
        const minR = 4.6;
        if (d < minR) {
          const nx = d > 0.001 ? dx / d : 1;
          const ny = d > 0.001 ? dy / d : 0;
          cx = tw.x + nx * minR;
          cy = tw.y + ny * minR;
        }
      }
    }
    return { x: cx, y: cy };
  }

  const OUTFITS = [
    { id: "default", nameTh: "ชุดปกติ", nameEn: "Classic", icon: "🎒", unlockLv: 1, ring: null, aura: null },
    { id: "star_cape", nameTh: "ผ้าคลุมดาว", nameEn: "Star Cape", icon: "🧣", unlockLv: 5, ring: "#FFD93D", aura: "rgba(255,217,61,0.28)" },
    { id: "leaf_crown", nameTh: "มงกุฎใบไม้", nameEn: "Leaf Crown", icon: "👑", unlockLv: 10, ring: "#7ED957", aura: "rgba(126,217,87,0.28)" },
    { id: "gold_aura", nameTh: "ออร่าทอง", nameEn: "Golden Aura", icon: "✨", unlockLv: 15, ring: "#F59E0B", aura: "rgba(245,158,11,0.32)" },
    { id: "rainbow_ring", nameTh: "วงแหวนรุ้ง", nameEn: "Rainbow Ring", icon: "🌈", unlockLv: 20, ring: "#9B7EDE", aura: "rgba(155,126,222,0.30)" },
    { id: "wise_halo", nameTh: "แสงปราชญ์", nameEn: "Sage Halo", icon: "💫", unlockLv: 25, ring: "#5BC8F5", aura: "rgba(91,200,245,0.35)" },
    { id: "legend_wings", nameTh: "ปีกตำนาน", nameEn: "Legend Wings", icon: "🦋", unlockLv: 30, ring: "#FF99C8", aura: "rgba(255,153,200,0.35)" },
  ];

  const STICKERS = [
    { id: "first_match", icon: "🎉", nameTh: "ก้าวแรก", nameEn: "First Match", descTh: "เล่นจบตาแรก" },
    { id: "first_win", icon: "🏆", nameTh: "ทีมฟ้าชนะ!", nameEn: "Blue Victory", descTh: "ชนะ 1 ครั้ง" },
    { id: "sharp_mind", icon: "🧠", nameTh: "นักตอบแม่น", nameEn: "Sharp Mind", descTh: "ความแม่นยำ ≥ 80%" },
    { id: "team_helper", icon: "🤝", nameTh: "เพื่อนดีเด่น", nameEn: "Team Helper", descTh: "ใช้สกิล/คำพูดด่วน 3 ครั้ง" },
    { id: "vocab_10", icon: "📘", nameTh: "นักอ่าน 10 คำ", nameEn: "10 Words", descTh: "เรียนครบ 10 คำ" },
    { id: "vocab_30", icon: "📚", nameTh: "คลังคำ 30 คำ", nameEn: "30 Words", descTh: "เรียนครบ 30 คำ" },
    { id: "explorer_all", icon: "🗺️", nameTh: "นักสำรวจ", nameEn: "Explorer", descTh: "เล่นครบ 3 ดินแดน" },
    { id: "level_5", icon: "🌟", nameTh: "ดาวรุ่ง Lv.5", nameEn: "Rising Star", descTh: "ถึง Level 5" },
  ];

  // ========== Preloaded Assets from ./assets/sprites/ (Single Transparent PNGs) ==========
  const imgCache = {};
  const heroFrames = {};   // heroId -> [Image f0..f7]
  const minionFrames = { star: {}, leaf: {} }; // team -> { idle_front, walk_0..3, shoot_0..1, hit, fall, down, ... }

  function preloadImage(src) {
    if (!src) return null;
    if (imgCache[src]) return imgCache[src];
    const entry = { img: new Image(), loaded: false, failed: false };
    entry.img.onload = () => { entry.loaded = true; };
    entry.img.onerror = () => { entry.failed = true; };
    entry.img.src = (window.SPRITE_DATA || {})[src.split("/").pop().replace(".png", "")] || src;
    imgCache[src] = entry;
    return entry;
  }

  ["mochi", "bubu", "finn", "pip", "luna", "coco"].forEach((id) => {
    heroFrames[id] = [];
    if (!(window.SPRITE_HEROES || []).includes(id)) return;
    for (let f = 0; f < 8; f++) {
      heroFrames[id].push(preloadImage(`./assets/sprites/hero-${id}_f${f}.png`));
    }
  });

  const MINION_FRAME_KEYS = [
    "idle_front", "idle_right", "idle_back", "idle_left",
    "walk_0", "walk_1", "walk_2", "walk_3",
    "shoot_0", "shoot_1", "hit", "fall", "down", "cheer", "wave",
  ];
  // ยังไม่มีสไปรต์ลูกสมุน: ใช้อีโมจิแทน (ตั้ง window.SPRITE_MINIONS = true เมื่อใส่ไฟล์แล้ว)
  if (window.SPRITE_MINIONS) MINION_FRAME_KEYS.forEach((k) => {
    minionFrames.star[k] = preloadImage(`./assets/sprites/minion-blue_${k}.png`);
    minionFrames.leaf[k] = preloadImage(`./assets/sprites/minion-pink_${k}.png`);
  });

  Object.values(MAP_IMAGES).forEach((src) => preloadImage(src));

  // ========== Web Audio Synthesizer ==========
  let audioCtx = null;
  let bgmTimerId = null;
  let bgmStep = 0;

  function ensureAudioCtx() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
      return audioCtx;
    } catch (_) { return null; }
  }

  window.LingoAudio.bind(() => ({ sfx: progress.audioEnabled, bgm: progress.bgmEnabled }));
  function playSfx(kind) { window.LingoAudio.sfx(kind); }
  function startBgm() { window.LingoAudio.bgm("battle"); }
  function stopBgm() { window.LingoAudio.bgm(null); }

  // ========== Progress & LocalStorage ==========
  function randomRoomCode() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let s = "";
    for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return s;
  }

  function defaultProgress() {
    return {
      level: 1,
      xp: 0,
      stars: 0,
      uiLang: "th",
      targetLang: "en",
      difficulty: "easy",
      category: "greeting",
      heroId: "mochi",
      outfitId: "default",
      mode: "1v1",
      roomCode: randomRoomCode(),
      matchDurationSec: 300, // 300 = 5m, 720 = 12m, 0 = unlimited
      audioEnabled: true,
      bgmEnabled: true,
      recentAccuracies: [],
      reviewWords: [],
      srs: {},
      stickers: [],
      mapsPlayed: [],
      matchesPlayed: 0,
    };
  }

  function loadProgress() {
    const def = defaultProgress();
    try {
      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem("lingoLand_phase1_v1");
      if (raw) {
        const parsed = JSON.parse(raw);
        return Object.assign(def, parsed, {
          srs: parsed.srs && typeof parsed.srs === "object" ? parsed.srs : {},
          stickers: Array.isArray(parsed.stickers) ? parsed.stickers : [],
          mapsPlayed: Array.isArray(parsed.mapsPlayed) ? parsed.mapsPlayed : [],
          recentAccuracies: Array.isArray(parsed.recentAccuracies) ? parsed.recentAccuracies : [],
          reviewWords: Array.isArray(parsed.reviewWords) ? parsed.reviewWords : [],
          roomCode: parsed.roomCode || randomRoomCode(),
          matchDurationSec: typeof parsed.matchDurationSec === "number" ? parsed.matchDurationSec : 300,
        });
      }
    } catch (_) {}
    return def;
  }

  function saveProgress() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(progress)); } catch (_) {}
  }

  const progress = loadProgress();
  let sessionStartMs = Date.now();
  let breakNotified = false;
  let lastScreenBeforeVocab = "splash";

  // ========== DOM References ==========
  const screens = {
    splash: document.getElementById("screen-splash"),
    home: document.getElementById("screen-home"),
    game: document.getElementById("screen-game"),
    result: document.getElementById("screen-result"),
    vocab: document.getElementById("screen-vocab"),
  };

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const el = {
    // Splash
    btnSplashPlay: document.getElementById("btn-splash-play"),
    btnSplashAudio: document.getElementById("btn-splash-audio"),
    btnSplashVocab: document.getElementById("btn-splash-vocab"),
    btnSplashStickers: document.getElementById("btn-splash-stickers"),
    // Setup
    btnSetupBack: document.getElementById("btn-setup-back"),
    statLevel: document.getElementById("stat-level"),
    statStars: document.getElementById("stat-stars"),
    statXp: document.getElementById("stat-xp"),
    btnUiLang: document.getElementById("btn-ui-lang"),
    btnOpenVocab: document.getElementById("btn-open-vocab"),
    btnOpenStickers: document.getElementById("btn-open-stickers"),
    langOpts: document.getElementById("lang-options"),
    levelOpts: document.getElementById("level-options"),
    modeOpts: document.getElementById("mode-options"),
    roomCodePanel: document.getElementById("room-code-panel"),
    roomCodeInput: document.getElementById("room-code-input"),
    btnGenRoom: document.getElementById("btn-gen-room"),
    durationOpts: document.getElementById("duration-options"),
    catOpts: document.getElementById("category-options"),
    heroOpts: document.getElementById("hero-options"),
    heroSkillPreview: document.getElementById("hero-skill-preview"),
    activeOutfitLabel: document.getElementById("active-outfit-label"),
    btnBgmToggle: document.getElementById("btn-bgm-toggle"),
    btnAudioToggle: document.getElementById("btn-audio-toggle"),
    btnPreview: document.getElementById("btn-preview-words"),
    btnStart: document.getElementById("btn-start-game"),
    modalPreview: document.getElementById("modal-preview"),
    previewCards: document.getElementById("preview-cards"),
    btnClosePreview: document.getElementById("btn-close-preview"),
    btnStartFromPreview: document.getElementById("btn-start-from-preview"),
    // Game HUD
    starBaseHpText: document.getElementById("star-base-hp-text"),
    starBaseHpBar: document.getElementById("star-base-hp-bar"),
    leafBaseHpText: document.getElementById("leaf-base-hp-text"),
    leafBaseHpBar: document.getElementById("leaf-base-hp-bar"),
    gameTimer: document.getElementById("game-timer"),
    mapLabel: document.getElementById("game-map-label"),
    catLabel: document.getElementById("game-cat-label"),
    waveTimerPill: document.getElementById("wave-timer-pill"),
    toast: document.getElementById("toast-banner"),
    quizToast: document.getElementById("quiz-toast"),
    lsHeals: document.getElementById("ls-heals"),
    lsDeaths: document.getElementById("ls-deaths"),
    lsKills: document.getElementById("ls-kills"),
    lsCorrect: document.getElementById("ls-correct"),
    respawnOverlay: document.getElementById("respawn-overlay"),
    respawnCountdown: document.getElementById("respawn-countdown"),
    btnQuickChat: document.getElementById("btn-quick-chat"),
    quickChatMenu: document.getElementById("quick-chat-menu"),
    btnGameBgm: document.getElementById("btn-game-bgm"),
    btnGameAudio: document.getElementById("btn-game-audio"),
    btnExitGame: document.getElementById("btn-exit-game"),
    carriedLight: document.getElementById("carried-light"),
    btnFire: document.getElementById("btn-fire"),
    fireEmoji: document.getElementById("fire-emoji"),
    fireName: document.getElementById("fire-name"),
    btnSkill: document.getElementById("btn-skill"),
    skillEmoji: document.getElementById("skill-emoji"),
    skillName: document.getElementById("skill-name"),
    skillCharge: document.getElementById("skill-charge"),
    playerStatus: document.getElementById("player-status"),
    // Quiz
    modalQuiz: document.getElementById("modal-quiz"),
    quizCatBadge: document.getElementById("quiz-cat-badge"),
    quizSrsBadge: document.getElementById("quiz-srs-badge"),
    quizTimer: document.getElementById("quiz-timer"),
    quizPrompt: document.getElementById("quiz-prompt"),
    quizBody: document.getElementById("quiz-body"),
    quizFeedback: document.getElementById("quiz-feedback"),
    btnQuizHint: document.getElementById("btn-quiz-hint"),
    btnQuizReplay: document.getElementById("btn-quiz-replay"),
    btnQuizClose: document.getElementById("btn-quiz-close"),
    // Result
    resultBanner: document.getElementById("result-banner"),
    resultTitle: document.getElementById("result-title"),
    resultSubtitle: document.getElementById("result-subtitle"),
    resVocabScore: document.getElementById("res-vocab-score"),
    resAvgSpeed: document.getElementById("res-avg-speed"),
    resRespawns: document.getElementById("res-respawns"),
    resStars: document.getElementById("res-stars"),
    resKills: document.getElementById("res-kills"),
    resAccuracy: document.getElementById("res-accuracy"),
    resLevelLabel: document.getElementById("res-level-label"),
    resXpProgress: document.getElementById("res-xp-progress"),
    resXpFill: document.getElementById("res-xp-fill"),
    resUnlocks: document.getElementById("res-unlocks"),
    resAdaptive: document.getElementById("res-adaptive-msg"),
    reviewList: document.getElementById("review-list"),
    btnPlayAgain: document.getElementById("btn-play-again"),
    btnResultVocab: document.getElementById("btn-result-vocab"),
    btnGoHome: document.getElementById("btn-go-home"),
    // Vocab
    vocabProgressText: document.getElementById("vocab-progress-text"),
    btnTabVocab: document.getElementById("btn-tab-vocab"),
    btnTabStickers: document.getElementById("btn-tab-stickers"),
    btnVocabBack: document.getElementById("btn-vocab-back"),
    panelVocab: document.getElementById("panel-vocab"),
    panelStickers: document.getElementById("panel-stickers"),
    filterCat: document.getElementById("filter-cat"),
    filterSrs: document.getElementById("filter-srs"),
    vocabGrid: document.getElementById("vocab-grid"),
    outfitGrid: document.getElementById("outfit-grid"),
    stickerGrid: document.getElementById("sticker-grid"),
  };

  function showScreen(name) {
    Object.values(screens).forEach((s) => s && s.classList.remove("active"));
    if (screens[name]) screens[name].classList.add("active");
    window.LingoAudio?.bgm(name === "game" ? "battle" : name === "result" ? null : "lobby");
  }

  let toastTimeout = null;
  function showToast(msg, ms) {
    el.toast.textContent = msg;
    el.toast.classList.remove("hidden");
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => el.toast.classList.add("hidden"), ms || 2800);
  }

  let quizToastTimeout = null;
  function showQuizToast(msg, isWrong, ms) {
    if (!el.quizToast) return;
    el.quizToast.textContent = msg;
    el.quizToast.className = "quiz-toast" + (isWrong ? " wrong" : "");
    el.quizToast.classList.remove("hidden");
    clearTimeout(quizToastTimeout);
    quizToastTimeout = setTimeout(() => el.quizToast.classList.add("hidden"), ms || 3000);
  }

  function xpForNextLevel(lvl) { return 100 + (lvl - 1) * 50; }
  function getCategoryWords(cat) {
    const own = LingoQuiz.getVocabPool(progress.targetLang, cat);
    if (!own.length) return LingoQuiz.getVocabPool(progress.targetLang, "all");
    return LingoQuiz.getVocabPool
      ? LingoQuiz.getVocabPool(progress.targetLang, cat)
      : GAME_DATA.words.filter((w) => w.category === cat && w.text[progress.targetLang]);
  }
  function getMapForCategory(cat) {
    return GAME_DATA.maps.find((m) => m.categories.includes(cat)) || GAME_DATA.maps[0];
  }
  function getActiveOutfit() {
    return OUTFITS.find((o) => o.id === progress.outfitId && progress.level >= o.unlockLv) || OUTFITS[0];
  }
  function getWordText(word, langCode) {
    if (!word || !word.text) return "";
    return word.text[langCode] || word.text.en || word.text.th || "";
  }

  function updateAudioButtons() {
    const isEn = progress.uiLang === "en";
    const sfxText = progress.audioEnabled ? (isEn ? "🔊 SFX: On" : "🔊 เสียง: เปิด") : (isEn ? "🔇 SFX: Off" : "🔇 เสียง: ปิด");
    const bgmText = progress.bgmEnabled ? (isEn ? "🎵 BGM: On" : "🎵 เพลง: เปิด") : (isEn ? "🔇 BGM: Off" : "🔇 เพลง: ปิด");
    if (el.btnAudioToggle) el.btnAudioToggle.textContent = sfxText;
    if (el.btnBgmToggle) el.btnBgmToggle.textContent = bgmText;
    if (el.btnGameAudio) el.btnGameAudio.textContent = progress.audioEnabled ? "🔊" : "🔇";
    if (el.btnGameBgm) el.btnGameBgm.textContent = progress.bgmEnabled ? "🎵" : "🔇";
    if (el.btnSplashAudio) el.btnSplashAudio.textContent = progress.audioEnabled ? "🔊 เสียง" : "🔇 ปิดเสียง";
  }

  function updateHomeStats() {
    const isEn = progress.uiLang === "en";
    el.statLevel.textContent = progress.level;
    el.statStars.textContent = progress.stars;
    el.statXp.textContent = progress.xp;
    el.btnUiLang.textContent = isEn ? "🌐 EN" : "🌐 TH";
    const outfit = getActiveOutfit();
    el.activeOutfitLabel.textContent = isEn ? `Outfit: ${outfit.icon} ${outfit.nameEn}` : `ชุด: ${outfit.icon} ${outfit.nameTh}`;
    updateAudioButtons();
  }

  // ========== Setup Screen Rendering ==========
  function renderHomeHeroCardsOnly() {
    const isEn = progress.uiLang === "en";
    el.heroOpts.innerHTML = "";
    let selectedHero = GAME_DATA.heroes[0];
    GAME_DATA.heroes.forEach((h) => {
      if (progress.heroId === h.id) selectedHero = h;
      const weapon = HERO_WEAPONS[h.id] || HERO_WEAPONS.mochi;
      const tile = document.createElement("button");
      tile.type = "button";
      tile.className = "hero-tile" + (progress.heroId === h.id ? " selected" : "");
      // ใช้ภาพเดียวหน้าตรงพื้นหลังโปร่งใสจาก ./assets/sprites/
      const src = (window.SPRITE_DATA || {})[`hero-${h.id}_f0`];
      tile.innerHTML = `
        <div class="hero-avatar">
          ${(window.SPRITE_HEROES || []).includes(h.id) ? `<img class="hero-single-frame" src="${src}" alt="${h.name.en}" />` : `<span style="font-size:48px">${h.emoji}</span>`}
        </div>
        <strong>${isEn ? h.name.en : h.name.th}</strong>
        <span class="hero-skill-tag">${weapon.emoji} ${isEn ? h.skill.name.en : h.skill.name.th}</span>
      `;
      tile.onclick = () => {
        progress.heroId = h.id;
        saveProgress();
        renderHomeHeroCardsOnly();
      };
      el.heroOpts.appendChild(tile);
    });

    if (selectedHero) {
      const wp = HERO_WEAPONS[selectedHero.id] || HERO_WEAPONS.mochi;
      el.heroSkillPreview.textContent = isEn
        ? `${selectedHero.emoji} ${selectedHero.name.en} — ${wp.emoji} ${wp.nameEn} • Skill: ${selectedHero.skill.name.en}`
        : `${selectedHero.emoji} ${selectedHero.name.th} — อาวุธ: ${wp.emoji} ${wp.nameTh} • สกิล: ${selectedHero.skill.name.th}`;
    }
  }

  function renderHomeOptions() {
    const isEn = progress.uiLang === "en";

    // โหมดเล่นเดี่ยว vs เล่นเป็นทีม (รหัสห้อง 6 ตัว)
    if (el.modeOpts) {
      el.modeOpts.querySelectorAll(".mode-btn").forEach((btn) => {
        btn.classList.toggle("selected", btn.dataset.mode === progress.mode);
        btn.onclick = () => {
          progress.mode = btn.dataset.mode;
          saveProgress();
          renderHomeOptions();
        };
      });
    }
    if (el.roomCodePanel) {
      el.roomCodePanel.classList.toggle("hidden", progress.mode !== "3v3");
      if (el.roomCodeInput) el.roomCodeInput.value = progress.roomCode || randomRoomCode();
    }

    // ตัวเลือกเวลาเล่น (5 นาที / 12 นาที / ไม่จับเวลา)
    if (el.durationOpts) {
      el.durationOpts.querySelectorAll(".chip").forEach((btn) => {
        const dur = Number(btn.dataset.duration);
        btn.classList.toggle("selected", dur === progress.matchDurationSec);
        btn.onclick = () => {
          progress.matchDurationSec = dur;
          saveProgress();
          renderHomeOptions();
        };
      });
    }

    // เปิดครบทั้ง 12 ภาษา ไม่ต้องล็อก ไม่มีป้าย "เร็วๆ นี้"
    const everyLang = GAME_DATA.languages || [];
    const allLangs = everyLang;
    el.langOpts.innerHTML = "";
    allLangs.forEach((lang) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const label = isEn ? lang.nameEn : lang.nameTh;
      btn.className = "lang-chip" + (progress.targetLang === lang.code ? " selected" : "");
      btn.textContent = `${lang.flag} ${label}`;
      btn.onclick = () => { progress.targetLang = lang.code; saveProgress(); LingoWords.load(lang.code).then(renderHomeOptions); };
      el.langOpts.appendChild(btn);
    });

    // ระดับความยาก
    el.levelOpts.innerHTML = "";
    Object.values(GAME_DATA.difficulty).forEach((d) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip" + (progress.difficulty === d.id ? " selected" : "");
      btn.textContent = isEn ? d.label.en : d.label.th;
      btn.onclick = () => { progress.difficulty = d.id; saveProgress(); renderHomeOptions(); };
      el.levelOpts.appendChild(btn);
    });

    // การ์ดเลือกดินแดน 5 ดินแดน กว้าง อ่านง่าย
    el.catOpts.innerHTML = "";
    GAME_DATA.maps.forEach((map) => {
      const cat = map.categories[0];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "map-tile" + (progress.category === cat ? " selected" : "");
      const mName = isEn ? map.name.en : map.name.th;
      const catBadge = CATEGORY_LABELS_TH[cat] || cat;
      btn.innerHTML = `<img class="map-thumb" src="${MAP_IMAGES[map.id]}" alt=""><strong>${mName}</strong><span class="map-cat-badge">${catBadge}</span>`;
      btn.onclick = () => { progress.category = cat; saveProgress(); renderHomeOptions(); };
      el.catOpts.appendChild(btn);
    });

    renderHomeHeroCardsOnly();
    updateHomeStats();
    LingoWords.load(progress.targetLang).then(() => {
      const list = GAME_DATA.words.filter((w) => w.text[progress.targetLang]);
      const n = list.filter((w) => readSeen(`lingo_seen:${progress.targetLang}:${w.category}`).has(w.id)).length;
      let p = document.getElementById("seen-progress");
      if (!p) { p = document.createElement("p"); p.id = "seen-progress"; el.catOpts.before(p); }
      p.textContent = `เรียนแล้ว ${n.toLocaleString()} / ${list.length.toLocaleString()} คำ`;
    });
  }

  function renderQuickChatMenu() {
    el.quickChatMenu.innerHTML = "";
    const lang = progress.targetLang;
    GAME_DATA.quickChat.forEach((item) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "qc-btn";
      const mainText = item.text[lang] || item.text.en;
      const subText = lang === "th" ? item.text.en : item.text.th;
      btn.innerHTML = `${item.emoji} <strong>${mainText}</strong><small>${subText}</small>`;
      btn.onclick = () => {
        el.quickChatMenu.classList.add("hidden");
        if (state && state.player) {
          state.player.bubbleText = `${item.emoji} ${mainText}`;
          state.player.bubbleTimer = 2.6;
          state.teamAssists += 1;
          LingoQuiz.speak(mainText, lang, progress.audioEnabled);
        }
      };
      el.quickChatMenu.appendChild(btn);
    });
  }

  function openPreviewWords() {
    const words = LingoQuiz.sortWordsForPractice(getCategoryWords(progress.category), progress.srs, progress.targetLang).slice(0, 6);
    const lang = progress.targetLang;
    const subLang = lang === "th" ? "en" : "th";
    el.previewCards.innerHTML = "";
    words.forEach((w) => {
      const div = document.createElement("div");
      div.className = "preview-item";
      const mainW = getWordText(w, lang);
      const subW = getWordText(w, subLang);
      const rd = (w.reading && w.reading[lang]) || "";
      div.innerHTML = `<div class="big-emoji">${w.emoji}</div><strong>${mainW}</strong><small>${rd}</small><small>${subW}</small>`;
      div.onclick = () => LingoQuiz.speak(mainW, lang, progress.audioEnabled);
      el.previewCards.appendChild(div);
    });
    el.modalPreview.classList.remove("hidden");
  }

  // ========== Vocab Book, Stickers & Outfits ==========
  function openVocabScreen(tab, fromScreen) {
    $v("filter-lang").value = progress.targetLang;
    lastScreenBeforeVocab = fromScreen || (screens.splash.classList.contains("active") ? "splash" : "home");
    renderVocabBook();
    renderStickersAndOutfits();
    switchVocabTab(tab || "vocab");
    showScreen("vocab");
  }
  function switchVocabTab(tab) {
    const isVocab = tab === "vocab";
    el.panelVocab.classList.toggle("hidden", !isVocab);
    el.panelStickers.classList.toggle("hidden", isVocab);
    el.btnTabVocab.className = isVocab ? "btn-secondary btn-sm active-tab" : "btn-ghost btn-sm";
    el.btnTabStickers.className = !isVocab ? "btn-secondary btn-sm active-tab" : "btn-ghost btn-sm";
  }
  const PAGE = 60;
  let vocabShown = PAGE;
  const $v = (id) => document.getElementById(id);
  function renderVocabBook(more) {
    vocabShown = more === true ? vocabShown + PAGE : PAGE;
    const lang = $v("filter-lang").value || progress.targetLang;
    const bank = getWordBank(lang);
    const cat = el.filterCat.value || "all", srs = el.filterSrs.value || "all", level = $v("filter-level").value;
    const q = $v("filter-search").value.trim().toLowerCase();
    const entryOf = (w) => progress.srs[LingoQuiz.getSrsKey(w.id, lang)];
    const learned = bank.filter((w) => entryOf(w)?.correctCount > 0).length;
    el.vocabProgressText.textContent = `ความก้าวหน้า: ${learned.toLocaleString()} / ${bank.length.toLocaleString()} คำ (${lang.toUpperCase()}) • สติกเกอร์ ${progress.stickers.length}/${STICKERS.length}`;
    const found = bank.filter((w) => (cat === "all" || w.category === cat) && (level === "all" || w.level === level) &&
      (srs === "all" || LingoQuiz.getSrsStatus(entryOf(w)) === srs) &&
      (!q || [w.text, w.reading, w.meaningTh].some((t) => String(t || "").toLowerCase().includes(q))));
    if (more !== true) el.vocabGrid.innerHTML = "";
    const from = more === true ? vocabShown - PAGE : 0;
    found.slice(from, vocabShown).forEach((w) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = `vocab-card ${LingoQuiz.getSrsStatus(entryOf(w))}`;
      const add = (tag, cls, text) => { const n = document.createElement(tag); n.className = cls; n.textContent = text; card.appendChild(n); return n; };
      add("span", "v-emoji", w.emoji);
      add("strong", "", w.text).lang = lang;
      add("span", "v-sub", [w.reading, w.meaningTh].filter(Boolean).join(" • "));
      add("span", "v-sentence", w.sentence);
      add("span", "v-srs", LingoQuiz.getSrsLabel(entryOf(w), progress.uiLang));
      card.onclick = () => LingoQuiz.speak(w.text, lang, progress.audioEnabled);
      el.vocabGrid.appendChild(card);
    });
    $v("vocab-count").textContent = !bank.length ? "" : found.length ? `แสดง ${Math.min(vocabShown, found.length).toLocaleString()} จาก ${found.length.toLocaleString()} คำ` : "ยังไม่มีคำศัพท์ในตัวกรองนี้";
    $v("vocab-more").hidden = vocabShown >= found.length;
    if (!bank.length) LingoWords.load(lang);
  }
  function renderStickersAndOutfits() {
    el.outfitGrid.innerHTML = "";
    OUTFITS.forEach((o) => {
      const unlocked = progress.level >= o.unlockLv;
      const selected = progress.outfitId === o.id && unlocked;
      const div = document.createElement("div");
      div.className = "outfit-card" + (unlocked ? "" : " locked") + (selected ? " selected" : "");
      div.innerHTML = `<span class="outfit-icon">${o.icon}</span><strong>${progress.uiLang === "en" ? o.nameEn : o.nameTh}</strong><small style="display:block;color:#607089;">${unlocked ? (selected ? "✓ ใส่อยู่" : "แตะเพื่อใส่") : `ปลดล็อก Lv.${o.unlockLv}`}</small>`;
      if (unlocked) {
        div.onclick = () => { progress.outfitId = o.id; saveProgress(); updateHomeStats(); renderStickersAndOutfits(); };
      }
      el.outfitGrid.appendChild(div);
    });
    el.stickerGrid.innerHTML = "";
    STICKERS.forEach((s) => {
      const unlocked = progress.stickers.includes(s.id);
      const div = document.createElement("div");
      div.className = "sticker-card " + (unlocked ? "unlocked" : "locked");
      div.innerHTML = `<span class="sticker-icon">${unlocked ? s.icon : "🔒"}</span><strong>${progress.uiLang === "en" ? s.nameEn : s.nameTh}</strong><small style="display:block;color:#607089;">${s.descTh}</small>`;
      el.stickerGrid.appendChild(div);
    });
  }

  // ========== Match State ==========
  let state = null;
  let rafId = null;
  let lastFrameMs = 0;
  let quizTimerId = null;
  const keysPressed = {};

  function createMatchState() {
    const map = getMapForCategory(progress.category);
    const mapPaths = getMapPaths(map.id);
    const hero = GAME_DATA.heroes.find((h) => h.id === progress.heroId) || GAME_DATA.heroes[0];
    const weapon = HERO_WEAPONS[hero.id] || HERO_WEAPONS.mochi;
    const diffCfg = GAME_DATA.difficulty[progress.difficulty];
    const allHeroes = GAME_DATA.heroes.slice();
    const allyPool = LingoQuiz.shuffle(allHeroes.filter((h) => h.id !== hero.id));
    const enemyPool = LingoQuiz.shuffle(allHeroes.filter((h) => h.id !== hero.id && (!allyPool[0] || progress.mode === "1v1" || h.id !== allyPool[0].id)));

    const bases = {
      star: {
        team: "star", isBase: true, x: map.bases.star.x, y: map.bases.star.y,
        hp: BASE_MAX_HP, maxHp: BASE_MAX_HP,
        attackRange: 19, attackDamage: 26, fireCooldown: 1.15, fireTimer: 0, hasTargetInRange: false,
      },
      leaf: {
        team: "leaf", isBase: true, x: map.bases.leaf.x, y: map.bases.leaf.y,
        hp: BASE_MAX_HP, maxHp: BASE_MAX_HP,
        attackRange: 19, attackDamage: 26, fireCooldown: 1.15, fireTimer: 0, hasTargetInRange: false,
      },
    };

    const towers = [];
    ["star", "leaf"].forEach((team) => {
      (map.towers[team] || []).forEach((t, idx) => {
        towers.push({
          id: t.id,
          team,
          lane: t.y < 50 ? "top" : "bottom",
          isHighGround: idx === (map.towers[team].length - 1) || (team === "star" ? t.x < 35 : t.x > 65),
          isTower: true,
          x: t.x, y: t.y,
          hp: TOWER_MAX_HP, maxHp: TOWER_MAX_HP,
          attackRange: 17.5, attackDamage: 20, fireCooldown: 1.25, fireTimer: 0,
          hasTargetInRange: false, collapsed: false,
        });
      });
    });

    const player = {
      id: "player", name: hero.name.th, team: "star", heroId: hero.id, hero, weapon,
      emoji: hero.emoji, color: hero.color, isPlayer: true, isMinion: false,
      x: bases.star.x + 3, y: bases.star.y, targetX: bases.star.x + 3, targetY: bases.star.y,
      tapMarkerTimer: 0, facing: "right", isMoving: false, walkPhase: 0,
      speed: HERO_SPEED, hp: HERO_MAX_HP, maxHp: HERO_MAX_HP,
      fireTimer: 0, respawnTimer: 0, respawnCount: 0,
      skillCharge: 0, skillHintReady: false, shieldTimer: 0, speedBoostTimer: 0,
      bubbleText: "", bubbleTimer: 0,
      inHealZone: false,
    };

    // เล่นเดี่ยว: 1 vs 1 | เล่นเป็นทีม: 3 vs 3 (ฮีโร่ไม่ซ้ำ)
    const allyCount = progress.mode === "3v3" ? 2 : 0;
    const enemyCount = progress.mode === "3v3" ? 3 : 1;
    const allies = allyCount > 0 ? LingoBots.createBotTeam("star", allyPool, bases.star, "normal", allyCount) : [];
    const enemies = LingoBots.createBotTeam("leaf", enemyPool, bases.leaf, diffCfg.aiSpeed, enemyCount);

    const catWords = getCategoryWords(progress.category);
    const allLangWords = LingoQuiz.getVocabPool ? LingoQuiz.getVocabPool(progress.targetLang, "all") : GAME_DATA.words;
    const prioritized = LingoQuiz.sortWordsForPractice(catWords, progress.srs, progress.targetLang);

    const laneCrystals = [
      { x: 28, y: mapPaths.top[1].y, lane: "top", rare: false },
      { x: 50, y: mapPaths.top[2].y, lane: "top", rare: true },
      { x: 72, y: mapPaths.top[3].y, lane: "top", rare: false },
      { x: 50, y: 50, lane: "mid", rare: true },
      { x: 28, y: mapPaths.bottom[1].y, lane: "bottom", rare: false },
      { x: 50, y: mapPaths.bottom[2].y, lane: "bottom", rare: true },
      { x: 72, y: mapPaths.bottom[3].y, lane: "bottom", rare: false },
    ];
    const mechId = map.mechanic && map.mechanic.id;
    const crystals = laneCrystals.map((sp, i) => ({
      id: `c_${i}`, x: sp.x, y: sp.y, lane: sp.lane, rare: sp.rare,
      active: true, respawnTimer: 0,
      hidden: mechId === "hidden_bushes" && i % 2 === 1,
      revealed: false,
      word: prioritized[i % prioritized.length],
    }));

    const isRelaxed = progress.matchDurationSec === 0;
    const duration = isRelaxed ? 0 : progress.matchDurationSec;

    return {
      running: true,
      pausedQuiz: false,
      map, mapPaths, mechId, diffCfg,
      timeLeft: duration,
      elapsedSec: 0,
      relaxedMode: isRelaxed,
      // RoV Wave schedule: เวฟแรกเกิดที่วินาที 0:10, ต่อไปทุกๆ 30 วินาที
      waveNumber: 0,
      waveTimer: MINION_FIRST_WAVE_SEC,
      announcedSiege: false,
      announcedUpgrade: false,
      superLanes: {
        star: { top: false, bottom: false }, // true เมื่อป้อมในของทีมชมพูในเลนนั้นแตก
        leaf: { top: false, bottom: false }, // true เมื่อป้อมในของทีมฟ้าในเลนนั้นแตก
      },
      bases, towers, player, allies, enemies,
      minions: [],
      projectiles: [],
      crystals,
      catWords,
      allLangWords,
      usedWordIds: new Set(), // กันคำถามซ้ำในตาเดียว
      retryQueue: [],
      vocabScore: 0,
      enemyVocabScore: 0,
      correctCount: 0,
      wrongCount: 0,
      playerKills: 0,
      healCount: 0,
      answerTimesSec: [],
      quizOpenedAtMs: 0,
      teamAssists: 0,
      bridgeTimer: 0,
      magicEyeTimer: 0,
      wrongWordsSet: new Map(),
      activeQuiz: null,
      particles: [],
      floatingTexts: [],
    };
  }

  const seenKey = () => `lingo_seen:${progress.targetLang}:${progress.category}`;
  function readSeen(key = seenKey()) { try { return new Set(JSON.parse(localStorage.getItem(key)) || []); } catch (_) { return new Set(); } }
  function markSeen(word) {
    const seen = readSeen();
    if (state.catWords.every((w) => seen.has(w.id))) seen.clear();
    if (state.catWords.some((w) => w.id === word.id)) seen.add(word.id);
    try { localStorage.setItem(seenKey(), JSON.stringify([...seen])); } catch (_) {}
  }
  // หยิบแบบไม่คืนกอง: ไม่ซ้ำในตา และเอาคำที่ยังไม่เคยเจอก่อน
  function nextWord() {
    const unused = (list) => list.filter((w) => !state.usedWordIds.has(w.id));
    const seen = readSeen();
    let pool = unused(state.catWords);
    const fresh = pool.filter((w) => !seen.has(w.id));
    if (fresh.length) pool = fresh;
    if (!pool.length) pool = unused(state.allLangWords);
    const picked = pool[Math.floor(Math.random() * pool.length)] || null;
    if (picked) state.usedWordIds.add(picked.id);
    return picked;
  }

  function spawnMinionWaveNow() {
    state.waveNumber += 1;
    state.waveTimer = MINION_WAVE_INTERVAL;
    state.minions.push(
      ...LingoBots.createMinionWave("star", state.mapPaths, state.waveNumber, {
        elapsedSec: state.elapsedSec,
        superLanes: state.superLanes.star,
      }),
      ...LingoBots.createMinionWave("leaf", state.mapPaths, state.waveNumber, {
        elapsedSec: state.elapsedSec,
        superLanes: state.superLanes.leaf,
      })
    );
    const hasSuper = state.superLanes.star.top || state.superLanes.star.bottom || state.superLanes.leaf.top || state.superLanes.leaf.bottom;
    const tag = hasSuper ? " + ซุปเปอร์ครีป!" : state.elapsedSec >= MINION_SIEGE_TIME_SEC ? " + รถถัง!" : "";
    showToast(`📣 เวฟที่ ${state.waveNumber}! ทหารบริวารออกเดินแล้ว${tag}`, 2800);
  }

  function spawnProjectile(shooter, tx, ty, damage, color, speed, sourceType, towerDamageMult) {
    const dx = tx - shooter.x;
    const dy = ty - shooter.y;
    const d = Math.hypot(dx, dy) || 1;
    if (sourceType === "tower") playSfx("towerHit");
    state.projectiles.push({
      team: shooter.team,
      owner: shooter,
      fromPlayer: !!shooter.isPlayer,
      sourceType: sourceType || "minion",
      towerDamageMult: towerDamageMult || 1.0,
      x: shooter.x, y: shooter.y,
      vx: (dx / d) * (speed || 38),
      vy: (dy / d) * (speed || 38),
      damage, color: color || "#5BC8F5",
      life: 1.4,
      r: sourceType === "hero" ? 1.9 : sourceType === "siege" || sourceType === "super" ? 2.1 : 1.4,
    });
  }

  function fireFor(u) {
    const foes = [...state.minions, ...state.enemies, ...state.towers, state.bases.leaf].filter((c) => c.team !== "star" && c.hp > 0 && LingoBots.dist(u.x, u.y, c.x, c.y) < 25);
    foes.sort((a, b) => LingoBots.dist(u.x, u.y, a.x, a.y) - LingoBots.dist(u.x, u.y, b.x, b.y));
    if (foes[0]) spawnProjectile(u, foes[0].x, foes[0].y, 14, "#38BDF8");
  }

  function firePlayerWeapon() {
    if (!state || !state.running || state.pausedQuiz) return;
    const pl = state.player;
    if (pl.respawnTimer > 0 || pl.fireTimer > 0) return;

    pl.fireTimer = pl.weapon.cooldown;
    if (window.LingoNet) window.LingoNet.fire();
    playSfx("shoot");

    let best = null;
    let bestD = pl.weapon.range + 6;
    const candidates = [
      ...state.minions.filter((m) => m.team === "leaf" && m.hp > 0 && !m.dying),
      ...state.enemies.filter((e) => e.respawnTimer <= 0 && e.hp > 0),
      ...state.towers.filter((t) => t.team === "leaf" && t.hp > 0),
    ];
    for (const c of candidates) {
      const d = LingoBots.dist(pl.x, pl.y, c.x, c.y);
      if (d <= bestD) { bestD = d; best = c; }
    }
    if (!best && LingoBots.dist(pl.x, pl.y, state.bases.leaf.x, state.bases.leaf.y) <= pl.weapon.range + 8) {
      best = state.bases.leaf;
    }

    let tx, ty;
    if (best) {
      tx = best.x; ty = best.y;
      pl.facing = tx >= pl.x ? "right" : "left";
    } else {
      const dirMap = { right: [1, 0], left: [-1, 0], up: [0, -1], down: [0, 1] };
      const vec = dirMap[pl.facing] || [1, 0];
      tx = pl.x + vec[0] * 20; ty = pl.y + vec[1] * 20;
    }

    spawnProjectile(pl, tx, ty, pl.weapon.damage, pl.weapon.color, pl.weapon.speed, "hero", 1.0);
    spawnBurst(pl.x + (tx - pl.x) * 0.08, pl.y + (ty - pl.y) * 0.08, pl.weapon.color, 5);
  }

  function spawnBurst(x, y, color, count) {
    const n = count || 12;
    for (let i = 0; i < n; i++) {
      const ang = (Math.PI * 2 * i) / n;
      state.particles.push({
        x, y, vx: Math.cos(ang) * (9 + Math.random() * 12), vy: Math.sin(ang) * (9 + Math.random() * 12),
        life: 0.65, color,
      });
    }
  }

  function addFloatingText(x, y, text, color) {
    state.floatingTexts.push({ x, y, text, color: color || "#0F172A", life: 1.25 });
  }

  function activateSkill() {
    if (!state || state.player.skillCharge < 100 || state.player.respawnTimer > 0) return;
    const hId = state.player.heroId;
    state.player.skillCharge = 0;
    state.teamAssists += 1;
    playSfx("skill");

    if (hId === "mochi") {
      state.player.skillHintReady = true;
      showToast("🐱 โมจิใช้ 'ใบ้คำ' — ข้อถัดไปตัดตัวเลือกผิดให้!");
    } else if (hId === "bubu") {
      state.player.shieldTimer = 8;
      state.allies.forEach((a) => (a.shieldTimer = 8));
      showToast("🐻 บูบูใช้ 'โล่หนังสือ' — กันโจมตี 8 วิ!");
    } else if (hId === "finn") {
      state.player.speedBoostTimer = 6;
      state.allies.forEach((a) => (a.speedBoostTimer = 6));
      showToast("🦊 ฟินน์ใช้ 'วิ่งลม' — เดินเร็วขึ้น +30%!");
    } else if (hId === "pip") {
      state.magicEyeTimer = 10;
      state.crystals.forEach((c) => { c.revealed = true; c.active = true; c.rare = true; });
      showToast("🦉 ปิ๊ปใช้ 'ตาวิเศษ' — เปิดดาวหายากทั้งสนาม!");
    } else if (hId === "luna") {
      state.player.hp = Math.min(state.player.maxHp, state.player.hp + 55);
      state.allies.forEach((a) => { if (a.respawnTimer <= 0) a.hp = Math.min(a.maxHp, a.hp + 55); });
      showToast("🐰 ลูน่าใช้ 'เพลงตื่น' — ฟื้นฟู HP +55!");
    } else if (hId === "coco") {
      state.bridgeTimer = 10;
      showToast("🤖 โคโค่ใช้ 'สะพานคำ' — ทางกลางสว่างไสว 10 วิ!");
    }
    spawnBurst(state.player.x, state.player.y, "#FFD93D", 14);
    updateHud();
  }

  // ========== HUD & Live Stats Panel ==========
  function updateHud() {
    if (!state) return;
    el.starBaseHpText.textContent = `${Math.max(0, Math.ceil(state.bases.star.hp))}`;
    el.starBaseHpBar.style.width = `${Math.max(0, (state.bases.star.hp / state.bases.star.maxHp) * 100)}%`;
    el.leafBaseHpText.textContent = `${Math.max(0, Math.ceil(state.bases.leaf.hp))}`;
    el.leafBaseHpBar.style.width = `${Math.max(0, (state.bases.leaf.hp / state.bases.leaf.maxHp) * 100)}%`;

    if (state.relaxedMode) {
      el.gameTimer.textContent = "∞ ไม่จับเวลา";
    } else {
      const t = Math.max(0, Math.ceil(state.timeLeft));
      el.gameTimer.textContent = `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
    }

    const wt = Math.max(0, Math.ceil(state.waveTimer));
    const waveLabel = state.waveNumber === 0 ? "เวฟแรก" : `เวฟ ${state.waveNumber + 1}`;
    el.waveTimerPill.textContent = `${waveLabel} ${String(Math.floor(wt / 60)).padStart(2, "0")}:${String(wt % 60).padStart(2, "0")}`;
    el.mapLabel.textContent = progress.uiLang === "en" ? state.map.name.en : state.map.name.th;
    el.catLabel.textContent = `หมวด: ${CATEGORY_SHORT_TH[progress.category] || progress.category}`;

    // แผงสถิติสด 4 ค่า (มุมขวาบนใต้แถบฐานชมพู)
    if (el.lsHeals) el.lsHeals.textContent = state.healCount;
    if (el.lsDeaths) el.lsDeaths.textContent = state.player.respawnCount;
    if (el.lsKills) el.lsKills.textContent = state.playerKills;
    if (el.lsCorrect) el.lsCorrect.textContent = state.correctCount;

    el.carriedLight.textContent = state.vocabScore;
    el.fireEmoji.textContent = state.player.weapon.emoji;
    el.fireName.textContent = progress.uiLang === "en" ? state.player.weapon.nameEn : state.player.weapon.nameTh;
    el.skillEmoji.textContent = state.player.hero.emoji;
    el.skillName.textContent = progress.uiLang === "en" ? state.player.hero.skill.name.en : state.player.hero.skill.name.th;
    el.skillCharge.textContent = `${Math.round(state.player.skillCharge)}%`;
    el.btnSkill.disabled = state.player.skillCharge < 100;
    el.btnSkill.style.setProperty("--ch", state.player.skillCharge);
    const fire = document.getElementById("btn-fire"), cd = Math.max(0, state.player.fireTimer || 0);
    fire.style.setProperty("--cd", Math.min(100, (cd / state.player.weapon.cooldown) * 100));
    fire.dataset.cd = cd > 0.05 ? cd.toFixed(1) : "";
    el.btnSkill.classList.toggle("ready", state.player.skillCharge >= 100);

    if (state.player.respawnTimer > 0) {
      el.respawnOverlay.classList.remove("hidden");
      el.respawnCountdown.textContent = Math.max(1, Math.ceil(state.player.respawnTimer));
      el.playerStatus.textContent = `💫 รอเกิดใหม่ที่ฐานใน ${Math.ceil(state.player.respawnTimer)} วิ`;
    } else {
      el.respawnOverlay.classList.add("hidden");
      const lowHp = state.player.hp < state.player.maxHp * 0.4;
      el.playerStatus.textContent = lowHp
        ? "💚 HP เหลือน้อย — เข้าฐานฟ้า (ซ้าย) เพื่อเติม HP!"
        : `HP ${Math.ceil(state.player.hp)}/${state.player.maxHp} • Space/F ยิง ${state.player.weapon.nameTh}`;
    }
  }

  // ========== Quiz Modal (Immediate Close on Answer Click!) ==========
  function moveCrystal(c) {
    const far = (p, d) => LingoBots.dist(c.x, c.y, p.x, p.y) && LingoBots.dist(x, y, p.x, p.y) >= d;
    let x, y;
    for (let i = 0; i < 200; i++) {
      x = 12 + Math.random() * 76; y = 14 + Math.random() * 72;
      if (LingoBots.dist(x, y, c.x, c.y) >= 20 && far(state.bases.star, 20) && far(state.bases.leaf, 20) &&
          state.towers.every((t) => far(t, 8)) && state.crystals.every((o) => o === c || LingoBots.dist(x, y, o.x, o.y) >= 9)) break;
      x = 50; y = c.y < 50 ? 72 : 28;
    }
    Object.assign(c, { x, y, revealed: false });
  }

  function openQuizForCrystal(crystal) {
    if (!state || state.activeQuiz) return;
    playSfx("pickup");
    crystal.active = false;
    crystal.respawnTimer = 8;
    moveCrystal(crystal);
    window.LingoNet?.gem(state.crystals.indexOf(crystal), crystal.x, crystal.y);

    const word = crystal.word || nextWord();
    if (!word) { showToast("ตานี้ใช้คำครบทุกคำแล้ว", 2500); return; }
    markSeen(word);
    crystal.word = nextWord();

    const q = LingoQuiz.buildQuestion(word, state.catWords, progress.difficulty, progress.targetLang, progress.uiLang);
    state.activeQuiz = { q, crystal, attempts: 0, usedHint: false, selectedTiles: [], resolved: false };
    state.quizOpenedAtMs = Date.now();
    state.pausedQuiz = true;
    state.player.shieldTimer = Math.max(state.player.shieldTimer, 2.5);

    if (el.quizCatBadge) el.quizCatBadge.textContent = `หมวด: ${CATEGORY_SHORT_TH[word.category] || word.category}`;
    const srsEntry = progress.srs[LingoQuiz.getSrsKey(word.id, progress.targetLang)];
    el.quizSrsBadge.textContent = LingoQuiz.getSrsLabel(srsEntry, progress.uiLang);
    el.quizSrsBadge.classList.remove("hidden");

    renderQuizModal();
    el.modalQuiz.classList.remove("hidden");
    LingoQuiz.speak(q.speakText, q.targetLang, progress.audioEnabled);

    clearInterval(quizTimerId);
    if (q.timeLimitSec > 0) {
      let rem = q.timeLimitSec;
      el.quizTimer.textContent = `${rem}s`;
      el.quizTimer.classList.remove("hidden");
      quizTimerId = setInterval(() => {
        if (!state || !state.activeQuiz || state.activeQuiz.resolved) { clearInterval(quizTimerId); return; }
        rem -= 1;
        el.quizTimer.textContent = `${Math.max(0, rem)}s`;
        if (rem <= 0) {
          clearInterval(quizTimerId);
          resolveQuizAndCloseImmediately(false, `⏱️ หมดเวลา — "${q.answerText}" (${q.translationText})`);
        }
      }, 1000);
    } else {
      el.quizTimer.classList.add("hidden");
    }
  }

  function renderQuizModal() {
    const { q } = state.activeQuiz;
    el.quizFeedback.classList.add("hidden");
    el.btnQuizHint.classList.toggle("hidden", !state.diffCfg.hints.allowHintButton || progress.difficulty === "easy");

    const hintHtml = progress.difficulty === "easy"
      ? `<div class="quiz-hint-text">${q.hintText}</div>`
      : `<div class="quiz-hint-text" id="quiz-dynamic-hint"></div>`;
    el.quizPrompt.innerHTML = `<div class="quiz-emoji">${q.promptEmoji}</div><div class="quiz-question">${q.promptTitle}</div>${hintHtml}`;
    el.quizBody.innerHTML = "";

    if (q.type === "image_choice" || q.type === "audio_choice") {
      const grid = document.createElement("div");
      grid.className = "choice-grid" + (q.options.length >= 3 ? " cols-3" : "");
      let eliminatedIdx = -1;
      if (state.player.skillHintReady) {
        eliminatedIdx = q.options.findIndex((o) => !o.isCorrect);
        state.player.skillHintReady = false;
      }
      q.options.forEach((opt, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "choice-btn" + (opt.isEmojiOnly ? " emoji-choice" : "") + (idx === eliminatedIdx ? " eliminated" : "");
        btn.textContent = opt.label;
        btn.onclick = () => {
          if (!state || !state.activeQuiz || state.activeQuiz.resolved) return;
          // ปิดหน้าต่างคำถามทันทีเมื่อคลิกคำตอบ (ทั้งถูกและผิด) และแจ้งผลเป็น Toast ลอยมุมบน
          resolveQuizAndCloseImmediately(opt.isCorrect);
        };
        grid.appendChild(btn);
      });
      el.quizBody.appendChild(grid);
    } else {
      const answerBox = document.createElement("div");
      answerBox.className = "scramble-answer";
      const poolBox = document.createElement("div");
      poolBox.className = "scramble-pool";
      const ctrlRow = document.createElement("div");
      ctrlRow.className = "action-bar";
      const btnClear = document.createElement("button");
      btnClear.type = "button"; btnClear.className = "btn-secondary btn-sm"; btnClear.textContent = "ล้างคำตอบ";
      const selected = state.activeQuiz.selectedTiles;

      function syncScramble() {
        answerBox.innerHTML = "";
        selected.forEach((t, idx) => {
          const b = document.createElement("button");
          b.type = "button"; b.className = "tile-btn"; b.textContent = t.text;
          b.onclick = () => { selected.splice(idx, 1); syncScramble(); };
          answerBox.appendChild(b);
        });
        poolBox.querySelectorAll(".tile-btn").forEach((pb) => {
          pb.classList.toggle("used", selected.some((s) => s.id === pb.dataset.id));
        });
      }
      q.tiles.forEach((tile) => {
        const b = document.createElement("button");
        b.type = "button"; b.className = "tile-btn"; b.dataset.id = tile.id; b.textContent = tile.text;
        b.onclick = () => {
          if (state?.activeQuiz?.selectedTiles !== selected || selected.includes(tile)) return;
          selected.push(tile); syncScramble();
          if (selected.length === q.tokens.length) resolveQuizAndCloseImmediately(selected.map((t) => t.text).join(q.tileMode === "words" ? " " : "") === q.answerText);
        };
        poolBox.appendChild(b);
      });
      btnClear.onclick = () => { selected.length = 0; syncScramble(); };
      if (state.player.skillHintReady && q.tokens.length > 0) {
        const firstTile = q.tiles.find((t) => t.text === q.tokens[0]);
        if (firstTile) selected.push(firstTile);
        state.player.skillHintReady = false;
      }
      ctrlRow.appendChild(btnClear); 
      el.quizBody.appendChild(answerBox); el.quizBody.appendChild(poolBox); el.quizBody.appendChild(ctrlRow);
      syncScramble();
    }
  }

  function resolveQuizAndCloseImmediately(isCorrect, customMsg) {
    if (state?.activeQuiz) { const st = LingoMatch.stats(state.player); st.wordsTotal++; if (isCorrect) st.wordsCorrect++; }
    const scoreBefore = state ? state.vocabScore : 0;
    if (window.LingoNet) setTimeout(() => { if (state) window.LingoNet.score(state.vocabScore - scoreBefore); }, 0);
    const aq = state.activeQuiz;
    if (!aq || aq.resolved) return;
    aq.resolved = true;
    clearInterval(quizTimerId);

    const elapsedSec = Math.max(0.4, (Date.now() - state.quizOpenedAtMs) / 1000);
    state.answerTimesSec.push(elapsedSec);
    const q = aq.q;

    if (isCorrect) {
      state.correctCount += 1;
      LingoQuiz.recordSrsResult(progress.srs, q.word.id, q.targetLang, true);
      saveProgress();
      const pts = (aq.crystal.rare ? 20 : 10) + (!aq.usedHint ? 10 : 0);
      state.vocabScore += pts;
      state.player.skillCharge = Math.min(100, state.player.skillCharge + 35);
      state.player.hp = Math.min(state.player.maxHp, state.player.hp + 12);
      playSfx("correct");
      spawnBurst(state.player.x, state.player.y, "#FFD93D", 14);
      addFloatingText(state.player.x, state.player.y - 6, `+${pts} 📚`, "#B45309");
      showQuizToast(`✅ ถูก! "${q.answerText}" = ${q.translationText} (+${pts})`, false, 3000);
    } else {
      state.wrongCount += 1;
      state.wrongWordsSet.set(q.word.id, q.word);
      if (!state.retryQueue.some((w) => w.id === q.word.id)) state.retryQueue.push(q.word);
      LingoQuiz.recordSrsResult(progress.srs, q.word.id, q.targetLang, false);
      saveProgress();
      playSfx("retry");
      showQuizToast(customMsg || `❌ เฉลย: "${q.answerText}" = ${q.translationText}`, true, 3200);
    }

    LingoQuiz.speak(q.answerText, q.targetLang, progress.audioEnabled);
    closeQuizModal();
    updateHud();
  }

  function closeQuizModal() {
    clearInterval(quizTimerId);
    el.modalQuiz.classList.add("hidden");
    if (state) { state.activeQuiz = null; state.pausedQuiz = false; }
  }

  // ========== Win / Loss & RoV Summary Screen ==========
  function checkMatchEnd() {
    if (!state || !state.running) return;
    if (state.bases.leaf.hp <= 0) {
      endMatch("victory", "ฐานชมพูแตกแล้ว!");
    } else if (state.bases.star.hp <= 0) {
      endMatch("defeat", "ฐานฟ้าถูกตีแตก!");
    } else if (!state.relaxedMode && state.timeLeft <= 0) {
      const avgStar = state.answerTimesSec.length > 0
        ? state.answerTimesSec.reduce((a, b) => a + b, 0) / state.answerTimesSec.length
        : 99;
      if (state.vocabScore > state.enemyVocabScore) {
        endMatch("victory", "หมดเวลา! คะแนนคำศัพท์ฝ่ายคุณสูงกว่า");
      } else if (state.vocabScore < state.enemyVocabScore) {
        endMatch("defeat", "หมดเวลา! คะแนนคำศัพท์ฝั่งตรงข้ามสูงกว่า");
      } else {
        endMatch(avgStar <= 6 ? "victory" : "defeat", "หมดเวลา! วัดกันที่ความเร็วในการตอบเฉลี่ย");
      }
    }
  }

  function endMatch(outcome, reasonText) {
    if (!state.running) return;
    state.running = false;
    const seconds = Math.round((performance.now() - state.startedAt) / 1000);
    stopBgm();
    cancelAnimationFrame(rafId);
    closeQuizModal();

    const won = outcome === "victory";
    playSfx(won ? "win" : "lose");

    const starsEarned = won ? 3 : state.correctCount >= 5 ? 1 : 0;
    const xpEarned = state.correctCount * 12 + state.teamAssists * 15 + state.playerKills * 6 + (won ? 45 : 20);
    const totalAttempts = state.correctCount + state.wrongCount;
    const accuracy = totalAttempts > 0 ? Math.round((state.correctCount / totalAttempts) * 100) : 0;
    const avgSec = state.answerTimesSec.length > 0
      ? (state.answerTimesSec.reduce((a, b) => a + b, 0) / state.answerTimesSec.length).toFixed(1)
      : "0.0";

    const prevLevel = progress.level;
    progress.stars += starsEarned;
    progress.xp += xpEarned;
    progress.matchesPlayed += 1;
    progress.recentAccuracies = [...(progress.recentAccuracies || []), accuracy].slice(-2);
    if (!progress.mapsPlayed.includes(state.map.id)) progress.mapsPlayed.push(state.map.id);
    while (progress.level < 30 && progress.xp >= xpForNextLevel(progress.level)) {
      progress.xp -= xpForNextLevel(progress.level);
      progress.level += 1;
    }

    const newlyUnlocked = [];
    function grantSticker(id) {
      if (!progress.stickers.includes(id)) {
        progress.stickers.push(id);
        const st = STICKERS.find((s) => s.id === id);
        if (st) newlyUnlocked.push(`🏅 สติกเกอร์ใหม่: ${st.icon} ${st.nameTh}`);
      }
    }
    const learnedWords = Object.values(progress.srs).filter((e) => e && e.correctCount > 0).length;
    grantSticker("first_match");
    if (won) grantSticker("first_win");
    if (accuracy >= 80 && totalAttempts >= 2) grantSticker("sharp_mind");
    if (state.teamAssists >= 3) grantSticker("team_helper");
    if (learnedWords >= 10) grantSticker("vocab_10");
    if (learnedWords >= 30) grantSticker("vocab_30");
    if (progress.mapsPlayed.length >= 3) grantSticker("explorer_all");
    if (progress.level >= 5) grantSticker("level_5");
    OUTFITS.forEach((o) => {
      if (prevLevel < o.unlockLv && progress.level >= o.unlockLv) {
        newlyUnlocked.push(`👗 ปลดล็อกชุดใหม่: ${o.icon} ${o.nameTh} (Lv.${o.unlockLv})`);
      }
    });

    const reviewArr = Array.from(state.wrongWordsSet.values());
    saveProgress();

    el.resultBanner.className = "result-banner " + (won ? "victory" : "defeat");
    el.resultTitle.textContent = won ? "🏆 VICTORY (ชนะ)" : "💙 DEFEAT (แพ้)";
    el.resultSubtitle.textContent = `${reasonText} • ฐานฟ้า ${Math.max(0, Math.ceil(state.bases.star.hp))} : ${Math.max(0, Math.ceil(state.bases.leaf.hp))} ฐานชมพู`;
    if (progress.userName) el.resultSubtitle.textContent += ` • ผู้เล่น: ${progress.userName}`;
    el.resVocabScore.textContent = `${state.vocabScore}`;
    el.resAvgSpeed.textContent = `${avgSec}s`;
    el.resRespawns.textContent = `${state.player.respawnCount}`;
    el.resStars.textContent = `+${starsEarned}`;
    el.resKills.textContent = `${state.playerKills}`;
    el.resAccuracy.textContent = `${accuracy}%`;
    el.resLevelLabel.textContent = `Level ${progress.level}`;
    const need = xpForNextLevel(progress.level);
    el.resXpProgress.textContent = `${progress.xp} / ${need} XP`;
    el.resXpFill.style.width = `${Math.min(100, (progress.xp / need) * 100)}%`;

    if (newlyUnlocked.length > 0) {
      el.resUnlocks.innerHTML = newlyUnlocked.join("<br/>");
      el.resUnlocks.classList.remove("hidden");
    } else {
      el.resUnlocks.classList.add("hidden");
    }

    el.resAdaptive.classList.add("hidden");
    el.reviewList.innerHTML = "";
    const lang = progress.targetLang;
    const sub = lang === "th" ? "en" : "th";
    const displayList = reviewArr.length > 0 ? reviewArr : state.catWords.slice(0, 4);
    displayList.forEach((w) => {
      const srsEntry = progress.srs[LingoQuiz.getSrsKey(w.id, lang)];
      const mainW = getWordText(w, lang);
      const subW = getWordText(w, sub);
      const rd = (w.reading && w.reading[lang]) || "";
      const div = document.createElement("div");
      div.className = "review-item";
      div.innerHTML = `<div><strong>${w.emoji} ${mainW}</strong><small>${rd ? rd + " • " : ""}${subW} • ${LingoQuiz.getSrsLabel(srsEntry, progress.uiLang)}</small></div><span>🔊</span>`;
      div.onclick = () => LingoQuiz.speak(mainW, lang, progress.audioEnabled);
      el.reviewList.appendChild(div);
    });

    LingoMatch.summary(state, won, (u) => (u.isPlayer ? progress.userName : u.netName) || GAME_DATA.heroes.find((h) => h.id === u.heroId)?.name.th, seconds);
    el.resKills.textContent = LingoMatch.stats(state.player).heroKills;
    LingoMatch.banner(won, () => showScreen("result"));
  }

  // ========== Canvas Rendering (Solid Crisp Alpha = 1.0!) ==========
  function resizeCanvas() {
    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(320, Math.floor(rect.width * dpr));
    canvas.height = Math.max(200, Math.floor(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const ZOOM = 1.8;
  function drawMinimap(w, h) {
    const mw = Math.min(170, w * 0.19), mh = mw * 0.52, x = 10, y = 70;
    const bg = imgCache[MAP_IMAGES[state.map.id]];
    const dot = (u, color, r) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x + (u.x / 100) * mw, y + (u.y / 100) * mh, r, 0, Math.PI * 2); ctx.fill(); };
    ctx.save();
    ctx.fillStyle = "#1E293B"; ctx.fillRect(x - 3, y - 3, mw + 6, mh + 6);
    if (bg && bg.loaded) ctx.drawImage(bg.img, x, y, mw, mh);
    [...state.towers, state.bases.star, state.bases.leaf].forEach((t) => dot(t, t.hp <= 0 ? "#6B7280" : t.team === "star" ? "#0369A1" : "#BE185D", 3.5));
    [...state.allies, ...state.enemies].forEach((u) => { if (u.respawnTimer <= 0) dot(u, u.team === "star" ? "#38BDF8" : "#F472B6", 4); });
    dot(state.player, "#FDE047", 5);
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 2;
    ctx.strokeRect(x + (state.cam.x - 0.5 / ZOOM) * mw, y + (state.cam.y - 0.5 / ZOOM) * mh, mw / ZOOM, mh / ZOOM);
    ctx.restore();
  }

  function toPx(xPct, yPct) {
    const w = canvas.parentElement.clientWidth || 1280;
    const h = canvas.parentElement.clientHeight || 640;
    return { x: (xPct / 100) * w, y: (yPct / 100) * h, w, h };
  }

  function drawHpBar(cx, cy, width, height, hp, maxHp, fillColor) {
    ctx.save();
    ctx.globalAlpha = 1.0;
    const ratio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.fillRect(cx - width / 2 - 1, cy - 1, width + 2, height + 2);
    ctx.fillStyle = fillColor;
    ctx.fillRect(cx - width / 2, cy, width * ratio, height);
    ctx.restore();
  }

  function drawLabelPill(text, cx, cy, textColor) {
    ctx.save();
    ctx.globalAlpha = 1.0;
    ctx.font = "bold 12px sans-serif";
    const tw = ctx.measureText(text).width;
    const pw = tw + 14;
    const ph = 20;
    const px = cx - pw / 2;
    const py = cy - ph / 2;
    ctx.fillStyle = "rgba(15, 23, 42, 0.84)";
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(px, py, pw, ph, 10);
    else ctx.rect(px, py, pw, ph);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = textColor || "#FFFFFF";
    ctx.fillText(text, cx, cy + 0.5);
    ctx.restore();
  }

  function drawMap(w, h, time) {
    ctx.save();
    ctx.globalAlpha = 1.0;
    const bgSrc = MAP_IMAGES[state.map.id];
    const cached = bgSrc ? imgCache[bgSrc] : null;
    if (cached && cached.loaded && !cached.failed) {
      ctx.drawImage(cached.img, 0, 0, w, h);
    } else {
      ctx.fillStyle = state.map.bgColor;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();

    // ไม่วาดเส้นถนนสีขาวโปร่งแสงปลอมทับพื้นหลังแมพ! (ใช้เฉพาะเอฟเฟกต์สกิลสะพานคำเมื่อกดใช้)
    // ซากป้อมแบนๆ สีเทาเข้มเมื่อป้อมเลน HP <= 0
    state.towers.forEach((tw) => {
      if (tw.hp > 0) return;
      const p = toPx(tw.x, tw.y);
      const rx = w * 0.037, ry = h * 0.085;
      const blob = (x, y, a, b, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, y, a, b, 0, 0, Math.PI * 2); ctx.fill(); };
      ctx.save();
      blob(p.x, p.y - h * 0.015, rx, ry, "#5B6472");
      blob(p.x, p.y + h * 0.015, rx * 0.8, ry * 0.45, "#374151");
      [[-0.55, 0.2], [0.45, 0.35], [0.05, -0.3], [-0.2, 0.55], [0.6, -0.15]].forEach(([dx, dy], k) => blob(p.x + rx * dx, p.y + ry * dy, rx * (0.2 + (k % 2) * 0.08), ry * 0.14, k % 2 ? "#9CA3AF" : "#1F2937"));
      if (!tw.brokenAt) tw.brokenAt = time;
      const age = time - tw.brokenAt;
      if (age < 1.6) for (let k = 0; k < 6; k++) blob(p.x + Math.cos(k * 2.1) * rx * age, p.y - h * 0.08 * age - (k % 3) * 10, 10 + age * 12, 10 + age * 12, `rgba(203,213,225,${0.8 - age / 2})`);
      ctx.restore();
      drawLabelPill("ป้อมแตกแล้ว", p.x, p.y - 16, "#E2E8F0");
    });

    // ป้อมที่ยังอยู่ + วงระยะยิง + หลอด HP + ป้ายฐานฟ้า/ฐานชมพูมีพื้นหลังเข้มบางๆ
    const allStructures = [...state.towers, state.bases.star, state.bases.leaf];
    allStructures.forEach((st) => {
      if (!st || st.hp <= 0) return;
      const p = toPx(st.x, st.y);
      const isStar = st.team === "star";

      if (st.hasTargetInRange) {
        const rangePx = (st.attackRange / 100) * Math.min(w, h) * 1.1;
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + 8, rangePx, rangePx * 0.62, 0, 0, Math.PI * 2);
        ctx.fillStyle = isStar ? "rgba(56, 189, 248, 0.14)" : "rgba(244, 114, 182, 0.14)";
        ctx.fill();
        ctx.strokeStyle = isStar ? "rgba(56, 189, 248, 0.80)" : "rgba(244, 114, 182, 0.80)";
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.stroke();
        ctx.restore();
      }

      if (st.isBase) {
        ctx.save();
        ctx.globalAlpha = 1.0;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + 18, Math.max(24, h * 0.055), Math.max(10, h * 0.025), 0, 0, Math.PI * 2);
        ctx.strokeStyle = isStar ? "#38BDF8" : "#F472B6";
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
        drawHpBar(p.x, p.y - 44, 72, 9, st.hp, st.maxHp, isStar ? "#38BDF8" : "#EC4899");
        drawLabelPill(isStar ? `ฐานฟ้า ${Math.ceil(st.hp)}` : `ฐานชมพู ${Math.ceil(st.hp)}`, p.x, p.y - 60, isStar ? "#7DD3FC" : "#F9A8D4");
      } else {
        const lit = Math.ceil((st.hp / st.maxHp) * 5);
        for (let k = 0; k < 5; k++) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(p.x + (k - 2) * 11, p.y - h * 0.11 - (k === 2 ? 6 : Math.abs(k - 2) === 1 ? 4 : 0), 4.5, 0, Math.PI * 2);
          ctx.fillStyle = k < lit ? (isStar ? "#BAF2FF" : "#FFD0F4") : "rgba(30,41,59,0.55)";
          ctx.shadowColor = isStar ? "#0EA5E9" : "#D946EF";
          ctx.shadowBlur = k < lit ? 12 : 0;
          ctx.fill();
          ctx.restore();
        }
        drawHpBar(p.x, p.y - 38, 48, 7, st.hp, st.maxHp, isStar ? "#38BDF8" : "#EC4899");
      }
    });

    if (state.player.tapMarkerTimer > 0) {
      const tp = toPx(state.player.targetX, state.player.targetY);
      const r = 10 + (1 - state.player.tapMarkerTimer) * 18;
      ctx.save();
      ctx.globalAlpha = Math.max(0, state.player.tapMarkerTimer * 0.9);
      ctx.beginPath();
      ctx.ellipse(tp.x, tp.y, r, r * 0.5, 0, 0, Math.PI * 2);
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawStarShape(cx, cy, spikes, outerR, innerR, fill, stroke) {
    let rot = (Math.PI / 2) * 3;
    const step = Math.PI / spikes;
    ctx.beginPath();
    ctx.moveTo(cx, cy - outerR);
    for (let i = 0; i < spikes; i++) {
      ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
      rot += step;
      ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
      rot += step;
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }

  function drawGemShape(cx, cy, r, fill, highlight, stroke) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 1.15);
    ctx.lineTo(cx + r * 0.85, cy - r * 0.1);
    ctx.lineTo(cx, cy + r * 1.05);
    ctx.lineTo(cx - r * 0.85, cy - r * 0.1);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = stroke;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.85);
    ctx.lineTo(cx + r * 0.35, cy - r * 0.1);
    ctx.lineTo(cx, cy + r * 0.45);
    ctx.lineTo(cx - r * 0.35, cy - r * 0.1);
    ctx.closePath();
    ctx.fillStyle = highlight;
    ctx.fill();
  }

  function drawCrystals(time) {
    const shortCat = CATEGORY_SHORT_TH[progress.category] || "คำศัพท์";
    state.crystals.forEach((c) => {
      if (!c.active) return;
      const p = toPx(c.x, c.y);
      const bob = Math.sin(time * 3.8 + p.x) * 3;
      ctx.save();
      ctx.globalAlpha = 1.0;
      ctx.shadowColor = "rgba(15,23,42,0.85)";
      ctx.shadowBlur = 5;
      ctx.shadowOffsetY = 3;

      if (c.hidden && !c.revealed && state.magicEyeTimer <= 0) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 18, 0, Math.PI * 2);
        ctx.fillStyle = "#22C55E";
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = "#14532D";
        ctx.stroke();
        ctx.restore();
        return;
      }

      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 18, 12, 5, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(15, 23, 42, 0.38)";
      ctx.fill();

      if (c.rare) {
        drawStarShape(p.x, p.y + bob, 5, 17, 8, "#FACC15", "#78350F");
        ctx.beginPath();
        ctx.arc(p.x - 3, p.y + bob - 4, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = "#FFFFFF";
        ctx.fill();
      } else {
        drawGemShape(p.x, p.y + bob, 14, "#0EA5E9", "#BAE6FD", "#0F172A");
      }
      ctx.restore();

      // ป้ายหมวดคำศัพท์เหนือคริสตัลคำ
      drawLabelPill(shortCat, p.x, p.y - 26 + bob, c.rare ? "#FDE047" : "#7DD3FC");
    });
  }

  function pickMinionFrameKey(m, time) {
    if (m.dying) return m.deathTimer > 0.45 ? "fall" : "down";
    if (m.hitTimer > 0) return "hit";
    if (m.shootTimer > 0) return `shoot_${Math.floor(time * 8) % 2}`;
    if (m.isMoving) return `walk_${Math.floor((m.walkPhase || 0) * 1.1) % 4}`;
    if (m.facing === "up") return "idle_back";
    if (m.facing === "left") return "idle_left";
    if (m.facing === "right") return "idle_right";
    return "idle_front";
  }

  function drawMinions(time) {
    state.minions.forEach((m) => {
      const p = toPx(m.x, m.y);
      const isStar = m.team === "star";
      const scale = m.scale || 1.0;
      const baseH = (m.role === "vanguard" ? 70 : 64) * scale;
      const bob = m.dying ? 0 : m.isMoving ? Math.abs(Math.sin((m.walkPhase || 0) * 1.3)) * -4 : 0;
      const footY = p.y + baseH * 0.32;
      const alpha = m.dying ? Math.max(0.2, Math.min(1, m.deathTimer / 0.85)) : 1.0;

      ctx.save();
      ctx.globalAlpha = 1.0;

      // เงาใต้เท้า + วงแหวนสีทีมชัดเจน
      ctx.beginPath();
      ctx.ellipse(p.x, footY, baseH * 0.30, baseH * 0.10, 0, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(15, 23, 42, 0.36)";
      ctx.fill();

      ctx.beginPath();
      ctx.ellipse(p.x, footY, baseH * 0.34, baseH * 0.12, 0, 0, Math.PI * 2);
      ctx.strokeStyle = m.isSuper ? "#FACC15" : m.isSiege ? "#FB923C" : (isStar ? "#0EA5E9" : "#EC4899");
      ctx.lineWidth = m.isSuper || m.isSiege ? 3.5 : 2.6;
      ctx.stroke();

      const key = pickMinionFrameKey(m, time);
      const entry = minionFrames[m.team] && minionFrames[m.team][key];
      const flipX = m.facing === "left" && !m.dying && (m.isMoving || m.shootTimer > 0);
      if (entry && entry.loaded && !entry.failed) {
        const img = entry.img;
        const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
        const drawW = Math.min(baseH * 1.3, baseH * aspect);
        ctx.save();
        ctx.globalAlpha = 1.0;
        ctx.translate(p.x, footY + bob);
        if (flipX) ctx.scale(-1, 1);
        ctx.drawImage(img, -drawW / 2, -baseH + 4, drawW, baseH);
        ctx.restore();
      }
      ctx.restore();

      if (!m.dying) {
        const barColor = m.isSuper ? "#FACC15" : m.isSiege ? "#FB923C" : (isStar ? "#38BDF8" : "#EC4899");
        drawHpBar(p.x, footY - baseH - 6 + bob, m.isSuper ? 48 : 36, 5.5, m.hp, m.maxHp, barColor);
        if (m.isSuper) drawLabelPill("ซุปเปอร์ครีป", p.x, footY - baseH - 20 + bob, "#FDE047");
        else if (m.isSiege) drawLabelPill("รถถัง", p.x, footY - baseH - 20 + bob, "#FDBA74");
      }
    });
  }

  function pickSpriteFrameIndex(u) {
    if (u.respawnTimer > 0) return 7;
    if (!u.isMoving) return 0;
    const alt = Math.floor((u.walkPhase || 0) * 0.7) % 2;
    if (u.facing === "up") return alt === 0 ? 6 : 3;
    if (u.facing === "left" || u.facing === "right") return alt === 0 ? 4 : 5;
    return alt === 0 ? 1 : 2;
  }

  function drawHero(u, time) {
    const p = toPx(u.x, u.y);
    const baseSize = u.isPlayer ? Math.max(70, Math.min(128, p.h * 0.175)) : Math.max(62, Math.min(112, p.h * 0.155));
    const bob = u.respawnTimer > 0 ? 0 : u.isMoving ? Math.abs(Math.sin((u.walkPhase || 0) * 1.4)) * -6 : Math.sin(time * 2.4 + p.x) * 1.5;
    const footY = p.y + baseSize * 0.28;

    ctx.save();
    ctx.globalAlpha = 1.0;

    ctx.beginPath();
    ctx.ellipse(p.x, footY, baseSize * 0.30, baseSize * 0.10, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(15, 23, 42, 0.34)";
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(p.x, footY, baseSize * 0.34, baseSize * 0.13, 0, 0, Math.PI * 2);
    ctx.strokeStyle = u.team === "star" ? "#38BDF8" : "#EC4899";
    ctx.lineWidth = u.isPlayer ? 3.5 : 2.5;
    ctx.stroke();

    if (u.isPlayer) {
      const outfit = getActiveOutfit();
      if (outfit.aura) {
        ctx.beginPath();
        ctx.ellipse(p.x, footY, baseSize * 0.44, baseSize * 0.18, 0, 0, Math.PI * 2);
        ctx.fillStyle = outfit.aura;
        ctx.fill();
      }
    }

    const frameIdx = pickSpriteFrameIndex(u);
    const frames = heroFrames[u.heroId];
    const entry = frames && frames[frameIdx];
    const flipX = u.facing === "left" && u.respawnTimer <= 0;

    if (entry && entry.loaded && !entry.failed) {
      const img = entry.img;
      const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
      const drawW = Math.min(baseSize * 1.15, baseSize * aspect);
      ctx.save();
      ctx.globalAlpha = 1.0;
      ctx.translate(p.x, footY + bob);
      if (flipX) ctx.scale(-1, 1);
      ctx.drawImage(img, -drawW / 2, -baseSize + 6, drawW, baseSize);
      ctx.restore();
    } else {
      ctx.font = `${Math.round(baseSize * 0.62)}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
        ctx.fillStyle = "#000";
      ctx.fillText(u.respawnTimer > 0 ? "💫" : u.emoji, p.x, footY + bob);
    }

    if (u.shieldTimer > 0) {
      ctx.beginPath();
      ctx.arc(p.x, footY - baseSize * 0.42 + bob, baseSize * 0.56, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(56, 189, 248, 0.90)";
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.restore();

    const hpY = footY - baseSize - 10 + bob;
    drawHpBar(p.x, hpY, 48, 6, u.hp, u.maxHp, u.team === "star" ? "#38BDF8" : "#F59E0B");
    const label = (u.team === "star" ? "★ " : "🌸 ") + ((u.isPlayer ? progress.userName : u.netName) || GAME_DATA.heroes.find((h) => h.id === u.heroId)?.name.th);
    drawLabelPill(label, p.x, hpY - 12, u.team === "star" ? "#7DD3FC" : "#F9A8D4");

    if (u.bubbleText) {
      drawLabelPill(u.bubbleText, p.x, hpY - 36, "#FFFFFF");
    }
  }

  function drawProjectiles() {
    state.projectiles.forEach((pr) => {
      const p = toPx(pr.x, pr.y);
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.arc(p.x, p.y, pr.sourceType === "hero" ? 10 : 7.5, 0, Math.PI * 2);
      ctx.fillStyle = pr.color;
      ctx.fill();
      ctx.globalAlpha = 1.0;
      ctx.beginPath();
      ctx.arc(p.x, p.y, pr.sourceType === "hero" ? 6 : 4.5, 0, Math.PI * 2);
      ctx.fillStyle = pr.color;
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = "#FFFFFF";
      ctx.stroke();
      ctx.restore();
    });
  }

  function drawParticles(dt) {
    ctx.save();
    ctx.globalAlpha = 1.0;
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) { state.particles.splice(i, 1); continue; }
      pt.x += pt.vx * dt; pt.y += pt.vy * dt;
      const p = toPx(pt.x, pt.y);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5 * pt.life, 0, Math.PI * 2);
      ctx.fillStyle = pt.color;
      ctx.fill();
    }
    for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
      const ft = state.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) { state.floatingTexts.splice(i, 1); continue; }
      ft.y -= 6 * dt;
      const p = toPx(ft.x, ft.y);
      ctx.font = "bold 15px sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#FFFFFF";
      ctx.strokeText(ft.text, p.x, p.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, p.x, p.y);
    }
    ctx.restore();
  }

  // ========== Main Loop ==========
  function gameTick(nowMs) {
    if (!state || !state.running) return;
    const dt = Math.min(0.05, (nowMs - lastFrameMs) / 1000 || 0.016);
    lastFrameMs = nowMs;

    if (!breakNotified && (Date.now() - sessionStartMs) / 60000 >= BREAK_MIN) {
      breakNotified = true;
      showToast("🌸 เล่นมา 20 นาทีแล้ว พักสายตาสักแป๊บนะ!", 5000);
    }

    if (!state.pausedQuiz) {
      if (state.bases.leaf.hp <= 0 || state.bases.star.hp <= 0) { checkMatchEnd(); return; }
      state.elapsedSec += dt;
      if (!state.relaxedMode) {
        state.timeLeft -= dt;
        if (state.timeLeft <= 0) { checkMatchEnd(); return; }
      }

      if (!state.announcedSiege && state.elapsedSec >= MINION_SIEGE_TIME_SEC) {
        state.announcedSiege = true;
        showToast("🚨 นาทีที่ 4:00! ทหารเดินเร็วขึ้นและมีรถถัง (Siege Minion) ออกช่วยตีป้อม!", 4200);
      }
      if (!state.announcedUpgrade && state.elapsedSec >= MINION_UPGRADE_TIME_SEC) {
        state.announcedUpgrade = true;
        showToast("⚡ นาทีที่ 10:00! ทหารได้รับการอัปเกรด HP และพลังโจมตี!", 4200);
      }

      state.waveTimer -= dt;
      if (state.waveTimer <= 0) spawnMinionWaveNow();
    }

    if (state.bridgeTimer > 0) state.bridgeTimer = Math.max(0, state.bridgeTimer - dt);
    if (state.magicEyeTimer > 0) state.magicEyeTimer = Math.max(0, state.magicEyeTimer - dt);

    state.crystals.forEach((c) => {
      if (!c.active) {
        c.respawnTimer -= dt;
        if (c.respawnTimer <= 0) c.active = true;
      }
    });

    const clampHero = (x, y) => clampHeroToArena(x, y, state.towers);
    const clampLane = (x, y) => clampMinionToLane(state.map.id, x, y, state.bases);
    const pl = state.player;
    if (pl.fireTimer > 0) pl.fireTimer = Math.max(0, pl.fireTimer - dt);
    if (pl.shieldTimer > 0) pl.shieldTimer = Math.max(0, pl.shieldTimer - dt);
    if (pl.speedBoostTimer > 0) pl.speedBoostTimer = Math.max(0, pl.speedBoostTimer - dt);
    if (pl.tapMarkerTimer > 0) pl.tapMarkerTimer = Math.max(0, pl.tapMarkerTimer - dt * 1.4);
    if (pl.bubbleTimer > 0) {
      pl.bubbleTimer = Math.max(0, pl.bubbleTimer - dt);
      if (pl.bubbleTimer === 0) pl.bubbleText = "";
    }

    if (pl.respawnTimer > 0) {
      pl.isMoving = false;
      pl.respawnTimer = Math.max(0, pl.respawnTimer - dt);
      if (pl.respawnTimer <= 0) {
        playSfx("respawn");
        pl.x = state.bases.star.x + 3; pl.y = state.bases.star.y;
        pl.targetX = pl.x; pl.targetY = pl.y;
        pl.hp = pl.maxHp;
        showToast("✨ เกิดใหม่แล้ว! ออกไปลุยต่อได้เลย");
      }
    } else if (!state.pausedQuiz) {
      const sMult = pl.speedBoostTimer > 0 ? 1.3 : 1;
      let moved = false;
      let kx = 0, ky = 0;
      if (keysPressed["ArrowLeft"] || keysPressed["KeyA"] || keysPressed["a"] || keysPressed["A"]) kx -= 1;
      if (keysPressed["ArrowRight"] || keysPressed["KeyD"] || keysPressed["d"] || keysPressed["D"]) kx += 1;
      if (keysPressed["ArrowUp"] || keysPressed["KeyW"] || keysPressed["w"] || keysPressed["W"]) ky -= 1;
      if (keysPressed["ArrowDown"] || keysPressed["KeyS"] || keysPressed["s"] || keysPressed["S"]) ky += 1;

      const joy = window.LINGO_JOY;
      if (joy && (joy.x || joy.y)) { kx = joy.x; ky = joy.y; }

      if (kx !== 0 || ky !== 0) {
        const len = Math.hypot(kx, ky);
        const clamped = clampHero(pl.x + (kx / len) * pl.speed * sMult * dt, pl.y + (ky / len) * pl.speed * sMult * dt);
        pl.x = clamped.x; pl.y = clamped.y;
        pl.targetX = pl.x; pl.targetY = pl.y;
        pl.facing = Math.abs(kx) >= Math.abs(ky) ? (kx > 0 ? "right" : "left") : (ky > 0 ? "down" : "up");
        moved = true;
      } else {
        const d = LingoBots.dist(pl.x, pl.y, pl.targetX, pl.targetY);
        if (d > 0.8) {
          const step = Math.min(d, pl.speed * sMult * dt);
          const clamped = clampHero(pl.x + ((pl.targetX - pl.x) / d) * step, pl.y + ((pl.targetY - pl.y) / d) * step);
          const vx = clamped.x - pl.x;
          const vy = clamped.y - pl.y;
          pl.x = clamped.x; pl.y = clamped.y;
          if (Math.hypot(vx, vy) > 0.01) {
            pl.facing = Math.abs(vx) >= Math.abs(vy) ? (vx > 0 ? "right" : "left") : (vy > 0 ? "down" : "up");
            moved = true;
          }
        }
      }
      pl.isMoving = moved;
      if (moved) pl.walkPhase += dt * 8.5;

      // เฉพาะฮีโร่ผู้เล่นเดินเข้าฐานฟ้าเพื่อเติม HP (นับ 1 ครั้งต่อการเข้า 1 รอบ)
      const inBase = LingoBots.dist(pl.x, pl.y, state.bases.star.x, state.bases.star.y) <= state.mapPaths.baseRadius;
      if (inBase && pl.hp < pl.maxHp) {
        if (!pl.inHealZone) {
          pl.inHealZone = true;
          state.healCount += 1;
          addFloatingText(pl.x, pl.y - 6, "💚 เติม HP!", "#15803D");
        }
        pl.hp = Math.min(pl.maxHp, pl.hp + 38 * dt);
      } else if (!inBase) {
        pl.inHealZone = false;
      }

      state.crystals.forEach((c) => {
        if (c.hidden && !c.revealed && LingoBots.dist(pl.x, pl.y, c.x, c.y) < 11) {
          c.revealed = true;
          spawnBurst(c.x, c.y, "#7ED957", 8);
        }
      });

      const hitCrystal = state.crystals.find((c) => c.active && (!c.hidden || c.revealed) && LingoBots.dist(pl.x, pl.y, c.x, c.y) < 5.2);
      if (hitCrystal) openQuizForCrystal(hitCrystal);
    }

    const allBots = [...state.allies, ...state.enemies].filter((u) => !u.netId);
    LingoBots.updateHeroBots(allBots, dt, {
      map: state.map, mapPaths: state.mapPaths, player: pl,
      minions: state.minions, towers: state.towers, bases: state.bases,
      clampHero, respawnSec: RESPAWN_SEC, onFireProjectile: spawnProjectile, crystals: state.crystals,
      onCollect: (bot, c) => { c.active = false; c.respawnTimer = 8; moveCrystal(c); if (bot.team === "leaf") state.enemyVocabScore += 10; },
    });
    LingoBots.updateMinions(state.minions, dt, {
      player: pl, heroBots: allBots, towers: state.towers, bases: state.bases,
      clampLane, onFireProjectile: spawnProjectile,
    });
    LingoBots.updateTowers([...state.towers, state.bases.star, state.bases.leaf], dt, {
      player: pl, heroBots: allBots, minions: state.minions, onFireProjectile: spawnProjectile,
    });

    // อัปเดตกระสุน/ลูกพลัง
    for (let i = state.projectiles.length - 1; i >= 0; i--) {
      const pr = state.projectiles[i];
      pr.life -= dt;
      if (pr.life <= 0) { state.projectiles.splice(i, 1); continue; }
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      let hit = false;
      const enemyTeam = pr.team === "star" ? "leaf" : "star";

      for (const m of state.minions) {
        if (m.team !== enemyTeam || m.hp <= 0 || m.dying) continue;
        if (LingoBots.dist(pr.x, pr.y, m.x, m.y) < m.radius + pr.r) {
          const before = m.hp;
          m.hp -= pr.damage;
          if (before > 0 && m.hp <= 0 && LingoMatch.isHero(state, pr.owner)) LingoMatch.stats(pr.owner).minionKills++;
          m.hitTimer = 0.24;
          if (pr.fromPlayer) m.lastHitByPlayer = true;
          hit = true;
          spawnBurst(m.x, m.y, pr.color, 6);
          if (m.hp <= 0) {
            playSfx("pop");
            if (pr.fromPlayer || m.lastHitByPlayer) {
              state.playerKills += 1;
              addFloatingText(m.x, m.y - 5, "+1 กำจัด", "#0369A1");
            }
          }
          break;
        }
      }
      if (!hit && enemyTeam === "star" && pl.respawnTimer <= 0 && LingoBots.dist(pr.x, pr.y, pl.x, pl.y) < 3.6 + pr.r) {
        if (pl.shieldTimer <= 0) {
          const before = pl.hp;
          pl.hp -= pr.damage;
          playSfx("hit");
          LingoMatch.heroHit(state, pr.owner, pl, before);
          if (pl.hp <= 0) {
            pl.hp = 0;
            pl.respawnTimer = RESPAWN_SEC;
            pl.respawnCount += 1;
            pl.x = state.bases.star.x; pl.y = state.bases.star.y;
            showToast(`💫 สลบแล้ว! พักฟื้นที่ฐานฟ้า ${RESPAWN_SEC} วินาที`);
          }
        }
        hit = true;
        spawnBurst(pl.x, pl.y, pr.color, 6);
      }
      if (!hit) {
        for (const h of allBots) {
          if (h.team !== enemyTeam || h.respawnTimer > 0 || h.hp <= 0) continue;
          if (LingoBots.dist(pr.x, pr.y, h.x, h.y) < 3.5 + pr.r) {
            if (h.shieldTimer <= 0) {
              const before = h.hp;
              h.hp -= pr.damage;
              LingoMatch.heroHit(state, pr.owner, h, before);
              if (pr.fromPlayer) h.lastHitByPlayer = true;
              if (h.hp <= 0 && (pr.fromPlayer || h.lastHitByPlayer)) {
                state.playerKills += 1;
                addFloatingText(h.x, h.y - 5, "🎯 กำจัดฮีโร่!", "#B45309");
              }
            }
            hit = true;
            spawnBurst(h.x, h.y, pr.color, 6);
            break;
          }
        }
      }
      if (!hit) {
        for (const tw of state.towers) {
          if (tw.team !== enemyTeam || tw.hp <= 0) continue;
          if (LingoBots.dist(pr.x, pr.y, tw.x, tw.y) < 5.2) {
            tw.hp = Math.max(0, tw.hp - pr.damage * (pr.towerDamageMult || 1.0));
            hit = true;
            spawnBurst(tw.x, tw.y, pr.color, 7);
            if (tw.hp <= 0 && !tw.collapsed) {
              tw.collapsed = true;
              tw.hasTargetInRange = false;
              playSfx("towerDestroy");
              if (LingoMatch.isHero(state, pr.owner)) LingoMatch.stats(pr.owner).towersDestroyed++;
              spawnBurst(tw.x, tw.y, "#94A3B8", 18);
              spawnBurst(tw.x, tw.y, "#FACC15", 12);
              addFloatingText(tw.x, tw.y - 6, "ป้อมแตกแล้ว!", "#0F172A");
              // ถ้าเป็นป้อมใน (High Ground) -> เลนนั้นจะปล่อยซุปเปอร์ครีปในทุกๆ เวฟ!
              const attackerTeam = enemyTeam === "leaf" ? "star" : "leaf";
              if (tw.lane && tw.isHighGround) {
                state.superLanes[attackerTeam][tw.lane] = true;
                showToast(`🔥 ป้อมในเลน${tw.lane === "top" ? "บน" : "ล่าง"}แตก! เวฟต่อไปปล่อยซุปเปอร์ครีป!`, 4000);
              } else {
                showToast(enemyTeam === "leaf" ? "🎉 ตีป้อมทีมชมพูแตกแล้ว!" : "⚠️ ป้อมทีมฟ้าแตกแล้ว!");
              }
            }
            break;
          }
        }
      }
      if (!hit) {
        const eb = state.bases[enemyTeam];
        if (eb && eb.hp > 0 && LingoBots.dist(pr.x, pr.y, eb.x, eb.y) < 7.5) {
          eb.hp = Math.max(0, eb.hp - pr.damage * (pr.towerDamageMult || 1.0));
          hit = true;
          spawnBurst(eb.x, eb.y, pr.color, 8);
          checkMatchEnd();
          if (!state.running) return;
        }
      }
      if (hit) state.projectiles.splice(i, 1);
    }

    const w = canvas.parentElement.clientWidth || 1280;
    const h = canvas.parentElement.clientHeight || 640;
    const time = nowMs / 1000;
    const z = ZOOM, half = 0.5 / z, clamp = (v) => Math.max(half, Math.min(1 - half, v));
    const k = 1 - Math.exp(-dt * 6);
    if (!state.cam) state.cam = { x: clamp(pl.x / 100), y: clamp(pl.y / 100) };
    state.cam.x += (clamp(pl.x / 100) - state.cam.x) * k;
    state.cam.y += (clamp(pl.y / 100) - state.cam.y) * k;
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.scale(z, z);
    ctx.translate(-state.cam.x * w, -state.cam.y * h);
    drawMap(w, h, time);
    drawCrystals(time);
    drawMinions(time);
    state.allies.forEach((u) => drawHero(u, time));
    state.enemies.forEach((u) => drawHero(u, time));
    drawHero(pl, time);
    drawProjectiles();
    drawParticles(dt);
    ctx.restore();
    drawMinimap(w, h);
    if (window.LingoNet) window.LingoNet.tick(nowMs);

    updateHud();
    rafId = requestAnimationFrame(gameTick);
  }

  async function startMatch() {
    if (!(await LingoWords.load(progress.targetLang))) return;
    el.modalPreview.classList.add("hidden");
    el.quickChatMenu.classList.add("hidden");
    renderQuickChatMenu();
    ensureAudioCtx();
    state = createMatchState();
    state.startedAt = performance.now();
    state.crystals.forEach((c) => { c.word = nextWord(); c.active = !!c.word; });
    showScreen("game");
    resizeCanvas();
    updateHud();
    startBgm();
    showToast(`📍 ${state.map.name.th} — หมวด: ${CATEGORY_LABELS_TH[progress.category] || ""} | เวฟแรกที่ 0:10`, 3200);
    lastFrameMs = performance.now();
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(gameTick);
    if (window.LingoNet) window.LingoNet.onStart();
  }

  window.LingoGame = {
    progress, save: saveProgress, start: startMatch, fireFor,
    get state() { return state; },
  };

  // ========== Events ==========
  // Splash events
  if (el.btnSplashPlay) el.btnSplashPlay.onclick = () => { ensureAudioCtx(); renderHomeOptions(); showScreen("home"); };
  if (el.btnSplashAudio) el.btnSplashAudio.onclick = () => { progress.audioEnabled = !progress.audioEnabled; saveProgress(); updateAudioButtons(); };
  if (el.btnSplashVocab) el.btnSplashVocab.onclick = () => openVocabScreen("vocab", "splash");
  if (el.btnSplashStickers) el.btnSplashStickers.onclick = () => openVocabScreen("stickers", "splash");

  // Setup events
  if (el.btnSetupBack) el.btnSetupBack.onclick = () => showScreen("splash");
  if (el.btnGenRoom) {
    el.btnGenRoom.onclick = () => {
      progress.roomCode = randomRoomCode();
      if (el.roomCodeInput) el.roomCodeInput.value = progress.roomCode;
      saveProgress();
    };
  }
  if (el.roomCodeInput) {
    el.roomCodeInput.oninput = () => {
      progress.roomCode = el.roomCodeInput.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
      el.roomCodeInput.value = progress.roomCode;
      saveProgress();
    };
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (!state || !state.running || state.pausedQuiz || state.player.respawnTimer > 0) return;
    const rect = canvas.getBoundingClientRect();
    const rawX = ((e.clientX - rect.left) / rect.width) * 100;
    const rawY = ((e.clientY - rect.top) / rect.height) * 100;
    const cam = state.cam || { x: 0.5, y: 0.5 };
    const clamped = clampHeroToArena(cam.x * 100 + (rawX - 50) / ZOOM, cam.y * 100 + (rawY - 50) / ZOOM, state.towers);
    state.player.targetX = clamped.x;
    state.player.targetY = clamped.y;
    state.player.tapMarkerTimer = 1.0;
  });

  window.addEventListener("keydown", (e) => {
    if (
      screens.game.classList.contains("active") &&
      (e.key === "ArrowUp" || e.key === "ArrowDown" || e.key === "ArrowLeft" || e.key === "ArrowRight" || e.key === " ")
    ) {
      e.preventDefault();
    }
    keysPressed[e.key] = true;
    keysPressed[e.code] = true;
    if (state && state.running && !state.pausedQuiz) {
      if (e.code === "Space" || e.key === " " || e.code === "KeyF" || e.key === "f" || e.key === "F") {
        firePlayerWeapon();
      } else if (e.code === "KeyE" || e.key === "e" || e.key === "E") {
        activateSkill();
      }
    }
  });
  window.addEventListener("keyup", (e) => { keysPressed[e.key] = false; keysPressed[e.code] = false; });
  window.addEventListener("blur", () => { Object.keys(keysPressed).forEach((k) => { keysPressed[k] = false; }); });
  window.addEventListener("resize", () => { if (screens.game.classList.contains("active")) resizeCanvas(); });

  el.btnUiLang.onclick = () => { progress.uiLang = progress.uiLang === "th" ? "en" : "th"; saveProgress(); renderHomeOptions(); };
  el.btnOpenVocab.onclick = () => openVocabScreen("vocab", "home");
  el.btnOpenStickers.onclick = () => openVocabScreen("stickers", "home");
  el.btnResultVocab.onclick = () => openVocabScreen("vocab", "home");
  el.btnTabVocab.onclick = () => switchVocabTab("vocab");
  el.btnTabStickers.onclick = () => switchVocabTab("stickers");
  el.btnVocabBack.onclick = () => { updateHomeStats(); showScreen(lastScreenBeforeVocab); };
  el.vocabGrid.insertAdjacentHTML("afterend", '<div class="vocab-foot"><span id="vocab-count" role="status"></span><button type="button" id="vocab-more" class="btn-secondary btn-sm">โหลดเพิ่ม</button></div>');
  $v("vocab-more").onclick = () => renderVocabBook(true);
  ["filter-lang", "filter-level"].forEach((id) => { $v(id).onchange = () => renderVocabBook(); });
  $v("filter-search").oninput = () => renderVocabBook();
  el.filterCat.onchange = () => renderVocabBook();
  el.filterSrs.onchange = () => renderVocabBook();

  el.btnAudioToggle.onclick = () => { progress.audioEnabled = !progress.audioEnabled; saveProgress(); updateAudioButtons(); };
  el.btnGameAudio.onclick = () => { progress.audioEnabled = !progress.audioEnabled; saveProgress(); updateAudioButtons(); };
  el.btnBgmToggle.onclick = () => { progress.bgmEnabled = !progress.bgmEnabled; saveProgress(); updateAudioButtons(); };
  el.btnGameBgm.onclick = () => {
    progress.bgmEnabled = !progress.bgmEnabled;
    saveProgress();
    updateAudioButtons();
  };
  el.btnQuickChat.onclick = () => el.quickChatMenu.classList.toggle("hidden");
  el.btnFire.onclick = firePlayerWeapon;
  el.btnSkill.onclick = activateSkill;
  el.btnExitGame.onclick = () => {
    if (state) state.running = false;
    stopBgm(); cancelAnimationFrame(rafId); closeQuizModal(); updateHomeStats(); showScreen("home");
  };

  el.btnPreview.onclick = openPreviewWords;
  el.btnClosePreview.onclick = () => el.modalPreview.classList.add("hidden");
  el.btnStart.onclick = startMatch;
  el.btnStartFromPreview.onclick = startMatch;
  el.btnQuizReplay.onclick = () => {
    if (state && state.activeQuiz) LingoQuiz.speak(state.activeQuiz.q.speakText, state.activeQuiz.q.targetLang, progress.audioEnabled);
  };
  el.btnQuizHint.onclick = () => {
    if (!state || !state.activeQuiz) return;
    state.activeQuiz.usedHint = true;
    const hintEl = document.getElementById("quiz-dynamic-hint");
    if (hintEl) hintEl.textContent = state.activeQuiz.q.hintText;
  };
  el.btnQuizClose.onclick = closeQuizModal;
  el.btnPlayAgain.onclick = startMatch;
  el.btnGoHome.onclick = () => { updateHomeStats(); showScreen("home"); };

  updateHomeStats();
  renderHomeOptions();
  showScreen("splash");
})();
