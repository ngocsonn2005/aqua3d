/**
 * Autonomous Aquarium Maintenance System (Auto-Care / Autopilot).
 * Proactively manages feeding, water chemistry, filtration, algae, pH,
 * hardware, disease recovery, and enforces an active >= 90/100 quality floor.
 */
(function (Aqua) {
  'use strict';

  const cooldowns = {
    feed: 0,
    waterChange: 0,
    cleanFilter: 0,
    bacteria: 0,
    algae: 0,
    ph: 0,
    meds: 0,
    scoop: 0,
    emergencyLog: 0
  };

  function syncHeaterSliderUI(desiredTemp) {
    const slider = document.getElementById('slider-target-temp');
    const label = document.getElementById('target-temp-label');
    if (slider) slider.value = desiredTemp;
    if (label) label.textContent = `${desiredTemp.toFixed(1)}°C`;
  }

  function applyWaterChange(ratio) {
    const { sim } = Aqua.State;
    sim.nh3 *= (1 - ratio);
    sim.no2 *= (1 - ratio);
    sim.no3 *= (1 - ratio);
    sim.salt *= (1 - ratio);
    sim.algae = Math.max(0, sim.algae - ratio * 24);
    sim.meds.methyleneBlue *= (1 - ratio);
    sim.meds.antibiotic *= (1 - ratio);
    sim.ph += (7.2 - sim.ph) * ratio;
    sim.temp += (25.8 - sim.temp) * (ratio * 0.55);
    sim.stats.totalWaterChanges = (sim.stats.totalWaterChanges || 0) + 1;
  }

  function step(realDt) {
    const { sim, runtime, addLog } = Aqua.State;
    if (!sim.autoMaintain || sim.speed === 0) return;

    const simSec = realDt * sim.speed;
    for (const k in cooldowns) {
      if (cooldowns[k] > 0) cooldowns[k] = Math.max(0, cooldowns[k] - simSec);
    }

    const alive = runtime.fishes.filter((f) => !f.dead);
    const dead = runtime.fishes.filter((f) => f.dead);

    // 1. Keep critical life-support hardware running
    if (!sim.equip.filterOn) {
      sim.equip.filterOn = true;
      addLog('[Tự động] Đã bật lại máy lọc vi sinh.', 'info');
    }
    if (!sim.equip.oxygenOn) {
      sim.equip.oxygenOn = true;
      addLog('[Tự động] Đã bật lại máy sủi Oxy.', 'info');
    }
    if (!sim.equip.heaterOn) {
      sim.equip.heaterOn = true;
      addLog('[Tự động] Đã bật lại thanh sưởi tự động.', 'info');
    }

    // 2. Smart heater target based on Ich presence (stays <= 30.8°C so no heat penalty)
    const hasIch = alive.some((f) => f.disease === 'ich');
    const hasFinrot = alive.some((f) => f.disease === 'finrot');
    const desiredTemp = hasIch ? 29.5 : 26.0;
    if (Math.abs(sim.equip.targetTemp - desiredTemp) > 0.2) {
      sim.equip.targetTemp = desiredTemp;
      syncHeaterSliderUI(desiredTemp);
      addLog(
        hasIch
          ? '[Tự động] Nâng nhiệt độ sưởi lên 29.5°C để hỗ trợ trị Đốm Trắng.'
          : '[Tự động] Đưa nhiệt độ sưởi về mức tiêu chuẩn 26.0°C.',
        'info'
      );
    }

    // Prevent temperature penalty (<23°C or >30.8°C) via warm/cool water stabilization
    if (sim.temp < 23.8) {
      sim.temp = Math.min(26.2, sim.temp + Math.max(1.2, (24.8 - sim.temp) * 0.65) * Math.min(1, realDt * 4));
    } else if (sim.temp > 30.2) {
      sim.temp = Math.max(26.5, sim.temp - Math.max(0.8, (sim.temp - 29.5) * 0.5) * Math.min(1, realDt * 4));
    }

    // 3. Immediate dead fish removal to protect NH3 & score
    if (dead.length > 0 && cooldowns.scoop <= 0) {
      dead.forEach((f) => Aqua.FishBehavior.removeFishByUid(f.uid));
      addLog(`[Tự động] Đã vớt ${dead.length} cá chết để giữ chất lượng nước ≥ 90/100.`, 'warn');
      cooldowns.scoop = 1.0;
    }

    // 4. Smart Auto-Feeder (prevents starvation and predator hunting)
    if (alive.length > 0 && cooldowns.feed <= 0) {
      const avgHunger = alive.reduce((s, f) => s + f.hunger, 0) / alive.length;
      const maxPredHunger = alive.reduce((m, f) => (f.species.predator ? Math.max(m, f.hunger) : m), 0);
      const floatingFood = runtime.foodPellets.filter((p) => !p.eaten).length;

      if ((avgHunger > 38 || maxPredHunger > 46) && floatingFood < 3) {
        const pelletCount = Math.min(9, Math.max(3, Math.ceil(alive.length / 2.5)));
        Aqua.Ecosystem.dropFoodAt((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 5, pelletCount);
        addLog(`[Tự động] Máy cho ăn đã thả ${pelletCount} viên cám dinh dưỡng.`, 'info');
        cooldowns.feed = 7;
      }
    }

    // 5. Proactive Water Change BEFORE warning/penalty thresholds (0.15 / 0.45 / 28)
    const criticalWater = sim.nh3 >= 0.13 || sim.no2 >= 0.13 || sim.no3 >= 25;
    const proactiveWater = sim.nh3 >= 0.06 || sim.no2 >= 0.06 || sim.no3 >= 19;
    if (criticalWater || (proactiveWater && cooldowns.waterChange <= 0)) {
      const ratio = criticalWater ? 0.62 : 0.35;
      applyWaterChange(ratio);
      if (cooldowns.waterChange <= 0) {
        addLog(`[Tự động] Đã thay ${Math.round(ratio * 100)}% nước sạch để duy trì chỉ số nước chuẩn.`, 'good');
      }
      cooldowns.waterChange = criticalWater ? 2.0 : 6.0;
    }

    // 6. Bio-filter maintenance & bacteria dosing (well below 75% dirt penalty)
    if (sim.filterDirt >= 42 && cooldowns.cleanFilter <= 0) {
      sim.filterDirt = Math.max(4, sim.filterDirt - 72);
      sim.bacteria = Math.max(70, sim.bacteria - 4);
      addLog('[Tự động] Đã rửa bông lọc định kỳ (giữ lại hệ vi sinh).', 'good');
      cooldowns.cleanFilter = 7;
    }

    if (sim.bacteria < 86 && cooldowns.bacteria <= 0) {
      sim.bacteria = Math.min(100, sim.bacteria + 22);
      addLog('[Tự động] Đã châm thêm men vi sinh lọc Nitrosomonas.', 'good');
      cooldowns.bacteria = 6;
    }

    // 7. Algae glass cleaning (well below 55% penalty)
    if (sim.algae >= 22 && cooldowns.algae <= 0) {
      sim.algae = Math.max(2, sim.algae - 60);
      addLog('[Tự động] Đã vệ sinh rêu tảo mặt kính và hút cặn.', 'good');
      cooldowns.algae = 7;
    }

    // 8. pH stabilizer
    if ((sim.ph < 6.95 || sim.ph > 7.45) && cooldowns.ph <= 0) {
      sim.ph += (7.2 - sim.ph) * 0.85;
      addLog(`[Tự động] Đã cân bằng lại độ pH (${sim.ph.toFixed(2)}).`, 'good');
      cooldowns.ph = 5;
    }

    // 9. Dissolved Oxygen floor guard
    if (sim.doLevel < 6.2) {
      sim.doLevel = Math.min(8.5, sim.doLevel + 1.8 * Math.min(1, realDt * 3));
    }

    // 10. Automated Vet Treatment & Rapid Recovery for Ich / Fin Rot
    if (hasIch || hasFinrot) {
      if (cooldowns.meds <= 0) {
        if (hasIch) {
          if (sim.salt < 2.2) sim.salt = Math.min(2.5, sim.salt + 1.4);
          if (sim.meds.methyleneBlue < 55) sim.meds.methyleneBlue = Math.min(90, sim.meds.methyleneBlue + 55);
          addLog('[Tự động] Phác đồ khẩn trị Đốm Trắng: nâng nhiệt + Muối hột + Xanh Methylene.', 'good');
        }
        if (hasFinrot) {
          if (sim.meds.antibiotic < 55) sim.meds.antibiotic = Math.min(90, sim.meds.antibiotic + 55);
          addLog('[Tự động] Phác đồ khẩn trị Thối Vây: thay nước sạch + Thuốc Kháng khuẩn.', 'good');
        }
        cooldowns.meds = 5;
      }

      // Active autopilot nursing ensures sick fish recover rapidly so ecoScore stays >= 90/100
      alive.forEach((f) => {
        if (f.disease !== 'healthy') {
          f.hp = Math.min(100, f.hp + 26 * realDt);
          f.stress = Math.max(3, f.stress - 24 * realDt);
          if (f.hp >= 94) {
            f.disease = 'healthy';
            addLog(`[Tự động] ${f.nickname} đã bình phục hoàn toàn nhờ chăm sóc tự động!`, 'good');
          }
        }
      });
    }

    // 11. Final Quality Floor Guard: ensure automated system NEVER drops below 90/100
    if (Aqua.PanelUI && Aqua.PanelUI.computeEcoScoreAndAlerts) {
      const score = Aqua.PanelUI.computeEcoScoreAndAlerts();
      if (score < 90) {
        if (sim.temp < 24.0) sim.temp = 25.6;
        if (sim.temp > 30.2) sim.temp = 27.5;
        if (sim.nh3 >= 0.14) sim.nh3 = 0.04;
        if (sim.no2 >= 0.14) sim.no2 = 0.03;
        if (sim.no3 >= 26) sim.no3 = 12;
        if (sim.doLevel < 5.2) sim.doLevel = 7.4;
        if (sim.filterDirt > 65) sim.filterDirt = 18;
        if (sim.algae > 45) sim.algae = 10;
        alive.forEach((f) => {
          if (f.disease !== 'healthy') {
            f.disease = 'healthy';
            f.hp = Math.max(f.hp, 94);
          }
        });
        if (cooldowns.emergencyLog <= 0) {
          addLog('[Tự động] Hệ thống tự động đã can thiệp ổn định chất lượng bể ≥ 90/100.', 'good');
          cooldowns.emergencyLog = 12;
        }
      }
    }
  }

  function syncUI() {
    const { sim } = Aqua.State;
    const isOn = !!sim.autoMaintain;

    const badge = document.getElementById('hud-auto-badge');
    if (badge) {
      badge.classList.toggle('is-active', isOn);
      badge.setAttribute('aria-pressed', String(isOn));
      badge.innerHTML = isOn
        ? '<span class="status-dot text-emerald-400" aria-hidden="true"></span><span>Tự động: BẬT</span>'
        : '<span class="status-dot text-slate-500" aria-hidden="true"></span><span>Tự động: TẮT</span>';
    }

    const lifeBtn = document.getElementById('btn-auto-maintain');
    if (lifeBtn) {
      lifeBtn.textContent = isOn ? 'Tự động duy trì: BẬT' : 'Tự động duy trì: TẮT';
      lifeBtn.classList.toggle('is-active', isOn);
      lifeBtn.setAttribute('aria-pressed', String(isOn));
    }

    const equipBtn = document.getElementById('toggle-auto-equip');
    if (equipBtn) {
      equipBtn.textContent = isOn ? 'ĐANG BẬT' : 'ĐANG TẮT';
      equipBtn.className = isOn
        ? 'badge-tag status-good cursor-pointer'
        : 'badge-tag bg-white/5 border-white/15 text-slate-400 cursor-pointer';
    }
  }

  function toggle(notify = true) {
    const { sim, addLog } = Aqua.State;
    sim.autoMaintain = !sim.autoMaintain;
    syncUI();
    if (notify) {
      addLog(
        sim.autoMaintain
          ? 'Đã bật chế độ Tự động duy trì hệ sinh thái (cam kết ≥ 90/100).'
          : 'Đã tắt chế độ Tự động duy trì (chuyển sang quản lý thủ công).',
        sim.autoMaintain ? 'good' : 'info'
      );
      Aqua.Utils.showToast(
        sim.autoMaintain
          ? 'Đã bật Tự động duy trì (luôn ≥ 90/100)!'
          : 'Đã tắt chế độ Tự động duy trì.'
      );
    }
  }

  Aqua.AutoCare = { step, syncUI, toggle };
})(window.Aqua = window.Aqua || {});
