import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const origin = new URL(process.env.BRISA_WEB_ORIGIN ?? 'http://127.0.0.1:8208');
assert.ok(origin.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(origin.hostname));
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.BRISA_PLAYWRIGHT ?? 'playwright-core');
const browser = await chromium.launch({
  executablePath: process.env.BRISA_CHROME, headless: true,
  proxy: { server: 'http://127.0.0.1:9', bypass: 'localhost,127.0.0.1' },
});
const screenshots = process.env.BRISA_LAYOUT_SCREENSHOTS;
if (screenshots) mkdirSync(screenshots, { recursive: true });

const sizes = [
  { width: 320, height: 568, appearance: 'dark', fontScale: 1, zoom: 1 },
  { width: 360, height: 600, appearance: 'dark', fontScale: 1, zoom: 1 },
  { width: 360, height: 550, appearance: 'paper', fontScale: 22 / 17, zoom: 1.15 },
  { width: 320, height: 525, appearance: 'paper', fontScale: 22 / 17, zoom: 1.15 },
];
const fonts = ['Lora', 'LoraSemiBold', 'Almendra', 'PlusJakartaSans', 'PlusJakartaSansSemiBold', 'PlusJakartaSansBold'];

try {
  for (const { width, height, appearance, fontScale, zoom } of sizes) {
    const context = await browser.newContext({
      viewport: { width, height }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', reducedMotion: 'reduce',
    });
    try {
      await context.addInitScript(({ appearance, fontScale }) => {
        localStorage.setItem('brisa:preferences', JSON.stringify({ appearance, calendar: '1962',
          rosaryGroups: 4, onboardingComplete: true, reduceMotion: true }));
        localStorage.setItem('custodia:breviario:prefs', JSON.stringify({ mode: 'pt', fontScale }));
      }, { appearance, fontScale });
      const page = await context.newPage();
      const size = width + 'x' + height + '-' + appearance;
      const button = (name) => page.getByRole('button', { name, exact: typeof name === 'string' });
      const heading = (name) => page.getByRole('heading', { name, exact: true });
      const tab = (name) => page.getByRole('tab', { name, exact: true });
      const back = async () => {
        assert.equal(await button('Voltar').count(), 1, size + ' ' + page.url());
        await button('Voltar').click();
      };
      const capture = async (name) => {
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1),
          name + ' excede a largura em ' + size);
        if (screenshots) await page.screenshot({ path: join(screenshots, size + '-' + name + '.png'), animations: 'disabled' });
      };
      const oneHeader = async (title) => {
        await heading(title).waitFor();
        assert.equal(await heading(title).count(), 1);
        assert.equal(await page.getByTestId('brisa-screen-header').filter({ visible: true }).count(), 1);
        assert.equal(await button('Voltar').count(), 1);
        assert.ok((await heading(title).boundingBox()).y < 80);
      };
      const inside = async (item) => {
        const bounds = await item.boundingBox();
        assert.ok(bounds && bounds.x >= -1 && bounds.y >= -1 && bounds.x + bounds.width <= width + 1 &&
          bounds.y + bounds.height <= height + 1, item + ' sai da área visível em ' + size);
        return bounds;
      };
      const lineCount = (item, label) => item.getByText(label, { exact: true }).evaluate((node) => {
        const range = document.createRange();
        range.selectNodeContents(node);
        return new Set([...range.getClientRects()].map(({ y }) => Math.round(y))).size;
      });
      const assertScroll = async (name) => {
        const pane = page.getByTestId(name);
        await pane.waitFor();
        await pane.evaluate((node) => { node.scrollTop = 0; });
        const result = await pane.evaluate((node) => {
          const client = node.clientHeight;
          node.scrollTop = 120;
          return { scrolled: node.scrollTop, client, scrollHeight: node.scrollHeight };
        });
        assert.ok(result.scrolled > 0 && result.client > 40, name + ' sem rolagem útil ' + JSON.stringify(result));
        await pane.evaluate((node) => { node.scrollTop = 0; });
      };

      const hourCardsFit = async (where) => {
        const names = page.getByTestId('brisa-hour-name');
        await names.first().waitFor();
        const cards = await names.evaluateAll((nodes) => nodes.map((node) => {
          const card = node.closest('[role="button"]');
          const oneLine = (item) => {
            const range = document.createRange();
            range.selectNodeContents(item);
            return new Set([...range.getClientRects()].map(({ y }) => Math.round(y))).size === 1 &&
              item.scrollWidth <= item.clientWidth;
          };
          const { left, right, top, bottom } = card.getBoundingClientRect();
          return {
            name: node.textContent, left, right, top, bottom,
            fits: oneLine(node) && oneLine(card.querySelector('[data-testid="brisa-hour-sub"]')),
            clipped: card.scrollWidth > card.clientWidth || card.scrollHeight > card.clientHeight,
          };
        }));
        assert.deepEqual(cards.map(({ name }) => name),
          ['Matinas', 'Laudes', 'Prima', 'Terça', 'Sexta', 'Noa', 'Vésperas', 'Completas']);
        for (const card of cards) {
          assert.ok(card.fits && !card.clipped, 'Cartão de ' + card.name + ' quebrado em ' + where);
          assert.ok(cards.every((other) => other === card || other.left >= card.right || other.right <= card.left ||
            other.top >= card.bottom || other.bottom <= card.top), 'Cartão de ' + card.name + ' sobreposto em ' + where);
        }
        assert.ok(new Set(cards.map(({ left }) => Math.round(left))).size <= 2, 'Mais de duas colunas em ' + where);
      };

      await page.clock.install({ time: new Date('2026-12-18T00:10:00Z') });
      await page.goto(new URL('/breviario', origin).href, { timeout: 90000 });
      await heading('Horas do dia').waitFor({ timeout: 45000 });
      await page.waitForFunction(() => document.fonts.status === 'loaded');
      await page.evaluate((level) => { document.documentElement.style.zoom = String(level); }, zoom);
      if (!(await tab('Início').count())) await back();
      await tab('Início').waitFor();
      const mark = page.getByTestId('brisa-wordmark');
      await mark.waitFor();
      const name = await mark.evaluate((node) => {
        const range = document.createRange();
        range.setStart(node.firstChild, 4);
        range.setEnd(node.firstChild, 5);
        const last = range.getBoundingClientRect();
        const own = node.getBoundingClientRect();
        return { label: node.textContent, lastWidth: last.width, lastEnd: last.right, right: own.right };
      });
      assert.equal(name.label, 'Brisa');
      assert.ok(name.lastWidth > 3 && name.lastEnd <= name.right + 0.5);
      assert.ok(name.lastEnd < (await inside(button('Ajustes'))).x);
      const unavailableFonts = await page.evaluate(async (families) => {
        await Promise.all(families.map((family) => document.fonts.load('18px "' + family + '"', 'çÇãõéê')));
        const declared = [...document.fonts].map(font => font.family.replaceAll(/["']/g, ''));
        return families.filter(family => !declared.includes(family) || !document.fonts.check('18px "' + family + '"', 'çÇãõéê'));
      }, fonts);
      assert.deepEqual(unavailableFonts, []);
      for (const tabItem of await page.getByRole('tab').all()) {
        assert.ok(await tabItem.getByTestId('brisa-tab-label').evaluate((node) => {
          const range = document.createRange();
          range.selectNodeContents(node);
          return range.getBoundingClientRect().width <= node.getBoundingClientRect().width + 1;
        }), 'Rótulo cortado em ' + size + ' ' + await tabItem.getAttribute('aria-label'));
      }
      await capture('inicio');

      await tab('Exame').click();
      await oneHeader('Exame');
      const examTitle = page.getByText('Exame diário', { exact: true });
      await examTitle.waitFor();
      const gap = (await examTitle.boundingBox()).y - (await page.getByTestId('brisa-screen-header').boundingBox()).y;
      assert.ok(gap < 130, 'Vão no Exame: ' + gap);
      const primary = [];
      for (const name of ['Exame diário', 'Exame para a confissão']) {
        // Com fonte Extra em tela baixa, os dois ficam um sob o outro e o segundo aparece ao rolar.
        if (fontScale > 1) await button(name).scrollIntoViewIfNeeded();
        primary.push(await inside(button(name)));
      }
      const difference = JSON.stringify(primary) + ' em ' + size;
      assert.ok(Math.abs(primary[0].width - primary[1].width) <= 1, 'Exames principais com larguras diferentes: ' + difference);
      assert.ok(Math.abs(primary[0].height - primary[1].height) <= 1, 'Exames principais com alturas diferentes: ' + difference);
      for (const name of ['Mandamentos', 'Pecados capitais', 'Estado de vida', 'Guia espiritual']) {
        await button(name).scrollIntoViewIfNeeded();
        const card = await inside(button(name));
        assert.ok(card.height >= 48 && card.width * card.height < primary[0].width * primary[0].height,
          name + ' fora do tamanho esperado em ' + size + ' ' + JSON.stringify(card));
      }
      for (const label of ['Exame diário', 'Exame para a confissão', 'Mandamentos', 'Pecados capitais', 'Estado de vida', 'Guia espiritual']) {
        assert.ok(await page.getByTestId('brisa-exam-menu').getByText(label, { exact: true }).evaluate((node) => {
          const text = node.firstChild;
          let start = 0;
          return node.scrollWidth <= node.clientWidth + 1 && text.data.split(' ').every((word) => {
            const range = document.createRange();
            range.setStart(text, start);
            range.setEnd(text, start + word.length);
            start += word.length + 1;
            return range.getClientRects().length === 1;
          });
        }), label + ' cortado em ' + size);
      }
      await page.getByTestId('brisa-exam-menu').evaluate((node) => { node.scrollTop = 0; });
      await capture('exame');
      await back();
      await tab('Início').waitFor();

      await button('Iniciar exame de hoje').click();
      await oneHeader('Exame diário');
      const start = button('Começar');
      await inside(start);
      assert.equal(await lineCount(start, 'Começar'), 1);
      assert.ok(await page.getByText(/humildade para reconhecer minhas faltas/).count());
      if (fontScale > 1) await assertScroll('brisa-exam-body');
      await capture('oracao-inicial');
      await back();
      await tab('Início').waitFor();
      await button('Preparar confissão').click();
      await oneHeader('Preparar confissão');
      await button('Registrar confissão').scrollIntoViewIfNeeded();
      await inside(button('Registrar confissão'));
      await capture('confissao');
      await back();

      await tab('Breviário').click();
      await oneHeader('Horas do dia');
      await assertScroll('brisa-hours-body');
      await hourCardsFit(size);
      await inside(page.getByTestId('brisa-hours-tools'));
      await capture('horas');
      await page.evaluate(() => { document.documentElement.style.zoom = '1'; });
      for (const [w, h] of [[320, 640], [360, 800], [393, 852], [412, 900]]) {
        await page.setViewportSize({ width: w, height: h });
        await page.waitForFunction((expected) => document.querySelector('[data-testid="brisa-hours-tools"]')
          .getBoundingClientRect().width === expected, w);
        await hourCardsFit(w + 'x' + h + '-' + appearance + ' escala ' + fontScale.toFixed(2));
      }
      await page.setViewportSize({ width, height });
      await page.evaluate((level) => { document.documentElement.style.zoom = String(level); }, zoom);
      await button(/^Completas/).click();
      await oneHeader('Completas');
      await assertScroll('brisa-office-body');
      const text = await page.getByTestId('brisa-office-body').innerText();
      assert.match(text, /[çÇ]/);
      assert.match(text, /[ãõéê]/i);
      assert.doesNotMatch(text, /[\uFFFD]|OraÃ§|SÃ£o/);
      await capture('oficio');
      await back();
      await oneHeader('Horas do dia');
      await back();

      await tab('Liturgia').click();
      await oneHeader('Liturgia Diária');
      await assertScroll('brisa-liturgy-body');
      await capture('liturgia');
      await back();
      await tab('Terço').click();
      await oneHeader('Terço');
      await button(/^Mistérios Gloriosos/).click();
      await oneHeader('Terço');
      await button('Rezar o Credo').click();
      await button('Primeiro mistério').click();
      await button('Próximo').click();
      await heading('Ascensão de Jesus ao Céu').waitFor();
      await inside(button('Próximo'));
      await capture('ascensao');
      await back();
      await heading('Ressurreição de Jesus').waitFor();
      console.log('OK: ' + size + ' · escala ' + fontScale.toFixed(2) + ' · marca, cabeçalhos, rolagem, volta e fontes.');
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
