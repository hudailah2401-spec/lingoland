(function () {
  const stats = (u) => (u.stats ||= { heroKills: 0, minionKills: 0, towersDestroyed: 0, wordsCorrect: 0, wordsTotal: 0 });
  const isHero = (s, u) => !!u && (u === s.player || s.allies.includes(u) || s.enemies.includes(u));
  // นับ kill เฉพาะจังหวะที่ HP ของฮีโร่ลดจากมากกว่า 0 เป็น 0
  function heroHit(s, owner, victim, hpBefore) {
    if (hpBefore <= 0 || victim.hp > 0) return;
    window.LingoAudio?.sfx("faint");
    if (!isHero(s, owner) || owner.team === victim.team) return;
    stats(owner).heroKills++;
    if (owner.team === "star") window.LingoAudio?.sfx("heroKill");
  }
  function mvp(rows, winner) {
    return [...rows].sort((a, b) => b.heroKills - a.heroKills || b.wordsCorrect - a.wordsCorrect || a.deaths - b.deaths || (b.team === winner) - (a.team === winner))[0];
  }
  function node(tag, cls, text, parent) {
    const n = document.createElement(tag); n.className = cls; if (text !== undefined) n.textContent = text; parent?.appendChild(n); return n;
  }
  function summary(s, won, nameOf, seconds) {
    const rows = [s.player, ...s.allies, ...s.enemies].map((u) => ({ ...stats(u), deaths: u.respawnCount || 0, team: u.team, name: nameOf(u), heroId: u.heroId, me: u === s.player }));
    const best = mvp(rows, won ? "star" : "leaf"), me = rows[0];
    const side = (t) => (t === "star" ? "ฝ่ายฟ้า" : "ฝ่ายชมพู");
    const words = (r) => (r.wordsTotal ? `${r.wordsCorrect}/${r.wordsTotal}` : "—");
    document.getElementById("match-summary")?.remove();
    const box = node("div", "match-summary"); box.id = "match-summary";
    const card = node("div", "card mvp-card", undefined, box);
    const img = node("img", "", undefined, card); img.src = window.SPRITE_DATA?.[`hero-${best.heroId}_f0`] || ""; img.alt = best.name;
    const info = node("div", "", undefined, card);
    node("h3", "", "🏆 MVP", info); node("strong", "", `${best.name} • ${side(best.team)}`, info);
    node("p", "", `กำจัดฮีโร่ ${best.heroKills} คน • ตาย ${best.deaths} ครั้ง • ตอบถูก ${best.wordsCorrect} ข้อ`, info);
    const pct = me.wordsTotal ? Math.round((me.wordsCorrect / me.wordsTotal) * 100) : 0;
    const mine = node("div", "card", undefined, box); node("h3", "", "ผลงานของหนู", mine);
    [`กำจัดฮีโร่: ${me.heroKills} คน (ไม่นับทหาร)`, `ตาย: ${me.deaths} ครั้ง`, `คำศัพท์ที่ตอบถูก: ${me.wordsCorrect} / ${me.wordsTotal} ข้อ (${pct}%)`,
      `ป้อมที่ทำลาย: ${me.towersDestroyed} ป้อม | เวลาแข่งขัน: ${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`].forEach((t) => node("p", "", t, mine));
    const table = node("table", "card", undefined, box);
    const line = (cells, tag, cls) => { const tr = node("tr", cls || "", undefined, table); cells.forEach((c) => node(tag, "", c, tr)); };
    line(["ตัวละคร", "ฝ่าย", "กำจัดฮีโร่", "ตาย", "คำศัพท์"], "th");
    [...rows].sort((a, b) => b.heroKills - a.heroKills).forEach((r) => line([r.name + (r === best ? " 🏆 MVP" : ""), side(r.team), r.heroKills, r.deaths, words(r)], "td", r.me ? "me" : ""));
    document.querySelector(".result-shell").children[0].after(box);
  }
  function banner(won, done) {
    const o = node("div", "end-overlay " + (won ? "win" : "lose"), undefined, document.body);
    const word = won ? "VICTORY" : "DEFEAT", file = `assets/ui/${word.toLowerCase()}-banner.png`;
    const img = node("img", "", undefined, o); img.alt = word;
    img.onerror = () => img.replaceWith(node("h1", "", word));
    img.src = window.SPRITE_DATA_UI?.[word] || file;
    if (won) for (let i = 0; i < 60; i++) {
      const c = node("i", "", undefined, o);
      c.style.cssText = `left:${Math.random() * 100}%;background:hsl(${30 + Math.random() * 30},95%,${55 + Math.random() * 25}%);animation-delay:${Math.random()}s`;
    }
    let closed = false;
    const close = () => { if (closed) return; closed = true; o.classList.add("out"); done(); setTimeout(() => o.remove(), 500); };
    o.onclick = close; setTimeout(close, 2500);
  }
  window.LingoMatch = { stats, isHero, heroHit, mvp, summary, banner };
})();
