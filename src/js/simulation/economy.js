/**
 * Economy, coin generation, shop services, achievements, and predatory hunting.
 */
(function (Aqua) {
  'use strict';

  const getAliveFish = () => Aqua.State.runtime.fishes.filter((f) => !f.dead);

  const ACHIEVEMENTS = [
    ['hatch', 'Đàn đầu tiên', 'Có cá con nở', 30, () => Aqua.LifeCycle.life.gen > 1],
    ['gen3', 'Gia tộc 3 thế hệ', 'Đạt thế hệ thứ 3 trở lên', 80, () => Aqua.LifeCycle.life.gen >= 3],
    ['sp5', 'Thủy cung đa sắc', '5 loài cùng sống khỏe', 50, () => new Set(getAliveFish().filter((f) => f.hp >= 90).map((f) => f.species.id)).size >= 5],
    ['f15', 'Đại gia đình', '15 chú cá trong hồ', 60, () => getAliveFish().length >= 15],
    ['crew3', 'Đội ngũ dọn bể', 'Có ít nhất 3 Tép / Ốc / Cá lau kính', 40, () => (Aqua.State.runtime.cleanupCrew?.length || 0) >= 3],
    ['setup', 'Nghệ nhân Setup', 'Tùy biến hoặc đổi bối cảnh bể cá', 35, () => Aqua.State.sim.setup.preset !== 'natural' || (Aqua.State.runtime.propItems?.length || 0) !== 24],
    ['week', 'Bình yên 7 ngày', 'Duy trì hồ 7 ngày', 80, () => Aqua.State.sim.day >= 7],
    ['hunt', 'Luật rừng xanh', 'Chứng kiến một cuộc săn mồi', 20, () => eco.hunted > 0]
  ];

  function getRank() {
    const done = eco.ach.size;
    if (done >= 7) return { title: 'Bậc thầy Sinh thái', color: 'text-amber-300' };
    if (done >= 5) return { title: 'Nghệ nhân Iwagumi', color: 'text-emerald-300' };
    if (done >= 3) return { title: 'Người chơi Thủy sinh', color: 'text-sky-300' };
    return { title: 'Tân binh Hồ cá', color: 'text-slate-300' };
  }

  const SERVICES = [
    {
      name: 'Thức ăn cao cấp',
      desc: 'Giảm đói toàn đàn ngay lập tức',
      cost: 20,
      apply: () => getAliveFish().forEach((f) => { f.hunger = Math.max(0, f.hunger - 45); })
    },
    {
      name: 'Châm vi sinh',
      desc: 'Tăng mật độ vi khuẩn lọc có lợi',
      cost: 20,
      apply: () => document.getElementById('btn-add-bacteria')?.click()
    },
    {
      name: 'Thay nước 30%',
      desc: 'Loại bỏ độc tố NH₃ / NO₂ / NO₃',
      cost: 10,
      apply: () => document.getElementById('btn-wc-30')?.click()
    },
    {
      name: 'Cạo rêu & hút cặn',
      desc: 'Giữ mặt kính trong vắt',
      cost: 8,
      apply: () => document.getElementById('btn-scrape-algae')?.click()
    },
    {
      name: 'Thuốc đa năng',
      desc: 'Chữa sạch bệnh và hồi 25 HP',
      cost: 35,
      apply: () => getAliveFish().forEach((f) => {
        if (f.disease !== 'healthy') {
          f.disease = 'healthy';
          f.hp = Math.min(100, f.hp + 25);
        }
      })
    }
  ];

  const eco = {
    coins: 150,
    ach: new Set(),
    sandbox: false,
    hunting: true,
    hunted: 0,
    tick: 0
  };

  window.__eco = {
    dump() {
      return { c: eco.coins, a: [...eco.ach], s: eco.sandbox, h: eco.hunting };
    },
    restore(d) {
      eco.coins = d.c;
      eco.ach = new Set(d.a);
      eco.sandbox = d.s;
      eco.hunting = d.h;
      syncCoinsUI();
    }
  };

  function pay(price) {
    if (!eco.sandbox && eco.coins < price) {
      Aqua.Utils.showToast('Không đủ xu! Nuôi cá khỏe mạnh để kiếm thêm.');
      return false;
    }
    if (!eco.sandbox) eco.coins -= price;
    syncCoinsUI();
    return true;
  }

  function buyFish(speciesId) {
    const { TANK } = Aqua.Config;
    const { SPECIES_CONFIG } = Aqua.Species;
    const { runtime } = Aqua.State;

    if (runtime.fishes.length >= TANK.MAX_SHOP_FISH) {
      Aqua.Utils.showToast(`Hồ đã đầy (tối đa ${TANK.MAX_SHOP_FISH} cá).`);
      return false;
    }
    const sp = SPECIES_CONFIG[speciesId];
    if (!sp) return false;
    if (pay(sp.price)) {
      const f = Aqua.FishBehavior.spawnFish(sp, true);
      Aqua.Utils.showToast(`Đã thả ${f.nickname}`);
      Aqua.PanelUI.syncAllUI();
      return true;
    }
    return false;
  }

  function syncCoinsUI() {
    const val = eco.sandbox ? '∞' : String(Math.floor(eco.coins));
    const ecoCoinEl = document.getElementById('eco-coin');
    const hudCoinEl = document.getElementById('hud-coin-val');
    if (ecoCoinEl) ecoCoinEl.textContent = val;
    if (hudCoinEl) hudCoinEl.textContent = val;

    const huntBtn = document.getElementById('hunt-btn');
    if (huntBtn) {
      huntBtn.textContent = eco.hunting ? 'Săn mồi: BẬT' : 'Săn mồi: TẮT';
      huntBtn.classList.toggle('is-active', eco.hunting);
      huntBtn.setAttribute('aria-pressed', String(eco.hunting));
    }
  }

  function fishSize(f) {
    return f.species.length * f.group.scale.x;
  }

  function stepHunting(s) {
    if (!eco.hunting) return;
    const { runtime, addLog } = Aqua.State;
    const { fishes } = runtime;

    for (const f of fishes) f.isHunted = false;

    for (const p of fishes) {
      if (p.dead || !p.species.predator) continue;
      p.hcd = Math.max(0, (p.hcd || 0) - s);
      if (p.hcd > 0 || p.hunger < 72) {
        p.prey = null;
        continue;
      }

      if (!p.prey || p.prey.dead || !fishes.includes(p.prey)) {
        let best = null;
        let bestDist = 9;
        for (const q of fishes) {
          if (q === p || q.dead || q.hidingInShelter || fishSize(q) > fishSize(p) * 0.42 || (q.species.id === p.species.id && !q.fry)) continue;
          const d = p.position.distanceTo(q.position);
          if (d < bestDist) {
            bestDist = d;
            best = q;
          }
        }
        p.prey = best;
        if (best) addLog(`${p.nickname} đang săn ${best.nickname}!`, 'danger');
      }

      const q = p.prey;
      if (!q) continue;
      q.isHunted = true;

      // If prey successfully reaches a cave/seaweed shelter, predator gives up chase
      if (q.hidingInShelter) {
        addLog(`${q.nickname} đã lẩn vào nơi trú ẩn, thoát khỏi ${p.nickname}!`, 'info');
        p.prey = null;
        p.hcd = 12;
        q.isHunted = false;
        continue;
      }

      const dir = q.position.clone().sub(p.position);
      const d = dir.length();
      dir.normalize();
      p.desiredDir.lerp(dir, 0.12).normalize();
      p.forcedBehavior = 'fast';
      p.forcedTimer = 1;
      p.burstBoost = 2.2;

      q.desiredDir.lerp(dir.clone().negate(), 0.2).normalize();
      q.forcedBehavior = 'fast';
      q.forcedTimer = 1;
      q.burstBoost = 3;

      if (d < fishSize(p) * 0.45) {
        const pos = p.position.clone();
        const nm = q.nickname;
        Aqua.FishBehavior.removeFishByUid(q.uid);
        p.hunger = Math.max(0, p.hunger - 40);
        p.prey = null;
        p.hcd = 35;
        eco.hunted++;
        Aqua.FishBehavior.emitActionBubbles(pos, 5);
        Aqua.Utils.showToast(`${p.nickname} đã săn mất ${nm}!`);
        addLog(`${nm} bị ${p.nickname} săn mất. Cho cá ăn đủ để tránh cảnh này.`, 'danger');
        Aqua.ShopModal.renderIfOpen();
      }
    }
  }

  function step(dt) {
    const { sim, addLog } = Aqua.State;
    stepHunting(dt * sim.speed);

    eco.tick += dt;
    if (eco.tick >= 1) {
      eco.tick = 0;
      const waterOk = Aqua.LifeCycle.isWaterOk();
      let income = 0;
      getAliveFish().forEach((f) => {
        if (!f.fry) {
          income += ((f.species.price || 20) / 120) * (f.hp / 100) * (waterOk ? 1 : 0.25);
        }
      });
      eco.coins += income * sim.speed;
      sim.stats.totalEarnedCoins = (sim.stats.totalEarnedCoins || 0) + income * sim.speed;

      ACHIEVEMENTS.forEach((a) => {
        if (!eco.ach.has(a[0]) && a[4]()) {
          eco.ach.add(a[0]);
          eco.coins += a[3];
          if (Aqua.Audio) Aqua.Audio.playChime();
          Aqua.Utils.showToast(`Thành tựu: ${a[1]} (+${a[3]} xu)`);
          addLog(`Thành tựu "${a[1]}": +${a[3]} xu.`, 'good');
          Aqua.ShopModal.renderIfOpen();
        }
      });

      syncCoinsUI();
      const c = document.getElementById('eco-coin');
      if (c && income > 0) {
        c.classList.remove('coin-pop');
        void c.offsetWidth;
        c.classList.add('coin-pop');
      }
    }
  }

  Aqua.Economy = {
    eco,
    ACHIEVEMENTS,
    SERVICES,
    getRank,
    pay,
    buyFish,
    syncCoinsUI,
    step,
    dump: window.__eco.dump,
    restore: window.__eco.restore
  };
})(window.Aqua = window.Aqua || {});
