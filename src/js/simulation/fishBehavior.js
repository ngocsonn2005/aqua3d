/**
 * Fish spawning, removal, Boids schooling, 11-state behavior machine,
 * action bubbles, glass tapping, and direct behavior triggers.
 */
(function (Aqua) {
  'use strict';

  let actionBubbleGeo = null;
  let actionBubbleMat = null;
  let touchHitMat = null;

  function ensureBubbleAssets() {
    if (!actionBubbleGeo) {
      actionBubbleGeo = new THREE.SphereGeometry(0.045, 7, 7);
      actionBubbleMat = new THREE.MeshBasicMaterial({ color: 0xe0f7ff, transparent: true, opacity: 0.72 });
    }
  }

  function pickRandomTarget() {
    const { TANK } = Aqua.Config;
    return new THREE.Vector3(
      (Math.random() - 0.5) * (TANK.W - 4.8),
      TANK.SAND_Y + 2.2 + Math.random() * (TANK.WATER_Y - TANK.SAND_Y - 3.8),
      (Math.random() - 0.5) * (TANK.D - 4.0)
    );
  }

  function spawnFish(speciesOverride = null, notify = true) {
    const { TANK } = Aqua.Config;
    const { SPECIES_LIST } = Aqua.Species;
    const { sim, runtime, addLog } = Aqua.State;

    const species = speciesOverride || SPECIES_LIST[Math.floor(Math.random() * SPECIES_LIST.length)];
    const parts = Aqua.FishGeometry.createRealisticFish(species);

    const startPos = new THREE.Vector3(
      (Math.random() - 0.5) * (TANK.W - 5),
      TANK.SAND_Y + 2.4 + Math.random() * (TANK.WATER_Y - TANK.SAND_Y - 4.2),
      (Math.random() - 0.5) * (TANK.D - 4)
    );
    parts.group.position.copy(startPos);

    const angle = Math.random() * Math.PI * 2;
    const velocity = new THREE.Vector3(Math.cos(angle), (Math.random() - 0.5) * 0.15, Math.sin(angle))
      .normalize()
      .multiplyScalar(species.speed);

    const idNum = sim.nextFishId++;
    const fishObj = {
      ...parts,
      uid: idNum,
      nickname: `${species.shortName} #${idNum}`,
      species,
      hp: 100,
      hunger: 15 + Math.random() * 15,
      stress: 4 + Math.random() * 6,
      disease: 'healthy',
      dead: false,
      favorite: false,

      behavior: 'cruising',
      forcedBehavior: null,
      forcedTimer: 0,
      eatingTimer: 0,
      thrashTimer: 0,
      diveTimer: 8 + Math.random() * 14,
      flareTimer: 0,
      deathRollProgress: 0,

      position: parts.group.position,
      prevPosition: startPos.clone(),
      velocity,
      desiredDir: velocity.clone().normalize(),
      baseSpeed: species.speed * (0.9 + Math.random() * 0.22),
      currentSpeed: species.speed,
      wanderTarget: pickRandomTarget(),
      wanderTimer: 2 + Math.random() * 5,
      burstTimer: 5 + Math.random() * 9,
      burstBoost: 0,
      currentRoll: 0,
      currentTurnBend: 0,
      currentSwimFreq: 5.5,
      currentPecFreq: 4.5,
      currentPecSpread: 0.32,
      currentPecDroop: -0.18,
      finPhase: Math.random() * Math.PI * 2,
      lookHelper: new THREE.Object3D()
    };

    parts.bodyMesh.userData.fishRef = fishObj;
    if (Aqua.State.isMobileDevice) {
      if (!touchHitMat) touchHitMat = new THREE.MeshBasicMaterial({ visible: false });
      const hitRadius = Math.max(0.95, (species.length + species.tailLen) * 0.58);
      const hitMesh = new THREE.Mesh(new THREE.SphereGeometry(hitRadius, 6, 5), touchHitMat);
      hitMesh.userData.fishRef = fishObj;
      parts.group.add(hitMesh);
      fishObj.hitMesh = hitMesh;
      runtime.fishPickMeshes.push(hitMesh);
    } else {
      runtime.fishPickMeshes.push(parts.bodyMesh);
    }
    runtime.scene.add(parts.group);
    runtime.fishes.push(fishObj);

    if (notify) {
      addLog(`Thả thêm ${fishObj.nickname} (${species.name}) vào bể.`, 'good');
      Aqua.PanelUI.syncFishRosterUI();
    }
    return fishObj;
  }

  function removeFishByUid(uid) {
    const { sim, runtime, addLog } = Aqua.State;
    const idx = runtime.fishes.findIndex((f) => f.uid === uid);
    if (idx === -1) return;

    const removed = runtime.fishes[idx];
    if (sim.followedFish === removed) Aqua.Ecosystem.exitFollowMode(true);
    const pickTarget = removed.hitMesh || removed.bodyMesh;
    const pickIdx = runtime.fishPickMeshes.indexOf(pickTarget);
    if (pickIdx !== -1) runtime.fishPickMeshes.splice(pickIdx, 1);

    runtime.scene.remove(removed.group);
    runtime.fishes.splice(idx, 1);
    addLog(`Đã vớt ${removed.nickname} ra khỏi bể.`, 'info');
    Aqua.PanelUI.syncFishRosterUI();
  }

  function scoopAllDeadFish() {
    const { runtime } = Aqua.State;
    const deadList = runtime.fishes.filter((f) => f.dead);
    if (!deadList.length) return;
    deadList.forEach((f) => removeFishByUid(f.uid));
    Aqua.Utils.showToast(`Đã vớt ${deadList.length} chú cá chết để bảo vệ nguồn nước!`);
  }

  function emitActionBubbles(pos, count = 3) {
    const { runtime } = Aqua.State;
    ensureBubbleAssets();
    for (let i = 0; i < count; i++) {
      if (runtime.actionBubbles.length > 55) {
        runtime.scene.remove(runtime.actionBubbles.shift().mesh);
      }
      const m = new THREE.Mesh(actionBubbleGeo, actionBubbleMat);
      m.position.set(
        pos.x + (Math.random() - 0.5) * 0.25,
        pos.y + (Math.random() - 0.5) * 0.15,
        pos.z + (Math.random() - 0.5) * 0.25
      );
      m.scale.setScalar(0.5 + Math.random() * 0.9);
      runtime.scene.add(m);
      runtime.actionBubbles.push({
        mesh: m,
        vy: 1.1 + Math.random() * 1.1,
        vx: (Math.random() - 0.5) * 0.4,
        vz: (Math.random() - 0.5) * 0.4,
        life: 1.4 + Math.random() * 0.8
      });
    }
  }

  function updateActionBubbles(dt) {
    const { TANK } = Aqua.Config;
    const { runtime } = Aqua.State;
    for (let i = runtime.actionBubbles.length - 1; i >= 0; i--) {
      const b = runtime.actionBubbles[i];
      b.life -= dt;
      b.mesh.position.y += b.vy * dt;
      b.mesh.position.x += b.vx * dt;
      b.mesh.position.z += b.vz * dt;
      if (b.life <= 0 || b.mesh.position.y >= TANK.WATER_Y - 0.05) {
        runtime.scene.remove(b.mesh);
        runtime.actionBubbles.splice(i, 1);
      }
    }
  }

  function tapTankGlass() {
    const { TANK } = Aqua.Config;
    const { runtime, addLog } = Aqua.State;
    if (Aqua.Audio) Aqua.Audio.playGlassTap();
    Aqua.Ecosystem.spawnWaterRipple((Math.random() - 0.5) * 6, TANK.D * 0.35);
    runtime.fishes.forEach((f) => {
      if (f.dead) return;
      f.thrashTimer = 1.6 + Math.random() * 0.8;
      f.burstBoost = 2.4;
      f.stress = Math.min(100, f.stress + 8);
      f.desiredDir.set((Math.random() - 0.5) * 2, (Math.random() - 0.5) * 0.5, -0.7 - Math.random() * 0.6).normalize();
    });
    addLog('Gõ vào thành kính: Đàn cá giật mình quẫy mạnh!', 'warn');
    Aqua.Utils.showToast('Gõ kính: Đàn cá giật mình quẫy nước!');
  }

  function triggerFishAction(fishObj, actionKey) {
    const { TANK } = Aqua.Config;
    const { addLog } = Aqua.State;
    const { showToast } = Aqua.Utils;
    if (!fishObj) return;

    if (actionKey === 'dead') {
      if (fishObj.dead) {
        fishObj.dead = false;
        fishObj.hp = 85;
        fishObj.stress = 10;
        fishObj.disease = 'healthy';
        fishObj.deathRollProgress = 0;
        fishObj.forcedBehavior = null;
        fishObj.behavior = 'cruising';
        showToast(`Đã hồi sinh ${fishObj.nickname}!`);
        addLog(`Hồi sinh ${fishObj.nickname}.`, 'good');
      } else {
        fishObj.dead = true;
        fishObj.hp = 0;
        fishObj.behavior = 'dead';
        showToast(`Giả lập ${fishObj.nickname} chết (nổi mặt nước)`);
        addLog(`Giả lập ${fishObj.nickname} chết.`, 'danger');
      }
      Aqua.PanelUI.syncAllUI();
      return;
    }

    if (fishObj.dead) {
      showToast('Cá đã chết! Nhấn nút Chết lần nữa để hồi sinh trước.');
      return;
    }

    if (actionKey === 'eating') {
      const dropPos = fishObj.position.clone().addScaledVector(fishObj.desiredDir, 1.8);
      Aqua.Ecosystem.dropFoodAt(dropPos.x, dropPos.z, 3);
      fishObj.hunger = Math.max(fishObj.hunger, 65);
      fishObj.forcedBehavior = 'eating';
      fishObj.forcedTimer = 5.0;
      showToast(`Thả mồi trước mặt ${fishObj.nickname}!`);
    } else if (actionKey === 'diving') {
      fishObj.forcedBehavior = 'diving';
      fishObj.forcedTimer = 5.5;
      fishObj.wanderTarget.set(
        fishObj.position.x + (Math.random() - 0.5) * 4,
        TANK.SAND_Y + 1.25,
        fishObj.position.z + (Math.random() - 0.5) * 4
      );
      showToast(`${fishObj.nickname} đang chúi đầu lặn xuống đáy!`);
    } else if (actionKey === 'fast') {
      fishObj.forcedBehavior = 'fast';
      fishObj.forcedTimer = 5.0;
      fishObj.burstBoost = 2.6;
      showToast(`${fishObj.nickname} bứt tốc bơi nhanh!`);
    } else if (actionKey === 'slow') {
      fishObj.forcedBehavior = 'slow';
      fishObj.forcedTimer = 6.0;
      showToast(`${fishObj.nickname} bơi chậm thư thả!`);
    } else if (actionKey === 'thrashing') {
      fishObj.forcedBehavior = 'thrashing';
      fishObj.forcedTimer = 4.0;
      fishObj.thrashTimer = 4.0;
      emitActionBubbles(fishObj.position, 5);
      showToast(`${fishObj.nickname} đang quẫy mạnh!`);
    } else if (actionKey === 'lethargic') {
      fishObj.forcedBehavior = 'lethargic';
      fishObj.forcedTimer = 6.5;
      showToast(`${fishObj.nickname} đang bơi lờ đờ nghiêng thân!`);
    } else if (actionKey === 'flaring') {
      fishObj.forcedBehavior = 'flaring';
      fishObj.forcedTimer = 5.5;
      fishObj.flareTimer = 5.5;
      showToast(`${fishObj.nickname} đang xòe vây kè lãnh thổ!`);
    }
    Aqua.PanelUI.updateFishProfileCard();
  }

  function updateFishes(dt, elapsed) {
    const { TANK } = Aqua.Config;
    const { sim, runtime } = Aqua.State;
    const { fishes, foodPellets, scene } = runtime;
    const getSandHeight = Aqua.SceneBuilder.getSandHeight;

    const halfW = TANK.W / 2 - 1.75;
    const halfD = TANK.D / 2 - 1.65;
    const minY = TANK.SAND_Y + 1.15;
    const maxY = TANK.WATER_Y - 0.45;

    const steer = new THREE.Vector3();
    const toTarget = new THREE.Vector3();
    const alignVec = new THREE.Vector3();
    const cohVec = new THREE.Vector3();
    const oldDir = new THREE.Vector3();

    const lowOxygen = sim.doLevel < 4.8 || sim.nh3 > 0.35;
    const isNightSleep = (sim.equip.lightMode === 'night' || sim.equip.lightMode === 'off') && sim.doLevel >= 5.2;

    for (let i = 0; i < fishes.length; i++) {
      const f = fishes[i];
      f.prevPosition.copy(f.position);
      oldDir.copy(f.desiredDir);

      if (f.forcedTimer > 0) {
        f.forcedTimer = Math.max(0, f.forcedTimer - dt);
        if (f.forcedTimer === 0) f.forcedBehavior = null;
      }
      if (f.eatingTimer > 0) f.eatingTimer = Math.max(0, f.eatingTimer - dt);
      if (f.thrashTimer > 0) f.thrashTimer = Math.max(0, f.thrashTimer - dt);
      if (f.flareTimer > 0) f.flareTimer = Math.max(0, f.flareTimer - dt);

      if (f.dead) {
        f.behavior = 'dead';
        f.ichSpots.visible = (f.disease === 'ich');
        f.deathRollProgress = Math.min(1, f.deathRollProgress + dt * 1.4);

        const floatY = TANK.WATER_Y - 0.22;
        f.position.y += (floatY - f.position.y) * Math.min(1, dt * 0.9);
        f.position.x += Math.sin(elapsed * 0.8 + f.uid) * 0.14 * dt;
        f.position.z += Math.cos(elapsed * 0.7 + f.uid) * 0.12 * dt;

        f.lookHelper.position.copy(f.position);
        f.lookHelper.lookAt(f.position.x + f.desiredDir.x, f.position.y, f.position.z + f.desiredDir.z);
        f.lookHelper.rotateZ(Math.PI * f.deathRollProgress + Math.sin(elapsed * 1.4 + f.uid) * 0.08);
        f.group.quaternion.slerp(f.lookHelper.quaternion, Math.min(1, dt * 4.0));

        f.swimUniforms.uSwimAmp.value *= 0.92;
        f.swimUniforms.uTurnBend.value *= 0.92;
        f.bodyMat.roughness = 0.78;
        f.bodyMat.clearcoat = 0.25;
        f.leftPecPivot.rotation.z = -0.85;
        f.rightPecPivot.rotation.z = 0.85;
        continue;
      }

      f.bodyMat.roughness = 0.42;
      f.bodyMat.clearcoat = f.species.clearcoat;
      f.deathRollProgress = 0;

      f.ichSpots.visible = (f.disease === 'ich');
      if (f.disease === 'finrot') {
        f.finMat.opacity = 0.52;
        f.finMat.color.setHex(0xb8a898);
      } else {
        f.finMat.opacity = 0.92;
        f.finMat.color.setHex(0xffffff);
      }

      let nearestFood = null;
      let nearestDistSq = 210;
      for (let j = 0; j < foodPellets.length; j++) {
        const p = foodPellets[j];
        if (p.eaten) continue;
        const dSq = f.position.distanceToSquared(p.mesh.position);
        if (dSq < nearestDistSq) {
          nearestDistSq = dSq;
          nearestFood = p;
        }
      }

      let activeBehavior = 'cruising';
      if (f.forcedBehavior) activeBehavior = f.forcedBehavior;
      else if (f.thrashTimer > 0) activeBehavior = 'thrashing';
      else if (nearestFood && f.hunger > 15) activeBehavior = 'eating';
      else if (lowOxygen) activeBehavior = 'gasping';
      else if (f.hp < 52 || f.disease === 'finrot' || sim.temp < 22.5) activeBehavior = 'lethargic';
      else if (f.disease === 'ich' && Math.sin(elapsed * 1.4 + f.uid) > 0.65) activeBehavior = 'thrashing';
      else if (isNightSleep) activeBehavior = 'resting';
      else if (f.flareTimer > 0) activeBehavior = 'flaring';
      else if (f.burstBoost > 0.75) activeBehavior = 'fast';
      else if (f.diveTimer <= 0) activeBehavior = 'diving';
      else if (Math.sin(elapsed * 0.25 + f.uid * 1.7) < -0.58) activeBehavior = 'slow';

      f.behavior = activeBehavior;
      steer.set(0, 0, 0);
      let targetSpeed = f.baseSpeed;
      let maxPitch = 0.48;

      if (activeBehavior === 'eating' && nearestFood) {
        toTarget.subVectors(nearestFood.mesh.position, f.position);
        if (toTarget.length() < 0.85) {
          nearestFood.eaten = true;
          scene.remove(nearestFood.mesh);
          const fType = nearestFood.foodType || 'floating';
          if (fType === 'artemia') {
            f.hunger = Math.max(0, f.hunger - 42);
            f.hp = Math.min(100, f.hp + 6);
            f.stress = Math.max(2, f.stress - 10);
            if (Aqua.LifeCycle?.life?.cool && Aqua.LifeCycle.life.cool[f.species.id]) {
              Aqua.LifeCycle.life.cool[f.species.id] = Math.max(0, Aqua.LifeCycle.life.cool[f.species.id] - 12);
            }
          } else {
            f.hunger = Math.max(0, f.hunger - 34);
            f.hp = Math.min(100, f.hp + 1.5);
          }
          f.burstBoost = 1.1;
          f.eatingTimer = 0.55;
          emitActionBubbles(f.position, 3);
        } else {
          toTarget.normalize();
          steer.addScaledVector(toTarget, 4.4);
          targetSpeed = f.baseSpeed * 1.85;
          maxPitch = 0.65;
        }
      } else if (activeBehavior === 'gasping') {
        const gaspY = TANK.WATER_Y - 0.55;
        steer.y += (gaspY - f.position.y) * 2.8;
        steer.x += Math.cos(elapsed * 1.2 + f.uid) * 0.6;
        steer.z += Math.sin(elapsed * 1.2 + f.uid) * 0.6;
        targetSpeed = f.baseSpeed * 0.55;
        if (Math.random() < dt * 1.6) emitActionBubbles(f.position, 1);
      } else if (activeBehavior === 'diving') {
        f.diveTimer -= dt;
        if (f.diveTimer < -4.5) f.diveTimer = 10 + Math.random() * 14;
        const diveFloorY = TANK.SAND_Y + getSandHeight(f.position.x, f.position.z) + 1.25;
        steer.y += (diveFloorY - f.position.y) * 2.2;
        steer.x += Math.cos(elapsed * 0.9 + f.uid) * 1.1;
        steer.z += Math.sin(elapsed * 0.8 + f.uid) * 1.1;
        targetSpeed = f.baseSpeed * 1.18;
        maxPitch = 0.72;
      } else if (activeBehavior === 'thrashing') {
        steer.x += Math.sin(elapsed * 16 + f.uid) * 5.2;
        steer.y += Math.cos(elapsed * 14 + f.uid) * 3.2;
        steer.z += Math.cos(elapsed * 15 - f.uid) * 5.2;
        targetSpeed = f.baseSpeed * 2.25;
        if (Math.random() < dt * 5.0) emitActionBubbles(f.position, 2);
      } else if (activeBehavior === 'lethargic') {
        const restY = TANK.SAND_Y + 1.6;
        steer.y += (restY - f.position.y) * 0.9;
        steer.x += Math.sin(elapsed * 0.4 + f.uid) * 0.4;
        steer.z += Math.cos(elapsed * 0.35 + f.uid) * 0.4;
        targetSpeed = f.baseSpeed * 0.32;
      } else if (activeBehavior === 'resting') {
        const sleepY = TANK.SAND_Y + 1.9 + (f.uid % 3) * 0.5;
        steer.y += (sleepY - f.position.y) * 1.3;
        steer.x += Math.sin(elapsed * 0.3 + f.uid) * 0.25;
        steer.z += Math.cos(elapsed * 0.3 + f.uid) * 0.25;
        targetSpeed = f.baseSpeed * 0.26;
      } else {
        f.wanderTimer -= dt;
        f.diveTimer -= dt;
        if (f.wanderTimer <= 0 || f.position.distanceTo(f.wanderTarget) < 2.5) {
          f.wanderTarget.copy(pickRandomTarget());
          f.wanderTimer = 3.2 + Math.random() * 5.5;
        }
        toTarget.subVectors(f.wanderTarget, f.position).normalize();
        steer.addScaledVector(toTarget, f.species.schooling ? 0.8 : 1.15);

        f.burstTimer -= dt;
        if (f.burstTimer <= 0) {
          f.burstBoost = 0.95 + Math.random() * 0.85;
          f.burstTimer = 6 + Math.random() * 10;
        }

        if (activeBehavior === 'fast') targetSpeed = f.baseSpeed * 2.15;
        else if (activeBehavior === 'slow') targetSpeed = f.baseSpeed * 0.44;
        else if (activeBehavior === 'flaring') targetSpeed = f.baseSpeed * 0.52;
      }

      if (f.burstBoost > 0) {
        f.burstBoost = Math.max(0, f.burstBoost - dt * 1.1);
        targetSpeed += f.burstBoost;
      }

      const margin = 2.7;
      if (f.position.x > halfW - margin) steer.x -= ((f.position.x - (halfW - margin)) / margin) * 4.2;
      if (f.position.x < -halfW + margin) steer.x += ((-halfW + margin - f.position.x) / margin) * 4.2;
      if (f.position.z > halfD - margin) steer.z -= ((f.position.z - (halfD - margin)) / margin) * 4.2;
      if (f.position.z < -halfD + margin) steer.z += ((-halfD + margin - f.position.z) / margin) * 4.2;
      if (f.position.y > maxY - 1.2 && activeBehavior !== 'gasping') steer.y -= ((f.position.y - (maxY - 1.2)) / 1.2) * 3.8;
      if (f.position.y < minY + 1.1 && activeBehavior !== 'diving') steer.y += ((minY + 1.1 - f.position.y) / 1.1) * 3.8;

      alignVec.set(0, 0, 0);
      cohVec.set(0, 0, 0);
      let schoolNeighbors = 0;

      for (let k = 0; k < fishes.length; k++) {
        if (i === k) continue;
        const other = fishes[k];
        if (other.dead) continue;
        const dx = f.position.x - other.position.x;
        const dy = f.position.y - other.position.y;
        const dz = f.position.z - other.position.z;
        const dSq = dx * dx + dy * dy + dz * dz;

        const minSep = f.species.schooling && other.species.schooling ? 1.15 : 2.35;
        if (dSq > 0.001 && dSq < minSep * minSep) {
          const inv = (minSep - Math.sqrt(dSq)) * 1.15;
          steer.x += dx * inv;
          steer.y += dy * inv;
          steer.z += dz * inv;
        }

        if (f.species.territorial && other.species.id === f.species.id && dSq < 11.0 && f.flareTimer <= 0 && Math.random() < dt * 0.4) {
          f.flareTimer = 3.2;
        }

        if (f.species.schooling && other.species.schooling && dSq < 25.0) {
          alignVec.add(other.desiredDir);
          cohVec.add(other.position);
          schoolNeighbors++;
        }
      }

      if (schoolNeighbors > 0 && activeBehavior !== 'eating' && activeBehavior !== 'thrashing') {
        alignVec.divideScalar(schoolNeighbors).normalize();
        steer.addScaledVector(alignVec, 1.35);
        cohVec.divideScalar(schoolNeighbors).sub(f.position).normalize();
        steer.addScaledVector(cohVec, 0.95);
      }

      // Curious pointer interaction: friendly fish swim near cursor on front glass
      if (
        sim.pointerFollowOn &&
        runtime.pointerActive &&
        runtime.pointerTarget &&
        !f.isHunted &&
        activeBehavior !== 'eating' &&
        activeBehavior !== 'thrashing' &&
        activeBehavior !== 'gasping' &&
        ['betta', 'koi', 'clown', 'angelfish', 'goldfish'].includes(f.species.id)
      ) {
        const pdx = runtime.pointerTarget.x - f.position.x;
        const pdy = runtime.pointerTarget.y - f.position.y;
        const pdz = runtime.pointerTarget.z - f.position.z;
        const pDist = Math.hypot(pdx, pdy, pdz);
        if (pDist > 1.2 && pDist < 12.0) {
          steer.x += (pdx / pDist) * 2.2;
          steer.y += (pdy / pDist) * 2.2;
          steer.z += (pdz / pDist) * 2.2;
          targetSpeed = Math.max(targetSpeed, f.baseSpeed * 1.28);
        }
      }

      // Hardscape obstacle avoidance (rocks, driftwood, corals, filter, heater)
      const obstacles = runtime.obstacles;
      if (obstacles && obstacles.length) {
        for (let obIdx = 0; obIdx < obstacles.length; obIdx++) {
          const ob = obstacles[obIdx];
          const odx = f.position.x - ob.x;
          const ody = f.position.y - ob.y;
          const odz = f.position.z - ob.z;
          const distSq = odx * odx + ody * ody + odz * odz;
          const avoidR = ob.r + 0.65;
          if (distSq > 0.0001 && distSq < avoidR * avoidR) {
            const dist = Math.sqrt(distSq);
            const push = ((avoidR - dist) / avoidR) * 5.2;
            steer.x += (odx / dist) * push;
            steer.y += (ody / dist) * push + 0.65;
            steer.z += (odz / dist) * push;
          }
        }
      }

      // Shelter-seeking when chased by predator or panicked
      if ((f.isHunted || activeBehavior === 'thrashing') && runtime.shelters && runtime.shelters.length) {
        let nearSh = null;
        let nearDist = Infinity;
        for (let shIdx = 0; shIdx < runtime.shelters.length; shIdx++) {
          const sh = runtime.shelters[shIdx];
          const d = Math.hypot(sh.x - f.position.x, sh.y - f.position.y, sh.z - f.position.z);
          if (d < nearDist) {
            nearDist = d;
            nearSh = sh;
          }
        }
        if (nearSh) {
          f.hidingInShelter = nearDist < nearSh.r;
          if (!f.hidingInShelter) {
            steer.x += ((nearSh.x - f.position.x) / nearDist) * 3.6;
            steer.y += ((nearSh.y - f.position.y) / nearDist) * 3.6;
            steer.z += ((nearSh.z - f.position.z) / nearDist) * 3.6;
          }
        }
      } else {
        f.hidingInShelter = false;
      }

      const damp = Aqua.Utils.damp;

      f.currentSpeed = damp(f.currentSpeed, targetSpeed, 3.6, dt);
      const steerResponsiveness = activeBehavior === 'thrashing' ? 4.0 : 1.55;
      f.desiredDir.addScaledVector(steer, dt * steerResponsiveness).normalize();
      f.desiredDir.y = Math.max(-maxPitch, Math.min(maxPitch, f.desiredDir.y));
      f.desiredDir.normalize();

      // Subtle natural hover bobbing when cruising/slow/flaring
      const hoverBob = (activeBehavior === 'slow' || activeBehavior === 'resting' || activeBehavior === 'flaring')
        ? Math.sin(elapsed * 2.1 + f.uid * 1.3) * 0.08
        : 0;

      f.velocity.copy(f.desiredDir).multiplyScalar(f.currentSpeed);
      f.position.addScaledVector(f.velocity, dt);
      f.position.y += hoverBob * dt;

      f.position.x = Math.max(-halfW, Math.min(halfW, f.position.x));
      f.position.z = Math.max(-halfD, Math.min(halfD, f.position.z));
      f.position.y = Math.max(minY, Math.min(maxY, f.position.y));

      const crossY = oldDir.x * f.desiredDir.z - oldDir.z * f.desiredDir.x;
      const turnRate = Math.max(-1, Math.min(1, crossY * 26.0));

      let extraRoll = 0;
      if (activeBehavior === 'lethargic') extraRoll = Math.sin(elapsed * 2.2 + f.uid) * 0.42 + 0.18;
      else if (activeBehavior === 'thrashing') extraRoll = Math.sin(elapsed * 18 + f.uid) * 0.55;
      else if (activeBehavior === 'flaring') extraRoll = Math.sin(elapsed * 6 + f.uid) * 0.16;

      f.currentRoll = damp(f.currentRoll, turnRate * 0.32 + extraRoll, 5.2, dt);
      f.currentTurnBend = damp(f.currentTurnBend, turnRate * 0.38, 5.8, dt);

      f.lookHelper.position.copy(f.position);
      f.lookHelper.lookAt(f.position.x + f.velocity.x, f.position.y + f.velocity.y, f.position.z + f.velocity.z);
      if (f.eatingTimer > 0) f.lookHelper.rotateX(-Math.sin((f.eatingTimer / 0.55) * Math.PI * 2) * 0.28);
      f.lookHelper.rotateZ(f.currentRoll);
      f.group.quaternion.slerp(f.lookHelper.quaternion, 1 - Math.exp(-6.5 * dt));

      // Glide-and-kick natural swimming cadence
      const glidePulse = 0.88 + 0.18 * Math.sin(elapsed * 1.45 + f.uid * 2.1);
      let swimFreq = (4.8 + f.currentSpeed * 2.4) * glidePulse;
      let targetAmp = (0.14 + Math.min(0.24, f.currentSpeed * 0.055)) * (0.9 + 0.14 * glidePulse);
      let pecFreq = 4.2 + f.currentSpeed * 1.3;
      let pecSpread = 0.32;
      let pecDroop = -0.18;

      if (activeBehavior === 'thrashing') {
        swimFreq = 22.0; targetAmp = 0.46; pecFreq = 18.0; pecSpread = 0.65;
      } else if (activeBehavior === 'fast') {
        swimFreq = 13.5; targetAmp = 0.30; pecSpread = 0.14;
      } else if (activeBehavior === 'slow' || activeBehavior === 'resting') {
        swimFreq = 2.6; targetAmp = 0.10; pecFreq = 2.4; pecSpread = 0.48;
      } else if (activeBehavior === 'lethargic') {
        swimFreq = 1.9; targetAmp = 0.08; pecFreq = 1.6; pecDroop = -0.58;
      } else if (activeBehavior === 'flaring') {
        swimFreq = 7.5; targetAmp = 0.26; pecFreq = 11.0; pecSpread = 0.78;
      }

      // Exponentially damp shader & pectoral fin parameters so behavior shifts never snap
      f.currentSwimFreq = damp(f.currentSwimFreq || swimFreq, swimFreq, 5.5, dt);
      f.currentPecFreq = damp(f.currentPecFreq || pecFreq, pecFreq, 5.5, dt);
      f.currentPecSpread = damp(f.currentPecSpread ?? pecSpread, pecSpread, 6.0, dt);
      f.currentPecDroop = damp(f.currentPecDroop ?? pecDroop, pecDroop, 6.0, dt);

      f.swimUniforms.uSwimPhase.value += dt * f.currentSwimFreq;
      f.swimUniforms.uSwimAmp.value = damp(f.swimUniforms.uSwimAmp.value, targetAmp, 5.2, dt);
      f.swimUniforms.uTurnBend.value = f.currentTurnBend;
      if (f.swimUniforms.uCausticTime) {
        f.swimUniforms.uCausticTime.value = elapsed;
        const lampOn = !!sim.equip.tankLightOn && sim.equip.lightMode !== 'off';
        const dim = (sim.equip.lightIntensity ?? 100) / 100;
        f.swimUniforms.uCausticStrength.value = lampOn ? (0.24 * dim) : 0.02;
      }

      f.finPhase += dt * f.currentPecFreq;
      const pecRow = Math.sin(f.finPhase);
      f.leftPecPivot.rotation.y = f.currentPecSpread + pecRow * 0.36;
      f.leftPecPivot.rotation.z = f.currentPecDroop + Math.cos(f.finPhase) * 0.14;
      f.rightPecPivot.rotation.y = -f.currentPecSpread - pecRow * 0.36;
      f.rightPecPivot.rotation.z = -f.currentPecDroop - Math.cos(f.finPhase) * 0.14;
    }

    for (let j = foodPellets.length - 1; j >= 0; j--) {
      if (foodPellets[j].eaten) foodPellets.splice(j, 1);
    }
  }

  Aqua.FishBehavior = {
    spawnFish,
    removeFishByUid,
    scoopAllDeadFish,
    emitActionBubbles,
    updateActionBubbles,
    tapTankGlass,
    triggerFishAction,
    updateFishes
  };
})(window.Aqua = window.Aqua || {});
