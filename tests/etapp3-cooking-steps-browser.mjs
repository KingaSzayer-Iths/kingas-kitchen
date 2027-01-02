import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const origin = 'http://127.0.0.1:5174';
const url = `${origin}/recept/test-matlagningstimer`;
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const response = await fetch(url);
assert.equal(response.status, 200);
assert.match(response.headers.get('content-security-policy') ?? '', /connect-src 'self' ws:\/\/127\.0\.0\.1:5174;/);

const temp = await realpath(tmpdir());
const profile = await mkdtemp(join(temp, 'kingas-3c2-chrome-'));
const browser = spawn(chrome, [
  '--headless=new', '--remote-debugging-port=0', '--remote-debugging-address=127.0.0.1',
  `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check',
  '--disable-background-networking', '--disable-component-update', '--disable-sync', '--no-proxy-server',
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1', 'about:blank',
], { windowsHide: true, stdio: 'ignore' });
let socket;
let nextId = 0;
let passed = 0;
const pending = new Map();
const blocked = [];

async function until(get, predicate) {
  for (let attempt = 0; attempt < 100; attempt++) {
    const result = await get();
    if (predicate(result)) return result;
    await delay(100);
  }
  throw Error('Tidsgräns för webbläsarkontroll');
}

async function command(method, params = {}) {
  const id = ++nextId;
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => { pending.delete(id); reject(Error(`Tidsgräns: ${method}`)); }, 20000);
    pending.set(id, { resolve, reject, timeout });
    socket.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const result = await command('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw Error('Webbläsarutvärdering misslyckades');
  return result.result.value;
}

const check = (condition, label) => { assert.ok(condition, label); passed++; console.log(`PASS ${label}`); };

try {
  const portFile = await until(async () => {
    try { return await readFile(join(profile, 'DevToolsActivePort'), 'utf8'); } catch { return ''; }
  }, value => /^\d+\r?\n/.test(value));
  const port = Number(portFile.split(/\r?\n/)[0]);
  const pages = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page = pages.find(target => target.type === 'page');
  assert.ok(page);
  socket = new WebSocket(page.webSocketDebuggerUrl);
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    if (message.id !== undefined) {
      const request = pending.get(message.id);
      if (request) {
        pending.delete(message.id);
        clearTimeout(request.timeout);
        if (message.error) request.reject(Error(message.error.message)); else request.resolve(message.result);
      }
    } else if (message.method === 'Network.requestWillBeSent') {
      const { request } = message.params;
      const allowed = request.url.startsWith(`${origin}/`) || request.url.startsWith('ws://127.0.0.1:5174/') || request.url.startsWith('data:') || request.url.startsWith('blob:');
      if (!allowed) blocked.push(new URL(request.url).origin);
    }
  });
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  // Testserverns CSP och webbläsarens DNS-spärr isolerar nätverket.
  await command('Network.enable');
  await command('Page.enable');
  await command('Runtime.enable');
  await command('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await command('Page.navigate', { url });
  await delay(500);
  await until(() => evaluate('document.querySelectorAll("ol input[type=checkbox]").length'), count => count === 5);
  const step = index => `document.querySelectorAll('ol > li')[${index}]`;
  const visible = selector => `Boolean(${selector}?.getClientRects().length)`;
  const checked = index => evaluate(`${step(index)}.querySelector('input').checked`);
  const height = index => evaluate(`${step(index)}.getBoundingClientRect().height`);
  const clickLabel = index => evaluate(`${step(index)}.querySelector('label').click()`);
  const before = await height(1);
  await evaluate(`${step(1)}.querySelector('button').click()`);
  await until(() => evaluate("document.querySelectorAll('[role=timer]').length"), count => count === 1);
  const timerTime = () => evaluate("document.querySelector('[role=timer]').textContent");
  const start = await timerTime();
  await clickLabel(1);
  await until(() => checked(1), Boolean);
  check(await height(1) < before && await evaluate(`${step(1)}.querySelector('label').innerText.trim()`) === 'Steg 2', 'Avslutat steg blir kompakt med enbart Steg 2');
  check(!await evaluate(visible(`${step(1)}.querySelector('button')`)) && !await evaluate(`${step(1)}.querySelector('input').hasAttribute('aria-describedby')`), 'Ihopfällda timerkontroller döljs och checkboxens namn bevaras');
  await until(timerTime, time => time < start);
  check(await evaluate("document.querySelectorAll('[role=timer]').length") === 1, 'Redan startad timer fortsätter under ihopfällning');

  await clickLabel(1);
  await until(() => checked(1), value => !value);
  check(await height(1) === before && await evaluate(visible(`${step(1)}.querySelector('button')`)), 'Klick återöppnar instruktionen med tidigare höjd och timerknapp');

  await evaluate(`${step(0)}.querySelector('input').focus()`);
  await command('Input.dispatchKeyEvent', { type: 'keyDown', key: ' ', code: 'Space', windowsVirtualKeyCode: 32 });
  await command('Input.dispatchKeyEvent', { type: 'keyUp', key: ' ', code: 'Space', windowsVirtualKeyCode: 32 });
  await until(() => checked(0), Boolean);
  check(await evaluate(`${step(0)}.querySelector('input').matches(':focus-visible')`) && await evaluate(`getComputedStyle(${step(0)}.querySelector('input')).outlineStyle`) !== 'none', 'Space och synlig fokusmarkering fungerar');
  await clickLabel(1);
  await until(() => checked(1), Boolean);
  await command('Emulation.setEmulatedMedia', { media: 'print' });
  check(await evaluate(`Array.from(document.querySelectorAll('ol > li')).every(li => li.querySelector('label span[id]').getClientRects().length && !li.querySelector('input').getClientRects().length)`) && !await evaluate(visible(`${step(1)}.querySelector('button')`)), 'Utskrift visar alla instruktioner och döljer interaktiva kontroller');
  await command('Emulation.setEmulatedMedia', { media: 'screen' });
  await evaluate("Array.from(document.querySelectorAll('button')).find(b => b.textContent.includes('Avmarkera alla bockade steg')).click()");
  await until(() => evaluate("document.querySelectorAll('ol input:checked').length"), count => count === 0);
  check(await evaluate(`Array.from(document.querySelectorAll('ol > li label span[id]')).every(node => node.getClientRects().length)`) && await evaluate("document.querySelectorAll('[role=timer]').length") === 1, 'Avmarkera alla återöppnar samtliga steg och bevarar timern');

  await clickLabel(1);
  await until(() => checked(1), Boolean);
  const light = await evaluate(`getComputedStyle(${step(1)}.querySelector('label')).backgroundImage`);
  await command('Emulation.setEmulatedMedia', { media: 'screen', features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  const dark = await evaluate(`getComputedStyle(${step(1)}.querySelector('label')).backgroundImage`);
  check(light.includes('linear-gradient') && dark.includes('linear-gradient') && dark !== light, 'Gradienten anpassas till ljust och mörkt tema');
  for (const [width, height] of [[768, 1024], [375, 667]]) {
    await command('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
    await command('Emulation.setTouchEmulationEnabled', { enabled: true });
    check(await evaluate(`${step(1)}.scrollWidth <= ${step(1)}.clientWidth && ${step(1)}.querySelector('label').getBoundingClientRect().height >= 44`), `Kompakt rad utan överflöd och med tryckyta vid ${width} px`);
  }
  check(blocked.length === 0, 'Inga oväntade externa anrop');
  console.log(`KINGAS_3C2_BROWSER_OK ${passed}/${passed}`);
} finally {
  try { if (socket?.readyState === WebSocket.OPEN) await command('Browser.close'); } catch { /* avslutas nedan */ }
  socket?.close();
  if (browser.exitCode === null) await until(() => Promise.resolve(browser.exitCode), code => code !== null).catch(() => browser.kill());
  if (browser.exitCode !== null) {
    const resolved = await realpath(profile);
    assert.equal(resolved, profile);
    assert.equal(dirname(resolved), temp);
    assert.ok(basename(resolved).startsWith('kingas-3c2-chrome-'));
    await rm(resolved, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 });
    console.log('KINGAS_3C2_BROWSER_CLEANUP_OK');
  }
}
