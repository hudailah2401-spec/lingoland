// รวมคลังคำ window.LINGO_WORDS (แหล่งข้อมูลหลัก) เข้า GAME_DATA.words ตาม id
(function () {
  const banks = window.LINGO_WORDS || {}, byId = new Map();
  window.getWordBank = (lang) => banks[lang]?.words || [];
  for (const lang in banks) for (const e of getWordBank(lang)) {
    let w = byId.get(e.id);
    if (!w) byId.set(e.id, (w = { id: e.id, category: e.category, level: e.level, emoji: e.emoji, text: {}, reading: {}, sentence: {} }));
    w.text[lang] = e.text; w.reading[lang] = e.reading; w.sentence[lang] = e.sentence;
    if (lang === "th") w.text.th = e.text; else w.text.th = w.text.th || e.meaningTh;
    w.needsReview = w.needsReview || e.needsReview;
  }
  window.GAME_DATA.words = [...byId.values()];
  window.LingoWords = {
    load(lang) {
      const ok = getWordBank(lang).length > 0;
      if (!ok) {
        const d = document.createElement("div");
        d.className = "voice-warn"; d.setAttribute("role", "alert");
        d.textContent = `โหลดคลังคำภาษา ${lang.toUpperCase()} ไม่สำเร็จ ตรวจไฟล์ data/words/${lang}.js แล้วเปิดใหม่นะ`;
        document.body.appendChild(d); setTimeout(() => d.remove(), 5000);
      }
      return Promise.resolve(ok);
    },
  };
})();
