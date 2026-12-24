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
  version: 1, profile: { vocation: null, hasChildren: true }, entries: [{
    id: 'test-previous-exam', date: '2026-12-16', mode: 'daily', purpose: 'Propósito fictício anterior',
    sections: [{ sourceId: 'commandment_1', marks: ['c1_sem_tempo'], note: 'Nota fictícia anterior', forConfession: true }],
  }],
};
const oldIntentions = JSON.stringify({
  joyful: ['Intenção de teste antiga', '', '', '', ''], luminous: ['', '', '', '', ''], sorrowful: ['', '', '', '', ''], glorious: ['', '', '', '', ''],
});

try {
  const context = await browser.newContext({ viewport: { width: 320, height: 640 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
  await context.addInitScript('globalThis.brisaTestVault = (' + createExamFixtureStorage.toString() + ')(' + JSON.stringify(seed) +
    ', ' + JSON.stringify({ intentions: oldIntentions, persistKey: 'brisa:test-disk' }) + ');');
  let injected = 0;
  // A substituição existe somente na resposta recebida pelo navegador descartável.
  await context.route((url) => url.pathname.endsWith('/entry.bundle'), async (route) => {
    const response = await route.fetch();
    const headers = response.headers();
    delete headers['content-encoding'];
    delete headers['content-length'];
    const source = (await response.text()).replace(/(new [\w.$]+VaultOperations\()(?:null|adapter|storage)(,\s*\{\s*foreground:\s*false)/g,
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

  const deposits = async () => Object.values((await fixture()).deposits).map(({ payload }) => JSON.parse(payload));
  const setVisibility = (state) => page.evaluate((value) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => value });
    document.dispatchEvent(new Event('visibilitychange'));
  }, state);
  const preferences = () => page.evaluate(() => JSON.parse(localStorage.getItem('brisa:preferences')));

  // Uma resposta dada agora prevalece sobre o perfil antigo, que ainda está dentro do Cofre.
  await tap('Ajustes');
  await tap(/Estilo de vida/);
  const consecrated = page.getByRole('radio', { name: 'Sacerdote ou consagrado(a)', exact: true });
  await consecrated.click();
  await page.waitForFunction((el) => el.getAttribute('aria-checked') === 'true', await consecrated.elementHandle());
  await back();
  await back();
  assert.deepEqual((await preferences()).examProfile, { vocation: 'consecrated', hasChildren: false });
  assert.equal((await fixture()).prompts, 0);
  console.log('OK: estilo de vida editável sem desbloqueio');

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
  assert.equal((await fixture()).prompts, 0);
  await back();
  await back();
  console.log('OK: intenções fictícias criadas, editadas e recuperadas por mistério');

  // Exame para a confissão interrompido: bloqueia, volta à mesma etapa e o processo é encerrado sem aviso.
  await tap('Preparar confissão');
  await tap('Iniciar exame para a confissão');
  await tap('Começar');
  await tap('Continuar');
  await heading('1º Mandamento').waitFor();
  await tap('Próximo mandamento');
  await heading('2º Mandamento').waitFor();
  assert.equal(await page.getByRole('checkbox', { name: 'Levar esta seção para a confissão' }).count(), 0);
  await page.getByRole('textbox', { name: 'Anotação opcional' }).fill('Nota fictícia interrompida');
  await setVisibility('hidden');
  await page.waitForFunction(() => Object.keys(globalThis.brisaTestVault.inspect().deposits).length === 1);
  await setVisibility('visible');
  await heading('2º Mandamento').waitFor();
  assert.equal(await page.getByRole('textbox', { name: 'Anotação opcional' }).inputValue(), 'Nota fictícia interrompida');
  let [saved] = await deposits();
  assert.equal(saved.entry.unfinished, true);
  assert.equal(saved.entry.sections[0].note, 'Nota fictícia interrompida');
  assert.equal((await fixture()).prompts, 0);
  assert.equal((await fixture()).protectedScreen, true);
  await page.goto(new URL('/breviario', origin).href, { timeout: 90000 });
  await button('Voltar').click({ timeout: 60000 });
  await button('Iniciar exame de hoje').waitFor();
  assert.equal((await deposits()).length, 1);
  console.log('OK: exame interrompido continua guardado com o Cofre bloqueado');

  await tap('Iniciar exame de hoje');
  await tap('Começar');
  assert.equal(await shown('Propósito fictício anterior').count(), 0);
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
  await tap('Próximo mandamento');
  await page.getByRole('textbox', { name: 'Anotação opcional' }).fill('Nota fictícia só para o Cofre');
  await page.getByRole('checkbox', { name: 'Levar esta seção para a confissão' }).click();
  for (let step = 2; step < 10; step++) await tap('Próximo mandamento');
  await tap('Omissões');
  await tap('Raízes');
  await tap(/Preguiça/);
  await shown('Faltas relacionadas').waitFor();
  await tap('Ato de contrição');
  await page.getByRole('textbox', { name: 'Propósito opcional' }).fill('Propósito novo fictício');
  // Uma falha do aparelho aparece na tela e não descarta o que foi marcado.
  await page.evaluate(() => globalThis.brisaTestVault.update({ failDeposits: true }));
  await tap('Concluir exame');
  await shown(/^Não foi possível guardar o exame/).waitFor();
  await button('Sair mesmo assim').waitFor();
  await page.evaluate(() => globalThis.brisaTestVault.update({ failDeposits: false }));
  await tap('Concluir exame');
  await heading('Exame concluído').waitFor();
  await tap('Voltar ao início');
  await button('Rever exame de hoje. Exame concluído.').waitFor();
  saved = (await deposits()).find(({ entry }) => entry.mode === 'daily');
  assert.equal(saved.entry.purpose, 'Propósito novo fictício');
  assert.equal(saved.entry.unfinished, undefined);
  assert.equal((await fixture()).prompts, 0);
  console.log('OK: marcações, notas e conclusão sem nenhum desbloqueio');

  // Exame pelas Completas: sem ato de contrição, volta direto ao Confiteor e também fica guardado.
  await page.getByRole('tab', { name: 'Breviário', exact: true }).click();
  await tap(/^Completas/);
  await heading('Confiteor').waitFor({ timeout: 22000 });
  await tap('Iniciar exame');
  await heading('1º Mandamento').waitFor();
  await page.getByRole('textbox', { name: 'Anotação opcional' }).fill('Nota fictícia das Completas');
  for (let step = 1; step < 10; step++) await tap('Próximo mandamento');
  await tap('Omissões');
  await tap('Raízes');
  await tap('Concluir exame');
  await heading('Confiteor').waitFor({ timeout: 22000 });
  assert.equal(new URL(page.url()).searchParams.get('retomar'), 'confiteor');
  assert.equal((await deposits()).some(({ entry }) => entry.sections[0]?.note === 'Nota fictícia das Completas' && !entry.unfinished), true);
  await back();
  await back();
  console.log('OK: exame das Completas guardado, com retorno direto ao Confiteor');

  await tap('Preparar confissão');
  await tap('Anotações para a confissão');
  await shown('Nota fictícia compartilhada').waitFor();
  assert.equal((await fixture()).prompts, 1, 'Uma senha ao entrar para ler');
  for (const note of ['Nota fictícia anterior', 'Nota fictícia interrompida', 'Nota fictícia das Completas']) await shown(note).waitFor();
  await shown(/Deixei de reservar um tempo real para Deus\? · 2 dias/).waitFor();
  assert.equal(await shown('Nota fictícia só para o Cofre').count(), 0);
  await tap('Ver as outras anotações do período');
  await shown('Nota fictícia só para o Cofre').waitFor();
  assert.equal((await deposits()).length, 0);
  assert.equal(JSON.parse((await fixture()).payload).entries.length, 4);
  assert.deepEqual((await preferences()).examProfile, { vocation: 'consecrated', hasChildren: false });
  const rescued = await page.evaluate(() => JSON.parse(globalThis.brisaTestVault.inspectIntentions()));
  assert.equal(rescued.joyful[0], 'Intenção de teste editada');
  await tap('Bloquear anotações');
  assert.equal(await shown('Nota fictícia compartilhada').count(), 0);
  assert.equal((await fixture()).prompts, 1, 'Bloquear não reabre a senha sozinho');
  await tap('Ver anotações');
  await shown('Nota fictícia compartilhada').waitFor();
  await back();

  await tap('Registrar confissão');
  await button('Registrar confissão').click();
  await button('Confirmar e apagar as anotações').waitFor();
  assert.equal((await fixture()).prompts, 2, 'A sessão aberta serve para registrar');
  assert.equal((await fixture()).phase, 'open');
  await tap('Confirmar e apagar as anotações');
  await heading('Confissão registrada').waitFor();
  await tap('Voltar à preparação');
  await back();
  assert.equal((await fixture()).payload, null);
  assert.equal((await fixture()).phase, 'retired');
  assert.match(await page.evaluate(() => globalThis.brisaTestVault.inspectIntentions()), /Intenção de teste editada/);

  // Aparelho recém-atualizado da 2.0.2, sem nenhuma resposta nova: o primeiro desbloqueio traz tudo.
  await page.evaluate(([journal, intentions]) => {
    const { examProfile, ...rest } = JSON.parse(localStorage.getItem('brisa:preferences'));
    localStorage.setItem('brisa:preferences', JSON.stringify(rest));
    globalThis.brisaTestVault.update({ phase: 'open', payload: journal, legacyIntentions: intentions, openIntentions: null });
  }, [JSON.stringify(seed), oldIntentions]);
  await page.goto(new URL('/breviario', origin).href, { timeout: 90000 });
  await button('Voltar').click({ timeout: 60000 });
  await tap('Cofre privado');
  await shown('Nota fictícia anterior').waitFor();
  assert.deepEqual((await preferences()).examProfile, seed.profile);
  assert.deepEqual(await page.evaluate(() => globalThis.brisaTestVault.inspectIntentions()), oldIntentions);
  assert.equal((await fixture()).legacyIntentions, null);
  await back();
  console.log('OK: anotações, estilo de vida e intenções da 2.0.2 preservados no primeiro desbloqueio');
  assert.deepEqual(external, []);
  assert.deepEqual(errors, []);
  console.log('OK: um desbloqueio para ler, bloqueio, confirmação e descarte do ciclo exclusivamente fictício');
} finally {
  await browser.close();
}
