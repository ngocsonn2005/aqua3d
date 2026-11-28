/**
 * DOM event listeners, delegated roster selection, WebGL raycasting,
 * camera resize handling, and keyboard shortcuts.
 */
(function (Aqua) {
  'use strict';

  function populateSpeciesDropdown() {
    const sel = document.getElementById('species-select');
    if (!sel) return;
    Aqua.Species.SPECIES_LIST.forEach((sp) => {
      const opt = document.createElement('option');
      opt.value = sp.id;
      opt.textContent = `${sp.name} (${sp.price} xu)`;
      sel.appendChild(opt);
    });
  }

  function populateSetupCatalogDropdown() {
    const sel = document.getElementById('setup-prop-select');
    if (!sel || !Aqua.AquascapeConfig) return;
    Aqua.AquascapeConfig.PROP_CATALOG.forEach((p) => {
      const opt = document.createElement('option');
      opt.value = p.type;
      opt.textContent = `[${p.category}] ${p.name}`;
      sel.appendChild(opt);
    });
  }

  function bindUIEvents() {
    const { TANK } = Aqua.Config;
    const { SPECIES_LIST } = Aqua.Species;
    const { sim, runtime, addLog } = Aqua.State;
    const { showToast } = Aqua.Utils;

    populateSpeciesDropdown();
    populateSetupCatalogDropdown();
    Aqua.ShopModal.bindEvents();
    if (Aqua.CloudModal) Aqua.CloudModal.bindEvents();
    Aqua.Economy.syncCoinsUI();
    Aqua.LifeCycle.syncLifeCardUI();
    Aqua.AutoCare.syncUI();
    if (Aqua.Aquascape) Aqua.Aquascape.syncSetupUI();

    document.getElementById('hud-auto-badge')?.addEventListener('click', () => Aqua.AutoCare.toggle(true));
    document.getElementById('btn-auto-maintain')?.addEventListener('click', () => Aqua.AutoCare.toggle(true));
    document.getElementById('toggle-auto-equip')?.addEventListener('click', () => Aqua.AutoCare.toggle(true));
    document.getElementById('btn-audio-toggle')?.addEventListener('click', () => Aqua.Audio?.toggle());
    document.getElementById('btn-music-toggle')?.addEventListener('click', () => Aqua.Audio?.toggleMusic());

    document.getElementById('btn-cloud-modal')?.addEventListener('click', () => Aqua.CloudModal?.open('cloud'));
    document.getElementById('btn-open-cloud-setup')?.addEventListener('click', () => Aqua.CloudModal?.open('cloud'));

    // Multi-slot save & JSON Export/Import
    document.querySelectorAll('[data-save-slot]').forEach((btn) => {
      btn.addEventListener('click', () => Aqua.LifeCycle.setSaveSlot(Number(btn.dataset.saveSlot)));
    });
    document.getElementById('btn-export-json')?.addEventListener('click', () => Aqua.LifeCycle.exportJSON());
    document.getElementById('btn-import-json')?.addEventListener('click', () => {
      document.getElementById('input-import-json')?.click();
    });
    document.getElementById('input-import-json')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => Aqua.LifeCycle.importJSON(String(reader.result || ''));
      reader.readAsText(file);
      e.target.value = '';
    });

    const pasteRow = document.getElementById('share-code-paste-row');
    const shareCodeInput = document.getElementById('input-share-code');
    document.getElementById('btn-copy-share-code')?.addEventListener('click', async () => {
      const code = Aqua.LifeCycle.exportShareCode();
      try {
        await navigator.clipboard.writeText(code);
        showToast('Đã sao chép mã chia sẻ bể cá!');
      } catch {
        pasteRow?.classList.remove('is-hidden');
        if (shareCodeInput) {
          shareCodeInput.value = code;
          shareCodeInput.focus();
          shareCodeInput.select();
        }
        showToast('Hãy sao chép mã trong ô bên dưới.');
      }
    });
    document.getElementById('btn-toggle-paste-code')?.addEventListener('click', () => {
      pasteRow?.classList.toggle('is-hidden');
      if (pasteRow && !pasteRow.classList.contains('is-hidden')) {
        if (shareCodeInput) {
          shareCodeInput.value = '';
          shareCodeInput.focus();
        }
      }
    });
    document.getElementById('btn-apply-share-code')?.addEventListener('click', () => {
      if (Aqua.LifeCycle.importShareCode(shareCodeInput?.value || '')) {
        pasteRow?.classList.add('is-hidden');
        if (shareCodeInput) shareCodeInput.value = '';
      }
    });

    document.getElementById('btn-pwa-reload')?.addEventListener('click', () => location.reload());
    document.getElementById('btn-pwa-dismiss')?.addEventListener('click', () => {
      document.getElementById('pwa-update-banner')?.classList.add('is-hidden');
    });

    // Speed buttons
    document.querySelectorAll('.speed-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        sim.speed = Number(btn.dataset.speed);
        document.querySelectorAll('.speed-btn').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        showToast(sim.speed === 0 ? 'Đã tạm dừng thời gian bể' : `Tốc độ mô phỏng: ${sim.speed}x`);
      });
    });

    // Pro Panel Tabs with sliding transform indicator
    const tabIndicator = document.getElementById('tabs-indicator');
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetTab = btn.dataset.tab;
        const tabIdx = Number(btn.dataset.tabIndex || 0);
        if (tabIndicator) {
          tabIndicator.style.transform = `translateX(calc(${tabIdx} * 100% + ${tabIdx * 4}px))`;
        }
        document.querySelectorAll('.tab-btn').forEach((b) => {
          const active = b === btn;
          b.classList.toggle('active', active);
          b.setAttribute('aria-selected', String(active));
        });
        document.querySelectorAll('.tab-content').forEach((sec) => {
          sec.classList.toggle('is-hidden', sec.id !== `tab-${targetTab}`);
        });
        if (targetTab === 'stats') Aqua.Charts.drawTelemetryChart();
      });
    });

    // Panel Toggle & Mobile Sheet Close
    const togglePanelBtn = document.getElementById('btn-toggle-panel');
    const proPanelEl = document.getElementById('pro-panel');
    const collapseLifeBtn = document.getElementById('btn-collapse-life');
    const syncLifeCardCollapsedUI = () => {
      document.getElementById('life-card')?.classList.toggle('is-collapsed', sim.lifeCollapsed);
      collapseLifeBtn?.setAttribute('aria-expanded', String(!sim.lifeCollapsed));
      if (collapseLifeBtn) collapseLifeBtn.style.transform = sim.lifeCollapsed ? 'rotate(180deg)' : '';
    };
    const setPanelOpen = (open) => {
      sim.panelOpen = !!open;
      proPanelEl?.classList.toggle('panel-hidden', !sim.panelOpen);
      togglePanelBtn?.setAttribute('aria-expanded', String(sim.panelOpen));
      if (sim.panelOpen && Aqua.State.isMobileDevice && !sim.lifeCollapsed) {
        sim.lifeCollapsed = true;
        syncLifeCardCollapsedUI();
      }
    };
    setPanelOpen(sim.panelOpen);
    togglePanelBtn?.addEventListener('click', () => setPanelOpen(!sim.panelOpen));
    document.getElementById('btn-close-panel-mobile')?.addEventListener('click', () => setPanelOpen(false));
    document.getElementById('btn-expand-panel-mobile')?.addEventListener('click', () => {
      proPanelEl?.classList.toggle('mobile-sheet-tall');
    });

    const setTelemetryCollapsed = (collapsed) => {
      sim.telemetryCollapsed = !!collapsed;
      document.documentElement.classList.toggle('telemetry-collapsed', sim.telemetryCollapsed);
      document.getElementById('btn-hud-telemetry-toggle')?.setAttribute('aria-expanded', String(!sim.telemetryCollapsed));
      document.getElementById('btn-hud-telemetry-toggle')?.classList.toggle('is-active', !sim.telemetryCollapsed);
    };
    setTelemetryCollapsed(sim.telemetryCollapsed);
    document.getElementById('btn-hud-telemetry-toggle')?.addEventListener('click', () => {
      setTelemetryCollapsed(!sim.telemetryCollapsed);
      showToast(sim.telemetryCollapsed ? 'Đã thu gọn dải chỉ số nước.' : 'Đã hiện dải chỉ số nước.');
    });

    document.getElementById('btn-dock-life')?.addEventListener('click', () => {
      if (sim.lifeCollapsed && sim.panelOpen && window.innerWidth < 1200) setPanelOpen(false);
      sim.lifeCollapsed = !sim.lifeCollapsed;
      syncLifeCardCollapsedUI();
    });

    // Mobile Bottom-Dock "More" Popover
    const mobileMoreBtn = document.getElementById('btn-mobile-more');
    const mobileMorePop = document.getElementById('mobile-more-popover');
    const closeMobileMore = () => {
      mobileMorePop?.classList.add('is-hidden');
      mobileMoreBtn?.setAttribute('aria-expanded', 'false');
    };
    mobileMoreBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      const hidden = mobileMorePop?.classList.toggle('is-hidden');
      mobileMoreBtn.setAttribute('aria-expanded', String(!hidden));
    });
    mobileMorePop?.querySelectorAll('[data-more-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.dataset.moreAction;
        closeMobileMore();
        if (act === 'cloud') {
          Aqua.CloudModal?.open('cloud');
        } else if (act === 'life') {
          if (sim.lifeCollapsed && sim.panelOpen && Aqua.State.isMobileDevice) setPanelOpen(false);
          sim.lifeCollapsed = !sim.lifeCollapsed;
          syncLifeCardCollapsedUI();
        } else if (act === 'telemetry') {
          setTelemetryCollapsed(!sim.telemetryCollapsed);
          showToast(sim.telemetryCollapsed ? 'Đã thu gọn dải chỉ số nước.' : 'Đã hiện dải chỉ số nước.');
        } else if (act === 'sleep') {
          const nextSec = sim.sleepTimerSec > 0 ? 0 : 30 * 60;
          sim.sleepTimerSec = nextSec;
          Aqua.Audio?.setMusicDuck?.(1);
          Aqua.PanelUI.syncAllUI();
          showToast(nextSec > 0 ? 'Đã hẹn giờ ngủ 30 phút.' : 'Đã tắt hẹn giờ ngủ.');
        } else if (act === 'music') {
          document.getElementById('btn-music-toggle')?.click();
        } else if (act === 'tap') {
          document.getElementById('btn-tap-glass')?.click();
        } else if (act === 'snapshot') {
          document.getElementById('btn-snapshot')?.click();
        } else if (act === 'showcase') {
          document.getElementById('btn-showcase')?.click();
        } else if (act === 'fullscreen') {
          document.getElementById('btn-fullscreen')?.click();
        } else if (act === 'help') {
          document.getElementById('btn-help-modal')?.click();
        }
      });
    });
    document.addEventListener('click', (e) => {
      if (mobileMorePop && !mobileMorePop.classList.contains('is-hidden') && !mobileMorePop.contains(e.target) && e.target !== mobileMoreBtn) {
        closeMobileMore();
      }
    });

    // Collapsible Life Card
    syncLifeCardCollapsedUI();
    collapseLifeBtn.addEventListener('click', () => {
      sim.lifeCollapsed = !sim.lifeCollapsed;
      syncLifeCardCollapsedUI();
    });

    // Alerts Popover
    const alertBtn = document.getElementById('btn-alerts');
    const alertPop = document.getElementById('alert-popover');
    alertBtn.addEventListener('click', () => {
      const hidden = alertPop.classList.toggle('is-hidden');
      alertBtn.setAttribute('aria-expanded', String(!hidden));
    });
    document.getElementById('btn-close-alerts').addEventListener('click', () => {
      alertPop.classList.add('is-hidden');
      alertBtn.setAttribute('aria-expanded', 'false');
    });

    // Life & Economy buttons
    document.getElementById('lf-breed').addEventListener('click', Aqua.LifeCycle.triggerManualBreed);
    document.getElementById('lf-save').addEventListener('click', () => Aqua.LifeCycle.save(false));
    document.getElementById('lf-load').addEventListener('click', Aqua.LifeCycle.load);
    document.getElementById('btn-reset-slot')?.addEventListener('click', () => Aqua.LifeCycle.resetCurrentSlot());
    document.getElementById('shop-btn').addEventListener('click', Aqua.ShopModal.open);
    document.getElementById('btn-open-shop-hud').addEventListener('click', Aqua.ShopModal.open);
    document.getElementById('hunt-btn').addEventListener('click', () => {
      Aqua.Economy.eco.hunting = !Aqua.Economy.eco.hunting;
      Aqua.Economy.syncCoinsUI();
      showToast(Aqua.Economy.eco.hunting ? 'Cá lớn sẽ săn cá nhỏ khi đói!' : 'Hòa bình: đã tắt cơ chế săn mồi.');
    });

    // Equipment controls
    document.getElementById('toggle-heater').addEventListener('click', (e) => {
      sim.equip.heaterOn = !sim.equip.heaterOn;
      e.target.textContent = sim.equip.heaterOn ? 'ĐANG BẬT' : 'ĐANG TẮT';
      e.target.className = sim.equip.heaterOn
        ? 'badge-tag status-good cursor-pointer'
        : 'badge-tag bg-white/5 border-white/15 text-slate-400 cursor-pointer';
      addLog(sim.equip.heaterOn ? 'Bật thanh sưởi tự động.' : 'Tắt thanh sưởi bể cá.', 'info');
    });

    document.getElementById('slider-target-temp').addEventListener('input', (e) => {
      sim.equip.targetTemp = Number(e.target.value);
      document.getElementById('target-temp-label').textContent = `${sim.equip.targetTemp.toFixed(1)}°C`;
    });

    document.getElementById('toggle-filter').addEventListener('click', (e) => {
      sim.equip.filterOn = !sim.equip.filterOn;
      e.target.textContent = sim.equip.filterOn ? 'ĐANG CHẠY' : 'ĐANG TẮT';
      e.target.className = sim.equip.filterOn
        ? 'badge-tag status-good cursor-pointer'
        : 'badge-tag status-danger cursor-pointer';
      addLog(sim.equip.filterOn ? 'Bật máy lọc vi sinh.' : 'Tắt máy lọc vi sinh!', sim.equip.filterOn ? 'info' : 'warn');
    });

    document.getElementById('btn-clean-filter').addEventListener('click', () => {
      sim.filterDirt = Math.max(0, sim.filterDirt - 75);
      sim.bacteria = Math.max(45, sim.bacteria - 8);
      addLog('Đã vệ sinh bông lọc bằng nước bể (giữ lại hệ vi sinh).', 'good');
      showToast('Đã làm sạch bông lọc!');
      Aqua.PanelUI.syncAllUI();
    });

    document.getElementById('toggle-oxygen').addEventListener('click', (e) => {
      sim.equip.oxygenOn = !sim.equip.oxygenOn;
      e.target.textContent = sim.equip.oxygenOn ? 'ĐANG BẬT' : 'ĐANG TẮT';
      e.target.className = sim.equip.oxygenOn
        ? 'badge-tag status-good cursor-pointer'
        : 'badge-tag bg-white/5 border-white/15 text-slate-400 cursor-pointer';
      addLog(sim.equip.oxygenOn ? 'Bật máy sủi Oxy.' : 'Tắt máy sủi Oxy.', 'info');
    });

    document.querySelectorAll('.theme-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.theme !== 'off' && !sim.equip.tankLightOn) {
          sim.equip.tankLightOn = true;
        }
        Aqua.PanelUI.applyLightMode(btn.dataset.theme, true);
        Aqua.PanelUI.syncAllUI();
      });
    });

    const toggleTankLight = () => {
      if (sim.equip.lightMode === 'off') {
        sim.equip.tankLightOn = true;
        Aqua.PanelUI.applyLightMode('night', false);
        addLog('Đã bật đèn chiếu sáng bể cá.', 'good');
        showToast('Đã bật đèn chiếu sáng bể cá!');
      } else {
        sim.equip.tankLightOn = !sim.equip.tankLightOn;
        Aqua.PanelUI.applyLightMode(sim.equip.lightMode, false);
        addLog(sim.equip.tankLightOn ? 'Đã bật đèn chiếu sáng bể cá.' : 'Đã tắt đèn chiếu sáng bể cá.', 'info');
        showToast(sim.equip.tankLightOn ? 'Đèn bể cá: BẬT' : 'Đèn bể cá: TẮT');
      }
      Aqua.PanelUI.syncAllUI();
    };
    document.getElementById('toggle-tank-light')?.addEventListener('click', toggleTankLight);
    document.getElementById('btn-setup-tank-light')?.addEventListener('click', toggleTankLight);

    document.getElementById('toggle-co2')?.addEventListener('click', () => {
      sim.equip.co2On = !sim.equip.co2On;
      addLog(sim.equip.co2On ? 'Đã bật hệ thống sục khí CO₂ cho cây thủy sinh.' : 'Đã tắt hệ thống CO₂.', 'info');
      showToast(sim.equip.co2On ? 'CO₂: ĐANG BẬT' : 'CO₂: ĐANG TẮT');
      Aqua.PanelUI.syncAllUI();
    });

    document.getElementById('toggle-auto-daynight')?.addEventListener('click', () => {
      sim.equip.autoDayNight = !sim.equip.autoDayNight;
      if (sim.equip.autoDayNight) sim.equip.realTimeLight = false;
      addLog(sim.equip.autoDayNight ? 'Đã bật chu kỳ Ngày/Đêm tự động theo giờ hồ.' : 'Đã tắt chu kỳ Ngày/Đêm tự động.', 'info');
      showToast(sim.equip.autoDayNight ? 'Chu kỳ Ngày/Đêm: BẬT' : 'Chu kỳ Ngày/Đêm: TẮT');
      Aqua.PanelUI.syncAllUI();
    });

    document.getElementById('toggle-realtime-light')?.addEventListener('click', () => {
      sim.equip.realTimeLight = !sim.equip.realTimeLight;
      if (sim.equip.realTimeLight) {
        sim.equip.autoDayNight = false;
        const now = new Date();
        const hr = now.getHours() + now.getMinutes() / 60;
        const mode = (hr >= 6 && hr < 17) ? 'day' : (hr >= 17 && hr < 19) ? 'sunset' : 'night';
        sim.equip.tankLightOn = true;
        Aqua.PanelUI.applyLightMode(mode, false);
      }
      addLog(sim.equip.realTimeLight ? 'Bật đồng bộ ánh sáng bể theo giờ thực tế.' : 'Đã tắt đồng bộ giờ thực tế.', 'info');
      showToast(sim.equip.realTimeLight ? 'Đèn bể đồng bộ giờ thực tế: BẬT' : 'Đồng bộ giờ thực tế: TẮT');
      Aqua.PanelUI.syncAllUI();
    });

    document.querySelectorAll('[data-light-color]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sim.equip.lightColorMode = btn.dataset.lightColor;
        sim.equip.tankLightOn = true;
        if (sim.equip.lightMode === 'off') sim.equip.lightMode = 'day';
        Aqua.PanelUI.applyLightMode(sim.equip.lightMode, false);
        Aqua.PanelUI.syncAllUI();
      });
    });

    document.getElementById('input-light-custom-color')?.addEventListener('input', (e) => {
      sim.equip.lightColorMode = 'custom';
      sim.equip.lightCustomColor = e.target.value;
      sim.equip.tankLightOn = true;
      if (sim.equip.lightMode === 'off') sim.equip.lightMode = 'day';
      Aqua.PanelUI.applyLightMode(sim.equip.lightMode, false);
      Aqua.PanelUI.syncAllUI();
    });

    document.getElementById('slider-light-dimmer')?.addEventListener('input', (e) => {
      sim.equip.lightIntensity = Number(e.target.value);
      Aqua.PanelUI.applyLightMode(sim.equip.lightMode, false);
      Aqua.PanelUI.syncAllUI();
    });

    // Water maintenance
    const performWaterChange = (ratio) => {
      sim.nh3 *= (1 - ratio);
      sim.no2 *= (1 - ratio);
      sim.no3 *= (1 - ratio);
      sim.salt *= (1 - ratio);
      sim.algae = Math.max(0, sim.algae - ratio * 22);
      sim.meds.methyleneBlue *= (1 - ratio);
      sim.meds.antibiotic *= (1 - ratio);
      sim.ph += (7.2 - sim.ph) * ratio;
      sim.temp += (25.5 - sim.temp) * (ratio * 0.45);
      addLog(`Thay ${Math.round(ratio * 100)}% nước mới (đã khử Clo): Giảm mạnh NH₃, NO₂, NO₃.`, 'good');
      showToast(`Đã thay ${Math.round(ratio * 100)}% nước sạch!`);
      Aqua.PanelUI.syncAllUI();
    };
    document.getElementById('btn-wc-30').addEventListener('click', () => {
      sim.stats.totalWaterChanges = (sim.stats.totalWaterChanges || 0) + 1;
      performWaterChange(0.30);
    });
    document.getElementById('btn-wc-50').addEventListener('click', () => {
      sim.stats.totalWaterChanges = (sim.stats.totalWaterChanges || 0) + 1;
      performWaterChange(0.50);
    });

    document.getElementById('btn-scrape-algae').addEventListener('click', () => {
      sim.algae = Math.max(0, sim.algae - 65);
      addLog('Đã cạo rêu bám mặt kính và hút cặn đáy cát.', 'good');
      showToast('Mặt kính bể đã sáng bóng!');
      Aqua.PanelUI.syncAllUI();
    });

    document.getElementById('btn-add-bacteria').addEventListener('click', () => {
      sim.bacteria = Math.min(100, sim.bacteria + 28);
      addLog('Châm men vi sinh sống Nitrosomonas & Nitrobacter.', 'good');
      showToast('Đã bổ sung hệ vi sinh lọc!');
      Aqua.PanelUI.syncAllUI();
    });

    document.getElementById('btn-balance-ph').addEventListener('click', () => {
      sim.ph = 7.20;
      addLog('Đã cân bằng độ pH nước về mức chuẩn 7.20.', 'good');
      showToast('Độ pH đã ổn định ở 7.20!');
      Aqua.PanelUI.syncAllUI();
    });

    // Pharmacy & incident simulations
    document.getElementById('btn-add-salt').addEventListener('click', () => {
      sim.salt = Math.min(4.5, sim.salt + 1.0);
      addLog(`Bổ sung muối hột không i-ốt (Nồng độ: ${sim.salt.toFixed(1)} g/L).`, 'info');
      showToast(`Nồng độ muối: ${sim.salt.toFixed(1)} g/L`);
      Aqua.PanelUI.syncAllUI();
    });

    document.getElementById('btn-add-methblue').addEventListener('click', () => {
      sim.meds.methyleneBlue = Math.min(100, sim.meds.methyleneBlue + 55);
      addLog('Đánh thuốc Xanh Methylene điều trị ký sinh trùng Đốm Trắng.', 'info');
      showToast('Đã đánh Xanh Methylene!');
      Aqua.PanelUI.syncAllUI();
    });

    document.getElementById('btn-add-antibiotic').addEventListener('click', () => {
      sim.meds.antibiotic = Math.min(100, sim.meds.antibiotic + 55);
      addLog('Châm thuốc Kháng khuẩn đặc trị Thối Vây / Nhiễm trùng.', 'info');
      showToast('Đã châm Thuốc Kháng khuẩn!');
      Aqua.PanelUI.syncAllUI();
    });

    document.getElementById('btn-sim-ich').addEventListener('click', () => {
      sim.temp = 21.6;
      sim.equip.targetTemp = 22.0;
      document.getElementById('slider-target-temp').value = 22.0;
      document.getElementById('target-temp-label').textContent = '22.0°C';
      const candidates = runtime.fishes.filter((f) => !f.dead && f.disease === 'healthy');
      candidates.slice(0, Math.min(3, candidates.length)).forEach((f) => {
        f.disease = 'ich';
        f.hp = Math.min(f.hp, 78);
      });
      addLog('SỰ CỐ: Sưởi tụt nhiệt xuống 21.6°C! Nhiều cá bùng phát Bệnh Đốm Trắng (Ich).', 'danger');
      showToast('Sự cố: Tụt nhiệt & Đốm Trắng!');
      Aqua.PanelUI.syncAllUI();
    });

    document.getElementById('btn-sim-nh3').addEventListener('click', () => {
      sim.nh3 = 0.72;
      sim.no2 = 0.48;
      sim.no3 = 58;
      sim.filterDirt = 84;
      const candidates = runtime.fishes.filter((f) => !f.dead && f.disease === 'healthy');
      candidates.slice(0, Math.min(2, candidates.length)).forEach((f) => {
        f.disease = 'finrot';
        f.hp = Math.min(f.hp, 74);
      });
      addLog('SỰ CỐ: Quá tải hữu cơ làm bùng phát NH₃ (0.72 mg/L) và Bệnh Thối Vây!', 'danger');
      showToast('Sự cố: Bùng phát NH₃ & Thối Vây!');
      Aqua.PanelUI.syncAllUI();
    });

    // Add fish (respects Economy coin/sandbox mode cleanly)
    document.getElementById('btn-add-fish').addEventListener('click', () => {
      const sel = document.getElementById('species-select').value;
      const speciesId = sel === 'random'
        ? SPECIES_LIST[Math.floor(Math.random() * SPECIES_LIST.length)].id
        : sel;
      Aqua.Economy.buyFish(speciesId);
    });

    // Delegated Fish Roster clicks
    document.getElementById('fish-roster').addEventListener('click', (e) => {
      const scoopBtn = e.target.closest('.scoop-btn');
      if (scoopBtn) {
        e.stopPropagation();
        Aqua.FishBehavior.removeFishByUid(Number(scoopBtn.dataset.scoop));
        showToast('Đã vớt cá chết ra khỏi bể.');
        return;
      }
      const row = e.target.closest('.fish-row');
      if (row) {
        const uid = Number(row.dataset.uid);
        const target = runtime.fishes.find((x) => x.uid === uid);
        if (target) Aqua.Ecosystem.followFish(target);
      }
    });

    document.getElementById('btn-clear-log').addEventListener('click', () => {
      sim.logs = [];
      addLog('Đã làm mới nhật ký hoạt động.', 'info');
    });

    // Bottom Dock actions
    document.getElementById('btn-quick-feed').addEventListener('click', () => {
      Aqua.Ecosystem.dropFoodAt((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 5, 6);
      addLog('Đã cho đàn cá ăn cám dinh dưỡng.', 'info');
      showToast('Đã thả thức ăn cho cá!');
    });

    document.getElementById('btn-tap-glass').addEventListener('click', Aqua.FishBehavior.tapTankGlass);
    document.getElementById('btn-scoop-dead').addEventListener('click', Aqua.FishBehavior.scoopAllDeadFish);

    document.getElementById('btn-cycle-view').addEventListener('click', () => {
      if (sim.viewMode === 'overview') Aqua.Ecosystem.setCameraView('low');
      else if (sim.viewMode === 'low') Aqua.Ecosystem.setCameraView('follow');
      else Aqua.Ecosystem.setCameraView('overview');
    });

    document.getElementById('btn-zen-mode').addEventListener('click', () => {
      sim.zenMode = !sim.zenMode;
      document.body.classList.toggle('zen-mode', sim.zenMode);
      document.getElementById('zen-label').textContent = sim.zenMode ? 'Hiện UI' : 'Ẩn UI';
    });

    const takeSnapshot = () => {
      runtime.renderer.render(runtime.scene, runtime.camera);
      const dataUrl = runtime.renderer.domElement.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `aquarium-pro-3d-ngay-${sim.day}.png`;
      a.click();
      if (Aqua.Audio) Aqua.Audio.playChime();
      showToast('Đã chụp ảnh bể cá 3D sắc nét!');
    };
    document.getElementById('btn-snapshot')?.addEventListener('click', takeSnapshot);

    document.getElementById('btn-showcase')?.addEventListener('click', () => {
      Aqua.Ecosystem.setShowcaseMode(!sim.showcaseMode);
    });

    const toggleFullscreen = async () => {
      try {
        if (!document.fullscreenElement) {
          if (document.documentElement.requestFullscreen) {
            await document.documentElement.requestFullscreen();
            showToast('Đã bật chế độ Toàn màn hình!');
          } else {
            showToast('Dùng "Thêm vào Màn hình chính" để chạy toàn màn hình.');
          }
        } else if (document.exitFullscreen) {
          await document.exitFullscreen();
        }
      } catch {
        showToast('Trình duyệt chặn tự động Toàn màn hình.');
      }
    };
    document.getElementById('btn-fullscreen')?.addEventListener('click', toggleFullscreen);
    document.addEventListener('fullscreenchange', () => {
      const fsBtn = document.getElementById('btn-fullscreen');
      const isFs = !!document.fullscreenElement;
      if (fsBtn) {
        fsBtn.classList.toggle('is-active', isFs);
        fsBtn.setAttribute('aria-pressed', String(isFs));
      }
    });

    // Fish Favorite & Rename controls
    document.getElementById('btn-fav-fish')?.addEventListener('click', () => {
      if (!sim.followedFish) return;
      sim.followedFish.favorite = !sim.followedFish.favorite;
      Aqua.PanelUI.updateFishProfileCard();
      Aqua.PanelUI.syncFishRosterUI();
      showToast(sim.followedFish.favorite ? `Đã đánh dấu ★ ${sim.followedFish.nickname}` : `Đã bỏ yêu thích ${sim.followedFish.nickname}`);
    });

    document.getElementById('btn-rename-fish')?.addEventListener('click', () => {
      const row = document.getElementById('prof-rename-row');
      const inp = document.getElementById('prof-rename-input');
      if (!row || !inp || !sim.followedFish) return;
      row.classList.toggle('is-hidden');
      if (!row.classList.contains('is-hidden')) {
        inp.value = sim.followedFish.nickname;
        inp.focus();
      }
    });

    document.getElementById('btn-rename-save')?.addEventListener('click', () => {
      const row = document.getElementById('prof-rename-row');
      const inp = document.getElementById('prof-rename-input');
      if (!sim.followedFish || !inp) return;
      const newName = inp.value.trim();
      if (newName) {
        sim.followedFish.nickname = newName;
        Aqua.PanelUI.updateFishProfileCard();
        Aqua.PanelUI.syncFishRosterUI();
        showToast(`Đã đổi tên cá thành "${newName}"!`);
      }
      if (row) row.classList.add('is-hidden');
    });

    // Graphics & Smart Interaction Controls
    document.getElementById('toggle-pointer-follow')?.addEventListener('click', () => {
      sim.pointerFollowOn = !sim.pointerFollowOn;
      if (!sim.pointerFollowOn) runtime.pointerActive = false;
      Aqua.PanelUI.syncAllUI();
      showToast(sim.pointerFollowOn ? 'Cá sẽ nhìn theo con trỏ chuột!' : 'Đã tắt tương tác cá theo chuột.');
    });

    document.getElementById('toggle-shadows')?.addEventListener('click', () => {
      sim.graphics.shadows = !sim.graphics.shadows;
      runtime.renderer.shadowMap.enabled = sim.graphics.shadows;
      if (runtime.sunLight) runtime.sunLight.castShadow = sim.graphics.shadows;
      runtime.renderer.shadowMap.needsUpdate = true;
      Aqua.PanelUI.syncAllUI();
      showToast(sim.graphics.shadows ? 'Đã bật bóng đổ 3D.' : 'Đã tắt bóng đổ 3D để tăng FPS.');
    });

    const applyGfxQuality = (mode) => {
      sim.graphics.quality = mode;
      const dpr = window.devicePixelRatio || 1;
      runtime.renderer.setPixelRatio(
        mode === 'low' ? (Aqua.State.isMobileDevice ? 1.15 : 1) : Math.min(dpr, 2)
      );
      runtime.renderer.setSize(window.innerWidth, window.innerHeight);
      Aqua.PanelUI.syncAllUI();
      showToast(mode === 'low' ? 'Đồ họa: Chế độ Mượt (Tiết kiệm GPU)' : 'Đồ họa: Chế độ Sắc nét (HD)');
    };
    document.getElementById('btn-gfx-low')?.addEventListener('click', () => applyGfxQuality('low'));
    document.getElementById('btn-gfx-high')?.addEventListener('click', () => applyGfxQuality('high'));

    // Terrain Sculpting & Prop Color
    document.querySelectorAll('[data-sculpt]').forEach((btn) => {
      btn.addEventListener('click', () => Aqua.Aquascape.setSculptMode(btn.dataset.sculpt, true));
    });
    document.getElementById('btn-reset-sand')?.addEventListener('click', () => {
      Aqua.SceneBuilder.resetSandTerrain();
      Aqua.Aquascape.rebuildSpatialAnchors();
      showToast('Đã đặt lại địa hình cát mặc định!');
    });
    document.getElementById('sel-prop-color')?.addEventListener('input', (e) => {
      if (runtime.selectedSetupItem) {
        Aqua.Aquascape.recolorProp(runtime.selectedSetupItem, e.target.value);
      }
    });

    // Food type selector, 3D Care Tools, Tank Sizes, and Help Modal
    document.getElementById('dock-food-type')?.addEventListener('change', (e) => {
      sim.foodType = e.target.value;
      const names = { floating: 'Cám nổi tầng mặt', sinking: 'Viên chìm đáy (Tép/Ốc)', artemia: 'Trùng huyết / Artemia tươi' };
      showToast(`Thức ăn: ${names[sim.foodType] || sim.foodType}`);
    });

    document.querySelectorAll('[data-care-tool]').forEach((btn) => {
      btn.addEventListener('click', () => Aqua.Aquascape.setCareTool(btn.dataset.careTool, true));
    });

    document.querySelectorAll('[data-tank-size]').forEach((btn) => {
      btn.addEventListener('click', () => Aqua.Aquascape.setTankSize(btn.dataset.tankSize, true));
    });

    document.querySelectorAll('[data-tank-frame]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Aqua.SceneBuilder.applyTankFrameStyle(btn.dataset.tankFrame);
        const names = { rimless: 'Kính không viền (Rimless)', black: 'Viền đen cổ điển', wood: 'Khung gỗ ấm' };
        showToast(`Kiểu viền bể: ${names[btn.dataset.tankFrame] || btn.dataset.tankFrame}`);
      });
    });

    document.querySelectorAll('[data-sleep-min]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mins = Number(btn.dataset.sleepMin || 0);
        sim.sleepTimerSec = mins * 60;
        Aqua.Audio?.setMusicDuck?.(1);
        document.querySelectorAll('[data-sleep-min]').forEach((b) => {
          b.classList.toggle('is-active', Number(b.dataset.sleepMin) === mins);
        });
        Aqua.PanelUI.syncAllUI();
        showToast(mins > 0 ? `Hẹn giờ ngủ: tự tắt nhạc & dịu đèn sau ${mins} phút.` : 'Đã tắt hẹn giờ ngủ.');
      });
    });

    document.querySelectorAll('[data-weather]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Aqua.RoomScene.setWeather(btn.dataset.weather);
        const names = { clear: 'Trời quang', rain: 'Mưa rơi ngoài cửa sổ', starry: 'Bầu trời sao đêm' };
        showToast(names[btn.dataset.weather] || btn.dataset.weather);
      });
    });

    document.getElementById('btn-cancel-challenge')?.addEventListener('click', () => {
      Aqua.Challenges?.cancel(true);
    });

    let deferredPwaPrompt = null;
    const installBtn = document.getElementById('btn-install-pwa');
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPwaPrompt = e;
      installBtn?.classList.remove('is-hidden');
    });
    installBtn?.addEventListener('click', async () => {
      if (!deferredPwaPrompt) return;
      deferredPwaPrompt.prompt();
      await deferredPwaPrompt.userChoice;
      deferredPwaPrompt = null;
      installBtn.classList.add('is-hidden');
    });

    const helpModal = document.getElementById('help-modal');
    document.getElementById('btn-help-modal')?.addEventListener('click', () => helpModal?.classList.remove('is-hidden'));
    document.getElementById('help-close-btn')?.addEventListener('click', () => helpModal?.classList.add('is-hidden'));
    helpModal?.addEventListener('click', (e) => {
      if (e.target === helpModal) helpModal.classList.add('is-hidden');
    });

    // Fish Inspector Card controls
    document.getElementById('btn-prev-fish').addEventListener('click', () => {
      if (!runtime.fishes.length) return;
      const idx = sim.followedFish ? runtime.fishes.indexOf(sim.followedFish) : 0;
      Aqua.Ecosystem.followFish(runtime.fishes[(idx - 1 + runtime.fishes.length) % runtime.fishes.length]);
    });

    document.getElementById('btn-next-fish').addEventListener('click', () => {
      if (!runtime.fishes.length) return;
      const idx = sim.followedFish ? runtime.fishes.indexOf(sim.followedFish) : 0;
      Aqua.Ecosystem.followFish(runtime.fishes[(idx + 1) % runtime.fishes.length]);
    });

    document.getElementById('btn-exit-follow').addEventListener('click', () => Aqua.Ecosystem.exitFollowMode(true));

    document.querySelectorAll('.act-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (sim.followedFish) Aqua.FishBehavior.triggerFishAction(sim.followedFish, btn.dataset.act);
      });
    });

    document.getElementById('btn-scoop-this-fish').addEventListener('click', () => {
      if (sim.followedFish) {
        const name = sim.followedFish.nickname;
        Aqua.FishBehavior.removeFishByUid(sim.followedFish.uid);
        showToast(`Đã vớt ${name} ra khỏi bể!`);
      }
    });

    // Setup & Aquascape Builder Controls
    const openSetupTab = () => {
      if (!sim.panelOpen) {
        sim.panelOpen = true;
        document.getElementById('pro-panel').classList.remove('panel-hidden');
        togglePanelBtn.setAttribute('aria-expanded', 'true');
      }
      document.querySelector('.tab-btn[data-tab="setup"]')?.click();
    };

    document.getElementById('btn-toggle-setup-mode')?.addEventListener('click', () => {
      Aqua.Aquascape.setSetupMode(!sim.setupMode, true);
    });
    document.getElementById('btn-dock-setup')?.addEventListener('click', () => {
      const next = !sim.setupMode;
      Aqua.Aquascape.setSetupMode(next, true);
      if (next) openSetupTab();
    });
    document.getElementById('btn-exit-setup-banner')?.addEventListener('click', () => {
      Aqua.Aquascape.setSetupMode(false, true);
    });

    document.querySelectorAll('[data-quick-setup]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sel = runtime.selectedSetupItem;
        const act = btn.dataset.quickSetup;
        if (!sel) return;
        if (act === 'rot-left') {
          Aqua.Aquascape.updateItemTransform(sel, { rotY: (sel.data.rotY || 0) - Math.PI / 12 }, true);
          Aqua.Aquascape.syncSelectedInspector();
        } else if (act === 'rot-right') {
          Aqua.Aquascape.updateItemTransform(sel, { rotY: (sel.data.rotY || 0) + Math.PI / 12 }, true);
          Aqua.Aquascape.syncSelectedInspector();
        } else if (act === 'scale-down' && sel.category === 'prop') {
          Aqua.Aquascape.updateItemTransform(sel, { scale: Math.max(0.4, (sel.data.scale || 1) - 0.1) }, false);
          Aqua.Aquascape.syncSelectedInspector();
        } else if (act === 'scale-up' && sel.category === 'prop') {
          Aqua.Aquascape.updateItemTransform(sel, { scale: Math.min(3.2, (sel.data.scale || 1) + 0.1) }, false);
          Aqua.Aquascape.syncSelectedInspector();
        } else if (act === 'dup') {
          document.getElementById('btn-dup-prop')?.click();
        } else if (act === 'del') {
          document.getElementById('btn-del-selected')?.click();
        }
      });
    });

    document.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => Aqua.Aquascape.applyPreset(btn.dataset.preset, true));
    });

    document.querySelectorAll('[data-room]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Aqua.RoomScene.build(btn.dataset.room);
        Aqua.Aquascape.syncSetupUI();
        const label = Aqua.AquascapeConfig.ROOM_THEMES[btn.dataset.room]?.name || btn.dataset.room;
        addLog(`Đổi bối cảnh 3D ngoài bể: ${label}.`, 'info');
        showToast(`Không gian ngoài: ${label}`);
      });
    });

    document.querySelectorAll('[data-substrate]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Aqua.Aquascape.applySubstrate(btn.dataset.substrate);
        Aqua.Aquascape.syncSetupUI();
        const label = Aqua.AquascapeConfig.SUBSTRATES[btn.dataset.substrate]?.name || btn.dataset.substrate;
        addLog(`Đổi nguyên liệu nền đáy: ${label}.`, 'info');
        showToast(`Nền đáy: ${label}`);
      });
    });

    document.querySelectorAll('[data-backdrop]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Aqua.Aquascape.applyBackdrop(btn.dataset.backdrop);
        Aqua.Aquascape.syncSetupUI();
        const label = Aqua.AquascapeConfig.BACKDROPS[btn.dataset.backdrop]?.name || btn.dataset.backdrop;
        showToast(`Phông kính sau: ${label}`);
      });
    });

    document.querySelectorAll('[data-select-equip]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = runtime.equipmentItems[btn.dataset.selectEquip];
        if (!item) return;
        if (!sim.setupMode) Aqua.Aquascape.setSetupMode(true, false);
        Aqua.Aquascape.selectItem(item);
        showToast(`Đang chọn: ${item.name} (kéo trong bể hoặc chỉnh thanh trượt)`);
      });
    });

    document.getElementById('btn-add-prop')?.addEventListener('click', () => {
      const type = document.getElementById('setup-prop-select')?.value;
      if (!type) return;
      if (!sim.setupMode) Aqua.Aquascape.setSetupMode(true, false);
      const item = Aqua.Aquascape.addProp({
        type,
        x: (Math.random() - 0.5) * 10,
        z: (Math.random() - 0.5) * 6,
        rotY: Math.random() * Math.PI * 2
      }, true);
      addLog(`Đã thêm vật thể bối cảnh: ${item.name}.`, 'good');
      showToast(`Đã thêm ${item.name} — kéo để dời vị trí!`);
    });

    document.getElementById('setup-objects-list')?.addEventListener('click', (e) => {
      const delBtn = e.target.closest('[data-del-prop]');
      if (delBtn) {
        e.stopPropagation();
        Aqua.Aquascape.removeProp(delBtn.dataset.delProp);
        showToast('Đã xóa vật thể khỏi bể.');
        return;
      }
      const row = e.target.closest('.setup-item-row');
      if (row) {
        const target = runtime.propItems.find((p) => p.uid === row.dataset.uid);
        if (target) {
          if (!sim.setupMode) Aqua.Aquascape.setSetupMode(true, false);
          Aqua.Aquascape.selectItem(target);
        }
      }
    });

    const updateSelectedFromSlider = (field, value) => {
      const sel = runtime.selectedSetupItem;
      if (!sel) return;
      Aqua.Aquascape.updateItemTransform(sel, { [field]: value });
      Aqua.Aquascape.syncSelectedInspector();
    };
    document.getElementById('sel-pos-x')?.addEventListener('input', (e) => updateSelectedFromSlider('x', Number(e.target.value)));
    document.getElementById('sel-pos-y')?.addEventListener('input', (e) => updateSelectedFromSlider('y', Number(e.target.value)));
    document.getElementById('sel-pos-z')?.addEventListener('input', (e) => updateSelectedFromSlider('z', Number(e.target.value)));
    document.getElementById('sel-rot-y')?.addEventListener('input', (e) => updateSelectedFromSlider('rotY', (Number(e.target.value) * Math.PI) / 180));
    document.getElementById('sel-scale')?.addEventListener('input', (e) => updateSelectedFromSlider('scale', Number(e.target.value)));

    document.getElementById('sel-equip-style')?.addEventListener('change', (e) => {
      const sel = runtime.selectedSetupItem;
      if (!sel || sel.category !== 'equip') return;
      sel.data.style = e.target.value;
      Aqua.Aquascape.rebuildEquipment(sel.equipKey);
      showToast(`Đã đổi kiểu dáng ${sel.name}!`);
    });

    document.getElementById('btn-dup-prop')?.addEventListener('click', () => {
      const sel = runtime.selectedSetupItem;
      if (!sel || sel.category !== 'prop') return;
      const copy = Aqua.Aquascape.addProp({
        ...sel.data,
        x: sel.data.x + 1.4,
        z: sel.data.z + 1.0
      }, true);
      showToast(`Đã nhân bản ${copy.name}`);
    });

    document.getElementById('btn-del-selected')?.addEventListener('click', () => {
      const sel = runtime.selectedSetupItem;
      if (!sel || sel.category !== 'prop') return;
      Aqua.Aquascape.removeProp(sel.uid);
      showToast('Đã xóa vật thể đang chọn.');
    });

    // WebGL Raycasting (Setup 3D Drag & Drop + Pick fish or Drop food on water surface)
    const raycaster = new THREE.Raycaster();
    const pointerDownPos = { x: 0, y: 0 };
    let draggingSetupItem = null;
    let sculptingSand = false;
    let usingCareTool = false;
    const setupDragPlane = new THREE.Plane();
    const setupDragOffset = new THREE.Vector3();
    const setupDragHit = new THREE.Vector3();
    const sandSculptPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -TANK.SAND_Y);
    const frontGlassPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -(TANK.D / 2 - 0.5));
    const pointerHitVec = new THREE.Vector3();

    const applyCareToolAt = (x, y, z, mode) => {
      if (mode === 'siphon') {
        if (runtime.toolCursorMesh) runtime.toolCursorMesh.position.set(x, TANK.SAND_Y + Aqua.SceneBuilder.getSandHeight(x, z) + 0.85, z);
        let vacuumed = 0;
        for (let i = runtime.foodPellets.length - 1; i >= 0; i--) {
          const p = runtime.foodPellets[i];
          if (!p.eaten && Math.hypot(p.mesh.position.x - x, p.mesh.position.z - z) < 2.2) {
            p.eaten = true;
            runtime.scene.remove(p.mesh);
            runtime.foodPellets.splice(i, 1);
            vacuumed++;
          }
        }
        sim.nh3 = Math.max(0, sim.nh3 - 0.012);
        sim.filterDirt = Math.max(0, sim.filterDirt - 1.2);
        if (vacuumed > 0 || Math.random() < 0.25) {
          Aqua.FishBehavior.emitActionBubbles(new THREE.Vector3(x, TANK.SAND_Y + 0.6, z), 2);
        }
      } else if (mode === 'scraper') {
        if (runtime.toolCursorMesh) runtime.toolCursorMesh.position.set(x, y, TANK.D / 2 - 0.2);
        sim.algae = Math.max(0, sim.algae - 2.4);
      }
    };

    const getNormalizedMouse = (e) => {
      const rect = runtime.renderer.domElement.getBoundingClientRect();
      return new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
    };

    const getSandBrushPoint = (e, outVec) => {
      raycaster.setFromCamera(getNormalizedMouse(e), runtime.camera);
      if (runtime.sandMesh) {
        const sandHits = raycaster.intersectObject(runtime.sandMesh, false);
        if (sandHits.length > 0) {
          outVec.copy(sandHits[0].point);
          return true;
        }
      }
      if (raycaster.ray.intersectPlane(sandSculptPlane, outVec) &&
          Math.abs(outVec.x) <= TANK.W / 2 && Math.abs(outVec.z) <= TANK.D / 2) {
        return true;
      }
      return false;
    };

    runtime.renderer.domElement.addEventListener('pointerdown', (e) => {
      pointerDownPos.x = e.clientX;
      pointerDownPos.y = e.clientY;
      sandSculptPlane.constant = -TANK.SAND_Y;
      frontGlassPlane.constant = -(TANK.D / 2 - 0.5);

      if (sim.careTool === 'siphon' && getSandBrushPoint(e, pointerHitVec)) {
        usingCareTool = true;
        runtime.controls.enabled = false;
        applyCareToolAt(pointerHitVec.x, pointerHitVec.y, pointerHitVec.z, 'siphon');
        return;
      }
      if (sim.careTool === 'scraper') {
        raycaster.setFromCamera(getNormalizedMouse(e), runtime.camera);
        if (raycaster.ray.intersectPlane(frontGlassPlane, pointerHitVec) &&
            Math.abs(pointerHitVec.x) <= TANK.W / 2 && pointerHitVec.y >= TANK.SAND_Y && pointerHitVec.y <= TANK.WATER_Y) {
          usingCareTool = true;
          runtime.controls.enabled = false;
          applyCareToolAt(pointerHitVec.x, pointerHitVec.y, pointerHitVec.z, 'scraper');
          return;
        }
      }

      if (sim.sculptMode && sim.sculptMode !== 'none') {
        if (getSandBrushPoint(e, pointerHitVec)) {
          sculptingSand = true;
          runtime.controls.enabled = false;
          Aqua.SceneBuilder.sculptSandAt(pointerHitVec.x, pointerHitVec.z, sim.sculptMode);
          return;
        }
      }

      if (sim.setupMode && runtime.setupPickMeshes.length > 0) {
        raycaster.setFromCamera(getNormalizedMouse(e), runtime.camera);
        const hits = raycaster.intersectObjects(runtime.setupPickMeshes, false);
        if (hits.length > 0 && hits[0].object.userData.setupRef) {
          const item = hits[0].object.userData.setupRef;
          Aqua.Aquascape.selectItem(item);
          draggingSetupItem = item;
          runtime.controls.enabled = false;

          const isWallEquip = item.category === 'equip' && (item.equipKey === 'filter' || item.equipKey === 'heater');
          if (isWallEquip) {
            const camDir = new THREE.Vector3();
            runtime.camera.getWorldDirection(camDir);
            camDir.y = 0;
            if (camDir.lengthSq() < 0.01) camDir.set(0, 0, -1);
            camDir.normalize();
            setupDragPlane.setFromNormalAndCoplanarPoint(camDir, hits[0].point);
          } else {
            setupDragPlane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 1, 0), hits[0].point);
          }

          if (raycaster.ray.intersectPlane(setupDragPlane, setupDragHit)) {
            setupDragOffset.copy(item.group.position).sub(setupDragHit);
          } else {
            setupDragOffset.set(0, 0, 0);
          }
        }
      }
    });

    runtime.renderer.domElement.addEventListener('pointermove', (e) => {
      sandSculptPlane.constant = -TANK.SAND_Y;
      frontGlassPlane.constant = -(TANK.D / 2 - 0.5);

      if (sim.careTool === 'siphon' && getSandBrushPoint(e, pointerHitVec)) {
        if (runtime.toolCursorMesh) runtime.toolCursorMesh.position.set(pointerHitVec.x, TANK.SAND_Y + Aqua.SceneBuilder.getSandHeight(pointerHitVec.x, pointerHitVec.z) + 0.85, pointerHitVec.z);
        if (usingCareTool) applyCareToolAt(pointerHitVec.x, pointerHitVec.y, pointerHitVec.z, 'siphon');
        return;
      }
      if (sim.careTool === 'scraper') {
        raycaster.setFromCamera(getNormalizedMouse(e), runtime.camera);
        if (raycaster.ray.intersectPlane(frontGlassPlane, pointerHitVec)) {
          if (runtime.toolCursorMesh) runtime.toolCursorMesh.position.set(pointerHitVec.x, pointerHitVec.y, TANK.D / 2 - 0.2);
          if (usingCareTool) applyCareToolAt(pointerHitVec.x, pointerHitVec.y, pointerHitVec.z, 'scraper');
        }
        return;
      }

      if (sculptingSand) {
        if (getSandBrushPoint(e, pointerHitVec)) {
          Aqua.SceneBuilder.sculptSandAt(pointerHitVec.x, pointerHitVec.z, sim.sculptMode, 2.8, 0.14);
        }
        return;
      }

      if (draggingSetupItem) {
        raycaster.setFromCamera(getNormalizedMouse(e), runtime.camera);
        if (!raycaster.ray.intersectPlane(setupDragPlane, setupDragHit)) return;

        const targetPos = setupDragHit.clone().add(setupDragOffset);
        const isWallEquip = draggingSetupItem.category === 'equip' &&
          (draggingSetupItem.equipKey === 'filter' || draggingSetupItem.equipKey === 'heater');

        if (isWallEquip) {
          Aqua.Aquascape.updateItemTransform(draggingSetupItem, {
            x: targetPos.x,
            y: targetPos.y,
            z: targetPos.z
          }, true);
        } else {
          Aqua.Aquascape.updateItemTransform(draggingSetupItem, {
            x: targetPos.x,
            z: targetPos.z
          }, true);
        }
        Aqua.Aquascape.syncSelectedInspector();
        return;
      }

      if (sim.pointerFollowOn && !sim.setupMode && sim.sculptMode === 'none') {
        raycaster.setFromCamera(getNormalizedMouse(e), runtime.camera);
        if (raycaster.ray.intersectPlane(frontGlassPlane, pointerHitVec) &&
            Math.abs(pointerHitVec.x) <= TANK.W / 2 - 0.5 &&
            pointerHitVec.y >= TANK.SAND_Y + 0.8 &&
            pointerHitVec.y <= TANK.WATER_Y - 0.3) {
          runtime.pointerActive = true;
          runtime.pointerTarget.set(pointerHitVec.x, pointerHitVec.y, TANK.D / 2 - 1.4);
        } else {
          runtime.pointerActive = false;
        }
      }
    });

    runtime.renderer.domElement.addEventListener('pointerleave', () => {
      runtime.pointerActive = false;
    });

    let lastCanvasTapTime = 0;

    runtime.renderer.domElement.addEventListener('pointerup', (e) => {
      if (usingCareTool) {
        usingCareTool = false;
        runtime.controls.enabled = true;
        return;
      }
      if (sculptingSand) {
        sculptingSand = false;
        runtime.controls.enabled = true;
        Aqua.Aquascape.rebuildSpatialAnchors();
        return;
      }
      if (draggingSetupItem) {
        draggingSetupItem = null;
        runtime.controls.enabled = true;
        Aqua.Aquascape.rebuildSpatialAnchors();
        return;
      }

      if (Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y) > 7) return;
      raycaster.setFromCamera(getNormalizedMouse(e), runtime.camera);

      if (sim.setupMode) {
        const setupHits = raycaster.intersectObjects(runtime.setupPickMeshes, false);
        if (setupHits.length > 0 && setupHits[0].object.userData.setupRef) {
          Aqua.Aquascape.selectItem(setupHits[0].object.userData.setupRef);
          return;
        }
      }

      const fishHits = raycaster.intersectObjects(runtime.fishPickMeshes, false);
      if (fishHits.length > 0 && fishHits[0].object.userData.fishRef) {
        Aqua.Ecosystem.followFish(fishHits[0].object.userData.fishRef);
        return;
      }

      const now = performance.now();
      if (!sim.setupMode && sim.sculptMode === 'none' && (!sim.careTool || sim.careTool === 'none') && now - lastCanvasTapTime < 310) {
        lastCanvasTapTime = 0;
        Aqua.Ecosystem.setCameraView('overview');
        showToast('Đã đặt lại góc nhìn Toàn cảnh');
        return;
      }
      lastCanvasTapTime = now;

      const waterPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -TANK.WATER_Y);
      const hitPoint = new THREE.Vector3();
      if (raycaster.ray.intersectPlane(waterPlane, hitPoint) && Math.abs(hitPoint.x) <= TANK.W / 2 && Math.abs(hitPoint.z) <= TANK.D / 2) {
        Aqua.Ecosystem.dropFoodAt(hitPoint.x, hitPoint.z, 4);
      } else {
        const frontPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
        if (raycaster.ray.intersectPlane(frontPlane, hitPoint) && Math.abs(hitPoint.x) <= TANK.W / 2 && hitPoint.y >= TANK.SAND_Y && hitPoint.y <= TANK.WATER_Y + 1.5) {
          Aqua.Ecosystem.dropFoodAt(hitPoint.x, (Math.random() - 0.5) * 4, 4);
        }
      }
    });

    // Responsive Canvas & Chart Resize
    window.addEventListener('resize', () => {
      const aspect = window.innerWidth / Math.max(1, window.innerHeight);
      runtime.camera.aspect = aspect;
      runtime.camera.fov = aspect < 0.78 ? 52 : 45;
      runtime.camera.updateProjectionMatrix();
      runtime.renderer.setSize(window.innerWidth, window.innerHeight);
      if (sim.panelOpen) Aqua.Charts.drawTelemetryChart();
    });

    // Keyboard Shortcuts
    window.addEventListener('keydown', (e) => {
      if (e.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
      if (e.key === 'Escape') {
        if (helpModal && !helpModal.classList.contains('is-hidden')) helpModal.classList.add('is-hidden');
        else if (Aqua.CloudModal?.isOpen?.()) Aqua.CloudModal.close();
        else if (Aqua.ShopModal.isOpen()) Aqua.ShopModal.close();
        else if (sim.showcaseMode) Aqua.Ecosystem.setShowcaseMode(false);
        else if (sim.careTool && sim.careTool !== 'none') Aqua.Aquascape.setCareTool('none', true);
        else if (sim.sculptMode && sim.sculptMode !== 'none') Aqua.Aquascape.setSculptMode('none', true);
        else if (sim.setupMode) Aqua.Aquascape.setSetupMode(false, true);
        else if (!alertPop.classList.contains('is-hidden')) {
          alertPop.classList.add('is-hidden');
          alertBtn.setAttribute('aria-expanded', 'false');
        } else if (sim.followedFish) {
          Aqua.Ecosystem.exitFollowMode(true);
        }
      } else if (e.key === '?' || (e.key === '/' && e.shiftKey)) {
        helpModal?.classList.toggle('is-hidden');
      } else if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        const targetSpeed = sim.speed === 0 ? '1' : '0';
        document.querySelector(`.speed-btn[data-speed="${targetSpeed}"]`)?.click();
      } else if (e.key === 'f' || e.key === 'F') {
        document.getElementById('btn-quick-feed')?.click();
      } else if (e.key === 'h' || e.key === 'H') {
        document.getElementById('btn-zen-mode')?.click();
      } else if (e.key === 'p' || e.key === 'P') {
        document.getElementById('btn-snapshot')?.click();
      } else if (e.key === 's' || e.key === 'S') {
        document.getElementById('btn-showcase')?.click();
      }
    });
  }

  Aqua.Bindings = { bindUIEvents };
})(window.Aqua = window.Aqua || {});
