/**
 * Bottom & Glass Cleanup Crew:
 * - Red Cherry Shrimp (Tép Đỏ Cherry): scavenges leftover food & detritus on sand.
 * - Zebra Nerite Snail (Ốc Nerita Vằn): glides on glass & hardscape scrubbing algae.
 * - Otocinclus / Pleco (Cá Tỳ Bà Lau Kính): cleans algae & filter waste along bottom/glass.
 */
(function (Aqua) {
  'use strict';

  const CREW_SPECIES = {
    shrimp: {
      id: 'shrimp',
      name: 'Tép Đỏ Cherry',
      desc: 'Nhặt cám thừa và dọn cặn đáy cát liên tục.',
      price: 18,
      swatchHex: '#ef4444',
      algaeClean: 0.12,
      dirtClean: 0.14,
      foodClean: true
    },
    snail: {
      id: 'snail',
      name: 'Ốc Nerita Vằn',
      desc: 'Bò trên mặt kính và đá, gặm sạch rêu tảo xanh.',
      price: 22,
      swatchHex: '#eab308',
      algaeClean: 0.32,
      dirtClean: 0.05,
      foodClean: false
    },
    pleco: {
      id: 'pleco',
      name: 'Cá Tỳ Bà Lau Kính',
      desc: 'Chuyên gia dọn rêu kính và cặn bẩn đáy hồ.',
      price: 38,
      swatchHex: '#64748b',
      algaeClean: 0.42,
      dirtClean: 0.24,
      foodClean: true
    }
  };

  const CREW_LIST = Object.values(CREW_SPECIES);

  function createCrewMesh(typeId) {
    const g = new THREE.Group();

    if (typeId === 'shrimp') {
      const mat = new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0x7f1d1d,
        emissiveIntensity: 0.22,
        roughness: 0.35
      });
      for (let i = 0; i < 4; i++) {
        const seg = new THREE.Mesh(new THREE.SphereGeometry(0.11 - i * 0.015, 8, 8), mat);
        seg.scale.set(1.2, 0.85, 0.85);
        seg.position.set(-i * 0.11, Math.sin(i * 0.5) * 0.03, 0);
        g.add(seg);
      }
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.18, 6), mat);
      tail.rotation.z = Math.PI / 2;
      tail.position.set(-0.42, -0.02, 0);
      g.add(tail);

      const antMat = new THREE.MeshBasicMaterial({ color: 0xfca5a5 });
      [-0.04, 0.04].forEach((az) => {
        const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.34, 4), antMat);
        ant.rotation.z = -Math.PI / 2.4;
        ant.rotation.y = az * 4;
        ant.position.set(0.22, 0.06, az);
        g.add(ant);
      });
    } else if (typeId === 'snail') {
      const footMat = new THREE.MeshStandardMaterial({ color: 0xd6c7a9, roughness: 0.75 });
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), footMat);
      foot.scale.set(1.35, 0.32, 0.85);
      foot.position.y = 0.05;
      g.add(foot);

      const shellMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.38, metalness: 0.08 });
      const stripeMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45 });
      const shell = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), shellMat);
      shell.scale.set(1.05, 0.92, 0.92);
      shell.position.set(-0.02, 0.20, 0);
      g.add(shell);

      for (let i = -1; i <= 1; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.024, 6, 16), stripeMat);
        ring.rotation.y = Math.PI / 2 + i * 0.25;
        ring.position.set(-0.02 + i * 0.06, 0.20, 0);
        g.add(ring);
      }
    } else {
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.65 });
      const spotMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.7 });
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), bodyMat);
      body.scale.set(2.3, 0.62, 0.95);
      body.position.y = 0.16;
      g.add(body);

      const dorsal = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.44, 5), spotMat);
      dorsal.rotation.z = 0.35;
      dorsal.position.set(-0.05, 0.36, 0);
      g.add(dorsal);

      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.38, 4), bodyMat);
      tail.rotation.z = -Math.PI / 2;
      tail.scale.set(0.4, 1, 1.3);
      tail.position.set(-0.62, 0.16, 0);
      g.add(tail);
    }

    return g;
  }

  function spawn(typeId, notify = false) {
    const { TANK } = Aqua.Config;
    const { runtime, addLog } = Aqua.State;
    const sp = CREW_SPECIES[typeId];
    if (!sp) return null;

    const mesh = createCrewMesh(typeId);
    const getSandHeight = Aqua.SceneBuilder.getSandHeight;
    const onGlass = typeId === 'snail' && Math.random() < 0.65;
    const x = (Math.random() - 0.5) * (TANK.W - 3.0);
    const z = onGlass ? -TANK.D / 2 + 0.18 : (Math.random() - 0.5) * (TANK.D - 3.0);
    const y = onGlass
      ? TANK.SAND_Y + 1.2 + Math.random() * (TANK.WATER_Y - TANK.SAND_Y - 2.5)
      : TANK.SAND_Y + getSandHeight(x, z) + 0.05;

    mesh.position.set(x, y, z);
    runtime.scene.add(mesh);

    const obj = {
      uid: Date.now() + Math.random(),
      typeId,
      species: sp,
      mesh,
      onGlass,
      tx: x,
      ty: y,
      tz: z,
      timer: 0,
      phase: Math.random() * Math.PI * 2
    };
    runtime.cleanupCrew.push(obj);

    if (notify) {
      addLog(`Đã thả thêm ${sp.name} vào đội ngũ dọn bể.`, 'good');
      Aqua.Utils.showToast(`Đã thả ${sp.name}!`);
    }
    return obj;
  }

  function buy(typeId) {
    const { runtime } = Aqua.State;
    const sp = CREW_SPECIES[typeId];
    if (!sp) return false;
    if (runtime.cleanupCrew.length >= 18) {
      Aqua.Utils.showToast('Đội dọn bể đã đủ quân số (tối đa 18).');
      return false;
    }
    if (Aqua.Economy.pay(sp.price)) {
      spawn(typeId, true);
      return true;
    }
    return false;
  }

  function step(dt, elapsed) {
    const { TANK } = Aqua.Config;
    const { sim, runtime } = Aqua.State;
    if (sim.speed === 0) return;

    const getSandHeight = Aqua.SceneBuilder.getSandHeight;
    const crew = runtime.cleanupCrew;
    const simDt = dt * sim.speed * 0.25;

    let totalAlgaeClean = 0;
    let totalDirtClean = 0;

    for (let i = 0; i < crew.length; i++) {
      const c = crew[i];
      totalAlgaeClean += c.species.algaeClean;
      totalDirtClean += c.species.dirtClean;

      c.timer -= dt;
      if (c.timer <= 0) {
        c.timer = 2.5 + Math.random() * 4.5;
        if (c.onGlass) {
          c.tx = (Math.random() - 0.5) * (TANK.W - 3.0);
          c.ty = TANK.SAND_Y + 0.8 + Math.random() * (TANK.WATER_Y - TANK.SAND_Y - 1.8);
          c.tz = -TANK.D / 2 + 0.16;
        } else {
          // Seek uneaten bottom food pellet (especially sinking wafers) if shrimp/pleco
          let targetFood = null;
          if (c.species.foodClean) {
            for (const p of runtime.foodPellets) {
              if (!p.eaten && (p.foodType === 'sinking' || p.mesh.position.y < TANK.SAND_Y + 1.5)) {
                targetFood = p;
                break;
              }
            }
          }
          if (targetFood) {
            c.tx = targetFood.mesh.position.x;
            c.tz = targetFood.mesh.position.z;
          } else {
            c.tx = (Math.random() - 0.5) * (TANK.W - 2.6);
            c.tz = (Math.random() - 0.5) * (TANK.D - 2.6);
          }
        }
      }

      const speed = c.typeId === 'snail' ? 0.35 : c.typeId === 'shrimp' ? 1.15 : 1.45;
      const dx = c.tx - c.mesh.position.x;
      const dz = c.tz - c.mesh.position.z;

      if (c.onGlass) {
        const dy = c.ty - c.mesh.position.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.1) {
          c.mesh.position.x += (dx / dist) * speed * dt;
          c.mesh.position.y += (dy / dist) * speed * dt;
          c.mesh.rotation.set(Math.PI / 2, 0, Math.atan2(dy, dx));
        }
      } else {
        const dist = Math.hypot(dx, dz);
        if (dist > 0.12) {
          c.mesh.position.x += (dx / dist) * speed * dt;
          c.mesh.position.z += (dz / dist) * speed * dt;
          const targetRot = Math.atan2(-dz, dx);
          c.mesh.rotation.y += (targetRot - c.mesh.rotation.y) * Math.min(1, dt * 6);
        }
        const hop = c.typeId === 'shrimp' ? Math.abs(Math.sin(elapsed * 8 + c.phase)) * 0.04 : 0;
        c.mesh.position.y = TANK.SAND_Y + getSandHeight(c.mesh.position.x, c.mesh.position.z) + 0.05 + hop;

        // Scavenge bottom food pellets
        if (c.species.foodClean) {
          for (const p of runtime.foodPellets) {
            if (!p.eaten && c.mesh.position.distanceTo(p.mesh.position) < 0.75) {
              p.eaten = true;
              runtime.scene.remove(p.mesh);
              break;
            }
          }
        }
      }
    }

    if (crew.length > 0) {
      sim.algae = Math.max(0, sim.algae - totalAlgaeClean * simDt);
      sim.filterDirt = Math.max(0, sim.filterDirt - totalDirtClean * simDt);
    }
  }

  function exportCrew() {
    return Aqua.State.runtime.cleanupCrew.map((c) => c.typeId);
  }

  function importCrew(list) {
    const { runtime } = Aqua.State;
    runtime.cleanupCrew.forEach((c) => runtime.scene.remove(c.mesh));
    runtime.cleanupCrew = [];
    (list || []).forEach((id) => spawn(id, false));
  }

  Aqua.CleanupCrew = {
    CREW_SPECIES,
    CREW_LIST,
    spawn,
    buy,
    step,
    exportCrew,
    importCrew
  };
})(window.Aqua = window.Aqua || {});
