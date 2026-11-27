/**
 * Timed & Budgeted Scenario Challenges:
 * - "Giải cứu Hồ nhiễm độc": Recover toxic NH3/NO2/NO3 + Fin Rot within 180s.
 * - "Cơn bão Đốm Trắng": Restore heater temp + cure Ich within 150s.
 * - "Thử thách Iwagumi": Build a >= 92-score Iwagumi aquascape with 5+ species.
 */
(function (Aqua) {
  'use strict';

  const CHALLENGES = [
    {
      id: 'rescue_nh3',
      title: 'Giải cứu Hồ nhiễm độc',
      desc: 'Đưa điểm sinh thái ≥ 90/100 và chữa sạch Thối Vây trong 3 phút (tắt Tự động).',
      duration: 180,
      reward: 120,
      setup: () => {
        const { sim, runtime } = Aqua.State;
        sim.autoMaintain = false;
        Aqua.AutoCare.syncUI();
        sim.nh3 = 0.78;
        sim.no2 = 0.45;
        sim.no3 = 58;
        sim.filterDirt = 86;
        runtime.fishes.filter((f) => !f.dead).slice(0, 3).forEach((f) => {
          f.disease = 'finrot';
          f.hp = Math.min(f.hp, 70);
        });
      },
      checkWin: (score, alive) => score >= 90 && alive.every((f) => f.disease === 'healthy')
    },
    {
      id: 'rescue_ich',
      title: 'Cơn bão Đốm Trắng',
      desc: 'Khôi phục nhiệt ≥ 25°C, chữa khỏi 100% Đốm Trắng và đạt ≥ 90/100 trong 2.5 phút.',
      duration: 150,
      reward: 100,
      setup: () => {
        const { sim, runtime } = Aqua.State;
        sim.autoMaintain = false;
        Aqua.AutoCare.syncUI();
        sim.equip.heaterOn = false;
        sim.temp = 21.2;
        runtime.fishes.filter((f) => !f.dead).slice(0, 4).forEach((f) => {
          f.disease = 'ich';
          f.hp = Math.min(f.hp, 72);
        });
      },
      checkWin: (score, alive) => Aqua.State.sim.temp >= 25.0 && score >= 90 && alive.every((f) => f.disease === 'healthy')
    },
    {
      id: 'iwagumi_master',
      title: 'Nghệ nhân Iwagumi',
      desc: 'Áp dụng bố cục Iwagumi, giữ ≥ 5 loài khỏe mạnh và đạt ≥ 92/100 trong 2 phút.',
      duration: 120,
      reward: 150,
      setup: () => {
        Aqua.Aquascape.applyPreset('iwagumi', false);
        Aqua.Economy.eco.coins = Math.max(Aqua.Economy.eco.coins, 200);
        Aqua.Economy.syncCoinsUI();
      },
      checkWin: (score, alive) => {
        const spCount = new Set(alive.filter((f) => f.hp >= 85).map((f) => f.species.id)).size;
        return Aqua.State.sim.setup.preset === 'iwagumi' && spCount >= 5 && score >= 92;
      }
    }
  ];

  const state = {
    active: null,
    remaining: 0,
    completed: new Set()
  };

  function start(id) {
    const ch = CHALLENGES.find((c) => c.id === id);
    if (!ch) return;
    ch.setup();
    state.active = ch;
    state.remaining = ch.duration;
    Aqua.ShopModal.close();
    Aqua.PanelUI.syncAllUI();
    syncUI();
    Aqua.State.addLog(`Bắt đầu thử thách "${ch.title}" (${ch.duration}s)!`, 'warn');
    Aqua.Utils.showToast(`Thử thách: ${ch.title}!`);
  }

  function cancel(notify = true) {
    if (!state.active) return;
    const title = state.active.title;
    state.active = null;
    state.remaining = 0;
    syncUI();
    if (notify) Aqua.Utils.showToast(`Đã hủy thử thách "${title}".`);
  }

  function step(dt) {
    if (!state.active || Aqua.State.sim.speed === 0) return;
    const { runtime, addLog } = Aqua.State;

    state.remaining = Math.max(0, state.remaining - dt);
    const alive = runtime.fishes.filter((f) => !f.dead);
    const score = Aqua.PanelUI.computeEcoScoreAndAlerts();

    if (state.active.checkWin(score, alive)) {
      const ch = state.active;
      state.completed.add(ch.id);
      Aqua.Economy.eco.coins += ch.reward;
      Aqua.Economy.syncCoinsUI();
      if (Aqua.Audio) Aqua.Audio.playChime();
      addLog(`HOÀN THÀNH thử thách "${ch.title}": +${ch.reward} xu!`, 'good');
      Aqua.Utils.showToast(`Thắng thử thách "${ch.title}" (+${ch.reward} xu)!`);
      state.active = null;
      syncUI();
      Aqua.ShopModal.renderIfOpen();
      return;
    }

    if (state.remaining <= 0) {
      const ch = state.active;
      addLog(`Hết giờ thử thách "${ch.title}". Hãy thử lại!`, 'danger');
      Aqua.Utils.showToast(`Hết giờ thử thách "${ch.title}"!`);
      state.active = null;
      syncUI();
      return;
    }

    syncUI();
  }

  function syncUI() {
    const banner = document.getElementById('challenge-banner');
    if (!banner) return;
    if (!state.active) {
      banner.classList.add('is-hidden');
      return;
    }
    banner.classList.remove('is-hidden');
    const sec = Math.ceil(state.remaining);
    const mm = String(Math.floor(sec / 60)).padStart(2, '0');
    const ss = String(sec % 60).padStart(2, '0');
    document.getElementById('challenge-banner-title').textContent = state.active.title;
    document.getElementById('challenge-banner-timer').textContent = `${mm}:${ss}`;
  }

  Aqua.Challenges = { CHALLENGES, state, start, cancel, step, syncUI };
})(window.Aqua = window.Aqua || {});
