/**
 * Aquascape catalog: substrates, glass backdrops, 3D outside room themes,
 * equipment styles, movable scenery props, and 5 ready-to-use tank presets.
 */
(function (Aqua) {
  'use strict';

  const SUBSTRATES = {
    sand: {
      id: 'sand',
      name: 'Cát vàng tự nhiên',
      tint: 0xffffff,
      blockColor: 0xbda37a,
      roughness: 0.92,
      pebblePalette: [0x64748b, 0x94a3b8, 0xa89f91, 0x78716c, 0xcbd5e1]
    },
    aquasoil: {
      id: 'aquasoil',
      name: 'Phân nền đen ADA',
      tint: 0x3f3e44,
      blockColor: 0x1d1c21,
      roughness: 0.97,
      pebblePalette: [0x27272a, 0x3f3f46, 0x18181b, 0x52525b]
    },
    gravel: {
      id: 'gravel',
      name: 'Sỏi suối tự nhiên',
      tint: 0xa1a8b3,
      blockColor: 0x6b7280,
      roughness: 0.84,
      pebblePalette: [0x475569, 0x64748b, 0x94a3b8, 0x78716c, 0x57534e]
    },
    coral_sand: {
      id: 'coral_sand',
      name: 'Cát san hô trắng',
      tint: 0xfffdf6,
      blockColor: 0xe2dbc6,
      roughness: 0.88,
      pebblePalette: [0xf1f5f9, 0xe2e8f0, 0xfde68a, 0xfecdd3, 0xcbd5e1]
    }
  };

  const BACKDROPS = {
    none: { id: 'none', name: 'Kính trong suốt', mode: 'none' },
    ocean: { id: 'ocean', name: 'Xanh đại dương', mode: 'gradient', top: '#0c4a6e', bottom: '#021526', opacity: 0.90 },
    black: { id: 'black', name: 'Đen mờ thủy sinh', mode: 'gradient', top: '#111827', bottom: '#030712', opacity: 0.95 },
    mist: { id: 'mist', name: 'Sương mờ Nhật Bản', mode: 'gradient', top: '#94a3b8', bottom: '#1e293b', opacity: 0.86 }
  };

  const ROOM_THEMES = {
    living_room: { id: 'living_room', name: 'Phòng khách gỗ' },
    zen_patio: { id: 'zen_patio', name: 'Hiên vườn Zen' },
    studio: { id: 'studio', name: 'Studio tối giản' },
    none: { id: 'none', name: 'Tắt phòng 3D' }
  };

  const EQUIP_META = {
    filter: {
      label: 'Máy lọc nước',
      styles: [
        { id: 'corner', name: 'Lọc góc vi sinh' },
        { id: 'sponge', name: 'Lọc mút đôi Bio' },
        { id: 'lily', name: 'Ống lọc In/Out' }
      ],
      defaultPos: { x: 12.85, y: 0.6, z: -5.85, rotY: 0, style: 'corner' }
    },
    heater: {
      label: 'Thanh sưởi tự động',
      styles: [
        { id: 'glass', name: 'Sưởi thủy tinh LED' },
        { id: 'titanium', name: 'Sưởi Titan đen' }
      ],
      defaultPos: { x: -12.75, y: -0.5, z: -6.15, rotY: 0, style: 'glass' }
    },
    airStone: {
      label: 'Đầu sủi Oxy',
      styles: [
        { id: 'cylinder', name: 'Đá sủi trụ' },
        { id: 'disc', name: 'Đĩa sủi bọt mịn' }
      ],
      defaultPos: { x: -9.4, y: 0, z: -3.2, rotY: 0, style: 'cylinder' }
    },
    lightBar: {
      label: 'Máng đèn LED',
      styles: [
        { id: 'slim', name: 'Máng nhôm chuẩn' },
        { id: 'pendant', name: 'Đèn treo RGB đôi' },
        { id: 'none', name: 'Ẩn đèn trần' }
      ],
      defaultPos: { x: 0, y: 8.55, z: 0, rotY: 0, style: 'slim' }
    }
  };

  const PROP_CATALOG = [
    { type: 'rock_slate', name: 'Đá tai mèo / Seiryu', category: 'Đá cảnh', defaultScale: 1.4, color: 0x64748b },
    { type: 'rock_boulder', name: 'Đá cuội suối tròn', category: 'Đá cảnh', defaultScale: 1.2, color: 0x7b756f },
    { type: 'rock_lava', name: 'Đá núi lửa đỏ', category: 'Đá cảnh', defaultScale: 1.25, color: 0x7c3a2d },
    { type: 'driftwood_branch', name: 'Lũa nhánh rễ cong', category: 'Lũa gỗ', defaultScale: 1.0, color: 0x7c5c44 },
    { type: 'driftwood_stump', name: 'Gốc lũa cổ thụ', category: 'Lũa gỗ', defaultScale: 1.0, color: 0x6b4c35 },
    { type: 'seaweed_cluster', name: 'Bụi rong thủy sinh', category: 'Cây xanh', defaultScale: 1.0, color: 0x16a34a },
    { type: 'moss_cushion', name: 'Đệm rêu Java xanh', category: 'Cây xanh', defaultScale: 1.0, color: 0x2d7a3e },
    { type: 'coral_branch', name: 'San hô cành rạn', category: 'San hô', defaultScale: 1.0, color: 0xff5e7e },
    { type: 'coral_tube', name: 'San hô ống phát quang', category: 'San hô', defaultScale: 1.0, color: 0x38bdf8 },
    { type: 'coral_brain', name: 'San hô não', category: 'San hô', defaultScale: 1.0, color: 0xfb7185 },
    { type: 'stone_arch', name: 'Cổng đá hang trú', category: 'Kiến trúc', defaultScale: 1.0, color: 0x64748b },
    { type: 'amphora', name: 'Bình gốm cổ chìm', category: 'Kiến trúc', defaultScale: 1.0, color: 0xb46945 }
  ];

  const AQUASCAPE_PRESETS = {
    natural: {
      id: 'natural',
      name: 'Thủy sinh tự nhiên',
      desc: 'Bố cục hài hòa gồm đá, lũa rêu, san hô và cụm rong xanh (Mặc định).',
      substrate: 'sand',
      backdrop: 'none',
      roomTheme: 'living_room',
      lightMode: 'day',
      equip: {
        filter: { x: 12.85, y: 0.6, z: -5.85, rotY: 0, style: 'corner' },
        heater: { x: -12.75, y: -0.5, z: -6.15, rotY: 0, style: 'glass' },
        airStone: { x: -9.4, y: 0, z: -3.2, rotY: 0, style: 'cylinder' },
        lightBar: { x: 0, y: 8.55, z: 0, rotY: 0, style: 'slim' }
      },
      props: [
        { type: 'rock_slate', x: -9.8, y: 0, z: -2.6, rotY: 0.4, scale: 1.85, color: 0x64748b },
        { type: 'rock_slate', x: -7.8, y: 0, z: -3.6, rotY: 1.8, scale: 1.35, color: 0x717d8a },
        { type: 'rock_boulder', x: -10.8, y: 0, z: 2.8, rotY: 2.5, scale: 1.4, color: 0x5c6670 },
        { type: 'rock_slate', x: -2.2, y: 0, z: -3.4, rotY: 0.9, scale: 2.1, color: 0x7b756f },
        { type: 'rock_slate', x: 6.8, y: 0, z: -2.5, rotY: 3.6, scale: 2.05, color: 0x4b5b6b },
        { type: 'rock_boulder', x: 9.4, y: 0, z: -1.4, rotY: 4.1, scale: 1.45, color: 0x64748b },
        { type: 'rock_boulder', x: 8.2, y: 0, z: 3.2, rotY: 1.1, scale: 1.15, color: 0x717d8a },
        { type: 'rock_boulder', x: -4.5, y: 0, z: 3.8, rotY: 0.2, scale: 0.95, color: 0x5c6670 },
        { type: 'driftwood_branch', x: 0.8, y: 0.2, z: -1.8, rotY: 0.0, scale: 1.0, color: 0x7c5c44 },
        { type: 'moss_cushion', x: -9.5, y: 1.05, z: -2.5, rotY: 0.3, scale: 1.05, color: 0x2d7a3e },
        { type: 'moss_cushion', x: 6.9, y: 1.2, z: -2.4, rotY: 1.1, scale: 1.15, color: 0x2d7a3e },
        { type: 'coral_branch', x: -8.6, y: 0, z: -1.8, rotY: 0.3, scale: 1.1, color: 0xff5e7e, emissive: 0xff2a6d },
        { type: 'coral_branch', x: 7.5, y: 0, z: -2.2, rotY: 1.6, scale: 1.25, color: 0xf97316, emissive: 0xff8c00 },
        { type: 'coral_branch', x: 10.2, y: 0, z: 1.5, rotY: 2.4, scale: 0.9, color: 0x2dd4bf, emissive: 0x00f5d4 },
        { type: 'coral_tube', x: 5.2, y: 0, z: -3.4, rotY: 0.5, scale: 1.0, color: 0x38bdf8, emissive: 0x00d9ff },
        { type: 'coral_tube', x: -5.8, y: 0, z: -3.8, rotY: 1.7, scale: 1.0, color: 0xf472b6, emissive: 0xff4d94 },
        { type: 'coral_brain', x: 8.8, y: 0, z: 0.4, rotY: 0.2, scale: 0.85, color: 0xfb7185, emissive: 0xf43f5e },
        { type: 'coral_brain', x: -10.2, y: 0, z: 1.4, rotY: 1.2, scale: 0.78, color: 0x38bdf8, emissive: 0x0ea5e9 },
        { type: 'seaweed_cluster', x: -11.6, y: 0, z: -4.2, rotY: 0.0, scale: 1.05, color: 0x16a34a },
        { type: 'seaweed_cluster', x: -6.4, y: 0, z: -4.6, rotY: 1.1, scale: 0.95, color: 0x22c55e },
        { type: 'seaweed_cluster', x: -11.2, y: 0, z: 4.0, rotY: 2.0, scale: 0.85, color: 0x15803d },
        { type: 'seaweed_cluster', x: 11.4, y: 0, z: -4.0, rotY: 0.6, scale: 1.05, color: 0x10b981 },
        { type: 'seaweed_cluster', x: 11.0, y: 0, z: 3.4, rotY: 2.4, scale: 0.9, color: 0x16a34a },
        { type: 'seaweed_cluster', x: 3.2, y: 0, z: -4.8, rotY: 1.5, scale: 0.95, color: 0x059669 }
      ]
    },

    iwagumi: {
      id: 'iwagumi',
      name: 'Rừng Đá Iwagumi',
      desc: 'Phong cách Nhật Bản tối giản: nền đen ADA, thế đá Tam Tôn & thảm rêu.',
      substrate: 'aquasoil',
      backdrop: 'mist',
      roomTheme: 'zen_patio',
      lightMode: 'day',
      equip: {
        filter: { x: 12.85, y: 0.7, z: -5.85, rotY: 0, style: 'lily' },
        heater: { x: -12.75, y: -0.6, z: -6.15, rotY: 0, style: 'titanium' },
        airStone: { x: -11.2, y: 0, z: -4.8, rotY: 0, style: 'disc' },
        lightBar: { x: 0, y: 8.9, z: 0, rotY: 0, style: 'pendant' }
      },
      props: [
        // Oyaishi (Main Peak)
        { type: 'rock_slate', x: -3.2, y: 0, z: -1.4, rotY: 0.35, scale: 3.1, color: 0x64748b },
        // Fukuishi (Secondary)
        { type: 'rock_slate', x: 3.8, y: 0, z: -1.8, rotY: -0.65, scale: 2.35, color: 0x5b6674 },
        // Soeishi (Supporting)
        { type: 'rock_slate', x: -6.4, y: 0, z: 0.4, rotY: 1.15, scale: 1.65, color: 0x717d8a },
        { type: 'rock_slate', x: 6.2, y: 0, z: 0.9, rotY: 2.2, scale: 1.45, color: 0x64748b },
        { type: 'rock_boulder', x: -1.2, y: 0, z: 1.8, rotY: 0.8, scale: 1.1, color: 0x525e6b },
        { type: 'rock_boulder', x: 1.6, y: 0, z: 2.2, rotY: 1.9, scale: 0.9, color: 0x64748b },
        { type: 'rock_slate', x: -8.6, y: 0, z: -2.8, rotY: 0.5, scale: 1.35, color: 0x4b5b6b },
        // Lush green moss carpet cushions
        { type: 'moss_cushion', x: -4.8, y: 0, z: 2.2, rotY: 0.2, scale: 1.8, color: 0x22c55e },
        { type: 'moss_cushion', x: 0.2, y: 0, z: -0.6, rotY: 1.4, scale: 1.6, color: 0x16a34a },
        { type: 'moss_cushion', x: 4.5, y: 0, z: 2.3, rotY: 2.1, scale: 1.7, color: 0x22c55e },
        { type: 'moss_cushion', x: -8.4, y: 0, z: 2.8, rotY: 0.7, scale: 1.5, color: 0x15803d },
        { type: 'moss_cushion', x: 8.6, y: 0, z: -1.8, rotY: 1.8, scale: 1.5, color: 0x16a34a },
        { type: 'seaweed_cluster', x: -5.2, y: 0, z: -4.4, rotY: 0.4, scale: 0.75, color: 0x22c55e },
        { type: 'seaweed_cluster', x: 5.8, y: 0, z: -4.5, rotY: 1.2, scale: 0.72, color: 0x10b981 }
      ]
    },

    reef: {
      id: 'reef',
      name: 'Rạn San Hô Biển',
      desc: 'Cát trắng san hô, hai cụm đá rạn rực rỡ sắc màu đại dương.',
      substrate: 'coral_sand',
      backdrop: 'ocean',
      roomTheme: 'studio',
      lightMode: 'day',
      equip: {
        filter: { x: 12.85, y: 0.6, z: -5.85, rotY: 0, style: 'corner' },
        heater: { x: -12.75, y: -0.5, z: -6.15, rotY: 0, style: 'titanium' },
        airStone: { x: 0.0, y: 0, z: -4.6, rotY: 0, style: 'disc' },
        lightBar: { x: 0, y: 8.9, z: 0, rotY: 0, style: 'pendant' }
      },
      props: [
        // Left reef bommie
        { type: 'rock_boulder', x: -7.5, y: 0, z: -1.5, rotY: 0.4, scale: 2.2, color: 0x94a3b8 },
        { type: 'rock_boulder', x: -9.6, y: 0, z: 0.6, rotY: 1.6, scale: 1.6, color: 0xa8a29e },
        { type: 'coral_branch', x: -8.2, y: 0.6, z: -1.8, rotY: 0.4, scale: 1.45, color: 0xff4d94, emissive: 0xff1e70 },
        { type: 'coral_branch', x: -5.8, y: 0, z: -0.8, rotY: 1.2, scale: 1.25, color: 0x2dd4bf, emissive: 0x00f5d4 },
        { type: 'coral_tube', x: -10.0, y: 0, z: -2.8, rotY: 0.8, scale: 1.2, color: 0x38bdf8, emissive: 0x00d9ff },
        { type: 'coral_brain', x: -6.2, y: 0, z: 2.2, rotY: 0.3, scale: 1.15, color: 0xfb7185, emissive: 0xf43f5e },
        { type: 'coral_brain', x: -9.8, y: 0, z: 2.8, rotY: 1.9, scale: 0.95, color: 0xa855f7, emissive: 0x9333ea },
        // Right reef bommie
        { type: 'rock_boulder', x: 7.4, y: 0, z: -1.2, rotY: 2.1, scale: 2.3, color: 0x94a3b8 },
        { type: 'rock_boulder', x: 9.8, y: 0, z: 1.1, rotY: 0.5, scale: 1.55, color: 0xcbd5e1 },
        { type: 'coral_branch', x: 7.2, y: 0.6, z: -1.6, rotY: 2.4, scale: 1.4, color: 0xf97316, emissive: 0xff6b00 },
        { type: 'coral_branch', x: 9.8, y: 0, z: -2.4, rotY: 1.0, scale: 1.15, color: 0x22d3ee, emissive: 0x06b6d4 },
        { type: 'coral_tube', x: 5.2, y: 0, z: -2.4, rotY: 0.3, scale: 1.25, color: 0xf472b6, emissive: 0xec4899 },
        { type: 'coral_brain', x: 6.4, y: 0, z: 2.4, rotY: 1.1, scale: 1.1, color: 0x34d399, emissive: 0x10b981 },
        { type: 'coral_brain', x: 10.4, y: 0, z: 2.6, rotY: 2.5, scale: 0.9, color: 0xf59e0b, emissive: 0xd97706 },
        { type: 'seaweed_cluster', x: 0.4, y: 0, z: -4.2, rotY: 0.5, scale: 0.9, color: 0x14b8a6 }
      ]
    },

    amazon: {
      id: 'amazon',
      name: 'Rừng Lũa Amazon',
      desc: 'Lũa rễ cây cổ thụ đan xen, sỏi suối và thảm rong rậm nhiệt đới.',
      substrate: 'gravel',
      backdrop: 'black',
      roomTheme: 'living_room',
      lightMode: 'sunset',
      equip: {
        filter: { x: 12.85, y: 0.6, z: -5.85, rotY: 0, style: 'sponge' },
        heater: { x: -12.75, y: -0.5, z: -6.15, rotY: 0, style: 'titanium' },
        airStone: { x: -10.5, y: 0, z: -3.5, rotY: 0, style: 'cylinder' },
        lightBar: { x: 0, y: 8.55, z: 0, rotY: 0, style: 'slim' }
      },
      props: [
        { type: 'driftwood_stump', x: -6.5, y: 0, z: -1.8, rotY: 0.3, scale: 1.25, color: 0x6b4c35 },
        { type: 'driftwood_branch', x: -2.0, y: 0, z: -1.5, rotY: -0.25, scale: 1.15, color: 0x7c5c44 },
        { type: 'driftwood_branch', x: 5.5, y: 0, z: -1.2, rotY: 2.7, scale: 1.05, color: 0x5c3d28 },
        { type: 'rock_boulder', x: -8.8, y: 0, z: 0.8, rotY: 0.6, scale: 1.45, color: 0x57534e },
        { type: 'rock_boulder', x: 7.8, y: 0, z: 1.2, rotY: 1.9, scale: 1.5, color: 0x6b7280 },
        { type: 'rock_boulder', x: 1.2, y: 0, z: 2.6, rotY: 0.2, scale: 1.05, color: 0x57534e },
        { type: 'moss_cushion', x: -6.4, y: 0.95, z: -1.7, rotY: 0.4, scale: 1.3, color: 0x2d7a3e },
        { type: 'moss_cushion', x: 5.2, y: 0.55, z: -0.8, rotY: 1.2, scale: 1.25, color: 0x15803d },
        { type: 'seaweed_cluster', x: -11.4, y: 0, z: -3.8, rotY: 0.2, scale: 1.2, color: 0x16a34a },
        { type: 'seaweed_cluster', x: -8.6, y: 0, z: -4.4, rotY: 1.1, scale: 1.15, color: 0x15803d },
        { type: 'seaweed_cluster', x: -3.2, y: 0, z: -4.6, rotY: 2.0, scale: 1.1, color: 0x22c55e },
        { type: 'seaweed_cluster', x: 3.6, y: 0, z: -4.4, rotY: 0.7, scale: 1.2, color: 0x10b981 },
        { type: 'seaweed_cluster', x: 9.8, y: 0, z: -3.8, rotY: 1.6, scale: 1.25, color: 0x16a34a },
        { type: 'seaweed_cluster', x: 11.2, y: 0, z: 2.4, rotY: 2.5, scale: 1.0, color: 0x059669 },
        { type: 'seaweed_cluster', x: -10.8, y: 0, z: 3.4, rotY: 0.9, scale: 0.95, color: 0x15803d }
      ]
    },

    ruins: {
      id: 'ruins',
      name: 'Thành Cổ Chìm Đáy',
      desc: 'Cổng đá rêu phong, bình gốm cổ và đá núi lửa huyền bí.',
      substrate: 'sand',
      backdrop: 'ocean',
      roomTheme: 'studio',
      lightMode: 'night',
      equip: {
        filter: { x: 12.85, y: 0.6, z: -5.85, rotY: 0, style: 'corner' },
        heater: { x: -12.75, y: -0.5, z: -6.15, rotY: 0, style: 'titanium' },
        airStone: { x: 2.2, y: 0, z: -1.8, rotY: 0, style: 'cylinder' },
        lightBar: { x: 0, y: 8.9, z: 0, rotY: 0, style: 'pendant' }
      },
      props: [
        { type: 'stone_arch', x: -1.5, y: 0, z: -1.2, rotY: 0.25, scale: 1.25, color: 0x64748b },
        { type: 'stone_arch', x: 6.8, y: 0, z: -2.2, rotY: -0.55, scale: 0.95, color: 0x717d8a },
        { type: 'amphora', x: -5.6, y: 0, z: 1.6, rotY: 0.7, scale: 1.25, color: 0xb46945 },
        { type: 'amphora', x: 3.8, y: 0, z: 2.1, rotY: 2.2, scale: 1.0, color: 0x9a5838 },
        { type: 'rock_lava', x: -9.5, y: 0, z: -2.4, rotY: 0.9, scale: 1.75, color: 0x6e352c },
        { type: 'rock_lava', x: 10.2, y: 0, z: 0.8, rotY: 1.4, scale: 1.55, color: 0x7c3a2d },
        { type: 'rock_slate', x: -7.2, y: 0, z: -3.5, rotY: 0.2, scale: 1.5, color: 0x4b5b6b },
        { type: 'moss_cushion', x: -1.5, y: 0.1, z: -1.1, rotY: 0.2, scale: 1.4, color: 0x2d7a3e },
        { type: 'moss_cushion', x: -5.8, y: 0, z: 2.2, rotY: 1.1, scale: 1.1, color: 0x16a34a },
        { type: 'coral_tube', x: 4.5, y: 0, z: -3.8, rotY: 0.6, scale: 1.1, color: 0x38bdf8, emissive: 0x00d9ff },
        { type: 'coral_branch', x: -8.6, y: 0, z: 1.8, rotY: 1.5, scale: 1.0, color: 0x2dd4bf, emissive: 0x00f5d4 },
        { type: 'seaweed_cluster', x: -11.4, y: 0, z: -4.0, rotY: 0.4, scale: 1.1, color: 0x10b981 },
        { type: 'seaweed_cluster', x: 11.2, y: 0, z: -3.8, rotY: 1.7, scale: 1.1, color: 0x059669 },
        { type: 'seaweed_cluster', x: 0.8, y: 0, z: -4.4, rotY: 0.8, scale: 1.0, color: 0x16a34a }
      ]
    }
  };

  Aqua.AquascapeConfig = {
    SUBSTRATES,
    BACKDROPS,
    ROOM_THEMES,
    EQUIP_META,
    PROP_CATALOG,
    AQUASCAPE_PRESETS
  };
})(window.Aqua = window.Aqua || {});
