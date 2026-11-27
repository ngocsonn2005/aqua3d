/**
 * Application entry point and unified requestAnimationFrame simulation loop.
 */
(function (Aqua) {
  'use strict';

  function animate() {
    requestAnimationFrame(animate);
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
      animate();
      if ('serviceWorker' in navigator && (location.protocol === 'http:' || location.protocol === 'https:')) {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
      }
    } catch (err) {
      console.error('Lỗi khởi tạo Aquarium Pro 3D:', err);
      Aqua.Utils.showToast('Trình duyệt không hỗ trợ WebGL hoặc gặp lỗi khởi tạo.');
    }
  });
})(window.Aqua = window.Aqua || {});
