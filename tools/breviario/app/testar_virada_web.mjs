// Virada do dia nas telas do Breviário, na prévia Web com relógio simulado (America/Sao_Paulo).
//
// Confere que "hoje" é sempre a data local e que o app não fica preso num dia antigo quando
// permanece aberto de um dia para o outro. As regras puras têm teste próprio em day-rollover.test.mjs.
//
// Uso (com o Metro local aberto, ver tools/expo/README.md):
//   BRISA_WEB_ORIGIN=http://127.0.0.1:8208 BRISA_PLAYWRIGHT=/caminho/playwright node tools/breviario/app/testar_virada_web.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const origin = new URL(process.env.BRISA_WEB_ORIGIN ?? 'http://127.0.0.1:8208');
assert.ok(origin.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(origin.hostname), 'Use o Metro local.');
const { chromium } = require(process.env.BRISA_PLAYWRIGHT ?? 'playwright-core');
const browser = await chromium.launch({ executablePath: process.env.BRISA_CHROME, headless: true });
const failures = [];

/** Abre o app do zero em `start` (hora de São Paulo) e entrega os atalhos de cada cenário. */
async function scenario(name, start, run) {
  const context = await browser.newContext({
    viewport: { width: 360, height: 800 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  let now = Date.parse(start + '-03:00');
  await page.clock.install({ time: new Date(now) });
  const text = (value) => page.getByText(value).filter({ visible: true }).first();
  const visibility = (state) => page.evaluate((value) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value });
    document.dispatchEvent(new Event('visibilitychange'));
  }, state);
  const advanceTo = async (local) => {
    const target = Date.parse(local + '-03:00');
    await page.clock.fastForward(target - now);
    now = target;
  };
  const app = {
    tap: (label) => page.getByRole('button', { name: label }).filter({ visible: true }).first().click(),
    tab: (label) => page.getByRole('tab', { name: label, exact: true }).click(),
    sees: (value) => text(value).waitFor(),
    advanceTo,
    /** Sai do app agora e volta em `local`. */
    async awayUntil(local) {
      await visibility('hidden');
      await advanceTo(local);
      await visibility('visible');
    },
  };
  try {
    await page.goto(new URL('/breviario', origin).href, { timeout: 300000 });
    await page.getByRole('button', { name: 'Pular para o Início' }).click({ timeout: 120000 });
    await page.getByRole('tab', { name: 'Início', exact: true }).waitFor();
    await run(app);
    console.log('OK:', name);
  } catch (error) {
    failures.push(name);
    console.log('FALHOU:', name, '\n  ', error.message.split('\n')[0], '\n  ',
      (await page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 260));
  } finally {
    await context.close();
  }
}

try {
  await scenario('22h de 31/12 em São Paulo ainda é 31/12 (não a data UTC)', '2026-12-31T22:00:00', async (app) => {
    await app.tab('Breviário');
    await app.sees(/31 de dezembro de 2026/);
    await app.sees(/^Hoje$/);
  });
  await scenario('lista aberta atravessa a meia-noite', '2026-12-31T23:58:00', async (app) => {
    await app.tab('Breviário');
    await app.sees(/31 de dezembro de 2026/);
    await app.advanceTo('2027-01-01T00:01:00');
    await app.sees(/1 de janeiro de 2027/);
    await app.sees(/^Hoje$/);
  });
  await scenario('dia escolhido na lista não prende o app nos dias seguintes', '2026-12-31T22:00:00', async (app) => {
    await app.tab('Breviário');
    await app.tap('Próximo dia');
    await app.sees(/1 de janeiro de 2027/);
    await app.awayUntil('2027-01-01T08:00:00');
    await app.sees(/^Hoje$/);
    await app.awayUntil('2027-01-02T08:00:00');
    await app.sees(/2 de janeiro de 2027/);
    await app.sees(/^Hoje$/);
  });
  await scenario('hora deixada aberta à noite não reaparece na manhã seguinte', '2026-12-31T21:30:00', async (app) => {
    await app.tap(/Breviário.*Completas/s);
    await app.sees(/31 de dezembro de 2026/);
    await app.sees('Confiteor');
    await app.awayUntil('2027-01-01T08:00:00');
    await app.sees('Horas do dia');
    await app.sees(/1 de janeiro de 2027/);
    await app.sees(/^Hoje$/);
  });
  await scenario('pausa curta na meia-noite não interrompe as Completas', '2026-12-31T23:50:00', async (app) => {
    await app.tap(/Breviário.*Completas/s);
    await app.sees('Confiteor');
    await app.awayUntil('2027-01-01T00:10:00');
    await app.sees('Confiteor');
    await app.sees(/31 de dezembro de 2026/);
  });
} finally {
  await browser.close();
}
if (failures.length) {
  console.log(failures.length + ' cenário(s) com falha');
  process.exitCode = 1;
}
