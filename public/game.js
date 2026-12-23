(function () {
  'use strict';

  const WORLD_W = 1600;
  const WORLD_H = 1040;
  const WALL_PAD = 42;
  const STORAGE_KEY = 'bastion9_best_v1';

  const WEAPONS = [
    {
      id: 0,
      name: 'PULSO',
      fireRate: 9.2,
      damage: 24,
      speed: 980,
      spread: 0.045,
      pellets: 1,
      pierce: 0,
      splash: 0,
      knockback: 110,
      recoil: 5,
      color: '#ff9248',
      core: '#fff5e4',
      infinite: true,
      maxAmmo: Infinity,
      startAmmo: Infinity,
    },
    {
      id: 1,
      name: 'ESCOPETA',
      fireRate: 1.65,
      damage: 19,
      speed: 860,
      spread: 0.28,
      pellets: 7,
      pierce: 0,
      splash: 0,
      knockback: 260,
      recoil: 13,
      color: '#f2b138',
      core: '#fff7de',
      infinite: false,
      maxAmmo: 40,
      startAmmo: 24,
    },
    {
      id: 2,
      name: 'RIEL',
      fireRate: 1.15,
      damage: 94,
      speed: 1750,
      spread: 0.004,
      pellets: 1,
      pierce: 5,
      splash: 0,
      knockback: 220,
      recoil: 14,
      color: '#2ec4b6',
      core: '#e6fffc',
      infinite: false,
      maxAmmo: 22,
      startAmmo: 12,
    },
    {
      id: 3,
      name: 'COHETES',
      fireRate: 1.3,
      damage: 84,
      speed: 580,
      spread: 0.06,
      pellets: 1,
      pierce: 0,
      splash: 105,
      knockback: 310,
      recoil: 11,
      color: '#ff6326',
      core: '#ffe8d1',
      infinite: false,
      maxAmmo: 18,
      startAmmo: 10,
      homing: true,
    },
  ];

  const UPGRADE_POOL = [
    {
      id: 'firerate',
      cat: 'ARMAMENTO',
      name: 'Cañón Acelerado',
      desc: 'Optimiza el ciclaje interno de todas las armas equipadas.',
      stat: '+18% Cadencia de fuego',
      apply(p) {
        p.mods.fireRate *= 1.18;
      },
    },
    {
      id: 'damage',
      cat: 'BALÍSTICA',
      name: 'Proyectiles de Tungsteno',
      desc: 'Incrementa el impacto cinético y explosivo de cada disparo.',
      stat: '+20% Daño total',
      apply(p) {
        p.mods.damage *= 1.2;
      },
    },
    {
      id: 'crit',
      cat: 'ÓPTICA',
      name: 'Núcleo de Puntería',
      desc: 'Aumenta la probabilidad de golpes críticos de daño doble.',
      stat: '+14% Prob. Crítico',
      apply(p) {
        p.mods.critChance = Math.min(0.75, p.mods.critChance + 0.14);
      },
    },
    {
      id: 'thrusters',
      cat: 'MOVILIDAD',
      name: 'Propulsores MK-II',
      desc: 'Mejora la velocidad de desplazamiento y reduce el enfriamiento del Dash.',
      stat: '+12% Velocidad · -22% CD Dash',
      apply(p) {
        p.mods.moveSpeed *= 1.12;
        p.mods.dashCooldown *= 0.78;
      },
    },
    {
      id: 'hull',
      cat: 'BLINDAJE',
      name: 'Placas de Titanio',
      desc: 'Refuerza la integridad máxima del chasis y repara daños de combate.',
      stat: '+25 Casco Máx · +45 Reparación',
      apply(p) {
        p.maxHp += 25;
        p.hp = Math.min(p.maxHp, p.hp + 45);
      },
    },
    {
      id: 'shield',
      cat: 'DEFENSA',
      name: 'Condensador de Escudo',
      desc: 'Amplía la barrera energética y acelera su regeneración pasiva.',
      stat: '+25 Escudo Máx · +35% Regen',
      apply(p) {
        p.maxShield += 25;
        p.shield = p.maxShield;
        p.mods.shieldRegen *= 1.35;
      },
    },
    {
      id: 'pierce',
      cat: 'BALÍSTICA',
      name: 'Munición Perforante',
      desc: 'Todos los proyectiles cinéticos atraviesan un objetivo adicional.',
      stat: '+1 Perforación global',
      apply(p) {
        p.mods.bonusPierce += 1;
      },
    },
    {
      id: 'resupply',
      cat: 'LOGÍSTICA',
      name: 'Depósito Táctico',
      desc: 'Recarga munición especial y extiende la duración de Sobrecarga.',
      stat: 'Munición al máximo · +3s Sobrecarga',
      apply(p) {
        p.mods.overdriveBonus += 3;
        p.ammo[1] = WEAPONS[1].maxAmmo;
        p.ammo[2] = WEAPONS[2].maxAmmo;
        p.ammo[3] = WEAPONS[3].maxAmmo;
      },
    },
  ];

  // Obstáculos simétricos que generan líneas de tiro y coberturas reales
  const OBSTACLES = [
    { x: 340, y: 250, w: 120, h: 70 },
    { x: WORLD_W - 460, y: 250, w: 120, h: 70 },
    { x: 340, y: WORLD_H - 320, w: 120, h: 70 },
    { x: WORLD_W - 460, y: WORLD_H - 320, w: 120, h: 70 },
    { x: WORLD_W / 2 - 42, y: 290, w: 84, h: 96 },
    { x: WORLD_W / 2 - 42, y: WORLD_H - 386, w: 84, h: 96 },
  ];

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function distSq(ax, ay, bx, by) {
    const dx = ax - bx;
    const dy = ay - by;
    return dx * dx + dy * dy;
  }

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function resolveCircleRect(ent, r, rect) {
    const closestX = clamp(ent.x, rect.x, rect.x + rect.w);
    const closestY = clamp(ent.y, rect.y, rect.y + rect.h);
    const dx = ent.x - closestX;
    const dy = ent.y - closestY;
    const d2 = dx * dx + dy * dy;
    if (d2 >= r * r) return false;

    if (d2 > 0.0001) {
      const d = Math.sqrt(d2);
      const push = r - d;
      ent.x += (dx / d) * push;
      ent.y += (dy / d) * push;
    } else {
      // Centro dentro del rectángulo: empujar hacia la cara más cercana
      const left = ent.x - rect.x;
      const right = rect.x + rect.w - ent.x;
      const top = ent.y - rect.y;
      const bottom = rect.y + rect.h - ent.y;
      const minSide = Math.min(left, right, top, bottom);
      if (minSide === left) ent.x = rect.x - r;
      else if (minSide === right) ent.x = rect.x + rect.w + r;
      else if (minSide === top) ent.y = rect.y - r;
      else ent.y = rect.y + rect.h + r;
    }
    return true;
  }

  function pointInRect(x, y, rect) {
    return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
  }

  class Game {
    constructor() {
      this.shell = document.getElementById('game-shell');
      this.canvas = document.getElementById('game-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.sound = new window.SoundEngine();

      this.floorCanvas = document.createElement('canvas');
      this.floorCanvas.width = WORLD_W;
      this.floorCanvas.height = WORLD_H;
      this.floorCtx = this.floorCanvas.getContext('2d');

      this.ui = {
        hud: document.getElementById('hud'),
        weaponDock: document.getElementById('weapon-dock'),
        hpText: document.getElementById('hud-hp-text'),
        hpBar: document.getElementById('hud-hp-bar'),
        shieldText: document.getElementById('hud-shield-text'),
        shieldBar: document.getElementById('hud-shield-bar'),
        dashStatus: document.getElementById('hud-dash-status'),
        dashLabel: document.getElementById('hud-dash-label'),
        waveText: document.getElementById('hud-wave-text'),
        enemiesText: document.getElementById('hud-enemies-text'),
        bossPanel: document.getElementById('hud-boss-panel'),
        bossName: document.getElementById('hud-boss-name'),
        bossHpText: document.getElementById('hud-boss-hp-text'),
        bossBar: document.getElementById('hud-boss-bar'),
        overdrive: document.getElementById('hud-overdrive'),
        score: document.getElementById('hud-score'),
        combo: document.getElementById('hud-combo'),
        comboText: document.getElementById('hud-combo-text'),
        muteIcon: document.getElementById('mute-icon'),
        waveToast: document.getElementById('wave-toast'),
        toastKicker: document.getElementById('toast-kicker'),
        toastMain: document.getElementById('toast-main'),
        screenStart: document.getElementById('screen-start'),
        screenUpgrade: document.getElementById('screen-upgrade'),
        screenPause: document.getElementById('screen-pause'),
        screenGameover: document.getElementById('screen-gameover'),
        startBest: document.getElementById('start-best-record'),
        upgradeWaveTag: document.getElementById('upgrade-wave-tag'),
        upgradeGrid: document.getElementById('upgrade-grid'),
        pauseStats: document.getElementById('pause-stats'),
        goScore: document.getElementById('go-score'),
        goWave: document.getElementById('go-wave'),
        goKills: document.getElementById('go-kills'),
        goBest: document.getElementById('go-best'),
        weaponSlots: Array.from(document.querySelectorAll('.weapon-slot')),
        ammoTexts: [0, 1, 2, 3].map((i) => document.getElementById(`ammo-${i}`)),
      };

      this.state = 'MENU'; // MENU | PLAYING | UPGRADE | PAUSED | GAMEOVER
      this.bestScore = this._loadBestScore();
      this.ui.startBest.textContent = `RÉCORD: ${this.bestScore.toLocaleString('es-ES')}`;

      this.viewW = window.innerWidth;
      this.viewH = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.camera = { x: WORLD_W / 2, y: WORLD_H / 2, shake: 0, shakeX: 0, shakeY: 0 };
      this.keys = new Set();
      this.mouse = {
        screenX: this.viewW / 2,
        screenY: this.viewH / 2,
        worldX: WORLD_W / 2,
        worldY: WORLD_H / 2,
        down: false,
      };
      this.touch = {
        active: false,
        moveId: null,
        moveOriginX: 0,
        moveOriginY: 0,
        moveX: 0,
        moveY: 0,
        aimId: null,
        aimOriginX: 0,
        aimOriginY: 0,
        aimX: 0,
        aimY: 0,
      };

      this.hitstop = 0;
      this.toastTimer = 0;
      this.currentChoices = [];

      this._resetRunData();
      this._bakeArenaFloor();
      this._setCursorVisible(true);
      this._resize();
      this._bindEvents();

      this.lastTime = performance.now();
      requestAnimationFrame((t) => this._loop(t));
    }

    _loadBestScore() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        return raw ? Math.max(0, parseInt(raw, 10) || 0) : 0;
      } catch (_) {
        return 0;
      }
    }

    _saveBestScore(val) {
      if (val <= this.bestScore) return;
      this.bestScore = val;
      try {
        localStorage.setItem(STORAGE_KEY, String(this.bestScore));
      } catch (_) {}
    }

    _resetRunData() {
      this.score = 0;
      this.kills = 0;
      this.wave = 1;
      this.combo = 1;
      this.comboTimer = 0;
      this.waveDelay = 0;
      this.spawnQueue = [];
      this.spawnTimer = 0;

      this.player = {
        x: WORLD_W / 2,
        y: WORLD_H / 2,
        vx: 0,
        vy: 0,
        r: 17,
        angle: 0,
        hp: 100,
        maxHp: 100,
        shield: 50,
        maxShield: 50,
        shieldDelay: 0,
        weaponIdx: 0,
        ammo: WEAPONS.map((w) => w.startAmmo),
        fireCooldown: 0,
        recoilKick: 0,
        crosshairSpread: 0,
        dashTimer: 0,
        dashCooldown: 0,
        dashDirX: 1,
        dashDirY: 0,
        invuln: 0,
        overdriveTimer: 0,
        muzzleFlash: 0,
        mods: {
          fireRate: 1,
          damage: 1,
          critChance: 0.1,
          moveSpeed: 1,
          dashCooldown: 1,
          shieldRegen: 1,
          bonusPierce: 0,
          overdriveBonus: 0,
        },
      };

      this.enemies = [];
      this.bullets = [];
      this.enemyBullets = [];
      this.particles = [];
      this.casings = [];
      this.beams = [];
      this.rings = [];
      this.floatTexts = [];
      this.pickups = [];
      this.afterimages = [];
    }

    _bakeArenaFloor() {
      const ctx = this.floorCtx;
      ctx.fillStyle = '#15181c';
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);

      // Placas de acero mecanizado (bloques arquitectónicos grandes, sin retícula fina)
      const plateW = 320;
      const plateH = 260;
      for (let py = 0; py < WORLD_H; py += plateH) {
        for (let px = 0; px < WORLD_W; px += plateW) {
          const shade = ((px / plateW + py / plateH) % 2 === 0) ? '#181c21' : '#161a1e';
          ctx.fillStyle = shade;
          ctx.fillRect(px + 2, py + 2, plateW - 4, plateH - 4);

          // Remaches discretos en esquinas de placa
          ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
          const inset = 14;
          ctx.fillRect(px + inset, py + inset, 3, 3);
          ctx.fillRect(px + plateW - inset - 3, py + inset, 3, 3);
          ctx.fillRect(px + inset, py + plateH - inset - 3, 3, 3);
          ctx.fillRect(px + plateW - inset - 3, py + plateH - inset - 3, 3, 3);
        }
      }

      // Textura sutil de grano y desgaste metálico
      for (let i = 0; i < 650; i++) {
        const sx = Math.random() * WORLD_W;
        const sy = Math.random() * WORLD_H;
        const sw = rand(1, 3);
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.018)' : 'rgba(0,0,0,0.09)';
        ctx.fillRect(sx, sy, sw, sw);
      }

      // Anillo táctico central de la bahía de combate
      ctx.save();
      ctx.translate(WORLD_W / 2, WORLD_H / 2);
      ctx.strokeStyle = 'rgba(242, 239, 233, 0.055)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 170, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(232, 168, 56, 0.07)';
      ctx.lineWidth = 2;
      ctx.setLineDash([20, 16]);
      ctx.beginPath();
      ctx.arc(0, 0, 225, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = 'rgba(242, 239, 233, 0.045)';
      ctx.font = '700 22px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('BASTION // 09', 0, 8);
      ctx.restore();

      // Marcas de sector en esquinas interiores
      ctx.fillStyle = 'rgba(242, 239, 233, 0.055)';
      ctx.font = '700 16px monospace';
      ctx.fillText('SEC-A1', 74, 82);
      ctx.fillText('SEC-A2', WORLD_W - 140, 82);
      ctx.fillText('SEC-B1', 74, WORLD_H - 68);
      ctx.fillText('SEC-B2', WORLD_W - 140, WORLD_H - 68);

      // Borde de seguridad perimetral con franja diagonal de advertencia
      ctx.save();
      ctx.strokeStyle = '#2a3038';
      ctx.lineWidth = WALL_PAD * 2;
      ctx.strokeRect(0, 0, WORLD_W, WORLD_H);

      ctx.strokeStyle = 'rgba(232, 168, 56, 0.28)';
      ctx.lineWidth = 3;
      ctx.strokeRect(WALL_PAD, WALL_PAD, WORLD_W - WALL_PAD * 2, WORLD_H - WALL_PAD * 2);
      ctx.restore();

      // Sombras ambientales de las coberturas fijas
      for (const ob of OBSTACLES) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.fillRect(ob.x + 10, ob.y + 12, ob.w, ob.h);
      }
    }

    _stampScorch(x, y, radius) {
      const ctx = this.floorCtx;
      const grad = ctx.createRadialGradient(x, y, 2, x, y, radius);
      grad.addColorStop(0, 'rgba(6, 7, 9, 0.72)');
      grad.addColorStop(0.55, 'rgba(14, 12, 10, 0.36)');
      grad.addColorStop(1, 'rgba(14, 12, 10, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    _stampCasing(x, y, angle) {
      const ctx = this.floorCtx;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.fillStyle = 'rgba(216, 171, 88, 0.42)';
      ctx.fillRect(-3, -1.2, 6, 2.4);
      ctx.restore();
    }

    _resize() {
      this.viewW = window.innerWidth;
      this.viewH = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.floor(this.viewW * this.dpr);
      this.canvas.height = Math.floor(this.viewH * this.dpr);
    }

    _bindEvents() {
      window.addEventListener('resize', () => this._resize());

      window.addEventListener('keydown', (e) => {
        const code = e.code;
        if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
          e.preventDefault();
        }
        this.keys.add(code);

        if (code === 'KeyM') {
          const muted = this.sound.toggleMute();
          this.ui.muteIcon.textContent = muted ? 'SFX OFF' : 'SFX ON';
          return;
        }

        if (this.state === 'PLAYING') {
          if (code === 'Digit1') this._selectWeapon(0);
          else if (code === 'Digit2') this._selectWeapon(1);
          else if (code === 'Digit3') this._selectWeapon(2);
          else if (code === 'Digit4') this._selectWeapon(3);
          else if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') {
            this._triggerDash();
          } else if (code === 'KeyP' || code === 'Escape') {
            this._pauseGame();
          }
        } else if (this.state === 'PAUSED') {
          if (code === 'KeyP' || code === 'Escape') {
            this._resumeGame();
          }
        } else if (this.state === 'UPGRADE') {
          if (code === 'Digit1' && this.currentChoices[0]) this._pickUpgrade(0);
          else if (code === 'Digit2' && this.currentChoices[1]) this._pickUpgrade(1);
          else if (code === 'Digit3' && this.currentChoices[2]) this._pickUpgrade(2);
        }
      });

      window.addEventListener('keyup', (e) => {
        this.keys.delete(e.code);
      });

      window.addEventListener('blur', () => {
        this.keys.clear();
        this.mouse.down = false;
        if (this.state === 'PLAYING') this._pauseGame();
      });

      this.canvas.addEventListener('mousemove', (e) => {
        const rect = this.canvas.getBoundingClientRect();
        this.mouse.screenX = e.clientX - rect.left;
        this.mouse.screenY = e.clientY - rect.top;
      });

      this.canvas.addEventListener('mousedown', (e) => {
        this.sound.unlock();
        if (this.state !== 'PLAYING') return;
        if (e.button === 0) {
          this.mouse.down = true;
        } else if (e.button === 2) {
          this._triggerDash();
        }
      });

      window.addEventListener('mouseup', (e) => {
        if (e.button === 0) this.mouse.down = false;
      });

      this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

      window.addEventListener('wheel', (e) => {
        if (this.state !== 'PLAYING') return;
        const dir = e.deltaY > 0 ? 1 : -1;
        let next = (this.player.weaponIdx + dir + WEAPONS.length) % WEAPONS.length;
        // Saltar armas vacías si hay otras disponibles
        for (let i = 0; i < WEAPONS.length; i++) {
          if (WEAPONS[next].infinite || this.player.ammo[next] > 0) break;
          next = (next + dir + WEAPONS.length) % WEAPONS.length;
        }
        this._selectWeapon(next);
      }, { passive: true });

      // Soporte táctil twin-stick para pantallas móviles
      this.canvas.addEventListener('touchstart', (e) => {
        this.sound.unlock();
        if (this.state !== 'PLAYING') return;
        this.touch.active = true;
        for (const t of Array.from(e.changedTouches)) {
          if (t.clientX < this.viewW * 0.5 && this.touch.moveId === null) {
            this.touch.moveId = t.identifier;
            this.touch.moveOriginX = t.clientX;
            this.touch.moveOriginY = t.clientY;
            this.touch.moveX = 0;
            this.touch.moveY = 0;
          } else if (this.touch.aimId === null) {
            this.touch.aimId = t.identifier;
            this.touch.aimOriginX = t.clientX;
            this.touch.aimOriginY = t.clientY;
            this.touch.aimX = 0;
            this.touch.aimY = 0;
            this.mouse.down = true;
          }
        }
      }, { passive: true });

      this.canvas.addEventListener('touchmove', (e) => {
        if (!this.touch.active) return;
        for (const t of Array.from(e.changedTouches)) {
          if (t.identifier === this.touch.moveId) {
            const dx = t.clientX - this.touch.moveOriginX;
            const dy = t.clientY - this.touch.moveOriginY;
            const mag = Math.hypot(dx, dy) || 1;
            const capped = Math.min(mag, 54) / 54;
            this.touch.moveX = (dx / mag) * capped;
            this.touch.moveY = (dy / mag) * capped;
          } else if (t.identifier === this.touch.aimId) {
            const dx = t.clientX - this.touch.aimOriginX;
            const dy = t.clientY - this.touch.aimOriginY;
            if (Math.hypot(dx, dy) > 8) {
              this.touch.aimX = dx;
              this.touch.aimY = dy;
              this.player.angle = Math.atan2(dy, dx);
            }
          }
        }
      }, { passive: true });

      const endTouch = (e) => {
        for (const t of Array.from(e.changedTouches)) {
          if (t.identifier === this.touch.moveId) {
            this.touch.moveId = null;
            this.touch.moveX = 0;
            this.touch.moveY = 0;
          } else if (t.identifier === this.touch.aimId) {
            this.touch.aimId = null;
            this.mouse.down = false;
          }
        }
      };
      this.canvas.addEventListener('touchend', endTouch, { passive: true });
      this.canvas.addEventListener('touchcancel', endTouch, { passive: true });

      // Botones UI
      document.getElementById('btn-start').addEventListener('click', () => {
        this.sound.unlock();
        this.sound.playClick();
        this._startNewRun();
      });

      document.getElementById('btn-resume').addEventListener('click', () => {
        this.sound.playClick();
        this._resumeGame();
      });

      document.getElementById('btn-restart-pause').addEventListener('click', () => {
        this.sound.playClick();
        this._startNewRun();
      });

      document.getElementById('btn-retry').addEventListener('click', () => {
        this.sound.playClick();
        this._startNewRun();
      });

      document.getElementById('btn-menu').addEventListener('click', () => {
        this.sound.playClick();
        this._showMenu();
      });

      document.getElementById('btn-pause').addEventListener('click', () => {
        this.sound.playClick();
        if (this.state === 'PLAYING') this._pauseGame();
        else if (this.state === 'PAUSED') this._resumeGame();
      });

      document.getElementById('btn-mute').addEventListener('click', () => {
        this.sound.unlock();
        const muted = this.sound.toggleMute();
        this.ui.muteIcon.textContent = muted ? 'SFX OFF' : 'SFX ON';
      });

      this.ui.weaponSlots.forEach((slot) => {
        slot.addEventListener('click', () => {
          if (this.state !== 'PLAYING') return;
          const idx = parseInt(slot.dataset.weapon, 10);
          this._selectWeapon(idx);
        });
      });
    }

    _setCursorVisible(visible) {
      this.shell.classList.toggle('show-cursor', visible);
    }

    _showMenu() {
      this.state = 'MENU';
      this._setCursorVisible(true);
      this.ui.hud.hidden = true;
      this.ui.weaponDock.hidden = true;
      this.ui.screenStart.hidden = false;
      this.ui.screenPause.hidden = true;
      this.ui.screenUpgrade.hidden = true;
      this.ui.screenGameover.hidden = true;
      this.ui.startBest.textContent = `RÉCORD: ${this.bestScore.toLocaleString('es-ES')}`;
    }

    _startNewRun() {
      this._resetRunData();
      this._bakeArenaFloor();
      this.state = 'PLAYING';
      this._setCursorVisible(false);

      this.ui.screenStart.hidden = true;
      this.ui.screenPause.hidden = true;
      this.ui.screenUpgrade.hidden = true;
      this.ui.screenGameover.hidden = true;
      this.ui.hud.hidden = false;
      this.ui.weaponDock.hidden = false;

      this.camera.x = this.player.x;
      this.camera.y = this.player.y;
      this._startWave(1);
      this._syncHud();
    }

    _pauseGame() {
      this.state = 'PAUSED';
      this.mouse.down = false;
      this._setCursorVisible(true);
      this.ui.pauseStats.innerHTML =
        `OLEADA ACTUAL: ${String(this.wave).padStart(2, '0')}<br>` +
        `PUNTUACIÓN: ${this.score.toLocaleString('es-ES')}<br>` +
        `HOSTILES ELIMINADOS: ${this.kills}`;
      this.ui.screenPause.hidden = false;
    }

    _resumeGame() {
      this.state = 'PLAYING';
      this._setCursorVisible(false);
      this.ui.screenPause.hidden = true;
      this.lastTime = performance.now();
    }

    _triggerGameOver() {
      this.state = 'GAMEOVER';
      this.mouse.down = false;
      this._setCursorVisible(true);
      this._saveBestScore(this.score);

      this.ui.goScore.textContent = this.score.toLocaleString('es-ES');
      this.ui.goWave.textContent = String(this.wave).padStart(2, '0');
      this.ui.goKills.textContent = String(this.kills);
      this.ui.goBest.textContent = this.bestScore.toLocaleString('es-ES');
      this.ui.screenGameover.hidden = false;
    }

    _showToast(kicker, main, isBoss) {
      this.ui.toastKicker.textContent = kicker;
      this.ui.toastMain.textContent = main;
      this.ui.waveToast.classList.toggle('boss-alert', Boolean(isBoss));
      this.ui.waveToast.hidden = false;
      this.toastTimer = isBoss ? 2.8 : 2.0;
    }

    _startWave(waveNum) {
      this.wave = waveNum;
      this.spawnQueue = [];
      this.spawnTimer = 0.5;
      const isBossWave = waveNum % 5 === 0;

      if (isBossWave) {
        this.spawnQueue.push('boss');
        const escorts = 4 + Math.floor(waveNum * 0.6);
        for (let i = 0; i < escorts; i++) {
          this.spawnQueue.push(i % 3 === 0 ? 'sniper' : 'swarmer');
        }
        this.sound.playBossAlert();
        this._showToast('ALERTA DE AMENAZA MAYOR', 'NÚCLEO TÁCTICO', true);
      } else {
        const total = 7 + waveNum * 3;
        for (let i = 0; i < total; i++) {
          const r = Math.random();
          if (waveNum >= 3 && r < 0.14) this.spawnQueue.push('carrier');
          else if (waveNum >= 2 && r < 0.34) this.spawnQueue.push('juggernaut');
          else if (r < 0.56 && (waveNum >= 2 || i >= 4)) this.spawnQueue.push('sniper');
          else this.spawnQueue.push('swarmer');
        }
        this._showToast('DESPLIEGUE HOSTIL', `OLEADA ${String(waveNum).padStart(2, '0')}`, false);
      }
      this._syncHud();
    }

    _openUpgradeScreen() {
      this.state = 'UPGRADE';
      this.mouse.down = false;
      this._setCursorVisible(true);
      this.sound.playWaveClear();

      // Reabastecimiento automático parcial entre oleadas
      this.player.shield = this.player.maxShield;
      this.player.ammo[1] = Math.min(WEAPONS[1].maxAmmo, this.player.ammo[1] + 8);
      this.player.ammo[2] = Math.min(WEAPONS[2].maxAmmo, this.player.ammo[2] + 4);
      this.player.ammo[3] = Math.min(WEAPONS[3].maxAmmo, this.player.ammo[3] + 3);

      const shuffled = [...UPGRADE_POOL].sort(() => Math.random() - 0.5);
      this.currentChoices = shuffled.slice(0, 3);

      this.ui.upgradeWaveTag.textContent = `OLEADA ${String(this.wave).padStart(2, '0')} COMPLETADA`;
      this.ui.upgradeGrid.innerHTML = '';

      this.currentChoices.forEach((upg, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'upgrade-card';
        btn.id = `upgrade-choice-${idx}`;
        btn.innerHTML =
          `<div class="upgrade-card-top">` +
            `<span class="upgrade-key">${idx + 1}</span>` +
            `<span class="upgrade-cat">${upg.cat}</span>` +
          `</div>` +
          `<div class="upgrade-name">${upg.name}</div>` +
          `<div class="upgrade-desc">${upg.desc}</div>` +
          `<div class="upgrade-stat">${upg.stat}</div>`;
        btn.addEventListener('click', () => this._pickUpgrade(idx));
        this.ui.upgradeGrid.appendChild(btn);
      });

      this.ui.screenUpgrade.hidden = false;
      this._syncHud();
    }

    _pickUpgrade(idx) {
      const choice = this.currentChoices[idx];
      if (!choice) return;
      this.sound.playPickup(true);
      choice.apply(this.player);
      this.ui.screenUpgrade.hidden = true;
      this.state = 'PLAYING';
      this._setCursorVisible(false);
      this._startWave(this.wave + 1);
    }

    _selectWeapon(idx) {
      if (idx < 0 || idx >= WEAPONS.length) return;
      if (this.player.weaponIdx === idx) return;
      this.player.weaponIdx = idx;
      this.sound.playClick();
      this._syncWeaponDock();
    }

    _triggerDash() {
      const p = this.player;
      if (p.dashCooldown > 0 || p.dashTimer > 0) return;

      let dx = 0;
      let dy = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) dy -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) dy += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) dx -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) dx += 1;

      if (dx === 0 && dy === 0) {
        dx = Math.cos(p.angle);
        dy = Math.sin(p.angle);
      } else {
        const len = Math.hypot(dx, dy);
        dx /= len;
        dy /= len;
      }

      p.dashDirX = dx;
      p.dashDirY = dy;
      p.dashTimer = 0.16;
      p.invuln = Math.max(p.invuln, 0.24);
      p.dashCooldown = 1.45 * p.mods.dashCooldown;

      this.sound.playDash();
      this._spawnRing(p.x, p.y, 12, 46, '#e8a838', 0.2);
      for (let i = 0; i < 10; i++) {
        this._spawnParticle(
          p.x,
          p.y,
          -dx * rand(90, 260) + rand(-80, 80),
          -dy * rand(90, 260) + rand(-80, 80),
          rand(2, 4.5),
          '#ff8b42',
          rand(0.16, 0.32)
        );
      }
    }

    _fireWeapon() {
      const p = this.player;
      const w = WEAPONS[p.weaponIdx];
      const overdrive = p.overdriveTimer > 0;

      if (!w.infinite && !overdrive && p.ammo[w.id] <= 0) {
        this._selectWeapon(0);
        return;
      }

      const rateMult = p.mods.fireRate * (overdrive ? 1.55 : 1);
      p.fireCooldown = 1 / (w.fireRate * rateMult);

      if (!w.infinite && !overdrive) {
        p.ammo[w.id] = Math.max(0, p.ammo[w.id] - 1);
      }

      const muzzleDist = 24;
      const mx = p.x + Math.cos(p.angle) * muzzleDist;
      const my = p.y + Math.sin(p.angle) * muzzleDist;

      for (let i = 0; i < w.pellets; i++) {
        const spreadAngle = p.angle + (Math.random() - 0.5) * w.spread;
        const speed = w.speed * (w.pellets > 1 ? rand(0.92, 1.08) : 1);
        const isCrit = Math.random() < p.mods.critChance;
        const dmg = Math.round(w.damage * p.mods.damage * (isCrit ? 1.85 : 1));

        this.bullets.push({
          x: mx,
          y: my,
          prevX: mx,
          prevY: my,
          vx: Math.cos(spreadAngle) * speed,
          vy: Math.sin(spreadAngle) * speed,
          r: w.id === 3 ? 6 : w.id === 2 ? 4 : 3.5,
          dmg,
          isCrit,
          pierceLeft: w.pierce + (w.id !== 3 ? p.mods.bonusPierce : 0),
          hitIds: new Set(),
          splash: w.splash,
          knockback: w.knockback,
          color: w.color,
          core: w.core,
          weaponId: w.id,
          homing: Boolean(w.homing),
          life: w.id === 1 ? 0.42 : w.id === 3 ? 2.1 : 1.25,
        });
      }

      p.recoilKick = Math.min(14, p.recoilKick + w.recoil * 0.7);
      p.crosshairSpread = Math.min(24, p.crosshairSpread + w.recoil * 0.85);
      p.muzzleFlash = 0.065;
      this._addShake(w.recoil * 0.42);
      this.sound.playShoot(w.id);

      // Casquillo expulsado hacia la derecha del arma (excepto riel)
      if (w.id === 0 || w.id === 1) {
        const sideAngle = p.angle + Math.PI * 0.5 + rand(-0.3, 0.3);
        const spd = rand(85, 165);
        this.casings.push({
          x: p.x + Math.cos(p.angle) * 6,
          y: p.y + Math.sin(p.angle) * 6,
          vx: Math.cos(sideAngle) * spd,
          vy: Math.sin(sideAngle) * spd,
          angle: rand(0, Math.PI * 2),
          spin: rand(-14, 14),
          life: 0.48,
        });
      }

      // Destello y chispas de boca
      for (let i = 0; i < (w.id === 1 ? 8 : 4); i++) {
        const a = p.angle + rand(-0.45, 0.45);
        const spd = rand(140, 320);
        this._spawnParticle(mx, my, Math.cos(a) * spd, Math.sin(a) * spd, rand(1.8, 3.6), w.color, rand(0.08, 0.17));
      }

      // Auto-cambio al rifle si se agota munición especial
      if (!w.infinite && !overdrive && p.ammo[w.id] === 0) {
        this._selectWeapon(0);
      } else {
        this._syncWeaponDock();
      }
    }

    _spawnEnemy(type, xOverride, yOverride) {
      let x = xOverride;
      let y = yOverride;
      if (x === undefined || y === undefined) {
        // Aparecer en el perímetro lejos del jugador
        for (let tries = 0; tries < 12; tries++) {
          const side = Math.floor(Math.random() * 4);
          if (side === 0) {
            x = rand(WALL_PAD + 30, WORLD_W - WALL_PAD - 30);
            y = WALL_PAD + 32;
          } else if (side === 1) {
            x = WORLD_W - WALL_PAD - 32;
            y = rand(WALL_PAD + 30, WORLD_H - WALL_PAD - 30);
          } else if (side === 2) {
            x = rand(WALL_PAD + 30, WORLD_W - WALL_PAD - 30);
            y = WORLD_H - WALL_PAD - 32;
          } else {
            x = WALL_PAD + 32;
            y = rand(WALL_PAD + 30, WORLD_H - WALL_PAD - 30);
          }
          if (distSq(x, y, this.player.x, this.player.y) > 340 * 340) break;
        }
      }

      const scale = 1 + (this.wave - 1) * 0.13;
      const id = Math.random().toString(36).slice(2);

      if (type === 'swarmer') {
        this.enemies.push({
          id,
          type,
          x,
          y,
          vx: 0,
          vy: 0,
          r: 14,
          hp: Math.round(38 * scale),
          maxHp: Math.round(38 * scale),
          speed: 220 + Math.min(85, this.wave * 6),
          contactDmg: 14,
          score: 100,
          angle: 0,
          hitFlash: 0,
          strafeSign: Math.random() > 0.5 ? 1 : -1,
          color: '#e0483e',
        });
      } else if (type === 'sniper') {
        this.enemies.push({
          id,
          type,
          x,
          y,
          vx: 0,
          vy: 0,
          r: 16,
          hp: Math.round(56 * scale),
          maxHp: Math.round(56 * scale),
          speed: 145,
          contactDmg: 12,
          score: 180,
          angle: 0,
          hitFlash: 0,
          fireTimer: rand(1.0, 2.0),
          telegraph: 0,
          aimAngle: 0,
          color: '#2ec4b6',
        });
      } else if (type === 'juggernaut') {
        this.enemies.push({
          id,
          type,
          x,
          y,
          vx: 0,
          vy: 0,
          r: 25,
          hp: Math.round(180 * scale),
          maxHp: Math.round(180 * scale),
          speed: 98,
          contactDmg: 24,
          score: 320,
          angle: 0,
          hitFlash: 0,
          fireTimer: rand(1.6, 2.5),
          color: '#d9822b',
        });
      } else if (type === 'carrier') {
        this.enemies.push({
          id,
          type,
          x,
          y,
          vx: 0,
          vy: 0,
          r: 23,
          hp: Math.round(145 * scale),
          maxHp: Math.round(145 * scale),
          speed: 88,
          contactDmg: 16,
          score: 280,
          angle: 0,
          hitFlash: 0,
          spawnTimer: rand(2.2, 3.4),
          color: '#9ab973',
        });
      } else if (type === 'boss') {
        const bossHp = Math.round(1250 * (1 + (this.wave / 5 - 1) * 0.55));
        this.enemies.push({
          id,
          type: 'boss',
          x: WORLD_W / 2,
          y: WALL_PAD + 90,
          vx: 0,
          vy: 0,
          r: 44,
          hp: bossHp,
          maxHp: bossHp,
          speed: 108,
          contactDmg: 30,
          score: 2500,
          angle: Math.PI / 2,
          turretAngle: 0,
          hitFlash: 0,
          attackTimer: 1.5,
          patternIdx: 0,
          color: '#e0483e',
        });
      }

      this._spawnRing(x, y, 6, 38, 'rgba(242, 239, 233, 0.45)', 0.26);
    }

    _spawnPickup(x, y, forcedType) {
      const r = Math.random();
      const type = forcedType || (r < 0.34 ? 'ammo' : r < 0.62 ? 'health' : r < 0.86 ? 'shield' : 'overdrive');
      this.pickups.push({
        x,
        y,
        type,
        r: 13,
        life: 16,
        bob: rand(0, Math.PI * 2),
      });
    }

    _damageEnemy(e, dmg, isCrit, knockX, knockY) {
      e.hp -= dmg;
      e.hitFlash = 0.09;
      const kbResist = e.type === 'boss' ? 0.08 : e.type === 'juggernaut' ? 0.32 : 1;
      e.vx += knockX * kbResist;
      e.vy += knockY * kbResist;

      this.sound.playHit(isCrit);
      this._spawnFloatText(
        e.x + rand(-10, 10),
        e.y - e.r - 4,
        isCrit ? `${dmg}!` : String(dmg),
        isCrit ? '#e8a838' : '#f2efe9',
        isCrit ? 16 : 12
      );

      for (let i = 0; i < 4; i++) {
        this._spawnParticle(
          e.x,
          e.y,
          rand(-140, 140),
          rand(-140, 140),
          rand(2, 3.8),
          isCrit ? '#e8a838' : e.color,
          rand(0.14, 0.28)
        );
      }

      if (e.hp <= 0) {
        this._killEnemy(e);
        return true;
      }
      return false;
    }

    _killEnemy(e) {
      const idx = this.enemies.indexOf(e);
      if (idx !== -1) this.enemies.splice(idx, 1);

      this.kills += 1;
      this.combo = Math.min(8, +(this.combo + 0.25).toFixed(2));
      this.comboTimer = 4.2;
      const gained = Math.round(e.score * this.combo);
      this.score += gained;
      if (this.score > this.bestScore) this._saveBestScore(this.score);

      const isBig = e.type === 'boss' || e.type === 'juggernaut' || e.type === 'carrier';
      this.hitstop = Math.max(this.hitstop, e.type === 'boss' ? 0.075 : isBig ? 0.032 : 0.012);
      this._addShake(e.type === 'boss' ? 18 : isBig ? 9 : 4.2);
      this.sound.playExplosion(e.type === 'boss' ? 2.4 : isBig ? 1.3 : 0.65);

      this._stampScorch(e.x, e.y, e.r * (e.type === 'boss' ? 1.8 : 1.35));
      this._spawnRing(e.x, e.y, 10, e.r * 2.8, e.color, 0.28);

      const shardCount = e.type === 'boss' ? 42 : isBig ? 20 : 12;
      for (let i = 0; i < shardCount; i++) {
        const a = rand(0, Math.PI * 2);
        const spd = rand(80, isBig ? 380 : 250);
        this._spawnParticle(
          e.x,
          e.y,
          Math.cos(a) * spd,
          Math.sin(a) * spd,
          rand(2.5, isBig ? 6.5 : 4.5),
          i % 3 === 0 ? '#f2efe9' : e.color,
          rand(0.24, 0.58)
        );
      }

      // Posibilidad de soltar suministros tácticos
      if (e.type === 'boss') {
        this._spawnPickup(e.x - 28, e.y, 'health');
        this._spawnPickup(e.x + 28, e.y, 'ammo');
        this._spawnPickup(e.x, e.y + 28, 'overdrive');
      } else if (isBig) {
        if (Math.random() < 0.72) this._spawnPickup(e.x, e.y);
      } else if (Math.random() < 0.16) {
        this._spawnPickup(e.x, e.y);
      }
    }

    _explodeAt(x, y, radius, baseDmg, isCrit) {
      this.sound.playExplosion(1.4);
      this._addShake(11);
      this._stampScorch(x, y, radius * 0.65);
      this._spawnRing(x, y, 14, radius, '#ff6326', 0.28);
      this._spawnRing(x, y, 6, radius * 0.65, '#ffe8d1', 0.2);

      for (let i = 0; i < 24; i++) {
        const a = rand(0, Math.PI * 2);
        const spd = rand(70, 340);
        this._spawnParticle(
          x,
          y,
          Math.cos(a) * spd,
          Math.sin(a) * spd,
          rand(3, 6.5),
          i % 2 === 0 ? '#ff6326' : '#e8a838',
          rand(0.2, 0.5)
        );
      }

      // Daño en área a enemigos cercanos
      for (const e of [...this.enemies]) {
        const d = Math.hypot(e.x - x, e.y - y);
        if (d <= radius + e.r) {
          const falloff = clamp(1 - (d / (radius + e.r)) * 0.55, 0.45, 1);
          const angle = Math.atan2(e.y - y, e.x - x);
          this._damageEnemy(
            e,
            Math.round(baseDmg * falloff),
            isCrit,
            Math.cos(angle) * 280 * falloff,
            Math.sin(angle) * 280 * falloff
          );
        }
      }
    }

    _damagePlayer(amount) {
      const p = this.player;
      if (p.invuln > 0) return;

      p.shieldDelay = 3.2;
      p.invuln = 0.42;

      let remaining = amount;
      let absorbed = false;
      if (p.shield > 0) {
        const take = Math.min(p.shield, remaining);
        p.shield -= take;
        remaining -= take;
        absorbed = remaining === 0;
      }

      if (remaining > 0) {
        p.hp = Math.max(0, p.hp - remaining);
        this.combo = 1;
        this.comboTimer = 0;
      }

      this.sound.playPlayerHurt(absorbed);
      this._addShake(absorbed ? 5.5 : 11);
      this._spawnRing(p.x, p.y, 12, 48, absorbed ? '#2ec4b6' : '#e0483e', 0.22);

      if (p.hp <= 0) {
        this._stampScorch(p.x, p.y, 68);
        this.sound.playExplosion(2.2);
        this._triggerGameOver();
      }
    }

    _addShake(amount) {
      this.camera.shake = Math.min(22, Math.max(this.camera.shake, amount));
    }

    _spawnParticle(x, y, vx, vy, size, color, life) {
      if (this.particles.length > 360) this.particles.shift();
      this.particles.push({ x, y, vx, vy, size, color, life, maxLife: life });
    }

    _spawnRing(x, y, r0, r1, color, life) {
      this.rings.push({ x, y, r0, r1, color, life, maxLife: life });
    }

    _spawnFloatText(x, y, text, color, size) {
      this.floatTexts.push({ x, y, text, color, size, life: 0.58, maxLife: 0.58 });
    }

    _loop(now) {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;

      if (this.state === 'PLAYING') {
        if (this.hitstop > 0) {
          this.hitstop -= rawDt;
        } else {
          this._update(rawDt);
        }
      } else if (this.state === 'MENU') {
        // Cámara suave patrullando la arena en el fondo del menú
        const t = now * 0.00022;
        this.camera.x = WORLD_W / 2 + Math.cos(t) * 140;
        this.camera.y = WORLD_H / 2 + Math.sin(t * 1.3) * 90;
      }

      this._render();
      requestAnimationFrame((t) => this._loop(t));
    }

    _update(dt) {
      const p = this.player;

      if (this.toastTimer > 0) {
        this.toastTimer -= dt;
        if (this.toastTimer <= 0) this.ui.waveToast.hidden = true;
      }

      if (this.comboTimer > 0) {
        this.comboTimer -= dt;
        if (this.comboTimer <= 0) this.combo = 1;
      }

      if (p.invuln > 0) p.invuln -= dt;
      if (p.fireCooldown > 0) p.fireCooldown -= dt;
      if (p.dashCooldown > 0) p.dashCooldown -= dt;
      if (p.muzzleFlash > 0) p.muzzleFlash -= dt;
      if (p.overdriveTimer > 0) p.overdriveTimer -= dt;
      p.recoilKick = Math.max(0, p.recoilKick - dt * 52);
      p.crosshairSpread = Math.max(0, p.crosshairSpread - dt * 44);

      // Regeneración de escudo tras breve pausa sin recibir daño
      if (p.shieldDelay > 0) {
        p.shieldDelay -= dt;
      } else if (p.shield < p.maxShield) {
        p.shield = Math.min(p.maxShield, p.shield + 9 * p.mods.shieldRegen * dt);
      }

      // Movimiento del jugador
      const baseSpeed = 305 * p.mods.moveSpeed;
      if (p.dashTimer > 0) {
        p.dashTimer -= dt;
        const dashSpeed = 890;
        p.vx = p.dashDirX * dashSpeed;
        p.vy = p.dashDirY * dashSpeed;
        this.afterimages.push({ x: p.x, y: p.y, angle: p.angle, life: 0.16, maxLife: 0.16 });
      } else {
        let ix = 0;
        let iy = 0;
        if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iy -= 1;
        if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iy += 1;
        if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1;
        if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1;

        if (this.touch.active && this.touch.moveId !== null) {
          ix = this.touch.moveX;
          iy = this.touch.moveY;
        }

        const mag = Math.hypot(ix, iy);
        if (mag > 1) {
          ix /= mag;
          iy /= mag;
        }

        const accel = 15;
        p.vx = lerp(p.vx, ix * baseSpeed, clamp(accel * dt, 0, 1));
        p.vy = lerp(p.vy, iy * baseSpeed, clamp(accel * dt, 0, 1));
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Límites de arena y colisión con coberturas
      p.x = clamp(p.x, WALL_PAD + p.r, WORLD_W - WALL_PAD - p.r);
      p.y = clamp(p.y, WALL_PAD + p.r, WORLD_H - WALL_PAD - p.r);
      for (const ob of OBSTACLES) resolveCircleRect(p, p.r, ob);

      // Cámara con anticipación suave hacia la mira
      const worldMouseX = this.camera.x - this.viewW / 2 + this.mouse.screenX;
      const worldMouseY = this.camera.y - this.viewH / 2 + this.mouse.screenY;
      this.mouse.worldX = worldMouseX;
      this.mouse.worldY = worldMouseY;

      if (!this.touch.active) {
        p.angle = Math.atan2(worldMouseY - p.y, worldMouseX - p.x);
      }

      const lookX = clamp((worldMouseX - p.x) * 0.16, -110, 110);
      const lookY = clamp((worldMouseY - p.y) * 0.16, -80, 80);
      const targetCamX = p.x + (this.touch.active ? 0 : lookX);
      const targetCamY = p.y + (this.touch.active ? 0 : lookY);

      this.camera.x = lerp(this.camera.x, targetCamX, clamp(7.5 * dt, 0, 1));
      this.camera.y = lerp(this.camera.y, targetCamY, clamp(7.5 * dt, 0, 1));

      if (this.viewW < WORLD_W) {
        this.camera.x = clamp(this.camera.x, this.viewW / 2, WORLD_W - this.viewW / 2);
      } else {
        this.camera.x = WORLD_W / 2;
      }
      if (this.viewH < WORLD_H) {
        this.camera.y = clamp(this.camera.y, this.viewH / 2, WORLD_H - this.viewH / 2);
      } else {
        this.camera.y = WORLD_H / 2;
      }

      if (this.camera.shake > 0.1) {
        this.camera.shakeX = rand(-this.camera.shake, this.camera.shake);
        this.camera.shakeY = rand(-this.camera.shake, this.camera.shake);
        this.camera.shake *= Math.pow(0.0018, dt);
      } else {
        this.camera.shake = 0;
        this.camera.shakeX = 0;
        this.camera.shakeY = 0;
      }

      // Disparo sostenido
      if (this.mouse.down && p.fireCooldown <= 0) {
        this._fireWeapon();
      }

      // Director de oleadas
      if (this.spawnQueue.length > 0) {
        this.spawnTimer -= dt;
        const maxAlive = Math.min(26, 9 + this.wave * 2);
        if (this.spawnTimer <= 0 && this.enemies.length < maxAlive) {
          const nextType = this.spawnQueue.shift();
          this._spawnEnemy(nextType);
          this.spawnTimer = Math.max(0.28, 0.92 - this.wave * 0.045);
        }
      } else if (this.enemies.length === 0) {
        this.waveDelay += dt;
        if (this.waveDelay >= 0.85) {
          this.waveDelay = 0;
          this._openUpgradeScreen();
          return;
        }
      }

      this._updateBullets(dt);
      this._updateEnemies(dt);
      this._updateEnemyBullets(dt);
      this._updatePickups(dt);
      this._updateEffects(dt);
      this._syncHud();
    }

    _updateBullets(dt) {
      for (let i = this.bullets.length - 1; i >= 0; i--) {
        const b = this.bullets[i];
        b.prevX = b.x;
        b.prevY = b.y;
        b.life -= dt;

        // Guía sutil para cohetes micro
        if (b.homing && this.enemies.length > 0) {
          let best = null;
          let bestD2 = 360 * 360;
          for (const e of this.enemies) {
            const d2 = distSq(b.x, b.y, e.x, e.y);
            if (d2 < bestD2) {
              bestD2 = d2;
              best = e;
            }
          }
          if (best) {
            const curA = Math.atan2(b.vy, b.vx);
            const targetA = Math.atan2(best.y - b.y, best.x - b.x);
            let diff = targetA - curA;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            const spd = Math.hypot(b.vx, b.vy);
            const nextA = curA + clamp(diff, -4.6 * dt, 4.6 * dt);
            b.vx = Math.cos(nextA) * spd;
            b.vy = Math.sin(nextA) * spd;
          }
          if (Math.random() < 0.75) {
            this._spawnParticle(b.x, b.y, rand(-35, 35), rand(-35, 35), rand(2.5, 5), 'rgba(210, 214, 220, 0.55)', 0.25);
          }
        }

        b.x += b.vx * dt;
        b.y += b.vy * dt;

        // Estela de cañón de riel
        if (b.weaponId === 2) {
          this.beams.push({ x1: b.prevX, y1: b.prevY, x2: b.x, y2: b.y, color: '#2ec4b6', life: 0.16, maxLife: 0.16, width: 4 });
        }

        // Colisión con paredes u obstáculos
        let blocked =
          b.x < WALL_PAD || b.x > WORLD_W - WALL_PAD || b.y < WALL_PAD || b.y > WORLD_H - WALL_PAD;
        if (!blocked) {
          for (const ob of OBSTACLES) {
            if (pointInRect(b.x, b.y, ob)) {
              blocked = true;
              break;
            }
          }
        }

        if (blocked || b.life <= 0) {
          if (b.splash > 0) {
            this._explodeAt(b.x, b.y, b.splash, b.dmg, b.isCrit);
          } else if (blocked) {
            for (let s = 0; s < 4; s++) {
              this._spawnParticle(b.x, b.y, rand(-140, 140), rand(-140, 140), rand(1.5, 3), '#e8a838', 0.15);
            }
          }
          this.bullets.splice(i, 1);
          continue;
        }

        // Colisión con enemigos
        let consumed = false;
        for (const e of [...this.enemies]) {
          if (b.hitIds.has(e.id)) continue;
          const hitR = e.r + b.r + (b.weaponId === 2 ? 4 : 0);
          if (distSq(b.x, b.y, e.x, e.y) <= hitR * hitR) {
            b.hitIds.add(e.id);
            if (b.splash > 0) {
              this._explodeAt(b.x, b.y, b.splash, b.dmg, b.isCrit);
              consumed = true;
              break;
            } else {
              const spd = Math.hypot(b.vx, b.vy) || 1;
              this._damageEnemy(e, b.dmg, b.isCrit, (b.vx / spd) * b.knockback, (b.vy / spd) * b.knockback);
              if (b.weaponId === 2) {
                this._spawnRing(b.x, b.y, 4, 26, '#2ec4b6', 0.18);
              }
              if (b.pierceLeft > 0) {
                b.pierceLeft -= 1;
              } else {
                consumed = true;
                break;
              }
            }
          }
        }
        if (consumed) this.bullets.splice(i, 1);
      }
    }

    _updateEnemies(dt) {
      const p = this.player;

      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (e.hitFlash > 0) e.hitFlash -= dt;

        const dx = p.x - e.x;
        const dy = p.y - e.y;
        const dist = Math.hypot(dx, dy) || 1;
        const dirX = dx / dist;
        const dirY = dy / dist;
        e.angle = Math.atan2(dy, dx);

        let desiredVx = 0;
        let desiredVy = 0;

        if (e.type === 'swarmer') {
          // Flanqueo ágil en arco
          const perpX = -dirY * e.strafeSign * 0.42;
          const perpY = dirX * e.strafeSign * 0.42;
          const len = Math.hypot(dirX + perpX, dirY + perpY) || 1;
          desiredVx = ((dirX + perpX) / len) * e.speed;
          desiredVy = ((dirY + perpY) / len) * e.speed;
        } else if (e.type === 'sniper') {
          if (dist < 260) {
            desiredVx = -dirX * e.speed;
            desiredVy = -dirY * e.speed;
          } else if (dist > 440) {
            desiredVx = dirX * e.speed;
            desiredVy = dirY * e.speed;
          } else {
            desiredVx = -dirY * e.speed * 0.55;
            desiredVy = dirX * e.speed * 0.55;
          }

          if (e.telegraph > 0) {
            e.telegraph -= dt;
            desiredVx *= 0.2;
            desiredVy *= 0.2;
            if (e.telegraph <= 0) {
              this._fireEnemyBullet(e.x, e.y, e.aimAngle, 640, 18, 5, '#2ec4b6', true);
              e.fireTimer = rand(1.9, 2.7);
            }
          } else {
            e.fireTimer -= dt;
            if (e.fireTimer <= 0 && dist < 680) {
              e.telegraph = 0.55;
              e.aimAngle = e.angle;
            }
          }
        } else if (e.type === 'juggernaut') {
          desiredVx = dirX * e.speed;
          desiredVy = dirY * e.speed;
          e.fireTimer -= dt;
          if (e.fireTimer <= 0) {
            e.fireTimer = 2.4;
            for (let k = -1; k <= 1; k++) {
              this._fireEnemyBullet(e.x, e.y, e.angle + k * 0.26, 370, 16, 6, '#e8a838', true);
            }
          }
        } else if (e.type === 'carrier') {
          if (dist < 320) {
            desiredVx = -dirX * e.speed;
            desiredVy = -dirY * e.speed;
          } else if (dist > 480) {
            desiredVx = dirX * e.speed;
            desiredVy = dirY * e.speed;
          }
          e.spawnTimer -= dt;
          if (e.spawnTimer <= 0 && this.enemies.length < 28) {
            e.spawnTimer = 3.8;
            this._spawnEnemy('swarmer', e.x + rand(-24, 24), e.y + rand(-24, 24));
          }
        } else if (e.type === 'boss') {
          e.turretAngle += dt * 1.1;
          const phase2 = e.hp < e.maxHp * 0.5;
          const spd = e.speed * (phase2 ? 1.3 : 1);
          if (dist > 260) {
            desiredVx = dirX * spd;
            desiredVy = dirY * spd;
          } else {
            desiredVx = -dirY * spd * 0.7;
            desiredVy = dirX * spd * 0.7;
          }

          e.attackTimer -= dt;
          if (e.attackTimer <= 0) {
            e.patternIdx = (e.patternIdx + 1) % 3;
            if (e.patternIdx === 0) {
              // Abanico dirigido
              const count = phase2 ? 7 : 5;
              for (let k = 0; k < count; k++) {
                const offset = (k - (count - 1) / 2) * 0.18;
                this._fireEnemyBullet(e.x, e.y, e.angle + offset, 430, 18, 6, '#ff6326', true);
              }
              e.attackTimer = phase2 ? 1.15 : 1.55;
            } else if (e.patternIdx === 1) {
              // Ráfaga radial 360°
              const ringCount = phase2 ? 16 : 12;
              for (let k = 0; k < ringCount; k++) {
                const a = e.turretAngle + (Math.PI * 2 * k) / ringCount;
                this._fireEnemyBullet(e.x, e.y, a, 320, 15, 5.5, '#e8a838', false);
              }
              e.attackTimer = phase2 ? 1.2 : 1.65;
            } else {
              // Salva rápida doble + invocación de dron si fase 2
              for (let k = -1; k <= 1; k += 2) {
                this._fireEnemyBullet(e.x, e.y, e.angle + k * 0.08, 560, 20, 6, '#e0483e', true);
              }
              if (phase2 && this.enemies.length < 14) {
                this._spawnEnemy('swarmer', e.x + rand(-45, 45), e.y + rand(-45, 45));
              }
              e.attackTimer = phase2 ? 1.0 : 1.35;
            }
          }
        }

        // Separación suave entre enemigos
        for (let j = i + 1; j < this.enemies.length; j++) {
          const o = this.enemies[j];
          const sdx = e.x - o.x;
          const sdy = e.y - o.y;
          const minDist = e.r + o.r + 4;
          const d2 = sdx * sdx + sdy * sdy;
          if (d2 > 0.01 && d2 < minDist * minDist) {
            const d = Math.sqrt(d2);
            const push = (minDist - d) * 0.5;
            const nx = sdx / d;
            const ny = sdy / d;
            e.x += nx * push;
            e.y += ny * push;
            o.x -= nx * push;
            o.y -= ny * push;
          }
        }

        e.vx = lerp(e.vx, desiredVx, clamp(6.5 * dt, 0, 1));
        e.vy = lerp(e.vy, desiredVy, clamp(6.5 * dt, 0, 1));
        e.x += e.vx * dt;
        e.y += e.vy * dt;

        e.x = clamp(e.x, WALL_PAD + e.r, WORLD_W - WALL_PAD - e.r);
        e.y = clamp(e.y, WALL_PAD + e.r, WORLD_H - WALL_PAD - e.r);
        for (const ob of OBSTACLES) {
          if (resolveCircleRect(e, e.r, ob)) {
            // Deslizar ligeramente alrededor de cobertura para no atascarse
            e.x += -dirY * 22 * dt;
            e.y += dirX * 22 * dt;
          }
        }

        // Daño por contacto con el jugador
        const contactR = e.r + p.r - 2;
        if (distSq(e.x, e.y, p.x, p.y) <= contactR * contactR) {
          this._damagePlayer(e.contactDmg);
          e.vx -= dirX * 190;
          e.vy -= dirY * 190;
        }
      }
    }

    _fireEnemyBullet(x, y, angle, speed, dmg, r, color, playSfx) {
      this.enemyBullets.push({
        x: x + Math.cos(angle) * 18,
        y: y + Math.sin(angle) * 18,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        dmg,
        r,
        color,
        life: 3.0,
      });
      if (playSfx) this.sound.playEnemyShoot(r >= 6);
    }

    _updateEnemyBullets(dt) {
      const p = this.player;
      for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
        const b = this.enemyBullets[i];
        b.life -= dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;

        let remove =
          b.life <= 0 ||
          b.x < WALL_PAD ||
          b.x > WORLD_W - WALL_PAD ||
          b.y < WALL_PAD ||
          b.y > WORLD_H - WALL_PAD;

        if (!remove) {
          for (const ob of OBSTACLES) {
            if (pointInRect(b.x, b.y, ob)) {
              remove = true;
              break;
            }
          }
        }

        if (!remove && distSq(b.x, b.y, p.x, p.y) <= (p.r + b.r) * (p.r + b.r)) {
          this._damagePlayer(b.dmg);
          remove = true;
        }

        if (remove) this.enemyBullets.splice(i, 1);
      }
    }

    _updatePickups(dt) {
      const p = this.player;
      for (let i = this.pickups.length - 1; i >= 0; i--) {
        const pk = this.pickups[i];
        pk.life -= dt;
        pk.bob += dt * 4.5;
        if (pk.life <= 0) {
          this.pickups.splice(i, 1);
          continue;
        }

        const d = Math.hypot(p.x - pk.x, p.y - pk.y);
        // Atracción magnética a corta distancia
        if (d < 130 && d > 1) {
          pk.x += ((p.x - pk.x) / d) * 280 * dt;
          pk.y += ((p.y - pk.y) / d) * 280 * dt;
        }

        if (d <= p.r + pk.r + 6) {
          if (pk.type === 'health') {
            p.hp = Math.min(p.maxHp, p.hp + 28);
            this._spawnFloatText(pk.x, pk.y - 12, '+28 CASCO', '#ff6326', 13);
            this.sound.playPickup(false);
          } else if (pk.type === 'shield') {
            p.shield = Math.min(p.maxShield, p.shield + 35);
            this._spawnFloatText(pk.x, pk.y - 12, '+35 ESCUDO', '#2ec4b6', 13);
            this.sound.playPickup(false);
          } else if (pk.type === 'ammo') {
            p.ammo[1] = Math.min(WEAPONS[1].maxAmmo, p.ammo[1] + 10);
            p.ammo[2] = Math.min(WEAPONS[2].maxAmmo, p.ammo[2] + 5);
            p.ammo[3] = Math.min(WEAPONS[3].maxAmmo, p.ammo[3] + 4);
            this._spawnFloatText(pk.x, pk.y - 12, '+MUNICIÓN', '#e8a838', 13);
            this.sound.playPickup(false);
            this._syncWeaponDock();
          } else if (pk.type === 'overdrive') {
            p.overdriveTimer = Math.max(p.overdriveTimer, 6.0 + p.mods.overdriveBonus);
            this._spawnFloatText(pk.x, pk.y - 12, 'SOBRECARGA', '#e8a838', 15);
            this.sound.playPickup(true);
          }
          this.pickups.splice(i, 1);
        }
      }
    }

    _updateEffects(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.life -= dt;
        if (pt.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= Math.pow(0.06, dt);
        pt.vy *= Math.pow(0.06, dt);
      }

      for (let i = this.casings.length - 1; i >= 0; i--) {
        const c = this.casings[i];
        c.life -= dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.vx *= Math.pow(0.04, dt);
        c.vy *= Math.pow(0.04, dt);
        c.angle += c.spin * dt;
        if (c.life <= 0) {
          this._stampCasing(c.x, c.y, c.angle);
          this.casings.splice(i, 1);
        }
      }

      for (let i = this.rings.length - 1; i >= 0; i--) {
        this.rings[i].life -= dt;
        if (this.rings[i].life <= 0) this.rings.splice(i, 1);
      }

      for (let i = this.beams.length - 1; i >= 0; i--) {
        this.beams[i].life -= dt;
        if (this.beams[i].life <= 0) this.beams.splice(i, 1);
      }

      for (let i = this.afterimages.length - 1; i >= 0; i--) {
        this.afterimages[i].life -= dt;
        if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
      }

      for (let i = this.floatTexts.length - 1; i >= 0; i--) {
        const ft = this.floatTexts[i];
        ft.life -= dt;
        ft.y -= 38 * dt;
        if (ft.life <= 0) this.floatTexts.splice(i, 1);
      }
    }

    _syncWeaponDock() {
      const p = this.player;
      this.ui.weaponSlots.forEach((slot, idx) => {
        const w = WEAPONS[idx];
        const ammo = p.ammo[idx];
        slot.classList.toggle('active', p.weaponIdx === idx);
        slot.classList.toggle('empty', !w.infinite && ammo <= 0);
        this.ui.ammoTexts[idx].textContent = w.infinite ? '∞' : String(ammo);
      });
    }

    _syncHud() {
      const p = this.player;
      this.ui.hpText.textContent = `${Math.ceil(p.hp)} / ${p.maxHp}`;
      this.ui.hpBar.style.width = `${clamp((p.hp / p.maxHp) * 100, 0, 100)}%`;

      this.ui.shieldText.textContent = `${Math.floor(p.shield)} / ${p.maxShield}`;
      this.ui.shieldBar.style.width = `${clamp((p.shield / p.maxShield) * 100, 0, 100)}%`;

      const dashReady = p.dashCooldown <= 0;
      this.ui.dashStatus.classList.toggle('recharging', !dashReady);
      this.ui.dashLabel.textContent = dashReady
        ? 'PROPULSOR LISTO'
        : `CARGANDO ${p.dashCooldown.toFixed(1)}S`;

      const remaining = this.enemies.length + this.spawnQueue.length;
      this.ui.waveText.textContent = `OLEADA ${String(this.wave).padStart(2, '0')}`;
      this.ui.enemiesText.textContent = `HOSTILES: ${remaining}`;

      const boss = this.enemies.find((e) => e.type === 'boss');
      if (boss) {
        this.ui.bossPanel.hidden = false;
        const pct = clamp((boss.hp / boss.maxHp) * 100, 0, 100);
        this.ui.bossBar.style.width = `${pct}%`;
        this.ui.bossHpText.textContent = `${Math.ceil(pct)}%`;
      } else {
        this.ui.bossPanel.hidden = true;
      }

      this.ui.overdrive.hidden = p.overdriveTimer <= 0;
      this.ui.score.textContent = String(this.score).padStart(6, '0');

      if (this.combo > 1.05) {
        this.ui.combo.hidden = false;
        this.ui.comboText.textContent = `x${this.combo.toFixed(1)}`;
      } else {
        this.ui.combo.hidden = true;
      }

      this._syncWeaponDock();
    }

    // ==================== RENDERIZADO ====================
    _render() {
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);

      ctx.fillStyle = '#0e1013';
      ctx.fillRect(0, 0, this.viewW, this.viewH);

      const camLeft = this.camera.x - this.viewW / 2 + this.camera.shakeX;
      const camTop = this.camera.y - this.viewH / 2 + this.camera.shakeY;

      ctx.save();
      ctx.translate(-camLeft, -camTop);

      // Suelo persistente con placas, cráteres y casquillos
      ctx.drawImage(this.floorCanvas, 0, 0);

      // Suministros tácticos
      this._drawPickups(ctx);

      // Coberturas metálicas chaflanadas
      this._drawObstacles(ctx);

      // Casquillos en vuelo
      for (const c of this.casings) {
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.angle);
        ctx.fillStyle = '#e5b864';
        ctx.fillRect(-3.5, -1.4, 7, 2.8);
        ctx.restore();
      }

      // Estelas del propulsor (Dash)
      for (const g of this.afterimages) {
        const alpha = (g.life / g.maxLife) * 0.35;
        ctx.save();
        ctx.translate(g.x, g.y);
        ctx.rotate(g.angle);
        ctx.fillStyle = `rgba(255, 130, 64, ${alpha})`;
        ctx.beginPath();
        ctx.moveTo(18, 0);
        ctx.lineTo(-14, -13);
        ctx.lineTo(-9, 0);
        ctx.lineTo(-14, 13);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Ondas de choque
      for (const ring of this.rings) {
        const t = 1 - ring.life / ring.maxLife;
        const r = lerp(ring.r0, ring.r1, t);
        ctx.save();
        ctx.globalAlpha = (1 - t) * 0.85;
        ctx.strokeStyle = ring.color;
        ctx.lineWidth = Math.max(1.2, 4 * (1 - t));
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Haces de riel
      for (const bm of this.beams) {
        ctx.save();
        ctx.globalAlpha = bm.life / bm.maxLife;
        ctx.strokeStyle = bm.color;
        ctx.lineWidth = bm.width * (bm.life / bm.maxLife);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(bm.x1, bm.y1);
        ctx.lineTo(bm.x2, bm.y2);
        ctx.stroke();
        ctx.restore();
      }

      // Enemigos
      this._drawEnemies(ctx);

      // Jugador
      if (this.state !== 'GAMEOVER' && this.state !== 'MENU') {
        this._drawPlayer(ctx);
      }

      // Proyectiles aliados
      for (const b of this.bullets) {
        ctx.save();
        ctx.strokeStyle = b.color;
        ctx.lineWidth = b.weaponId === 3 ? 5 : 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(b.prevX, b.prevY);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();

        ctx.fillStyle = b.core;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r * 0.75, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Proyectiles enemigos
      for (const b of this.enemyBullets) {
        ctx.save();
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff5ea';
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Partículas
      for (const pt of this.particles) {
        const a = pt.life / pt.maxLife;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = pt.color;
        ctx.fillRect(pt.x - pt.size * 0.5, pt.y - pt.size * 0.5, pt.size, pt.size);
        ctx.restore();
      }

      // Textos flotantes de daño / suministros
      for (const ft of this.floatTexts) {
        ctx.save();
        ctx.globalAlpha = clamp(ft.life / ft.maxLife, 0, 1);
        ctx.font = `700 ${ft.size}px monospace`;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#0e1013';
        ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }

      ctx.restore();

      // Viñeta ambiental sutil en bordes de pantalla
      const vig = ctx.createRadialGradient(
        this.viewW / 2,
        this.viewH / 2,
        Math.min(this.viewW, this.viewH) * 0.36,
        this.viewW / 2,
        this.viewH / 2,
        Math.max(this.viewW, this.viewH) * 0.75
      );
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(6,8,10,0.48)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, this.viewW, this.viewH);

      // Retícula táctica personalizada en combate
      if (this.state === 'PLAYING' && !this.touch.active) {
        this._drawCrosshair(ctx);
      }

      ctx.restore();
    }

    _drawObstacles(ctx) {
      for (const ob of OBSTACLES) {
        const cut = 10;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(ob.x + cut, ob.y);
        ctx.lineTo(ob.x + ob.w - cut, ob.y);
        ctx.lineTo(ob.x + ob.w, ob.y + cut);
        ctx.lineTo(ob.x + ob.w, ob.y + ob.h - cut);
        ctx.lineTo(ob.x + ob.w - cut, ob.y + ob.h);
        ctx.lineTo(ob.x + cut, ob.y + ob.h);
        ctx.lineTo(ob.x, ob.y + ob.h - cut);
        ctx.lineTo(ob.x, ob.y + cut);
        ctx.closePath();

        ctx.fillStyle = '#252b32';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#3c4550';
        ctx.stroke();

        // Tapa superior mecanizada
        ctx.fillStyle = '#2f363f';
        ctx.fillRect(ob.x + 8, ob.y + 8, ob.w - 16, ob.h - 16);

        // Franja de advertencia industrial
        ctx.fillStyle = 'rgba(232, 168, 56, 0.55)';
        ctx.fillRect(ob.x + 12, ob.y + 12, 22, 4);
        ctx.restore();
      }
    }

    _drawPickups(ctx) {
      for (const pk of this.pickups) {
        const y = pk.y + Math.sin(pk.bob) * 3.5;
        const colors = {
          health: '#ff6326',
          shield: '#2ec4b6',
          ammo: '#e8a838',
          overdrive: '#f2efe9',
        };
        const labels = {
          health: '+',
          shield: 'S',
          ammo: 'M',
          overdrive: '⚡',
        };
        const col = colors[pk.type];

        ctx.save();
        ctx.translate(pk.x, y);
        if (pk.life < 3.5 && Math.floor(pk.life * 10) % 2 === 0) {
          ctx.globalAlpha = 0.45;
        }
        ctx.fillStyle = '#181c21';
        ctx.strokeStyle = col;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -13);
        ctx.lineTo(13, 0);
        ctx.lineTo(0, 13);
        ctx.lineTo(-13, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = col;
        ctx.font = '700 12px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(labels[pk.type], 0, 1);
        ctx.restore();
      }
    }

    _drawPlayer(ctx) {
      const p = this.player;
      ctx.save();
      ctx.translate(p.x, p.y);

      // Sombra de contacto
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.ellipse(2, 6, 18, 14, 0, 0, Math.PI * 2);
      ctx.fill();

      // Aura sutil de sobrecarga o escudo activo
      if (p.overdriveTimer > 0) {
        ctx.strokeStyle = 'rgba(232, 168, 56, 0.7)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, p.r + 8, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.shield > 0) {
        ctx.strokeStyle = 'rgba(46, 196, 182, 0.25)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, p.r + 5, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.rotate(p.angle);

      // Cono de luz frontal táctico
      const cone = ctx.createRadialGradient(14, 0, 4, 90, 0, 145);
      cone.addColorStop(0, 'rgba(255, 232, 200, 0.08)');
      cone.addColorStop(1, 'rgba(255, 232, 200, 0)');
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.arc(10, 0, 145, -0.35, 0.35);
      ctx.closePath();
      ctx.fill();

      // Retroceso visual del cañón
      const kick = -p.recoilKick * 0.45;

      // Cañón del arma activa
      ctx.fillStyle = '#3b434e';
      ctx.strokeStyle = '#0e1013';
      ctx.lineWidth = 2;
      if (p.weaponIdx === 1) {
        ctx.fillRect(8 + kick, -6, 19, 12);
        ctx.strokeRect(8 + kick, -6, 19, 12);
      } else if (p.weaponIdx === 2) {
        ctx.fillRect(10 + kick, -3.5, 25, 7);
        ctx.strokeRect(10 + kick, -3.5, 25, 7);
        ctx.fillStyle = '#2ec4b6';
        ctx.fillRect(14 + kick, -1.2, 16, 2.4);
      } else if (p.weaponIdx === 3) {
        ctx.fillRect(6 + kick, -7.5, 20, 15);
        ctx.strokeRect(6 + kick, -7.5, 20, 15);
      } else {
        ctx.fillRect(10 + kick, -4, 20, 8);
        ctx.strokeRect(10 + kick, -4, 20, 8);
      }

      // Chasis blindado marfil-titanio
      const blink = p.invuln > 0 && Math.floor(p.invuln * 24) % 2 === 0;
      ctx.fillStyle = blink ? '#ff8b66' : '#f2efe9';
      ctx.strokeStyle = '#121519';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(17, 0);
      ctx.lineTo(4, -14);
      ctx.lineTo(-14, -12);
      ctx.lineTo(-10, 0);
      ctx.lineTo(-14, 12);
      ctx.lineTo(4, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Visor táctico naranja señal
      ctx.fillStyle = '#ff6326';
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(2, -6);
      ctx.lineTo(0, 0);
      ctx.lineTo(2, 6);
      ctx.closePath();
      ctx.fill();

      // Destello de boca al disparar
      if (p.muzzleFlash > 0) {
        const w = WEAPONS[p.weaponIdx];
        ctx.fillStyle = w.core;
        ctx.beginPath();
        ctx.arc(28 + kick, 0, w.id === 1 ? 11 : 7, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    _drawEnemies(ctx) {
      for (const e of this.enemies) {
        // Línea láser telegrafiada del Tirador
        if (e.type === 'sniper' && e.telegraph > 0) {
          ctx.save();
          ctx.strokeStyle = `rgba(46, 196, 182, ${0.35 + (1 - e.telegraph / 0.55) * 0.65})`;
          ctx.lineWidth = 1.6;
          ctx.setLineDash([8, 6]);
          ctx.beginPath();
          ctx.moveTo(e.x, e.y);
          ctx.lineTo(e.x + Math.cos(e.aimAngle) * 760, e.y + Math.sin(e.aimAngle) * 760);
          ctx.stroke();
          ctx.restore();
        }

        ctx.save();
        ctx.translate(e.x, e.y);

        // Sombra
        ctx.fillStyle = 'rgba(0,0,0,0.38)';
        ctx.beginPath();
        ctx.ellipse(2, 5, e.r * 0.95, e.r * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();

        const fill = e.hitFlash > 0 ? '#ffffff' : e.color;
        ctx.strokeStyle = '#101215';
        ctx.lineWidth = 2.2;

        if (e.type === 'swarmer') {
          ctx.rotate(e.angle);
          ctx.fillStyle = fill;
          ctx.beginPath();
          ctx.moveTo(16, 0);
          ctx.lineTo(-11, -11);
          ctx.lineTo(-6, 0);
          ctx.lineTo(-11, 11);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (e.type === 'sniper') {
          ctx.rotate(e.angle);
          ctx.fillStyle = '#252c33';
          ctx.fillRect(6, -3, 18, 6);
          ctx.strokeRect(6, -3, 18, 6);

          ctx.fillStyle = fill;
          ctx.beginPath();
          ctx.moveTo(14, -7);
          ctx.lineTo(-14, -12);
          ctx.lineTo(-10, 0);
          ctx.lineTo(-14, 12);
          ctx.lineTo(14, 7);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (e.type === 'juggernaut') {
          ctx.rotate(e.angle);
          ctx.fillStyle = fill;
          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const a = (Math.PI * 2 * k) / 8 + Math.PI / 8;
            const px = Math.cos(a) * e.r;
            const py = Math.sin(a) * e.r;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#21262c';
          ctx.fillRect(10, -10, 14, 20);
          ctx.strokeRect(10, -10, 14, 20);
        } else if (e.type === 'carrier') {
          ctx.rotate(performance.now() * 0.0012);
          ctx.fillStyle = fill;
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (Math.PI * 2 * k) / 6;
            const px = Math.cos(a) * e.r;
            const py = Math.sin(a) * e.r;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#181c20';
          ctx.beginPath();
          ctx.arc(0, 0, 8, 0, Math.PI * 2);
          ctx.fill();
        } else if (e.type === 'boss') {
          ctx.rotate(e.turretAngle * 0.4);
          ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : '#262b32';
          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const a = (Math.PI * 2 * k) / 8;
            const px = Math.cos(a) * e.r;
            const py = Math.sin(a) * e.r;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = fill;
          ctx.beginPath();
          ctx.arc(0, 0, 22, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Torretas perimetrales
          ctx.fillStyle = '#e8a838';
          for (let k = 0; k < 4; k++) {
            const a = (Math.PI * 2 * k) / 4;
            ctx.fillRect(Math.cos(a) * 26 - 5, Math.sin(a) * 26 - 5, 10, 10);
          }
        }

        ctx.restore();

        // Barra de vida compacta cuando está dañado (no para jefe, tiene barra superior)
        if (e.type !== 'boss' && e.hp < e.maxHp) {
          const bw = e.r * 2.1;
          const bx = e.x - bw / 2;
          const by = e.y - e.r - 11;
          ctx.fillStyle = 'rgba(14, 16, 19, 0.85)';
          ctx.fillRect(bx, by, bw, 4);
          ctx.fillStyle = e.color;
          ctx.fillRect(bx, by, bw * clamp(e.hp / e.maxHp, 0, 1), 4);
        }
      }
    }

    _drawCrosshair(ctx) {
      const x = this.mouse.screenX;
      const y = this.mouse.screenY;
      const p = this.player;
      const gap = 7 + p.crosshairSpread * 0.45;
      const len = 7;

      ctx.save();
      ctx.translate(x, y);

      // Arco de recarga del Dash alrededor de la retícula
      if (p.dashCooldown > 0) {
        const total = 1.45 * p.mods.dashCooldown;
        const prog = clamp(1 - p.dashCooldown / total, 0, 1);
        ctx.strokeStyle = 'rgba(232, 168, 56, 0.75)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, gap + 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog);
        ctx.stroke();
      }

      ctx.strokeStyle = '#f2efe9';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-gap - len, 0);
      ctx.lineTo(-gap, 0);
      ctx.moveTo(gap, 0);
      ctx.lineTo(gap + len, 0);
      ctx.moveTo(0, -gap - len);
      ctx.lineTo(0, -gap);
      ctx.moveTo(0, gap);
      ctx.lineTo(0, gap + len);
      ctx.stroke();

      ctx.fillStyle = '#ff6326';
      ctx.beginPath();
      ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    window.bastionGame = new Game();
  });
})();
