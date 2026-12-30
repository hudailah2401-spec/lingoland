/**
 * Lingo Land ดินแดนภาษา — RoV-Style AI Heroes, Chibi Minions & Tower Defense Controller
 * - ทหารบริวาร: เดินเฉพาะบนเส้นเลนอย่างเดียว (ห้ามออกนอกเลน)
 * - ลดความเร็วเดินพื้นฐานของทหารบริวารลง ~35% (MINION_SPEED = 5.4)
 * - นาที 4:00+: เดินเร็วขึ้น + มี "รถถัง (Siege Minion)" ตีป้อมแรงขึ้น
 * - นาที 10:00+: อัปเกรด HP และพลังโจมตีเพิ่มขึ้น
 * - ซุปเปอร์ครีป (Super Minion): หากทำลายป้อมด้านในสุดของเลนใดได้ เลนนั้นจะปล่อยซุปเปอร์ครีปแทนในทุกเวฟ
 * - ป้อม (ป้อมเลน + ฐานหลัก) ยิงอัตโนมัติโดยเล็ง "ทหารบริวารก่อนฮีโร่" แบบ RoV
 */
(function () {
  // ========== Tunable Speed Constants (เดิม ~8.2–8.8 -> ใหม่ ~5.0–5.7 ลด ~35%) ==========
  const MINION_SPEED = 5.4;
  const MINION_SIEGE_TIME_SEC = 240;   // 4:00 นาที: รถถัง + เดินเร็วขึ้น
  const MINION_UPGRADE_TIME_SEC = 600; // 10:00 นาที: อัปเกรด HP & Damage

  function dist(ax, ay, bx, by) {
    return Math.hypot(bx - ax, by - ay);
  }

  const MINION_ROLES = [
    { role: "vanguard", labelTh: "ตัวเดินหน้า", maxHp: 95, speed: MINION_SPEED * 1.04, range: 14.5, damage: 11, fireCooldown: 1.45, radius: 2.8, scale: 1.0 },
    { role: "lantern",  labelTh: "ตัวถือโคมแสง", maxHp: 68, speed: MINION_SPEED * 0.96, range: 19.5, damage: 10, fireCooldown: 1.65, radius: 2.5, scale: 0.94 },
    { role: "keeper",   labelTh: "ตัวกันพื้นที่", maxHp: 82, speed: MINION_SPEED * 0.90, range: 16.5, damage: 9,  fireCooldown: 1.55, radius: 2.7, scale: 0.98 },
    { role: "siege",    labelTh: "รถถัง",       maxHp: 185, speed: MINION_SPEED * 1.12, range: 21.0, damage: 22, fireCooldown: 1.75, radius: 3.4, scale: 1.24, towerDamageMult: 1.9 },
    { role: "super",    labelTh: "ซุปเปอร์ครีป", maxHp: 245, speed: MINION_SPEED * 1.18, range: 17.5, damage: 26, fireCooldown: 1.35, radius: 3.5, scale: 1.32, towerDamageMult: 1.5 },
  ];

  const WAVE_COMPOSITION = ["vanguard", "vanguard", "lantern", "lantern", "keeper"];

  function getLaneWaypoints(mapPaths, team, lane) {
    const raw = (mapPaths && mapPaths[lane]) || [
      { x: 10, y: 50 },
      { x: 25, y: 27 },
      { x: 50, y: 23 },
      { x: 75, y: 27 },
      { x: 90, y: 50 },
    ];
    return team === "star" ? raw.slice() : raw.slice().reverse();
  }

  function createBotTeam(team, heroPool, basePos, aiSpeed, count) {
    // ลดความเร็ว AI ลง ~35% จากเดิม (slow 11.2->7.3, normal 13.8->9.0, coordinated 16.0->10.4)
    const speedMap = { slow: 7.3, normal: 9.0, coordinated: 10.4 };
    const fireCdMap = { slow: 1.45, normal: 1.15, coordinated: 0.9 };
    const accMap = { slow: 0.55, normal: 0.72, coordinated: 0.85 };
    const bots = [];
    for (let i = 0; i < count; i++) {
      const hero = heroPool[i % heroPool.length];
      const offsetY = count === 1 ? 0 : (i - (count - 1) / 2) * 8;
      bots.push({
        id: `${team}_bot_${i + 1}`,
        name: `${hero.name.th} (AI)`,
        team,
        heroId: hero.id,
        emoji: hero.emoji,
        color: hero.color,
        isPlayer: false,
        isMinion: false,
        x: basePos.x + (team === "star" ? 4 : -4),
        y: Math.max(18, Math.min(82, basePos.y + offsetY)),
        facing: team === "star" ? "right" : "left",
        isMoving: false,
        walkPhase: Math.random() * Math.PI * 2,
        speed: speedMap[aiSpeed] || 9.0,
        accuracy: accMap[aiSpeed] || 0.72,
        maxHp: 145,
        hp: 145,
        attackRange: 22,
        attackDamage: 18,
        fireCooldown: fireCdMap[aiSpeed] || 1.15,
        fireTimer: 0.4 + Math.random() * 0.5,
        lanePref: i % 2 === 0 ? "top" : "bottom",
        waypointIdx: 1,
        state: "march",
        respawnTimer: 0,
        respawnCount: 0,
        shieldTimer: 0,
        speedBoostTimer: 0,
        bubbleText: "",
        bubbleTimer: 0,
        lastHitByPlayer: false,
      });
    }
    return bots;
  }

  function createMinionWave(team, mapPaths, waveNumber, opts) {
    const options = opts || {};
    const elapsedSec = options.elapsedSec || 0;
    const superLanes = options.superLanes || {};
    const isSiegeTime = elapsedSec >= MINION_SIEGE_TIME_SEC;
    const isUpgraded = elapsedSec >= MINION_UPGRADE_TIME_SEC;

    const speedMult = isSiegeTime ? 1.28 : 1.0;
    const hpMult = isUpgraded ? 1.45 : 1.0;
    const dmgMult = isUpgraded ? 1.35 : 1.0;

    const minions = [];
    const baseLanePattern = waveNumber % 2 === 1
      ? ["top", "bottom", "top", "bottom", "top"]
      : ["bottom", "top", "bottom", "top", "bottom"];

    const composition = WAVE_COMPOSITION.slice();
    // นาทีที่ 4:00 เป็นต้นไป เพิ่ม "รถถัง (Siege Minion)" 1 คันในเวฟ (แทน keeper ตัวท้ายเพื่อคงสมดุล หรือเพิ่มเป็นตัวพิเศษ)
    if (isSiegeTime) {
      composition[composition.length - 1] = "siege";
    }

    composition.forEach((roleId, i) => {
      const lane = baseLanePattern[i];
      // หากทีมทำลายป้อมด้านในสุดของเลนนี้ได้แล้ว -> ปล่อย "ซุปเปอร์ครีป" แทน!
      const effectiveRoleId = superLanes[lane] && i === 0 ? "super" : roleId;
      const cfg = MINION_ROLES.find((r) => r.role === effectiveRoleId) || MINION_ROLES[0];
      const wps = getLaneWaypoints(mapPaths, team, lane);
      const start = wps[0];
      const jitterX = (team === "star" ? 1 : -1) * (i * 1.1);
      const jitterY = ((i % 3) - 1) * 2.0;

      const maxHp = Math.round(cfg.maxHp * hpMult);
      const damage = Math.round(cfg.damage * dmgMult);

      minions.push({
        id: `${team}_w${waveNumber}_m${i + 1}`,
        team, // "star" = blue left, "leaf" = pink right
        role: cfg.role,
        labelTh: cfg.labelTh,
        isMinion: true,
        isSiege: cfg.role === "siege",
        isSuper: cfg.role === "super",
        scale: cfg.scale || 1.0,
        towerDamageMult: cfg.towerDamageMult || 1.0,
        lane,
        waypoints: wps,
        waypointIdx: 1,
        x: start.x + jitterX,
        y: start.y + jitterY,
        facing: team === "star" ? "right" : "left",
        isMoving: true,
        walkPhase: Math.random() * Math.PI * 2,
        speed: cfg.speed * speedMult,
        maxHp,
        hp: maxHp,
        range: cfg.range,
        damage,
        fireCooldown: cfg.fireCooldown,
        fireTimer: Math.random() * 0.6,
        radius: cfg.radius,
        hitTimer: 0,
        shootTimer: 0,
        deathTimer: 0,
        dying: false,
        lastHitByPlayer: false,
      });
    });

    return minions;
  }

  function movePointTowards(unit, tx, ty, dt, mult, clampFn) {
    const d = dist(unit.x, unit.y, tx, ty);
    if (d < 1.2) {
      unit.isMoving = false;
      return true;
    }
    const step = unit.speed * (mult || 1) * dt;
    const ratio = Math.min(1, step / d);
    let nx = unit.x + (tx - unit.x) * ratio;
    let ny = unit.y + (ty - unit.y) * ratio;
    if (clampFn) {
      const clamped = clampFn(nx, ny);
      nx = clamped.x;
      ny = clamped.y;
    }
    const vx = nx - unit.x;
    const vy = ny - unit.y;
    unit.x = nx;
    unit.y = ny;
    unit.isMoving = true;
    if (Math.abs(vx) >= Math.abs(vy)) unit.facing = vx >= 0 ? "right" : "left";
    else unit.facing = vy >= 0 ? "down" : "up";
    unit.walkPhase += dt * (8.5 + (mult || 1) * 2.0);
    return d <= step + 1.8;
  }

  function findClosestTarget(unit, range, enemiesList, enemyTowers, enemyBase) {
    let best = null;
    let bestD = range;

    for (const e of enemiesList) {
      if (!e || e.hp <= 0 || e.dying || e.respawnTimer > 0) continue;
      const d = dist(unit.x, unit.y, e.x, e.y);
      if (d <= bestD) {
        bestD = d;
        best = { type: e.isMinion ? "minion" : "hero", ref: e, x: e.x, y: e.y, d };
      }
    }

    if (Array.isArray(enemyTowers)) {
      for (const tw of enemyTowers) {
        if (!tw || tw.hp <= 0) continue;
        const td = dist(unit.x, unit.y, tw.x, tw.y);
        if (td <= range + 3 && td < bestD) {
          bestD = td;
          best = { type: "tower", ref: tw, x: tw.x, y: tw.y, d: td };
        }
      }
    }

    if (enemyBase && enemyBase.hp > 0) {
      const bd = dist(unit.x, unit.y, enemyBase.x, enemyBase.y);
      if (bd <= range + 4 && bd < bestD) {
        best = { type: "base", ref: enemyBase, x: enemyBase.x, y: enemyBase.y, d: bd };
      }
    }

    return best;
  }

  function updateHeroBots(bots, dt, ctx) {
    const { mapPaths, player, minions, towers, bases, clampHero, onFireProjectile, respawnSec } = ctx;

    for (const bot of bots) {
      if (bot.shieldTimer > 0) bot.shieldTimer = Math.max(0, bot.shieldTimer - dt);
      if (bot.speedBoostTimer > 0) bot.speedBoostTimer = Math.max(0, bot.speedBoostTimer - dt);
      if (bot.fireTimer > 0) bot.fireTimer = Math.max(0, bot.fireTimer - dt);
      if (bot.bubbleTimer > 0) {
        bot.bubbleTimer = Math.max(0, bot.bubbleTimer - dt);
        if (bot.bubbleTimer === 0) bot.bubbleText = "";
      }

      if (bot.respawnTimer > 0) {
        bot.isMoving = false;
        bot.respawnTimer = Math.max(0, bot.respawnTimer - dt);
        if (bot.respawnTimer <= 0) {
          const ownBase = bases[bot.team];
          bot.x = ownBase.x + (bot.team === "star" ? 4 : -4);
          bot.y = ownBase.y;
          bot.hp = bot.maxHp;
          bot.state = "march";
          bot.waypointIdx = 1;
          bot.lastHitByPlayer = false;
          bot.bubbleText = "เกิดใหม่แล้ว!";
          bot.bubbleTimer = 1.6;
        }
        continue;
      }

      if (bot.hp <= 0) {
        const ownBase = bases[bot.team];
        bot.x = ownBase.x;
        bot.y = ownBase.y;
        bot.respawnTimer = respawnSec || 5;
        bot.respawnCount += 1;
        bot.state = "respawn";
        continue;
      }

      const ownBase = bases[bot.team];
      const enemyTeam = bot.team === "star" ? "leaf" : "star";
      const enemyBase = bases[enemyTeam];
      const enemyTowers = (towers || []).filter((t) => t.team === enemyTeam && t.hp > 0);
      const mult = bot.speedBoostTimer > 0 ? 1.3 : 1;

      if (bot.hp < bot.maxHp * 0.34) bot.state = "retreat";
      else if (bot.state === "retreat" && bot.hp >= bot.maxHp * 0.9) {
        bot.state = "march";
        bot.waypointIdx = 1;
      }

      if (bot.state === "retreat") {
        movePointTowards(bot, ownBase.x, ownBase.y, dt, mult * 1.15, clampHero);
        if (dist(bot.x, bot.y, ownBase.x, ownBase.y) < 11) {
          bot.hp = Math.min(bot.maxHp, bot.hp + 28 * dt);
        }
        continue;
      }

      // เดินสลับเลน/กลางสนาม: เลือกเป้าหมายใหม่เมื่อถึงหรือครบเวลา
      bot.roamTime = (bot.roamTime || 0) - dt;
      bot.disengage = Math.max(0, (bot.disengage || 0) - dt);
      if (!bot.goal || bot.roamTime <= 0 || dist(bot.x, bot.y, bot.goal.x, bot.goal.y) < 4) {
        const zone = (bot.zone = ((bot.zone ?? Math.floor(Math.random() * 3)) + 1 + Math.floor(Math.random() * 2)) % 3);
        const lane = zone === 1 ? [{ x: 35, y: 50 }, { x: 50, y: 50 }, { x: 65, y: 50 }]
          : getLaneWaypoints(mapPaths, bot.team, zone === 0 ? "top" : "bottom").slice(1, -1);
        const spots = [...lane, ...enemyTowers.filter((t) => zone !== 1 && (t.y < 50) === (zone === 0)),
          ...(ctx.crystals || []).filter((c) => c.active && !c.hidden && Math.abs(c.y - [25, 50, 75][zone]) < 14)];
        if (Math.random() < 0.12) spots.push(enemyBase);
        bot.goal = spots[Math.floor(Math.random() * spots.length)];
        bot.roamTime = 7 + Math.random() * 5;
      }
      const gem = (ctx.crystals || []).find((c) => c.active && !c.hidden && dist(bot.x, bot.y, c.x, c.y) < 4.5);
      if (gem && ctx.onCollect) ctx.onCollect(bot, gem);

      const enemyTargets = [
        ...(minions || []).filter((m) => m.team === enemyTeam && m.hp > 0 && !m.dying),
        ...bots.filter((b) => b.team === enemyTeam && b.respawnTimer <= 0 && b.hp > 0),
      ];
      if (bot.team === "leaf" && player && player.respawnTimer <= 0 && player.hp > 0) {
        enemyTargets.push(player);
      }

      const target = findClosestTarget(bot, bot.attackRange, enemyTargets, enemyTowers, enemyBase);
      bot.engaged = target ? (bot.engaged || 0) + dt : 0;
      if (bot.engaged > 5) { bot.engaged = 0; bot.disengage = 3; bot.goal = null; }
      if (target && !bot.disengage) {
        bot.isMoving = false;
        bot.facing = target.x >= bot.x ? "right" : "left";
        if (bot.fireTimer <= 0) {
          bot.fireTimer = bot.fireCooldown;
          onFireProjectile(bot, target.x, target.y, bot.attackDamage, bot.team === "star" ? "#38BDF8" : "#F472B6", 42, "hero", 1.0);
        }
        continue;
      }

      if (bot.goal) movePointTowards(bot, bot.goal.x, bot.goal.y, dt, mult, clampHero);
    }
  }

  function updateMinions(minions, dt, ctx) {
    const { player, heroBots, towers, bases, clampLane, onFireProjectile } = ctx;

    for (let i = minions.length - 1; i >= 0; i--) {
      const m = minions[i];
      if (m.hitTimer > 0) m.hitTimer = Math.max(0, m.hitTimer - dt);
      if (m.shootTimer > 0) m.shootTimer = Math.max(0, m.shootTimer - dt);
      if (m.fireTimer > 0) m.fireTimer = Math.max(0, m.fireTimer - dt);

      // เมื่อ HP หมด เล่นเฟรมล้มสั้นๆ แล้วหายออกจากสนามเลย ไม่เกิดใหม่รายตัว
      if (m.hp <= 0 && !m.dying) {
        m.dying = true;
        m.deathTimer = 0.85;
        m.isMoving = false;
        continue;
      }
      if (m.dying) {
        m.deathTimer -= dt;
        if (m.deathTimer <= 0) {
          minions.splice(i, 1);
        }
        continue;
      }

      const enemyTeam = m.team === "star" ? "leaf" : "star";
      const enemyBase = bases[enemyTeam];
      const enemyTowers = (towers || []).filter((t) => t.team === enemyTeam && t.hp > 0);
      const enemyTargets = [
        ...minions.filter((other) => other.team === enemyTeam && other.hp > 0 && !other.dying),
        ...(heroBots || []).filter((h) => h.team === enemyTeam && h.hp > 0 && h.respawnTimer <= 0),
      ];
      if (m.team === "leaf" && player && player.hp > 0 && player.respawnTimer <= 0) {
        enemyTargets.push(player);
      }

      const target = findClosestTarget(m, m.range, enemyTargets, enemyTowers, enemyBase);
      if (target) {
        m.isMoving = false;
        m.facing = target.x >= m.x ? "right" : "left";
        if (m.fireTimer <= 0) {
          m.fireTimer = m.fireCooldown;
          m.shootTimer = 0.36;
          const color = m.isSuper ? "#FACC15" : m.isSiege ? "#FB923C" : (m.team === "star" ? "#38BDF8" : "#F472B6");
          onFireProjectile(m, target.x, target.y, m.damage, color, 28, m.isSiege ? "siege" : m.isSuper ? "super" : "minion", m.towerDamageMult || 1.0);
        }
        continue;
      }

      // ทหารบริวาร: เดินเฉพาะบนเส้นเลนอย่างเดียว (clampLane)
      const wp = m.waypoints[Math.min(m.waypointIdx, m.waypoints.length - 1)];
      const reached = movePointTowards(m, wp.x, wp.y, dt, 1, clampLane);
      if (reached && m.waypointIdx < m.waypoints.length - 1) m.waypointIdx += 1;
    }
  }

  // ========== ป้อมป้องกันตัวอัตโนมัติ แบบ RoV (เล็งทหารก่อนฮีโร่) ==========
  function updateTowers(structures, dt, ctx) {
    const { player, heroBots, minions, onFireProjectile } = ctx;

    for (const st of structures) {
      if (!st || st.hp <= 0) {
        if (st) st.hasTargetInRange = false;
        continue;
      }
      if (st.fireTimer > 0) st.fireTimer = Math.max(0, st.fireTimer - dt);

      const enemyTeam = st.team === "star" ? "leaf" : "star";
      const range = st.attackRange || 19;

      // 1) เล็งทหารบริวารก่อนเสมอ
      let chosen = null;
      let bestMinionD = range;
      for (const m of minions) {
        if (m.team !== enemyTeam || m.hp <= 0 || m.dying) continue;
        const d = dist(st.x, st.y, m.x, m.y);
        if (d <= bestMinionD) {
          bestMinionD = d;
          chosen = m;
        }
      }

      // 2) หากไม่มีทหารบริวาร จึงเล็งฮีโร่
      if (!chosen) {
        let bestHeroD = range;
        for (const h of heroBots) {
          if (h.team !== enemyTeam || h.hp <= 0 || h.respawnTimer > 0) continue;
          const d = dist(st.x, st.y, h.x, h.y);
          if (d <= bestHeroD) {
            bestHeroD = d;
            chosen = h;
          }
        }
        if (enemyTeam === "star" && player && player.hp > 0 && player.respawnTimer <= 0) {
          const dp = dist(st.x, st.y, player.x, player.y);
          if (dp <= bestHeroD) chosen = player;
        }
      }

      st.hasTargetInRange = !!chosen;
      if (chosen && st.fireTimer <= 0) {
        st.fireTimer = st.fireCooldown || 1.2;
        const color = st.team === "star" ? "#38BDF8" : "#F472B6";
        onFireProjectile(st, chosen.x, chosen.y, st.attackDamage || 22, color, 40, "tower", 1.0);
      }
    }
  }

  window.LingoBots = {
    createBotTeam,
    createMinionWave,
    updateHeroBots,
    updateMinions,
    updateTowers,
    getLaneWaypoints,
    MINION_ROLES,
    MINION_SPEED,
    MINION_SIEGE_TIME_SEC,
    MINION_UPGRADE_TIME_SEC,
    dist,
  };
})();
