import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createExamFixtureStorage } from '../vault/exam-fixture.mjs';

const require = createRequire(import.meta.url);
const origin = new URL(process.env.BRISA_WEB_ORIGIN ?? 'http://127.0.0.1:8208');
assert.ok(origin.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(origin.hostname), 'Use o Metro local.');
const { chromium } = require(process.env.BRISA_PLAYWRIGHT ?? 'playwright-core');
const browser = await chromium.launch({
  executablePath: process.env.BRISA_CHROME, headless: true,
  proxy: { server: 'http://127.0.0.1:9', bypass: '127.0.0.1,localhost' },
  args: ['--disable-background-networking'],
});
const seed = {
  version: 1, profile: { vocation: null, hasChildren: false }, entries: [{
    id: 'test-previous-exam', date: '2026-12-16', mode: 'daily', purpose: 'Propósito fictício anterior',
    sections: [{ sourceId: 'commandment_1', marks: ['c1_sem_tempo'], note: 'Nota fictícia anterior', forConfession: true }],
  }],
};

try {
  const context = await browser.newContext({ viewport: { width: 320, height: 640 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
  await context.addInitScript('globalThis.brisaTestVault = (' + createExamFixtureStorage.toString() + ')(' + JSON.stringify(seed) + ');');
  let injected = 0;
  // A substituição existe somente na resposta recebida pelo navegador descartável.
  await context.route((url) => url.pathname.endsWith('/entry.bundle'), async (route) => {
    const response = await route.fetch();
    const headers = response.headers();
    delete headers['content-encoding'];
    delete headers['content-length'];
    const source = (await response.text()).replace(/(new [\w.$]+VaultOperations\()(?:null|adapter|storage)(,\s*\{\s*foreground:\s*false\s*\})/g,
      (_, before, after) => { injected++; return before + 'globalThis.brisaTestVault' + after; });
    await route.fulfill({ response, headers, body: source });
  });
  const page = await context.newPage();
  await page.clock.install({ time: new Date('2026-12-18T00:10:00Z') });
  page.setDefaultTimeout(10000);
  const external = [];
  const errors = [];
  page.on('request', (request) => {
    const url = request.url();
    if (!url.startsWith(origin.origin + '/') && !url.startsWith('blob:' + origin.origin + '/')) external.push(url);
  });
  page.on('pageerror', (error) => errors.push(error.message));
  const button = (name) => page.getByRole('button', { name, exact: typeof name === 'string' });
  const tap = (name) => button(name).click();
  const shown = (text) => page.getByText(text, { exact: typeof text === 'string' }).filter({ visible: true });
  const heading = (name) => page.getByRole('heading', { name, exact: true });
  const fixture = () => page.evaluate(() => globalThis.brisaTestVault.inspect());
  const back = () => tap('Voltar');

  const response = await page.goto(new URL('/breviario', origin).href, { timeout: 90000 });
  assert.ok(response?.ok());
  await button('Pular para o Início').click({ timeout: 60000 });
  assert.equal(injected, 1, 'O adaptador fictício precisa estar limitado à prévia de teste.');

  await tap('Ajustes');
  await tap(/Estilo de vida/);
  await tap('Abrir Cofre para personalizar');
  await page.getByRole('radio', { name: 'Sacerdote ou consagrado(a)', exact: true }).click();
  await tap('Salvar estilo de vida');
  await shown('Estilo de vida salvo no Cofre.').waitFor();
  await back();
  await back();
  assert.equal(JSON.parse((await fixture()).payload).profile.vocation, 'consecrated');
  console.log('OK: perfil protegido pelo adaptador fictício');

  await page.getByRole('tab', { name: 'Terço', exact: true }).click();
  await tap('Intenções');
  await tap('Mistérios Gozosos');
  const firstIntention = page.getByRole('textbox', { name: /Intenção do 1º mistério/ });
  await firstIntention.fill('Intenção de teste original');
  await page.getByRole('textbox', { name: /Intenção do 2º mistério/ }).fill('Intenção de teste secundária');
  await tap('Salvar');
  await shown('Intenções salvas').waitFor();
  await back();
  await tap('Intenções');
  await tap('Mistérios Gozosos');
  await page.waitForFunction(() => document.querySelector('textarea')?.value !== '');
  assert.equal(await firstIntention.inputValue(), 'Intenção de teste original');
  await firstIntention.fill('Intenção de teste editada');
  await tap('Salvar');
  await shown('Intenções salvas').waitFor();
  const storedIntentions = await page.evaluate(() => globalThis.brisaTestVault.inspectIntentions());
  assert.match(storedIntentions, /Intenção de teste editada/);
  assert.match(storedIntentions, /Intenção de teste secundária/);
  await back();
  await back();
  console.log('OK: intenções fictícias criadas, editadas e recuperadas por mistério');

  await tap('Iniciar exame de hoje');
  await tap('Começar');
  await shown('Propósito fictício anterior').waitFor();
  await page.getByRole('radio', { name: 'Cumpri', exact: true }).click();
  await tap('Continuar');
  await heading('1º Mandamento').waitFor();
  await shown('Fui infiel aos votos, promessas ou compromissos da minha consagração?').waitFor();
  const sin = page.getByRole('checkbox', { name: 'Deixei de reservar um tempo real para Deus?', exact: true });
  await sin.click();
  assert.equal(await sin.getAttribute('aria-checked'), 'true');
  await sin.click();
  assert.equal(await sin.getAttribute('aria-checked'), 'false');
  await sin.click();
  await page.getByRole('textbox', { name: 'Anotação opcional' }).fill('Nota fictícia compartilhada');
  await page.getByRole('checkbox', { name: 'Levar esta seção para a confissão' }).click();
  await tap('Próximo mandamento');
  await page.getByRole('textbox', { name: 'Anotação opcional' }).fill('Nota fictícia só para o Cofre');
  for (let step = 2; step < 10; step++) await tap('Próximo mandamento');
  await tap('Omissões');
  await tap('Raízes');
  await tap(/Preguiça/);
  await shown('Faltas relacionadas').waitFor();
  await tap('Ato de contrição');
  await page.getByRole('textbox', { name: 'Propósito opcional' }).fill('Propósito novo fictício');
  await tap('Concluir exame');
  await heading('Exame concluído').waitFor();
  await tap('Voltar ao início');
  await button('Rever exame de hoje. Exame concluído.').waitFor();
  const journal = JSON.parse((await fixture()).payload);
  assert.equal(journal.entries.length, 2);
  assert.equal(journal.entries[0].review, 'kept');
  assert.equal(journal.entries[1].purpose, 'Propósito novo fictício');
  console.log('OK: marcações, notas, revisão do propósito e conclusão privada');

  await tap('Preparar confissão');
  await tap('Anotações para a confissão');
  await shown('Nota fictícia compartilhada').waitFor();
  await shown(/Deixei de reservar um tempo real para Deus\? · 2 vezes/).waitFor();
  assert.equal(await shown('Nota fictícia só para o Cofre').count(), 0);
  await tap('Bloquear Cofre');
  assert.equal(await shown('Nota fictícia compartilhada').count(), 0);
  await tap('Desbloquear Cofre');
  await shown('Nota fictícia compartilhada').waitFor();
  await back();

  await tap('Registrar confissão');
  await tap('Autenticar no Cofre');
  await button('Confirmar registro e apagar ciclo').waitFor();
  assert.equal((await fixture()).phase, 'open');
  await tap('Confirmar registro e apagar ciclo');
  await heading('Confissão registrada').waitFor();
  await tap('Voltar à preparação');
  await back();
  await button('Iniciar exame de hoje').waitFor();
  assert.equal((await fixture()).payload, null);
  assert.equal((await fixture()).phase, 'discarded');
  assert.equal(await page.evaluate(() => globalThis.brisaTestVault.inspectIntentions()), null);
  assert.deepEqual(external, []);
  assert.deepEqual(errors, []);
  console.log('OK: consulta restrita, bloqueio, confirmação e descarte do ciclo exclusivamente fictício');
} finally {
  await browser.close();
}
