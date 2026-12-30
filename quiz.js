/**
 * Lingo Land ดินแดนภาษา — Quiz Engine & SRS (Phase 1 + Phase 2)
 * - ง่าย (ต้นกล้า): ดูภาพ เลือกคำ (2 ตัวเลือก)
 * - กลาง (ต้นไม้): ฟังเสียง เลือกคำหรือภาพ (3 ตัวเลือก)
 * - ยาก (ป่าใหญ่): เรียงตัวอักษรหรือประโยค
 * - SRS (Spaced Repetition): 1 วัน -> 3 วัน -> 7 วัน -> 14 วัน (Mastered)
 */
(function () {
  const DAY_MS = 24 * 60 * 60 * 1000;
  const SRS_INTERVAL_DAYS = {
    0: 1,   // ตอบผิด -> ถามซ้ำในตาเดิม + วันถัดไป
    1: 1,   // ถูกครั้งที่ 1 -> อีก 1 วัน
    2: 3,   // ถูกครั้งที่ 2 -> อีก 3 วัน
    3: 7,   // ถูกครั้งที่ 3 -> อีก 7 วัน
    4: 14,  // Mastered -> อีก 14 วัน
  };

  function getVoiceCode(langCode) {
    const langs = (window.GAME_DATA && window.GAME_DATA.languages) || [];
    const found = langs.find((l) => l.code === langCode);
    if (window.LINGO_WORDS?.[langCode]) return window.LINGO_WORDS[langCode].voiceCode;
    return found ? found.voiceCode : langCode === "th" ? "th-TH" : "en-US";
  }

  const VOICES = { th: ["th-TH"], en: ["en-US", "en-GB"], es: ["es-ES", "es-MX"], fr: ["fr-FR"], ja: ["ja-JP"], de: ["de-DE"], it: ["it-IT"], ko: ["ko-KR"], zh: ["zh-CN"], pt: ["pt-BR", "pt-PT"], ru: ["ru-RU"], hi: ["hi-IN"] };
  let speakId = 0;
  function loadVoices() {
    const synth = window.speechSynthesis;
    if (synth.getVoices().length) return Promise.resolve(synth.getVoices());
    return new Promise((ok) => {
      const done = () => { clearTimeout(t); synth.removeEventListener?.("voiceschanged", done); ok(synth.getVoices()); };
      const t = setTimeout(done, 1500);
      synth.addEventListener?.("voiceschanged", done);
    });
  }
  function warnNoVoice(text) {
    const d = document.createElement("div");
    d.className = "voice-warn"; d.setAttribute("role", "status");
    const w = window.GAME_DATA.words.find((x) => Object.values(x.text).includes(text));
    const lang = w && Object.keys(w.text).find((k) => w.text[k] === text);
    d.textContent = "อุปกรณ์นี้ยังไม่มีเสียงอ่านภาษานี้ แสดงคำอ่านแทนนะ: " + (w?.reading?.[lang] || text);
    document.querySelector(".voice-warn")?.remove();
    document.body.appendChild(d); setTimeout(() => d.remove(), 3500);
  }
  async function speak(text, langCode, enabled) {
    if (!enabled || !text || !("speechSynthesis" in window)) return;
    const id = ++speakId;
    try {
      window.speechSynthesis.cancel();
      const voices = await loadVoices();
      if (id !== speakId) return;
      const tag = (v) => v.lang.replace("_", "-").toLowerCase();
      const voice = (VOICES[langCode] || []).map((c) => voices.find((v) => tag(v) === c.toLowerCase())).find(Boolean);
      if (!voice) return warnNoVoice(String(text));
      const utter = new SpeechSynthesisUtterance(String(text));
      utter.voice = voice; utter.lang = voice.lang; utter.rate = 0.88;
      window.speechSynthesis.speak(utter);
    } catch (_) { warnNoVoice(String(text)); }
  }

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function pickDistractors(targetWord, pool, count) {
    const sameCat = pool.filter(
      (w) => w.id !== targetWord.id && w.category === targetWord.category && w.emoji !== targetWord.emoji
    );
    const others = pool.filter(
      (w) => w.id !== targetWord.id && w.category !== targetWord.category
    );
    const candidates = shuffle(sameCat).concat(shuffle(others));
    return candidates.slice(0, count);
  }

  function splitIntoTiles(text, langCode) {
    const clean = String(text || "").trim();
    if (clean.includes(" ")) {
      return { mode: "words", tokens: clean.split(/\s+/) };
    }
    if (typeof Intl !== "undefined" && Intl.Segmenter && langCode === "th") {
      try {
        const seg = new Intl.Segmenter("th", { granularity: "grapheme" });
        const tokens = Array.from(seg.segment(clean), (s) => s.segment);
        return { mode: "letters", tokens };
      } catch (_) {
        // fallback ด้านล่าง
      }
    }
    return { mode: "letters", tokens: Array.from(clean) };
  }

  function buildQuestion(word, allWords, level, targetLang, uiLang) {
    const supportLang = targetLang === "th" ? "en" : "th";
    const answerText = (word.text && (word.text[targetLang] || word.text.en || word.text.th)) || "";
    const answerReading = (word.reading && word.reading[targetLang]) || "";
    const translationText = (word.text && (word.text[supportLang] || word.text.th || word.text.en)) || "";
    const exampleSentence = (word.sentence && word.sentence[targetLang]) || "";
    const diffCfg = (window.GAME_DATA && window.GAME_DATA.difficulty && window.GAME_DATA.difficulty[level]) || {
      choices: 2,
      answerTimeSec: 0,
    };
    const isUiEn = uiLang === "en";

    if (level === "easy") {
      const distractors = pickDistractors(word, allWords, 1);
      const options = shuffle([word, ...distractors]).map((w) => ({
        wordId: w.id,
        label: w.text[targetLang] || w.text.en,
        emoji: w.emoji,
        isCorrect: w.id === word.id,
      }));
      return {
        type: "image_choice",
        level,
        word,
        targetLang,
        uiLang,
        answerText,
        answerReading,
        translationText,
        exampleSentence,
        hintText: `${answerReading ? "(" + answerReading + ") " : ""}${isUiEn ? "Meaning: " : "แปลว่า: "}${translationText}`,
        promptEmoji: word.emoji,
        promptTitle: isUiEn ? "Which word matches this picture?" : "ภาพนี้ตรงกับคำไหน?",
        timeLimitSec: diffCfg.answerTimeSec || 0,
        options,
        speakText: answerText,
      };
    }

    if (level === "medium") {
      const distractors = pickDistractors(word, allWords, 2);
      const askEmoji = false;
      const options = shuffle([word, ...distractors]).map((w) => ({
        wordId: w.id,
        label: askEmoji ? w.emoji : w.text[targetLang] || w.text.en,
        emoji: w.emoji,
        isEmojiOnly: askEmoji,
        isCorrect: w.id === word.id,
      }));
      return {
        type: "audio_choice",
        level,
        word,
        targetLang,
        uiLang,
        answerText,
        answerReading,
        translationText,
        exampleSentence,
        hintText: isUiEn
          ? `Hint: ${word.emoji} • "${translationText}"`
          : `คำใบ้: ${word.emoji} • แปลว่า "${translationText}"`,
        promptEmoji: "🔊",
        promptTitle: askEmoji
          ? (isUiEn ? "Listen and pick the matching picture" : "ฟังเสียงแล้วเลือกภาพให้ตรงกัน")
          : (isUiEn ? "Listen and pick the matching word" : "ฟังเสียงแล้วเลือกคำให้ตรงกัน"),
        timeLimitSec: diffCfg.answerTimeSec || 15,
        options,
        speakText: answerText,
      };
    }

    // Hard: เรียงตัวอักษรหรือคำในประโยค
    const split = splitIntoTiles(answerText, targetLang);
    const tiles = shuffle(
      split.tokens.map((tok, idx) => ({ id: `${idx}_${tok}`, text: tok }))
    );
    if (split.tokens.length >= 2) {
      const joined = tiles.map((t) => t.text).join("");
      if (joined === split.tokens.join("")) {
        const tmp = tiles[0];
        tiles[0] = tiles[1];
        tiles[1] = tmp;
      }
    }

    return {
      type: "spelling_order",
      level,
      word,
      targetLang,
      uiLang,
      answerText,
      answerReading,
      translationText,
      exampleSentence,
      hintText: isUiEn
        ? `Hint: Starts with "${split.tokens[0]}" (${translationText})`
        : `คำใบ้: เริ่มด้วย "${split.tokens[0]}" (${translationText})`,
      promptEmoji: word.emoji,
      promptTitle:
        split.mode === "words"
          ? (isUiEn ? "Order the words into a sentence" : "เรียงคำให้เป็นประโยคที่ถูกต้อง")
          : (isUiEn ? "Order the letters to spell the word" : "เรียงตัวอักษรให้เป็นคำที่ถูกต้อง"),
      timeLimitSec: diffCfg.answerTimeSec || 10,
      tokens: split.tokens,
      tileMode: split.mode,
      tiles,
      speakText: answerText,
    };
  }

  // ========== Spaced Repetition System (Phase 2) ==========
  function getSrsKey(wordId, langCode) {
    return `${langCode || "en"}:${wordId}`;
  }

  function recordSrsResult(srsMap, wordId, langCode, wasCorrect, nowMs) {
    const map = srsMap && typeof srsMap === "object" ? srsMap : {};
    const now = typeof nowMs === "number" ? nowMs : Date.now();
    const key = getSrsKey(wordId, langCode);
    const prev = map[key] || {
      wordId,
      langCode: langCode || "en",
      boxLevel: 0,
      correctCount: 0,
      wrongCount: 0,
      lastSeenAt: 0,
      nextReviewAt: now,
    };

    const next = Object.assign({}, prev, { lastSeenAt: now });
    if (wasCorrect) {
      next.correctCount += 1;
      // เลื่อนกล่อง 0 -> 1 (1d) -> 2 (3d) -> 3 (7d) -> 4 (14d)
      next.boxLevel = Math.min(4, prev.boxLevel + 1);
      const days = SRS_INTERVAL_DAYS[next.boxLevel] || 14;
      next.nextReviewAt = now + days * DAY_MS;
    } else {
      next.wrongCount += 1;
      next.boxLevel = 0;
      next.nextReviewAt = now + DAY_MS; // กลับมาทบทวนในตาเดิมและวันถัดไป
    }

    map[key] = next;
    return next;
  }

  function getSrsStatus(entry, nowMs) {
    const now = typeof nowMs === "number" ? nowMs : Date.now();
    if (!entry) return "new";
    if (entry.boxLevel === 0 && entry.wrongCount > 0) return "due";
    if (entry.nextReviewAt <= now) return "due";
    if (entry.boxLevel >= 4) return "mastered";
    return "learning";
  }

  function getSrsLabel(entry, uiLang, nowMs) {
    const status = getSrsStatus(entry, nowMs);
    const isEn = uiLang === "en";
    if (status === "new") return isEn ? "New" : "คำใหม่";
    if (status === "mastered") return isEn ? "⭐ Mastered (14d)" : "⭐ แม่นแล้ว (14 วัน)";
    if (status === "due") return isEn ? "🔁 Review now" : "🔁 ถึงรอบทบทวน";
    const days = SRS_INTERVAL_DAYS[entry.boxLevel] || 1;
    return isEn ? `⏳ Next in ${days}d` : `⏳ ทบทวนอีก ${days} วัน`;
  }

  function sortWordsForPractice(words, srsMap, langCode, nowMs) {
    const now = typeof nowMs === "number" ? nowMs : Date.now();
    return shuffle(words).sort((a, b) => {
      const ea = srsMap ? srsMap[getSrsKey(a.id, langCode)] : null;
      const eb = srsMap ? srsMap[getSrsKey(b.id, langCode)] : null;
      const score = (e) => {
        if (!e) return 1; // คำใหม่รองจากคำที่ถึงรอบทบทวน
        if (getSrsStatus(e, now) === "due") return 0; // เร่งทบทวนก่อน!
        if (getSrsStatus(e, now) === "learning") return 2;
        return 3; // แม่นแล้ว
      };
      return score(ea) - score(eb);
    });
  }

  // ========== Scalable Vocab Pack Loader (รองรับขยายคลังคำศัพท์ 1,000 คำต่อภาษา) ==========
  const LEVEL_ORDER = { easy: 0, medium: 1, hard: 2 };

  function getVocabPool(langCode, category) {
    // หากมีการโหลดไฟล์คำศัพท์แยกตามภาษาไว้ใน window.LINGO_VOCAB_PACKS[langCode] จะใช้ก่อนทันที
    const pack =
      typeof window !== "undefined" &&
      window.LINGO_VOCAB_PACKS &&
      Array.isArray(window.LINGO_VOCAB_PACKS[langCode])
        ? window.LINGO_VOCAB_PACKS[langCode]
        : (window.GAME_DATA && window.GAME_DATA.words) || [];

    const filtered = category && category !== "all"
      ? pack.filter((w) => w.category === category && w.text[langCode])
      : pack.filter((w) => w.text[langCode]);

    // เรียงจาก ง่าย → กลาง → ยาก เสมอ
    return filtered.sort((a, b) => {
      const la = LEVEL_ORDER[a.level] !== undefined ? LEVEL_ORDER[a.level] : 1;
      const lb = LEVEL_ORDER[b.level] !== undefined ? LEVEL_ORDER[b.level] : 1;
      return la - lb;
    });
  }

  window.getVoiceCode = getVoiceCode;
  window.LingoQuiz = {
    buildQuestion,
    speak,
    getVoiceCode,
    shuffle,
    getSrsKey,
    recordSrsResult,
    getSrsStatus,
    getSrsLabel,
    sortWordsForPractice,
    getVocabPool,
    SRS_INTERVAL_DAYS,
    DAY_MS,
  };
})();
