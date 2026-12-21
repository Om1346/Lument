// Frame meter, loaded only when the address ends in ?perf.
// Measures how smoothly each chapter of the film plays *while the page is scrolling*, on the
// real device, and whether slow frames come from the main thread (script, style, layout, paint
// recording) or from the GPU (drawing the pixels). Screenshot the panel to report it.

export function startPerf({ getPhase, isScrolling }) {
  const stats = new Map(); // phase -> { frames, time, slow, bad, worst, longFrames }
  const get = (p) => {
    if (!stats.has(p)) stats.set(p, { frames: 0, time: 0, slow: 0, bad: 0, worst: 0, longFrames: 0 });
    return stats.get(p);
  };

  // The screen's own frame interval (60Hz = 16.7ms, 90Hz = 11.1ms, 120Hz = 8.3ms), estimated
  // from the fastest frames seen since load (idle frames run at the screen's full rate), so a
  // device that struggles the whole time can't talk the bar down.
  const seen = [];
  let interval = 16.7;
  let frameNo = 0;

  let last = performance.now();
  const tick = (now) => {
    const dt = now - last;
    last = now;
    frameNo += 1;
    if (dt > 4 && dt < 200) {
      seen.push(dt);
      if (seen.length > 2000) seen.splice(0, 1000);
    }
    if (frameNo % 30 === 0 && seen.length >= 30) {
      const sorted = [...seen].sort((a, b) => a - b);
      interval = Math.max(6, sorted[Math.floor(sorted.length * 0.05)]);
    }
    if (isScrolling() && dt < 1000) {
      const s = get(getPhase());
      s.frames += 1;
      s.time += dt;
      if (dt > interval * 1.5) s.slow += 1; // missed at least one frame
      if (dt > 50) s.bad += 1; // a visible stutter
      s.worst = Math.max(s.worst, dt);
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  // Main-thread long frames (Chrome 123+). Slow frames without these point at the GPU.
  let loafSupported = false;
  try {
    const po = new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (e.duration > 50 && isScrolling()) get(getPhase()).longFrames += 1;
      }
    });
    po.observe({ type: 'long-animation-frame', buffered: false });
    loafSupported = true;
  } catch {
    /* not supported in this browser */
  }

  const panel = document.createElement('pre');
  panel.setAttribute('aria-hidden', 'true');
  panel.style.cssText = [
    'position:fixed', 'left:8px', 'bottom:8px', 'z-index:2147483647', 'margin:0',
    'padding:8px 10px', 'max-width:calc(100vw - 16px)', 'overflow:hidden',
    'font:11px/1.45 ui-monospace,Menlo,Consolas,monospace', 'color:#e8f5e1',
    'background:rgb(10 14 20 / 0.86)', 'border-radius:8px', 'pointer-events:none', 'white-space:pre',
  ].join(';');
  document.body.appendChild(panel);

  const ua = navigator.userAgent;
  const android = ua.match(/Android [\d.]+/)?.[0] ?? '';
  const chrome = ua.match(/Chrome\/(\d+)/)?.[1];
  const device = [
    android || navigator.platform,
    chrome ? `Chrome ${chrome}` : '',
    `${innerWidth}x${innerHeight} @${devicePixelRatio.toFixed(2)}x`,
    navigator.hardwareConcurrency ? `${navigator.hardwareConcurrency} cores` : '',
    navigator.deviceMemory ? `${navigator.deviceMemory}GB` : '',
  ].filter(Boolean).join(' · ');

  const pad = (s, n) => String(s).padEnd(n);
  const render = () => {
    const hz = Math.round(1000 / interval);
    let out = `LUMENT frame meter · screen ~${hz}Hz\n${device}\n`;
    out += `${pad('chapter', 12)}${pad('fps', 5)}${pad('slow', 6)}${pad('>50ms', 6)}${pad('worst', 7)}${loafSupported ? 'cpu' : ''}\n`;
    for (const [phase, s] of stats) {
      if (!s.frames) continue;
      const fps = Math.round((s.frames / s.time) * 1000);
      const slow = `${Math.round((s.slow / s.frames) * 100)}%`;
      out += `${pad(phase, 12)}${pad(fps, 5)}${pad(slow, 6)}${pad(s.bad, 6)}${pad(`${Math.round(s.worst)}ms`, 7)}${loafSupported ? s.longFrames : ''}\n`;
    }
    if (!stats.size) out += 'Scroll slowly from the top to the bottom.\n';
    panel.textContent = out.trimEnd();
  };
  setInterval(render, 500);
  render();
}
