// Terço: tela única de intenções e moldura das cenas. O armazenamento é fictício e existe só na aba de teste.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const origin = new URL(process.env.BRISA_WEB_ORIGIN ?? 'http://127.0.0.1:8208');
assert.ok(origin.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(origin.hostname), 'Use o Metro local.');
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.BRISA_PLAYWRIGHT ?? 'playwright-core');
const browser = await chromium.launch({
  executablePath: process.env.BRISA_CHROME, headless: true,
  proxy: { server: 'http://127.0.0.1:9', bypass: '127.0.0.1,localhost' },
});
const screenshots = process.env.BRISA_LAYOUT_SCREENSHOTS;
if (screenshots) mkdirSync(screenshots, { recursive: true });

const EXTRA = 22 / 17;
const cases = [
  { width: 320, height: 640, appearance: 'dark', rosaryGroups: 4, fontScale: 1, store: true, reduceMotion: true },
  { width: 320, height: 640, appearance: 'paper', rosaryGroups: 3, fontScale: EXTRA, store: true, reduceMotion: true },
  { width: 360, height: 800, appearance: 'dark', rosaryGroups: 4, fontScale: 1, store: true, reduceMotion: false },
  { width: 412, height: 900, appearance: 'paper', rosaryGroups: 4, fontScale: EXTRA, store: true, reduceMotion: true },
  { width: 360, height: 800, appearance: 'dark', rosaryGroups: 3, fontScale: 1, store: false, reduceMotion: true },
];
const labels = { joyful: 'Mistérios Gozosos', luminous: 'Mistérios Luminosos', sorrowful: 'Mistérios Dolorosos', glorious: 'Mistérios Gloriosos' };

// Guarda no sessionStorage para sobreviver à recarga da página.
function installStore() {
  const read = () => JSON.parse(sessionStorage.getItem('teste-intencoes') ?? 'null');
  globalThis.brisaTestIntentions = {
    saves: [], fail: false,
    async load() { return read(); },
    async save(changes) {
      if (this.fail) throw new Error('falha fictícia');
      this.saves.push(changes);
      const empty = Object.fromEntries(['joyful', 'luminous', 'sorrowful', 'glorious'].map((name) => [name, ['', '', '', '', '']]));
      sessionStorage.setItem('teste-intencoes', JSON.stringify({ ...empty, ...read(), ...changes }));
    },
  };
}

