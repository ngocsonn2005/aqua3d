/**
 * Anatomical profiles, fin morphology, shading parameters, and economy pricing
 * for all 9 procedural fish species.
 */
(function (Aqua) {
  'use strict';

  const SPECIES_CONFIG = {
    betta: {
      id: 'betta',
      shortName: 'Betta',
      name: 'Cá Betta Đuôi Tưa (Crowntail)',
      desc: 'Thân ánh kim xanh ngọc lam pha cam đỏ, bộ vây tia tưa rực rỡ',
      price: 45,
      predator: true,
      swatchHex: '#ea580c',
      bioload: 1.2,
      length: 1.48,
      tailLen: 1.32,
      speed: 1.55,
      schooling: false,
      territorial: true,
      hasBarbels: false,
      irisColor: 0xd97706,
      eyeSize: 0.056,
      eyePos: [0.11, 0.07, 0.85],
      glowColor: 0x38bdf8,
      glowStrength: 0.28,
      metalness: 0.42,
      clearcoat: 0.96,
      finColors: {
        base: 'rgba(225,52,18,0.92)',
        tip: 'rgba(248,113,56,0.75)',
        ray: 'rgba(255,190,130,0.85)',
        innerBand: 'rgba(56,225,248,0.88)',
        edge: null
      },
      profile(t) {
        const sTop = Math.sin(Math.pow(t, 0.56) * Math.PI);
        const sBot = Math.sin(Math.pow(t, 0.60) * Math.PI);
        const ped = 0.068 * Math.pow(t, 2.0);
        const halfW = 0.165 * Math.sin(Math.pow(t, 0.52) * Math.PI) + 0.018;
        const topY = 0.27 * sTop + ped * 0.72;
        const botY = -(0.26 * sBot + ped * 0.72);
        return { halfW: Math.max(0.004, halfW), topY: Math.max(0.004, topY), botY: Math.min(-0.004, botY) };
      },
      finConfig: {
        tailType: 'crowntail', tailSpread: 0.96,
        dorsal: { tStart: 0.44, tEnd: 0.86, height: 0.74, sweep: 0.52, crowntail: true },
        anal: { tStart: 0.42, tEnd: 0.88, height: 0.78, sweep: 0.48, crowntail: true },
        pelvic: { tPos: 0.30, len: 0.72, width: 0.12, filamentous: true },
        pectoral: { tPos: 0.26, yOffset: -0.06, len: 0.44, width: 0.26 }
      }
    },
    koi: {
      id: 'koi',
      shortName: 'Koi',
      name: 'Cá Koi (Kohaku / Sanke)',
      desc: 'Thân cá chép thuôn mượt, có râu 3D và lớp vảy ánh ngọc',
      price: 95,
      predator: true,
      swatchHex: '#ef4444',
      bioload: 2.2,
      length: 2.55,
      tailLen: 0.72,
      speed: 2.05,
      schooling: false,
      territorial: false,
      hasBarbels: true,
      irisColor: 0xe6b85c,
      eyeSize: 0.068,
      eyePos: [0.125, 0.085, 0.84],
      glowColor: 0xff6b2b,
      glowStrength: 0.18,
      metalness: 0.18,
      clearcoat: 0.92,
      finColors: {
        base: 'rgba(255,250,242,0.88)',
        tip: 'rgba(255,245,232,0.28)',
        ray: 'rgba(255,235,215,0.85)',
        edge: null
      },
      profile(t) {
        const s = Math.sin(Math.pow(t, 0.62) * Math.PI);
        const peduncle = 0.075 * Math.pow(t, 2.2);
        const halfW = (0.31 * Math.sin(Math.pow(t, 0.52) * Math.PI) + 0.032) * (1 - 0.55 * Math.pow(t, 3));
        const topY = 0.34 * s + peduncle * 0.7;
        const botY = -(0.27 * Math.sin(Math.pow(t, 0.68) * Math.PI) + peduncle * 0.65);
        return { halfW: Math.max(0.004, halfW), topY: Math.max(0.004, topY), botY: Math.min(-0.004, botY) };
      },
      finConfig: {
        tailType: 'forked', tailSpread: 0.54,
        dorsal: { tStart: 0.36, tEnd: 0.74, height: 0.36, sweep: 0.24 },
        anal: { tStart: 0.70, tEnd: 0.86, height: 0.22, sweep: 0.16 },
        pelvic: { tPos: 0.48, len: 0.34, width: 0.20 },
        pectoral: { tPos: 0.27, yOffset: -0.14, len: 0.56, width: 0.34 }
      }
    },
    clown: {
      id: 'clown',
      shortName: 'Cá Hề',
      name: 'Cá Hề (Clownfish)',
      desc: 'Thân tròn bầu rạn san hô, 3 sọc trắng viền đen sắc nét',
      price: 55,
      predator: false,
      swatchHex: '#f97316',
      bioload: 1.0,
      length: 1.48,
      tailLen: 0.42,
      speed: 2.35,
      schooling: false,
      territorial: false,
      hasBarbels: false,
      irisColor: 0xf59e0b,
      eyeSize: 0.058,
      eyePos: [0.12, 0.08, 0.82],
      glowColor: 0xff6200,
      glowStrength: 0.26,
      metalness: 0.10,
      clearcoat: 0.88,
      finColors: {
        base: 'rgba(255,112,20,0.92)',
        tip: 'rgba(255,130,30,0.72)',
        ray: 'rgba(255,190,120,0.75)',
        edge: 'rgba(18,18,22,0.95)'
      },
      profile(t) {
        const sTop = Math.sin(Math.pow(t, 0.56) * Math.PI);
        const sBot = Math.sin(Math.pow(t, 0.62) * Math.PI);
        const ped = 0.08 * Math.pow(t, 2.0);
        const halfW = 0.24 * Math.sin(Math.pow(t, 0.54) * Math.PI) + 0.025;
        const topY = 0.35 * sTop + ped * 0.8;
        const botY = -(0.31 * sBot + ped * 0.75);
        return { halfW: Math.max(0.004, halfW), topY: Math.max(0.004, topY), botY: Math.min(-0.004, botY) };
      },
      finConfig: {
        tailType: 'rounded', tailSpread: 0.34,
        dorsal: { tStart: 0.28, tEnd: 0.84, height: 0.26, sweep: 0.12 },
        anal: { tStart: 0.60, tEnd: 0.86, height: 0.20, sweep: 0.10 },
        pelvic: { tPos: 0.42, len: 0.22, width: 0.14 },
        pectoral: { tPos: 0.29, yOffset: -0.08, len: 0.34, width: 0.24 }
      }
    },
    tang: {
      id: 'tang',
      shortName: 'Blue Tang',
      name: 'Cá Xanh Dương (Regal Blue Tang)',
      desc: 'Thân dẹt hình đĩa xanh hoàng gia, họa tiết đen và đuôi vàng rực',
      price: 85,
      predator: false,
      swatchHex: '#2563eb',
      bioload: 1.5,
      length: 1.82,
      tailLen: 0.52,
      speed: 2.85,
      schooling: false,
      territorial: false,
      hasBarbels: false,
      irisColor: 0x38bdf8,
      eyeSize: 0.056,
      eyePos: [0.10, 0.11, 0.84],
      glowColor: 0x0ea5e9,
      glowStrength: 0.32,
      metalness: 0.15,
      clearcoat: 0.90,
      finColors: {
        base: 'rgba(12,92,235,0.88)',
        tip: 'rgba(10,20,40,0.72)',
        ray: 'rgba(100,180,255,0.65)',
        edge: 'rgba(10,14,24,0.9)',
        tailOverride: {
          base: 'rgba(255,216,10,0.95)',
          tip: 'rgba(255,232,60,0.72)',
          ray: 'rgba(255,248,180,0.85)',
          edge: 'rgba(12,16,28,0.92)'
        }
      },
      profile(t) {
        const s = Math.sin(Math.pow(t, 0.66) * Math.PI);
        const ped = 0.065 * Math.pow(t, 2.2);
        const halfW = 0.155 * Math.sin(Math.pow(t, 0.58) * Math.PI) + 0.016;
        const topY = 0.49 * s + ped * 0.65;
        const botY = -(0.43 * Math.sin(Math.pow(t, 0.72) * Math.PI) + ped * 0.65);
        return { halfW: Math.max(0.004, halfW), topY: Math.max(0.004, topY), botY: Math.min(-0.004, botY) };
      },
      finConfig: {
        tailType: 'wedge', tailSpread: 0.46,
        dorsal: { tStart: 0.24, tEnd: 0.88, height: 0.22, sweep: 0.14 },
        anal: { tStart: 0.48, tEnd: 0.88, height: 0.20, sweep: 0.12 },
        pelvic: { tPos: 0.38, len: 0.22, width: 0.12 },
        pectoral: { tPos: 0.28, yOffset: -0.06, len: 0.40, width: 0.22 }
      }
    },
    neon: {
      id: 'neon',
      shortName: 'Neon',
      name: 'Cá Neon (Neon Tetra)',
      desc: 'Bơi theo đàn, dải xanh cyan phát quang rực rỡ và đuôi đỏ thắm',
      price: 15,
      predator: false,
      swatchHex: '#06b6d4',
      bioload: 0.45,
      length: 0.96,
      tailLen: 0.32,
      speed: 3.15,
      schooling: true,
      territorial: false,
      hasBarbels: false,
      irisColor: 0x00f5ff,
      eyeSize: 0.044,
      eyePos: [0.065, 0.028, 0.84],
      glowColor: 0x00f2ff,
      glowStrength: 1.35,
      metalness: 0.28,
      clearcoat: 0.85,
      finColors: {
        base: 'rgba(200,245,255,0.45)',
        tip: 'rgba(180,235,255,0.12)',
        ray: 'rgba(220,250,255,0.55)',
        edge: null
      },
      profile(t) {
        const s = Math.sin(Math.pow(t, 0.62) * Math.PI);
        const ped = 0.032 * Math.pow(t, 2.0);
        const halfW = 0.095 * Math.sin(Math.pow(t, 0.56) * Math.PI) + 0.012;
        const topY = 0.165 * s + ped * 0.7;
        const botY = -(0.165 * Math.sin(Math.pow(t, 0.66) * Math.PI) + ped * 0.7);
        return { halfW: Math.max(0.003, halfW), topY: Math.max(0.003, topY), botY: Math.min(-0.003, botY) };
      },
      finConfig: {
        tailType: 'forked', tailSpread: 0.24,
        dorsal: { tStart: 0.44, tEnd: 0.62, height: 0.18, sweep: 0.12 },
        anal: { tStart: 0.64, tEnd: 0.84, height: 0.14, sweep: 0.10 },
        pelvic: { tPos: 0.46, len: 0.12, width: 0.07 },
        pectoral: { tPos: 0.27, yOffset: -0.04, len: 0.18, width: 0.10 }
      }
    },
    goldfish: {
      id: 'goldfish',
      shortName: 'Cá Vàng',
      name: 'Cá Vàng Đuôi Lụa (Veiltail)',
      desc: 'Thân tròn ánh kim cam vàng với bộ đuôi voan kép thướt tha',
      price: 30,
      predator: false,
      swatchHex: '#f59e0b',
      bioload: 1.8,
      length: 1.58,
      tailLen: 1.28,
      speed: 1.72,
      schooling: false,
      territorial: false,
      hasBarbels: false,
      irisColor: 0xfbbf24,
      eyeSize: 0.068,
      eyePos: [0.16, 0.09, 0.83],
      glowColor: 0xffa200,
      glowStrength: 0.24,
      metalness: 0.34,
      clearcoat: 0.94,
      finColors: {
        base: 'rgba(255,168,46,0.72)',
        tip: 'rgba(255,244,214,0.18)',
        ray: 'rgba(255,215,130,0.78)',
        edge: null
      },
      profile(t) {
        const sTop = Math.sin(Math.pow(t, 0.58) * Math.PI);
        const sBot = Math.sin(Math.pow(t, 0.64) * Math.PI);
        const ped = 0.075 * Math.pow(t, 2.2);
        const halfW = 0.33 * Math.sin(Math.pow(t, 0.56) * Math.PI) + 0.025;
        const topY = 0.43 * sTop + ped * 0.7;
        const botY = -(0.46 * sBot + ped * 0.6);
        return { halfW: Math.max(0.004, halfW), topY: Math.max(0.004, topY), botY: Math.min(-0.004, botY) };
      },
      finConfig: {
        tailType: 'veil', tailSpread: 0.88,
        dorsal: { tStart: 0.34, tEnd: 0.78, height: 0.56, sweep: 0.34 },
        anal: { tStart: 0.66, tEnd: 0.88, height: 0.42, sweep: 0.30 },
        pelvic: { tPos: 0.46, len: 0.54, width: 0.28 },
        pectoral: { tPos: 0.28, yOffset: -0.15, len: 0.48, width: 0.28 }
      }
    },
    angelfish: {
      id: 'angelfish',
      shortName: 'Thần Tiên',
      name: 'Cá Thần Tiên (Angelfish)',
      desc: 'Dáng tam giác dẹt thanh tao, sọc than huyền bí và vây dải dài',
      price: 60,
      predator: true,
      swatchHex: '#94a3b8',
      bioload: 1.3,
      length: 1.42,
      tailLen: 0.58,
      speed: 1.65,
      schooling: false,
      territorial: true,
      hasBarbels: false,
      irisColor: 0xef4444,
      eyeSize: 0.056,
      eyePos: [0.068, 0.08, 0.82],
      glowColor: 0xdbeafe,
      glowStrength: 0.16,
      metalness: 0.32,
      clearcoat: 0.90,
      finColors: {
        base: 'rgba(210,224,238,0.68)',
        tip: 'rgba(180,200,225,0.16)',
        ray: 'rgba(70,82,98,0.75)',
        edge: null
      },
      profile(t) {
        const peak = Math.sin(Math.pow(t, 0.75) * Math.PI);
        const ped = 0.06 * Math.pow(t, 2.2);
        const halfW = 0.095 * Math.sin(Math.pow(t, 0.55) * Math.PI) + 0.012;
        const topY = 0.66 * peak + ped * 0.6;
        const botY = -(0.62 * peak + ped * 0.6);
        return { halfW: Math.max(0.003, halfW), topY: Math.max(0.004, topY), botY: Math.min(-0.004, botY) };
      },
      finConfig: {
        tailType: 'angel', tailSpread: 0.52,
        dorsal: { tStart: 0.36, tEnd: 0.86, height: 1.15, sweep: 0.75, filamentous: true },
        anal: { tStart: 0.40, tEnd: 0.86, height: 1.18, sweep: 0.78, filamentous: true },
        pelvic: { tPos: 0.36, len: 1.15, width: 0.10, filamentous: true },
        pectoral: { tPos: 0.28, yOffset: -0.05, len: 0.36, width: 0.18 }
      }
    },
    guppy: {
      id: 'guppy',
      shortName: 'Bảy Màu',
      name: 'Cá Bảy Màu (Guppy)',
      desc: 'Nhỏ nhắn, đuôi quạt ánh sắc nhiệt đới, bơi thành đàn tinh nghịch',
      price: 12,
      predator: false,
      swatchHex: '#14b8a6',
      bioload: 0.5,
      length: 1.0,
      tailLen: 0.8,
      speed: 2.5,
      schooling: true,
      territorial: false,
      hasBarbels: false,
      irisColor: 0xf59e0b,
      eyeSize: 0.05,
      eyePos: [0.07, 0.03, 0.84],
      glowColor: 0x38bdf8,
      glowStrength: 0.5,
      metalness: 0.4,
      clearcoat: 0.9,
      finColors: {
        base: 'rgba(255,90,160,0.72)',
        tip: 'rgba(80,130,255,0.35)',
        ray: 'rgba(255,220,120,0.7)',
        edge: null
      },
      profile(t) {
        const s = Math.sin(Math.pow(t, 0.62) * Math.PI);
        const ped = 0.03 * Math.pow(t, 2);
        const w = 0.1 * Math.sin(Math.pow(t, 0.56) * Math.PI) + 0.012;
        return { halfW: Math.max(0.003, w), topY: Math.max(0.003, 0.17 * s + ped * 0.7), botY: Math.min(-0.003, -(0.16 * s + ped * 0.7)) };
      },
      finConfig: {
        tailType: 'veil', tailSpread: 0.7,
        dorsal: { tStart: 0.44, tEnd: 0.64, height: 0.55, sweep: 0.4 },
        anal: { tStart: 0.6, tEnd: 0.8, height: 0.12, sweep: 0.1 },
        pelvic: { tPos: 0.46, len: 0.12, width: 0.06 },
        pectoral: { tPos: 0.27, yOffset: -0.04, len: 0.16, width: 0.1 }
      }
    },
    discus: {
      id: 'discus',
      shortName: 'Dĩa',
      name: 'Cá Dĩa (Discus)',
      desc: 'Thân tròn như chiếc đĩa, vân sóng ngọc lam trên nền cam đỏ',
      price: 100,
      predator: true,
      swatchHex: '#0ea5e9',
      bioload: 1.6,
      length: 1.3,
      tailLen: 0.45,
      speed: 1.2,
      schooling: false,
      territorial: false,
      hasBarbels: false,
      irisColor: 0xdc2626,
      eyeSize: 0.06,
      eyePos: [0.07, 0.09, 0.82],
      glowColor: 0x22d3ee,
      glowStrength: 0.25,
      metalness: 0.35,
      clearcoat: 0.95,
      finColors: {
        base: 'rgba(235,90,50,0.7)',
        tip: 'rgba(40,200,220,0.3)',
        ray: 'rgba(40,190,210,0.7)',
        edge: null
      },
      profile(t) {
        const p = Math.sin(Math.pow(t, 0.8) * Math.PI);
        const ped = 0.04 * Math.pow(t, 2.2);
        const w = 0.11 * Math.sin(Math.pow(t, 0.55) * Math.PI) + 0.014;
        return { halfW: Math.max(0.003, w), topY: Math.max(0.004, 0.52 * p + ped * 0.6), botY: Math.min(-0.004, -(0.5 * p + ped * 0.6)) };
      },
      finConfig: {
        tailType: 'rounded', tailSpread: 0.4,
        dorsal: { tStart: 0.28, tEnd: 0.86, height: 0.34, sweep: 0.1 },
        anal: { tStart: 0.34, tEnd: 0.86, height: 0.34, sweep: 0.1 },
        pelvic: { tPos: 0.36, len: 0.3, width: 0.08 },
        pectoral: { tPos: 0.27, yOffset: -0.04, len: 0.3, width: 0.16 }
      }
    }
  };

  const SPECIES_LIST = Object.values(SPECIES_CONFIG);

  Aqua.Species = { SPECIES_CONFIG, SPECIES_LIST };
})(window.Aqua = window.Aqua || {});
