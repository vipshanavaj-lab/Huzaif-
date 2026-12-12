import { spawn } from 'node:child_process';
import fs from 'node:fs';

const CHROME = '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell';
const PORT = 9224;
const URL = 'http://localhost:3000';
const userDataDir = '/tmp/chrome_diag_' + Date.now();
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
  throw new Error('CDP timeout');
}

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 1;
    this.pending = new Map();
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
  close() { this.ws.close(); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

try {
  const wsUrl = await waitForDebuggerUrl();
  const cdp = new CDP(wsUrl);
  await cdp.ready;
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');

  await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
    source: `
      window.__DIAG__ = { frames: [], texUploads: [], shaders: [], progs: 0 };
      const P = WebGL2RenderingContext.prototype;
      let curFrameDraws = 0;
      let curFrameClear = 0;
      const origClear = P.clear;
      P.clear = function(...a) {
        if (curFrameDraws > 10) {
          window.__DIAG__.frames.push({ draws: curFrameDraws, clears: curFrameClear, t: Math.round(performance.now()) });
          curFrameDraws = 0;
          curFrameClear = 0;
        }
        curFrameClear++;
        return origClear.apply(this, a);
      };
      for (const fn of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
        const orig = P[fn];
        P[fn] = function(...a) {
          curFrameDraws++;
          return orig.apply(this, a);
        };
      }
      const origTex = P.texSubImage2D;
      P.texSubImage2D = function(...a) {
        window.__DIAG__.texUploads.push({ t: Math.round(performance.now()), w: a[4], h: a[5], argsLen: a.length });
        return origTex.apply(this, a);
      };
      const origTex2 = P.texImage2D;
      P.texImage2D = function(...a) {
        if (window.__DIAG__.texUploads.length < 300) {
          window.__DIAG__.texUploads.push({ op: 'texImage2D', t: Math.round(performance.now()), w: a[3], h: a[4], argsLen: a.length });
        }
        return origTex2.apply(this, a);
      };
      const origCreateProg = P.createProgram;
      P.createProgram = function() {
        window.__DIAG__.progs++;
        return origCreateProg.call(this);
      };
    `,
  });

  await cdp.send('Page.navigate', { url: URL });

  for (let i = 0; i < 80; i++) {
    await sleep(500);
    const res = await cdp.send('Runtime.evaluate', {
      expression: `(() => {
        const btn = Array.from(document.querySelectorAll('button')).find(b => !b.disabled && /enter optimum city/i.test(b.textContent || ''));
        if (btn) { btn.click(); return true; }
        return false;
      })()`,
      returnByValue: true,
    });
    if (res.result.value) break;
  }

  await sleep(12000);
  const res = await cdp.send('Runtime.evaluate', {
    expression: `JSON.stringify({
      progs: window.__DIAG__.progs,
      frameCount: window.__DIAG__.frames.length,
      frames: window.__DIAG__.frames.slice(-10),
      texUploadCount: window.__DIAG__.texUploads.length,
      texUploadsSample: window.__DIAG__.texUploads.slice(-15),
    })`,
    returnByValue: true,
  });
  console.log('DIAG:', res.result.value);
  cdp.close();
} finally {
  chrome.kill('SIGKILL');
  fs.rmSync(userDataDir, { recursive: true, force: true });
}
