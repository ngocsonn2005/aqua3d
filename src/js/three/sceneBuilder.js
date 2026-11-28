/**
 * Three.js scene initialization, lighting rig, tank glass architecture,
 * sand bed, water surface, god rays, bubbles, and suspended particles.
 * Delegates customizable hardscape, hardware props, and 3D room to Aquascape & RoomScene.
 */
(function (Aqua) {
  'use strict';

  const SAND_SEG_X = 56;
  const SAND_SEG_Z = 32;
  const SKIRT_BOTTOM_Y = -0.68;
  let sandPerimeterGridIndices = null;

  function baseSandHeight(x, z) {
    return (
      Math.sin(x * 0.32 + z * 0.2) * 0.35 +
      Math.cos(x * 0.65 - z * 0.45) * 0.16 +
      Math.sin(z * 0.8) * 0.12
    );
  }

  function getSandHeight(x, z) {
    const { TANK } = Aqua.Config;
    const { sandHeights } = Aqua.State.runtime;
    if (!sandHeights) return baseSandHeight(x, z);

    const W = TANK.W - 0.15;
    const D = TANK.D - 0.15;
    const u = Math.max(0, Math.min(1, (x + W / 2) / W)) * SAND_SEG_X;
    const v = Math.max(0, Math.min(1, (z + D / 2) / D)) * SAND_SEG_Z;

    const ix0 = Math.floor(u);
    const iz0 = Math.floor(v);
    const ix1 = Math.min(SAND_SEG_X, ix0 + 1);
    const iz1 = Math.min(SAND_SEG_Z, iz0 + 1);
    const tx = u - ix0;
    const tz = v - iz0;

    const cols = SAND_SEG_X + 1;
    const h00 = sandHeights[iz0 * cols + ix0];
    const h10 = sandHeights[iz0 * cols + ix1];
    const h01 = sandHeights[iz1 * cols + ix0];
    const h11 = sandHeights[iz1 * cols + ix1];

    const h0 = h00 + (h10 - h00) * tx;
    const h1 = h01 + (h11 - h01) * tx;
    return h0 + (h1 - h0) * tz;
  }

  function syncSandGeometryFromGrid() {
    const { TANK } = Aqua.Config;
    const { runtime } = Aqua.State;
    if (!runtime.sandMesh || !runtime.sandHeights) return;

    const pos = runtime.sandMesh.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      pos.setY(i, runtime.sandHeights[i]);
    }
    pos.needsUpdate = true;
    runtime.sandMesh.geometry.computeVertexNormals();

    if (runtime.sandSkirtMesh && sandPerimeterGridIndices) {
      const sPos = runtime.sandSkirtMesh.geometry.attributes.position;
      for (let k = 0; k < sandPerimeterGridIndices.length; k++) {
        sPos.setY(k * 2, runtime.sandHeights[sandPerimeterGridIndices[k]]);
      }
      sPos.needsUpdate = true;
      runtime.sandSkirtMesh.geometry.computeVertexNormals();
    }

    if (runtime.pebblesMesh && runtime.pebbleSpecs?.length) {
      const dummy = new THREE.Object3D();
      for (let i = 0; i < runtime.pebbleSpecs.length; i++) {
        const sp = runtime.pebbleSpecs[i];
        dummy.position.set(sp.x, TANK.SAND_Y + getSandHeight(sp.x, sp.z) + 0.03, sp.z);
        dummy.rotation.set(sp.rx, sp.ry, sp.rz);
        dummy.scale.set(sp.sx, sp.sy, sp.sz);
        dummy.updateMatrix();
        runtime.pebblesMesh.setMatrixAt(i, dummy.matrix);
      }
      runtime.pebblesMesh.instanceMatrix.needsUpdate = true;
    }

    if (Aqua.Aquascape?.refreshPropsElevation) {
      Aqua.Aquascape.refreshPropsElevation();
    }
  }

  function sculptSandAt(x, z, mode = 'raise', radius = 2.8, strength = 0.28) {
    const { runtime } = Aqua.State;
    if (!runtime.sandMesh || !runtime.sandHeights) return;
    const pos = runtime.sandMesh.geometry.attributes.position;
    const targetFlat = getSandHeight(x, z);
    let changed = false;

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const dist = Math.hypot(vx - x, vz - z);
      if (dist > radius) continue;
      const falloff = Math.cos((dist / radius) * Math.PI * 0.5);
      const w = falloff * falloff;

      let h = runtime.sandHeights[i];
      if (mode === 'raise') h += strength * w;
      else if (mode === 'lower') h -= strength * w;
      else if (mode === 'flatten') h += (targetFlat - h) * Math.min(1, 0.45 * w);

      h = Math.max(-0.50, Math.min(2.6, h));
      runtime.sandHeights[i] = h;
      changed = true;
    }

    if (changed) syncSandGeometryFromGrid();
  }

  function resetSandTerrain() {
    const { runtime } = Aqua.State;
    if (!runtime.sandMesh || !runtime.sandHeights) return;
    const pos = runtime.sandMesh.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      runtime.sandHeights[i] = baseSandHeight(pos.getX(i), pos.getZ(i));
    }
    syncSandGeometryFromGrid();
  }

  function importSandHeights(arr) {
    const { runtime } = Aqua.State;
    if (!Array.isArray(arr) || !runtime.sandHeights || arr.length !== runtime.sandHeights.length) return;
    for (let i = 0; i < arr.length; i++) runtime.sandHeights[i] = arr[i];
    syncSandGeometryFromGrid();
  }

  function setupLights() {
    const { runtime } = Aqua.State;
    const { scene } = runtime;

    runtime.ambientLight = new THREE.AmbientLight(0x67d1ec, 0.74);
    scene.add(runtime.ambientLight);

    runtime.hemiLight = new THREE.HemisphereLight(0xb4f4ff, 0x1a4b5c, 0.72);
    scene.add(runtime.hemiLight);

    const { sim, isMobileDevice: isMobile } = Aqua.State;
    runtime.sunLight = new THREE.DirectionalLight(0xf0fcff, 1.55);
    runtime.sunLight.position.set(8, 22, 11);
    runtime.sunLight.castShadow = !!sim.graphics?.shadows;
    const shadowRes = isMobile ? 512 : 1024;
    runtime.sunLight.shadow.mapSize.width = shadowRes;
    runtime.sunLight.shadow.mapSize.height = shadowRes;
    runtime.sunLight.shadow.camera.near = 2;
    runtime.sunLight.shadow.camera.far = 48;
    runtime.sunLight.shadow.camera.left = -16;
    runtime.sunLight.shadow.camera.right = 16;
    runtime.sunLight.shadow.camera.top = 12;
    runtime.sunLight.shadow.camera.bottom = -12;
    scene.add(runtime.sunLight);

    runtime.rimLight = new THREE.DirectionalLight(0x38bdf8, 0.65);
    runtime.rimLight.position.set(-14, 6, -12);
    scene.add(runtime.rimLight);

    runtime.nightGlowLight = new THREE.PointLight(0x22d3ee, 0, 26, 1.6);
    runtime.nightGlowLight.position.set(0, -1.8, 0);
    scene.add(runtime.nightGlowLight);

    // Pre-allocated fixed light pool so switching presets/rooms/lamps NEVER recompiles WebGL shaders
    runtime.tankSpotLights = [];
    for (let i = 0; i < 3; i++) {
      const spot = new THREE.SpotLight(0xe6fbff, 0, 34, 0.60, 0.68, 1.05);
      spot.position.set(0, 8.2, 0);
      spot.target.position.set(0, -16.5, 0);
      scene.add(spot);
      scene.add(spot.target);
      runtime.tankSpotLights.push(spot);
    }

    runtime.tankFillLight = new THREE.PointLight(0x9be8ff, 0, 28, 1.2);
    runtime.tankFillLight.position.set(0, 5.0, 0);
    scene.add(runtime.tankFillLight);

    runtime.roomLampLight = new THREE.PointLight(0xffcb80, 0, 34, 1.5);
    runtime.roomLampLight.position.set(20.5, -0.8, -8.5);
    scene.add(runtime.roomLampLight);
  }

  function buildTankAndAlgaeGlass() {
    const { TANK } = Aqua.Config;
    const { runtime } = Aqua.State;
    const { scene } = runtime;

    if (runtime.tankStructureGroup) {
      scene.remove(runtime.tankStructureGroup);
    }
    runtime.algaeGlassMeshes = [];

    const tankGroup = new THREE.Group();
    const glassGeo = new THREE.BoxGeometry(TANK.W, TANK.H, TANK.D);
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xa5f3fc, transparent: true, opacity: 0.05, roughness: 0.06, metalness: 0.05, reflectivity: 0.9, side: THREE.DoubleSide, depthWrite: false
    });
    tankGroup.add(new THREE.Mesh(glassGeo, glassMat));

    const edgesGeo = new THREE.EdgesGeometry(glassGeo);
    const edgesMat = new THREE.LineBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.36 });
    tankGroup.add(new THREE.LineSegments(edgesGeo, edgesMat));

    const algaeCanvas = document.createElement('canvas');
    algaeCanvas.width = 256; algaeCanvas.height = 128;
    const aCtx = algaeCanvas.getContext('2d');
    for (let i = 0; i < 650; i++) {
      const x = Math.random() * 256, y = Math.random() * 128;
      const edgeBias = Math.pow(Math.abs(y - 64) / 64, 1.5) + 0.25;
      aCtx.fillStyle = `rgba(42, 115, 48, ${Math.min(0.65, Math.random() * edgeBias * 0.4)})`;
      aCtx.beginPath();
      aCtx.arc(x, y, 2 + Math.random() * 9, 0, Math.PI * 2);
      aCtx.fill();
    }
    const algaeTex = new THREE.CanvasTexture(algaeCanvas);

    const frontAlgae = new THREE.Mesh(
      new THREE.PlaneGeometry(TANK.W - 0.1, TANK.H - 0.1),
      new THREE.MeshBasicMaterial({ map: algaeTex, transparent: true, opacity: 0.0, depthWrite: false, side: THREE.DoubleSide })
    );
    frontAlgae.position.z = TANK.D / 2 - 0.03;

    const backAlgae = frontAlgae.clone();
    backAlgae.material = frontAlgae.material.clone();
    backAlgae.position.z = -TANK.D / 2 + 0.03;

    runtime.algaeGlassMeshes.push(frontAlgae, backAlgae);
    tankGroup.add(frontAlgae, backAlgae);

    const baseMat = new THREE.MeshStandardMaterial({ color: 0x09111e, roughness: 0.35, metalness: 0.65 });
    const bottomFrame = new THREE.Mesh(new THREE.BoxGeometry(TANK.W + 0.5, 0.55, TANK.D + 0.5), baseMat);
    bottomFrame.position.y = -TANK.H / 2 - 0.25;
    tankGroup.add(bottomFrame);

    // 4 dark-silicone vertical corner seals
    const seamMat = new THREE.MeshStandardMaterial({ color: 0x070d16, roughness: 0.5, metalness: 0.2 });
    const seamGeo = new THREE.BoxGeometry(0.11, TANK.H, 0.11);
    const seamMeshes = [];
    [
      [-TANK.W / 2, -TANK.D / 2],
      [TANK.W / 2, -TANK.D / 2],
      [-TANK.W / 2, TANK.D / 2],
      [TANK.W / 2, TANK.D / 2]
    ].forEach(([sx, sz]) => {
      const seam = new THREE.Mesh(seamGeo, seamMat);
      seam.position.set(sx, 0, sz);
      tankGroup.add(seam);
      seamMeshes.push(seam);
    });

    const rimT = 0.14, rimY = TANK.H / 2 + 0.04;
    const rimF = new THREE.Mesh(new THREE.BoxGeometry(TANK.W + 0.2, rimT, rimT), baseMat);
    rimF.position.set(0, rimY, TANK.D / 2);
    const rimB = rimF.clone(); rimB.position.z = -TANK.D / 2;
    const rimL = new THREE.Mesh(new THREE.BoxGeometry(rimT, rimT, TANK.D + 0.2), baseMat);
    rimL.position.set(-TANK.W / 2, rimY, 0);
    const rimR = rimL.clone(); rimR.position.x = TANK.W / 2;
    const rimMeshes = [rimF, rimB, rimL, rimR];
    tankGroup.add(rimF, rimB, rimL, rimR);

    runtime.tankFrameParts = { baseMat, seamMat, edgesMat, rimMeshes, seamMeshes };

    // Waterline meniscus rim along inside of glass
    const meniscusMat = new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.45 });
    const meniscusPts = [
      new THREE.Vector3(-TANK.W / 2 + 0.04, TANK.WATER_Y, TANK.D / 2 - 0.04),
      new THREE.Vector3(TANK.W / 2 - 0.04, TANK.WATER_Y, TANK.D / 2 - 0.04),
      new THREE.Vector3(TANK.W / 2 - 0.04, TANK.WATER_Y, -TANK.D / 2 + 0.04),
      new THREE.Vector3(-TANK.W / 2 + 0.04, TANK.WATER_Y, -TANK.D / 2 + 0.04),
      new THREE.Vector3(-TANK.W / 2 + 0.04, TANK.WATER_Y, TANK.D / 2 - 0.04)
    ];
    tankGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(meniscusPts), meniscusMat));

    runtime.tankStructureGroup = tankGroup;
    scene.add(tankGroup);
    applyTankFrameStyle(Aqua.State.sim.setup?.tankFrame || 'black');
  }

  function applyTankFrameStyle(frameId = 'black') {
    const { sim, runtime } = Aqua.State;
    sim.setup.tankFrame = frameId;
    const parts = runtime.tankFrameParts;
    if (!parts) return;

    const { baseMat, seamMat, edgesMat, rimMeshes, seamMeshes } = parts;
    if (frameId === 'rimless') {
      rimMeshes.forEach((m) => { m.visible = false; });
      seamMeshes.forEach((m) => { m.visible = false; });
      baseMat.color.setHex(0x1e293b);
      baseMat.roughness = 0.25;
      baseMat.metalness = 0.2;
      edgesMat.color.setHex(0xe0f2fe);
      edgesMat.opacity = 0.52;
    } else if (frameId === 'wood') {
      rimMeshes.forEach((m) => { m.visible = true; });
      seamMeshes.forEach((m) => { m.visible = true; });
      baseMat.color.setHex(0x6b4423);
      baseMat.roughness = 0.65;
      baseMat.metalness = 0.08;
      seamMat.color.setHex(0x3b2412);
      edgesMat.color.setHex(0xd6d3d1);
      edgesMat.opacity = 0.28;
    } else {
      rimMeshes.forEach((m) => { m.visible = true; });
      seamMeshes.forEach((m) => { m.visible = true; });
      baseMat.color.setHex(0x09111e);
      baseMat.roughness = 0.35;
      baseMat.metalness = 0.65;
      seamMat.color.setHex(0x070d16);
      edgesMat.color.setHex(0xbae6fd);
      edgesMat.opacity = 0.36;
    }

    document.querySelectorAll('[data-tank-frame]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.tankFrame === frameId);
    });
  }

  function buildSandBed() {
    const { TANK } = Aqua.Config;
    const { runtime } = Aqua.State;
    const { scene } = runtime;

    if (runtime.sandGroup) {
      scene.remove(runtime.sandGroup);
    }
    const sandGroup = new THREE.Group();
    runtime.sandGroup = sandGroup;

    const sandGeo = new THREE.PlaneGeometry(TANK.W - 0.15, TANK.D - 0.15, SAND_SEG_X, SAND_SEG_Z);
    sandGeo.rotateX(-Math.PI / 2);
    const pos = sandGeo.attributes.position;
    runtime.sandHeights = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      const h = baseSandHeight(pos.getX(i), pos.getZ(i));
      runtime.sandHeights[i] = h;
      pos.setY(i, h);
    }
    sandGeo.computeVertexNormals();

    runtime.sandMesh = new THREE.Mesh(
      sandGeo,
      new THREE.MeshStandardMaterial({ map: Aqua.Textures.createSandTexture(), roughness: 0.92, metalness: 0.02 })
    );
    runtime.sandMesh.position.y = TANK.SAND_Y;
    runtime.sandMesh.receiveShadow = true;
    sandGroup.add(runtime.sandMesh);

    if (!runtime.causticsTexture) runtime.causticsTexture = Aqua.Textures.createCausticsTexture();
    runtime.causticsMesh = new THREE.Mesh(
      sandGeo,
      new THREE.MeshBasicMaterial({ map: runtime.causticsTexture, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    runtime.causticsMesh.position.y = TANK.SAND_Y + 0.04;
    sandGroup.add(runtime.causticsMesh);

    // Build dynamic watertight perimeter skirt + bottom cap so sculpted sand never shows gaps underneath
    const cols = SAND_SEG_X + 1;
    const rows = SAND_SEG_Z + 1;
    const perim = [];
    for (let ix = 0; ix <= SAND_SEG_X; ix++) perim.push(SAND_SEG_Z * cols + ix); // front (+Z)
    for (let iz = SAND_SEG_Z - 1; iz >= 0; iz--) perim.push(iz * cols + SAND_SEG_X); // right (+X)
    for (let ix = SAND_SEG_X - 1; ix >= 0; ix--) perim.push(ix); // back (-Z)
    for (let iz = 1; iz <= SAND_SEG_Z; iz++) perim.push(iz * cols); // left (-X)
    sandPerimeterGridIndices = perim;

    const vertCount = perim.length * 2 + 4;
    const skirtPositions = new Float32Array(vertCount * 3);
    const skirtUvs = new Float32Array(vertCount * 2);
    const skirtIndices = [];

    for (let k = 0; k < perim.length; k++) {
      const gi = perim[k];
      const gx = pos.getX(gi);
      const gy = runtime.sandHeights[gi];
      const gz = pos.getZ(gi);

      const topV = k * 2;
      const botV = topV + 1;
      skirtPositions[topV * 3] = gx;
      skirtPositions[topV * 3 + 1] = gy;
      skirtPositions[topV * 3 + 2] = gz;
      skirtUvs[topV * 2] = (gx + gz) * 0.14;
      skirtUvs[topV * 2 + 1] = 1.0;

      skirtPositions[botV * 3] = gx;
      skirtPositions[botV * 3 + 1] = SKIRT_BOTTOM_Y;
      skirtPositions[botV * 3 + 2] = gz;
      skirtUvs[botV * 2] = (gx + gz) * 0.14;
      skirtUvs[botV * 2 + 1] = 0.0;

      if (k < perim.length - 1) {
        const nextTop = (k + 1) * 2;
        const nextBot = nextTop + 1;
        skirtIndices.push(topV, botV, nextTop);
        skirtIndices.push(nextTop, botV, nextBot);
      }
    }

    // Bottom cap quad so looking from under the tank is also solid
    const hw = (TANK.W - 0.15) / 2;
    const hd = (TANK.D - 0.15) / 2;
    const capBase = perim.length * 2;
    const capCoords = [
      [-hw, SKIRT_BOTTOM_Y, -hd],
      [hw, SKIRT_BOTTOM_Y, -hd],
      [hw, SKIRT_BOTTOM_Y, hd],
      [-hw, SKIRT_BOTTOM_Y, hd]
    ];
    capCoords.forEach(([cx, cy, cz], idx) => {
      const vi = capBase + idx;
      skirtPositions[vi * 3] = cx;
      skirtPositions[vi * 3 + 1] = cy;
      skirtPositions[vi * 3 + 2] = cz;
      skirtUvs[vi * 2] = idx % 2;
      skirtUvs[vi * 2 + 1] = idx > 1 ? 1 : 0;
    });
    skirtIndices.push(capBase, capBase + 1, capBase + 2);
    skirtIndices.push(capBase, capBase + 2, capBase + 3);

    const skirtGeo = new THREE.BufferGeometry();
    skirtGeo.setAttribute('position', new THREE.BufferAttribute(skirtPositions, 3));
    skirtGeo.setAttribute('uv', new THREE.BufferAttribute(skirtUvs, 2));
    skirtGeo.setIndex(skirtIndices);
    skirtGeo.computeVertexNormals();

    runtime.sandSkirtMesh = new THREE.Mesh(
      skirtGeo,
      new THREE.MeshStandardMaterial({
        map: Aqua.Textures.createSandTexture(),
        color: 0xbda37a,
        roughness: 0.95,
        side: THREE.DoubleSide
      })
    );
    runtime.sandSkirtMesh.position.y = TANK.SAND_Y;
    runtime.sandBlock = runtime.sandSkirtMesh;
    sandGroup.add(runtime.sandSkirtMesh);

    // Instanced smooth river pebbles across substrate bed (single draw call)
    const pebbleGeo = new THREE.IcosahedronGeometry(0.18, 2);
    const pebbleMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, metalness: 0.08 });
    const pebbleCount = 90;
    const pebbles = new THREE.InstancedMesh(pebbleGeo, pebbleMat, pebbleCount);
    pebbles.receiveShadow = true;
    const dummy = new THREE.Object3D();
    const pCol = new THREE.Color();
    const pebblePalette = [0x64748b, 0x94a3b8, 0xa89f91, 0x78716c, 0xcbd5e1];

    runtime.pebbleSpecs = [];
    for (let i = 0; i < pebbleCount; i++) {
      const px = (Math.random() - 0.5) * (TANK.W - 2.4);
      const pz = (Math.random() - 0.5) * (TANK.D - 2.2);
      const py = TANK.SAND_Y + getSandHeight(px, pz) + 0.03;
      const rx = Math.random() * 0.4, ry = Math.random() * Math.PI, rz = Math.random() * 0.4;
      const s = 0.45 + Math.random() * 1.15;
      const sx = s * (0.9 + Math.random() * 0.4), sy = s * 0.52, sz = s * (0.85 + Math.random() * 0.35);
      runtime.pebbleSpecs.push({ x: px, z: pz, rx, ry, rz, sx, sy, sz });
      dummy.position.set(px, py, pz);
      dummy.rotation.set(rx, ry, rz);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      pebbles.setMatrixAt(i, dummy.matrix);
      pCol.setHex(pebblePalette[i % pebblePalette.length]);
      pebbles.setColorAt(i, pCol);
    }
    pebbles.instanceMatrix.needsUpdate = true;
    if (pebbles.instanceColor) pebbles.instanceColor.needsUpdate = true;
    runtime.pebblesMesh = pebbles;
    sandGroup.add(pebbles);
    scene.add(sandGroup);
  }

  function buildWaterSurface() {
    const { TANK } = Aqua.Config;
    const { runtime, isMobileDevice } = Aqua.State;

    if (runtime.waterMesh) runtime.scene.remove(runtime.waterMesh);

    const segX = isMobileDevice ? 22 : 32;
    const segZ = isMobileDevice ? 14 : 18;
    const waterGeo = new THREE.PlaneGeometry(TANK.W - 0.16, TANK.D - 0.16, segX, segZ);
    waterGeo.rotateX(-Math.PI / 2);
    const pos = waterGeo.attributes.position;
    runtime.waterBaseY = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) runtime.waterBaseY[i] = pos.getY(i);

    const waterMat = isMobileDevice
      ? new THREE.MeshStandardMaterial({ color: 0x38d9f5, transparent: true, opacity: 0.32, roughness: 0.12, metalness: 0.12, side: THREE.DoubleSide, depthWrite: false })
      : new THREE.MeshPhysicalMaterial({ color: 0x38d9f5, transparent: true, opacity: 0.32, roughness: 0.10, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });

    runtime.waterMesh = new THREE.Mesh(waterGeo, waterMat);
    runtime.waterMesh.position.y = TANK.WATER_Y;
    runtime.scene.add(runtime.waterMesh);
  }

  function buildGodRays() {
    const { TANK } = Aqua.Config;
    const { runtime } = Aqua.State;

    if (runtime.godRaysGroup) runtime.scene.remove(runtime.godRaysGroup);

    runtime.godRaysGroup = new THREE.Group();
    runtime.godRaysMat = new THREE.MeshBasicMaterial({
      map: Aqua.Textures.createGodRayTexture(), color: 0xc8f7ff, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false
    });

    [
      { x: -8.5, z: -2.0, w: 3.4, h: 13.5, rotZ: -0.18, rotY: 0.2 },
      { x: -3.2, z: 1.5, w: 4.2, h: 14.2, rotZ: -0.14, rotY: -0.15 },
      { x: 2.0, z: -1.8, w: 4.8, h: 14.5, rotZ: -0.16, rotY: 0.1 },
      { x: 7.4, z: 1.2, w: 3.6, h: 13.8, rotZ: -0.2, rotY: -0.25 }
    ].forEach((cfg, idx) => {
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(cfg.w, cfg.h), runtime.godRaysMat);
      plane.position.set(cfg.x, TANK.WATER_Y - cfg.h * 0.48, cfg.z);
      plane.rotation.z = cfg.rotZ;
      plane.rotation.y = cfg.rotY;
      plane.userData = { baseX: cfg.x, phase: idx * 1.35 };
      runtime.godRaysGroup.add(plane);
    });
    runtime.scene.add(runtime.godRaysGroup);
  }

  function resetBubble(bubble, randomHeight = false) {
    const { TANK } = Aqua.Config;
    const { airStonePos } = Aqua.State.runtime;
    const ax = airStonePos ? airStonePos.x : -9.4;
    const ay = airStonePos ? airStonePos.y : TANK.SAND_Y + 0.22;
    const az = airStonePos ? airStonePos.z : -3.2;

    const radius = 0.045 + Math.random() * 0.12;
    bubble.scale = radius;
    bubble.position.set(
      ax + (Math.random() - 0.5) * 0.7,
      randomHeight ? ay + Math.random() * (TANK.WATER_Y - ay) : ay + 0.2,
      az + (Math.random() - 0.5) * 0.7
    );
    bubble.userData = {
      baseX: bubble.position.x,
      baseZ: bubble.position.z,
      baseScale: radius,
      speed: 1.5 + Math.random() * 1.8,
      wobbleFreq: 2.0 + Math.random() * 2.5,
      wobbleAmp: 0.08 + Math.random() * 0.18,
      phase: Math.random() * Math.PI * 2
    };
  }

  function buildBubbleStream() {
    const { TANK } = Aqua.Config;
    const { runtime, isMobileDevice } = Aqua.State;
    const bubbleGeo = new THREE.SphereGeometry(1, isMobileDevice ? 7 : 9, isMobileDevice ? 6 : 8);
    const bubbleMat = isMobileDevice
      ? new THREE.MeshLambertMaterial({ color: 0xe0f7ff, emissive: 0x38bdf8, emissiveIntensity: 0.32, transparent: true, opacity: 0.55, depthWrite: false })
      : new THREE.MeshStandardMaterial({ color: 0xe0f7ff, transparent: true, opacity: 0.50, roughness: 0.08, metalness: 0.12, depthWrite: false });

    const airCount = isMobileDevice ? 48 : 80;
    runtime.airBubbleMesh = new THREE.InstancedMesh(bubbleGeo, bubbleMat, airCount);
    runtime.airBubbleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    runtime.airBubbleMesh.frustumCulled = false;
    runtime.scene.add(runtime.airBubbleMesh);

    const dummy = new THREE.Object3D();
    for (let i = 0; i < airCount; i++) {
      const b = { position: new THREE.Vector3(), scale: 0.08, visible: true, userData: {} };
      resetBubble(b, true);
      dummy.position.copy(b.position);
      dummy.scale.setScalar(b.scale);
      dummy.updateMatrix();
      runtime.airBubbleMesh.setMatrixAt(i, dummy.matrix);
      runtime.bubbles.push(b);
    }
    runtime.airBubbleMesh.instanceMatrix.needsUpdate = true;

    // Glass CO2 Diffuser + micro CO2 mist + O2 photosynthesis pearling bubbles
    const diffX = 11.2, diffZ = -5.4;
    const diffY = TANK.SAND_Y + getSandHeight(diffX, diffZ) + 0.35;
    runtime.co2DiffuserPos = new THREE.Vector3(diffX, diffY, diffZ);
    const diffGroup = new THREE.Group();
    const glassMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.5, roughness: 0.12 });
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.25, 0.55, 14), glassMat);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 14), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9 }));
    disc.position.y = 0.28;
    diffGroup.add(cup, disc);
    diffGroup.position.copy(runtime.co2DiffuserPos);
    runtime.co2DiffuserGroup = diffGroup;
    runtime.scene.add(diffGroup);

    const co2Count = isMobileDevice ? 30 : 48;
    const co2Mat = new THREE.MeshBasicMaterial({ color: 0xf0f9ff, transparent: true, opacity: 0.62, depthWrite: false });
    runtime.co2BubbleMesh = new THREE.InstancedMesh(bubbleGeo, co2Mat, co2Count);
    runtime.co2BubbleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    runtime.co2BubbleMesh.frustumCulled = false;
    runtime.scene.add(runtime.co2BubbleMesh);
    for (let i = 0; i < co2Count; i++) {
      const r = 0.02 + Math.random() * 0.032;
      const pos = new THREE.Vector3(
        diffX + (Math.random() - 0.5) * 0.35,
        diffY + 0.35 + Math.random() * 11,
        diffZ + (Math.random() - 0.5) * 0.35
      );
      const m = {
        position: pos,
        scale: r,
        visible: true,
        userData: { baseX: pos.x, baseZ: pos.z, speed: 0.75 + Math.random() * 0.7, phase: Math.random() * 6.28 }
      };
      dummy.position.copy(pos);
      dummy.scale.setScalar(r);
      dummy.updateMatrix();
      runtime.co2BubbleMesh.setMatrixAt(i, dummy.matrix);
      runtime.co2Bubbles.push(m);
    }
    runtime.co2BubbleMesh.instanceMatrix.needsUpdate = true;

    const pearlCount = isMobileDevice ? 24 : 40;
    const pearlMat = new THREE.MeshBasicMaterial({ color: 0xa7f3d0, transparent: true, opacity: 0.72, depthWrite: false });
    runtime.pearlBubbleMesh = new THREE.InstancedMesh(bubbleGeo, pearlMat, pearlCount);
    runtime.pearlBubbleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    runtime.pearlBubbleMesh.frustumCulled = false;
    runtime.scene.add(runtime.pearlBubbleMesh);
    for (let i = 0; i < pearlCount; i++) {
      const p = {
        position: new THREE.Vector3(),
        scale: 0.028,
        visible: false,
        userData: { speed: 0.55 + Math.random() * 0.55, drift: Math.random() * 6.28, delay: Math.random() * 3.0 }
      };
      dummy.position.set(0, -99, 0);
      dummy.scale.setScalar(0);
      dummy.updateMatrix();
      runtime.pearlBubbleMesh.setMatrixAt(i, dummy.matrix);
      runtime.pearlBubbles.push(p);
    }
    runtime.pearlBubbleMesh.instanceMatrix.needsUpdate = true;
  }

  function buildPlanktonAndWaste() {
    const { TANK } = Aqua.Config;
    const { runtime, isMobileDevice } = Aqua.State;
    const softTex = Aqua.Textures.createSoftParticleTexture();

    const count = isMobileDevice ? 75 : 140;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * (TANK.W - 1.5);
      positions[i * 3 + 1] = TANK.SAND_Y + 0.8 + Math.random() * (TANK.WATER_Y - TANK.SAND_Y - 1.4);
      positions[i * 3 + 2] = (Math.random() - 0.5) * (TANK.D - 1.5);
    }
    runtime.planktonGeo = new THREE.BufferGeometry();
    runtime.planktonGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    runtime.planktonPoints = new THREE.Points(
      runtime.planktonGeo,
      new THREE.PointsMaterial({ size: 0.20, map: softTex, transparent: true, opacity: 0.38, color: 0xa5f3fc, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    runtime.scene.add(runtime.planktonPoints);

    const wCount = 120;
    const wPos = new Float32Array(wCount * 3);
    for (let i = 0; i < wCount; i++) {
      wPos[i * 3] = (Math.random() - 0.5) * (TANK.W - 1.6);
      wPos[i * 3 + 1] = TANK.SAND_Y + 0.5 + Math.random() * (TANK.WATER_Y - TANK.SAND_Y - 1.2);
      wPos[i * 3 + 2] = (Math.random() - 0.5) * (TANK.D - 1.6);
    }
    runtime.wasteGeo = new THREE.BufferGeometry();
    runtime.wasteGeo.setAttribute('position', new THREE.BufferAttribute(wPos, 3));
    runtime.wastePoints = new THREE.Points(
      runtime.wasteGeo,
      new THREE.PointsMaterial({ size: 0.24, map: softTex, transparent: true, opacity: 0.0, color: 0x8a7d48, depthWrite: false })
    );
    runtime.scene.add(runtime.wastePoints);
  }

  function initScene() {
    const { THEMES } = Aqua.Config;
    const { SPECIES_CONFIG } = Aqua.Species;
    const { sim, runtime, isMobileDevice, addLog } = Aqua.State;

    runtime.container = document.getElementById('canvas-container');
    runtime.clock = new THREE.Clock();
    runtime.cameraTransition.targetPos = new THREE.Vector3();
    runtime.cameraTransition.targetLook = new THREE.Vector3();

    runtime.scene = new THREE.Scene();
    runtime.scene.fog = new THREE.FogExp2(THEMES.day.fogColor, THEMES.day.fogDensity);

    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    const portraitView = aspect < 0.78;
    runtime.camera = new THREE.PerspectiveCamera(portraitView ? 52 : 45, aspect, 0.1, 200);
    runtime.camera.position.set(0, portraitView ? 0.9 : 1.6, portraitView ? 38.5 : (isMobileDevice ? 35.5 : 33.5));

    const lowGfx = sim.graphics?.quality === 'low';
    runtime.renderer = new THREE.WebGLRenderer({
      antialias: !isMobileDevice,
      alpha: true,
      powerPreference: 'high-performance'
    });
    runtime.renderer.setSize(window.innerWidth, window.innerHeight);
    runtime.renderer.setPixelRatio(
      lowGfx ? (isMobileDevice ? 1.15 : 1) : Math.min(window.devicePixelRatio || 1, 2)
    );
    runtime.renderer.shadowMap.enabled = !!sim.graphics?.shadows;
    runtime.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    runtime.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    runtime.renderer.toneMappingExposure = 1.14;
    runtime.renderer.domElement.classList.add('webgl-canvas');
    runtime.container.appendChild(runtime.renderer.domElement);

    runtime.scene.environment = Aqua.Textures.createUnderwaterEnvMap(runtime.renderer);

    runtime.controls = new THREE.OrbitControls(runtime.camera, runtime.renderer.domElement);
    runtime.controls.enableDamping = true;
    runtime.controls.dampingFactor = 0.06;
    runtime.controls.rotateSpeed = 0.72;
    runtime.controls.zoomSpeed = 0.85;
    runtime.controls.enablePan = false;
    runtime.controls.minDistance = 2.6;
    runtime.controls.maxDistance = 58;
    runtime.controls.maxPolarAngle = Math.PI * 0.88;
    runtime.controls.minPolarAngle = 0.10;
    runtime.controls.target.set(0, portraitView ? -0.35 : -0.9, 0);

    runtime.pointerTarget = new THREE.Vector3();
    runtime.controls.addEventListener('start', () => {
      runtime.cameraTransition.active = false;
    });

    setupLights();
    buildTankAndAlgaeGlass();
    buildSandBed();
    buildWaterSurface();
    buildGodRays();

    runtime.tankObjectsGroup = new THREE.Group();
    runtime.scene.add(runtime.tankObjectsGroup);

    // Apply default aquascape preset (room + substrate + backdrop + equipment + scenery)
    Aqua.Aquascape.applyPreset('natural', false);

    buildBubbleStream();
    buildPlanktonAndWaste();

    // Interactive 3D Care Tool visual cursor (siphon nozzle / magnetic algae scraper)
    const toolGroup = new THREE.Group();
    const siphonMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.42, 1.5, 14),
      new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72, roughness: 0.15 })
    );
    siphonMesh.name = 'siphon';
    const scraperMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.8, 0.35),
      new THREE.MeshStandardMaterial({ color: 0x34d399, roughness: 0.35 })
    );
    scraperMesh.name = 'scraper';
    toolGroup.add(siphonMesh, scraperMesh);
    toolGroup.visible = false;
    runtime.toolCursorMesh = toolGroup;
    runtime.scene.add(toolGroup);

    const initialLineup = [
      'betta', 'betta',
      'koi', 'koi',
      'clown', 'clown',
      'tang', 'tang',
      'goldfish', 'goldfish',
      'angelfish', 'angelfish',
      'neon', 'neon', 'neon', 'neon', 'neon', 'neon'
    ];
    initialLineup.forEach((id) => Aqua.FishBehavior.spawnFish(SPECIES_CONFIG[id], false));

    for (let i = 0; i < 16; i++) Aqua.Ecosystem.recordTelemetrySample();
    addLog('Hệ thống bể cá chuyên nghiệp đã khởi động. Nước đạt chuẩn sinh thái.', 'good');

    Aqua.PanelUI.applyLightMode('day', false);
    Aqua.PanelUI.syncAllUI();
  }

  function rebuildTankDimensions(sizeId = 'standard') {
    const { TANK, TANK_SIZES } = Aqua.Config;
    const { sim, runtime } = Aqua.State;
    const cfg = TANK_SIZES[sizeId] || TANK_SIZES.standard;

    sim.setup.tankSize = cfg.id;
    TANK.W = cfg.W;
    TANK.H = cfg.H;
    TANK.D = cfg.D;
    TANK.WATER_Y = cfg.WATER_Y;
    TANK.SAND_Y = cfg.SAND_Y;
    TANK.MAX_FISH = cfg.MAX_FISH;
    TANK.MAX_SHOP_FISH = cfg.MAX_SHOP_FISH;

    buildTankAndAlgaeGlass();
    buildSandBed();
    buildWaterSurface();
    buildGodRays();

    if (runtime.backdropMesh) {
      runtime.backdropMesh.geometry.dispose();
      runtime.backdropMesh.geometry = new THREE.PlaneGeometry(TANK.W - 0.14, TANK.H - 0.14);
      runtime.backdropMesh.position.set(0, 0, -TANK.D / 2 + 0.02);
    }

    if (runtime.co2DiffuserGroup && runtime.co2DiffuserPos) {
      const dx = TANK.W / 2 - 2.6;
      const dz = -TANK.D / 2 + 1.6;
      const dy = TANK.SAND_Y + getSandHeight(dx, dz) + 0.35;
      runtime.co2DiffuserPos.set(dx, dy, dz);
      runtime.co2DiffuserGroup.position.copy(runtime.co2DiffuserPos);
    }

    if (Aqua.RoomScene?.syncTankDimensions) {
      Aqua.RoomScene.syncTankDimensions();
    }
    if (Aqua.Aquascape) {
      Aqua.Aquascape.applySubstrate(sim.setup.substrate);
      Object.values(runtime.equipmentItems).forEach((eq) => {
        if (eq.equipKey === 'lightBar') {
          eq.data.y = TANK.H / 2 + 1.05;
        }
        Aqua.Aquascape.updateItemTransform(eq, {}, true);
      });
      runtime.propItems.forEach((p) => Aqua.Aquascape.updateItemTransform(p, {}, true));
      Aqua.Aquascape.rebuildEquipment('lightBar');
      Aqua.Aquascape.rebuildSpatialAnchors();
      Aqua.Aquascape.syncSetupUI();
    }

    if (Aqua.PanelUI) {
      Aqua.PanelUI.applyLightMode(sim.equip.lightMode || 'day', false);
    }
  }

  Aqua.SceneBuilder = {
    initScene,
    getSandHeight,
    sculptSandAt,
    resetSandTerrain,
    importSandHeights,
    rebuildTankDimensions,
    applyTankFrameStyle,
    resetBubble
  };
})(window.Aqua = window.Aqua || {});