try {
  for (const { width, height, appearance, rosaryGroups, fontScale, store, reduceMotion } of cases) {
    const size = [width + 'x' + height, appearance, rosaryGroups + 'g', fontScale > 1 ? 'extra' : 'normal', store ? 'loja' : 'sem-loja'].join('-');
    const context = await browser.newContext({
      viewport: { width, height }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo',
      deviceScaleFactor: Number(process.env.BRISA_LAYOUT_SCALE ?? 1),
    });
    try {
      await context.addInitScript((preferences) => {
        localStorage.setItem('brisa:preferences', JSON.stringify({ calendar: '1962', onboardingComplete: true, ...preferences.brisa }));
        localStorage.setItem('custodia:breviario:prefs', JSON.stringify({ mode: 'pt', fontScale: preferences.fontScale }));
      }, { brisa: { appearance, rosaryGroups, reduceMotion }, fontScale });
      if (store) await context.addInitScript(installStore);
      let injected = 0;
      await context.route((url) => url.pathname.endsWith('/entry.bundle'), async (route) => {
        const response = await route.fetch();
        const headers = response.headers();
        delete headers['content-encoding'];
        delete headers['content-length'];
        const body = (await response.text()).replace(/function useRosaryIntentionsStore\(\w*\)\s*\{/, (start) => {
          injected++;
          return start + ' return globalThis.brisaTestIntentions ?? null;';
        });
        await route.fulfill({ response, headers, body });
      });
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      const button = (name) => page.getByRole('button', { name, exact: typeof name === 'string' });
      const shown = (text) => page.getByText(text, { exact: true }).filter({ visible: true });
      const capture = async (name) => {
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + ' excede a largura em ' + size);
        if (screenshots) await page.screenshot({ path: join(screenshots, size + '-' + name + '.png') });
      };
      const inside = async (item, name) => {
        const box = await item.boundingBox();
        assert.ok(box && box.x >= -1 && box.y >= -1 && box.x + box.width <= width + 1 && box.y + box.height <= height + 1,
          name + ' fora da tela em ' + size + ' ' + JSON.stringify(box));
        return box;
      };
      // Nenhuma palavra partida nem texto maior que o próprio espaço.
      const wholeWords = (item) => item.evaluate((node) => {
        const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
        for (let text = walker.nextNode(); text; text = walker.nextNode()) {
          const own = text.parentElement.getBoundingClientRect();
          for (const match of text.data.matchAll(/\p{L}+/gu)) {
            const range = document.createRange();
            range.setStart(text, match.index);
            range.setEnd(text, match.index + match[0].length);
            const lines = new Set([...range.getClientRects()].map(({ y }) => Math.round(y)));
            const box = range.getBoundingClientRect();
            if (lines.size > 1 || box.right > own.right + 1 || box.left < own.left - 1) return match[0];
          }
        }
        return null;
      });

      const open = async () => {
        await page.goto(new URL('/breviario', origin).href, { timeout: 180000 });
        await page.getByRole('heading', { name: 'Horas do dia', exact: true }).waitFor({ timeout: 60000 });
        await page.waitForFunction(() => document.fonts.status === 'loaded');
        if (!(await page.getByRole('tab', { name: 'Terço', exact: true }).count())) await button('Voltar').click();
        await page.getByRole('tab', { name: 'Terço', exact: true }).click();
        await page.getByRole('heading', { name: 'Mistérios', exact: true }).waitFor();
      };
      await open();
      assert.equal(injected, 1, 'O armazenamento fictício precisa entrar só na prévia de teste.');

      const keys = Object.keys(labels).filter((key) => rosaryGroups === 4 || key !== 'luminous');
      const complete = button(/^Rezar o Rosário/);
      for (const card of [...keys.map((key) => button(new RegExp('^' + labels[key]))), complete]) {
        assert.equal(await wholeWords(card), null, size);
      }
      const last = await inside(complete, 'Rezar o Rosário');
      assert.ok(height - (last.y + last.height) < 24, 'Sobra no fim do menu do Terço em ' + size);
      await capture('menu');

      await button('Intenções').click();
      const save = button('Salvar');
      await save.waitFor();
      assert.equal(await button(/Cofre|Próximo|Anterior/).count(), 0);
      const sets = keys.map((key) => button(labels[key]));
      const boxes = [];
      for (const set of sets) {
        assert.equal(await set.count(), 1);
        boxes.push(await inside(set, 'Grupo'));
        assert.equal(await wholeWords(set), null, size);
      }
      assert.equal(new Set(boxes.map((box) => Math.round(box.width))).size, 1);
      if (keys.length === 4) assert.ok([1, 2].includes(new Set(boxes.map((box) => Math.round(box.y))).size));
      await inside(save, 'Salvar');
      const fields = page.getByRole('textbox');
      assert.equal(await fields.count(), 5);
      const field = (number) => page.getByRole('textbox', { name: new RegExp('Intenção do ' + number + 'º mistério') });

      if (store) {
        await sets[0].click();
        assert.equal(await sets[0].getAttribute('aria-pressed'), 'true');
        assert.equal(await page.locator('[aria-pressed="true"]').count(), 1);
        await shown('1º mistério — Anunciação a Maria').waitFor();
        await save.click();
        await shown('Intenções salvas').waitFor();
        assert.equal(await page.evaluate(() => globalThis.brisaTestIntentions.saves.length), 0, 'Nada mudou, nada é gravado');
        await field(1).fill('Pela minha família');
        await field(5).scrollIntoViewIfNeeded();
        await field(5).fill('Em ação de graças');
        await sets.at(-1).click();
        await shown('1º mistério — Ressurreição de Jesus').waitFor();
        assert.equal(await field(1).inputValue(), '');
        await field(1).fill('Pelos falecidos');
        await sets[0].click();
        assert.equal(await field(1).inputValue(), 'Pela minha família', 'Trocar de grupo perdeu o texto');
        await shown('Há alterações que ainda não foram salvas.').waitFor();
        await page.evaluate(() => { globalThis.brisaTestIntentions.fail = true; });
        await save.click();
        await shown('Não foi possível salvar. O texto continua na tela.').waitFor();
        await page.evaluate(() => { globalThis.brisaTestIntentions.fail = false; });
        await save.click();
        await shown('Intenções salvas').waitFor();
        assert.deepEqual(await page.evaluate(() => globalThis.brisaTestIntentions.saves), [{
          joyful: ['Pela minha família', '', '', '', 'Em ação de graças'],
          glorious: ['Pelos falecidos', '', '', '', ''],
        }]);
        await inside(save, 'Salvar');
        await capture('intencoes');

        await open();
        await button('Intenções').click();
        await sets[0].click();
        await page.waitForFunction(() => document.querySelector('textarea')?.value === 'Pela minha família');
        await field(1).fill('');
        await save.click();
        await shown('Intenções salvas').waitFor();
        assert.deepEqual(await page.evaluate(() => globalThis.brisaTestIntentions.saves), [
          { joyful: ['', '', '', '', 'Em ação de graças'] },
        ], 'Apagar o texto limpa a intenção');
      } else {
        await shown('As intenções não podem ser guardadas neste aparelho.').waitFor();
        await sets[1].click();
        assert.equal(await sets[1].getAttribute('aria-pressed'), 'true');
        assert.equal(await fields.first().isEditable(), false);
        assert.equal(await save.isDisabled(), true);
        await capture('intencoes');
      }
      await button('Voltar').click();
      await page.getByRole('heading', { name: 'Mistérios', exact: true }).waitFor();

      await complete.click();
      await button('Rezar o Credo').click();
      await button('Primeiro mistério').click();
      const total = keys.length * 5;
      for (let number = 1; number <= total; number++) {
        await shown(number + 'º mistério de ' + total).waitFor();
        const image = page.getByRole('img', { name: /^Cena: / });
        const handle = await image.elementHandle();
        await page.waitForFunction((node) => node.complete && node.naturalWidth > 0, handle);
        const scene = await handle.evaluate((node) => {
          const box = (element) => { const { x, y, width, height } = element.getBoundingClientRect(); return { x, y, width, height }; };
          const frames = [];
          for (let parent = node.parentElement; parent && parent.dataset.testid !== 'brisa-rosary-body'; parent = parent.parentElement) {
            const style = getComputedStyle(parent);
            const bordered = ['Top', 'Right', 'Bottom', 'Left'].some((side) => parseFloat(style['border' + side + 'Width']) > 0);
            if (bordered || style.backgroundColor !== 'rgba(0, 0, 0, 0)') {
              frames.push({ ...box(parent), radius: parseFloat(style.borderTopLeftRadius), overflow: style.overflow });
            }
          }
          return { frames, image: box(node), source: node.currentSrc, ratio: node.naturalWidth / node.naturalHeight };
        });
        assert.equal(scene.frames.length, 1, 'Moldura única na cena ' + number + ' em ' + size);
        const [frame] = scene.frames;
        for (const side of ['x', 'y', 'width', 'height']) {
          assert.ok(Math.abs(frame[side] - scene.image[side]) <= 1, 'A cena ' + number + ' não preenche a moldura em ' + size);
        }
        assert.ok(frame.radius > 0 && frame.overflow === 'hidden');
        assert.ok(Math.abs(frame.width / scene.ratio - frame.height) <= 1, 'Cena ' + number + ' cortada ou com sobra em ' + size);
        assert.match(decodeURIComponent(scene.source), reduceMotion ? /-static\.png/ : /\.webp/);
        if (number === 1 || number === total - 3) await capture('cena-' + number);
        await inside(button('Próximo'), 'Próximo');
        if (number < total) await button('Próximo').click();
      }
      assert.deepEqual(errors, []);
      console.log('OK: ' + size + ' · menu, intenções e ' + total + ' cenas com moldura única.');
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
