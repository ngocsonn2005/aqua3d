/**
 * Aquarium Milestones & Achievements System:
 * Tracks long-term collection, breeding, ecology, challenge, and aquascape goals.
 */
(function (Aqua) {
  'use strict';

  const MILESTONES = [
    {
      id: 'species_9',
      title: 'Bộ sưu tập 9 loài',
      desc: 'Sở hữu đủ 9 loài cá khác nhau đang bơi trong bể.',
      reward: 60,
      check: (sim, runtime) => new Set(runtime.fishes.filter((f) => !f.dead).map((f) => f.species.id)).size >= 9
    },
    {
      id: 'gen_3',
      title: 'Dòng dõi Thế hệ 3',
      desc: 'Nhân giống cá thành công đạt tới Thế hệ 3.',
      reward: 60,
      check: () => (Aqua.LifeCycle?.life?.gen || 1) >= 3
    },
    {
      id: 'eco_100',
      title: 'Hệ sinh thái 100/100',
      desc: 'Đạt điểm chất lượng sinh thái tối đa 100 điểm.',
      reward: 40,
      check: (sim, runtime, score) => score >= 100
    },
    {
      id: 'day_5_pro',
      title: 'Hồ Vàng 5 Ngày',
      desc: 'Duy trì bể qua Ngày 5 với chất lượng ≥ 90.',
      reward: 80,
      check: (sim, runtime, score) => (sim.day || 1) >= 5 && score >= 90
    },
    {
      id: 'aquascaper',
      title: 'Nghệ nhân Thủy sinh',
      desc: 'Trang trí ≥ 10 vật thể bối cảnh hoặc chọn bể Panorama.',
      reward: 45,
      check: (sim, runtime) => runtime.propItems.length >= 10 || sim.setup?.tankSize === 'panorama'
    },
    {
      id: 'challenger',
      title: 'Người giải cứu',
      desc: 'Hoàn thành ít nhất 1 thử thách tình huống trong Cửa hàng.',
      reward: 75,
      check: () => (Aqua.Challenges?.state?.completed?.size || 0) >= 1
    }
  ];

  let lastHtml = '';

  function checkAndRender(score = 95) {
    const { sim, runtime, addLog } = Aqua.State;
    if (!Array.isArray(sim.achievements)) sim.achievements = [];

    let unlockedNow = false;
    MILESTONES.forEach((m) => {
      if (sim.achievements.includes(m.id)) return;
      if (m.check(sim, runtime, score)) {
        sim.achievements.push(m.id);
        Aqua.Economy.eco.coins += m.reward;
        Aqua.Economy.syncCoinsUI();
        if (Aqua.Audio) Aqua.Audio.playChime();
        addLog(`Đạt thành tựu "${m.title}" (+${m.reward} xu)!`, 'good');
        Aqua.Utils.showToast(`Thành tựu mới: ${m.title} (+${m.reward} xu)!`);
        unlockedNow = true;
      }
    });

    const countEl = document.getElementById('achievements-progress');
    const gridEl = document.getElementById('achievements-grid');
    if (!gridEl) return;
    if (countEl) countEl.textContent = `${sim.achievements.length}/${MILESTONES.length}`;

    const html = MILESTONES.map((m) => {
      const done = sim.achievements.includes(m.id);
      return `
        <div class="p-2 rounded-lg border text-[11px] ${done ? 'bg-amber-500/12 border-amber-400/40 text-amber-100' : 'bg-white/5 border-white/10 text-slate-400 opacity-75'}" title="${m.desc}">
          <div class="flex items-center justify-between gap-1 font-semibold">
            <span class="truncate">${done ? '★' : '☆'} ${m.title}</span>
            <span class="t-num shrink-0 ${done ? 'text-emerald-300' : 'text-amber-300'}">${done ? 'Xong' : `+${m.reward}`}</span>
          </div>
          <div class="text-[10px] opacity-80 mt-0.5 leading-snug">${m.desc}</div>
        </div>
      `;
    }).join('');

    if (unlockedNow || html !== lastHtml) {
      lastHtml = html;
      gridEl.innerHTML = html;
    }
  }

  Aqua.Achievements = { MILESTONES, checkAndRender };
})(window.Aqua = window.Aqua || {});
