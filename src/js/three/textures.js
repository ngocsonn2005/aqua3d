/**
 * Procedural CanvasTextures for fish scales, species albedo (all 9 species),
 * fin rays, sand bed, caustics, god rays, and water particles.
 */
(function (Aqua) {
  'use strict';

  function getSharedScaleMaps() {
    const { runtime } = Aqua.State;
    if (runtime.sharedScaleMaps) return runtime.sharedScaleMaps;

    const W = 512, H = 256;
    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = W; bumpCanvas.height = H;
    const bCtx = bumpCanvas.getContext('2d');

    const roughCanvas = document.createElement('canvas');
    roughCanvas.width = W; roughCanvas.height = H;
    const rCtx = roughCanvas.getContext('2d');

    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, W, H);
    rCtx.fillStyle = '#383838';
    rCtx.fillRect(0, 0, W, H);

    bCtx.strokeStyle = '#303030';
    bCtx.lineWidth = 4;
    bCtx.beginPath();
    bCtx.arc(W * 0.17, H * 0.52, H * 0.36, -0.85, 0.95);
    bCtx.stroke();

    bCtx.strokeStyle = '#c8c8c8';
    bCtx.lineWidth = 3;
    bCtx.beginPath();
    bCtx.arc(W * 0.165, H * 0.52, H * 0.36, -0.85, 0.95);
    bCtx.stroke();

    const scaleW = 13, scaleH = 12;
    const startX = Math.floor(W * 0.22);

    for (let row = -1; row < H / (scaleH * 0.72) + 2; row++) {
      const cy = row * scaleH * 0.72;
      const rowOffset = (row % 2) * (scaleW * 0.5);
      for (let x = startX; x < W + scaleW; x += scaleW) {
        const cx = x + rowOffset;
        const gradB = bCtx.createRadialGradient(cx - 2, cy, 1, cx, cy, scaleW * 0.62);
        gradB.addColorStop(0.0, '#d8d8d8');
        gradB.addColorStop(0.68, '#989898');
        gradB.addColorStop(0.92, '#4a4a4a');
        gradB.addColorStop(1.0, '#6a6a6a');
        bCtx.fillStyle = gradB;
        bCtx.beginPath();
        bCtx.arc(cx, cy, scaleW * 0.58, -Math.PI * 0.55, Math.PI * 0.55);
        bCtx.closePath();
        bCtx.fill();

        const gradR = rCtx.createRadialGradient(cx - 2, cy, 1, cx, cy, scaleW * 0.6);
        gradR.addColorStop(0.0, '#222222');
        gradR.addColorStop(0.75, '#464646');
        gradR.addColorStop(1.0, '#787878');
        rCtx.fillStyle = gradR;
        rCtx.beginPath();
        rCtx.arc(cx, cy, scaleW * 0.56, -Math.PI * 0.55, Math.PI * 0.55);
        rCtx.closePath();
        rCtx.fill();
      }
    }

    bCtx.strokeStyle = 'rgba(40,40,40,0.45)';
    bCtx.lineWidth = 2;
    bCtx.beginPath();
    bCtx.moveTo(W * 0.24, H * 0.44);
    bCtx.quadraticCurveTo(W * 0.55, H * 0.39, W * 0.96, H * 0.49);
    bCtx.stroke();

    runtime.sharedScaleMaps = {
      bumpMap: new THREE.CanvasTexture(bumpCanvas),
      roughnessMap: new THREE.CanvasTexture(roughCanvas)
    };
    return runtime.sharedScaleMaps;
  }

  function paintRealisticSkinOverlay(ctx, W, H, options = {}) {
    const { scaleAlpha = 0.16, darkBackAlpha = 0.28, bellyGlowAlpha = 0.22, gillAlpha = 0.32 } = options;
    const scaleW = 13, scaleH = 12;
    const startX = Math.floor(W * 0.22);

    ctx.save();
    for (let row = -1; row < H / (scaleH * 0.72) + 2; row++) {
      const cy = row * scaleH * 0.72;
      const rowOffset = (row % 2) * (scaleW * 0.5);
      for (let x = startX; x < W + scaleW; x += scaleW) {
        const cx = x + rowOffset;
        ctx.strokeStyle = `rgba(0, 0, 0, ${scaleAlpha})`;
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.arc(cx, cy, scaleW * 0.54, -Math.PI * 0.48, Math.PI * 0.48);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 255, 255, ${scaleAlpha * 0.85})`;
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.arc(cx - 1.5, cy, scaleW * 0.42, -Math.PI * 0.42, Math.PI * 0.42);
        ctx.stroke();
      }
    }
    ctx.restore();

    const shadeGrad = ctx.createLinearGradient(0, 0, 0, H);
    shadeGrad.addColorStop(0.0, `rgba(4, 12, 24, ${darkBackAlpha})`);
    shadeGrad.addColorStop(0.24, 'rgba(0, 0, 0, 0)');
    shadeGrad.addColorStop(0.76, 'rgba(255, 255, 255, 0)');
    shadeGrad.addColorStop(1.0, `rgba(240, 248, 255, ${bellyGlowAlpha})`);
    ctx.fillStyle = shadeGrad;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.strokeStyle = `rgba(10, 15, 24, ${gillAlpha})`;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(W * 0.17, H * 0.52, H * 0.35, -0.82, 0.92);
    ctx.stroke();

    ctx.strokeStyle = `rgba(255, 255, 255, ${gillAlpha * 0.45})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(W * 0.162, H * 0.52, H * 0.35, -0.82, 0.92);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(W * 0.24, H * 0.44);
    ctx.quadraticCurveTo(W * 0.55, H * 0.39, W * 0.96, H * 0.49);
    ctx.stroke();
    ctx.restore();
  }

  function createSpeciesAlbedoTexture(speciesId) {
    const W = 512, H = 256;
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    const rnd = Aqua.Utils.randRange;

    if (speciesId === 'betta') {
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0.0, '#ea4312');
      bg.addColorStop(0.32, '#f95d16');
      bg.addColorStop(0.55, '#198ca8');
      bg.addColorStop(0.82, '#0d5e7a');
      bg.addColorStop(1.0, '#187596');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      const backGrad = ctx.createLinearGradient(0, 0, 0, H * 0.65);
      backGrad.addColorStop(0.0, '#d9380c');
      backGrad.addColorStop(0.5, 'rgba(242, 76, 20, 0.92)');
      backGrad.addColorStop(1.0, 'rgba(242, 76, 20, 0)');
      ctx.fillStyle = backGrad;
      ctx.fillRect(0, 0, W * 0.72, H * 0.65);

      const bellyIridescence = ctx.createRadialGradient(W * 0.52, H * 0.64, 15, W * 0.52, H * 0.64, W * 0.38);
      bellyIridescence.addColorStop(0.0, 'rgba(56, 224, 245, 0.95)');
      bellyIridescence.addColorStop(0.55, 'rgba(22, 163, 194, 0.72)');
      bellyIridescence.addColorStop(1.0, 'rgba(14, 116, 144, 0)');
      ctx.fillStyle = bellyIridescence;
      ctx.fillRect(W * 0.14, H * 0.32, W * 0.86, H * 0.68);

      ctx.fillStyle = '#0f2834';
      ctx.beginPath();
      ctx.arc(W * 0.16, H * 0.54, H * 0.30, -0.7, 0.8);
      ctx.strokeStyle = '#071720';
      ctx.lineWidth = 4;
      ctx.stroke();

      paintRealisticSkinOverlay(ctx, W, H, { scaleAlpha: 0.22, darkBackAlpha: 0.16, bellyGlowAlpha: 0.14, gillAlpha: 0.36 });
    } else if (speciesId === 'koi') {
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#fff7ed');
      bg.addColorStop(0.5, '#ffffff');
      bg.addColorStop(1, '#f1ece4');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      const hiGrad = ctx.createLinearGradient(0, 0, 0, H * 0.8);
      hiGrad.addColorStop(0, '#dc2626');
      hiGrad.addColorStop(0.5, '#f94c10');
      hiGrad.addColorStop(1, '#fb7124');
      ctx.fillStyle = hiGrad;

      const drawOrganicBlob = (cx, cy, rx, ry, rot) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };
      drawOrganicBlob(98, 72, 68, 56, 0.18);
      drawOrganicBlob(255, 64, 82, 68, -0.12);
      drawOrganicBlob(398, 86, 58, 54, 0.22);
      drawOrganicBlob(478, 118, 34, 48, 0);

      ctx.fillStyle = '#181c24';
      drawOrganicBlob(182, 82, 22, 16, 0.3);
      drawOrganicBlob(328, 98, 24, 18, -0.25);
      drawOrganicBlob(435, 115, 16, 13, 0.15);

      paintRealisticSkinOverlay(ctx, W, H, { scaleAlpha: 0.14, darkBackAlpha: 0.16, bellyGlowAlpha: 0.15, gillAlpha: 0.26 });
    } else if (speciesId === 'clown') {
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#ea4c00');
      bg.addColorStop(0.45, '#ff6d14');
      bg.addColorStop(0.85, '#ff8528');
      bg.addColorStop(1, '#e85200');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      const drawBand = (cx, width, bulge = 0) => {
        const drawShape = (extraW) => {
          const hw = width * 0.5 + extraW;
          ctx.beginPath();
          ctx.moveTo(cx - hw, 0);
          ctx.bezierCurveTo(cx - hw - bulge, H * 0.35, cx - hw - bulge * 0.7, H * 0.7, cx - hw * 0.8, H);
          ctx.lineTo(cx + hw * 0.8, H);
          ctx.bezierCurveTo(cx + hw - bulge * 0.3, H * 0.7, cx + hw + bulge * 0.2, H * 0.35, cx + hw, 0);
          ctx.closePath();
          ctx.fill();
        };
        ctx.fillStyle = '#121318';
        drawShape(8);
        ctx.fillStyle = '#fcfdff';
        drawShape(0);
      };

      drawBand(116, 42, 14);
      drawBand(274, 52, 34);
      drawBand(436, 30, 6);

      paintRealisticSkinOverlay(ctx, W, H, { scaleAlpha: 0.12, darkBackAlpha: 0.22, bellyGlowAlpha: 0.12, gillAlpha: 0.22 });
    } else if (speciesId === 'tang') {
      const bg = ctx.createLinearGradient(0, 0, W, 0);
      bg.addColorStop(0.0, '#0938b8');
      bg.addColorStop(0.55, '#0b60eb');
      bg.addColorStop(0.78, '#1270f5');
      bg.addColorStop(0.84, '#ffd000');
      bg.addColorStop(1.0, '#ffe230');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = '#090e1c';
      ctx.beginPath();
      ctx.moveTo(95, 76);
      ctx.bezierCurveTo(180, 32, 330, 36, 426, 98);
      ctx.lineTo(426, 150);
      ctx.bezierCurveTo(340, 112, 220, 124, 150, 112);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#0c66ef';
      ctx.beginPath();
      ctx.ellipse(258, 92, 68, 22, -0.04, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffd500';
      ctx.beginPath();
      ctx.moveTo(392, 128);
      ctx.lineTo(W, 68);
      ctx.lineTo(W, 188);
      ctx.closePath();
      ctx.fill();

      paintRealisticSkinOverlay(ctx, W, H, { scaleAlpha: 0.14, darkBackAlpha: 0.20, bellyGlowAlpha: 0.10, gillAlpha: 0.25 });
    } else if (speciesId === 'neon') {
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0.0, '#12334a');
      bg.addColorStop(0.32, '#1a5e7a');
      bg.addColorStop(0.52, '#d8eef7');
      bg.addColorStop(1.0, '#eef7fc');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      const redGrad = ctx.createLinearGradient(W * 0.44, 0, W * 0.62, 0);
      redGrad.addColorStop(0, 'rgba(235, 20, 50, 0)');
      redGrad.addColorStop(0.35, 'rgba(242, 22, 54, 0.95)');
      redGrad.addColorStop(1, 'rgba(220, 12, 42, 1)');
      ctx.fillStyle = redGrad;
      ctx.fillRect(W * 0.44, H * 0.50, W * 0.56, H * 0.44);

      const neonGrad = ctx.createLinearGradient(0, H * 0.24, 0, H * 0.54);
      neonGrad.addColorStop(0.0, 'rgba(0, 210, 255, 0)');
      neonGrad.addColorStop(0.28, '#00e5ff');
      neonGrad.addColorStop(0.55, '#66ffff');
      neonGrad.addColorStop(0.82, '#00b8ff');
      neonGrad.addColorStop(1.0, 'rgba(0, 170, 255, 0)');
      ctx.fillStyle = neonGrad;
      ctx.beginPath();
      ctx.moveTo(16, H * 0.44);
      ctx.quadraticCurveTo(W * 0.42, H * 0.28, W * 0.82, H * 0.40);
      ctx.lineTo(W * 0.78, H * 0.52);
      ctx.quadraticCurveTo(W * 0.40, H * 0.46, 16, H * 0.52);
      ctx.closePath();
      ctx.fill();

      paintRealisticSkinOverlay(ctx, W, H, { scaleAlpha: 0.10, darkBackAlpha: 0.18, bellyGlowAlpha: 0.18, gillAlpha: 0.20 });
    } else if (speciesId === 'goldfish') {
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0.0, '#d9480f');
      bg.addColorStop(0.28, '#f76707');
      bg.addColorStop(0.58, '#ff922b');
      bg.addColorStop(0.82, '#ffd43b');
      bg.addColorStop(1.0, '#fff3bf');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      const sheen = ctx.createRadialGradient(W * 0.48, H * 0.48, 12, W * 0.48, H * 0.48, W * 0.36);
      sheen.addColorStop(0, 'rgba(255, 240, 175, 0.32)');
      sheen.addColorStop(1, 'rgba(255, 200, 90, 0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(0, 0, W, H);

      paintRealisticSkinOverlay(ctx, W, H, { scaleAlpha: 0.20, darkBackAlpha: 0.18, bellyGlowAlpha: 0.28, gillAlpha: 0.26 });
    } else if (speciesId === 'guppy') {
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#1f6f6a');
      bg.addColorStop(0.5, '#7fd6c2');
      bg.addColorStop(1, '#f4f1e4');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      const hues = [20, 340, 195, 48];
      for (let i = 0; i < 26; i++) {
        ctx.fillStyle = `hsla(${hues[i % 4]}, 90%, 60%, 0.75)`;
        ctx.beginPath();
        ctx.arc(rnd(W * 0.45, W * 0.95), rnd(H * 0.2, H * 0.8), rnd(5, 15), 0, Math.PI * 2);
        ctx.fill();
      }
      paintRealisticSkinOverlay(ctx, W, H, { scaleAlpha: 0.18, darkBackAlpha: 0.16, bellyGlowAlpha: 0.2, gillAlpha: 0.22 });
    } else if (speciesId === 'discus') {
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#d9480f');
      bg.addColorStop(0.5, '#f97316');
      bg.addColorStop(1, '#fde68a');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = 'rgba(34, 211, 238, 0.72)';
      ctx.lineWidth = 9;
      for (let k = 0; k < 7; k++) {
        ctx.beginPath();
        for (let u = 0; u <= W; u += 8) {
          const y = H * (0.1 + k * 0.13) + Math.sin(u * 0.03 + k) * 9;
          if (u === 0) ctx.moveTo(u, y);
          else ctx.lineTo(u, y);
        }
        ctx.stroke();
      }
      paintRealisticSkinOverlay(ctx, W, H, { scaleAlpha: 0.18, darkBackAlpha: 0.16, bellyGlowAlpha: 0.2, gillAlpha: 0.22 });
    } else {
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0.0, '#b59c6b');
      bg.addColorStop(0.18, '#dbe5ef');
      bg.addColorStop(0.55, '#eef4f9');
      bg.addColorStop(1.0, '#c8d6e5');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      [
        { x: 96, w: 30, alpha: 0.88 },
        { x: 224, w: 46, alpha: 0.92 },
        { x: 356, w: 42, alpha: 0.88 },
        { x: 458, w: 28, alpha: 0.78 }
      ].forEach((b) => {
        const g = ctx.createLinearGradient(b.x - b.w * 0.6, 0, b.x + b.w * 0.6, 0);
        g.addColorStop(0.0, 'rgba(18, 22, 30, 0)');
        g.addColorStop(0.22, `rgba(18, 22, 30, ${b.alpha})`);
        g.addColorStop(0.78, `rgba(18, 22, 30, ${b.alpha})`);
        g.addColorStop(1.0, 'rgba(18, 22, 30, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(b.x - b.w * 0.6, 0, b.w * 1.2, H);
      });

      paintRealisticSkinOverlay(ctx, W, H, { scaleAlpha: 0.15, darkBackAlpha: 0.16, bellyGlowAlpha: 0.16, gillAlpha: 0.22 });
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    return tex;
  }

  function createFinRayTexture(finColorCfg) {
    const W = 256, H = 256;
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, W, H);

    const grad = ctx.createLinearGradient(0, 0, W, 0);
    if (finColorCfg.innerBand) {
      grad.addColorStop(0.0, finColorCfg.innerBand);
      grad.addColorStop(0.28, finColorCfg.innerBand);
      grad.addColorStop(0.45, finColorCfg.base);
      grad.addColorStop(0.85, finColorCfg.base);
      grad.addColorStop(1.0, finColorCfg.tip);
    } else {
      grad.addColorStop(0.0, finColorCfg.base);
      grad.addColorStop(0.72, finColorCfg.base);
      grad.addColorStop(1.0, finColorCfg.tip);
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    const rayCount = 34;
    for (let i = 0; i <= rayCount; i++) {
      const y = (i / rayCount) * H;
      ctx.strokeStyle = finColorCfg.ray;
      ctx.lineWidth = i % 2 === 0 ? 1.7 : 0.9;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.quadraticCurveTo(W * 0.5, y + Math.sin(i * 0.6) * 2.5, W, y);
      ctx.stroke();
    }

    if (finColorCfg.edge) {
      const edgeGrad = ctx.createLinearGradient(W * 0.84, 0, W, 0);
      edgeGrad.addColorStop(0, 'rgba(0,0,0,0)');
      edgeGrad.addColorStop(0.45, finColorCfg.edge);
      edgeGrad.addColorStop(1, finColorCfg.edge);
      ctx.fillStyle = edgeGrad;
      ctx.fillRect(W * 0.84, 0, W * 0.16, H);
    }

    // Soft gossamer outer membrane feathering so fin tips blend naturally into water
    ctx.save();
    ctx.globalCompositeOperation = 'destination-in';
    const alphaMask = ctx.createLinearGradient(0, 0, W, 0);
    alphaMask.addColorStop(0.0, 'rgba(255,255,255,1)');
    alphaMask.addColorStop(0.76, 'rgba(255,255,255,0.96)');
    alphaMask.addColorStop(0.94, 'rgba(255,255,255,0.68)');
    alphaMask.addColorStop(1.0, 'rgba(255,255,255,0.18)');
    ctx.fillStyle = alphaMask;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    return tex;
  }

  let cachedRockTex = null;
  let cachedBarkTex = null;

  function createRockTexture() {
    if (cachedRockTex) return cachedRockTex;
    const W = 256, H = 256;
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#5e6b78';
    ctx.fillRect(0, 0, W, H);

    // Sedimentary Seiryu stone strata lines
    for (let i = 0; i < 42; i++) {
      const y = (i / 42) * H;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(226,232,240,0.16)' : 'rgba(15,23,42,0.22)';
      ctx.lineWidth = 1 + Math.random() * 2.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(W * 0.33, y + (Math.random() - 0.5) * 14, W * 0.66, y + (Math.random() - 0.5) * 14, W, y);
      ctx.stroke();
    }

    // Mineral speckles & subtle algae/moss flecks
    for (let i = 0; i < 1800; i++) {
      const r = Math.random();
      ctx.fillStyle = r > 0.85 ? 'rgba(52, 92, 58, 0.28)' : r > 0.45 ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.18)';
      ctx.fillRect(Math.random() * W, Math.random() * H, 2, 2);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    cachedRockTex = tex;
    return tex;
  }

  function createBarkTexture() {
    if (cachedBarkTex) return cachedBarkTex;
    const W = 256, H = 256;
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#4b3322';
    ctx.fillRect(0, 0, W, H);

    for (let i = 0; i < 90; i++) {
      const x = Math.random() * W;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(24, 14, 8, 0.36)' : 'rgba(120, 86, 58, 0.26)';
      ctx.lineWidth = 1 + Math.random() * 3;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.quadraticCurveTo(x + (Math.random() - 0.5) * 18, H * 0.5, x + (Math.random() - 0.5) * 8, H);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 1);
    cachedBarkTex = tex;
    return tex;
  }

  function createUnderwaterEnvMap(renderer) {
    const W = 256, H = 128;
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0.0, '#d8f6ff');
    grad.addColorStop(0.22, '#5cc8e8');
    grad.addColorStop(0.52, '#135373');
    grad.addColorStop(0.82, '#0a2b40');
    grad.addColorStop(1.0, '#7c6a4e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Overhead caustic light hotspots for wet scale & eye speculars
    for (let i = 0; i < 6; i++) {
      const cx = (i + 0.5) * (W / 6);
      const rg = ctx.createRadialGradient(cx, H * 0.14, 2, cx, H * 0.14, 34);
      rg.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
      rg.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, W, H * 0.45);
    }

    const eqTex = new THREE.CanvasTexture(canvas);
    eqTex.mapping = THREE.EquirectangularReflectionMapping;
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const rt = pmrem.fromEquirectangular(eqTex);
    eqTex.dispose();
    pmrem.dispose();
    return rt.texture;
  }

  function createSandTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 256; canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#d9c29b';
    ctx.fillRect(0, 0, 256, 256);

    for (let y = 0; y < 256; y += 2) {
      ctx.fillStyle = `rgba(190, 160, 118, ${0.14 + Math.sin(y * 0.14) * 0.06})`;
      ctx.fillRect(0, y, 256, 2);
    }
    for (let i = 0; i < 4800; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,248,232,0.28)' : 'rgba(130,104,70,0.22)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 1.5, 1.5);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 2.5);
    return tex;
  }

  function createCausticsTexture() {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size; canvas.height = size;
    const ctx = canvas.getContext('2d');
    const imgData = ctx.createImageData(size, size);
    const data = imgData.data;

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = (x / size) * Math.PI * 2;
        const v = (y / size) * Math.PI * 2;
        const w1 = Math.sin(u * 3 + Math.sin(v * 2));
        const w2 = Math.cos(v * 3 + Math.cos(u * 2));
        const w3 = Math.sin((u + v) * 2 - Math.cos((u - v) * 3));
        const val = Math.abs(w1 + w2 + w3) / 3;
        const caustic = Math.pow(1.0 - Math.min(1.0, val * 1.35), 3.2);
        const idx = (y * size + x) * 4;
        data[idx] = Math.min(255, Math.floor(caustic * 215));
        data[idx + 1] = Math.min(255, Math.floor(caustic * 250));
        data[idx + 2] = Math.min(255, Math.floor(caustic * 255));
        data[idx + 3] = Math.min(255, Math.floor(caustic * 255));
      }
    }
    ctx.putImageData(imgData, 0, 0);
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3.5, 2.0);
    return tex;
  }

  function createGodRayTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 128; canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const gradV = ctx.createLinearGradient(0, 0, 0, 256);
    gradV.addColorStop(0.0, 'rgba(255,255,255,0.85)');
    gradV.addColorStop(0.38, 'rgba(255,255,255,0.34)');
    gradV.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = gradV;
    ctx.fillRect(0, 0, 128, 256);

    ctx.globalCompositeOperation = 'destination-in';
    const gradH = ctx.createLinearGradient(0, 0, 128, 0);
    gradH.addColorStop(0, 'rgba(255,255,255,0)');
    gradH.addColorStop(0.5, 'rgba(255,255,255,1)');
    gradH.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradH;
    ctx.fillRect(0, 0, 128, 256);
    return new THREE.CanvasTexture(canvas);
  }

  function createSoftParticleTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 64; canvas.height = 64;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.4, 'rgba(190,245,255,0.55)');
    grad.addColorStop(1, 'rgba(120,220,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(canvas);
  }

  Aqua.Textures = {
    getSharedScaleMaps,
    createSpeciesAlbedoTexture,
    createFinRayTexture,
    createSandTexture,
    createCausticsTexture,
    createGodRayTexture,
    createSoftParticleTexture,
    createRockTexture,
    createBarkTexture,
    createUnderwaterEnvMap
  };
})(window.Aqua = window.Aqua || {});
