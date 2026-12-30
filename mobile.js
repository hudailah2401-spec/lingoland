(function () {
  const wrap = document.querySelector(".canvas-wrap");
  const base = document.createElement("div"); base.id = "joystick"; base.innerHTML = "<i></i>"; wrap.appendChild(base);
  const knob = base.firstChild, joy = (window.LINGO_JOY = { x: 0, y: 0 });
  let pid = null;
  function move(e) {
    const r = base.getBoundingClientRect(), R = r.width / 2;
    let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R;
    const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; }
    knob.style.transform = `translate(${x * R * 0.6}px, ${y * R * 0.6}px)`;
    const dead = d < 0.2; joy.x = dead ? 0 : x; joy.y = dead ? 0 : y;
  }
  function end(e) { if (e && e.pointerId !== pid) return; pid = null; joy.x = joy.y = 0; knob.style.transform = ""; }
  base.addEventListener("pointerdown", (e) => { e.preventDefault(); pid = e.pointerId; base.setPointerCapture(pid); move(e); });
  base.addEventListener("pointermove", (e) => { if (e.pointerId === pid) move(e); });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach((n) => base.addEventListener(n, end));
  window.addEventListener("blur", () => end());
  // นิ้วที่สองไม่สร้างเหตุการณ์ click จึงสั่งกดปุ่มให้เอง
  document.getElementById("screen-game").addEventListener("pointerdown", (e) => {
    const b = e.target.closest("button");
    if (b && e.pointerType === "touch" && !e.isPrimary) { e.preventDefault(); b.click(); }
  });

  const tip = document.createElement("div"); tip.id = "rotate-tip";
  tip.innerHTML = '<span>📱 หมุนหน้าจอแนวนอนเพื่อเล่นได้กว้างขึ้น</span><button type="button" aria-label="ปิด">✕</button>';
  tip.querySelector("button").onclick = () => tip.remove();
  document.getElementById("screen-game").appendChild(tip);
  // ขนาด canvas ตามจอเมื่อหมุนเครื่องหรือแถบ URL ยืดหด
  const refit = () => window.dispatchEvent(new Event("resize"));
  window.addEventListener("orientationchange", () => setTimeout(refit, 300));
  window.visualViewport?.addEventListener("resize", refit);
  document.addEventListener("gesturestart", (e) => e.preventDefault());
})();
