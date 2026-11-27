/**
 * Tank physical constants, lighting themes, and localized fish behavior labels.
 */
(function (Aqua) {
  'use strict';

  const TANK_SIZES = {
    nano: { id: 'nano', name: 'Bể Nano (Gọn)', W: 19, H: 13, D: 11, WATER_Y: 5.75, SAND_Y: -5.9, MAX_FISH: 18, MAX_SHOP_FISH: 16 },
    standard: { id: 'standard', name: 'Bể Chuẩn (1m2)', W: 28, H: 15, D: 14, WATER_Y: 6.75, SAND_Y: -6.9, MAX_FISH: 34, MAX_SHOP_FISH: 30 },
    panorama: { id: 'panorama', name: 'Panorama Siêu rộng', W: 36, H: 16, D: 15, WATER_Y: 7.25, SAND_Y: -7.4, MAX_FISH: 48, MAX_SHOP_FISH: 44 }
  };

  const TANK = {
    W: 28,
    H: 15,
    D: 14,
    WATER_Y: 6.75,
    SAND_Y: -6.9,
    ROOM_TEMP: 21.0,
    MAX_FISH: 34,
    MAX_SHOP_FISH: 30
  };

  const BEHAVIOR_LABELS = {
    cruising: 'Bơi thường',
    slow: 'Bơi chậm',
    fast: 'Bơi nhanh',
    diving: 'Đang lặn',
    eating: 'Đang ăn',
    thrashing: 'Quẫy mạnh',
    lethargic: 'Lờ đờ',
    resting: 'Nghỉ ngơi',
    flaring: 'Kè lãnh thổ',
    gasping: 'Ngoi thở',
    dead: 'Đã chết'
  };

  const THEMES = {
    day: {
      bgGradient: 'radial-gradient(circle at 50% 18%, #0d5270 0%, #052a3f 55%, #021420 100%)',
      fogColor: 0x0a4a66,
      fogDensity: 0.014,
      ambientColor: 0x67d1ec,
      ambientIntensity: 0.74,
      hemiSky: 0xb4f4ff,
      hemiGround: 0x1a4b5c,
      hemiIntensity: 0.72,
      sunColor: 0xf0fcff,
      sunIntensity: 1.55,
      sunPos: [8, 22, 11],
      rimColor: 0x38bdf8,
      rimIntensity: 0.65,
      nightGlowIntensity: 0.0,
      waterColor: 0x38d9f5,
      waterOpacity: 0.32,
      godRayColor: 0xc8f7ff,
      godRayOpacity: 0.16,
      causticsOpacity: 0.42,
      coralEmissiveMult: 0.08,
      fishEmissiveMult: 0.06
    },
    sunset: {
      bgGradient: 'radial-gradient(circle at 50% 16%, #6f3356 0%, #2d1b42 52%, #110a22 100%)',
      fogColor: 0x3c234b,
      fogDensity: 0.016,
      ambientColor: 0xf4a261,
      ambientIntensity: 0.65,
      hemiSky: 0xffbe88,
      hemiGround: 0x2b183d,
      hemiIntensity: 0.62,
      sunColor: 0xff9f5a,
      sunIntensity: 1.6,
      sunPos: [-16, 15, 9],
      rimColor: 0xc084fc,
      rimIntensity: 0.8,
      nightGlowIntensity: 0.18,
      waterColor: 0xf59e72,
      waterOpacity: 0.34,
      godRayColor: 0xffc690,
      godRayOpacity: 0.18,
      causticsOpacity: 0.32,
      coralEmissiveMult: 0.22,
      fishEmissiveMult: 0.14
    },
    night: {
      bgGradient: 'radial-gradient(circle at 50% 14%, #0a1f48 0%, #040d24 55%, #020510 100%)',
      fogColor: 0x05112b,
      fogDensity: 0.019,
      ambientColor: 0x224196,
      ambientIntensity: 0.56,
      hemiSky: 0x60a5fa,
      hemiGround: 0x061326,
      hemiIntensity: 0.48,
      sunColor: 0xa5ccff,
      sunIntensity: 0.78,
      sunPos: [6, 20, -6],
      rimColor: 0x22d3ee,
      rimIntensity: 0.88,
      nightGlowIntensity: 0.95,
      waterColor: 0x1d4ed8,
      waterOpacity: 0.30,
      godRayColor: 0x60a5fa,
      godRayOpacity: 0.13,
      causticsOpacity: 0.20,
      coralEmissiveMult: 1.1,
      fishEmissiveMult: 0.95
    },
    off: {
      bgGradient: 'radial-gradient(circle at 50% 14%, #050c18 0%, #02060d 65%, #010306 100%)',
      fogColor: 0x030812,
      fogDensity: 0.024,
      ambientColor: 0x132238,
      ambientIntensity: 0.34,
      hemiSky: 0x334155,
      hemiGround: 0x020617,
      hemiIntensity: 0.28,
      sunColor: 0x475569,
      sunIntensity: 0.32,
      sunPos: [4, 18, 4],
      rimColor: 0x1e293b,
      rimIntensity: 0.35,
      nightGlowIntensity: 0.3,
      waterColor: 0x0f172a,
      waterOpacity: 0.28,
      godRayColor: 0x334155,
      godRayOpacity: 0.03,
      causticsOpacity: 0.05,
      coralEmissiveMult: 0.5,
      fishEmissiveMult: 0.65
    }
  };

  Aqua.Config = { TANK, TANK_SIZES, BEHAVIOR_LABELS, THEMES };
})(window.Aqua = window.Aqua || {});
