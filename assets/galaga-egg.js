(function () {
  'use strict';

  var W = 480;
  var H = 640;
  var HI_KEY = 'qe-galaga-hi';
  var STYLE_ID = 'qe-galaga-style';
  var OVERLAY_ID = 'qe-galaga-overlay';

  var COLORS = {
    bg: '#050B11',
    cyan: '#39C7E8',
    emerald: '#34D399',
    orange: '#F5821F',
    amber: '#FFB13B',
    rose: '#FF4D6D',
    violet: '#A78BFA',
    white: '#F1F6FC',
    slate: '#8A99AB'
  };

  var state = {
    open: false,
    raf: 0,
    lastTime: 0,
    muted: false,
    audioCtx: null,
    hiScore: 0,
    prevOverflow: '',
    overlay: null,
    canvas: null,
    ctx: null,
    hud: {},
    keys: { left: false, right: false, fire: false },
    touch: { left: false, right: false, fire: false },
    game: null
  };

  try {
    state.hiScore = parseInt(localStorage.getItem(HI_KEY) || '0', 10) || 0;
  } catch (e) {
    state.hiScore = 0;
  }

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    var css = [
      '#' + OVERLAY_ID + '{position:fixed;inset:0;z-index:99999;background:rgba(5,11,17,0.92);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);display:flex;align-items:center;justify-content:center;padding:12px;font-family:"Plus Jakarta Sans",system-ui,-apple-system,sans-serif;color:#F1F6FC;user-select:none;-webkit-user-select:none;}',
      '#' + OVERLAY_ID + ' *{box-sizing:border-box;}',
      '.qeg-shell{display:flex;flex-direction:column;align-items:center;gap:8px;max-width:100%;max-height:100%;background:#07121E;border:1px solid rgba(57,199,232,0.34);border-radius:16px;padding:10px 12px 12px;box-shadow:0 24px 64px rgba(0,0,0,0.75),0 0 32px rgba(57,199,232,0.14);}',
      '.qeg-hud{width:100%;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 12px;font-family:"JetBrains Mono",ui-monospace,monospace;font-size:12px;line-height:1.2;}',
      '.qeg-brand{font-weight:800;letter-spacing:0.08em;color:#39C7E8;font-size:13px;display:flex;align-items:center;gap:6px;}',
      '.qeg-brand-dot{width:7px;height:7px;border-radius:50%;background:#34D399;box-shadow:0 0 8px #34D399;}',
      '.qeg-stats{display:flex;align-items:center;gap:12px;flex-wrap:wrap;}',
      '.qeg-stat b{color:#8A99AB;font-weight:600;margin-right:4px;font-size:10px;}',
      '.qeg-stat span{color:#F1F6FC;font-weight:700;}',
      '.qeg-stat-hi span{color:#FFB13B;}',
      '.qeg-actions{display:flex;align-items:center;gap:6px;}',
      '.qeg-btn{appearance:none;border:1px solid rgba(138,228,242,0.28);background:rgba(10,37,64,0.72);color:#F1F6FC;font-family:"JetBrains Mono",monospace;font-size:11px;font-weight:700;padding:5px 9px;border-radius:8px;cursor:pointer;transition:background .15s,border-color .15s;}',
      '.qeg-btn:hover{background:rgba(57,199,232,0.18);border-color:#39C7E8;}',
      '.qeg-btn[aria-pressed="true"]{color:#8A99AB;border-color:rgba(138,153,171,0.3);}',
      '.qeg-stage-wrap{position:relative;display:flex;align-items:center;justify-content:center;border-radius:10px;overflow:hidden;border:1px solid rgba(57,199,232,0.25);background:#050B11;}',
      '.qeg-canvas{display:block;width:min(88vw,calc((100dvh - 150px) * 0.75),480px);height:auto;aspect-ratio:3 / 4;background:#050B11;touch-action:none;}',
      '.qeg-touch{display:none;width:100%;justify-content:space-between;align-items:center;gap:10px;padding-top:2px;}',
      '.qeg-dpad{display:flex;gap:10px;}',
      '.qeg-tbtn{appearance:none;border:1px solid rgba(57,199,232,0.38);background:rgba(10,37,64,0.85);color:#F1F6FC;font-family:"JetBrains Mono",monospace;font-weight:800;font-size:16px;min-width:58px;height:46px;border-radius:12px;cursor:pointer;touch-action:none;}',
      '.qeg-tbtn:active,.qeg-tbtn.is-down{background:rgba(57,199,232,0.32);border-color:#39C7E8;}',
      '.qeg-tfire{border-color:rgba(245,130,31,0.55);background:rgba(245,130,31,0.2);color:#FFB13B;min-width:94px;font-size:13px;letter-spacing:0.06em;}',
      '.qeg-tfire:active,.qeg-tfire.is-down{background:rgba(245,130,31,0.42);}',
      '.qeg-hint{font-family:"JetBrains Mono",monospace;font-size:10px;color:#8A99AB;text-align:center;}',
      '@media (hover:none) and (pointer:coarse),(max-width:760px){.qeg-touch{display:flex;}.qeg-hint{display:none;}.qeg-canvas{width:min(90vw,calc((100dvh - 185px) * 0.75),480px);}}'
    ].join('');
    var el = document.createElement('style');
    el.id = STYLE_ID;
    el.textContent = css;
    document.head.appendChild(el);
  }

  /* ---- Web Audio Retro Synth ---- */
  function ensureAudio() {
    if (state.muted) return null;
    if (!state.audioCtx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        state.audioCtx = new AC();
      } catch (e) {
        return null;
      }
    }
    if (state.audioCtx && state.audioCtx.state === 'suspended') {
      try { state.audioCtx.resume(); } catch (e) {}
    }
    return state.audioCtx;
  }

  function playTone(freqStart, freqEnd, dur, type, vol, delay) {
    var ctx = ensureAudio();
    if (!ctx) return;
    var now = ctx.currentTime + (delay || 0);
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + dur);
    }
    gain.gain.setValueAtTime(vol || 0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  }

  function playNoise(dur, vol) {
    var ctx = ensureAudio();
    if (!ctx) return;
    var len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    var src = ctx.createBufferSource();
    src.buffer = buf;
    var filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    var gain = ctx.createGain();
    gain.gain.setValueAtTime(vol || 0.14, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
  }

  var sfx = {
    shoot: function () { playTone(920, 260, 0.09, 'square', 0.055); },
    hit: function () { playTone(320, 140, 0.08, 'triangle', 0.09); playNoise(0.11, 0.09); },
    bossHit: function () { playTone(520, 290, 0.07, 'sawtooth', 0.08); },
    dive: function () { playTone(620, 220, 0.24, 'sine', 0.045); },
    powerup: function () {
      playTone(523, 659, 0.09, 'triangle', 0.09, 0);
      playTone(659, 784, 0.09, 'triangle', 0.09, 0.07);
      playTone(784, 1046, 0.14, 'triangle', 0.1, 0.14);
    },
    playerDie: function () {
      playNoise(0.45, 0.22);
      playTone(220, 48, 0.42, 'sawtooth', 0.12);
    },
    stageClear: function () {
      var notes = [523, 659, 784, 1046];
      for (var i = 0; i < notes.length; i++) {
        playTone(notes[i], notes[i], 0.11, 'square', 0.07, i * 0.09);
      }
    }
  };

  /* ---- Game Factory & Logic ---- */
  function createStars() {
    var stars = [];
    for (var i = 0; i < 85; i++) {
      var layer = (i % 3) + 1;
      stars.push({
        x: Math.random() * W,
        y: Math.random() * H,
        speed: layer === 1 ? 26 : (layer === 2 ? 52 : 90),
        size: layer === 3 ? 2 : 1.3,
        phase: Math.random() * Math.PI * 2,
        color: i % 9 === 0 ? COLORS.cyan : (i % 13 === 0 ? COLORS.emerald : (i % 17 === 0 ? COLORS.orange : COLORS.white))
      });
    }
    return stars;
  }

  function buildFormation(stageNum) {
    var enemies = [];
    var cols = 8;
    var rows = 5;
    var gapX = 44;
    var gapY = 34;
    var startX = (W - (cols - 1) * gapX) / 2;
    var startY = 76;

    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        if (r === 0 && (c < 2 || c > 5)) continue; // 4 Boss Commanders centered on Row 0
        var type = r === 0 ? 'boss' : (r <= 2 ? 'butterfly' : 'bee');
        var hp = type === 'boss' ? 2 : 1;
        var basePts = type === 'boss' ? 400 : (type === 'butterfly' ? 80 : 50);
        enemies.push({
          row: r,
          col: c,
          type: type,
          hp: hp,
          maxHp: hp,
          basePts: basePts,
          hx: startX + c * gapX,
          hy: startY + r * gapY,
          x: startX + c * gapX,
          y: -40 - r * 24,
          entering: true,
          enterDelay: (r * cols + c) * 0.025,
          state: 'formation', // 'formation' | 'diving' | 'returning'
          diveT: 0,
          diveDur: Math.max(2.1, 3.1 - stageNum * 0.1),
          diveStartX: 0,
          diveStartY: 0,
          diveSide: c < 4 ? 1 : -1,
          diveAmp: 65 + (c % 3) * 28,
          shotsLeft: stageNum >= 2 ? 2 : 1,
          angle: 0,
          alive: true
        });
      }
    }
    return enemies;
  }

  function newGame() {
    var g = {
      score: 0,
      stage: 1,
      lives: 3,
      time: 0,
      bannerText: 'STAGE 1',
      bannerTimer: 1.8,
      gameOver: false,
      overTimer: 0,
      shake: 0,
      stars: createStars(),
      player: {
        x: W / 2,
        y: H - 48,
        w: 28,
        h: 24,
        speed: 270,
        cooldown: 0,
        invuln: 1.6,
        dualTimer: 0,
        alive: true,
        respawnTimer: 0
      },
      bullets: [],
      enemyBullets: [],
      powerups: [],
      particles: [],
      popups: [],
      enemies: [],
      swayPhase: 0,
      diveCooldown: 2.2
    };
    g.enemies = buildFormation(1);
    state.game = g;
    syncHud();
  }

  function addScore(pts) {
    var g = state.game;
    g.score += pts;
    if (g.score > state.hiScore) {
      state.hiScore = g.score;
      try { localStorage.setItem(HI_KEY, String(state.hiScore)); } catch (e) {}
    }
    syncHud();
  }

  function syncHud() {
    var g = state.game;
    if (!g || !state.hud.score) return;
    state.hud.score.textContent = String(g.score);
    state.hud.hi.textContent = String(state.hiScore);
    state.hud.stage.textContent = String(g.stage);
    state.hud.lives.textContent = String(Math.max(0, g.lives));
  }

  function spawnBurst(x, y, color, count) {
    var g = state.game;
    for (var i = 0; i < count; i++) {
      var ang = Math.random() * Math.PI * 2;
      var spd = 40 + Math.random() * 170;
      g.particles.push({
        x: x,
        y: y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        size: 1.6 + Math.random() * 2.4,
        color: color
      });
    }
  }

  function spawnPopup(x, y, text, color) {
    state.game.popups.push({ x: x, y: y, text: text, color: color || COLORS.amber, life: 0.9 });
  }

  function firePlayer() {
    var g = state.game;
    var p = g.player;
    if (!p.alive || p.cooldown > 0 || g.gameOver) return;
    var dual = p.dualTimer > 0;
    var maxActive = dual ? 6 : 3;
    if (g.bullets.length >= maxActive) return;

    if (dual) {
      g.bullets.push({ x: p.x - 9, y: p.y - 12, vy: -520 });
      g.bullets.push({ x: p.x + 9, y: p.y - 12, vy: -520 });
      p.cooldown = 0.16;
    } else {
      g.bullets.push({ x: p.x, y: p.y - 14, vy: -520 });
      p.cooldown = 0.18;
    }
    sfx.shoot();
  }

  function triggerDive() {
    var g = state.game;
    var candidates = [];
    for (var i = 0; i < g.enemies.length; i++) {
      var e = g.enemies[i];
      if (e.alive && !e.entering && e.state === 'formation') candidates.push(e);
    }
    if (!candidates.length) return;
    var pick = candidates[Math.floor(Math.random() * candidates.length)];
    pick.state = 'diving';
    pick.diveT = 0;
    pick.diveStartX = pick.x;
    pick.diveStartY = pick.y;
    pick.diveSide = pick.x < g.player.x ? 1 : -1;
    pick.shotsLeft = g.stage >= 2 ? 2 : 1;
    sfx.dive();
  }

  function killPlayer() {
    var g = state.game;
    var p = g.player;
    if (!p.alive || p.invuln > 0 || g.gameOver) return;
    p.alive = false;
    p.dualTimer = 0;
    g.lives -= 1;
    g.shake = 0.35;
    spawnBurst(p.x, p.y, COLORS.cyan, 28);
    spawnBurst(p.x, p.y, COLORS.orange, 18);
    sfx.playerDie();
    syncHud();
    if (g.lives <= 0) {
      g.gameOver = true;
      g.overTimer = 0;
    } else {
      p.respawnTimer = 1.35;
    }
  }

  function update(dt) {
    var g = state.game;
    if (!g) return;
    g.time += dt;
    if (g.shake > 0) g.shake = Math.max(0, g.shake - dt);
    if (g.bannerTimer > 0) g.bannerTimer = Math.max(0, g.bannerTimer - dt);

    // Stars
    for (var si = 0; si < g.stars.length; si++) {
      var st = g.stars[si];
      st.y += st.speed * dt;
      if (st.y > H + 4) {
        st.y = -4;
        st.x = Math.random() * W;
      }
    }

    // Particles & popups
    for (var pi = g.particles.length - 1; pi >= 0; pi--) {
      var pt = g.particles[pi];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) g.particles.splice(pi, 1);
    }
    for (var qi = g.popups.length - 1; qi >= 0; qi--) {
      var pp = g.popups[qi];
      pp.y -= 28 * dt;
      pp.life -= dt;
      if (pp.life <= 0) g.popups.splice(qi, 1);
    }

    if (g.gameOver) {
      g.overTimer += dt;
      return;
    }

    // Player
    var p = g.player;
    if (p.alive) {
      var move = 0;
      if (state.keys.left || state.touch.left) move -= 1;
      if (state.keys.right || state.touch.right) move += 1;
      p.x = Math.max(20, Math.min(W - 20, p.x + move * p.speed * dt));
      if (p.cooldown > 0) p.cooldown -= dt;
      if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
      if (p.dualTimer > 0) p.dualTimer = Math.max(0, p.dualTimer - dt);
      if (state.keys.fire || state.touch.fire) firePlayer();
    } else {
      p.respawnTimer -= dt;
      if (p.respawnTimer <= 0) {
        p.alive = true;
        p.x = W / 2;
        p.invuln = 2.0;
      }
    }

    // Player bullets
    for (var bi = g.bullets.length - 1; bi >= 0; bi--) {
      var b = g.bullets[bi];
      b.y += b.vy * dt;
      if (b.y < -12) g.bullets.splice(bi, 1);
    }

    // Powerups
    for (var ui = g.powerups.length - 1; ui >= 0; ui--) {
      var pw = g.powerups[ui];
      pw.y += 125 * dt;
      if (p.alive && Math.abs(pw.x - p.x) < 22 && Math.abs(pw.y - p.y) < 22) {
        p.dualTimer = 14;
        addScore(250);
        spawnPopup(p.x, p.y - 20, 'DUAL FIRE!', COLORS.emerald);
        sfx.powerup();
        g.powerups.splice(ui, 1);
        continue;
      }
      if (pw.y > H + 20) g.powerups.splice(ui, 1);
    }

    // Enemies
    g.swayPhase += dt * 1.45;
    var swayX = Math.sin(g.swayPhase) * 26;
    var swayY = Math.cos(g.swayPhase * 2) * 4;
    var aliveCount = 0;

    for (var ei = 0; ei < g.enemies.length; ei++) {
      var e = g.enemies[ei];
      if (!e.alive) continue;
      aliveCount++;

      var slotX = e.hx + swayX;
      var slotY = e.hy + swayY;

      if (e.entering) {
        if (e.enterDelay > 0) {
          e.enterDelay -= dt;
        } else {
          var dx = slotX - e.x;
          var dy = slotY - e.y;
          var dist = Math.hypot(dx, dy);
          if (dist < 6) {
            e.x = slotX;
            e.y = slotY;
            e.entering = false;
          } else {
            var spd = 340;
            e.x += (dx / dist) * spd * dt;
            e.y += (dy / dist) * spd * dt;
          }
        }
      } else if (e.state === 'formation') {
        e.x = slotX;
        e.y = slotY;
        e.angle = 0;
      } else if (e.state === 'diving') {
        e.diveT += dt / e.diveDur;
        var u = e.diveT;
        var prevX = e.x;
        var prevY = e.y;
        // Curved swooping trajectory toward player then off bottom
        var targetX = g.player.x;
        var curve = Math.sin(u * Math.PI * 2.2) * e.diveAmp * e.diveSide;
        e.x = Math.max(18, Math.min(W - 18, e.diveStartX + (targetX - e.diveStartX) * Math.min(1, u * 1.15) + curve));
        e.y = e.diveStartY + u * (H - e.diveStartY + 55);
        e.angle = Math.atan2(e.y - prevY, e.x - prevX) + Math.PI / 2;

        if (e.shotsLeft > 0 && u > 0.28 && u < 0.72 && Math.random() < dt * 2.6) {
          e.shotsLeft -= 1;
          var bdx = p.x - e.x;
          var bdy = Math.max(40, p.y - e.y);
          var bdist = Math.hypot(bdx, bdy) || 1;
          var bspd = 210 + Math.min(90, g.stage * 15);
          g.enemyBullets.push({
            x: e.x,
            y: e.y + 10,
            vx: (bdx / bdist) * bspd,
            vy: (bdy / bdist) * bspd
          });
        }

        if (e.y > H + 30) {
          e.state = 'returning';
          e.y = -28;
          e.x = slotX;
          e.angle = 0;
        }
      } else if (e.state === 'returning') {
        var rdx = slotX - e.x;
        var rdy = slotY - e.y;
        var rdist = Math.hypot(rdx, rdy);
        if (rdist < 6) {
          e.x = slotX;
          e.y = slotY;
          e.state = 'formation';
        } else {
          e.x += (rdx / rdist) * 240 * dt;
          e.y += (rdy / rdist) * 240 * dt;
        }
      }

      // Collision: player bullet vs enemy
      for (var k = g.bullets.length - 1; k >= 0; k--) {
        var pb = g.bullets[k];
        if (Math.abs(pb.x - e.x) < 16 && Math.abs(pb.y - e.y) < 15) {
          g.bullets.splice(k, 1);
          e.hp -= 1;
          if (e.hp <= 0) {
            e.alive = false;
            var divingBonus = e.state === 'diving' ? 2 : 1;
            var pts = e.basePts * divingBonus;
            addScore(pts);
            var burstCol = e.type === 'boss' ? COLORS.emerald : (e.type === 'butterfly' ? COLORS.cyan : COLORS.orange);
            spawnBurst(e.x, e.y, burstCol, e.type === 'boss' ? 22 : 14);
            if (divingBonus > 1 || e.type === 'boss') {
              spawnPopup(e.x, e.y, '+' + pts, e.type === 'boss' ? COLORS.emerald : COLORS.amber);
            }
            if (e.type === 'boss' && e.state === 'diving') {
              g.powerups.push({ x: e.x, y: e.y });
            }
            sfx.hit();
          } else {
            spawnBurst(e.x, e.y, COLORS.amber, 7);
            sfx.bossHit();
          }
          break;
        }
      }

      // Collision: enemy body vs player
      if (e.alive && p.alive && Math.abs(e.x - p.x) < 20 && Math.abs(e.y - p.y) < 20) {
        e.alive = false;
        spawnBurst(e.x, e.y, COLORS.rose, 16);
        killPlayer();
      }
    }

    // Periodic dives
    g.diveCooldown -= dt;
    if (g.diveCooldown <= 0 && aliveCount > 0) {
      triggerDive();
      var interval = Math.max(0.75, 2.2 - g.stage * 0.16);
      g.diveCooldown = interval + Math.random() * 0.6;
    }

    // Enemy bullets
    for (var ebi = g.enemyBullets.length - 1; ebi >= 0; ebi--) {
      var eb = g.enemyBullets[ebi];
      eb.x += eb.vx * dt;
      eb.y += eb.vy * dt;
      if (p.alive && Math.abs(eb.x - p.x) < 13 && Math.abs(eb.y - p.y) < 13) {
        g.enemyBullets.splice(ebi, 1);
        killPlayer();
        continue;
      }
      if (eb.y > H + 16 || eb.x < -16 || eb.x > W + 16) {
        g.enemyBullets.splice(ebi, 1);
      }
    }

    // Stage cleared!
    if (aliveCount === 0 && !g.gameOver) {
      g.stage += 1;
      g.bannerText = 'STAGE ' + g.stage;
      g.bannerTimer = 2.0;
      g.enemyBullets = [];
      g.enemies = buildFormation(g.stage);
      g.diveCooldown = 2.0;
      sfx.stageClear();
      syncHud();
    }
  }

  /* ---- Rendering ---- */
  function drawFighter(ctx, x, y, dual) {
    ctx.save();
    ctx.translate(x, y);
    // Thruster flame
    ctx.fillStyle = COLORS.orange;
    ctx.beginPath();
    ctx.moveTo(-4, 11);
    ctx.lineTo(0, 17 + Math.random() * 4);
    ctx.lineTo(4, 11);
    ctx.closePath();
    ctx.fill();

    // Main delta hull
    ctx.fillStyle = COLORS.white;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(6, -2);
    ctx.lineTo(14, 9);
    ctx.lineTo(6, 9);
    ctx.lineTo(4, 12);
    ctx.lineTo(-4, 12);
    ctx.lineTo(-6, 9);
    ctx.lineTo(-14, 9);
    ctx.lineTo(-6, -2);
    ctx.closePath();
    ctx.fill();

    // Wing cannons
    ctx.fillStyle = dual ? COLORS.emerald : COLORS.cyan;
    ctx.fillRect(-13, 2, 3, 7);
    ctx.fillRect(10, 2, 3, 7);
    if (dual) {
      ctx.fillRect(-10, -4, 2, 6);
      ctx.fillRect(8, -4, 2, 6);
    }

    // Cockpit visor
    ctx.fillStyle = COLORS.rose;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(3, 2);
    ctx.lineTo(-3, 2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawEnemy(ctx, e, t) {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.angle);
    var flap = Math.sin(t * 9 + e.col) * 2.2;

    if (e.type === 'boss') {
      var damaged = e.hp === 1;
      var bodyCol = damaged ? COLORS.rose : COLORS.emerald;
      var trimCol = damaged ? COLORS.orange : COLORS.amber;

      ctx.fillStyle = bodyCol;
      ctx.beginPath();
      ctx.moveTo(0, -13);
      ctx.lineTo(13, -3 + flap);
      ctx.lineTo(10, 10);
      ctx.lineTo(4, 7);
      ctx.lineTo(0, 12);
      ctx.lineTo(-4, 7);
      ctx.lineTo(-10, 10);
      ctx.lineTo(-13, -3 + flap);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = trimCol;
      ctx.fillRect(-6, -6, 12, 5);
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(-4, -4, 3, 3);
      ctx.fillRect(1, -4, 3, 3);
    } else if (e.type === 'butterfly') {
      ctx.fillStyle = COLORS.cyan;
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(12, -5 - flap);
      ctx.lineTo(9, 8 + flap * 0.5);
      ctx.lineTo(0, 5);
      ctx.lineTo(-9, 8 + flap * 0.5);
      ctx.lineTo(-12, -5 - flap);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = COLORS.violet;
      ctx.fillRect(-4, -5, 8, 8);
      ctx.fillStyle = COLORS.white;
      ctx.fillRect(-3, -3, 2, 2);
      ctx.fillRect(1, -3, 2, 2);
    } else {
      ctx.fillStyle = COLORS.amber;
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(10, -2 + flap * 0.6);
      ctx.lineTo(7, 8);
      ctx.lineTo(-7, 8);
      ctx.lineTo(-10, -2 + flap * 0.6);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = COLORS.orange;
      ctx.fillRect(-5, 0, 10, 4);
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(-4, -5, 3, 3);
      ctx.fillRect(1, -5, 3, 3);
    }
    ctx.restore();
  }

  function render() {
    var ctx = state.ctx;
    var g = state.game;
    if (!ctx || !g) return;

    ctx.save();
    if (g.shake > 0) {
      var mag = g.shake * 14;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, W, H);

    // Stars
    for (var si = 0; si < g.stars.length; si++) {
      var st = g.stars[si];
      ctx.globalAlpha = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(g.time * 4 + st.phase));
      ctx.fillStyle = st.color;
      ctx.fillRect(st.x, st.y, st.size, st.size);
    }
    ctx.globalAlpha = 1;

    // Powerups (Alpha Orb)
    for (var ui = 0; ui < g.powerups.length; ui++) {
      var pw = g.powerups[ui];
      ctx.save();
      ctx.translate(pw.x, pw.y);
      ctx.fillStyle = 'rgba(52,211,153,0.22)';
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = COLORS.emerald;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = COLORS.white;
      ctx.font = 'bold 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('α', 0, 1);
      ctx.restore();
    }

    // Player bullets
    for (var bi = 0; bi < g.bullets.length; bi++) {
      var b = g.bullets[bi];
      ctx.fillStyle = g.player.dualTimer > 0 ? COLORS.emerald : COLORS.cyan;
      ctx.fillRect(b.x - 1.5, b.y - 7, 3, 12);
    }

    // Enemy bullets
    for (var ebi = 0; ebi < g.enemyBullets.length; ebi++) {
      var eb = g.enemyBullets[ebi];
      ctx.fillStyle = COLORS.rose;
      ctx.beginPath();
      ctx.arc(eb.x, eb.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COLORS.white;
      ctx.fillRect(eb.x - 1, eb.y - 1, 2, 2);
    }

    // Enemies
    for (var ei = 0; ei < g.enemies.length; ei++) {
      var e = g.enemies[ei];
      if (e.alive) drawEnemy(ctx, e, g.time);
    }

    // Player
    var p = g.player;
    if (p.alive) {
      var blink = p.invuln > 0 && Math.floor(g.time * 14) % 2 === 0;
      if (!blink) drawFighter(ctx, p.x, p.y, p.dualTimer > 0);
    }

    // Particles
    for (var pi = 0; pi < g.particles.length; pi++) {
      var pt = g.particles[pi];
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    // Popups
    ctx.font = 'bold 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    for (var qi = 0; qi < g.popups.length; qi++) {
      var pp = g.popups[qi];
      ctx.globalAlpha = Math.min(1, pp.life * 1.4);
      ctx.fillStyle = pp.color;
      ctx.fillText(pp.text, pp.x, pp.y);
    }
    ctx.globalAlpha = 1;

    // Dual-fire HUD bar on canvas
    if (p.dualTimer > 0 && !g.gameOver) {
      ctx.fillStyle = 'rgba(52,211,153,0.18)';
      ctx.fillRect(14, H - 14, 110, 5);
      ctx.fillStyle = COLORS.emerald;
      ctx.fillRect(14, H - 14, 110 * (p.dualTimer / 14), 5);
      ctx.fillStyle = COLORS.emerald;
      ctx.font = 'bold 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('DUAL FIRE', 14, H - 20);
    }

    // Stage banner
    if (g.bannerTimer > 0 && !g.gameOver) {
      ctx.fillStyle = 'rgba(5,11,17,0.72)';
      ctx.fillRect(0, H * 0.44 - 28, W, 56);
      ctx.fillStyle = COLORS.cyan;
      ctx.font = '800 22px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(g.bannerText, W / 2, H * 0.44);
    }

    // Game Over overlay
    if (g.gameOver) {
      ctx.fillStyle = 'rgba(5,11,17,0.8)';
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = COLORS.rose;
      ctx.font = '800 30px "JetBrains Mono", monospace';
      ctx.fillText('GAME OVER', W / 2, H * 0.40);
      ctx.fillStyle = COLORS.white;
      ctx.font = '700 15px "JetBrains Mono", monospace';
      ctx.fillText('SCORE: ' + g.score + '   HI: ' + state.hiScore, W / 2, H * 0.48);
      ctx.fillStyle = COLORS.emerald;
      ctx.font = '700 13px "JetBrains Mono", monospace';
      ctx.fillText('PRESS ENTER OR SPACE TO PLAY AGAIN', W / 2, H * 0.56);
    }

    ctx.restore();
  }

  function loop(now) {
    if (!state.open) return;
    if (!state.lastTime) state.lastTime = now;
    var dt = Math.min(0.05, (now - state.lastTime) / 1000);
    state.lastTime = now;
    update(dt);
    render();
    state.raf = requestAnimationFrame(loop);
  }

  /* ---- Input & Lifecycle ---- */
  function onKeyDown(e) {
    if (!state.open) return;
    var k = e.key;
    if (k === 'Escape') {
      e.preventDefault();
      close();
      return;
    }
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') {
      e.preventDefault();
      state.keys.left = true;
    } else if (k === 'ArrowRight' || k === 'd' || k === 'D') {
      e.preventDefault();
      state.keys.right = true;
    } else if (k === ' ' || k === 'ArrowUp' || k === 'w' || k === 'W') {
      e.preventDefault();
      if (state.game && state.game.gameOver && state.game.overTimer > 0.35 && k === ' ') {
        newGame();
        return;
      }
      state.keys.fire = true;
    } else if (k === 'ArrowDown') {
      e.preventDefault();
    } else if (k === 'Enter' && state.game && state.game.gameOver) {
      e.preventDefault();
      newGame();
    }
  }

  function onKeyUp(e) {
    if (!state.open) return;
    var k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') state.keys.left = false;
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') state.keys.right = false;
    else if (k === ' ' || k === 'ArrowUp' || k === 'w' || k === 'W') state.keys.fire = false;
  }

  function bindTouch(btn, key) {
    function down(e) {
      e.preventDefault();
      ensureAudio();
      state.touch[key] = true;
      btn.classList.add('is-down');
      if (key === 'fire' && state.game && state.game.gameOver && state.game.overTimer > 0.35) {
        newGame();
      }
    }
    function up(e) {
      if (e) e.preventDefault();
      state.touch[key] = false;
      btn.classList.remove('is-down');
    }
    btn.addEventListener('pointerdown', down);
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('pointerleave', up);
  }

  function buildOverlay() {
    injectStyles();
    var ov = document.createElement('div');
    ov.id = OVERLAY_ID;
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-label', 'Quantum Galaga Arcade');

    ov.innerHTML = [
      '<div class="qeg-shell">',
      '  <div class="qeg-hud">',
      '    <div class="qeg-brand"><span class="qeg-brand-dot"></span>QUANTUM GALAGA</div>',
      '    <div class="qeg-stats">',
      '      <span class="qeg-stat"><b>SCORE</b><span id="qeg-score">0</span></span>',
      '      <span class="qeg-stat qeg-stat-hi"><b>HI</b><span id="qeg-hi">0</span></span>',
      '      <span class="qeg-stat"><b>STAGE</b><span id="qeg-stage">1</span></span>',
      '      <span class="qeg-stat"><b>LIVES</b><span id="qeg-lives">3</span></span>',
      '    </div>',
      '    <div class="qeg-actions">',
      '      <button type="button" class="qeg-btn" id="qeg-mute" aria-pressed="false">SFX ON</button>',
      '      <button type="button" class="qeg-btn" id="qeg-close">Close (Esc)</button>',
      '    </div>',
      '  </div>',
      '  <div class="qeg-stage-wrap">',
      '    <canvas class="qeg-canvas" id="qeg-canvas"></canvas>',
      '  </div>',
      '  <div class="qeg-touch">',
      '    <div class="qeg-dpad">',
      '      <button type="button" class="qeg-tbtn" id="qeg-left" aria-label="Move Left">&#9664;</button>',
      '      <button type="button" class="qeg-tbtn" id="qeg-right" aria-label="Move Right">&#9654;</button>',
      '    </div>',
      '    <button type="button" class="qeg-tbtn qeg-tfire" id="qeg-fire">FIRE</button>',
      '  </div>',
      '  <div class="qeg-hint">Move: &larr;/&rarr; or A/D &nbsp;&middot;&nbsp; Fire: Space / &uarr; / W &nbsp;&middot;&nbsp; Catch diving Boss &alpha; orbs for Dual Fire</div>',
      '</div>'
    ].join('');

    document.body.appendChild(ov);

    var canvas = document.getElementById('qeg-canvas');
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    state.overlay = ov;
    state.canvas = canvas;
    state.ctx = ctx;
    state.hud = {
      score: document.getElementById('qeg-score'),
      hi: document.getElementById('qeg-hi'),
      stage: document.getElementById('qeg-stage'),
      lives: document.getElementById('qeg-lives')
    };

    var muteBtn = document.getElementById('qeg-mute');
    muteBtn.addEventListener('click', function () {
      state.muted = !state.muted;
      muteBtn.setAttribute('aria-pressed', state.muted ? 'true' : 'false');
      muteBtn.textContent = state.muted ? 'SFX OFF' : 'SFX ON';
    });

    document.getElementById('qeg-close').addEventListener('click', close);
    ov.addEventListener('click', function (e) {
      if (e.target === ov) close();
    });

    bindTouch(document.getElementById('qeg-left'), 'left');
    bindTouch(document.getElementById('qeg-right'), 'right');
    bindTouch(document.getElementById('qeg-fire'), 'fire');
  }

  function open() {
    if (state.open) {
      newGame();
      return;
    }
    state.open = true;
    state.prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    state.keys.left = false;
    state.keys.right = false;
    state.keys.fire = false;
    state.touch.left = false;
    state.touch.right = false;
    state.touch.fire = false;

    buildOverlay();
    newGame();
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    state.lastTime = 0;
    state.raf = requestAnimationFrame(loop);
  }

  function close() {
    if (!state.open) return;
    state.open = false;
    if (state.raf) {
      cancelAnimationFrame(state.raf);
      state.raf = 0;
    }
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    document.body.style.overflow = state.prevOverflow || '';
    if (state.overlay && state.overlay.parentNode) {
      state.overlay.parentNode.removeChild(state.overlay);
    }
    state.overlay = null;
    state.canvas = null;
    state.ctx = null;
    state.hud = {};
  }

  window.QuantumGalaga = { open: open, close: close };

  if (window.__qeGalagaPendingOpen) {
    window.__qeGalagaPendingOpen = false;
    open();
  }
})();
