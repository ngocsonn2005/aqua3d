/**
 * Application entry point and unified requestAnimationFrame simulation loop.
 */
(function (Aqua) {
  'use strict';

  let rafId = null;
  let isPageHidden = false;

  function animate() {
    if (isPageHidden) {
      rafId = null;
      return;
    }
    rafId = requestAnimationFrame(animate);
    const { sim, runtime } = Aqua.State;
    const dt = Math.min(runtime.clock.getDelta(), 0.05);
    const elapsed = runtime.clock.getElapsedTime();

    Aqua.Ecosystem.updateEcosystemSimulation(dt);
    Aqua.AutoCare.step(dt);
    Aqua.Ecosystem.updateVisualWaterFeedback(elapsed);
    Aqua.Ecosystem.updateEnvironment(dt, elapsed);
    Aqua.FishBehavior.updateFishes(dt, elapsed);
    Aqua.Ecosystem.updateFoodAndRipples(dt, elapsed);
    Aqua.FishBehavior.updateActionBubbles(dt);
    Aqua.Ecosystem.updateCameraFollow(dt);

    // Unified lifecycle, cleanup crew, challenges, audio & economy stepping
    Aqua.LifeCycle.step(dt);
    if (Aqua.CleanupCrew) Aqua.CleanupCrew.step(dt, elapsed);
    if (Aqua.Challenges) Aqua.Challenges.step(dt);
    Aqua.Economy.step(dt);
    if (Aqua.Audio) Aqua.Audio.step(dt);

    if (sim.sleepTimerSec > 0) {
      sim.sleepTimerSec = Math.max(0, sim.sleepTimerSec - dt);
      if (sim.sleepTimerSec > 0 && sim.sleepTimerSec <= 6 && Aqua.Audio?.setMusicDuck) {
        Aqua.Audio.setMusicDuck(sim.sleepTimerSec / 6);
      }
      if (sim.sleepTimerSec === 0) {
        if (Aqua.Audio?.fadeOutAndStop) Aqua.Audio.fadeOutAndStop(2.0);
        sim.equip.autoDayNight = false;
        sim.equip.realTimeLight = false;
        sim.equip.tankLightOn = true;
        sim.equip.lightIntensity = 25;
        if (Aqua.PanelUI?.applyLightMode) Aqua.PanelUI.applyLightMode('night', false);
        sim.speed = 0;
        document.querySelectorAll('.speed-btn').forEach((b) => {
          b.classList.toggle('active', b.dataset.speed === '0');
        });
        if (Aqua.LifeCycle?.save) Aqua.LifeCycle.save(true);
        Aqua.PanelUI?.syncAllUI?.();
        Aqua.Utils.showToast('Hết giờ hẹn ngủ: đã dịu đèn, tắt nhạc & lưu hồ!');
      }
    }

    sim.uiSyncTimer += dt;
    if (sim.uiSyncTimer >= 0.45) {
      sim.uiSyncTimer = 0;
      Aqua.PanelUI.syncAllUI();
    }

    runtime.controls.update();
    runtime.renderer.render(runtime.scene, runtime.camera);
  }

  window.addEventListener('DOMContentLoaded', () => {
    try {
      Aqua.SceneBuilder.initScene();
      Aqua.Bindings.bindUIEvents();
      if (Aqua.LifeCycle?.loadStartupSlot) Aqua.LifeCycle.loadStartupSlot();
      if (Aqua.Cloud?.consumeAuthRedirectFromHash) Aqua.Cloud.consumeAuthRedirectFromHash();
      if (Aqua.Cloud?.loadSharedFromUrlIfAny) Aqua.Cloud.loadSharedFromUrlIfAny();
      animate();

      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          isPageHidden = true;
          if (rafId !== null) {
            cancelAnimationFrame(rafId);
            rafId = null;
          }
          if (Aqua.LifeCycle?.save) Aqua.LifeCycle.save(true);
          Aqua.Audio?.suspendForBackground?.();
        } else {
          isPageHidden = false;
          if (Aqua.State.runtime?.clock) Aqua.State.runtime.clock.getDelta();
          Aqua.Audio?.resumeFromBackground?.();
          if (rafId === null) animate();
        }
      });

      window.addEventListener('pagehide', () => {
        if (Aqua.LifeCycle?.save) Aqua.LifeCycle.save(true);
      });
      if ('serviceWorker' in navigator && (location.protocol === 'http:' || location.protocol === 'https:')) {
        const hadController = !!navigator.serviceWorker.controller;
        const showUpdateBanner = () => {
          const banner = document.getElementById('pwa-update-banner');
          if (banner) banner.classList.remove('is-hidden');
        };
        navigator.serviceWorker.register('./sw.js').then((reg) => {
          if (reg.waiting && navigator.serviceWorker.controller) showUpdateBanner();
          reg.addEventListener('updatefound', () => {
            const newWorker = reg.installing;
            if (!newWorker) return;
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                showUpdateBanner();
              }
            });
          });
        }).catch(() => {});
        let refreshing = false;
        navigator.serviceWorker.addEventListener('controllerchange', () => {
          if (!hadController || refreshing) return;
          refreshing = true;
          showUpdateBanner();
        });
      }
    } catch (err) {
      console.error('Lỗi khởi tạo Aquarium Pro 3D:', err);
      Aqua.Utils.showToast('Trình duyệt không hỗ trợ WebGL hoặc gặp lỗi khởi tạo.');
    }
  });
})(window.Aqua = window.Aqua || {});
