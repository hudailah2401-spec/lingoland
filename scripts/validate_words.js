const path = require("path");
const VOICE = { th: "th-TH", en: "en-US", es: "es-ES", fr: "fr-FR", ja: "ja-JP", de: "de-DE", it: "it-IT", ko: "ko-KR", zh: "zh-CN", pt: "pt-BR", ru: "ru-RU", hi: "hi-IN" };
const CATS = ["greeting", "animal", "food", "school", "travel"], LEVELS = ["easy", "medium", "hard"];
const FIELDS = ["id", "category", "level", "emoji", "text", "reading", "meaningTh", "sentence", "needsReview"];
global.window = global;
const rows = {};
for (const lang in VOICE) {
  const errors = [];
  try { require(path.join(__dirname, "../data/words", lang + ".js")); } catch (e) { errors.push("โหลดไม่ได้: " + e.message); }
  const bank = window.LINGO_WORDS?.[lang], list = bank?.words || [];
  const unique = new Set(list.map((w) => String(w.text).trim().toLowerCase())).size;
  if (bank?.count !== 1000 || list.length !== 1000) errors.push("จำนวนไม่เท่า 1000");
  if (new Set(list.map((w) => w.id)).size !== list.length) errors.push("id ซ้ำ");
  if (unique !== list.length) errors.push(`text ซ้ำ ${list.length - unique}`);
  const missing = list.filter((w) => FIELDS.some((f) => !(f in w)) || ["id", "emoji", "text", "meaningTh", "sentence"].some((f) => !w[f])).length;
  if (missing) errors.push(`ฟิลด์ไม่ครบ ${missing}`);
  if (list.some((w) => !CATS.includes(w.category) || !LEVELS.includes(w.level))) errors.push("category/level ผิด");
  if (bank?.voiceCode !== VOICE[lang]) errors.push("voiceCode ผิด");
  rows[lang] = { จำนวนคำ: list.length, ไม่ซ้ำ: unique, "easy/med/hard": LEVELS.map((l) => list.filter((w) => w.level === l).length).join("/"), voiceCode: bank?.voiceCode, สถานะ: errors.join(", ") || "ผ่าน" };
  if (errors.length) process.exitCode = 1;
}
console.table(rows);
