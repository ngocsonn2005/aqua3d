/**
 * Customizable Aquascape & Equipment Manager:
 * - Manages substrate materials, rear glass backdrop, movable hardware (filter, heater,
 *   air stone, LED bar), and movable scenery props (rocks, driftwood, corals, seaweeds, decor).
 * - Supports 1-click preset layouts, adding/removing/duplicating props, and interactive
 *   3D raycast selection + drag-and-drop positioning inside the tank.
 */
(function (Aqua) {
  'use strict';

  let nextSetupUid = 1;
  const backdropTexCache = {};
  const rockGeoCache = {};

  function getBackdropTexture(backdropId, topHex, bottomHex) {
    if (backdropTexCache[backdropId]) return backdropTexCache[backdropId];
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, topHex);
    grad.addColorStop(1, bottomHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 256);
    backdropTexCache[backdropId] = new THREE.CanvasTexture(canvas);
    return backdropTexCache[backdropId];
  }

  function getBackdropMesh() {
    const { TANK } = Aqua.Config;
    const { runtime } = Aqua.State;
    if (!runtime.backdropMesh) {
      const geo = new THREE.PlaneGeometry(TANK.W - 0.14, TANK.H - 0.14);
      const mat = new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(0, 0, -TANK.D / 2 + 0.02);
      runtime.scene.add(mesh);
      runtime.backdropMesh = mesh;
    }
    return runtime.backdropMesh;
  }

  function applyBackdrop(backdropId) {
    const { BACKDROPS } = Aqua.AquascapeConfig;
    const { sim } = Aqua.State;
    const cfg = BACKDROPS[backdropId] || BACKDROPS.none;
    sim.setup.backdrop = cfg.id;

    const mesh = getBackdropMesh();
    if (cfg.mode === 'none') {
      mesh.visible = false;
    } else {
      mesh.visible = true;
      mesh.material.map = getBackdropTexture(cfg.id, cfg.top, cfg.bottom);
      mesh.material.opacity = cfg.opacity;
      mesh.material.needsUpdate = true;
    }
  }

  function applySubstrate(substrateId) {
    const { TANK } = Aqua.Config;
    const { SUBSTRATES } = Aqua.AquascapeConfig;
    const { sim, runtime } = Aqua.State;
    const cfg = SUBSTRATES[substrateId] || SUBSTRATES.sand;
    sim.setup.substrate = cfg.id;

    if (runtime.sandMesh) {
      runtime.sandMesh.material.color.setHex(cfg.tint);
      runtime.sandMesh.material.roughness = cfg.roughness;
    }
    if (runtime.sandBlock) {
      runtime.sandBlock.material.color.setHex(cfg.blockColor);
    }

    if (runtime.pebblesMesh) {
      const pCol = new THREE.Color();
      for (let i = 0; i < runtime.pebblesMesh.count; i++) {
        pCol.setHex(cfg.pebblePalette[i % cfg.pebblePalette.length]);
        runtime.pebblesMesh.setColorAt(i, pCol);
      }
      if (runtime.pebblesMesh.instanceColor) runtime.pebblesMesh.instanceColor.needsUpdate = true;
    }
  }

  let cachedBeamTex = null;

  function getLampBeamTexture() {
    if (cachedBeamTex) return cachedBeamTex;
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.92)');
    grad.addColorStop(0.25, 'rgba(255, 255, 255, 0.52)');
    grad.addColorStop(0.7, 'rgba(255, 255, 255, 0.16)');
    grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 256);
    cachedBeamTex = new THREE.CanvasTexture(canvas);
    return cachedBeamTex;
  }

  function registerPickable(group, setupItem) {
    const { runtime } = Aqua.State;
    group.traverse((child) => {
      if (child.isMesh && !child.userData.ignorePick) {
        child.userData.setupRef = setupItem;
        runtime.setupPickMeshes.push(child);
      }
    });
  }

  function unregisterPickable(group) {
    const { runtime } = Aqua.State;
    const set = new Set();
    group.traverse((child) => {
      if (child.isMesh) set.add(child);
    });
    runtime.setupPickMeshes = runtime.setupPickMeshes.filter((m) => !set.has(m));
  }

  // --- Geometry Builders for Movable Equipment ---

  function buildFilterMesh(style = 'corner') {
    const { runtime } = Aqua.State;
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.38, metalness: 0.55 });
    const intakeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.65 });

    if (style === 'sponge') {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, 0.55, 16), bodyMat);
      base.position.y = -3.4;
      g.add(base);
      [-0.75, 0.75].forEach((sx) => {
        const sponge = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 3.6, 16), intakeMat);
        sponge.position.set(sx, -1.4, 0);
        g.add(sponge);
      });
      const liftTube = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 5.2, 12), bodyMat);
      liftTube.position.y = 0.2;
      g.add(liftTube);
      const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 1.2, 12), bodyMat);
      spout.rotation.z = Math.PI / 2;
      spout.position.set(-0.6, 2.7, 0);
      g.add(spout);
    } else if (style === 'lily') {
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0xdbeafe, transparent: true, opacity: 0.45, roughness: 0.08, clearcoat: 1.0
      });
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 6.2, 14), glassMat);
      pipe.position.y = 0.3;
      g.add(pipe);
      const lilyBell = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.26, 1.05, 18, 1, true), glassMat);
      lilyBell.rotation.z = Math.PI / 2;
      lilyBell.position.set(-0.65, 3.25, 0);
      g.add(lilyBell);
      const intakeGuard = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 1.3, 14), glassMat);
      intakeGuard.position.y = -3.1;
      g.add(intakeGuard);
    } else {
      const pumpHead = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.2, 1.4), bodyMat);
      pumpHead.position.y = 2.8;
      g.add(pumpHead);
      const spongeCartridge = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 4.8, 16), intakeMat);
      spongeCartridge.position.y = -0.8;
      g.add(spongeCartridge);
      for (let r = 0; r < 5; r++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.035, 8, 20), bodyMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = -2.6 + r * 0.9;
        g.add(ring);
      }
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.35, 14), bodyMat);
      nozzle.rotation.z = Math.PI / 2;
      nozzle.position.set(-1.15, 3.3, 0.2);
      g.add(nozzle);
      const nozzleFlare = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.19, 0.35, 14, 1, true), bodyMat);
      nozzleFlare.rotation.z = Math.PI / 2;
      nozzleFlare.position.set(-1.9, 3.3, 0.2);
      g.add(nozzleFlare);
    }

    runtime.filterLedMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
    const fLed = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), runtime.filterLedMat);
    fLed.position.set(0, 3.2, 0.72);
    g.add(fLed);

    const streamGeo = new THREE.ConeGeometry(0.55, 4.2, 16, 1, true);
    streamGeo.rotateZ(Math.PI / 2);
    runtime.filterStreamMesh = new THREE.Mesh(
      streamGeo,
      new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })
    );
    runtime.filterStreamMesh.position.set(-3.4, 3.25, 0.2);
    g.add(runtime.filterStreamMesh);
    return g;
  }

  function buildHeaterMesh(style = 'glass') {
    const { runtime } = Aqua.State;
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.55 });
    const isTitanium = style === 'titanium';

    const tubeMat = isTitanium
      ? new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.78 })
      : new THREE.MeshPhysicalMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.36, roughness: 0.1, metalness: 0.1 });

    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 5.8, 16), tubeMat);
    g.add(tube);

    runtime.heaterCoilMat = new THREE.MeshStandardMaterial({ color: 0x475569, emissive: 0xff3b00, emissiveIntensity: 0.1, roughness: 0.4 });
    const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 4.4, 12), runtime.heaterCoilMat);
    coil.position.y = -0.3;
    g.add(coil);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.9, 16), bodyMat);
    cap.position.y = 3.1;
    g.add(cap);

    const bottomGuard = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.55, 16), bodyMat);
    bottomGuard.position.y = -2.85;
    g.add(bottomGuard);

    const dialRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.35, 0.03, 8, 20),
      new THREE.MeshStandardMaterial({ color: isTitanium ? 0xf97316 : 0x38bdf8, emissive: isTitanium ? 0xea580c : 0x0ea5e9, emissiveIntensity: 0.45 })
    );
    dialRing.rotation.x = Math.PI / 2;
    dialRing.position.y = 2.75;
    g.add(dialRing);

    runtime.heaterLedMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    const hLed = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), runtime.heaterLedMat);
    hLed.position.set(0, 3.1, 0.35);
    g.add(hLed);

    g.rotation.z = -0.18;
    return g;
  }

  function buildAirStoneMesh(style = 'cylinder') {
    const g = new THREE.Group();
    if (style === 'disc') {
      const rim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.75, 0.82, 0.26, 20),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 })
      );
      const stone = new THREE.Mesh(
        new THREE.CylinderGeometry(0.65, 0.65, 0.29, 20),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.95 })
      );
      g.add(rim, stone);
    } else {
      const stone = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.52, 0.42, 14),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.95 })
      );
      g.add(stone);
    }
    return g;
  }

  function syncLightBarSpotPositions(cfg) {
    const { runtime } = Aqua.State;
    const style = cfg.style || 'slim';
    const lx = cfg.x || 0;
    const ly = cfg.y || 8.55;
    const lz = cfg.z || 0;
    const rotY = cfg.rotY || 0;
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);

    const offsets = style === 'pendant' ? [-6.5, 6.5] : (style === 'none' ? [] : [-7.2, 0, 7.2]);
    const angle = style === 'pendant' ? 0.56 : 0.62;
    runtime.activeSpotCount = offsets.length;

    if (runtime.tankSpotLights) {
      runtime.tankSpotLights.forEach((spot, idx) => {
        if (idx < offsets.length) {
          const ox = offsets[idx];
          const wx = lx + ox * cosR;
          const wz = lz - ox * sinR;
          spot.position.set(wx, ly - 0.3, wz);
          spot.target.position.set(wx, -16.5, wz);
          spot.angle = angle;
        } else {
          spot.intensity = 0;
        }
      });
    }
    if (runtime.tankFillLight) {
      runtime.tankFillLight.position.set(lx, ly - 3.5, lz);
    }
  }

  function buildLightBarMesh(style = 'slim') {
    const { TANK } = Aqua.Config;
    const { runtime } = Aqua.State;
    const g = new THREE.Group();

    runtime.tankLightBeams = [];

    const ledFrameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.28, metalness: 0.82 });
    const bracketMat = new THREE.MeshPhysicalMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.42, roughness: 0.08, clearcoat: 1.0 });

    runtime.ledBarMat = new THREE.MeshStandardMaterial({
      color: 0xe0f7ff,
      emissive: 0xe0f7ff,
      emissiveIntensity: 1.4,
      roughness: 0.2
    });

    if (style === 'none') {
      return g;
    }

    const beamTex = getLampBeamTexture();

    const addBeam = (px, topR, botR, beamH) => {
      const beamMat = new THREE.MeshBasicMaterial({
        map: beamTex,
        color: 0xc8f4ff,
        transparent: true,
        opacity: 0.14,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(topR, botR, beamH, 20, 1, true),
        beamMat
      );
      beam.position.set(px, -0.25 - beamH / 2, 0);
      beam.userData.ignorePick = true;
      g.add(beam);
      runtime.tankLightBeams.push(beam);
    };

    if (style === 'pendant') {
      [-6.5, 6.5].forEach((px) => {
        const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4.2, 8), ledFrameMat);
        cord.position.set(px, 2.2, 0);
        g.add(cord);

        const dome = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.45, 0.9, 18), ledFrameMat);
        dome.position.set(px, 0.25, 0);
        g.add(dome);

        const lens = new THREE.Mesh(new THREE.CylinderGeometry(1.28, 1.28, 0.1, 18), runtime.ledBarMat);
        lens.position.set(px, -0.2, 0);
        g.add(lens);

        addBeam(px, 1.15, 6.0, 15.2);
      });
    } else {
      const ledHousing = new THREE.Mesh(new THREE.BoxGeometry(TANK.W - 2.4, 0.28, 1.35), ledFrameMat);
      g.add(ledHousing);

      const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(TANK.W - 3.0, 0.08, 0.92), runtime.ledBarMat);
      ledStrip.position.y = -0.15;
      g.add(ledStrip);

      [-TANK.W / 2 + 1.4, TANK.W / 2 - 1.4].forEach((bx) => {
        const stand = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.15, 0.72), bracketMat);
        stand.position.set(bx, -0.49, 0);
        g.add(stand);
      });

      [-7.2, 0, 7.2].forEach((sx) => {
        addBeam(sx, 1.2, 4.4, 14.5);
      });
    }

    return g;
  }

  function createEquipmentItem(key, cfg) {
    const { TANK } = Aqua.Config;
    const { EQUIP_META } = Aqua.AquascapeConfig;
    const { runtime } = Aqua.State;
    const getSandHeight = Aqua.SceneBuilder.getSandHeight;

    let mesh = null;
    if (key === 'filter') mesh = buildFilterMesh(cfg.style);
    else if (key === 'heater') mesh = buildHeaterMesh(cfg.style);
    else if (key === 'airStone') mesh = buildAirStoneMesh(cfg.style);
    else if (key === 'lightBar') {
      mesh = buildLightBarMesh(cfg.style);
      syncLightBarSpotPositions(cfg);
    }

    if (key === 'airStone') {
      const sy = TANK.SAND_Y + getSandHeight(cfg.x, cfg.z) + 0.22 + (cfg.y || 0);
      mesh.position.set(cfg.x, sy, cfg.z);
      runtime.airStonePos = new THREE.Vector3(cfg.x, sy, cfg.z);
    } else {
      mesh.position.set(cfg.x, cfg.y, cfg.z);
      mesh.rotation.y = cfg.rotY || 0;
    }

    const item = {
      uid: `equip_${key}`,
      category: 'equip',
      equipKey: key,
      type: key,
      name: EQUIP_META[key].label,
      group: mesh,
      data: { ...cfg }
    };

    runtime.tankObjectsGroup.add(mesh);
    registerPickable(mesh, item);
    runtime.equipmentItems[key] = item;
    return item;
  }

  function rebuildEquipment(key) {
    const { runtime } = Aqua.State;
    const existing = runtime.equipmentItems[key];
    if (!existing) return;
    const cfg = { ...existing.data };
    const wasSelected = runtime.selectedSetupItem === existing;
    unregisterPickable(existing.group);
    runtime.tankObjectsGroup.remove(existing.group);
    const created = createEquipmentItem(key, cfg);
    if (wasSelected) selectItem(created);
    if (key === 'lightBar') {
      Aqua.PanelUI.applyLightMode(Aqua.State.sim.equip.lightMode || 'day', false);
    }
  }

  // --- Geometry Builders for Movable Scenery Props ---

  function createSculptedRockGeo(seed, smooth = false) {
    const variant = `${smooth ? 'b' : 's'}_${Math.abs(Math.round(seed * 10)) % 4}`;
    if (rockGeoCache[variant]) return rockGeoCache[variant];

    const geo = new THREE.IcosahedronGeometry(1, smooth ? 2 : 3);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const strata = smooth
        ? Math.sin(vx * 2.2 + seed) * 0.08 + Math.cos(vz * 2.5 - seed) * 0.08
        : Math.sin(vy * 6.5 + seed) * 0.09 + Math.cos(vx * 3.4 - vz * 2.8 + seed * 1.7) * 0.14;
      const ridge = smooth ? 0 : Math.sin(vx * 7.2 + vy * 5.1 + seed * 2.3) * 0.06;
      const n = 1.0 + strata + ridge;
      const flatBottom = vy < -0.35 ? 0.68 : 1.0;
      pos.setXYZ(i, vx * n, vy * n * flatBottom, vz * n);
    }
    geo.computeVertexNormals();
    rockGeoCache[variant] = geo;
    return geo;
  }

  function buildPropMesh(spec, seedIndex) {
    const { runtime } = Aqua.State;
    const g = new THREE.Group();
    const rockTex = Aqua.Textures.createRockTexture();
    const barkTex = Aqua.Textures.createBarkTexture();
    const type = spec.type;
    const col = spec.color || 0x64748b;
    const emi = spec.emissive || 0x000000;

    if (type === 'rock_slate' || type === 'rock_boulder' || type === 'rock_lava') {
      const isBoulder = type === 'rock_boulder';
      const isLava = type === 'rock_lava';
      const geo = createSculptedRockGeo(seedIndex * 1.37 + 0.5, isBoulder);
      const mat = new THREE.MeshStandardMaterial({
        map: rockTex,
        color: col,
        roughness: isLava ? 0.95 : (isBoulder ? 0.68 : 0.84),
        metalness: 0.05
      });
      const rock = new THREE.Mesh(geo, mat);
      rock.scale.set(1.15, isBoulder ? 0.72 : 0.88, 0.95);
      rock.position.y = isBoulder ? 0.35 : 0.44;
      rock.castShadow = true;
      rock.receiveShadow = true;
      g.add(rock);
    } else if (type === 'driftwood_branch') {
      const woodMat = new THREE.MeshStandardMaterial({ map: barkTex, color: col, roughness: 0.88, metalness: 0.03 });
      const mainTrunk = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-3.6, 0.08, -0.3),
        new THREE.Vector3(-1.6, 1.45, 0.3),
        new THREE.Vector3(1.0, 2.65, -0.4),
        new THREE.Vector3(3.8, 3.45, -1.0)
      ]);
      const trunkMesh = new THREE.Mesh(new THREE.TubeGeometry(mainTrunk, 24, 0.36, 12, false), woodMat);
      trunkMesh.castShadow = true;
      g.add(trunkMesh);

      const sub1 = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.6, 1.85, 0.1),
        new THREE.Vector3(0.2, 3.1, 1.1),
        new THREE.Vector3(1.3, 4.1, 1.5)
      ]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(sub1, 16, 0.16, 10, false), woodMat));

      const sub2 = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.8, 1.35, 0.3),
        new THREE.Vector3(-2.5, 0.7, 1.4),
        new THREE.Vector3(-3.2, 0.15, 2.3)
      ]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(sub2, 12, 0.14, 8, false), woodMat));

      const mossMat = new THREE.MeshStandardMaterial({ color: 0x2d7a3e, emissive: 0x064e3b, emissiveIntensity: 0.15, roughness: 0.92 });
      [
        [-0.6, 2.1, 0.2, 0.4],
        [1.1, 2.85, -0.35, 0.34],
        [-1.6, 1.7, 0.35, 0.36]
      ].forEach(([mx, my, mz, ms]) => {
        const moss = new THREE.Mesh(new THREE.IcosahedronGeometry(ms, 2), mossMat);
        moss.scale.set(1.25, 0.58, 1.1);
        moss.position.set(mx, my, mz);
        g.add(moss);
      });
    } else if (type === 'driftwood_stump') {
      const woodMat = new THREE.MeshStandardMaterial({ map: barkTex, color: col, roughness: 0.9 });
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.1, 3.2, 12), woodMat);
      trunk.position.y = 1.5;
      trunk.rotation.z = 0.14;
      trunk.castShadow = true;
      g.add(trunk);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const rootCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(Math.cos(a) * 0.4, 1.2, Math.sin(a) * 0.4),
          new THREE.Vector3(Math.cos(a) * 1.4, 0.45, Math.sin(a) * 1.4),
          new THREE.Vector3(Math.cos(a) * 2.2, 0.05, Math.sin(a) * 2.2)
        ]);
        g.add(new THREE.Mesh(new THREE.TubeGeometry(rootCurve, 12, 0.2, 8, false), woodMat));
      }
    } else if (type === 'coral_branch') {
      const mat = new THREE.MeshStandardMaterial({ color: col, emissive: emi || col, emissiveIntensity: 0.1, roughness: 0.65 });
      runtime.corals.push(mat);
      for (let i = 0; i < 7; i++) {
        const h = 1.3 + ((i * 37) % 10) * 0.14;
        const rTop = 0.09, rBot = 0.2;
        const branch = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, 8), mat);
        const angle = (i / 7) * Math.PI * 2;
        const tilt = 0.24 + (i % 3) * 0.12;
        branch.position.set(Math.cos(angle) * 0.25, h * 0.45, Math.sin(angle) * 0.25);
        branch.rotation.z = Math.cos(angle) * tilt;
        branch.rotation.x = Math.sin(angle) * tilt;
        const tip = new THREE.Mesh(new THREE.SphereGeometry(rTop * 1.35, 8, 8), mat);
        tip.position.y = h / 2;
        branch.add(tip);
        g.add(branch);
      }
    } else if (type === 'coral_tube') {
      const mat = new THREE.MeshStandardMaterial({ color: col, emissive: emi || col, emissiveIntensity: 0.12, roughness: 0.55, side: THREE.DoubleSide });
      runtime.corals.push(mat);
      for (let i = 0; i < 6; i++) {
        const h = 0.95 + (i % 4) * 0.36;
        const r = 0.16 + (i % 3) * 0.035;
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.15, r * 0.8, h, 10, 1, true), mat);
        const angle = (i / 6) * Math.PI * 2;
        const dist = i === 0 ? 0 : 0.42;
        tube.position.set(Math.cos(angle) * dist, h / 2, Math.sin(angle) * dist);
        tube.rotation.z = ((i % 2) - 0.5) * 0.22;
        g.add(tube);
      }
    } else if (type === 'coral_brain') {
      const geo = new THREE.IcosahedronGeometry(0.85, 2);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
        const bump = 1 + 0.09 * Math.sin(vx * 8) * Math.cos(vy * 8) * Math.sin(vz * 8);
        pos.setXYZ(i, vx * bump, vy * bump * 0.72, vz * bump);
      }
      geo.computeVertexNormals();
      const mat = new THREE.MeshStandardMaterial({ color: col, emissive: emi || col, emissiveIntensity: 0.1, roughness: 0.7 });
      runtime.corals.push(mat);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.y = 0.35;
      g.add(mesh);
    } else if (type === 'seaweed_cluster') {
      const count = 6;
      for (let i = 0; i < count; i++) {
        const height = 2.8 + ((i * 29 + seedIndex * 13) % 10) * 0.42;
        const width = 0.26 + (i % 3) * 0.07;
        const geo = new THREE.PlaneGeometry(width, height, 2, 12);
        geo.translate(0, height / 2, 0);
        const pos = geo.attributes.position;
        const curveSign = i % 2 === 0 ? 1 : -1;
        for (let j = 0; j < pos.count; j++) {
          const y = pos.getY(j);
          const x = pos.getX(j);
          const ratio = Math.max(0, Math.min(1, y / height));
          const taper = Math.sin((1 - ratio * 0.88) * Math.PI * 0.5);
          const centerCrease = Math.abs(x) < 0.01 ? -0.04 : 0.02;
          const arch = Math.pow(ratio, 1.8) * 0.35 * curveSign;
          pos.setXYZ(j, x * taper, y, centerCrease + arch);
        }
        geo.computeVertexNormals();
        const basePositions = new Float32Array(pos.array);

        const blade = new THREE.Mesh(
          geo,
          new THREE.MeshStandardMaterial({
            color: col,
            emissive: 0x064e3b,
            emissiveIntensity: 0.14,
            roughness: 0.64,
            side: THREE.DoubleSide
          })
        );
        const ang = (i / count) * Math.PI * 2;
        const rad = 0.25 + (i % 3) * 0.25;
        blade.position.set(Math.cos(ang) * rad, 0.04, Math.sin(ang) * rad);
        blade.rotation.y = ang * 1.4;
        blade.userData = {
          basePositions,
          height,
          phase: i * 1.1 + seedIndex,
          speed: 1.05 + (i % 3) * 0.25,
          amp: 0.24 + (i % 3) * 0.08
        };
        g.add(blade);
        runtime.seaweeds.push(blade);
      }
    } else if (type === 'moss_cushion') {
      const mossMat = new THREE.MeshStandardMaterial({ color: col, emissive: 0x064e3b, emissiveIntensity: 0.15, roughness: 0.92 });
      const main = new THREE.Mesh(new THREE.IcosahedronGeometry(0.68, 2), mossMat);
      main.scale.set(1.4, 0.45, 1.2);
      main.position.y = 0.2;
      const side = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45, 2), mossMat);
      side.scale.set(1.2, 0.42, 1.1);
      side.position.set(0.55, 0.14, 0.28);
      g.add(main, side);
    } else if (type === 'stone_arch') {
      const stoneMat = new THREE.MeshStandardMaterial({ map: rockTex, color: col, roughness: 0.88 });
      const archCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-2.1, -0.1, 0),
        new THREE.Vector3(-1.7, 2.3, 0.2),
        new THREE.Vector3(0, 3.4, 0),
        new THREE.Vector3(1.7, 2.3, -0.2),
        new THREE.Vector3(2.1, -0.1, 0)
      ]);
      const archMesh = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 22, 0.65, 9, false), stoneMat);
      archMesh.castShadow = true;
      archMesh.receiveShadow = true;
      g.add(archMesh);

      [-2.1, 2.1].forEach((px) => {
        const foot = new THREE.Mesh(createSculptedRockGeo(px), stoneMat);
        foot.scale.set(0.95, 0.7, 0.95);
        foot.position.set(px, 0.35, 0);
        g.add(foot);
      });
    } else if (type === 'amphora') {
      const clayMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.82 });
      const points = [
        new THREE.Vector2(0.01, 0),
        new THREE.Vector2(0.5, 0.12),
        new THREE.Vector2(0.88, 0.85),
        new THREE.Vector2(0.75, 1.55),
        new THREE.Vector2(0.32, 1.95),
        new THREE.Vector2(0.44, 2.35),
        new THREE.Vector2(0.36, 2.35),
        new THREE.Vector2(0.24, 1.95)
      ];
      const jar = new THREE.Mesh(new THREE.LatheGeometry(points, 18), clayMat);
      jar.rotation.z = 1.18;
      jar.position.set(-0.85, 0.78, 0);
      jar.castShadow = true;
      g.add(jar);
    }

    return g;
  }

  function addProp(spec, selectAfter = false, skipSync = false) {
    const { TANK } = Aqua.Config;
    const { PROP_CATALOG } = Aqua.AquascapeConfig;
    const { runtime } = Aqua.State;
    const getSandHeight = Aqua.SceneBuilder.getSandHeight;

    const meta = PROP_CATALOG.find((p) => p.type === spec.type) || PROP_CATALOG[0];
    const uidNum = nextSetupUid++;
    const x = spec.x ?? 0;
    const z = spec.z ?? 0;
    const yOffset = spec.y ?? 0;
    const scale = spec.scale ?? meta.defaultScale ?? 1.0;
    const rotY = spec.rotY ?? 0;

    const data = {
      type: meta.type,
      x,
      y: yOffset,
      z,
      rotY,
      scale,
      color: spec.color ?? meta.color,
      emissive: spec.emissive
    };

    const mesh = buildPropMesh(data, uidNum);
    mesh.position.set(x, TANK.SAND_Y + getSandHeight(x, z) + yOffset, z);
    mesh.rotation.y = rotY;
    mesh.scale.setScalar(scale);

    const item = {
      uid: `prop_${uidNum}`,
      category: 'prop',
      type: meta.type,
      name: `${meta.name} #${uidNum}`,
      group: mesh,
      data
    };

    runtime.tankObjectsGroup.add(mesh);
    registerPickable(mesh, item);
    runtime.propItems.push(item);

    if (!skipSync) {
      rebuildSpatialAnchors();
      if (selectAfter) selectItem(item);
      syncSetupUI();
    }
    return item;
  }

  function rebuildSpatialAnchors() {
    const { runtime } = Aqua.State;
    const obstacles = [];
    const shelters = [];

    runtime.propItems.forEach((item) => {
      const box = new THREE.Box3();
      item.group.traverse((c) => {
        if (c.isMesh && !c.userData.ignorePick) box.expandByObject(c);
      });
      if (box.isEmpty()) return;
      const center = new THREE.Vector3();
      const size = new THREE.Vector3();
      box.getCenter(center);
      box.getSize(size);
      const t = item.type;

      if (t === 'stone_arch') {
        // Hollow center acts as shelter; left & right stone columns are solid obstacles
        shelters.push({ x: center.x, y: center.y - size.y * 0.15, z: center.z, r: Math.max(1.5, size.x * 0.34) });
        obstacles.push({ x: center.x - size.x * 0.36, y: center.y, z: center.z, r: Math.max(0.95, size.x * 0.22) });
        obstacles.push({ x: center.x + size.x * 0.36, y: center.y, z: center.z, r: Math.max(0.95, size.x * 0.22) });
      } else if (t === 'seaweed_cluster') {
        shelters.push({ x: center.x, y: center.y, z: center.z, r: Math.max(1.4, size.x * 0.75) });
      } else if (t === 'driftwood_branch') {
        shelters.push({ x: center.x, y: center.y, z: center.z, r: Math.max(1.6, size.x * 0.35) });
        obstacles.push({ x: center.x, y: center.y, z: center.z, r: Math.max(0.9, Math.min(size.x, size.y) * 0.42) });
      } else if (t !== 'moss_cushion') {
        const rad = Math.max(0.75, Math.min(2.6, Math.max(size.x, size.y, size.z) * 0.44));
        obstacles.push({ x: center.x, y: center.y, z: center.z, r: rad });
      }
    });

    ['filter', 'heater'].forEach((k) => {
      const eq = runtime.equipmentItems[k];
      if (!eq) return;
      const box = new THREE.Box3().setFromObject(eq.group);
      if (box.isEmpty()) return;
      const center = new THREE.Vector3();
      box.getCenter(center);
      obstacles.push({ x: center.x, y: center.y, z: center.z, r: k === 'filter' ? 1.35 : 0.75 });
    });

    runtime.obstacles = obstacles;
    runtime.shelters = shelters;
  }

  function removeProp(uid) {
    const { runtime } = Aqua.State;
    const idx = runtime.propItems.findIndex((p) => p.uid === uid);
    if (idx === -1) return;

    const item = runtime.propItems[idx];
    if (runtime.selectedSetupItem === item) selectItem(null);

    // Detach any animated seaweed blades from runtime.seaweeds
    const bladeSet = new Set();
    item.group.traverse((c) => { if (c.isMesh) bladeSet.add(c); });
    runtime.seaweeds = runtime.seaweeds.filter((b) => !bladeSet.has(b));

    unregisterPickable(item.group);
    runtime.tankObjectsGroup.remove(item.group);
    runtime.propItems.splice(idx, 1);
    rebuildSpatialAnchors();
    syncSetupUI();
  }

  function clearTankPropsAndEquip() {
    const { runtime } = Aqua.State;
    selectItem(null);

    runtime.propItems.forEach((p) => {
      unregisterPickable(p.group);
      runtime.tankObjectsGroup.remove(p.group);
    });
    runtime.propItems = [];
    runtime.seaweeds = [];
    runtime.corals = [];

    Object.values(runtime.equipmentItems).forEach((eq) => {
      unregisterPickable(eq.group);
      runtime.tankObjectsGroup.remove(eq.group);
    });
    runtime.equipmentItems = {};
    runtime.setupPickMeshes = [];
  }

  // --- Selection Gizmo & Position Updates ---

  function ensureSelectionGizmo() {
    const { runtime } = Aqua.State;
    if (!runtime.selectionGizmo) {
      const ringGeo = new THREE.RingGeometry(1.15, 1.38, 36);
      ringGeo.rotateX(-Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const gizmo = new THREE.Mesh(ringGeo, mat);
      gizmo.visible = false;
      runtime.scene.add(gizmo);
      runtime.selectionGizmo = gizmo;
    }
    return runtime.selectionGizmo;
  }

  function updateSelectionGizmo() {
    const { sim, runtime } = Aqua.State;
    const gizmo = ensureSelectionGizmo();
    const sel = runtime.selectedSetupItem;
    if (!sim.setupMode || !sel) {
      gizmo.visible = false;
      return;
    }
    const box = new THREE.Box3();
    sel.group.traverse((child) => {
      if (child.isMesh && !child.userData.ignorePick) {
        box.expandByObject(child);
      }
    });
    if (box.isEmpty()) {
      gizmo.visible = false;
      return;
    }
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const rad = Math.max(0.75, Math.min(4.2, Math.max(size.x, size.z) * 0.46));
    gizmo.scale.setScalar(rad);
    gizmo.position.set(center.x, box.min.y + 0.08, center.z);
    gizmo.visible = true;
  }

  function selectItem(item) {
    const { runtime } = Aqua.State;
    runtime.selectedSetupItem = item || null;
    updateSelectionGizmo();
    syncSelectedInspector();
    syncSetupListSelection();
  }

  function updateItemTransform(item, patch, deferAnchors = false) {
    if (!item) return;
    const { TANK } = Aqua.Config;
    const { runtime } = Aqua.State;
    const getSandHeight = Aqua.SceneBuilder.getSandHeight;

    Object.assign(item.data, patch);

    if (item.category === 'equip') {
      const key = item.equipKey;
      if (key === 'airStone') {
        item.data.x = Aqua.Utils.clamp(item.data.x, -TANK.W / 2 + 1.1, TANK.W / 2 - 1.1);
        item.data.z = Aqua.Utils.clamp(item.data.z, -TANK.D / 2 + 1.1, TANK.D / 2 - 1.1);
        item.data.y = Aqua.Utils.clamp(item.data.y || 0, 0, 2.5);
        const sy = TANK.SAND_Y + getSandHeight(item.data.x, item.data.z) + 0.22 + item.data.y;
        item.group.position.set(item.data.x, sy, item.data.z);
        runtime.airStonePos.set(item.data.x, sy, item.data.z);
      } else if (key === 'lightBar') {
        item.data.x = Aqua.Utils.clamp(item.data.x, -6, 6);
        item.data.y = Aqua.Utils.clamp(item.data.y, TANK.H / 2 + 0.7, TANK.H / 2 + 4.5);
        item.data.z = Aqua.Utils.clamp(item.data.z, -TANK.D / 2 + 1.0, TANK.D / 2 - 1.0);
        item.group.position.set(item.data.x, item.data.y, item.data.z);
        item.group.rotation.y = item.data.rotY || 0;
        syncLightBarSpotPositions(item.data);
      } else {
        item.data.x = Aqua.Utils.clamp(item.data.x, -TANK.W / 2 + 1.1, TANK.W / 2 - 1.1);
        item.data.y = Aqua.Utils.clamp(item.data.y, -3.5, 3.0);
        item.data.z = Aqua.Utils.clamp(item.data.z, -TANK.D / 2 + 1.0, TANK.D / 2 - 1.0);
        item.group.position.set(item.data.x, item.data.y, item.data.z);
        item.group.rotation.y = item.data.rotY || 0;
      }
    } else {
      item.data.x = Aqua.Utils.clamp(item.data.x, -TANK.W / 2 + 1.2, TANK.W / 2 - 1.2);
      item.data.z = Aqua.Utils.clamp(item.data.z, -TANK.D / 2 + 1.2, TANK.D / 2 - 1.2);
      item.data.y = Aqua.Utils.clamp(item.data.y, -0.5, 6.0);
      item.data.scale = Aqua.Utils.clamp(item.data.scale || 1, 0.4, 3.6);
      const baseFloorY = TANK.SAND_Y + getSandHeight(item.data.x, item.data.z);
      item.group.position.set(item.data.x, baseFloorY + item.data.y, item.data.z);
      item.group.rotation.y = item.data.rotY || 0;
      item.group.scale.setScalar(item.data.scale);
    }

    updateSelectionGizmo();
    if (!deferAnchors) rebuildSpatialAnchors();
  }

  // --- Preset & Custom Configuration Load/Export ---

  function applyPreset(presetId, notify = true) {
    const { AQUASCAPE_PRESETS, EQUIP_META } = Aqua.AquascapeConfig;
    const { sim, addLog } = Aqua.State;
    const preset = AQUASCAPE_PRESETS[presetId] || AQUASCAPE_PRESETS.natural;

    sim.setup.preset = preset.id;
    clearTankPropsAndEquip();

    applySubstrate(preset.substrate);
    applyBackdrop(preset.backdrop);

    if (Aqua.RoomScene) {
      Aqua.RoomScene.build(preset.roomTheme);
    }

    Object.keys(EQUIP_META).forEach((key) => {
      const cfg = preset.equip[key] || EQUIP_META[key].defaultPos;
      createEquipmentItem(key, cfg);
    });

    preset.props.forEach((p) => addProp(p, false, true));
    rebuildSpatialAnchors();

    sim.equip.tankLightOn = true;
    if (preset.lightMode && Aqua.PanelUI) {
      Aqua.PanelUI.applyLightMode(preset.lightMode, false);
    }

    syncSetupUI();

    if (notify) {
      addLog(`Đã áp dụng bối cảnh mẫu: ${preset.name}.`, 'good');
      Aqua.Utils.showToast(`Bối cảnh: ${preset.name}`);
    }
  }

  function exportConfig() {
    const { sim, runtime } = Aqua.State;
    const equip = {};
    Object.keys(runtime.equipmentItems).forEach((k) => {
      equip[k] = { ...runtime.equipmentItems[k].data };
    });
    return {
      preset: sim.setup.preset,
      tankSize: sim.setup.tankSize || 'standard',
      tankFrame: sim.setup.tankFrame || 'black',
      substrate: sim.setup.substrate,
      backdrop: sim.setup.backdrop,
      roomTheme: sim.setup.roomTheme,
      weather: sim.setup.weather || 'clear',
      lightMode: sim.equip.lightMode,
      tankLightOn: sim.equip.tankLightOn,
      equip,
      props: runtime.propItems.map((p) => ({ ...p.data }))
    };
  }

  function importConfig(cfg) {
    if (!cfg) return;
    const { EQUIP_META } = Aqua.AquascapeConfig;
    const { sim } = Aqua.State;

    if (cfg.tankSize && cfg.tankSize !== sim.setup.tankSize && Aqua.SceneBuilder.rebuildTankDimensions) {
      Aqua.SceneBuilder.rebuildTankDimensions(cfg.tankSize);
    }
    if (Aqua.SceneBuilder.applyTankFrameStyle) {
      Aqua.SceneBuilder.applyTankFrameStyle(cfg.tankFrame || 'black');
    }

    clearTankPropsAndEquip();
    sim.setup.preset = cfg.preset || 'custom';
    applySubstrate(cfg.substrate || 'sand');
    applyBackdrop(cfg.backdrop || 'none');

    if (Aqua.RoomScene) {
      Aqua.RoomScene.build(cfg.roomTheme || 'living_room');
      if (Aqua.RoomScene.setWeather) Aqua.RoomScene.setWeather(cfg.weather || 'clear');
    }

    Object.keys(EQUIP_META).forEach((key) => {
      const eqCfg = (cfg.equip && cfg.equip[key]) || EQUIP_META[key].defaultPos;
      createEquipmentItem(key, eqCfg);
    });

    (cfg.props || []).forEach((p) => addProp(p, false, true));
    rebuildSpatialAnchors();

    if (typeof cfg.tankLightOn === 'boolean') sim.equip.tankLightOn = cfg.tankLightOn;
    if (cfg.lightMode && Aqua.PanelUI) {
      Aqua.PanelUI.applyLightMode(cfg.lightMode, false);
    }
    syncSetupUI();
  }

  function refreshPropsElevation() {
    const { TANK } = Aqua.Config;
    const { runtime } = Aqua.State;
    const getSandHeight = Aqua.SceneBuilder.getSandHeight;

    runtime.propItems.forEach((item) => {
      const floorY = TANK.SAND_Y + getSandHeight(item.data.x, item.data.z);
      item.group.position.y = floorY + (item.data.y || 0);
    });
    const airStone = runtime.equipmentItems.airStone;
    if (airStone) {
      const sy = TANK.SAND_Y + getSandHeight(airStone.data.x, airStone.data.z) + 0.22 + (airStone.data.y || 0);
      airStone.group.position.y = sy;
      runtime.airStonePos.y = sy;
    }
    updateSelectionGizmo();
  }

  function recolorProp(item, hexStr) {
    if (!item || item.category !== 'prop') return;
    const hexNum = parseInt(String(hexStr).replace('#', ''), 16);
    if (Number.isNaN(hexNum)) return;
    item.data.color = hexNum;
    item.group.traverse((child) => {
      if (child.isMesh && child.material && !child.userData.ignorePick) {
        child.material.color.setHex(hexNum);
        if (item.type.startsWith('coral_') && child.material.emissive) {
          child.material.emissive.setHex(hexNum);
          item.data.emissive = hexNum;
        }
      }
    });
  }

  function setSculptMode(mode = 'none', notify = true) {
    const { sim } = Aqua.State;
    sim.sculptMode = mode;
    if (mode !== 'none') {
      if (sim.setupMode) setSetupMode(false, false);
      if (sim.careTool !== 'none') setCareTool('none', false);
    }
    document.querySelectorAll('[data-sculpt]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.sculpt === mode);
    });
    if (notify) {
      const names = { none: 'Tắt cọ nặn cát', raise: 'Cọ Đắp cao cát', lower: 'Cọ Hạ thấp cát', flatten: 'Cọ Làm phẳng cát' };
      Aqua.Utils.showToast(names[mode] || 'Nặn cát');
    }
  }

  function setCareTool(tool = 'none', notify = true) {
    const { sim, runtime } = Aqua.State;
    sim.careTool = tool;
    if (tool !== 'none') {
      if (sim.setupMode) setSetupMode(false, false);
      if (sim.sculptMode !== 'none') setSculptMode('none', false);
    }
    if (runtime.toolCursorMesh) {
      runtime.toolCursorMesh.visible = tool !== 'none';
      runtime.toolCursorMesh.children.forEach((c) => {
        c.visible = c.name === tool;
      });
    }
    document.querySelectorAll('[data-care-tool]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.careTool === tool);
    });
    if (notify) {
      const names = { none: 'Đã cất dụng cụ chăm bể', siphon: 'Ống hút cặn 3D: Kéo trên cát để hút cặn & cám thừa', scraper: 'Gạt rêu kính 3D: Chà trực tiếp lên kính để sạch rêu' };
      Aqua.Utils.showToast(names[tool] || 'Dụng cụ');
    }
  }

  function setTankSize(sizeId = 'standard', notify = true) {
    const { TANK_SIZES } = Aqua.Config;
    const cfg = TANK_SIZES[sizeId] || TANK_SIZES.standard;
    Aqua.SceneBuilder.rebuildTankDimensions(cfg.id);
    rebuildEquipment('lightBar');
    syncSetupUI();
    if (notify) {
      Aqua.State.addLog(`Đã chuyển kích thước bể sang: ${cfg.name}.`, 'info');
      Aqua.Utils.showToast(`Kích thước bể: ${cfg.name}`);
    }
  }

  // --- Setup Mode & Inspector UI Sync ---

  function setSetupMode(enabled, notify = true) {
    const { sim, runtime } = Aqua.State;
    sim.setupMode = !!enabled;

    if (sim.setupMode && sim.followedFish) {
      Aqua.Ecosystem.exitFollowMode(true);
    }
    if (!sim.setupMode) {
      selectItem(null);
    } else if (!runtime.selectedSetupItem && runtime.propItems.length > 0) {
      selectItem(runtime.propItems[0]);
    }

    updateSelectionGizmo();
    syncSelectedInspector();

    const banner = document.getElementById('setup-mode-banner');
    if (banner) banner.classList.toggle('is-hidden', !sim.setupMode);

    const toggleBtn = document.getElementById('btn-toggle-setup-mode');
    if (toggleBtn) {
      toggleBtn.classList.toggle('is-active', sim.setupMode);
      toggleBtn.setAttribute('aria-pressed', String(sim.setupMode));
      toggleBtn.textContent = sim.setupMode ? 'Đang bật Setup 3D (Kéo để dời vật)' : 'Bật chế độ kéo thả 3D';
    }

    const dockBtn = document.getElementById('btn-dock-setup');
    if (dockBtn) {
      dockBtn.classList.toggle('is-active', sim.setupMode);
      dockBtn.setAttribute('aria-pressed', String(sim.setupMode));
    }

    if (notify) {
      Aqua.Utils.showToast(
        sim.setupMode
          ? 'Đã bật Setup 3D: Nhấn & kéo vật thể trong bể để di chuyển!'
          : 'Đã thoát chế độ Setup 3D.'
      );
    }
  }

  function syncSelectedInspector() {
    const { runtime } = Aqua.State;
    const sel = runtime.selectedSetupItem;
    const quickNameEl = document.getElementById('setup-quick-name');
    const quickControlsEl = document.getElementById('setup-quick-controls');
    if (quickNameEl) quickNameEl.textContent = sel ? sel.name : 'Chạm vật để sửa';
    if (quickControlsEl) quickControlsEl.classList.toggle('is-hidden', !sel);
    document.querySelectorAll('.setup-quick-prop-only').forEach((btn) => {
      btn.classList.toggle('is-hidden', !sel || sel.category !== 'prop');
    });

    const emptyEl = document.getElementById('setup-inspector-empty');
    const bodyEl = document.getElementById('setup-inspector-body');
    if (!emptyEl || !bodyEl) return;

    if (!sel) {
      emptyEl.classList.remove('is-hidden');
      bodyEl.classList.add('is-hidden');
      return;
    }

    emptyEl.classList.add('is-hidden');
    bodyEl.classList.remove('is-hidden');

    document.getElementById('sel-item-name').textContent = sel.name;
    document.getElementById('sel-item-cat').textContent = sel.category === 'equip' ? 'Thiết bị' : 'Bối cảnh';

    const sx = document.getElementById('sel-pos-x');
    const sy = document.getElementById('sel-pos-y');
    const sz = document.getElementById('sel-pos-z');
    const srot = document.getElementById('sel-rot-y');
    const sscale = document.getElementById('sel-scale');

    if (sel.category === 'equip' && sel.equipKey === 'lightBar') {
      sy.min = '8.2'; sy.max = '12.0';
    } else if (sel.category === 'equip' && (sel.equipKey === 'filter' || sel.equipKey === 'heater')) {
      sy.min = '-3.5'; sy.max = '3.0';
    } else {
      sy.min = '-0.5'; sy.max = '6.0';
    }

    sx.value = (sel.data.x || 0).toFixed(1);
    sy.value = (sel.data.y || 0).toFixed(1);
    sz.value = (sel.data.z || 0).toFixed(1);
    srot.value = Math.round(((sel.data.rotY || 0) * 180) / Math.PI);
    sscale.value = (sel.data.scale || 1).toFixed(2);

    document.getElementById('sel-val-x').textContent = sx.value;
    document.getElementById('sel-val-y').textContent = sy.value;
    document.getElementById('sel-val-z').textContent = sz.value;
    document.getElementById('sel-val-rot').textContent = `${srot.value}°`;
    document.getElementById('sel-val-scale').textContent = `${sscale.value}x`;

    const propOnlyRow = document.getElementById('sel-prop-actions');
    const scaleRow = document.getElementById('sel-scale-row');
    const colorRow = document.getElementById('sel-color-row');
    const colorInput = document.getElementById('sel-prop-color');
    const equipStyleRow = document.getElementById('sel-equip-style-row');

    if (sel.category === 'prop') {
      propOnlyRow.classList.remove('is-hidden');
      scaleRow.classList.remove('is-hidden');
      if (colorRow) colorRow.classList.remove('is-hidden');
      if (colorInput) {
        const hex = `#${(sel.data.color ?? 0x64748b).toString(16).padStart(6, '0')}`;
        colorInput.value = hex;
      }
      equipStyleRow.classList.add('is-hidden');
    } else {
      propOnlyRow.classList.add('is-hidden');
      scaleRow.classList.add('is-hidden');
      if (colorRow) colorRow.classList.add('is-hidden');
      equipStyleRow.classList.remove('is-hidden');

      const meta = Aqua.AquascapeConfig.EQUIP_META[sel.equipKey];
      const styleSel = document.getElementById('sel-equip-style');
      if (meta && styleSel) {
        styleSel.innerHTML = meta.styles
          .map((st) => `<option value="${st.id}" ${st.id === sel.data.style ? 'selected' : ''}>${st.name}</option>`)
          .join('');
      }
    }
  }

  function syncSetupListSelection() {
    const { runtime } = Aqua.State;
    const selUid = runtime.selectedSetupItem ? runtime.selectedSetupItem.uid : null;
    document.querySelectorAll('.setup-item-row').forEach((row) => {
      row.classList.toggle('is-selected', row.dataset.uid === selUid);
    });
  }

  function syncSetupUI() {
    const { sim, runtime } = Aqua.State;

    document.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.preset === sim.setup.preset);
    });
    document.querySelectorAll('[data-substrate]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.substrate === sim.setup.substrate);
    });
    document.querySelectorAll('[data-backdrop]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.backdrop === sim.setup.backdrop);
    });
    document.querySelectorAll('[data-room]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.room === sim.setup.roomTheme);
    });
    document.querySelectorAll('[data-tank-size]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.tankSize === (sim.setup.tankSize || 'standard'));
    });

    const listEl = document.getElementById('setup-objects-list');
    const countEl = document.getElementById('setup-prop-count');
    if (countEl) countEl.textContent = runtime.propItems.length;
    if (listEl) {
      const selUid = runtime.selectedSetupItem ? runtime.selectedSetupItem.uid : null;
      listEl.innerHTML = runtime.propItems.map((item) => `
        <div data-uid="${item.uid}" class="setup-item-row interactive-card px-2.5 py-2 flex items-center justify-between gap-2 cursor-pointer ${item.uid === selUid ? 'is-selected' : ''}">
          <span class="text-xs text-slate-200 truncate">${item.name}</span>
          <div class="flex items-center gap-1 shrink-0">
            <button type="button" data-del-prop="${item.uid}" class="btn btn--danger btn--sm" title="Xóa vật thể">✕</button>
          </div>
        </div>
      `).join('');
    }

    syncSelectedInspector();
  }

  Aqua.Aquascape = {
    applyPreset,
    applySubstrate,
    applyBackdrop,
    addProp,
    removeProp,
    rebuildEquipment,
    selectItem,
    updateItemTransform,
    setSetupMode,
    exportConfig,
    importConfig,
    rebuildSpatialAnchors,
    refreshPropsElevation,
    recolorProp,
    setSculptMode,
    setCareTool,
    setTankSize,
    syncSetupUI,
    syncSelectedInspector,
    updateSelectionGizmo
  };
})(window.Aqua = window.Aqua || {});
