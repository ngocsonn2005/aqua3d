/**
 * Lifecycle simulation: courtship, egg laying, fungal decay in poor water,
 * fry hatching, growth to adulthood, and localStorage persistence.
 */
(function (Aqua) {
  'use strict';

  const STORAGE_KEY_PREFIX = 'aquaProV2_slot_';
  const ACTIVE_SLOT_KEY = 'aquaProV2_active_slot';
  const LEGACY_KEY = 'aquaProV2';
  let eggGeo = null;

  function getSlotKey(slotNum = Aqua.State.sim.currentSaveSlot || 1) {
    return `${STORAGE_KEY_PREFIX}${slotNum}`;
  }

  const life = {
    eggs: [],
    pending: [],
    cool: {},
    gen: 1,
    t: 0,
    ui: 0,
    save: 0
  };
  window.__life = life;

  const isAdult = (f) => !f.dead && (!f.fry || f.growth >= 1);
  const canBreed = (f) =>
    isAdult(f) &&
    f.hp > 70 &&
    f.stress < 35 &&
    f.hunger < 55 &&
    f.disease === 'healthy' &&
    !['thrashing', 'lethargic', 'gasping'].includes(f.behavior);

  const isWaterOk = () => {
    const { sim } = Aqua.State;
    return sim.temp > 22 && sim.temp < 30 && sim.nh3 < 0.5 && sim.doLevel > 5;
  };

  function pairFor(speciesId) {
    const { fishes } = Aqua.State.runtime;
    const candidates = fishes.filter((f) => f.species.id === speciesId && canBreed(f));
    return candidates.length >= 2
      ? [candidates[0], candidates[1 + Math.floor(Math.random() * (candidates.length - 1))]]
      : null;
  }

  function startCourtship(pair) {
    const { TANK } = Aqua.Config;
    const { addLog } = Aqua.State;
    const { clamp, randRange, showToast } = Aqua.Utils;
    const [a, b] = pair;

    const x = clamp((a.position.x + b.position.x) / 2, -TANK.W / 2 + 3, TANK.W / 2 - 3);
    const z = clamp((a.position.z + b.position.z) / 2, -TANK.D / 2 + 2, TANK.D / 2 - 2);
    const y = TANK.SAND_Y + Aqua.SceneBuilder.getSandHeight(x, z) + 0.1;

    pair.forEach((f) => {
      f.forcedBehavior = 'slow';
      f.forcedTimer = 7;
      f.wanderTarget.set(x + randRange(-0.6, 0.6), y + 1.1, z + randRange(-0.6, 0.6));
    });

    life.pending.push({ t: 7, sp: a.species, x, y, z });
    life.cool[a.species.id] = 45;
    showToast(`${a.nickname} và ${b.nickname} đang ve vãn nhau…`);
    addLog(`${a.species.shortName}: cặp đôi bắt đầu ve vãn, chuẩn bị đẻ trứng.`, 'good');
  }

  function layEggs(pending) {
    const { runtime, addLog } = Aqua.State;
    const { randRange, showToast } = Aqua.Utils;
    if (!eggGeo) eggGeo = new THREE.SphereGeometry(0.07, 10, 8);

    const g = new THREE.Group();
    const n = Math.floor(randRange(6, 11));
    const col = new THREE.Color(pending.sp.glowColor || 0xffe0a0).lerp(new THREE.Color(0xffeed0), 0.6);
    const m = new THREE.MeshPhysicalMaterial({
      color: col,
      transparent: true,
      opacity: 0.8,
      roughness: 0.15,
      clearcoat: 1,
      emissive: col,
      emissiveIntensity: 0.25
    });

    for (let i = 0; i < n; i++) {
      const e = new THREE.Mesh(eggGeo, m);
      e.position.set(randRange(-0.35, 0.35), randRange(0, 0.12), randRange(-0.35, 0.35));
      e.scale.setScalar(randRange(0.8, 1.2));
      g.add(e);
    }
    g.position.set(pending.x, pending.y, pending.z);
    runtime.scene.add(g);

    life.eggs.push({ g, m, sp: pending.sp, t: 0, hatch: randRange(18, 26), n, fungus: 0 });
    showToast(`Cá ${pending.sp.shortName} vừa đẻ ${n} trứng!`);
    addLog(`Đẻ ${n} trứng ${pending.sp.shortName}. Giữ nước sạch (NH₃ < 0.5) để trứng nở.`, 'good');
  }

  function hatch(egg) {
    const { sim, runtime, addLog } = Aqua.State;
    const { randRange, showToast } = Aqua.Utils;
    const k = Math.max(1, Math.round(egg.n / 3));

    for (let i = 0; i < k; i++) {
      if (runtime.fishes.length >= 26) break;
      const f = Aqua.FishBehavior.spawnFish(egg.sp, false);
      f.position.set(
        egg.g.position.x + randRange(-0.3, 0.3),
        egg.g.position.y + 0.3,
        egg.g.position.z + randRange(-0.3, 0.3)
      );
      f.fry = true;
      f.growth = 0.28;
      f.baseScale = f.group.scale.x;
      f.fullSpeed = f.baseSpeed;
      f.nickname = `${egg.sp.shortName} con #${f.uid}`;
      f.group.scale.setScalar(f.baseScale * f.growth);
    }

    life.gen++;
    sim.stats.totalBorn = (sim.stats.totalBorn || 0) + k;
    sim.stats.lineageLog = sim.stats.lineageLog || [];
    sim.stats.lineageLog.unshift({ gen: life.gen, species: egg.sp.shortName, count: k, day: sim.day });
    if (sim.stats.lineageLog.length > 15) sim.stats.lineageLog.pop();
    Aqua.PanelUI.syncFishRosterUI();
    showToast(`${k} cá con ${egg.sp.shortName} đã nở!`);
    addLog(`${k} cá con ${egg.sp.shortName} nở thành công — chúng sẽ lớn dần theo thời gian.`, 'good');
  }

  function syncLifeCardUI() {
    const { fishes } = Aqua.State.runtime;
    const eggEl = document.getElementById('lf-egg');
    const fryEl = document.getElementById('lf-fry');
    const adultEl = document.getElementById('lf-adult');
    const genEl = document.getElementById('lf-gen');
    if (!eggEl) return;

    eggEl.textContent = life.eggs.reduce((a, e) => a + e.n, 0);
    fryEl.textContent = fishes.filter((f) => f.fry && !f.dead).length;
    adultEl.textContent = fishes.filter(isAdult).length;
    genEl.textContent = life.gen;
  }

  function step(dt) {
    const { sim, runtime, addLog } = Aqua.State;
    const s = dt * sim.speed;
    life.t += s;

    for (const id in life.cool) {
      life.cool[id] = Math.max(0, life.cool[id] - s);
    }

    if (life.t > 4) {
      life.t = 0;
      if (isWaterOk() && runtime.fishes.length < 24) {
        const ids = [...new Set(runtime.fishes.map((f) => f.species.id))];
        for (const id of ids) {
          if (!life.cool[id] && Math.random() < 0.07) {
            const p = pairFor(id);
            if (p) {
              startCourtship(p);
              break;
            }
          }
        }
      }
    }

    for (let i = life.pending.length - 1; i >= 0; i--) {
      const p = life.pending[i];
      p.t -= s;
      if (p.t <= 0) {
        life.pending.splice(i, 1);
        layEggs(p);
      }
    }

    for (let i = life.eggs.length - 1; i >= 0; i--) {
      const e = life.eggs[i];
      e.t += s;
      e.g.children.forEach((c, j) => {
        c.scale.setScalar(1 + 0.06 * Math.sin(e.t * 3 + j) * Math.min(1, e.t / 8));
      });
      if (sim.nh3 > 0.5 || !isWaterOk()) {
        e.fungus += s / 12;
        e.m.color.lerp(new THREE.Color(0xe8e8e8), Math.min(1, s * 0.2));
        e.m.emissiveIntensity = 0.02;
      }
      if (e.fungus >= 1) {
        runtime.scene.remove(e.g);
        life.eggs.splice(i, 1);
        addLog('Trứng bị nấm do nước xấu và đã hỏng.', 'danger');
        continue;
      }
      if (e.t > e.hatch) {
        runtime.scene.remove(e.g);
        life.eggs.splice(i, 1);
        hatch(e);
      }
    }

    for (const f of runtime.fishes) {
      if (f.fry && !f.dead) {
        f.growth = Math.min(1, f.growth + (s / 90) * (f.hunger < 70 ? 1 : 0.3));
        f.group.scale.setScalar(f.baseScale * f.growth);
        f.baseSpeed = f.fullSpeed * (0.65 + 0.35 * f.growth);
        if (f.growth >= 1) {
          f.fry = false;
          f.nickname = f.nickname.replace(' con', '');
          addLog(`${f.nickname} đã trưởng thành.`, 'good');
          Aqua.PanelUI.syncFishRosterUI();
        }
      }
    }

    life.ui += dt;
    if (life.ui > 0.5) {
      life.ui = 0;
      syncLifeCardUI();
    }

    life.save += dt;
    if (life.save > 25) {
      life.save = 0;
      save(true);
    }
  }

  function triggerManualBreed() {
    const { fishes } = Aqua.State.runtime;
    const { showToast } = Aqua.Utils;
    const ids = [...new Set(fishes.map((f) => f.species.id))].filter((id) => pairFor(id));
    if (!ids.length) {
      showToast('Cần ít nhất 2 cá trưởng thành khỏe mạnh cùng loài.');
      return;
    }
    if (!isWaterOk()) {
      showToast('Nước chưa đủ tốt để sinh sản (nhiệt độ, NH₃, O₂).');
      return;
    }
    startCourtship(pairFor(ids[Math.floor(Math.random() * ids.length)]));
  }

  function buildSavePayload() {
    const { sim, runtime } = Aqua.State;
    return {
      eco: Aqua.Economy.dump(),
      gen: life.gen,
      stats: sim.stats,
      achievements: sim.achievements || [],
      completedChallenges: Aqua.Challenges ? Array.from(Aqua.Challenges.state.completed) : [],
      setup: Aqua.Aquascape ? Aqua.Aquascape.exportConfig() : null,
      sandHeights: runtime.sandHeights ? Array.from(runtime.sandHeights, (v) => Math.round(v * 1000) / 1000) : null,
      crew: Aqua.CleanupCrew ? Aqua.CleanupCrew.exportCrew() : [],
      equipExtra: {
        co2On: sim.equip.co2On,
        autoDayNight: sim.equip.autoDayNight,
        realTimeLight: !!sim.equip.realTimeLight,
        tankLightOn: !!sim.equip.tankLightOn,
        lightMode: sim.equip.lightMode,
        lightColorMode: sim.equip.lightColorMode,
        lightCustomColor: sim.equip.lightCustomColor,
        lightIntensity: sim.equip.lightIntensity
      },
      graphics: { ...sim.graphics },
      sim: Object.fromEntries(
        ['temp', 'ph', 'nh3', 'no2', 'no3', 'doLevel', 'algae', 'filterDirt', 'bacteria', 'salt', 'co2Level', 'simMinutes', 'day', 'autoMaintain']
          .map((k) => [k, sim[k]])
      ),
      fish: runtime.fishes.map((f) => ({
        id: f.species.id,
        n: f.nickname,
        fav: !!f.favorite,
        hp: f.hp,
        hu: f.hunger,
        st: f.stress,
        dis: f.disease,
        dead: f.dead,
        fry: !!f.fry,
        gr: f.growth || 1
      }))
    };
  }

  function applyLoadedPayload(data, label = 'hồ cá đã lưu', quiet = false) {
    const { sim, runtime } = Aqua.State;
    const { SPECIES_CONFIG } = Aqua.Species;
    const { showToast } = Aqua.Utils;

    runtime.fishes.slice().forEach((f) => Aqua.FishBehavior.removeFishByUid(f.uid));
    life.eggs.forEach((e) => runtime.scene.remove(e.g));
    life.eggs = [];
    life.pending = [];

    Object.assign(sim, data.sim);
    if (data.stats) sim.stats = data.stats;
    if (Array.isArray(data.achievements)) sim.achievements = data.achievements.slice();
    if (Array.isArray(data.completedChallenges) && Aqua.Challenges) {
      data.completedChallenges.forEach((id) => Aqua.Challenges.state.completed.add(id));
    }
    if (data.equipExtra) Object.assign(sim.equip, data.equipExtra);
    if (data.graphics && runtime.renderer) {
      Object.assign(sim.graphics, data.graphics);
      runtime.renderer.shadowMap.enabled = !!sim.graphics.shadows;
      if (runtime.sunLight) runtime.sunLight.castShadow = !!sim.graphics.shadows;
      runtime.renderer.shadowMap.needsUpdate = true;
      runtime.renderer.setPixelRatio(
        sim.graphics.quality === 'low' ? (Aqua.State.isMobileDevice ? 1.15 : 1) : Math.min(window.devicePixelRatio || 1, 2)
      );
      runtime.renderer.setSize(window.innerWidth, window.innerHeight);
    }
    if (data.eco) Aqua.Economy.restore(data.eco);
    if (data.setup && Aqua.Aquascape) Aqua.Aquascape.importConfig(data.setup);
    if (data.sandHeights && Aqua.SceneBuilder.importSandHeights) Aqua.SceneBuilder.importSandHeights(data.sandHeights);
    if (data.crew && Aqua.CleanupCrew) Aqua.CleanupCrew.importCrew(data.crew);
    life.gen = data.gen || 1;

    data.fish.forEach((r) => {
      const sp = SPECIES_CONFIG[r.id];
      if (!sp) return;
      const f = Aqua.FishBehavior.spawnFish(sp, false);
      f.nickname = r.n;
      f.favorite = !!r.fav;
      f.hp = r.hp;
      f.hunger = r.hu;
      f.stress = r.st;
      f.disease = r.dis;
      if (r.fry) {
        f.fry = true;
        f.growth = r.gr;
        f.baseScale = f.group.scale.x;
        f.fullSpeed = f.baseSpeed;
        f.group.scale.setScalar(f.baseScale * f.growth);
      }
      if (r.dead) Aqua.FishBehavior.triggerFishAction(f, 'dead');
    });

    if (Aqua.PanelUI?.applyLightMode) {
      Aqua.PanelUI.applyLightMode(sim.equip.lightMode || 'day', false);
    }
    syncLifeCardUI();
    Aqua.PanelUI.syncFishRosterUI();
    Aqua.PanelUI.syncAllUI();
    if (!quiet) showToast(`Đã tải lại ${label}!`);
  }

  function save(quiet = false) {
    const { sim } = Aqua.State;
    const { showToast } = Aqua.Utils;
    const slot = sim.currentSaveSlot || 1;
    try {
      const payload = buildSavePayload();
      localStorage.setItem(getSlotKey(slot), JSON.stringify(payload));
      localStorage.setItem(ACTIVE_SLOT_KEY, String(slot));
      if (!quiet) showToast(`Đã lưu trạng thái vào Hồ #${slot}!`);
    } catch (e) {
      if (!quiet) showToast('Không lưu được (trình duyệt chặn bộ nhớ cục bộ).');
    }
  }

  function readSlotData(slot) {
    try {
      const raw = localStorage.getItem(getSlotKey(slot)) || (slot === 1 ? localStorage.getItem(LEGACY_KEY) : null);
      const parsed = raw ? JSON.parse(raw) : null;
      return parsed && Array.isArray(parsed.fish) ? parsed : null;
    } catch {
      return null;
    }
  }

  function load() {
    const { sim } = Aqua.State;
    const { showToast } = Aqua.Utils;
    const slot = sim.currentSaveSlot || 1;
    const data = readSlotData(slot);

    if (!data) {
      showToast(`Hồ #${slot} chưa có dữ liệu lưu.`);
      return;
    }
    applyLoadedPayload(data, `Hồ #${slot}`);
  }

  function loadStartupSlot() {
    let slot = 1;
    try {
      const savedSlot = Number(localStorage.getItem(ACTIVE_SLOT_KEY));
      if (savedSlot >= 1 && savedSlot <= 3) slot = savedSlot;
    } catch {}
    Aqua.State.sim.currentSaveSlot = slot;
    document.querySelectorAll('[data-save-slot]').forEach((b) => {
      b.classList.toggle('is-active', Number(b.dataset.saveSlot) === slot);
    });
    const data = readSlotData(slot);
    if (data) {
      applyLoadedPayload(data, `Hồ #${slot}`, true);
      Aqua.State.addLog(`Đã tự động khôi phục dữ liệu Hồ #${slot}.`, 'good');
      return true;
    }
    return false;
  }

  function resetCurrentSlot() {
    const slot = Aqua.State.sim.currentSaveSlot || 1;
    try {
      localStorage.removeItem(getSlotKey(slot));
      if (slot === 1) localStorage.removeItem(LEGACY_KEY);
    } catch {}
    Aqua.Utils.showToast(`Đã xóa dữ liệu lưu Hồ #${slot}. Đang tải lại bể gốc...`);
    setTimeout(() => location.reload(), 450);
  }

  function setSaveSlot(slotNum) {
    Aqua.State.sim.currentSaveSlot = slotNum;
    try { localStorage.setItem(ACTIVE_SLOT_KEY, String(slotNum)); } catch {}
    document.querySelectorAll('[data-save-slot]').forEach((b) => {
      b.classList.toggle('is-active', Number(b.dataset.saveSlot) === slotNum);
    });
    Aqua.Utils.showToast(`Đang chọn Slot Hồ #${slotNum}`);
  }

  function exportJSON() {
    const payload = buildSavePayload();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aquarium-pro-3d-slot${Aqua.State.sim.currentSaveSlot || 1}.json`;
    a.click();
    URL.revokeObjectURL(url);
    Aqua.Utils.showToast('Đã xuất file bố cục & hồ cá (.json)!');
  }

  function importJSON(jsonText) {
    try {
      const data = JSON.parse(jsonText);
      if (!data || !Array.isArray(data.fish)) {
        Aqua.Utils.showToast('File JSON không hợp lệ.');
        return false;
      }
      applyLoadedPayload(data, 'bố cục JSON');
      return true;
    } catch (e) {
      Aqua.Utils.showToast('Không thể đọc file JSON này.');
      return false;
    }
  }

  function encodeUtf8Base64(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function decodeUtf8Base64(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function exportShareCode() {
    const payload = buildSavePayload();
    return `AQUA3D:${encodeUtf8Base64(JSON.stringify(payload))}`;
  }

  function importShareCode(rawText) {
    const trimmed = String(rawText || '').trim();
    if (!trimmed) {
      Aqua.Utils.showToast('Vui lòng dán mã chia sẻ bể cá.');
      return false;
    }
    try {
      const jsonStr = trimmed.startsWith('AQUA3D:')
        ? decodeUtf8Base64(trimmed.slice(7).trim())
        : trimmed;
      const data = JSON.parse(jsonStr);
      if (!data || !Array.isArray(data.fish)) {
        Aqua.Utils.showToast('Mã chia sẻ bể không hợp lệ.');
        return false;
      }
      applyLoadedPayload(data, 'mã chia sẻ bể');
      return true;
    } catch (e) {
      Aqua.Utils.showToast('Mã bể không đúng định dạng.');
      return false;
    }
  }

  Aqua.LifeCycle = {
    life,
    step,
    triggerManualBreed,
    save,
    load,
    loadStartupSlot,
    resetCurrentSlot,
    setSaveSlot,
    buildSavePayload,
    applyLoadedPayload,
    exportJSON,
    importJSON,
    exportShareCode,
    importShareCode,
    syncLifeCardUI,
    isWaterOk
  };
})(window.Aqua = window.Aqua || {});
