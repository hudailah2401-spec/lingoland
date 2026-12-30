(function () {
  let ac, bgmOut, mode = "lobby", last = {}, flags = () => ({});
  const ok = () => ac && ac.state === "running";
  function unlock() {
    if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ac = new C(); bgmOut = ac.createGain(); bgmOut.connect(ac.destination); }
    if (ac.state !== "running") ac.resume().then(() => tick()).catch(() => {});
    if (mode === "lobby" && flags().bgm) { const tr = tracks.lobby || makeTrack("lobby"); if (tr.el?.paused) tr.el.play().catch(() => {}); }
  }
  ["pointerdown", "keydown", "touchend", "click"].forEach((e) => document.addEventListener(e, unlock, true));
  function tone(f, at, dur, type = "sine", vol = 0.08, to, out) {
    const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(out || ac.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  const seq = (notes, gap, dur, type, vol) => notes.forEach((f, i) => tone(f, i * gap, dur, type, vol));
  const FX = {
    shoot: () => { tone(420, 0, 0.11, "sine", 0.2, 1600); tone(1760, 0.07, 0.14, "triangle", 0.09); tone(2637, 0.11, 0.18, "sine", 0.07); },
    hit: () => tone(150, 0, 0.12, "square", 0.05, 60),
    skill: () => { tone(220, 0, 0.35, "sawtooth", 0.05, 880); seq([523, 784, 1046], 0.1, 0.2, "triangle", 0.08); },
    faint: () => tone(520, 0, 0.6, "triangle", 0.09, 110),
    respawn: () => seq([392, 523, 659, 880], 0.08, 0.16, "sine", 0.08),
    heroKill: () => { seq([1046, 1319, 1568], 0.06, 0.35, "sine", 0.08); tone(523, 0, 0.4, "triangle", 0.06); },
    pop: () => tone(420, 0, 0.1, "triangle", 0.04, 640),
    towerHit: () => tone(300, 0, 0.1, "square", 0.025, 180),
    towerDestroy: () => { [130, 97, 73, 55].forEach((f, i) => tone(f, i * 0.09, 0.4, "sawtooth", 0.09, f / 2)); },
    pickup: () => seq([988, 1480], 0.07, 0.18, "sine", 0.07),
    correct: () => seq([523, 659, 784], 0.09, 0.2, "triangle", 0.1),
    retry: () => seq([349, 311], 0.13, 0.22, "sine", 0.06),
    click: () => tone(660, 0, 0.05, "sine", 0.035),
    win: () => seq([523, 523, 659, 784, 659, 784, 1046], 0.14, 0.34, "triangle", 0.11),
    lose: () => seq([330, 294, 262, 196], 0.26, 0.5, "sine", 0.09),
  };
  const GAP = { hit: 250, towerHit: 450, pop: 100, shoot: 70 };
  // ---- BGM 2 โทน: ไฟล์ mp3 (ถ้าเปิด flag) หรือสังเคราะห์สด ----
  const tracks = {};
  const hz = (m) => 440 * 2 ** ((m - 69) / 12);
  function note(out, t, m, dur, type, vol, attack = 0.005, cut) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = hz(m);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let n = o;
    if (cut) { const f = ac.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = cut; o.connect(f); n = f; }
    n.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.05);
  }
  let noise;
  function snare(out, t, vol) {
    if (!noise) { noise = ac.createBuffer(1, ac.sampleRate * 0.12, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3; }
    const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = noise; g.gain.value = vol; s.connect(g); g.connect(out); s.start(t);
  }
  const SYNTH = {
    // อัศวินออกรบ: คอร์ด brass + กลองมาร์ช + ทำนองยิ่งใหญ่ (D minor)
    lobby: { step: 0.3, play(o, i, t) {
      const bar = (i >> 3) % 4, k = i % 8;
      const chord = [[50, 57, 62, 65], [46, 53, 58, 62], [53, 57, 60, 65], [48, 55, 60, 64]][bar];
      if (k === 0 || k === 5) chord.forEach((m) => note(o, t, m, k ? 0.8 : 1.4, "sawtooth", 0.014, 0.06, 1100));
      if (k % 2 === 0) note(o, t, chord[0] - 12, 0.25, "sine", 0.09);
      if (k !== 1 && k !== 5) snare(o, t, k % 4 === 2 ? 0.05 : 0.022);
      if (k === 3 || k === 7) snare(o, t + 0.15, 0.018);
      const mel = [74,0,74,77,81,0,79,77, 74,0,77,0,82,81,77,0, 81,0,81,84,89,0,86,84, 79,0,76,79,84,0,81,0][i % 32];
      if (mel) { note(o, t, mel, 0.5, "sawtooth", 0.022, 0.035, 2200); note(o, t, mel - 12, 0.5, "triangle", 0.02, 0.035); }
    } },
    // ซุกซน: pizzicato + มาริมบา + กระดิ่ง (C major)
    battle: { step: 0.22, play(o, i, t) {
      const root = [48, 45, 41, 43][(i >> 3) % 4], k = i % 8;
      const pz = [0, 12, 7, 12, 3, 12, 7, 10][k];
      note(o, t, root + (k === 4 ? (root === 45 ? 3 : 4) : pz), 0.12, "triangle", k % 2 ? 0.035 : 0.06, 0.003, 1400);
      const mel = [72,0,76,79,0,76,0,74, 72,0,69,72,0,76,0,0, 77,0,81,77,0,76,74,0, 74,79,0,77,0,74,71,0][i % 32];
      if (mel) { note(o, t, mel, 0.28, "sine", 0.05); note(o, t, mel + 24, 0.06, "sine", 0.012); }
      if (i % 16 === 6 || i % 32 === 29) { note(o, t, 96, 0.9, "sine", 0.016); note(o, t, 103, 0.6, "sine", 0.008); }
    } },
  };
  function makeTrack(name) {
    const tr = (tracks[name] = { gain: ac.createGain(), i: 0, at: 0, el: null, off: 0 });
    tr.gain.gain.value = 0; tr.gain.connect(bgmOut);
    if (window.LINGO_BGM_FILES?.[name]) {
      const src = window.LINGO_BGM_SRC?.[name] || `assets/audio/${name}-bgm.${name === "lobby" ? "mp4" : "mp3"}`;
      const el = (tr.el = new Audio(src));
      el.loop = true; el.preload = "auto";
      el.onerror = () => { tr.el = null; };
      // ผ่าน Web Audio เพื่อให้เฟดได้บน iOS (file:// ใช้ el.volume แทน)
      if (location.protocol.startsWith("http") || src.startsWith("data:")) { ac.createMediaElementSource(el).connect(tr.gain); tr.routed = true; }
      else el.volume = 0;
    }
    return tr;
  }
  function fade(tr, to, sec) {
    const t = ac.currentTime, p = tr.gain.gain;
    p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(to, t + sec);
  }
  let playing = null;
  function tick() {
    if (!ok()) return;
    const want = mode && flags().bgm && !document.hidden ? mode : null;
    if (want !== playing) {
      if (playing) { const old = tracks[playing]; fade(old, 0, 0.7); old.off = ac.currentTime + 0.75; }
      playing = want;
      if (want) { const tr = tracks[want] || makeTrack(want); tr.off = 0; tr.i = 0; tr.at = ac.currentTime + 0.05; fade(tr, 1, 0.7); tr.el?.play().catch(() => {}); }
    }
    for (const [name, tr] of Object.entries(tracks)) {
      const live = name === playing || tr.off > ac.currentTime;
      if (tr.el) {
        if (!tr.routed) tr.el.volume = Math.min(1, Math.max(0, tr.el.volume + (name === playing ? 0.1 : -0.1))) ;
        if (!live && (!tr.el.paused || tr.el.currentTime)) { tr.el.pause(); tr.el.currentTime = 0; }
      } else if (live) {
        const s = SYNTH[name];
        tr.at = Math.max(tr.at, ac.currentTime);
        while (tr.at < ac.currentTime + 0.25) { s.play(tr.gain, tr.i++, tr.at); tr.at += s.step; }
      }
    }
  }
  setInterval(tick, 70);
  document.addEventListener("visibilitychange", () => { if (document.hidden) Object.values(tracks).forEach((t) => t.el?.pause()); else { playing = null; } });
  function bgm(next) { mode = next; tick(); }
  let ducks = 0;
  const duck = (v) => { if (ac) bgmOut.gain.setTargetAtTime(v, ac.currentTime, 0.08); };
  const synth = window.speechSynthesis;
  if (synth) {
    const speak = synth.speak.bind(synth);
    synth.speak = (u) => {
      const id = ++ducks; duck(0.2);
      const back = () => { if (id === ducks) duck(1); };
      u.addEventListener?.("end", back); u.addEventListener?.("error", back); setTimeout(back, 5000);
      speak(u);
    };
  }
  document.addEventListener("click", (e) => { if (e.target.closest?.("button")) window.LingoAudio.sfx("click"); });
  window.LingoAudio = {
    bind: (fn) => (flags = fn), bgm, state: () => ({ mode, playing, audio: ac?.state }),
    sfx(name) {
      const now = performance.now();
      if (!ok() || !flags().sfx || !FX[name] || now - (last[name] || 0) < (GAP[name] || 0)) return;
      last[name] = now; FX[name]();
    },
  };
})();
