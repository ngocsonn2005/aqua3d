/**
 * 3D Outside Environment Builder: Aquarium Cabinet Stand, Living Room,
 * Zen Patio, and Minimal Studio surrounding the fish tank.
 * Uses InstancedMesh and per-theme Group caching for instant, zero-lag switching.
 */
(function (Aqua) {
  'use strict';

  function createWoodTexture(baseHex = '#4a3222', grainHex = '#2a1a10') {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 65; i++) {
      const y = (i / 65) * 256;
      ctx.strokeStyle = i % 3 === 0 ? grainHex : 'rgba(255,220,180,0.06)';
      ctx.lineWidth = 1 + Math.random() * 2.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(85, y + (Math.random() - 0.5) * 10, 170, y + (Math.random() - 0.5) * 10, 256, y);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    return tex;
  }

  let cachedWoodTex = null;
  let cachedLightWoodTex = null;
  const roomCache = {};
  const roomMeta = {};

  function getWoodTex() {
    if (!cachedWoodTex) cachedWoodTex = createWoodTexture('#3b271a', 'rgba(20,10,5,0.45)');
    return cachedWoodTex;
  }

  function getLightWoodTex() {
    if (!cachedLightWoodTex) cachedLightWoodTex = createWoodTexture('#6b4e38', 'rgba(40,24,14,0.32)');
    return cachedLightWoodTex;
  }

  function buildCabinetStand(parentGroup, floorY, themeId) {
    const { TANK } = Aqua.Config;
    const group = new THREE.Group();
    const tankBottomY = -TANK.H / 2 - 0.52;
    const cabH = Math.max(4, tankBottomY - floorY);
    const cabW = TANK.W + 0.8;
    const cabD = TANK.D + 0.8;

    const isStudio = themeId === 'studio';
    const isZen = themeId === 'zen_patio';

    const cabMat = new THREE.MeshStandardMaterial({
      map: isStudio ? null : getWoodTex(),
      color: isStudio ? 0x111827 : (isZen ? 0x5c422c : 0x4b3324),
      roughness: isStudio ? 0.35 : 0.65,
      metalness: isStudio ? 0.45 : 0.08
    });

    const body = new THREE.Mesh(new THREE.BoxGeometry(cabW, cabH, cabD), cabMat);
    body.position.set(0, floorY + cabH / 2, 0);
    body.receiveShadow = true;
    group.add(body);

    const doorMat = new THREE.MeshStandardMaterial({
      map: isStudio ? null : getWoodTex(),
      color: isStudio ? 0x1e293b : (isZen ? 0x4e3724 : 0x3d281b),
      roughness: 0.52,
      metalness: isStudio ? 0.35 : 0.1
    });
    const handleMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.85 });

    const doorCount = 4;
    const doorW = (cabW - 1.2) / doorCount - 0.16;
    const doorH = cabH - 0.85;
    for (let i = 0; i < doorCount; i++) {
      const dx = -cabW / 2 + 0.6 + doorW / 2 + i * (doorW + 0.16);
      const door = new THREE.Mesh(new THREE.BoxGeometry(doorW, doorH, 0.14), doorMat);
      door.position.set(dx, floorY + cabH / 2 + 0.1, cabD / 2 + 0.05);
      group.add(door);

      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.35, 0.12), handleMat);
      const hx = i % 2 === 0 ? dx + doorW * 0.36 : dx - doorW * 0.36;
      handle.position.set(hx, floorY + cabH * 0.62, cabD / 2 + 0.14);
      group.add(handle);
    }

    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(cabW - 0.6, 0.55, cabD - 0.6),
      new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.7 })
    );
    plinth.position.set(0, floorY + 0.28, 0);
    group.add(plinth);

    // Pressurized CO2 Cylinder + Dual-Gauge Regulator next to cabinet
    const co2Group = new THREE.Group();
    const cylMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.85 });
    const valveMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.3, metalness: 0.8 });
    const tankCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 4.4, 18), cylMat);
    tankCyl.position.y = 2.2;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.68, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), cylMat);
    dome.position.y = 4.4;
    const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.75, 10), valveMat);
    valve.position.y = 5.3;
    const gauge = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 14), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }));
    gauge.rotation.x = Math.PI / 2;
    gauge.position.set(0.32, 5.42, 0.15);
    co2Group.add(tankCyl, dome, valve, gauge);
    co2Group.position.set(-cabW / 2 - 1.35, floorY, -1.5);
    group.add(co2Group);
    parentGroup.add(group);
    return group;
  }

  function buildPottedPlant(x, y, z, scale = 1, isBonsai = false) {
    const pGroup = new THREE.Group();
    const potMat = new THREE.MeshStandardMaterial({ color: isBonsai ? 0x334155 : 0xd6cfc2, roughness: 0.75 });
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(1.15 * scale, 0.85 * scale, 1.8 * scale, 16), potMat);
    pot.position.y = 0.9 * scale;
    pGroup.add(pot);

    const soil = new THREE.Mesh(
      new THREE.CylinderGeometry(1.05 * scale, 1.05 * scale, 0.15 * scale, 14),
      new THREE.MeshStandardMaterial({ color: 0x291d14, roughness: 0.95 })
    );
    soil.position.y = 1.76 * scale;
    pGroup.add(soil);

    const stemMat = new THREE.MeshStandardMaterial({ color: 0x4d3726, roughness: 0.88 });
    const leafMat = new THREE.MeshStandardMaterial({
      color: isBonsai ? 0x15803d : 0x228b4a,
      roughness: 0.58,
      side: THREE.DoubleSide
    });

    const leafCount = isBonsai ? 12 : 8;
    for (let i = 0; i < leafCount; i++) {
      const ang = (i / leafCount) * Math.PI * 2 + (i % 2) * 0.3;
      const h = (2.1 + (i % 3) * 1.1) * scale;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * scale, 0.09 * scale, h, 6), stemMat);
      stem.position.set(Math.cos(ang) * 0.25 * scale, 1.75 * scale + h * 0.45, Math.sin(ang) * 0.25 * scale);
      stem.rotation.z = -Math.cos(ang) * (0.28 + (i % 3) * 0.12);
      stem.rotation.x = Math.sin(ang) * (0.28 + (i % 3) * 0.12);
      pGroup.add(stem);

      const leaf = new THREE.Mesh(
        isBonsai ? new THREE.IcosahedronGeometry(0.62 * scale, 1) : new THREE.SphereGeometry(0.75 * scale, 8, 6),
        leafMat
      );
      leaf.scale.set(1.2, 0.24, 0.9);
      leaf.position.set(
        Math.cos(ang) * (0.9 + (i % 2) * 0.45) * scale,
        1.75 * scale + h * 0.9,
        Math.sin(ang) * (0.9 + (i % 2) * 0.45) * scale
      );
      leaf.rotation.y = -ang;
      pGroup.add(leaf);
    }

    pGroup.position.set(x, y, z);
    return pGroup;
  }

  function buildFloorLamp(x, y, z, meta) {
    const lampGroup = new THREE.Group();
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.78 });

    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.45, 0.22, 18), metalMat);
    base.position.y = 0.11;
    lampGroup.add(base);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 15.5, 10), metalMat);
    pole.position.y = 7.85;
    lampGroup.add(pole);

    const shadeMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xffb347,
      emissiveIntensity: 0.35,
      roughness: 0.5,
      side: THREE.DoubleSide
    });
    meta.shadeMat = shadeMat;

    const shade = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.75, 2.2, 18, 1, true), shadeMat);
    shade.position.y = 15.2;
    lampGroup.add(shade);

    meta.lampPos = [x, y + 14.8, z];
    lampGroup.position.set(x, y, z);
    return lampGroup;
  }

  function buildLivingRoom(group, floorY, meta) {
    const floorMat = new THREE.MeshStandardMaterial({
      map: getLightWoodTex(),
      color: 0x8b6b50,
      roughness: 0.62,
      metalness: 0.05
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(110, 95), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = floorY;
    floor.receiveShadow = true;
    group.add(floor);

    const rug = new THREE.Mesh(
      new THREE.BoxGeometry(36, 0.08, 18),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.96 })
    );
    rug.position.set(0, floorY + 0.04, 10.5);
    rug.receiveShadow = true;
    group.add(rug);

    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x1e2533,
      roughness: 0.88,
      side: THREE.FrontSide
    });
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(110, 44), wallMat);
    backWall.position.set(0, floorY + 22, -17.5);
    group.add(backWall);
    meta.wallMat = wallMat;

    const panelBack = new THREE.Mesh(
      new THREE.BoxGeometry(37.5, 38, 0.25),
      new THREE.MeshStandardMaterial({ color: 0x171b24, roughness: 0.9 })
    );
    panelBack.position.set(0, floorY + 19, -17.35);
    group.add(panelBack);

    // Instanced wood accent slats (single draw call)
    const slatMat = new THREE.MeshStandardMaterial({ map: getWoodTex(), color: 0x3b2c22, roughness: 0.82 });
    const slatXs = [];
    for (let sx = -18; sx <= 18; sx += 1.05) slatXs.push(sx);
    const slats = new THREE.InstancedMesh(new THREE.BoxGeometry(0.86, 38, 0.24), slatMat, slatXs.length);
    const dummy = new THREE.Object3D();
    slatXs.forEach((sx, idx) => {
      dummy.position.set(sx, floorY + 19, -17.18);
      dummy.updateMatrix();
      slats.setMatrixAt(idx, dummy.matrix);
    });
    slats.instanceMatrix.needsUpdate = true;
    group.add(slats);

    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(110, 0.9, 0.3),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.5 })
    );
    trim.position.set(0, floorY + 0.45, -16.3);
    group.add(trim);

    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.5 });

    // Left wall: 3D Architectural Weather Window (Rain / Starry / Clear Sky)
    const winGroup = new THREE.Group();
    const winW = 9.2, winH = 11.2;
    const winOuter = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.8, winH + 0.8, 0.3), frameMat);
    winGroup.add(winOuter);

    const skyMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const skyPane = new THREE.Mesh(new THREE.PlaneGeometry(winW, winH), skyMat);
    skyPane.position.z = 0.17;
    winGroup.add(skyPane);
    meta.weatherSkyMat = skyMat;

    // Animated rain streaks inside window
    const rainCount = 50;
    const rainPos = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * (winW - 0.8);
      const ry = (Math.random() - 0.5) * (winH - 1.2);
      rainPos[i * 6] = rx; rainPos[i * 6 + 1] = ry; rainPos[i * 6 + 2] = 0.20;
      rainPos[i * 6 + 3] = rx - 0.14; rainPos[i * 6 + 4] = ry - 0.65; rainPos[i * 6 + 5] = 0.20;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const rainLines = new THREE.LineSegments(
      rainGeo,
      new THREE.LineBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.72 })
    );
    rainLines.visible = false;
    winGroup.add(rainLines);
    meta.weatherRain = rainLines;

    // Twinkling stars inside window
    const starCount = 45;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPos[i * 3] = (Math.random() - 0.5) * (winW - 0.8);
      starPos[i * 3 + 1] = (Math.random() - 0.5) * (winH - 0.8);
      starPos[i * 3 + 2] = 0.20;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starPoints = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xfef9c3, size: 0.24, transparent: true, opacity: 0.9 })
    );
    starPoints.visible = false;
    winGroup.add(starPoints);
    meta.weatherStars = starPoints;

    // Window mullions + semi-transparent glass pane
    const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.24, winH, 0.24), frameMat);
    mullionV.position.z = 0.22;
    const mullionH = new THREE.Mesh(new THREE.BoxGeometry(winW, 0.24, 0.24), frameMat);
    mullionH.position.z = 0.22;
    winGroup.add(mullionV, mullionH);
    winGroup.position.set(-27, 4.8, -16.25);
    group.add(winGroup);

    // Right wall: Framed minimalist art
    const frame = new THREE.Mesh(new THREE.BoxGeometry(7.2, 9.2, 0.25), frameMat);
    frame.position.set(27, 4.5, -16.2);
    group.add(frame);

    const canvas = new THREE.Mesh(
      new THREE.PlaneGeometry(6.2, 8.2),
      new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.8 })
    );
    canvas.position.set(27, 4.5, -16.05);
    group.add(canvas);

    group.add(buildPottedPlant(-20.5, floorY, -6.5, 1.55, false));
    group.add(buildFloorLamp(20.5, floorY, -8.5, meta));

    const tableGroup = new THREE.Group();
    const top = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 2.6, 0.24, 20),
      new THREE.MeshStandardMaterial({ map: getWoodTex(), color: 0x4f3626, roughness: 0.55 })
    );
    top.position.y = 5.4;
    tableGroup.add(top);
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.35, 5.4, 10),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.7 })
    );
    leg.position.y = 2.7;
    tableGroup.add(leg);
    const bottle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.48, 1.5, 12),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25, metalness: 0.1 })
    );
    bottle.position.set(-0.5, 6.25, 0.3);
    tableGroup.add(bottle);
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.3, 0.75, 12),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4 })
    );
    cup.position.set(0.65, 5.88, -0.35);
    tableGroup.add(cup);
    tableGroup.position.set(20.2, floorY, 2.2);
    group.add(tableGroup);
  }

  function buildZenPatio(group, floorY, meta) {
    const deck = new THREE.Mesh(
      new THREE.PlaneGeometry(110, 95),
      new THREE.MeshStandardMaterial({ map: getWoodTex(), color: 0x6f523b, roughness: 0.75 })
    );
    deck.rotation.x = -Math.PI / 2;
    deck.position.y = floorY;
    deck.receiveShadow = true;
    group.add(deck);

    const gravelStrip = new THREE.Mesh(
      new THREE.BoxGeometry(75, 0.14, 12),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.95 })
    );
    gravelStrip.position.set(0, floorY + 0.07, -12.5);
    group.add(gravelStrip);

    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(90, 34),
      new THREE.MeshStandardMaterial({ color: 0x1c2520, roughness: 0.9, side: THREE.FrontSide })
    );
    wall.position.set(0, floorY + 17, -19.5);
    group.add(wall);
    meta.wallMat = wall.material;

    // Instanced bamboo stalks (single draw call)
    const bambooMat = new THREE.MeshStandardMaterial({ color: 0x4b5936, roughness: 0.7 });
    const bambooXs = [];
    for (let bx = -24; bx <= 24; bx += 0.92) bambooXs.push(bx);
    const stalks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.32, 0.34, 28, 8), bambooMat, bambooXs.length);
    const dummy = new THREE.Object3D();
    bambooXs.forEach((bx, idx) => {
      dummy.position.set(bx, floorY + 14, -19.1);
      dummy.updateMatrix();
      stalks.setMatrixAt(idx, dummy.matrix);
    });
    stalks.instanceMatrix.needsUpdate = true;
    group.add(stalks);

    group.add(buildPottedPlant(-20.0, floorY, -5.0, 1.45, true));

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.9 });
    const lantern = new THREE.Group();
    const lBase = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 1.2, 6), stoneMat);
    lBase.position.y = 0.6;
    const lPost = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 5.2, 8), stoneMat);
    lPost.position.y = 3.8;
    const lBox = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.6, 1.5), stoneMat);
    lBox.position.y = 7.0;
    const lGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xffa726,
      emissiveIntensity: 0.7
    });
    meta.shadeMat = lGlowMat;
    const lCore = new THREE.Mesh(new THREE.SphereGeometry(0.48, 10, 10), lGlowMat);
    lCore.position.y = 7.0;
    const lRoof = new THREE.Mesh(new THREE.ConeGeometry(2.1, 1.3, 6), stoneMat);
    lRoof.position.y = 8.45;

    lantern.add(lBase, lPost, lBox, lCore, lRoof);
    lantern.position.set(19.5, floorY, -6.0);
    group.add(lantern);
    meta.lampPos = [19.5, floorY + 7.0, -6.0];
  }

  function buildStudioScene(group, floorY) {
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(48, 48),
      new THREE.MeshStandardMaterial({ color: 0x0b1220, roughness: 0.45, metalness: 0.35 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = floorY;
    floor.receiveShadow = true;
    group.add(floor);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(19.5, 20.0, 64),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.25, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = floorY + 0.03;
    group.add(ring);
  }

  function build(themeId = 'living_room') {
    const { sim, runtime } = Aqua.State;
    const { scene } = runtime;
    if (!scene) return;

    sim.setup.roomTheme = themeId;

    // Hide any currently active cached room in O(1) without touching scene lights
    Object.keys(roomCache).forEach((k) => {
      if (roomCache[k]) roomCache[k].visible = false;
    });

    if (themeId === 'none') {
      runtime.roomGroup = null;
      runtime.roomLampShadeMat = null;
      runtime.roomWallMat = null;
      if (runtime.roomLampLight) runtime.roomLampLight.intensity = 0;
      return;
    }

    if (!roomCache[themeId]) {
      const group = new THREE.Group();
      const meta = { shadeMat: null, wallMat: null, lampPos: null, cabinetGroup: null };
      const floorY = -15.6;

      meta.cabinetGroup = buildCabinetStand(group, floorY, themeId);
      if (themeId === 'living_room') buildLivingRoom(group, floorY, meta);
      else if (themeId === 'zen_patio') buildZenPatio(group, floorY, meta);
      else if (themeId === 'studio') buildStudioScene(group, floorY);

      scene.add(group);
      roomCache[themeId] = group;
      roomMeta[themeId] = meta;
    }

    roomCache[themeId].visible = true;
    runtime.roomGroup = roomCache[themeId];
    const activeMeta = roomMeta[themeId];
    runtime.roomLampShadeMat = activeMeta.shadeMat;
    runtime.roomWallMat = activeMeta.wallMat;

    if (runtime.roomLampLight) {
      if (activeMeta.lampPos) {
        runtime.roomLampLight.position.set(...activeMeta.lampPos);
      } else {
        runtime.roomLampLight.intensity = 0;
      }
    }

    applyLightMode(sim.equip.lightMode || 'day');
  }

  function setWeather(weatherId = 'clear') {
    const { sim } = Aqua.State;
    sim.setup.weather = weatherId;
    applyLightMode(sim.equip.lightMode || 'day');
    document.querySelectorAll('[data-weather]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.weather === weatherId);
    });
  }

  function updateWeather(dt, elapsed) {
    const { sim } = Aqua.State;
    const activeMeta = roomMeta[sim.setup.roomTheme];
    if (!activeMeta) return;
    const weather = sim.setup.weather || 'clear';

    if (activeMeta.weatherRain && weather === 'rain') {
      const attr = activeMeta.weatherRain.geometry.attributes.position;
      for (let i = 0; i < attr.count; i += 2) {
        let y0 = attr.getY(i) - 11.5 * dt;
        let x0 = attr.getX(i) - 2.4 * dt;
        if (y0 < -5.2) {
          y0 = 5.2;
          x0 = (Math.random() - 0.5) * 8.2;
        }
        attr.setXY(i, x0, y0);
        attr.setXY(i + 1, x0 - 0.14, y0 - 0.65);
      }
      attr.needsUpdate = true;
    }

    if (activeMeta.weatherStars && activeMeta.weatherStars.visible) {
      activeMeta.weatherStars.material.opacity = 0.65 + Math.sin(elapsed * 2.4) * 0.28;
    }
  }

  function applyLightMode(modeKey) {
    const { sim, runtime } = Aqua.State;
    if (!runtime.roomGroup) {
      if (runtime.roomLampLight) runtime.roomLampLight.intensity = 0;
      return;
    }

    const activeMeta = roomMeta[sim.setup.roomTheme];
    const lampPower = { day: 0.15, sunset: 0.95, night: 1.45, off: 1.65 };
    const shadeEmissive = { day: 0.15, sunset: 0.75, night: 1.15, off: 1.25 };

    if (runtime.roomLampLight) {
      runtime.roomLampLight.intensity = activeMeta?.lampPos ? (lampPower[modeKey] ?? 0.5) : 0;
    }
    if (runtime.roomLampShadeMat) {
      runtime.roomLampShadeMat.emissiveIntensity = shadeEmissive[modeKey] ?? 0.5;
    }
    if (runtime.roomWallMat) {
      const wallColors = {
        day: 0x283244,
        sunset: 0x2e2238,
        night: 0x101726,
        off: 0x090d16
      };
      runtime.roomWallMat.color.setHex(wallColors[modeKey] || 0x283244);
    }

    const weather = sim.setup.weather || 'clear';
    if (activeMeta?.weatherSkyMat) {
      const skyMap = {
        clear: { day: 0x38bdf8, sunset: 0xf97316, night: 0x091534, off: 0x04091a },
        rain: { day: 0x334155, sunset: 0x3b2f4a, night: 0x0f172a, off: 0x060b16 },
        starry: { day: 0x0c1b44, sunset: 0x1e1b4b, night: 0x040a1e, off: 0x020510 }
      };
      const pal = skyMap[weather] || skyMap.clear;
      activeMeta.weatherSkyMat.color.setHex(pal[modeKey] || pal.day);
    }
    if (activeMeta?.weatherRain) {
      activeMeta.weatherRain.visible = weather === 'rain';
    }
    if (activeMeta?.weatherStars) {
      activeMeta.weatherStars.visible = weather === 'starry' || (weather === 'clear' && (modeKey === 'night' || modeKey === 'off'));
    }
  }

  function syncTankDimensions() {
    const floorY = -15.6;
    Object.keys(roomCache).forEach((themeId) => {
      const group = roomCache[themeId];
      const meta = roomMeta[themeId];
      if (!group || !meta) return;
      if (meta.cabinetGroup) group.remove(meta.cabinetGroup);
      meta.cabinetGroup = buildCabinetStand(group, floorY, themeId);
    });
  }

  Aqua.RoomScene = { build, applyLightMode, syncTankDimensions, setWeather, updateWeather };
})(window.Aqua = window.Aqua || {});
