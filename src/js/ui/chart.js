/**
 * High-DPI real-time biochemical telemetry canvas chart.
 */
(function (Aqua) {
  'use strict';

  function drawTelemetryChart() {
    const canvas = document.getElementById('telemetry-chart');
    if (!canvas) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0) return;

    if (canvas.width !== Math.floor(rect.width * dpr) || canvas.height !== Math.floor(rect.height * dpr)) {
      canvas.width = Math.floor(rect.width * dpr);
      canvas.height = Math.floor(rect.height * dpr);
    }

    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    // Subtle horizontal telemetry grid lines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.lineWidth = 1;
    for (let i = 1; i <= 3; i++) {
      const y = (H / 4) * i;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    const { history } = Aqua.State.sim;
    const plotSeries = (arr, minVal, maxVal, strokeColor, fillColor) => {
      if (arr.length < 2) return;
      const points = arr.map((v, idx) => {
        const x = (idx / (arr.length - 1)) * (W - 12 * dpr) + 6 * dpr;
        const norm = Math.max(0, Math.min(1, (v - minVal) / (maxVal - minVal)));
        const y = H - 8 * dpr - norm * (H - 16 * dpr);
        return { x, y };
      });

      if (fillColor) {
        ctx.fillStyle = fillColor;
        ctx.beginPath();
        ctx.moveTo(points[0].x, H);
        points.forEach((pt) => ctx.lineTo(pt.x, pt.y));
        ctx.lineTo(points[points.length - 1].x, H);
        ctx.closePath();
        ctx.fill();
      }

      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 2 * dpr;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      points.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
    };

    plotSeries(history.no3, 0, 80, '#34d399', 'rgba(52, 211, 153, 0.08)');
    plotSeries(history.nh3, 0, 1.2, '#fb7185', 'rgba(251, 113, 133, 0.08)');
    plotSeries(history.temp, 18, 34, '#fbbf24', null);
  }

  Aqua.Charts = { drawTelemetryChart };
})(window.Aqua = window.Aqua || {});
