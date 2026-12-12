import { spawn } from 'node:child_process';
import fs from 'node:fs';

const CHROME = '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell';
const PORT = 9223;
const URL = 'http://localhost:3000';

const userDataDir = '/tmp/chrome_prof_' + Date.now();
fs.mkdirSync(userDataDir, { recursive: true });

const chrome = spawn(
  CHROME,
  [
    '--headless=new',
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage',
    '--enable-webgl',
    '--use-gl=angle',
    '--use-angle=swiftshader-webgl',
    '--enable-unsafe-swiftshader',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${userDataDir}`,
    '--window-size=1280,720',
    'about:blank',
  ],
  { stdio: ['ignore', 'pipe', 'pipe'] }
);

let chromeLogs = '';
chrome.stderr.on('data', (d) => {
  chromeLogs += d.toString();
});

async function waitForDebuggerUrl() {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const list = await res.json();
      const page = list.find((t) => t.type === 'page');
      if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('Timed out waiting for CDP: ' + chromeLogs);
}

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 1;
    this.pending = new Map();
    this.events = [];
    this.ready = new Promise((res, rej) => {
      this.ws.onopen = res;
      this.ws.onerror = rej;
    });
    this.ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id) {
        const p = this.pending.get(msg.id);
        if (p) {
          this.pending.delete(msg.id);
          if (msg.error) p.rej(new Error(JSON.stringify(msg.error)));
          else p.res(msg.result);
        }
      } else {
        this.events.push(msg);
      }
    };
  }
  async send(method, params = {}) {
    await this.ready;
    const id = this.id++;
    return new Promise((res, rej) => {
      this.pending.set(id, { res, rej });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  close() {
    this.ws.close();
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function summarizeProfile(prof) {
  const nodes = new Map();
  for (const n of prof.nodes) nodes.set(n.id, n);
  const counts = new Map();
  for (const s of prof.samples || []) {
    const n = nodes.get(s);
    const cf = n?.callFrame;
    const key = `${cf?.functionName || '(anon)'} @ ${cf?.url?.split('/').pop()}:${cf?.lineNumber}`;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 20);
}

try {
  const wsUrl = await waitForDebuggerUrl();
  const cdp = new CDP(wsUrl);
  await cdp.ready;

  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Log.enable');
  await cdp.send('Performance.enable');
  await cdp.send('Profiler.enable');

  await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
    source: `
      window.__PROF__ = {
        longTasks: [],
        frameGaps: [],
        glSpikes: [],
        compileCalls: 0,
        linkCalls: 0,
        progParamCalls: 0,
        progParamMs: 0,
        drawCalls: 0,
        drawMs: 0,
        errors: [],
        lastRaf: performance.now(),
        rafCount: 0,
      };
      try {
        const obs = new PerformanceObserver((list) => {
          for (const e of list.getEntries()) {
            if (e.duration >= 50) {
              window.__PROF__.longTasks.push({ t: Math.round(e.startTime), d: Math.round(e.duration) });
            }
          }
        });
        obs.observe({ entryTypes: ['longtask'] });
      } catch {}

      function wrapGL(Proto) {
        if (!Proto) return;
        const origCompile = Proto.compileShader;
        Proto.compileShader = function(s) {
          window.__PROF__.compileCalls++;
          return origCompile.call(this, s);
        };
        const origLink = Proto.linkProgram;
        Proto.linkProgram = function(p) {
          window.__PROF__.linkCalls++;
          return origLink.call(this, p);
        };
        const origGetProg = Proto.getProgramParameter;
        Proto.getProgramParameter = function(p, pname) {
          const t0 = performance.now();
          const r = origGetProg.call(this, p, pname);
          const dt = performance.now() - t0;
          window.__PROF__.progParamCalls++;
          window.__PROF__.progParamMs += dt;
          if (dt > 30) window.__PROF__.glSpikes.push({ op: 'getProgParam', t: Math.round(t0), ms: Math.round(dt) });
          return r;
        };
        for (const fn of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
          const orig = Proto[fn];
          if (!orig) continue;
          Proto[fn] = function(...args) {
            const t0 = performance.now();
            const r = orig.apply(this, args);
            const dt = performance.now() - t0;
            window.__PROF__.drawCalls++;
            window.__PROF__.drawMs += dt;
            if (dt > 30) window.__PROF__.glSpikes.push({ op: fn, t: Math.round(t0), ms: Math.round(dt) });
            return r;
          };
        }
      }
      wrapGL(window.WebGL2RenderingContext && WebGL2RenderingContext.prototype);

      window.addEventListener('error', (e) => window.__PROF__.errors.push('err:' + e.message));
      window.addEventListener('unhandledrejection', (e) => window.__PROF__.errors.push('rej:' + e.reason));

      function watchLoop() {
        const now = performance.now();
        const gap = now - window.__PROF__.lastRaf;
        window.__PROF__.lastRaf = now;
        window.__PROF__.rafCount++;
        if (gap > 180) {
          window.__PROF__.frameGaps.push({ t: Math.round(now), gap: Math.round(gap) });
        }
        requestAnimationFrame(watchLoop);
      }
      requestAnimationFrame(watchLoop);
    `,
  });

  await cdp.send('Profiler.setSamplingInterval', { interval: 500 });
  await cdp.send('Profiler.start');
  console.log('Navigating to', URL);
  await cdp.send('Page.navigate', { url: URL });

  // Wait up to 40s for Enter Optimum City button
  let clicked = false;
  for (let i = 0; i < 80; i++) {
    await sleep(500);
    const res = await cdp.send('Runtime.evaluate', {
      expression: `(() => {
        const btn = Array.from(document.querySelectorAll('button')).find(b => !b.disabled && /enter optimum city/i.test(b.textContent || ''));
        if (btn) { btn.click(); return btn.textContent.trim(); }
        return null;
      })()`,
      returnByValue: true,
    });
    if (res.result.value) {
      console.log('Clicked start button at check', i, ':', res.result.value);
      clicked = true;
      break;
    }
  }
  if (!clicked) throw new Error('Start button never became ready!');

  const startupProf = await cdp.send('Profiler.stop');
  console.log('STARTUP TOP CPU:', JSON.stringify(summarizeProfile(startupProf.profile)));

  // Reset runtime counters cleanly before gameplay profiling
  await cdp.send('Runtime.evaluate', {
    expression: `(() => {
      window.__PROF__.longTasks = [];
      window.__PROF__.frameGaps = [];
      window.__PROF__.glSpikes = [];
      window.__PROF__.compileCalls = 0;
      window.__PROF__.linkCalls = 0;
      window.__PROF__.progParamCalls = 0;
      window.__PROF__.progParamMs = 0;
      window.__PROF__.drawCalls = 0;
      window.__PROF__.drawMs = 0;
      window.__PROF__.rafCount = 0;
    })()`,
  });

  await cdp.send('Profiler.start');
  const keyDown = (code, key) =>
    cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', code, key, windowsVirtualKeyCode: code.charCodeAt(code.length - 1) });
  const keyUp = (code, key) =>
    cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', code, key, windowsVirtualKeyCode: code.charCodeAt(code.length - 1) });

  // Gameplay phase: 60 seconds (crosses 42m HQ boundary, 48s auto weather timer, driving convertible, night/day toggle)
  const startMs = Date.now();
  let step = 0;
  // First press E/F to enter parked car near plaza or walk/sprint out past 42m
  await keyDown('KeyW', 'w');
  await keyDown('ShiftLeft', 'Shift');
  while (Date.now() - startMs < 60000) {
    step++;
    if (step === 3) {
      // Press F near vehicles or toggle night
      await keyDown('KeyF', 'f');
      await sleep(120);
      await keyUp('KeyF', 'f');
    } else if (step % 5 === 0) {
      await keyDown('KeyD', 'd');
      await sleep(700);
      await keyUp('KeyD', 'd');
    } else if (step % 5 === 2) {
      await keyDown('KeyA', 'a');
      await sleep(700);
      await keyUp('KeyA', 'a');
    } else if (step % 5 === 4) {
      await keyDown('KeyN', 'n');
      await sleep(100);
      await keyUp('KeyN', 'n');
    }
    await sleep(3000);
    const snap = await cdp.send('Runtime.evaluate', {
      expression: `(() => {
        const p = window.__PROF__;
        const mem = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null;
        return {
          raf: p.rafCount,
          lt: p.longTasks.length,
          maxLt: p.longTasks.reduce((m, x) => Math.max(m, x.d), 0),
          gaps: p.frameGaps.length,
          maxGap: p.frameGaps.reduce((m, x) => Math.max(m, x.gap), 0),
          comp: p.compileCalls,
          link: p.linkCalls,
          progMs: Math.round(p.progParamMs),
          drawMs: Math.round(p.drawMs),
          spikes: p.glSpikes.length,
          memMB: mem,
        };
      })()`,
      returnByValue: true,
    });
    console.log(`GAME t=${Math.round((Date.now() - startMs) / 1000)}s`, JSON.stringify(snap.result.value));
  }

  await keyUp('KeyW', 'w');
  await keyUp('ShiftLeft', 'Shift');

  const gameProf = await cdp.send('Profiler.stop');
  const fullProf = await cdp.send('Runtime.evaluate', {
    expression: `JSON.stringify(window.__PROF__)`,
    returnByValue: true,
  });

  console.log('GAMEPLAY TOP CPU:', JSON.stringify(summarizeProfile(gameProf.profile)));
  console.log('GAMEPLAY PROF DETAILS:', fullProf.result.value.slice(0, 5000));

  cdp.close();
} finally {
  chrome.kill('SIGKILL');
  fs.rmSync(userDataDir, { recursive: true, force: true });
}
