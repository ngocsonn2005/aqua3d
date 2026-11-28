/**
 * Real-time biochemical ecosystem simulation (Nitrogen cycle, temp, DO, pH,
 * algae, diseases), visual water feedback, feeding, environment animation,
 * and smooth camera tracking.
 */
(function (Aqua) {
  'use strict';

  let foodGeo = null;
  const foodMats = {};

  function ensureFoodAssets() {
    if (!foodGeo) {
      foodGeo = new THREE.SphereGeometry(0.105, 8, 8);
      foodMats.floating = new THREE.MeshStandardMaterial({ color: 0xd97706, emissive: 0x78350f, emissiveIntensity: 0.3, roughness: 0.7 });
      foodMats.sinking = new THREE.MeshStandardMaterial({ color: 0x15803d, emissive: 0x064e3b, emissiveIntensity: 0.25, roughness: 0.8 });
      foodMats.artemia = new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xbe123c, emissiveIntensity: 0.45, roughness: 0.4 });
    }
  }

  function recordTelemetrySample() {
    const { sim } = Aqua.State;
    sim.history.temp.push(sim.temp);
    sim.history.nh3.push(sim.nh3);
    sim.history.no3.push(sim.no3);
    if (sim.history.temp.length > 50) {
      sim.history.temp.shift();
      sim.history.nh3.shift();
      sim.history.no3.shift();
    }
  }

  function syncAutoLightCycle() {
    const { sim } = Aqua.State;
    if (!Aqua.PanelUI || (!sim.equip.realTimeLight && !sim.equip.autoDayNight)) return;
    const hr = sim.equip.realTimeLight
      ? (new Date().getHours() + new Date().getMinutes() / 60)
      : (sim.simMinutes / 60);
    const desiredLight = (hr >= 6 && hr < 17) ? 'day' : (hr >= 17 && hr < 19) ? 'sunset' : 'night';
    if (sim.equip.lightMode !== desiredLight) {
      sim.equip.tankLightOn = true;
      Aqua.PanelUI.applyLightMode(desiredLight, false);
    }
  }

  function updateEcosystemSimulation(realDt) {
    const { TANK } = Aqua.Config;
    const { sim, runtime, addLog } = Aqua.State;
    if (sim.equip.realTimeLight) syncAutoLightCycle();
    if (sim.speed === 0) return;

    const simDt = realDt * sim.speed * 0.25;
    sim.simMinutes += realDt * sim.speed * 2.5;
    if (sim.simMinutes >= 24 * 60) {
      sim.simMinutes -= 24 * 60;
      sim.day += 1;
    }

    syncAutoLightCycle();

    const aliveFishes = runtime.fishes.filter((f) => !f.dead);
    const deadCount = runtime.fishes.length - aliveFishes.length;
    const totalBioload = aliveFishes.reduce((sum, f) => sum + f.species.bioload, 0);

    // 1. Water temperature & automatic heater
    const heatLoss = (sim.temp - TANK.ROOM_TEMP) * 0.045 * simDt;
    sim.temp -= heatLoss;
    if (sim.equip.heaterOn && sim.temp < sim.equip.targetTemp - 0.15) {
      sim.equip.heaterActive = true;
      sim.temp += 0.28 * simDt;
    } else {
      sim.equip.heaterActive = false;
    }
    sim.temp = Math.max(18.0, Math.min(34.0, sim.temp));

    // 2. Dissolved Oxygen (DO)
    const targetDO = (sim.equip.oxygenOn ? 8.3 : 4.4)
      + (sim.equip.filterOn ? 0.7 : 0)
      - (sim.temp - 24) * 0.12
      - totalBioload * 0.045
      - (sim.algae / 100) * 0.8;
    sim.doLevel += (Math.max(2.0, Math.min(9.5, targetDO)) - sim.doLevel) * Math.min(1, 0.25 * simDt);

    // 3. Organic waste -> NH3 -> NO2 -> NO3 (Nitrogen Cycle)
    const uneatenFood = runtime.foodPellets.filter((p) => !p.eaten && p.life < 16).length;
    const wasteInput = (totalBioload * 0.0085 + uneatenFood * 0.014 + deadCount * 0.065) * simDt;
    sim.nh3 += wasteInput;

    if (sim.equip.filterOn) {
      sim.filterDirt = Math.min(100, sim.filterDirt + (totalBioload * 0.12 + uneatenFood * 0.2) * simDt);
    }

    const filterEfficiency = sim.equip.filterOn ? Math.max(0.28, 1.15 - (sim.filterDirt / 135)) : 0.08;
    const bacteriaPower = (sim.bacteria / 100) * filterEfficiency * (sim.doLevel > 4.5 ? 1.0 : 0.45);

    const nh3Converted = Math.min(sim.nh3, (0.065 + bacteriaPower * 0.42) * simDt);
    sim.nh3 = Math.max(0, sim.nh3 - nh3Converted);
    sim.no2 += nh3Converted * 0.85;

    const no2Converted = Math.min(sim.no2, (0.06 + bacteriaPower * 0.40) * simDt);
    sim.no2 = Math.max(0, sim.no2 - no2Converted);
    sim.no3 = Math.min(120, sim.no3 + no2Converted * 0.95);

    // Aquatic Plant Photosynthesis + CO2 Injection (absorbs NO3 & produces O2 pearling)
    const plantCount = runtime.propItems
      ? runtime.propItems.filter((p) => p.type === 'seaweed_cluster' || p.type === 'moss_cushion').length
      : 0;
    const lampActive = !!sim.equip.tankLightOn && sim.equip.lightMode !== 'off';
    const targetCo2 = sim.equip.co2On ? 22.0 : 4.5;
    sim.co2Level += (targetCo2 - sim.co2Level) * Math.min(1, 0.3 * simDt);
    if (lampActive && plantCount > 0) {
      const photoPower = (sim.equip.co2On ? 0.036 : 0.012) * (sim.equip.lightIntensity / 100);
      sim.no3 = Math.max(0, sim.no3 - plantCount * photoPower * simDt);
      sim.doLevel = Math.min(9.5, sim.doLevel + Math.min(0.4, plantCount * 0.018) * simDt);
    }

    const targetBac = sim.equip.filterOn ? (96 - sim.filterDirt * 0.35 - (sim.meds.antibiotic > 30 ? 18 : 0)) : 35;
    sim.bacteria += (Math.max(15, targetBac) - sim.bacteria) * Math.min(1, 0.08 * simDt);

    // 4. pH drift
    const phDrift = (-sim.no3 * 0.00045 - totalBioload * 0.0005 + (sim.equip.oxygenOn ? 0.003 : -0.003)) * simDt;
    sim.ph = Math.max(5.6, Math.min(8.6, sim.ph + phDrift));

    // 5. Algae growth
    const lightFactor = sim.equip.lightMode === 'day' ? 1.0 : sim.equip.lightMode === 'sunset' ? 0.6 : 0.1;
    const algaeGrowth = (lightFactor * 0.16 + (sim.no3 / 40) * 0.18 + uneatenFood * 0.08) * simDt;
    sim.algae = Math.min(100, Math.max(0, sim.algae + algaeGrowth));

    // 6. Medication decay
    sim.meds.methyleneBlue = Math.max(0, sim.meds.methyleneBlue - 0.85 * simDt);
    sim.meds.antibiotic = Math.max(0, sim.meds.antibiotic - 0.85 * simDt);

    // 7. Individual fish vitals, stress & diseases
    for (let i = 0; i < runtime.fishes.length; i++) {
      const f = runtime.fishes[i];
      if (f.dead) continue;

      f.hunger = Math.min(100, f.hunger + 0.55 * simDt);

      let envStress = 0;
      if (sim.temp < 23.0 || sim.temp > 30.8) envStress += 14;
      if (sim.nh3 > 0.15) envStress += sim.nh3 * 42;
      if (sim.no2 > 0.15) envStress += sim.no2 * 38;
      if (sim.no3 > 35) envStress += (sim.no3 - 35) * 0.45;
      if (sim.doLevel < 5.5) envStress += (5.5 - sim.doLevel) * 10;
      if (sim.ph < 6.5 || sim.ph > 7.9) envStress += 12;
      if (f.hunger > 78) envStress += 10;

      const targetStress = Math.min(100, Math.max(3, envStress - sim.salt * 3.5));
      f.stress += (targetStress - f.stress) * Math.min(1, 0.35 * simDt);

      if (f.disease === 'healthy') {
        if (sim.temp < 23.2 && f.stress > 28 && Math.random() < 0.045 * simDt) {
          f.disease = 'ich';
          addLog(`Phát hiện ${f.nickname} nhiễm Bệnh Đốm Trắng (Ich) do nước lạnh!`, 'danger');
        } else if ((sim.nh3 > 0.35 || sim.no3 > 45) && f.stress > 32 && Math.random() < 0.04 * simDt) {
          f.disease = 'finrot';
          addLog(`Phát hiện ${f.nickname} bị Bệnh Thối Vây do nước nhiễm độc!`, 'danger');
        }
      }

      if (f.disease === 'ich') {
        const ichCured = (sim.temp >= 28.5 && sim.salt >= 1.8) || sim.meds.methyleneBlue >= 35;
        if (ichCured) {
          f.hp += 2.2 * simDt;
          if (f.hp >= 94) {
            f.disease = 'healthy';
            addLog(`${f.nickname} đã khỏi hoàn toàn Bệnh Đốm Trắng!`, 'good');
          }
        } else {
          f.hp -= 1.8 * simDt;
        }
      } else if (f.disease === 'finrot') {
        const rotCured = (sim.nh3 < 0.15 && sim.no3 < 28) && (sim.meds.antibiotic >= 30 || sim.salt >= 1.5);
        if (rotCured) {
          f.hp += 2.2 * simDt;
          if (f.hp >= 94) {
            f.disease = 'healthy';
            addLog(`${f.nickname} đã phục hồi vây và khỏi Bệnh Thối Vây!`, 'good');
          }
        } else {
          f.hp -= 1.6 * simDt;
        }
      } else {
        if (sim.nh3 > 0.5 || sim.doLevel < 3.6 || sim.temp < 20.5) {
          f.hp -= 2.4 * simDt;
        } else if (f.stress < 25 && f.hunger < 70) {
          f.hp += 1.4 * simDt;
        }
      }

      f.hp = Math.max(0, Math.min(100, f.hp));
      if (f.hp <= 0 && !f.dead) {
        f.dead = true;
        f.behavior = 'dead';
        addLog(`${f.nickname} đã chết do suy kiệt sức khỏe! Hãy vớt ra ngay.`, 'danger');
      }
    }

    sim.historyTimer += realDt * sim.speed;
    if (sim.historyTimer >= 3.0) {
      sim.historyTimer = 0;
      recordTelemetrySample();
    }
  }

  function updateVisualWaterFeedback(elapsed) {
    const { THEMES } = Aqua.Config;
    const { sim, runtime } = Aqua.State;
    const theme = THEMES[sim.equip.lightMode];

    const algaeFactor = Math.min(1, sim.algae / 100);
    const dirtyFactor = Math.min(1, (sim.nh3 * 0.55 + sim.filterDirt / 140));
    const methFactor = Math.min(1, sim.meds.methyleneBlue / 100);

    const targetFog = new THREE.Color(theme.fogColor);
    targetFog.lerp(new THREE.Color(0x285a2c), algaeFactor * 0.62);
    targetFog.lerp(new THREE.Color(0x4c4a26), dirtyFactor * 0.35);
    targetFog.lerp(new THREE.Color(0x0a38b8), methFactor * 0.65);
    runtime.scene.fog.color.copy(targetFog);
    runtime.scene.fog.density = theme.fogDensity + algaeFactor * 0.014 + dirtyFactor * 0.008;

    const targetWater = new THREE.Color(theme.waterColor);
    targetWater.lerp(new THREE.Color(0x4d9c42), algaeFactor * 0.58);
    targetWater.lerp(new THREE.Color(0x1d4ed8), methFactor * 0.62);
    runtime.waterMesh.material.color.copy(targetWater);

    const glassAlgaeOp = Math.max(0, (sim.algae - 12) / 100) * 0.72;
    runtime.algaeGlassMeshes.forEach((m) => { m.material.opacity = glassAlgaeOp; });

    if (runtime.wastePoints) {
      runtime.wastePoints.material.opacity = Math.min(0.68, dirtyFactor * 0.6 + algaeFactor * 0.25);
    }

    if (runtime.heaterLedMat && runtime.heaterCoilMat) {
      if (!sim.equip.heaterOn) {
        runtime.heaterLedMat.color.setHex(0x334155);
        runtime.heaterCoilMat.emissiveIntensity = 0.0;
      } else if (sim.equip.heaterActive) {
        runtime.heaterLedMat.color.setHex(0xff3333);
        runtime.heaterCoilMat.emissiveIntensity = 1.15 + Math.sin(elapsed * 6) * 0.25;
      } else {
        runtime.heaterLedMat.color.setHex(0x22c55e);
        runtime.heaterCoilMat.emissiveIntensity = 0.08;
      }
    }

    if (runtime.filterLedMat && runtime.filterStreamMesh) {
      runtime.filterStreamMesh.visible = sim.equip.filterOn;
      if (!sim.equip.filterOn) {
        runtime.filterLedMat.color.setHex(0x334155);
      } else if (sim.filterDirt > 70) {
        runtime.filterLedMat.color.setHex(0xf59e0b);
      } else {
        runtime.filterLedMat.color.setHex(0x22d3ee);
      }
      if (sim.equip.filterOn) {
        runtime.filterStreamMesh.material.opacity = 0.12 + Math.sin(elapsed * 8) * 0.04;
      }
    }
  }

  function spawnWaterRipple(x, z) {
    const { TANK } = Aqua.Config;
    const { runtime } = Aqua.State;
    const ringGeo = new THREE.RingGeometry(0.12, 0.22, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const ring = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color: 0xe0f7ff, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false })
    );
    ring.position.set(x, TANK.WATER_Y + 0.04, z);
    runtime.scene.add(ring);
    runtime.waterRipples.push({ mesh: ring, age: 0 });
  }

  function dropFoodAt(x, z, count = 4, typeOverride = null) {
    const { TANK } = Aqua.Config;
    const { sim, runtime } = Aqua.State;
    ensureFoodAssets();
    if (Aqua.Audio) Aqua.Audio.playSplash();
    sim.stats.totalFeedings = (sim.stats.totalFeedings || 0) + 1;

    const foodType = typeOverride || sim.foodType || 'floating';
    const mat = foodMats[foodType] || foodMats.floating;
    const cx = Math.max(-TANK.W / 2 + 1.5, Math.min(TANK.W / 2 - 1.5, x));
    const cz = Math.max(-TANK.D / 2 + 1.5, Math.min(TANK.D / 2 - 1.5, z));
    spawnWaterRipple(cx, cz);

    const sinkSpeedBase = foodType === 'sinking' ? 1.85 : foodType === 'artemia' ? 0.42 : 0.16;

    for (let i = 0; i < count; i++) {
      if (runtime.foodPellets.length > 45) runtime.scene.remove(runtime.foodPellets.shift().mesh);
      const pellet = new THREE.Mesh(foodGeo, mat);
      pellet.position.set(cx + (Math.random() - 0.5) * 1.4, TANK.WATER_Y - 0.1 - Math.random() * 0.3, cz + (Math.random() - 0.5) * 1.4);
      runtime.scene.add(pellet);
      runtime.foodPellets.push({
        mesh: pellet,
        foodType,
        sinkSpeed: sinkSpeedBase + Math.random() * 0.25,
        driftPhase: Math.random() * Math.PI * 2,
        eaten: false,
        life: 26
      });
    }
  }

  function updateFoodAndRipples(dt, elapsed) {
    const { TANK } = Aqua.Config;
    const { runtime } = Aqua.State;
    const getSandHeight = Aqua.SceneBuilder.getSandHeight;

    for (let i = runtime.foodPellets.length - 1; i >= 0; i--) {
      const p = runtime.foodPellets[i];
      if (p.eaten) continue;
      p.life -= dt;
      const floorY = TANK.SAND_Y + getSandHeight(p.mesh.position.x, p.mesh.position.z) + 0.14;
      if (p.mesh.position.y > floorY) {
        p.mesh.position.y -= p.sinkSpeed * dt;
        const wiggle = p.foodType === 'artemia' ? 0.55 : 0.18;
        const freq = p.foodType === 'artemia' ? 8.5 : 2.2;
        p.mesh.position.x += Math.sin(elapsed * freq + p.driftPhase) * wiggle * dt;
        p.mesh.position.z += Math.cos(elapsed * freq * 0.9 + p.driftPhase) * wiggle * dt;
      }
      if (p.life <= 0) {
        runtime.scene.remove(p.mesh);
        runtime.foodPellets.splice(i, 1);
      }
    }

    for (let i = runtime.waterRipples.length - 1; i >= 0; i--) {
      const r = runtime.waterRipples[i];
      r.age += dt;
      const s = 1 + r.age * 7.5;
      r.mesh.scale.set(s, 1, s);
      r.mesh.material.opacity = Math.max(0, 0.75 - r.age * 0.85);
      if (r.age >= 0.9) {
        runtime.scene.remove(r.mesh);
        r.mesh.geometry.dispose();
        r.mesh.material.dispose();
        runtime.waterRipples.splice(i, 1);
      }
    }
  }

  const _bubbleDummy = new THREE.Object3D();
  const _pearlWorldPos = new THREE.Vector3();
  let envVertexTimer = 0;
  let normalStepFlip = false;

  function updateEnvironment(dt, elapsed) {
    const { TANK } = Aqua.Config;
    const { sim, runtime } = Aqua.State;
    const lowQuality = sim.graphics?.quality === 'low';

    envVertexTimer += dt;
    const runVertexUpdate = !lowQuality || envVertexTimer >= 0.04;
    if (runVertexUpdate) {
      envVertexTimer = 0;
      const wPos = runtime.waterMesh.geometry.attributes.position;
      const ax = runtime.airStonePos ? runtime.airStonePos.x : -9.4;
      const az = runtime.airStonePos ? runtime.airStonePos.z : -3.2;

      for (let i = 0; i < wPos.count; i++) {
        const x = wPos.getX(i), z = wPos.getZ(i);
        const w1 = Math.sin(x * 0.42 + elapsed * 1.75) * 0.085;
        const w2 = Math.cos(z * 0.54 + elapsed * 1.45) * 0.075;
        const w3 = Math.sin((x + z) * 0.65 - elapsed * 2.15) * 0.035;
        const dAir = Math.hypot(x - ax, z - az);
        const airAgitation = sim.equip.oxygenOn && dAir < 3.5
          ? Math.sin(dAir * 4.5 - elapsed * 8.5) * 0.045 * (1 - dAir / 3.5)
          : 0;
        wPos.setY(i, runtime.waterBaseY[i] + w1 + w2 + w3 + airAgitation);
      }
      wPos.needsUpdate = true;
      normalStepFlip = !normalStepFlip;
      if (!lowQuality || normalStepFlip) {
        runtime.waterMesh.geometry.computeVertexNormals();
      }

      const flowBoost = sim.equip.filterOn ? 1.25 : 0.45;
      for (let i = 0; i < runtime.seaweeds.length; i++) {
        const blade = runtime.seaweeds[i];
        const { basePositions, height, phase, speed, amp } = blade.userData;
        const pos = blade.geometry.attributes.position;
        for (let j = 0; j < pos.count; j++) {
          const by = basePositions[j * 3 + 1];
          const ratio = Math.max(0, by / height);
          const factor = Math.pow(ratio, 1.45);
          pos.setXYZ(
            j,
            basePositions[j * 3] + Math.sin(elapsed * speed * flowBoost + phase + by * 0.7) * amp * factor,
            by,
            basePositions[j * 3 + 2] + Math.cos(elapsed * speed * 0.8 * flowBoost + phase + by * 0.5) * amp * 0.65 * factor
          );
        }
        pos.needsUpdate = true;
      }

      if (runtime.planktonGeo) {
        const pAttr = runtime.planktonGeo.attributes.position;
        for (let i = 0; i < pAttr.count; i++) {
          let y = pAttr.getY(i) + Math.sin(elapsed * 0.6 + i) * 0.0025;
          let x = pAttr.getX(i) + Math.cos(elapsed * 0.4 + i * 0.5) * 0.003;
          if (x > TANK.W / 2 - 0.8) x = -TANK.W / 2 + 0.8;
          if (y > TANK.WATER_Y - 0.4) y = TANK.SAND_Y + 0.8;
          pAttr.setXY(i, x, y);
        }
        pAttr.needsUpdate = true;
      }
    }

    if (runtime.causticsTexture) {
      runtime.causticsTexture.offset.x = Math.sin(elapsed * 0.25) * 0.18 + elapsed * 0.025;
      runtime.causticsTexture.offset.y = Math.cos(elapsed * 0.22) * 0.14 + elapsed * 0.018;
    }
    if (runtime.godRaysGroup) {
      runtime.godRaysGroup.children.forEach((ray) => {
        ray.position.x = ray.userData.baseX + Math.sin(elapsed * 0.55 + ray.userData.phase) * 0.45;
      });
    }

    if (runtime.airBubbleMesh) {
      runtime.airBubbleMesh.visible = !!sim.equip.oxygenOn;
      if (sim.equip.oxygenOn) {
        for (let i = 0; i < runtime.bubbles.length; i++) {
          const b = runtime.bubbles[i];
          const d = b.userData;
          b.position.y += d.speed * dt;
          b.position.x = d.baseX + Math.sin(elapsed * d.wobbleFreq + d.phase) * d.wobbleAmp;
          b.position.z = d.baseZ + Math.cos(elapsed * d.wobbleFreq * 0.9 + d.phase) * d.wobbleAmp;
          const progress = (b.position.y - runtime.airStonePos.y) / Math.max(1, TANK.WATER_Y - runtime.airStonePos.y);
          b.scale = d.baseScale * (1 + progress * 0.45);
          if (b.position.y >= TANK.WATER_Y - 0.08) Aqua.SceneBuilder.resetBubble(b, false);
          _bubbleDummy.position.copy(b.position);
          _bubbleDummy.scale.setScalar(b.scale);
          _bubbleDummy.updateMatrix();
          runtime.airBubbleMesh.setMatrixAt(i, _bubbleDummy.matrix);
        }
        runtime.airBubbleMesh.instanceMatrix.needsUpdate = true;
      }
    }

    // CO2 Diffuser micro-bubbles (single InstancedMesh draw call)
    if (runtime.co2BubbleMesh && runtime.co2DiffuserPos) {
      const co2On = !!sim.equip.co2On;
      runtime.co2BubbleMesh.visible = co2On;
      if (co2On && sim.speed > 0) {
        const dPos = runtime.co2DiffuserPos;
        for (let i = 0; i < runtime.co2Bubbles.length; i++) {
          const cb = runtime.co2Bubbles[i];
          cb.position.y += cb.userData.speed * dt;
          cb.position.x = cb.userData.baseX + Math.sin(elapsed * 3.5 + cb.userData.phase) * 0.14;
          if (cb.position.y >= TANK.WATER_Y - 0.12) {
            cb.position.y = dPos.y + 0.32;
            cb.userData.baseX = dPos.x + (Math.random() - 0.5) * 0.32;
          }
          _bubbleDummy.position.copy(cb.position);
          _bubbleDummy.scale.setScalar(cb.scale);
          _bubbleDummy.updateMatrix();
          runtime.co2BubbleMesh.setMatrixAt(i, _bubbleDummy.matrix);
        }
        runtime.co2BubbleMesh.instanceMatrix.needsUpdate = true;
      }
    }

    // Aquatic plant O2 photosynthesis pearling bubbles (single InstancedMesh draw call)
    if (runtime.pearlBubbleMesh) {
      const pearlingOn = !!sim.equip.tankLightOn && sim.equip.lightMode !== 'off' && !!sim.equip.co2On && runtime.seaweeds.length > 0;
      runtime.pearlBubbleMesh.visible = pearlingOn;
      if (pearlingOn) {
        for (let i = 0; i < runtime.pearlBubbles.length; i++) {
          const pb = runtime.pearlBubbles[i];
          if (!pb.visible) {
            pb.userData.delay -= dt;
            if (pb.userData.delay <= 0) {
              const blade = runtime.seaweeds[Math.floor(Math.random() * runtime.seaweeds.length)];
              blade.getWorldPosition(_pearlWorldPos);
              pb.position.set(
                _pearlWorldPos.x + (Math.random() - 0.5) * 0.3,
                _pearlWorldPos.y + 0.8 + Math.random() * 1.4,
                _pearlWorldPos.z + (Math.random() - 0.5) * 0.3
              );
              pb.visible = true;
            }
          } else {
            pb.position.y += pb.userData.speed * dt;
            pb.position.x += Math.sin(elapsed * 2.5 + pb.userData.drift) * 0.12 * dt;
            if (pb.position.y >= TANK.WATER_Y - 0.15) {
              pb.visible = false;
              pb.userData.delay = 0.4 + Math.random() * 2.4;
            }
          }
          _bubbleDummy.position.copy(pb.position);
          _bubbleDummy.scale.setScalar(pb.visible ? pb.scale : 0);
          _bubbleDummy.updateMatrix();
          runtime.pearlBubbleMesh.setMatrixAt(i, _bubbleDummy.matrix);
        }
        runtime.pearlBubbleMesh.instanceMatrix.needsUpdate = true;
      }
    }

    if (Aqua.RoomScene?.updateWeather) {
      Aqua.RoomScene.updateWeather(dt, elapsed);
    }
  }

  function followFish(fishObj) {
    const { sim, runtime } = Aqua.State;
    if (!fishObj) return;
    sim.followedFish = fishObj;
    sim.viewMode = 'follow';
    runtime.cameraTransition.active = false;

    const sideDir = new THREE.Vector3(-fishObj.desiredDir.z, 0.18, fishObj.desiredDir.x).normalize();
    const dist = Math.max(3.4, (fishObj.species.length + fishObj.species.tailLen) * 1.48);
    runtime.cameraTransition.targetPos.copy(fishObj.position).addScaledVector(sideDir, dist);
    runtime.cameraTransition.targetLook.copy(fishObj.position);
    runtime.cameraTransition.active = true;

    const viewLabel = document.getElementById('view-label');
    if (viewLabel) viewLabel.textContent = 'Cận cảnh';
    const card = document.getElementById('fish-profile-card');
    if (card) card.classList.remove('card-hidden');

    Aqua.PanelUI.updateFishProfileCard();
    Aqua.PanelUI.syncFishRosterUI();
  }

  function exitFollowMode(resetCam = true) {
    const { sim } = Aqua.State;
    sim.followedFish = null;
    const card = document.getElementById('fish-profile-card');
    if (card) card.classList.add('card-hidden');
    Aqua.PanelUI.syncFishRosterUI();
    if (resetCam) setCameraView('overview');
  }

  function setCameraView(viewMode) {
    const { sim, runtime } = Aqua.State;
    if (viewMode === 'follow') {
      if (runtime.fishes.length > 0) followFish(sim.followedFish || runtime.fishes[0]);
      return;
    }
    sim.viewMode = viewMode;
    sim.followedFish = null;
    const card = document.getElementById('fish-profile-card');
    if (card) card.classList.add('card-hidden');

    const viewLabel = document.getElementById('view-label');
    if (viewMode === 'overview') {
      if (viewLabel) viewLabel.textContent = 'Toàn cảnh';
      const portraitView = (window.innerWidth / Math.max(1, window.innerHeight)) < 0.78;
      runtime.cameraTransition.targetPos.set(0, portraitView ? 0.9 : 1.6, portraitView ? 38.5 : 33.5);
      runtime.cameraTransition.targetLook.set(0, portraitView ? -0.35 : -0.9, 0);
      runtime.cameraTransition.active = true;
    } else if (viewMode === 'low') {
      if (viewLabel) viewLabel.textContent = 'Góc thấp';
      runtime.cameraTransition.targetPos.set(11.5, -4.6, 17.5);
      runtime.cameraTransition.targetLook.set(-0.8, 0.8, -0.5);
      runtime.cameraTransition.active = true;
    }
  }

  function setShowcaseMode(enabled) {
    const { sim, runtime } = Aqua.State;
    sim.showcaseMode = !!enabled;
    sim.showcaseTimer = 0;
    sim.showcaseAngle = 0;

    if (sim.showcaseMode) {
      if (sim.setupMode && Aqua.Aquascape) Aqua.Aquascape.setSetupMode(false, false);
      sim.zenMode = true;
      document.body.classList.add('zen-mode');
      const zl = document.getElementById('zen-label');
      if (zl) zl.textContent = 'Hiện UI';
      if (runtime.fishes.length > 0) {
        const alive = runtime.fishes.filter((f) => !f.dead);
        if (alive.length) {
          sim.followedFish = null;
        }
      }
      Aqua.Utils.showToast('Chế độ Trình diễn đang chạy (Esc hoặc bấm Trình diễn để thoát)');
    } else {
      sim.zenMode = false;
      document.body.classList.remove('zen-mode');
      const zl = document.getElementById('zen-label');
      if (zl) zl.textContent = 'Ẩn UI';
      exitFollowMode(true);
      Aqua.Utils.showToast('Đã thoát chế độ Trình diễn.');
    }

    const scBtn = document.getElementById('btn-showcase');
    if (scBtn) {
      scBtn.classList.toggle('is-active', sim.showcaseMode);
      scBtn.setAttribute('aria-pressed', String(sim.showcaseMode));
    }
  }

  function updateCameraFollow(dt) {
    const { sim, runtime } = Aqua.State;
    const { camera, controls, cameraTransition } = runtime;

    if (sim.showcaseMode) {
      sim.showcaseTimer += dt;
      sim.showcaseAngle += dt * 0.16;

      // Alternate every 10s between cinematic room/tank orbit and fish close-up
      const cycle = Math.floor(sim.showcaseTimer / 10) % 2;
      if (cycle === 1 && runtime.fishes.length > 0) {
        if (!sim.followedFish || sim.followedFish.dead) {
          const alive = runtime.fishes.filter((f) => !f.dead);
          if (alive.length) {
            sim.followedFish = alive[Math.floor(Math.random() * alive.length)];
          }
        }
        const f = sim.followedFish;
        if (f) {
          const side = new THREE.Vector3(Math.cos(sim.showcaseAngle * 2.2), 0.22, Math.sin(sim.showcaseAngle * 2.2)).normalize();
          const dist = Math.max(3.6, (f.species.length + f.species.tailLen) * 1.55);
          const targetCam = f.position.clone().addScaledVector(side, dist);
          camera.position.lerp(targetCam, 1 - Math.exp(-2.8 * dt));
          controls.target.lerp(f.position, 1 - Math.exp(-5.0 * dt));
          return;
        }
      } else {
        sim.followedFish = null;
        const radius = 32.5 + Math.sin(sim.showcaseAngle * 0.7) * 2.5;
        const cx = Math.sin(sim.showcaseAngle) * radius * 0.55;
        const cz = Math.cos(sim.showcaseAngle * 0.65) * radius * 0.92;
        const cy = 2.2 + Math.sin(sim.showcaseAngle * 1.3) * 2.4;
        camera.position.lerp(new THREE.Vector3(cx, cy, Math.max(18, cz)), 1 - Math.exp(-2.2 * dt));
        controls.target.lerp(new THREE.Vector3(0, -0.7, 0), 1 - Math.exp(-3.0 * dt));
        return;
      }
    }

    const f = sim.followedFish;

    if (!f) {
      if (cameraTransition.active) {
        const factor = 1 - Math.exp(-cameraTransition.speed * dt);
        camera.position.lerp(cameraTransition.targetPos, factor);
        controls.target.lerp(cameraTransition.targetLook, factor);
        if (camera.position.distanceTo(cameraTransition.targetPos) < 0.08 && controls.target.distanceTo(cameraTransition.targetLook) < 0.08) {
          cameraTransition.active = false;
        }
      }
      return;
    }

    const delta = new THREE.Vector3().subVectors(f.position, f.prevPosition);
    camera.position.add(delta);
    controls.target.lerp(f.position, 1 - Math.exp(-8.5 * dt));

    if (cameraTransition.active) {
      cameraTransition.targetPos.add(delta);
      camera.position.lerp(cameraTransition.targetPos, 1 - Math.exp(-5.8 * dt));
      if (camera.position.distanceTo(cameraTransition.targetPos) < 0.15) {
        cameraTransition.active = false;
      }
    }
  }

  Aqua.Ecosystem = {
    recordTelemetrySample,
    updateEcosystemSimulation,
    updateVisualWaterFeedback,
    spawnWaterRipple,
    dropFoodAt,
    updateFoodAndRipples,
    updateEnvironment,
    followFish,
    exitFollowMode,
    setCameraView,
    setShowcaseMode,
    updateCameraFollow
  };
})(window.Aqua = window.Aqua || {});
