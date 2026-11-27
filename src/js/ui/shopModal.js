/**
 * Aquatic Shop, Services & Achievements modal dialog renderer & interaction handler.
 */
(function (Aqua) {
  'use strict';

  function renderFishSilhouette(hexColor) {
    return `
      <svg class="w-8 h-8" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <path d="M9.5 16c1.25-4.3 6.25-7.5 10.75-7.5 4.2 0 6.8 3.2 7.75 7.5-.95 4.3-3.55 7.5-7.75 7.5-4.5 0-9.5-3.2-10.75-7.5Z" fill="${hexColor}" fill-opacity="0.24" stroke="${hexColor}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M9.8 14.3C9.8 11.2 8 8.8 4.8 8.2c-1.1 1.8-1.1 6.1.3 7.8-1.4 1.7-1.4 6-.3 7.8C8 23.2 9.8 20.8 9.8 17.7" stroke="${hexColor}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="22.5" cy="14.5" r="1.2" fill="#edf2f7"/>
      </svg>
    `;
  }

  function render() {
    const modal = document.getElementById('shop-modal');
    if (!modal) return;

    const { SPECIES_LIST } = Aqua.Species;
    const { fishes, cleanupCrew } = Aqua.State.runtime;
    const { eco, ACHIEVEMENTS, SERVICES, getRank } = Aqua.Economy;
    const crewList = Aqua.CleanupCrew ? Aqua.CleanupCrew.CREW_LIST : [];
    const rank = getRank();

    const counts = {};
    fishes.forEach((f) => {
      if (!f.dead) counts[f.species.id] = (counts[f.species.id] || 0) + 1;
    });
    const crewCounts = {};
    (cleanupCrew || []).forEach((c) => {
      crewCounts[c.typeId] = (crewCounts[c.typeId] || 0) + 1;
    });

    const coinLabel = eco.sandbox ? '∞' : Math.floor(eco.coins);

    modal.innerHTML = `
      <div class="shop-dialog surface-panel">
        <div class="shop-header">
          <div>
            <div class="flex items-center gap-2">
              <h2 id="shop-modal-title" class="text-base font-bold text-slate-100">Cửa hàng thủy sinh</h2>
              <span class="badge-tag bg-sky-500/15 border-sky-400/30 ${rank.color}">${rank.title}</span>
            </div>
            <p class="text-xs text-slate-400 mt-0.5">Cá khỏe mạnh và nước sạch sẽ tự động tạo xu cho bạn mỗi giây.</p>
          </div>
          <div class="flex items-center gap-3 flex-wrap">
            <label class="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input type="checkbox" id="shop-sandbox-toggle" ${eco.sandbox ? 'checked' : ''} class="accent-sky-400 cursor-pointer">
              <span>Chế độ sáng tạo (miễn phí)</span>
            </label>
            <span class="coin-chip t-num">${coinLabel} xu</span>
            <button id="shop-close-btn" type="button" class="btn btn--secondary btn--sm" aria-label="Đóng cửa hàng">✕ Đóng</button>
          </div>
        </div>

        <div class="shop-body custom-scroll">
          <section class="space-y-2.5">
            <h3 class="text-xs font-bold uppercase tracking-wider text-slate-400">Cá cảnh (${SPECIES_LIST.length} loài)</h3>
            <div class="shop-grid">
              ${SPECIES_LIST.map((s) => `
                <div class="interactive-card p-3 flex flex-col justify-between gap-2.5">
                  <div class="space-y-2">
                    <div class="shop-swatch" style="background: linear-gradient(135deg, ${s.swatchHex}28, rgba(10,14,23,0.9))">
                      ${renderFishSilhouette(s.swatchHex)}
                      <div class="flex flex-col items-end text-[11px] t-num">
                        ${counts[s.id] ? `<span class="badge-tag status-good">Đang có ×${counts[s.id]}</span>` : '<span class="text-slate-500">Chưa có</span>'}
                        ${s.predator ? '<span class="text-[10px] text-amber-300 mt-0.5">Săn mồi khi đói</span>' : ''}
                      </div>
                    </div>
                    <div>
                      <div class="text-sm font-bold text-slate-100">${s.shortName}</div>
                      <p class="text-xs text-slate-400 leading-snug mt-0.5 line-clamp-2">${s.desc}</p>
                    </div>
                  </div>
                  <button type="button" data-buy="${s.id}" class="btn btn--primary w-full t-num">
                    ${eco.sandbox ? 'Thả miễn phí' : `Mua · ${s.price} xu`}
                  </button>
                </div>
              `).join('')}
            </div>
          </section>

          <section class="space-y-2.5">
            <h3 class="text-xs font-bold uppercase tracking-wider text-slate-400">Đội dọn bể (Tép / Ốc / Cá lau kính)</h3>
            <div class="shop-grid">
              ${crewList.map((c) => `
                <div class="interactive-card p-3 flex flex-col justify-between gap-2.5">
                  <div class="space-y-2">
                    <div class="shop-swatch" style="background: linear-gradient(135deg, ${c.swatchHex}28, rgba(10,14,23,0.9))">
                      <span class="w-4 h-4 rounded-full border border-white/30" style="background:${c.swatchHex}"></span>
                      <div class="text-[11px] t-num">
                        ${crewCounts[c.id] ? `<span class="badge-tag status-good">Đang có ×${crewCounts[c.id]}</span>` : '<span class="text-slate-500">Chưa có</span>'}
                      </div>
                    </div>
                    <div>
                      <div class="text-sm font-bold text-slate-100">${c.name}</div>
                      <p class="text-xs text-slate-400 leading-snug mt-0.5">${c.desc}</p>
                    </div>
                  </div>
                  <button type="button" data-buy-crew="${c.id}" class="btn btn--primary w-full t-num">
                    ${eco.sandbox ? 'Thả miễn phí' : `Mua · ${c.price} xu`}
                  </button>
                </div>
              `).join('')}
            </div>
          </section>

          <section class="space-y-2.5">
            <h3 class="text-xs font-bold uppercase tracking-wider text-slate-400">Dịch vụ &amp; Vật tư chăm sóc</h3>
            <div class="shop-grid">
              ${SERVICES.map((v, i) => `
                <div class="interactive-card p-3 flex flex-col justify-between gap-2.5">
                  <div>
                    <div class="text-sm font-bold text-slate-100">${v.name}</div>
                    <p class="text-xs text-slate-400 mt-0.5">${v.desc}</p>
                  </div>
                  <button type="button" data-svc="${i}" class="btn btn--secondary w-full t-num">
                    ${eco.sandbox ? 'Dùng miễn phí' : `${v.cost} xu`}
                  </button>
                </div>
              `).join('')}
            </div>
          </section>

          <section class="space-y-2.5">
            <h3 class="text-xs font-bold uppercase tracking-wider text-slate-400">Thử thách theo thời gian (Challenges)</h3>
            <div class="shop-grid">
              ${(Aqua.Challenges?.CHALLENGES || []).map((ch) => {
                const done = Aqua.Challenges.state.completed.has(ch.id);
                return `
                  <div class="interactive-card p-3 flex flex-col justify-between gap-2.5">
                    <div>
                      <div class="flex items-center justify-between gap-2">
                        <span class="text-sm font-bold text-slate-100">${ch.title}</span>
                        ${done ? '<span class="badge-tag status-good">Đã thắng ✓</span>' : `<span class="badge-tag bg-amber-500/15 border-amber-400/30 text-amber-200 t-num">+${ch.reward} xu</span>`}
                      </div>
                      <p class="text-xs text-slate-400 mt-1 leading-snug">${ch.desc}</p>
                    </div>
                    <button type="button" data-start-challenge="${ch.id}" class="btn btn--secondary w-full">
                      ${done ? 'Chơi lại thử thách' : 'Bắt đầu thử thách'}
                    </button>
                  </div>
                `;
              }).join('')}
            </div>
          </section>

          <section class="space-y-2.5">
            <h3 class="text-xs font-bold uppercase tracking-wider text-slate-400">Thành tựu</h3>
            <div class="flex flex-wrap gap-2">
              ${ACHIEVEMENTS.map((a) => {
                const unlocked = eco.ach.has(a[0]);
                return `
                  <span class="badge-tag ${unlocked ? 'status-good' : 'bg-white/5 border-white/10 text-slate-400'}" title="${a[2]} (+${a[3]} xu)">
                    ${a[1]}${unlocked ? ' ✓' : ` (+${a[3]} xu)`}
                  </span>
                `;
              }).join('')}
            </div>
          </section>
        </div>
      </div>
    `;
  }

  function open() {
    const modal = document.getElementById('shop-modal');
    if (!modal) return;
    render();
    modal.classList.remove('is-hidden');
  }

  function close() {
    const modal = document.getElementById('shop-modal');
    if (modal) modal.classList.add('is-hidden');
  }

  function isOpen() {
    const modal = document.getElementById('shop-modal');
    return modal ? !modal.classList.contains('is-hidden') : false;
  }

  function renderIfOpen() {
    if (isOpen()) render();
  }

  function bindEvents() {
    const modal = document.getElementById('shop-modal');
    if (!modal) return;

    modal.addEventListener('click', (e) => {
      if (e.target === modal || e.target.closest('#shop-close-btn')) {
        close();
        return;
      }

      const buyBtn = e.target.closest('[data-buy]');
      if (buyBtn) {
        Aqua.Economy.buyFish(buyBtn.dataset.buy);
        render();
        return;
      }

      const crewBtn = e.target.closest('[data-buy-crew]');
      if (crewBtn && Aqua.CleanupCrew) {
        Aqua.CleanupCrew.buy(crewBtn.dataset.buyCrew);
        render();
        return;
      }

      const chBtn = e.target.closest('[data-start-challenge]');
      if (chBtn && Aqua.Challenges) {
        Aqua.Challenges.start(chBtn.dataset.startChallenge);
        return;
      }

      const svcBtn = e.target.closest('[data-svc]');
      if (svcBtn) {
        const v = Aqua.Economy.SERVICES[Number(svcBtn.dataset.svc)];
        if (v && Aqua.Economy.pay(v.cost)) {
          v.apply();
          Aqua.Utils.showToast(`Đã sử dụng: ${v.name}`);
          render();
        }
      }
    });

    modal.addEventListener('change', (e) => {
      if (e.target.id === 'shop-sandbox-toggle') {
        Aqua.Economy.eco.sandbox = e.target.checked;
        Aqua.Economy.syncCoinsUI();
        render();
      }
    });
  }

  Aqua.ShopModal = { open, close, isOpen, render, renderIfOpen, bindEvents };
})(window.Aqua = window.Aqua || {});
