/**
 * Synchronizes HUD telemetry, lighting theme, ecosystem score, alerts,
 * clinical diagnosis, fish roster, and individual fish medical card.
 */
(function (Aqua) {
  'use strict';

  function applyLightMode(modeKey, notify = true) {
    const { THEMES } = Aqua.Config;
    const { sim, runtime, addLog } = Aqua.State;
    const t = THEMES[modeKey];
    if (!t) return;

    sim.equip.lightMode = modeKey;
    runtime.container.style.background = t.bgGradient;
    runtime.ambientLight.color.setHex(t.ambientColor);
    runtime.ambientLight.intensity = t.ambientIntensity;
    runtime.hemiLight.color.setHex(t.hemiSky);
    runtime.hemiLight.groundColor.setHex(t.hemiGround);
    runtime.hemiLight.intensity = t.hemiIntensity;
    runtime.sunLight.color.setHex(t.sunColor);
    runtime.sunLight.intensity = t.sunIntensity;
    runtime.sunLight.position.set(...t.sunPos);
    runtime.rimLight.color.setHex(t.rimColor);
    runtime.rimLight.intensity = t.rimIntensity;
    runtime.nightGlowLight.intensity = t.nightGlowIntensity;

    const lampActive = !!sim.equip.tankLightOn && modeKey !== 'off';
    const dim = Math.max(0.1, Math.min(1.0, (sim.equip.lightIntensity ?? 100) / 100));

    const wrgbPalettes = {
      natural: { day: 0xe6fbff, sunset: 0xffc68a, night: 0x99ecff },
      wrgb: { day: 0xf5c8ff, sunset: 0xffa6d5, night: 0xd980ff },
      actinic: { day: 0x67e8f9, sunset: 0x818cf8, night: 0x38bdf8 },
      warm: { day: 0xffe4b5, sunset: 0xff9f5a, night: 0xfbbf24 }
    };
    let lampHex;
    if (sim.equip.lightColorMode === 'custom' && sim.equip.lightCustomColor) {
      lampHex = parseInt(sim.equip.lightCustomColor.replace('#', ''), 16) || 0xe6fbff;
    } else {
      const pal = wrgbPalettes[sim.equip.lightColorMode] || wrgbPalettes.natural;
      lampHex = pal[modeKey] || pal.day;
    }

    runtime.waterMesh.material.opacity = t.waterOpacity;
    runtime.godRaysMat.color.setHex(lampActive ? lampHex : t.godRayColor);
    runtime.godRaysMat.opacity = lampActive ? Math.max(t.godRayOpacity, modeKey === 'night' ? 0.16 : t.godRayOpacity) * dim : 0.02;
    runtime.causticsMesh.material.opacity = lampActive ? Math.max(t.causticsOpacity, modeKey === 'night' ? 0.40 : t.causticsOpacity) * dim : 0.04;

    if (runtime.ledBarMat) {
      const ledPower = { day: 1.5, sunset: 1.4, night: 1.7, off: 0.04 };
      const col = lampActive ? lampHex : 0x0f172a;
      runtime.ledBarMat.color.setHex(col);
      runtime.ledBarMat.emissive.setHex(col);
      runtime.ledBarMat.emissiveIntensity = lampActive ? (ledPower[modeKey] ?? 1.4) * dim : 0.04;
    }

    const spotPowers = { day: 1.9, sunset: 2.3, night: 3.1 };
    const fillPowers = { day: 0.75, sunset: 0.85, night: 1.15 };
    const beamOpacities = { day: 0.08, sunset: 0.14, night: 0.21 };

    if (runtime.tankSpotLights) {
      const activeCount = runtime.activeSpotCount ?? 3;
      runtime.tankSpotLights.forEach((spot, idx) => {
        spot.color.setHex(lampHex);
        spot.intensity = (lampActive && idx < activeCount) ? (spotPowers[modeKey] ?? 2.0) * dim : 0;
      });
    }
    if (runtime.tankFillLight) {
      runtime.tankFillLight.color.setHex(lampHex);
      runtime.tankFillLight.intensity = lampActive ? (fillPowers[modeKey] ?? 0.8) * dim : 0;
    }
    if (runtime.tankLightBeams) {
      runtime.tankLightBeams.forEach((beam) => {
        beam.visible = lampActive;
        beam.material.color.setHex(lampHex);
        beam.material.opacity = lampActive ? (beamOpacities[modeKey] ?? 0.1) * dim : 0;
      });
    }

    if (Aqua.RoomScene) {
      Aqua.RoomScene.applyLightMode(modeKey);
    }

    runtime.corals.forEach((mat) => { mat.emissiveIntensity = t.coralEmissiveMult; });
    runtime.fishes.forEach((f) => {
      const glow = f.species.glowStrength * t.fishEmissiveMult;
      f.bodyMat.emissiveIntensity = glow;
      f.finMat.emissiveIntensity = glow * 0.55;
      if (f.tailMat !== f.finMat) f.tailMat.emissiveIntensity = glow * 0.55;
    });

    document.querySelectorAll('.theme-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.theme === modeKey);
    });

    if (notify) {
      const names = { day: 'Đèn Ban ngày', sunset: 'Đèn Hoàng hôn', night: 'Đèn Ánh trăng đêm', off: 'Tắt đèn bể' };
      addLog(`Chuyển chế độ chiếu sáng: ${names[modeKey]}.`, 'info');
      Aqua.Utils.showToast(names[modeKey]);
    }
  }

  function computeEcoScoreAndAlerts() {
    const { sim, runtime } = Aqua.State;
    const { fishes } = runtime;
    const alerts = [];
    let penalty = 0;

    if (sim.temp < 23.0) {
      alerts.push({ level: 'danger', text: `Nhiệt độ thấp (${sim.temp.toFixed(1)}°C): Nguy cơ bùng phát Bệnh Đốm Trắng!` });
      penalty += 22;
    } else if (sim.temp > 30.8) {
      alerts.push({ level: 'warn', text: `Nhiệt độ cao (${sim.temp.toFixed(1)}°C): Cá dễ sốc nhiệt & thiếu Oxy.` });
      penalty += 14;
    }

    if (sim.nh3 >= 0.45) {
      alerts.push({ level: 'danger', text: `Amoniac NH₃ nguy hiểm (${sim.nh3.toFixed(2)} mg/L): Thay nước 50% ngay!` });
      penalty += 30;
    } else if (sim.nh3 >= 0.15) {
      alerts.push({ level: 'warn', text: `NH₃ bắt đầu tăng (${sim.nh3.toFixed(2)} mg/L): Kiểm tra lọc & giảm cho ăn.` });
      penalty += 12;
    }

    if (sim.no2 >= 0.45) {
      alerts.push({ level: 'danger', text: `Nitrit NO₂ độc hại (${sim.no2.toFixed(2)} mg/L): Châm thêm vi sinh!` });
      penalty += 25;
    }

    if (sim.no3 >= 50) {
      alerts.push({ level: 'danger', text: `Nitrat NO₃ quá cao (${Math.round(sim.no3)} mg/L): Thay nước 30–50%.` });
      penalty += 18;
    } else if (sim.no3 >= 28) {
      alerts.push({ level: 'warn', text: `NO₃ tích tụ (${Math.round(sim.no3)} mg/L): Nên thay nước định kỳ.` });
      penalty += 8;
    }

    if (sim.doLevel < 4.5) {
      alerts.push({ level: 'danger', text: `Thiếu Oxy nghiêm trọng (${sim.doLevel.toFixed(1)} mg/L): Cá đang ngoi mặt nước!` });
      penalty += 28;
    }

    if (sim.filterDirt > 75) {
      alerts.push({ level: 'warn', text: `Bông lọc đã bẩn (${Math.round(sim.filterDirt)}%): Cần vệ sinh vật liệu lọc.` });
      penalty += 10;
    }

    if (sim.algae > 55) {
      alerts.push({ level: 'warn', text: `Tảo rêu bùng phát (${Math.round(sim.algae)}%): Hãy cạo rêu & giảm giờ bật đèn.` });
      penalty += 10;
    }

    const ichCount = fishes.filter((f) => !f.dead && f.disease === 'ich').length;
    const rotCount = fishes.filter((f) => !f.dead && f.disease === 'finrot').length;
    const deadCount = fishes.filter((f) => f.dead).length;

    if (ichCount > 0) {
      alerts.push({ level: 'danger', text: `Có ${ichCount} cá bị Đốm Trắng (Ich): Nâng sưởi 29.5°C + Muối + Xanh Methylene.` });
      penalty += 20;
    }
    if (rotCount > 0) {
      alerts.push({ level: 'danger', text: `Có ${rotCount} cá bị Thối Vây: Thay nước 50% + Thuốc Kháng khuẩn.` });
      penalty += 20;
    }
    if (deadCount > 0) {
      alerts.push({ level: 'danger', text: `Có ${deadCount} cá đã chết trong bể: Hãy vớt ra ngay để tránh ô nhiễm NH₃!` });
      penalty += 25;
    }

    sim.activeAlerts = alerts;
    return Math.max(0, Math.min(100, Math.round(100 - penalty)));
  }

  function updateDiagnosisBox() {
    const { sim, runtime } = Aqua.State;
    const ichFish = runtime.fishes.filter((f) => !f.dead && f.disease === 'ich');
    const rotFish = runtime.fishes.filter((f) => !f.dead && f.disease === 'finrot');
    const pill = document.getElementById('sick-count-pill');
    const box = document.getElementById('diagnosis-box');
    if (!pill || !box) return;

    const tips = [];
    if (ichFish.length > 0) {
      tips.push(`• <strong class="text-rose-300">Bệnh Đốm Trắng (${ichFish.length} con):</strong> Kéo thanh sưởi lên <strong>29.5°C</strong>, thêm <strong>Muối hột ≥ 2 g/L</strong> và bấm <strong>Đánh Xanh Methylene</strong>.`);
    }
    if (rotFish.length > 0) {
      tips.push(`• <strong class="text-amber-300">Bệnh Thối Vây (${rotFish.length} con):</strong> Sang tab Thiết bị bấm <strong>Thay nước 50%</strong>, sau đó dùng <strong>Thuốc Kháng khuẩn</strong>.`);
    }
    if (sim.nh3 >= 0.25) {
      tips.push(`• <strong class="text-rose-300">Ngộ độc NH₃:</strong> Giảm cho ăn, <strong>Thay nước 30–50%</strong> và <strong>Châm Vi sinh</strong>.`);
    }
    if (sim.doLevel < 5.0) {
      tips.push(`• <strong class="text-sky-300">Thiếu Oxy:</strong> Bật ngay <strong>Máy sủi Oxy</strong> và đảm bảo <strong>Máy lọc</strong> đang chạy.`);
    }

    if (tips.length > 0) {
      pill.textContent = `${ichFish.length + rotFish.length} cá bệnh`;
      pill.className = 'badge-tag status-danger';
      box.innerHTML = tips.join('<br>');
    } else {
      pill.textContent = 'Khỏe mạnh';
      pill.className = 'badge-tag status-good';
      box.innerHTML = 'Đàn cá khỏe mạnh, bơi lội linh hoạt. Tiếp tục duy trì nhiệt độ 25–27°C và thay nước định kỳ.';
    }
  }

  let lastRosterHtml = '';
  let lastAlertHtml = '';

  function syncFishRosterUI() {
    const { BEHAVIOR_LABELS } = Aqua.Config;
    const { sim, runtime } = Aqua.State;
    const countEl = document.getElementById('fish-list-count');
    const roster = document.getElementById('fish-roster');
    if (!roster || !countEl) return;

    countEl.textContent = runtime.fishes.length;
    const sorted = runtime.fishes.slice().sort((a, b) => (b.favorite ? 1 : 0) - (a.favorite ? 1 : 0));
    const html = sorted.map((f) => {
      const isSelected = sim.followedFish && sim.followedFish.uid === f.uid;
      let statusTag = '<span class="text-[11px] text-emerald-300">Khỏe</span>';
      if (f.dead) statusTag = '<span class="text-[11px] text-rose-400 font-bold">Đã chết</span>';
      else if (f.disease === 'ich') statusTag = '<span class="text-[11px] text-rose-300 font-semibold">Đốm trắng</span>';
      else if (f.disease === 'finrot') statusTag = '<span class="text-[11px] text-amber-300 font-semibold">Thối vây</span>';

      const behLabel = BEHAVIOR_LABELS[f.behavior] || 'Bơi thường';
      const starBadge = f.favorite ? '<span class="text-amber-300 text-xs" title="Cá yêu thích">★</span>' : '';

      return `
        <div data-uid="${f.uid}" class="fish-row interactive-card p-2.5 flex items-center justify-between gap-2 cursor-pointer ${isSelected ? 'is-selected' : ''}">
          <div class="min-w-0">
            <div class="flex items-center gap-1.5">
              ${starBadge}
              <span class="text-xs font-semibold text-slate-100 truncate">${f.nickname}</span>
              ${statusTag}
            </div>
            <div class="text-[11px] text-slate-400 truncate t-num">${behLabel} • HP ${Math.round(f.hp)}%</div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            ${f.dead ? `<button type="button" data-scoop="${f.uid}" class="scoop-btn btn btn--danger btn--sm">Vớt</button>` : ''}
            <span class="text-[11px] text-sky-300">Soi</span>
          </div>
        </div>
      `;
    }).join('');
    if (html !== lastRosterHtml) {
      lastRosterHtml = html;
      roster.innerHTML = html;
    }
  }

  function updateFishProfileCard() {
    const { BEHAVIOR_LABELS } = Aqua.Config;
    const { sim } = Aqua.State;
    const f = sim.followedFish;
    if (!f) return;

    document.getElementById('prof-name').textContent = f.nickname;
    document.getElementById('prof-species').textContent = f.species.name;
    const favBtn = document.getElementById('btn-fav-fish');
    if (favBtn) {
      favBtn.textContent = f.favorite ? '★' : '☆';
      favBtn.classList.toggle('is-active', !!f.favorite);
      favBtn.classList.toggle('text-amber-300', !!f.favorite);
    }
    document.getElementById('prof-hp').textContent = `${Math.round(f.hp)}%`;
    document.getElementById('prof-hunger').textContent = `${Math.round(f.hunger)}%`;
    document.getElementById('prof-stress').textContent = `${Math.round(f.stress)}%`;
    document.getElementById('prof-behavior').textContent = BEHAVIOR_LABELS[f.behavior] || 'Bơi thường';

    document.querySelectorAll('.act-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.act === f.behavior);
    });

    const badge = document.getElementById('prof-status-badge');
    const symp = document.getElementById('prof-symptom');
    const scoopThisBtn = document.getElementById('btn-scoop-this-fish');

    if (f.dead) {
      scoopThisBtn.classList.remove('is-hidden');
      badge.textContent = 'Đã chết';
      badge.className = 'badge-tag status-danger shrink-0';
      symp.textContent = 'Cá đã ngừng thở, lật ngửa nổi lên mặt nước. Hãy vớt ra để tránh làm tăng NH₃!';
    } else {
      scoopThisBtn.classList.add('is-hidden');
      if (f.disease === 'ich') {
        badge.textContent = 'Đốm Trắng';
        badge.className = 'badge-tag status-danger shrink-0';
        symp.textContent = 'Xuất hiện các hạt trắng li ti trên vảy, cá hay quẫy mình. Cần sưởi 29.5°C + Muối + Xanh Methylene.';
      } else if (f.disease === 'finrot') {
        badge.textContent = 'Thối Vây';
        badge.className = 'badge-tag status-warn shrink-0';
        symp.textContent = 'Mép vây mờ xỉn, cá bơi lờ đờ. Cần thay nước 50% và dùng Thuốc Kháng khuẩn.';
      } else if (f.behavior === 'gasping') {
        badge.textContent = 'Ngoi thở';
        badge.className = 'badge-tag status-warn shrink-0';
        symp.textContent = 'Cá đang ngoi sát mặt nước đớp khí do thiếu Oxy hoặc NH₃ cao!';
      } else if (f.behavior === 'flaring') {
        badge.textContent = 'Kè vây';
        badge.className = 'badge-tag bg-sky-500/20 border-sky-400/40 text-sky-200 shrink-0';
        symp.textContent = 'Cá đang xòe căng vây ngực và phồng nắp mang thể hiện bản năng lãnh thổ!';
      } else {
        badge.textContent = 'Khỏe mạnh';
        badge.className = 'badge-tag status-good shrink-0';
        symp.textContent = 'Vảy bóng mượt, vây mở đẹp, phản xạ săn mồi và bơi lội tự nhiên.';
      }
    }
  }

  function syncAllUI() {
    const { sim, runtime } = Aqua.State;
    const { setStatusClass } = Aqua.Utils;

    const hh = String(Math.floor(sim.simMinutes / 60)).padStart(2, '0');
    const mm = String(Math.floor(sim.simMinutes % 60)).padStart(2, '0');
    document.getElementById('sim-clock').textContent = `Ngày ${sim.day} • ${hh}:${mm}`;

    const aliveFish = runtime.fishes.filter((f) => !f.dead);
    const deadFishCount = runtime.fishes.length - aliveFish.length;
    const avgHP = aliveFish.length ? Math.round(aliveFish.reduce((s, f) => s + f.hp, 0) / aliveFish.length) : 0;

    const scoopBtn = document.getElementById('btn-scoop-dead');
    if (deadFishCount > 0) {
      document.getElementById('dead-count-badge').textContent = deadFishCount;
      scoopBtn.classList.remove('is-hidden');
    } else {
      scoopBtn.classList.add('is-hidden');
    }

    document.getElementById('val-temp').textContent = `${sim.temp.toFixed(1)}°C`;
    setStatusClass(document.getElementById('hud-temp'), sim.temp < 23 || sim.temp > 31 ? 'danger' : (sim.temp < 24 || sim.temp > 28 ? 'warn' : 'good'));

    document.getElementById('val-ph').textContent = sim.ph.toFixed(1);
    setStatusClass(document.getElementById('hud-ph'), sim.ph < 6.4 || sim.ph > 8.1 ? 'danger' : (sim.ph < 6.8 || sim.ph > 7.6 ? 'warn' : 'good'));

    document.getElementById('val-nh3').textContent = sim.nh3.toFixed(2);
    setStatusClass(document.getElementById('hud-nh3'), sim.nh3 >= 0.45 ? 'danger' : (sim.nh3 >= 0.15 ? 'warn' : 'good'));

    document.getElementById('val-no2').textContent = sim.no2.toFixed(2);
    setStatusClass(document.getElementById('hud-no2'), sim.no2 >= 0.45 ? 'danger' : (sim.no2 >= 0.15 ? 'warn' : 'good'));

    document.getElementById('val-no3').textContent = Math.round(sim.no3);
    setStatusClass(document.getElementById('hud-no3'), sim.no3 >= 55 ? 'danger' : (sim.no3 >= 28 ? 'warn' : 'good'));

    document.getElementById('val-do').textContent = sim.doLevel.toFixed(1);
    setStatusClass(document.getElementById('hud-do'), sim.doLevel < 4.5 ? 'danger' : (sim.doLevel < 6.2 ? 'warn' : 'good'));

    document.getElementById('val-health').textContent = `${avgHP}%`;
    setStatusClass(document.getElementById('hud-health'), avgHP < 60 ? 'danger' : (avgHP < 85 ? 'warn' : 'good'));

    const ecoScore = computeEcoScoreAndAlerts();
    const ecoEl = document.getElementById('eco-score');
    const gradeEl = document.getElementById('eco-grade');
    const iconEl = document.getElementById('eco-icon');
    ecoEl.textContent = ecoScore;

    const hudEcoVal = document.getElementById('hud-eco-val');
    const hudEcoDot = document.getElementById('hud-eco-dot');
    if (hudEcoVal) hudEcoVal.textContent = ecoScore;
    if (hudEcoDot) {
      hudEcoDot.className = ecoScore >= 85
        ? 'status-dot text-emerald-400'
        : ecoScore >= 60
          ? 'status-dot text-amber-400'
          : 'status-dot text-rose-400';
    }

    if (ecoScore >= 85) {
      ecoEl.className = 'text-2xl font-bold text-emerald-400 t-num';
      gradeEl.className = 'badge-tag status-good';
      gradeEl.textContent = 'Tuyệt vời';
      iconEl.className = 'w-11 h-11 rounded-xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-300 font-bold text-sm t-num';
      iconEl.textContent = 'A+';
    } else if (ecoScore >= 60) {
      ecoEl.className = 'text-2xl font-bold text-amber-400 t-num';
      gradeEl.className = 'badge-tag status-warn';
      gradeEl.textContent = 'Cần chú ý';
      iconEl.className = 'w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-300 font-bold text-sm t-num';
      iconEl.textContent = 'B';
    } else {
      ecoEl.className = 'text-2xl font-bold text-rose-400 t-num';
      gradeEl.className = 'badge-tag status-danger';
      gradeEl.textContent = 'Nguy hiểm';
      iconEl.className = 'w-11 h-11 rounded-xl bg-rose-500/15 border border-rose-400/30 flex items-center justify-center text-rose-300 font-bold text-sm t-num';
      iconEl.textContent = '!';
    }

    const badge = document.getElementById('alert-badge');
    const alertList = document.getElementById('alert-list');
    if (sim.activeAlerts.length > 0) {
      badge.textContent = sim.activeAlerts.length;
      badge.classList.remove('is-hidden');
      const alertHtml = sim.activeAlerts.map((a) => `
        <div class="p-2.5 rounded-lg border ${a.level === 'danger' ? 'status-danger' : 'status-warn'}">
          ${a.text}
        </div>
      `).join('');
      if (alertHtml !== lastAlertHtml) {
        lastAlertHtml = alertHtml;
        alertList.innerHTML = alertHtml;
      }
    } else {
      badge.classList.add('is-hidden');
      const idealHtml = '<div class="text-emerald-300">Mọi thông số đều đang ở mức lý tưởng!</div>';
      if (idealHtml !== lastAlertHtml) {
        lastAlertHtml = idealHtml;
        alertList.innerHTML = idealHtml;
      }
    }

    document.getElementById('stat-temp').textContent = `${sim.temp.toFixed(1)} °C`;
    document.getElementById('stat-ph').textContent = sim.ph.toFixed(2);
    document.getElementById('stat-nh3').textContent = `${sim.nh3.toFixed(2)} mg/L`;
    document.getElementById('stat-nh3').className = `metric-cell__val t-num ${sim.nh3 >= 0.45 ? 'text-rose-400' : sim.nh3 >= 0.15 ? 'text-amber-300' : 'text-emerald-300'}`;
    document.getElementById('stat-no2').textContent = `${sim.no2.toFixed(2)} mg/L`;
    document.getElementById('stat-no2').className = `metric-cell__val t-num ${sim.no2 >= 0.45 ? 'text-rose-400' : sim.no2 >= 0.15 ? 'text-amber-300' : 'text-emerald-300'}`;
    document.getElementById('stat-no3').textContent = `${sim.no3.toFixed(1)} mg/L`;
    document.getElementById('stat-no3').className = `metric-cell__val t-num ${sim.no3 >= 55 ? 'text-rose-400' : sim.no3 >= 28 ? 'text-amber-300' : 'text-emerald-300'}`;
    document.getElementById('stat-do').textContent = `${sim.doLevel.toFixed(1)} mg/L`;
    document.getElementById('stat-algae').textContent = `${Math.round(sim.algae)}%`;
    document.getElementById('stat-salt').textContent = `${sim.salt.toFixed(1)} g/L`;

    const bacPct = Math.round(sim.bacteria);
    document.getElementById('stat-bacteria').textContent = `${bacPct}%`;
    document.getElementById('bar-bacteria').style.width = `${bacPct}%`;

    const medsRow = document.getElementById('active-meds-row');
    const medBadges = [];
    if (sim.salt > 0.2) medBadges.push(`<span class="badge-tag bg-sky-500/15 border-sky-400/30 text-sky-200 t-num">Muối ${sim.salt.toFixed(1)} g/L</span>`);
    if (sim.meds.methyleneBlue > 5) medBadges.push(`<span class="badge-tag bg-blue-500/20 border-blue-400/30 text-blue-200 t-num">Xanh Methylene ${Math.round(sim.meds.methyleneBlue)}%</span>`);
    if (sim.meds.antibiotic > 5) medBadges.push(`<span class="badge-tag bg-amber-500/15 border-amber-400/30 text-amber-200 t-num">Kháng khuẩn ${Math.round(sim.meds.antibiotic)}%</span>`);

    if (medBadges.length) {
      medsRow.innerHTML = medBadges.join('');
      medsRow.classList.remove('is-hidden');
    } else {
      medsRow.classList.add('is-hidden');
    }

    const filterClean = Math.max(0, Math.round(100 - sim.filterDirt));
    document.getElementById('filter-clean-label').textContent = `${filterClean}%`;
    const filterBar = document.getElementById('bar-filter-clean');
    filterBar.style.width = `${filterClean}%`;
    filterBar.className = `progress-fill ${filterClean < 35 ? 'bg-amber-400' : 'bg-sky-400'}`;

    const totalBioload = aliveFish.reduce((s, f) => s + f.species.bioload, 0);
    const loadPct = Math.round((totalBioload / 36) * 100);
    const bioBadge = document.getElementById('bioload-badge');
    bioBadge.textContent = `Tải lọc: ${loadPct}%`;
    bioBadge.className = `badge-tag t-num ${loadPct > 95 ? 'status-danger' : loadPct > 75 ? 'status-warn' : 'status-good'}`;

    const hBtn = document.getElementById('toggle-heater');
    if (hBtn) {
      hBtn.textContent = sim.equip.heaterOn ? 'ĐANG BẬT' : 'ĐANG TẮT';
      hBtn.className = sim.equip.heaterOn ? 'badge-tag status-good cursor-pointer' : 'badge-tag bg-white/5 border-white/15 text-slate-400 cursor-pointer';
    }
    const fBtn = document.getElementById('toggle-filter');
    if (fBtn) {
      fBtn.textContent = sim.equip.filterOn ? 'ĐANG CHẠY' : 'ĐANG TẮT';
      fBtn.className = sim.equip.filterOn ? 'badge-tag status-good cursor-pointer' : 'badge-tag status-danger cursor-pointer';
    }
    const oBtn = document.getElementById('toggle-oxygen');
    if (oBtn) {
      oBtn.textContent = sim.equip.oxygenOn ? 'ĐANG BẬT' : 'ĐANG TẮT';
      oBtn.className = sim.equip.oxygenOn ? 'badge-tag status-good cursor-pointer' : 'badge-tag bg-white/5 border-white/15 text-slate-400 cursor-pointer';
    }
    const lOn = !!sim.equip.tankLightOn && sim.equip.lightMode !== 'off';
    const lBtn = document.getElementById('toggle-tank-light');
    if (lBtn) {
      lBtn.textContent = lOn ? 'ĐANG BẬT' : 'ĐANG TẮT';
      lBtn.className = lOn ? 'badge-tag status-good cursor-pointer' : 'badge-tag bg-white/5 border-white/15 text-slate-400 cursor-pointer';
    }
    const slBtn = document.getElementById('btn-setup-tank-light');
    if (slBtn) {
      slBtn.textContent = lOn ? 'Đèn bể cá: BẬT' : 'Đèn bể cá: TẮT';
      slBtn.classList.toggle('is-active', lOn);
      slBtn.setAttribute('aria-pressed', String(lOn));
    }

    const co2Btn = document.getElementById('toggle-co2');
    if (co2Btn) {
      co2Btn.textContent = sim.equip.co2On ? 'ĐANG BẬT' : 'ĐANG TẮT';
      co2Btn.className = sim.equip.co2On ? 'badge-tag status-good cursor-pointer' : 'badge-tag bg-white/5 border-white/15 text-slate-400 cursor-pointer';
    }
    const co2El = document.getElementById('stat-co2');
    if (co2El) co2El.textContent = `${(sim.co2Level || 0).toFixed(1)} mg/L`;

    const autoDnBtn = document.getElementById('toggle-auto-daynight');
    if (autoDnBtn) {
      autoDnBtn.textContent = sim.equip.autoDayNight ? 'Chu kỳ Ngày/Đêm: BẬT' : 'Chu kỳ Ngày/Đêm: TẮT';
      autoDnBtn.classList.toggle('is-active', !!sim.equip.autoDayNight);
      autoDnBtn.setAttribute('aria-pressed', String(!!sim.equip.autoDayNight));
    }
    const rtBtn = document.getElementById('toggle-realtime-light');
    if (rtBtn) {
      rtBtn.textContent = sim.equip.realTimeLight ? 'Theo giờ thực tế: BẬT' : 'Theo giờ thực tế: TẮT';
      rtBtn.classList.toggle('is-active', !!sim.equip.realTimeLight);
      rtBtn.setAttribute('aria-pressed', String(!!sim.equip.realTimeLight));
    }
    document.querySelectorAll('[data-light-color]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.lightColor === sim.equip.lightColorMode);
    });
    const dimLabel = document.getElementById('light-dimmer-label');
    if (dimLabel) dimLabel.textContent = `${sim.equip.lightIntensity ?? 100}%`;

    const rankEl = document.getElementById('life-rank-label');
    if (rankEl && Aqua.Economy?.getRank) {
      const rk = Aqua.Economy.getRank();
      rankEl.textContent = rk.title;
      rankEl.className = `text-[11px] font-semibold ${rk.color}`;
    }

    const pfBtn = document.getElementById('toggle-pointer-follow');
    if (pfBtn) {
      pfBtn.textContent = sim.pointerFollowOn ? 'ĐANG BẬT' : 'ĐANG TẮT';
      pfBtn.className = sim.pointerFollowOn ? 'badge-tag status-good cursor-pointer' : 'badge-tag bg-white/5 border-white/15 text-slate-400 cursor-pointer';
    }
    const shBtn = document.getElementById('toggle-shadows');
    if (shBtn) {
      shBtn.textContent = sim.graphics?.shadows ? 'ĐANG BẬT' : 'ĐANG TẮT';
      shBtn.className = sim.graphics?.shadows ? 'badge-tag status-good cursor-pointer' : 'badge-tag bg-white/5 border-white/15 text-slate-400 cursor-pointer';
    }
    const lowBtn = document.getElementById('btn-gfx-low');
    const highBtn = document.getElementById('btn-gfx-high');
    if (lowBtn && highBtn) {
      lowBtn.classList.toggle('is-active', sim.graphics?.quality === 'low');
      highBtn.classList.toggle('is-active', sim.graphics?.quality !== 'low');
    }

    // Tank Statistics & Lineage Summary
    const st = sim.stats || {};
    const bornEl = document.getElementById('stat-total-born');
    const coinsEl = document.getElementById('stat-total-coins');
    const feedEl = document.getElementById('stat-total-feedings');
    if (bornEl) bornEl.textContent = st.totalBorn || 0;
    if (coinsEl) coinsEl.textContent = Math.floor(st.totalEarnedCoins || 0);
    if (feedEl) feedEl.textContent = st.totalFeedings || 0;

    const distEl = document.getElementById('stat-species-dist');
    if (distEl) {
      const spCounts = {};
      aliveFish.forEach((f) => {
        spCounts[f.species.shortName] = (spCounts[f.species.shortName] || 0) + 1;
      });
      distEl.innerHTML = Object.entries(spCounts)
        .map(([name, cnt]) => `<span class="badge-tag bg-white/5 border-white/10 text-slate-200">${name} ×${cnt}</span>`)
        .join('');
    }

    const linEl = document.getElementById('stat-lineage-list');
    if (linEl) {
      const logs = st.lineageLog || [];
      linEl.innerHTML = logs.length
        ? logs.map((entry) => `<div class="flex justify-between border-b border-white/5 pb-0.5"><span>Thế hệ ${entry.gen}: ${entry.count} ${entry.species} con</span><span class="text-slate-500">Ngày ${entry.day}</span></div>`).join('')
        : '<div class="text-slate-500">Chưa có lứa cá con nào nở.</div>';
    }
    if (Aqua.AutoCare) Aqua.AutoCare.syncUI();
    if (Aqua.Achievements) Aqua.Achievements.checkAndRender(ecoScore);

    const sleepBadge = document.getElementById('sleep-timer-badge');
    if (sleepBadge) {
      const rem = Math.ceil(sim.sleepTimerSec || 0);
      if (rem > 0) {
        const mm = String(Math.floor(rem / 60)).padStart(2, '0');
        const ss = String(rem % 60).padStart(2, '0');
        sleepBadge.textContent = `${mm}:${ss}`;
        sleepBadge.className = 'badge-tag status-good t-num';
      } else {
        sleepBadge.textContent = 'TẮT';
        sleepBadge.className = 'badge-tag bg-white/5 border-white/15 text-slate-400 t-num';
      }
      const activeMin = rem > 0 ? Math.ceil(rem / 60) : 0;
      document.querySelectorAll('[data-sleep-min]').forEach((b) => {
        const m = Number(b.dataset.sleepMin || 0);
        b.classList.toggle('is-active', activeMin === 0 ? m === 0 : (rem > 0 && m === 30 && activeMin <= 30 && activeMin > 15) || Math.abs(activeMin - m) <= 1);
      });
    }

    updateDiagnosisBox();
    syncFishRosterUI();
    if (sim.followedFish) updateFishProfileCard();
    Aqua.Charts.drawTelemetryChart();
  }

  Aqua.PanelUI = {
    applyLightMode,
    computeEcoScoreAndAlerts,
    updateDiagnosisBox,
    syncFishRosterUI,
    updateFishProfileCard,
    syncAllUI
  };
})(window.Aqua = window.Aqua || {});
