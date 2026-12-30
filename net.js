(function () {
  const G = window.LingoGame, D = window.GAME_DATA, panel = document.getElementById("room-code-panel");
  const BAD = ["ควย", "เหี้ย", "สัส", "เย็ด", "หี", "แตด", "ระยำ", "fuck", "shit", "bitch", "dick", "pussy", "asshole"];
  const clean = (s) => { const n = String(s || "").replace(/[<>&"']/g, "").trim().slice(0, 16); return BAD.some((w) => n.toLowerCase().replace(/[\s._-]/g, "").includes(w)) ? "ผู้เล่น" : n; };
  const CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const me = Math.random().toString(36).slice(2, 10);
  const online = () => !!(window.SUPABASE_URL && window.SUPABASE_ANON_KEY);
  let ch = null, client = null, mine = null, code = "", members = [], roster = [], started = false, lastPos = 0, lastSync = 0;

  panel.innerHTML = `<input id="user-name" maxlength="16" placeholder="ชื่อของหนู (เว้นว่างได้)" aria-label="ชื่อผู้เล่น">
    <button type="button" id="room-new" class="btn-secondary">สร้างห้อง</button>
    <input id="room-join-code" maxlength="6" placeholder="รหัส 6 ตัว" aria-label="รหัสห้อง">
    <button type="button" id="room-join" class="btn-secondary">เข้าห้อง</button><p id="room-status" role="alert"></p>`;
  const lobby = document.createElement("div");
  lobby.id = "lobby"; lobby.hidden = true;
  lobby.innerHTML = `<div class="lb-top"><button type="button" id="lb-leave">← ออกจากห้อง</button>
      <strong id="lb-code"></strong><button type="button" id="lb-copy">📋 คัดลอกรหัส</button></div>
    <p id="lb-note" role="status"></p><div id="lb-cards"></div><div id="lb-heroes"></div>
    <div class="lb-actions"><button type="button" id="lb-ready"></button><button type="button" id="lb-start">▶ เริ่มเกมเลย!</button></div>`;
  document.body.appendChild(lobby);
  const $ = (id) => document.getElementById(id);
  const status = (t) => { $("room-status").textContent = t; };
  const note = (t) => { $("lb-note").textContent = t; };
  const hero = (id) => D.heroes.find((h) => h.id === id) || D.heroes[0];
  $("user-name").value = G.progress.userName || "";
  $("user-name").onchange = (e) => { G.progress.userName = e.target.value = clean(e.target.value); G.save(); };

  // ไม่ได้ตั้งค่า Supabase: ใช้ BroadcastChannel ทดสอบหลายแท็บในเบราว์เซอร์เดียวกัน
  function localChannel(name) {
    const bc = new BroadcastChannel(name), on = {}, state = {};
    let own = null;
    const sync = () => on.presence && on.presence();
    const api = {
      on(type, f, cb) { on[type === "presence" ? "presence" : f.event] = cb; return api; },
      presenceState: () => state,
      send(m) { bc.postMessage(m); },
      track(x) { own = x; state[me] = [x]; bc.postMessage({ p: me, x }); sync(); },
      subscribe(cb) { bc.postMessage({ who: me }); setTimeout(() => cb("SUBSCRIBED"), 30); },
      close() { bc.postMessage({ p: me, x: null }); bc.close(); },
    };
    bc.onmessage = ({ data: m }) => {
      if (m.who) { if (own) bc.postMessage({ p: me, x: own }); }
      else if ("p" in m) { if (m.x) state[m.p] = [m.x]; else delete state[m.p]; sync(); }
      else if (on[m.event]) on[m.event]({ payload: m.payload });
    };
    return api;
  }
  function loadLib() {
    if (window.supabase) return Promise.resolve();
    return new Promise((ok, no) => { const s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js"; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  }
  const send = (event, payload) => ch && ch.send({ type: "broadcast", event, payload: Object.assign({ id: me }, payload) });
  const track = () => ch && ch.track(Object.assign({}, mine));

  function leave(message) {
    if (ch) { if (ch.close) ch.close(); else client.removeChannel(ch); }
    ch = null; members = []; started = false; lobby.hidden = true;
    status(message || "");
  }

  async function join(newCode, asHost) {
    leave("กำลังเชื่อมต่อ…");
    try {
      if (online()) { await loadLib(); client = client || window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY); }
      code = newCode;
      mine = { name: clean(G.progress.userName), hero: G.progress.heroId, host: asHost, ready: false, at: Date.now() };
      ch = online() ? client.channel("room:" + code, { config: { presence: { key: me } } }) : localChannel("room:" + code);
      const on = (ev, f) => ch.on("broadcast", { event: ev }, ({ payload }) => f(payload));
      ch.on("presence", { event: "sync" }, update);
      on("start", begin);
      on("pos", (p) => { const u = find(p.id); if (u) Object.assign(u, p.u); });
      on("fire", (p) => { const u = find(p.id); if (u) G.fireFor(u); });
      on("score", (p) => { if (G.state) G.state.vocabScore += p.n; });
      on("gem", (p) => { const c = G.state?.crystals[p.i]; if (c) Object.assign(c, { x: p.x, y: p.y, active: false, respawnTimer: 8 }); });
      on("bots", (p) => {
        const s = G.state; if (!s || mine.host) return;
        p.list.forEach((d) => {
          const u = d.team === "leaf" ? s.enemies[d.i] : s.allies.find((a) => !a.netId && a.heroId === d.heroId);
          if (u) Object.assign(u, d.u, { heroId: d.heroId, hero: hero(d.heroId), emoji: hero(d.heroId).emoji });
        });
      });
      on("sync", (p) => { const s = G.state; if (!s || mine.host) return; s.timeLeft = p.t; [...s.towers, s.bases.star, s.bases.leaf].forEach((x, i) => { x.hp = p.hp[i]; }); });
      const current = ch;
      ch.subscribe((st) => {
        if (current !== ch) return;
        if (st === "SUBSCRIBED") {
          track();
          if (asHost) open();
          else setTimeout(() => { if (current !== ch) return; if (members.some((m) => m.host)) open(); else leave(online() ? "ไม่พบห้องนี้ ตรวจรหัสอีกครั้งนะ" : "ไม่พบห้อง: ยังไม่ได้ตั้งค่า Supabase จึงเข้าได้เฉพาะเบราว์เซอร์เดียวกัน (ตั้งค่าใน config.js)"); }, 2000);
        } else if (st === "CHANNEL_ERROR" || st === "TIMED_OUT") leave("เชื่อมต่อไม่ได้ ตรวจ config.js และอินเทอร์เน็ต");
      });
    } catch (_) { leave("โหลดระบบออนไลน์ไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่"); }
  }

  function open() {
    lobby.hidden = false; status("");
    $("lb-code").textContent = code;
    note(online() ? "ส่งรหัสนี้ให้เพื่อน" : "โหมดทดสอบ: เข้าได้เฉพาะแท็บ/หน้าต่างในเบราว์เซอร์เดียวกัน | เล่นข้ามเครื่อง: สร้างโปรเจกต์ที่ supabase.com แล้วใส่ Project URL ใน SUPABASE_URL และ anon public key ใน SUPABASE_ANON_KEY ในไฟล์ config.js");
    update();
  }

  function update() {
    if (!ch) return;
    members = Object.entries(ch.presenceState()).map(([id, a]) => Object.assign({}, a[a.length - 1], { id }))
      .sort((a, b) => b.host - a.host || a.at - b.at || a.id.localeCompare(b.id));
    if (lobby.hidden || started) return;
    if (!members.some((m) => m.id === me)) return;
    if (!members.some((m) => m.host)) return leave("หัวหน้าห้องออกจากห้องแล้ว");
    const rank = members.findIndex((m) => m.id === me);
    if (rank > 2) return leave("ห้องเต็มแล้ว (ครบ 3 คน)");
    // ตัวละครซ้ำ: คนที่เข้าก่อนได้สิทธิ์
    if (members.slice(0, Math.max(0, rank)).some((m) => m.hero === mine.hero)) {
      mine.hero = D.heroes.find((h) => !members.some((m) => m.hero === h.id)).id; mine.ready = false;
      note("ตัวละครนั้นมีเพื่อนเลือกแล้ว เลยเปลี่ยนให้ใหม่"); return track();
    }
    render();
    const humans = members.slice(0, 3);
    if (mine.host && humans.length > 1 && humans.every((m) => m.ready)) start();
  }

  function slots() {
    const used = members.slice(0, 3).map((m) => m.hero), free = D.heroes.filter((h) => !used.includes(h.id));
    return [0, 1, 2].map((i) => members[i] || { ai: true, name: "", hero: free.shift().id, ready: true });
  }
  function render() {
    $("lb-cards").innerHTML = slots().map((m) => {
      const h = hero(m.hero);
      return `<article class="${m.ready ? "ok" : ""}"><img src="${(window.SPRITE_DATA || {})[`hero-${h.id}_f0`] || ""}" alt="">
        <b>${clean(m.name) || h.name.th}${m.host ? " 👑" : ""}${m.id === me ? " (หนู)" : ""}</b><span>${h.name.th} • ${h.skill.name.th}</span>
        <em>${m.ready ? "✅ พร้อมแล้ว" : "กำลังเลือก..."}</em></article>`;
    }).join("");
    $("lb-heroes").innerHTML = "";
    D.heroes.forEach((h) => {
      const owner = members.find((m) => m.hero === h.id && m.id !== me);
      const b = document.createElement("button");
      b.type = "button"; b.className = (mine.hero === h.id ? "sel" : "") + (owner ? " taken" : "");
      b.textContent = `${h.emoji} ${h.name.th}${owner ? " (มีคนเลือก)" : ""}`;
      b.onclick = () => {
        if (owner) return note(`⚠️ ${clean(owner.name) || "เพื่อน"} เลือก ${h.name.th} ไปแล้ว ลองตัวอื่นนะ`);
        mine.hero = G.progress.heroId = h.id; mine.ready = false; G.save(); track();
      };
      $("lb-heroes").appendChild(b);
    });
    $("lb-ready").textContent = mine.ready ? "ยกเลิกความพร้อม" : "ยืนยัน / พร้อมเล่น";
    $("lb-start").hidden = !mine.host;
  }

  function start() {
    if (started || !mine.host) return;
    const p = G.progress;
    const msg = { roster: slots(), settings: { category: p.category, difficulty: p.difficulty, targetLang: p.targetLang, duration: p.duration } };
    send("start", msg); begin(msg);
  }
  function begin(msg) {
    if (started || !mine) return;
    started = true; lobby.hidden = true; roster = msg.roster;
    const self = roster.find((m) => m.id === me);
    Object.assign(G.progress, msg.settings, { mode: "3v3", heroId: self ? self.hero : mine.hero });
    G.start();
  }

  const find = (id) => G.state && G.state.allies.find((u) => u.netId === id);
  const newCode = () => Array.from({ length: 6 }, () => CHARS[Math.floor(Math.random() * CHARS.length)]).join("");
  const saveName = () => $("user-name").onchange({ target: $("user-name") });
  $("room-new").onclick = () => { saveName(); join(newCode(), true); };
  $("room-join").onclick = () => {
    saveName();
    const c = $("room-join-code").value.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g, "");
    if (c.length === 6) join(c, false); else status("รหัสต้องมี 6 ตัว (ไม่มี 0 O 1 I)");
  };
  $("lb-leave").onclick = () => leave("");
  $("lb-copy").onclick = () => navigator.clipboard.writeText(code).then(() => note("คัดลอกแล้ว"), () => note("คัดลอกไม่ได้ ให้บอกรหัส " + code + " กับเพื่อน"));
  $("lb-ready").onclick = () => { mine.ready = !mine.ready; track(); };
  $("lb-start").onclick = start;
  $("btn-exit-game").addEventListener("click", () => leave(""));
  window.addEventListener("pagehide", () => leave(""));

  window.LingoNet = {
    onStart() {
      if (!started || G.progress.mode !== "3v3") return;
      roster.filter((m) => m.id !== me).forEach((m, i) => {
        const u = G.state.allies[i], h = hero(m.hero);
        if (u) Object.assign(u, { netId: m.ai ? null : m.id, netName: m.ai ? "" : clean(m.name), heroId: h.id, hero: h, emoji: h.emoji });
      });
    },
    tick(now) {
      if (!started || !ch || !G.state || G.progress.mode !== "3v3") return;
      const s = G.state, u = s.player;
      if (now - lastPos > 80) { lastPos = now; send("pos", { u: { x: u.x, y: u.y, facing: u.facing, isMoving: u.isMoving, walkPhase: u.walkPhase, hp: u.hp, respawnTimer: u.respawnTimer } }); }
      if (mine.host && now - (s.botSent || 0) > 100) {
        s.botSent = now;
        const pack = (b, i) => ({ i, team: b.team, heroId: b.heroId, u: { x: b.x, y: b.y, facing: b.facing, isMoving: b.isMoving, hp: b.hp, respawnTimer: b.respawnTimer } });
        send("bots", { list: [...s.enemies.map(pack), ...s.allies.filter((a) => !a.netId).map(pack)] });
      }
      if (mine.host && now - lastSync > 1000) { lastSync = now; send("sync", { t: s.timeLeft, hp: [...s.towers, s.bases.star, s.bases.leaf].map((x) => x.hp) }); }
    },
    gem(i, x, y) { if (started) send("gem", { i, x, y }); },
    fire() { if (started) send("fire", {}); },
    score(n) { if (started && n) send("score", { n }); },
  };
})();
