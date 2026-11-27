/**
 * Lofted 3D fish anatomy builder, rayed fins, S-wave vertex shader,
 * eyes, barbels, and 3D Ich disease spot meshes.
 */
(function (Aqua) {
  'use strict';

  function mergeBufferGeometriesSimple(geos) {
    let totalVerts = 0, totalIdx = 0;
    geos.forEach((g) => {
      totalVerts += g.attributes.position.count;
      totalIdx += g.index.count;
    });

    const pos = new Float32Array(totalVerts * 3);
    const norm = new Float32Array(totalVerts * 3);
    const uv = new Float32Array(totalVerts * 2);
    const idx = new Uint32Array(totalIdx);

    let vOffset = 0, iOffset = 0;
    geos.forEach((g) => {
      pos.set(g.attributes.position.array, vOffset * 3);
      norm.set(g.attributes.normal.array, vOffset * 3);
      uv.set(g.attributes.uv.array, vOffset * 2);
      const gIdx = g.index.array;
      for (let k = 0; k < gIdx.length; k++) {
        idx[iOffset + k] = gIdx[k] + vOffset;
      }
      vOffset += g.attributes.position.count;
      iOffset += gIdx.length;
    });

    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
    merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    merged.setIndex(new THREE.BufferAttribute(idx, 1));
    return merged;
  }

  function buildLoftedFishBody(species) {
    const lenSegs = 48;
    const radSegs = 28;
    const L = species.length;
    const positions = [], uvs = [], indices = [];

    for (let i = 0; i <= lenSegs; i++) {
      const t = i / lenSegs;
      const z = L * (0.5 - t);
      const { halfW, topY, botY } = species.profile(t);
      const midY = (topY + botY) * 0.5;
      const halfH = (topY - botY) * 0.5;

      const gillFlare = 1.0 + 0.075 * Math.exp(-Math.pow((t - 0.225) / 0.034, 2));
      const mouthPinch = t < 0.045 ? (0.80 + 0.20 * (t / 0.045)) : 1.0;

      for (let j = 0; j <= radSegs; j++) {
        const frac = j / radSegs;
        const theta = frac * Math.PI * 2;
        const sinT = Math.sin(theta), cosT = Math.cos(theta);
        const teardrop = 1.0 + 0.09 * cosT;
        const x = sinT * halfW * gillFlare * teardrop * mouthPinch;
        const y = midY + cosT * halfH * mouthPinch;
        positions.push(x, y, z);
        uvs.push(t, 1.0 - Math.abs(1.0 - frac * 2.0));
      }
    }

    const stride = radSegs + 1;
    for (let i = 0; i < lenSegs; i++) {
      for (let j = 0; j < radSegs; j++) {
        const a = i * stride + j, b = (i + 1) * stride + j;
        const c = (i + 1) * stride + (j + 1), d = i * stride + (j + 1);
        indices.push(a, d, b, b, d, c);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  function buildCaudalFinGeometry(species) {
    const fc = species.finConfig;
    const L = species.length;
    const baseZ = -L * 0.485;
    const tailLen = species.tailLen;
    const spread = fc.tailSpread;

    const makeLobe = (angleOutX = 0, yShift = 0, scaleY = 1) => {
      const segU = 18;
      const segV = fc.tailType === 'crowntail' ? 42 : 14;
      const pos = [], uvs = [], idx = [];

      for (let i = 0; i <= segU; i++) {
        const u = i / segU;
        const z = baseZ - u * tailLen;

        let topH, botH, notch = 0;
        if (fc.tailType === 'crowntail') {
          const fan = Math.sin(Math.pow(u, 0.55) * Math.PI * 0.62);
          topH = (0.08 + spread * fan) * scaleY;
          botH = -(0.08 + spread * fan * 1.12) * scaleY;
        } else if (fc.tailType === 'rounded') {
          const r = Math.sin(u * Math.PI * 0.78 + 0.25);
          topH = (0.08 + spread * r) * scaleY;
          botH = -topH;
        } else if (fc.tailType === 'wedge') {
          topH = (0.07 + spread * Math.pow(u, 0.85)) * scaleY;
          botH = -topH;
          notch = 0.08 * tailLen;
        } else if (fc.tailType === 'veil') {
          topH = (0.09 + spread * Math.pow(u, 0.72)) * scaleY;
          botH = -(0.09 + spread * Math.pow(u, 0.78) * 1.12) * scaleY;
          notch = 0.28 * tailLen;
        } else if (fc.tailType === 'angel') {
          topH = (0.08 + spread * Math.pow(u, 0.78)) * scaleY;
          botH = -topH;
          notch = 0.16 * tailLen;
        } else {
          topH = (0.07 + spread * Math.pow(u, 0.82)) * scaleY;
          botH = -topH;
          notch = 0.30 * tailLen;
        }

        for (let j = 0; j <= segV; j++) {
          const v = j / segV;
          let y = botH + (topH - botH) * v + yShift;
          const centerDist = 1.0 - Math.abs(v - 0.5) * 2.0;
          let zFinal = z + Math.pow(u, 1.5) * Math.pow(Math.max(0, centerDist), 1.6) * notch;
          let x = angleOutX * u + Math.sin(v * Math.PI) * angleOutX * 0.25 * u;

          if (fc.tailType === 'crowntail') {
            const rayWave = Math.abs(Math.sin(v * Math.PI * 13.0));
            const webbingCut = Math.pow(1.0 - rayWave, 1.5);
            const spikeLength = 1.0 - webbingCut * 0.42;
            const radialOut = Math.pow(u, 1.25) * webbingCut * tailLen * 0.44;
            zFinal = baseZ - (u * tailLen * spikeLength);
            y += (v - 0.5) * 2.0 * radialOut * 0.52;
            x += Math.sin(v * Math.PI * 6.0) * 0.055 * u;
          } else if (fc.tailType === 'rounded') {
            zFinal += Math.pow(u, 2.0) * Math.pow(Math.max(0, 1 - centerDist), 2.0) * (tailLen * 0.24);
          }

          pos.push(x, y, zFinal);
          uvs.push(u, v);
        }
      }

      const stride = segV + 1;
      for (let i = 0; i < segU; i++) {
        for (let j = 0; j < segV; j++) {
          const a = i * stride + j, b = (i + 1) * stride + j;
          const c = (i + 1) * stride + (j + 1), d = i * stride + (j + 1);
          idx.push(a, b, d, b, c, d);
        }
      }

      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      return g;
    };

    if (fc.tailType === 'veil') {
      return mergeBufferGeometriesSimple([makeLobe(0.24, 0.02, 1.0), makeLobe(-0.24, 0.02, 1.0)]);
    }
    return makeLobe(0, 0, 1.0);
  }

  function buildMedianFinGeometry(species, isDorsal) {
    const cfg = isDorsal ? species.finConfig.dorsal : species.finConfig.anal;
    const L = species.length;
    const segZ = cfg.crowntail ? 32 : 16;
    const segH = 8;
    const dir = isDorsal ? 1 : -1;
    const pos = [], uvs = [], idx = [];

    for (let i = 0; i <= segZ; i++) {
      const s = i / segZ;
      const t = cfg.tStart + (cfg.tEnd - cfg.tStart) * s;
      const prof = species.profile(t);
      const baseY = isDorsal ? prof.topY * 0.92 : prof.botY * 0.92;
      const baseZ = L * (0.5 - t);

      let hFactor;
      if (cfg.crowntail) {
        const envelope = Math.sin(Math.pow(s, 0.62) * Math.PI);
        const raySpikes = 0.64 + 0.42 * Math.abs(Math.sin(s * Math.PI * 10.0));
        hFactor = envelope * raySpikes;
      } else if (cfg.filamentous) {
        hFactor = Math.sin(Math.pow(s, 0.55) * Math.PI) * (1.0 + 0.45 * Math.exp(-Math.pow((s - 0.25) / 0.22, 2)));
      } else {
        hFactor = Math.sin(Math.pow(s, 0.72) * Math.PI);
      }
      const finH = cfg.height * Math.max(0.05, hFactor);

      for (let j = 0; j <= segH; j++) {
        const u = j / segH;
        const y = baseY + dir * finH * u;
        const z = baseZ - cfg.sweep * Math.pow(u, 1.35) * (0.4 + 0.6 * s);
        const x = cfg.crowntail ? Math.sin(s * Math.PI * 5.0) * 0.03 * u : 0;
        pos.push(x, y, z);
        uvs.push(u, s);
      }
    }

    const stride = segH + 1;
    for (let i = 0; i < segZ; i++) {
      for (let j = 0; j < segH; j++) {
        const a = i * stride + j, b = (i + 1) * stride + j;
        const c = (i + 1) * stride + (j + 1), d = i * stride + (j + 1);
        idx.push(a, b, d, b, c, d);
      }
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  function buildPelvicFinsGeometry(species) {
    const cfg = species.finConfig.pelvic;
    const L = species.length;
    const prof = species.profile(cfg.tPos);
    const baseZ = L * (0.5 - cfg.tPos);
    const baseY = prof.botY * 0.88;

    const makeSide = (side) => {
      const segU = 8, segV = 4;
      const pos = [], uvs = [], idx = [];
      for (let i = 0; i <= segU; i++) {
        const u = i / segU;
        for (let j = 0; j <= segV; j++) {
          const v = j / segV;
          const spread = Math.sin(Math.pow(u, 0.6) * Math.PI) * cfg.width;
          const x = side * (prof.halfW * 0.25 + u * (cfg.filamentous ? 0.08 : 0.14));
          const y = baseY - u * cfg.len * (cfg.filamentous ? 1.0 : 0.72);
          const z = baseZ - u * cfg.len * (cfg.filamentous ? 0.55 : 0.75) - (v - 0.5) * spread;
          pos.push(x, y, z);
          uvs.push(u, v);
        }
      }
      const stride = segV + 1;
      for (let i = 0; i < segU; i++) {
        for (let j = 0; j < segV; j++) {
          const a = i * stride + j, b = (i + 1) * stride + j;
          const c = (i + 1) * stride + (j + 1), d = i * stride + (j + 1);
          idx.push(a, b, d, b, c, d);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      return g;
    };

    return mergeBufferGeometriesSimple([makeSide(1), makeSide(-1)]);
  }

  function buildPectoralFinGeometry(species) {
    const cfg = species.finConfig.pectoral;
    const segU = 8, segV = 6;
    const pos = [], uvs = [], idx = [];

    for (let i = 0; i <= segU; i++) {
      const u = i / segU;
      const w = Math.sin(Math.pow(u, 0.55) * Math.PI * 0.92 + 0.1) * cfg.width;
      for (let j = 0; j <= segV; j++) {
        const v = j / segV;
        const x = u * cfg.len;
        const y = (v - 0.5) * w - Math.pow(u, 1.4) * 0.08;
        const z = -u * cfg.len * 0.55 - (v - 0.5) * w * 0.35;
        pos.push(x, y, z);
        uvs.push(u, v);
      }
    }

    const stride = segV + 1;
    for (let i = 0; i < segU; i++) {
      for (let j = 0; j < segV; j++) {
        const a = i * stride + j, b = (i + 1) * stride + j;
        const c = (i + 1) * stride + (j + 1), d = i * stride + (j + 1);
        idx.push(a, b, d, b, c, d);
      }
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  function getSpeciesAssets(species) {
    const { runtime } = Aqua.State;
    if (runtime.speciesAssetCache[species.id]) return runtime.speciesAssetCache[species.id];

    const scaleMaps = Aqua.Textures.getSharedScaleMaps();
    const albedoMap = Aqua.Textures.createSpeciesAlbedoTexture(species.id);
    const finMap = Aqua.Textures.createFinRayTexture(species.finColors);
    const tailMap = species.finColors.tailOverride
      ? Aqua.Textures.createFinRayTexture(species.finColors.tailOverride)
      : finMap;

    const bodyGeo = buildLoftedFishBody(species);
    const caudalGeo = buildCaudalFinGeometry(species);
    const dorsalGeo = buildMedianFinGeometry(species, true);
    const analGeo = buildMedianFinGeometry(species, false);
    const pelvicGeo = buildPelvicFinsGeometry(species);
    const medianFinsGeo = mergeBufferGeometriesSimple([dorsalGeo, analGeo, pelvicGeo]);
    const pectoralGeo = buildPectoralFinGeometry(species);

    runtime.speciesAssetCache[species.id] = {
      scaleMaps, albedoMap, finMap, tailMap,
      bodyGeo, caudalGeo, medianFinsGeo, pectoralGeo
    };
    return runtime.speciesAssetCache[species.id];
  }

  function attachSwimWaveShader(material, swimUniforms) {
    material.customProgramCacheKey = () => 'realistic-fish-swave-caustic-v5';
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uSwimPhase = swimUniforms.uSwimPhase;
      shader.uniforms.uSwimAmp = swimUniforms.uSwimAmp;
      shader.uniforms.uTurnBend = swimUniforms.uTurnBend;
      shader.uniforms.uHeadZ = swimUniforms.uHeadZ;
      shader.uniforms.uInvLen = swimUniforms.uInvLen;
      shader.uniforms.uCausticTime = swimUniforms.uCausticTime;
      shader.uniforms.uCausticStrength = swimUniforms.uCausticStrength;

      shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        `#include <common>
        uniform float uSwimPhase;
        uniform float uSwimAmp;
        uniform float uTurnBend;
        uniform float uHeadZ;
        uniform float uInvLen;
        varying vec3 vFishWorldPos;
        varying vec3 vFishWorldNorm;`
      );

      shader.vertexShader = shader.vertexShader.replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        float nDist = clamp((uHeadZ - position.z) * uInvLen, 0.0, 1.38);
        float nFlex = pow(nDist, 1.80);
        float nFinLag = abs(position.y) * 0.85;
        float dWave = -cos(nDist * 5.6 - uSwimPhase + nFinLag) * 5.6 * uInvLen * uSwimAmp * nFlex;
        objectNormal = normalize(vec3(objectNormal.x, objectNormal.y, objectNormal.z - dWave * objectNormal.x * 0.65));`
      );

      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float sDist = clamp((uHeadZ - transformed.z) * uInvLen, 0.0, 1.38);
        float sFlex = pow(sDist, 1.80);
        float sFinLag = abs(transformed.y) * 0.85;
        float sWave = sin(sDist * 5.6 - uSwimPhase + sFinLag) * uSwimAmp * sFlex;
        float sBend = uTurnBend * sFlex * sFlex;
        float gillBreath = smoothstep(0.14, 0.24, sDist) * (1.0 - smoothstep(0.24, 0.34, sDist));
        transformed.x += sWave + sBend + sign(transformed.x) * gillBreath * sin(uSwimPhase * 0.5) * 0.014;`
      );

      shader.vertexShader = shader.vertexShader.replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vFishWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vFishWorldNorm = normalize(mat3(modelMatrix) * objectNormal);`
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        `#include <common>
        uniform float uCausticTime;
        uniform float uCausticStrength;
        varying vec3 vFishWorldPos;
        varying vec3 vFishWorldNorm;`
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `float topMask = smoothstep(-0.15, 0.75, vFishWorldNorm.y);
        float cw1 = sin(vFishWorldPos.x * 2.1 + uCausticTime * 1.4 + sin(vFishWorldPos.z * 1.7 - uCausticTime));
        float cw2 = cos(vFishWorldPos.z * 2.3 - uCausticTime * 1.2 + cos(vFishWorldPos.x * 1.6 + uCausticTime * 0.8));
        float cVal = pow(max(0.0, 1.0 - abs(cw1 + cw2) * 0.62), 2.8);
        gl_FragColor.rgb += vec3(0.55, 0.88, 1.0) * (cVal * topMask * uCausticStrength);
        #include <dithering_fragment>`
      );
    };
  }

  function buildRealisticEyes(species, parentGroup) {
    const L = species.length;
    const tEye = 1.0 - species.eyePos[2];
    const prof = species.profile(tEye);
    const eyeZ = L * (0.5 - tEye);
    const eyeY = prof.topY * 0.32;
    const eyeX = prof.halfW * 0.86;
    const r = species.eyeSize;

    const irisMat = new THREE.MeshPhysicalMaterial({ color: species.irisColor, metalness: 0.45, roughness: 0.22, clearcoat: 1.0 });
    const pupilMat = new THREE.MeshStandardMaterial({ color: 0x050508, roughness: 0.08, metalness: 0.1 });
    const corneaMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.34, roughness: 0.02, metalness: 0.05, clearcoat: 1.0 });

    const irisGeo = new THREE.SphereGeometry(r, 14, 14);
    const pupilGeo = new THREE.SphereGeometry(r * 0.56, 12, 12);
    const corneaGeo = new THREE.SphereGeometry(r * 1.12, 14, 14);

    [-1, 1].forEach((side) => {
      const eyeGroup = new THREE.Group();
      eyeGroup.position.set(side * eyeX, eyeY, eyeZ);

      const iris = new THREE.Mesh(irisGeo, irisMat);
      iris.scale.set(0.62, 1.0, 1.0);
      eyeGroup.add(iris);

      const pupil = new THREE.Mesh(pupilGeo, pupilMat);
      pupil.scale.set(0.55, 1.0, 1.0);
      pupil.position.set(side * r * 0.36, 0, r * 0.08);
      eyeGroup.add(pupil);

      const cornea = new THREE.Mesh(corneaGeo, corneaMat);
      cornea.scale.set(0.68, 1.02, 1.02);
      cornea.position.set(side * r * 0.12, 0, 0);
      eyeGroup.add(cornea);

      parentGroup.add(eyeGroup);
    });
  }

  function buildKoiBarbels(species, parentGroup) {
    const L = species.length;
    const barbelMat = new THREE.MeshStandardMaterial({ color: 0xfde8d0, roughness: 0.35, metalness: 0.05 });

    [-1, 1].forEach((side) => {
      const curve1 = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.085, -0.055, L * 0.44),
        new THREE.Vector3(side * 0.155, -0.115, L * 0.455),
        new THREE.Vector3(side * 0.215, -0.175, L * 0.425)
      ]);
      parentGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve1, 8, 0.011, 6, false), barbelMat));

      const curve2 = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.06, -0.045, L * 0.465),
        new THREE.Vector3(side * 0.105, -0.085, L * 0.48),
        new THREE.Vector3(side * 0.135, -0.115, L * 0.465)
      ]);
      parentGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve2, 6, 0.008, 6, false), barbelMat));
    });
  }

  function buildIchSpotsGroup(species) {
    const group = new THREE.Group();
    group.visible = false;
    const spotGeo = new THREE.SphereGeometry(0.022, 6, 6);
    const spotMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const L = species.length;

    for (let i = 0; i < 16; i++) {
      const t = 0.16 + Math.random() * 0.72;
      const prof = species.profile(t);
      const side = Math.random() > 0.5 ? 1 : -1;
      const yRatio = (Math.random() - 0.5) * 1.4;
      const spot = new THREE.Mesh(spotGeo, spotMat);
      spot.position.set(
        side * prof.halfW * (0.94 - Math.abs(yRatio) * 0.2),
        yRatio * prof.topY * 0.7,
        L * (0.5 - t)
      );
      group.add(spot);
    }
    return group;
  }

  function createRealisticFish(species) {
    const { sim } = Aqua.State;
    const { THEMES } = Aqua.Config;
    const assets = getSpeciesAssets(species);
    const fishGroup = new THREE.Group();

    const swimUniforms = {
      uSwimPhase: { value: Math.random() * Math.PI * 2 },
      uSwimAmp: { value: 0.22 },
      uTurnBend: { value: 0.0 },
      uHeadZ: { value: species.length * 0.5 },
      uInvLen: { value: 1.0 / (species.length + species.tailLen) },
      uCausticTime: { value: 0.0 },
      uCausticStrength: { value: 0.22 }
    };

    const themeGlow = THEMES[sim.equip.lightMode].fishEmissiveMult;

    const bodyMat = new THREE.MeshPhysicalMaterial({
      map: assets.albedoMap,
      bumpMap: assets.scaleMaps.bumpMap,
      bumpScale: 0.025,
      roughnessMap: assets.scaleMaps.roughnessMap,
      roughness: 0.36,
      metalness: species.metalness,
      clearcoat: Math.max(0.88, species.clearcoat),
      clearcoatRoughness: 0.08,
      reflectivity: 0.95,
      envMapIntensity: 1.15,
      emissive: new THREE.Color(species.glowColor),
      emissiveIntensity: species.glowStrength * themeGlow
    });
    attachSwimWaveShader(bodyMat, swimUniforms);

    const bodyMesh = new THREE.Mesh(assets.bodyGeo, bodyMat);
    bodyMesh.castShadow = true;
    fishGroup.add(bodyMesh);

    const finMat = new THREE.MeshPhysicalMaterial({
      map: assets.finMap,
      transparent: true,
      opacity: 0.92,
      roughness: 0.22,
      metalness: 0.08,
      clearcoat: 0.72,
      envMapIntensity: 1.0,
      side: THREE.DoubleSide,
      depthWrite: false,
      emissive: new THREE.Color(species.glowColor),
      emissiveIntensity: species.glowStrength * themeGlow * 0.55
    });
    attachSwimWaveShader(finMat, swimUniforms);

    const tailMat = assets.tailMap === assets.finMap
      ? finMat
      : (() => {
          const m = finMat.clone();
          m.map = assets.tailMap;
          attachSwimWaveShader(m, swimUniforms);
          return m;
        })();

    fishGroup.add(new THREE.Mesh(assets.caudalGeo, tailMat));
    fishGroup.add(new THREE.Mesh(assets.medianFinsGeo, finMat));

    const pecMat = new THREE.MeshPhysicalMaterial({
      map: assets.finMap,
      transparent: true,
      opacity: 0.88,
      roughness: 0.25,
      clearcoat: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false
    });

    const pecCfg = species.finConfig.pectoral;
    const pecProf = species.profile(pecCfg.tPos);
    const pecZ = species.length * (0.5 - pecCfg.tPos);
    const pecY = pecCfg.yOffset;
    const pecX = pecProf.halfW * 0.85;

    const leftPecPivot = new THREE.Group();
    leftPecPivot.position.set(pecX, pecY, pecZ);
    leftPecPivot.add(new THREE.Mesh(assets.pectoralGeo, pecMat));
    fishGroup.add(leftPecPivot);

    const rightPecPivot = new THREE.Group();
    rightPecPivot.position.set(-pecX, pecY, pecZ);
    const rightPec = new THREE.Mesh(assets.pectoralGeo, pecMat);
    rightPec.scale.x = -1;
    rightPecPivot.add(rightPec);
    fishGroup.add(rightPecPivot);

    buildRealisticEyes(species, fishGroup);
    if (species.hasBarbels) buildKoiBarbels(species, fishGroup);

    const ichSpots = buildIchSpotsGroup(species);
    fishGroup.add(ichSpots);

    const sizeVar = 0.88 + Math.random() * 0.24;
    fishGroup.scale.setScalar(sizeVar);

    return { group: fishGroup, bodyMesh, bodyMat, finMat, tailMat, swimUniforms, leftPecPivot, rightPecPivot, ichSpots };
  }

  Aqua.FishGeometry = { createRealisticFish };
})(window.Aqua = window.Aqua || {});
