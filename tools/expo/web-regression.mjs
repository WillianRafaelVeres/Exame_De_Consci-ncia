import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const origin = new URL(process.env.BRISA_WEB_ORIGIN ?? 'http://127.0.0.1:8208');
assert.ok(origin.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(origin.hostname), 'Use o Metro local.');
const entry = new URL(process.env.BRISA_WEB_ENTRY ?? '/breviario', origin);
assert.equal(entry.origin, origin.origin, 'A entrada precisa usar o mesmo Metro.');

const { chromium } = require(process.env.BRISA_PLAYWRIGHT ?? 'playwright-core');
const browser = await chromium.launch({
  executablePath: process.env.BRISA_CHROME,
  headless: true,
  proxy: { server: 'http://127.0.0.1:9', bypass: '127.0.0.1,localhost' },
  args: ['--disable-background-networking'],
});

const groups = {
  joyful: {
    label: 'Mistérios Gozosos',
    scenes: [
      { file: '01-gozoso-anunciacao-a-maria', title: 'Anunciação a Maria' },
      { file: '02-gozoso-visitacao-a-santa-isabel', title: 'Visitação de Nossa Senhora a Santa Isabel' },
      { file: '03-gozoso-nascimento-de-jesus', title: 'Nascimento de Jesus' },
      { file: '04-gozoso-apresentacao-de-jesus-no-templo', title: 'Apresentação do Menino Jesus no Templo' },
      { file: '05-gozoso-encontro-de-jesus-no-templo', title: 'Perda e encontro do Menino Jesus no Templo' },
    ],
  },
  luminous: {
    label: 'Mistérios Luminosos',
    scenes: [
      { file: '01-luminoso-batismo-de-jesus-no-jordao', title: 'Batismo de Jesus no rio Jordão' },
      { file: '02-luminoso-bodas-de-cana', title: 'Autorrevelação de Jesus nas Bodas de Caná' },
      { file: '03-luminoso-anuncio-do-reino', title: 'Anúncio do Reino de Deus e convite à conversão' },
      { file: '04-luminoso-transfiguracao', title: 'Transfiguração de Jesus' },
      { file: '05-luminoso-instituicao-da-eucaristia', title: 'Instituição da Eucaristia' },
    ],
  },
  glorious: {
    label: 'Mistérios Gloriosos',
    scenes: [
      { file: '01-glorioso-ressurreicao-de-jesus', title: 'Ressurreição de Jesus' },
      { file: '02-glorioso-ascensao-de-jesus', title: 'Ascensão de Jesus ao Céu' },
      { file: '03-glorioso-vinda-do-espirito-santo', title: 'Vinda do Espírito Santo' },
      { file: '04-glorioso-assuncao-de-maria', title: 'Assunção de Maria' },
      { file: '05-glorioso-coroacao-de-maria', title: 'Coroação de Maria no Céu' },
    ],
  },
  sorrowful: {
    label: 'Mistérios Dolorosos',
    scenes: [
      { file: '01-agonia-no-horto', title: 'Agonia de Jesus no Horto' },
      { file: '02-flagelacao-de-jesus', title: 'Flagelação de Jesus' },
      { file: '03-coroacao-de-espinhos', title: 'Coroação de espinhos' },
      { file: '04-jesus-carrega-a-cruz', title: 'Jesus carregando a cruz' },
      { file: '05-crucificacao', title: 'Crucifixão e morte de Jesus' },
    ],
  },
};
const homeTabs = ['Início', 'Exame', 'Terço', 'Orações', 'Breviário', 'Liturgia'];
const fullRosary = ['joyful', 'luminous', 'sorrowful', 'glorious'];
const traditionalRosary = ['joyful', 'sorrowful', 'glorious'];
const privateFixtures = {
  'custodia:sins': '[{"text":"FIXTURE-PRIVADA-BRISA"}]',
  'custodia:exams': '{"2026-12-17":{"notes":"FIXTURE-PRIVADA-BRISA"}}',
  'custodia:confessions': '[{"date":"2000-01-01"}]',
  'custodia:exam_purposes': '[{"text":"FIXTURE-PRIVADA-BRISA"}]',
  'custodia:rosary_intentions:v1': '{"monday":["FIXTURE-PRIVADA-BRISA"]}',
  'custodia:vaultPinHash': 'FIXTURE-PRIVADA-BRISA',
};
const publicKeys = ['brisa:preferences', 'custodia:breviario:db', 'custodia:breviario:prefs', 'custodia:breviario:rezadas', 'custodia:prayers'];
const viewport = { width: 320, height: 640 };

let activePage;
console.log('Chrome ' + browser.version() + ' · ' + viewport.width + ' × ' + viewport.height);
try {
  const context = await browser.newContext({
    viewport, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', reducedMotion: 'no-preference',
  });
  await context.addInitScript(({ fixtures, publicKeys }) => {
    const storage = Storage.prototype;
    const { getItem, setItem, removeItem, clear, key } = storage;
    if (!sessionStorage.getItem('brisa:test-fixtures')) {
      for (const [name, value] of Object.entries(fixtures)) setItem.call(localStorage, name, value);
      sessionStorage.setItem('brisa:test-fixtures', 'applied');
    }
    const accesses = [];
    const record = (operation, receiver, name) => {
      if (receiver === localStorage && name?.startsWith('custodia:') && !publicKeys.includes(name)) {
        accesses.push(operation);
      }
    };
    storage.getItem = function (name) { record('leitura', this, name); return getItem.call(this, name); };
    storage.setItem = function (name, value) { record('gravação', this, name); return setItem.call(this, name, value); };
    storage.removeItem = function (name) { record('remoção', this, name); return removeItem.call(this, name); };
    storage.key = function (index) { const name = key.call(this, index); record('enumeração', this, name); return name; };
    storage.clear = function () {
      if (this === localStorage) accesses.push('limpeza');
      return clear.call(this);
    };
    window.brisaRegressionAudit = () => ({
      accesses,
      intact: Object.entries(fixtures).every(([name, value]) => getItem.call(localStorage, name) === value),
    });
  }, { fixtures: privateFixtures, publicKeys });

  const page = await context.newPage();
  activePage = page;
  await page.clock.install({ time: new Date('2026-12-18T00:10:00Z') });
  page.setDefaultTimeout(10000);
  const outside = [];
  const errors = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.protocol.startsWith('http') && url.origin !== origin.origin) outside.push(url.origin);
  });
  page.on('pageerror', (error) => errors.push(error.message));

  const named = (role, name) => page.getByRole(role, { name, exact: typeof name === 'string' });
  const button = (name) => named('button', name);
  const heading = (name) => named('heading', name);
  const tab = (name) => named('tab', name);
  const visibleText = (name) => page.getByText(name, { exact: typeof name === 'string' }).filter({ visible: true });
  const tap = (name) => button(name).click();
  const back = () => tap('Voltar');
  const info = (message) => console.log('OK:', message);

  async function insideViewport(locator) {
    await locator.waitFor();
    assert.ok(await locator.evaluate((node) => {
      const { top, bottom, left, right, height } = node.getBoundingClientRect();
      return height > 0 && top >= 0 && bottom <= window.innerHeight + 1 &&
        left >= 0 && right <= window.innerWidth + 1;
    }), 'Controle fora da tela compacta: ' + locator);
  }

  const boot = await page.goto(entry.href, { timeout: 90000 });
  assert.ok(boot?.ok() && await page.evaluate(() => crossOriginIsolated),
    'O documento da prévia precisa dos cabeçalhos de isolamento para o SQLite Web.');
  await button('Pular para o Início').click({ timeout: 60000 });
  await verifyHome('Completas');

  async function verifyHome(hour) {
    await tab('Início').waitFor();
    const names = await page.getByRole('tab').evaluateAll((items) => items.map((element) => element.getAttribute('aria-label')));
    assert.deepEqual(names, homeTabs);
    await insideViewport(button(new RegExp('Breviário.*' + hour)));
    for (const name of ['Ajustes', /exame de hoje/i, 'Preparar confissão', 'Cofre privado']) {
      await insideViewport(button(name));
    }
    for (const name of homeTabs) await insideViewport(tab(name));
  }

  async function openTab(name, title) {
    await tab(name).click();
    await heading(title).waitFor();
    assert.equal(await page.getByRole('tab').count(), 0);
  }

  async function setting(label, choice) {
    await tap(new RegExp(label));
    const option = named('radio', choice);
    await option.click();
    await page.waitForFunction((el) => el.getAttribute('aria-checked') === 'true', await option.elementHandle());
  }

  await tap('Ajustes');
  await heading('Ajustes').waitFor();
  assert.equal(await page.getByRole('tab').count(), 0);
  const sizeControl = button(/^Tamanho do texto/);
  assert.equal(await sizeControl.getAttribute('aria-expanded'), 'false');
  await setting('Tamanho do texto', 'Extra');
  assert.equal(await sizeControl.getAttribute('aria-expanded'), 'true');
  const sample = visibleText('Em silêncio e oração, entrego este momento a Deus.');
  assert.ok(await sample.evaluate((element) => parseFloat(getComputedStyle(element).fontSize) >= 21));
  await back();
  await heading('Ajustes').waitFor();
  await back();
  await verifyHome('Completas');
  info('Primeira abertura, seis destinos no Início, Ajustes e tamanho Extra');

  await tap('Cofre privado');
  await heading('Cofre indisponível').waitFor();
  assert.deepEqual(await page.getByRole('button').allTextContents(), ['Voltar']);
  await setVisibility('hidden');
  await heading('Cofre bloqueado').waitFor();
  await setVisibility('visible');
  await heading('Cofre indisponível').waitFor();
  assert.deepEqual(await page.evaluate(() => window.brisaRegressionAudit()), { accesses: [], intact: true });
  await back();
  await verifyHome('Completas');
  info('Cofre indisponível na prévia, bloqueado ao suspender e chaves fictícias intactas');

  async function finishCommandments(lastAction) {
    for (let index = 1; index <= 10; index++) {
      await heading(index + 'º Mandamento').waitFor();
      await tap(index < 10 ? 'Próximo mandamento' : lastAction);
    }
  }

  const officeEdition = 'Ofício: edição de 1962';
  const currentLabel = 'Romano atual (Brasil)';
  const adventCelebration = 'Quinta-feira da 3ª semana do Advento';
  const legacyLabel = 'Calendário Romano de 1962';
  await openTab('Breviário', 'Horas do dia');
  await visibleText(currentLabel).waitFor();
  await heading(adventCelebration).waitFor();
  await visibleText(officeEdition).waitFor();
  assert.equal(await visibleText(legacyLabel).count(), 0);
  await back();

  async function pickCalendar(option) {
    await tap('Ajustes');
    await setting('Calendário e Rosário', option);
    await back();
    await back();
    await openTab('Breviário', 'Horas do dia');
  }

  await pickCalendar('1962');
  await visibleText(legacyLabel).waitFor();
  await visibleText(officeEdition).waitFor();
  assert.equal(await visibleText(currentLabel).count(), 0);
  await back();
  await pickCalendar('Romano atual (Brasil)');
  await visibleText(currentLabel).waitFor();
  await heading(adventCelebration).waitFor();
  assert.equal(await visibleText(legacyLabel).count(), 0);
  info('Calendários separados, alternância atual → 1962 → atual e Ofício de 1962');

  await visibleText('Agora').waitFor();
  await tap('Próximo dia');
  await visibleText(/18 de dezembro de 2026/).waitFor();
  assert.equal(await visibleText('Agora').count(), 0);
  await tap(/^Completas/);
  await heading('Confiteor').waitFor({ timeout: 22000 });
  await visibleText(officeEdition).waitFor();
  assert.equal(new URL(page.url()).searchParams.get('data'), '2026-12-18');
  await tap('Iniciar exame');
  await finishCommandments('Omissões');
  await tap('Raízes');
  assert.equal(await button('Ato de contrição').count(), 0, 'Nas Completas, o Confiteor substitui o ato de contrição.');
  await tap('Concluir exame');
  const anchor = await heading('Confiteor').elementHandle({ timeout: 22000 });
  await page.waitForFunction((el) => {
    let reader = el.parentElement;
    while (reader && !/auto|scroll/.test(getComputedStyle(reader).overflowY)) reader = reader.parentElement;
    if (!reader) return false;
    const top = el.getBoundingClientRect().top - reader.getBoundingClientRect().top;
    return top >= 0 && top < 24;
  }, anchor);
  assert.equal(new URL(page.url()).searchParams.get('data'), '2026-12-18');
  await back();
  await heading('Horas do dia').waitFor();
  await visibleText(/18 de dezembro de 2026/).waitFor();
  await back();
  await verifyHome('Completas');
  info('Completas → Exame → Confiteor ancorado na data selecionada e retorno ao Início');

  await tap('Preparar confissão');
  await heading('Preparar confissão').waitFor();
  for (const name of ['Iniciar exame para a confissão', 'Guia da confissão', 'Anotações para a confissão', 'Registrar confissão']) {
    await insideViewport(button(name));
  }
  for (const name of ['Anotações para a confissão', 'Registrar confissão']) {
    await tap(name);
    await visibleText(/O Cofre requer Android 11/).waitFor();
    await back();
    await heading('Preparar confissão').waitFor();
  }
  await tap('Iniciar exame para a confissão');
  await heading('Oração inicial').waitFor();
  const prayer = visibleText(/^Em nome do Pai, do Filho e do Espírito Santo/);
  assert.ok(await prayer.evaluate((element) => parseFloat(getComputedStyle(element).fontSize) >= 21));
  await tap('Começar');
  await heading('Gratidão').waitFor();
  await tap('Continuar');
  await finishCommandments('Preceitos da Igreja');
  await heading('Preceitos da Igreja').waitFor();
  await tap('Omissões');
  await heading('Omissões').waitFor();
  await tap('Última confissão');
  await heading('Última confissão').waitFor();
  await tap('Ver orientação');
  await visibleText(/^Conte isso ao padre/).waitFor();
  await tap('Ocultar orientação');
  await tap('Pecados capitais');
  for (const [index, title] of ['Soberba', 'Avareza', 'Luxúria', 'Ira', 'Gula', 'Inveja', 'Preguiça'].entries()) {
    await heading(title).waitFor();
    await tap(index === 6 ? 'Ato de contrição' : 'Próximo');
  }
  await heading('Ato de contrição').waitFor();
  assert.equal(await page.locator('input, textarea, [contenteditable="true"]').count(), 0);
  await tap('Concluir exame');
  await heading('Leitura concluída').waitFor();
  await tap('Voltar à preparação');
  await heading('Preparar confissão').waitFor();
  await back();
  await verifyHome('Completas');
  info('Exame para a confissão em 23 etapas e retorno à preparação, com perfil vazio');

  const partialText = 'Leituras incompletas nesta data. Algumas mostram só a referência.';
  async function verifyLiturgy(today, tomorrow, currentHour, partialTomorrow = false) {
    await openTab('Liturgia', 'Liturgia Diária');
    await visibleText(today).waitFor();
    assert.equal(await visibleText(partialText).count(), 0);
    await tap('Próximo dia');
    await visibleText(tomorrow).waitFor();
    assert.equal(await visibleText(partialText).count(), Number(partialTomorrow));
    await tap(/^Voltar para hoje/);
    await visibleText(today).waitFor();
    await back();
    await verifyHome(currentHour);
  }

  await verifyLiturgy(/17 de dezembro de 2026/, /18 de dezembro de 2026/, 'Completas');
  await openTab('Liturgia', 'Liturgia Diária');
  await visibleText('Mt 1,1-17').waitFor();
  for (let step = 0; step < 3; step++) await tap('Dia anterior');
  await visibleText(/14 de dezembro de 2026/).waitFor();
  await heading('São João da Cruz, presbítero e doutor').waitFor();
  for (const reference of ['Nm 24,2-7.15-17a', 'Sl 24(25),4bc-5ab.6-7bc.8-9', 'Sl 84(85),8', 'Mt 21,23-27']) {
    await visibleText(reference).waitFor();
  }
  await visibleText(/Digitalização do Scriptura/).waitFor();
  assert.equal(await visibleText(partialText).count(), 0);
  await tap('Dia anterior');
  await visibleText(/13 de dezembro de 2026/).waitFor();
  await heading('3º Domingo do Advento').waitFor();
  for (const reference of ['Is 61,1-2a.10-11', 'Lc 1,46-48.49-50.53-54', '1Ts 5,16-24', 'Is 61,1 (Lc 4,18)', 'Jo 1,6-8.19-28']) {
    await visibleText(reference).waitFor();
  }
  assert.equal(await visibleText(partialText).count(), 0);
  await visibleText(/Digitalização do Scriptura/).waitFor();
  assert.equal(await visibleText(/fictícia|texto inventado/i).count(), 0);
  await tap('Dia anterior');
  await visibleText('Gl 4,4-7').waitFor();
  assert.equal(await visibleText(partialText).count(), 0);
  await tap(/^Voltar para hoje/);
  await visibleText(/17 de dezembro de 2026/).waitFor();
  await back();
  await verifyHome('Completas');
  await page.clock.setSystemTime(new Date('2027-03-28T00:10:00Z'));
  await openTab('Liturgia', 'Liturgia Diária');
  await visibleText('Vigília Pascal na Noite Santa').waitFor();
  await heading('3ª leitura do Antigo Testamento (obrigatória)').waitFor();
  await visibleText('Forma breve · Gn 1,1.26-31a').waitFor();
  await visibleText('Mc 16,1-7').waitFor();
  assert.equal(await visibleText(partialText).count(), 0);
  await back();
  await page.clock.setSystemTime(new Date('2027-01-12T15:00:00Z'));
  await openTab('Liturgia', 'Liturgia Diária');
  await visibleText('Mc 1,21b-28').waitFor();
  await visibleText(/Digitalização CC0: Emendatio/).waitFor();
  assert.equal(await visibleText(partialText).count(), 0);
  await back();
  await page.clock.setSystemTime(new Date('2027-11-29T00:10:00Z'));
  await openTab('Liturgia', 'Liturgia Diária');
  await heading('Leituras indisponíveis').waitFor();
  await visibleText('Período do acervo: 29/11/2026 a 27/11/2027.').waitFor();
  await back();
  await page.clock.setSystemTime(new Date('2026-12-18T00:10:00Z'));
  info('Liturgia: piloto, novas referências, Vigília Pascal e limite do acervo');

  async function setVisibility(state) {
    await page.evaluate((value) => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value });
      document.dispatchEvent(new Event('visibilitychange'));
    }, state);
  }

  async function checkMovingImage(image) {
    const box = await image.boundingBox();
    assert.ok(box && box.width > 12 && box.height > 12 && box.height < 150);
    const clip = { x: box.x + 6, y: box.y + 6, width: box.width - 12, height: box.height - 12 };
    const hashes = new Set();
    for (let count = 0; count < 4; count++) {
      hashes.add(createHash('sha256').update(await page.screenshot({ clip })).digest('hex'));
      await new Promise((resolve) => setTimeout(resolve, 190));
    }
    assert.ok(hashes.size > 1, 'Animação da cena do Horto');
  }

  async function rosary(keys, format, { resume = false } = {}) {
    const full = keys.length > 1;
    const total = keys.length * 5;
    await openTab('Terço', 'Mistérios');
    await tap(full ? new RegExp('Rezar o Rosário.*' + total + ' dezenas') : new RegExp(groups[keys[0]].label));
    await heading('Oferecimento').waitFor();
    await tap('Rezar o Credo');
    await heading('Orações iniciais').waitFor();
    await visibleText('3ª Ave-Maria').waitFor();
    await tap('Primeiro mistério');
    let step = 0;
    for (const key of keys) {
      const { label, scenes } = groups[key];
      for (const { file, title } of scenes) {
        step++;
        await visibleText(label).waitFor();
        await heading(title).waitFor();
        await visibleText(step + 'º mistério de ' + total).waitFor();
        const image = named('img', 'Cena: ' + title);
        const handle = await image.elementHandle();
        assert.ok(await button('Próximo').evaluate((element) => element.getBoundingClientRect().bottom <= innerHeight), title);
        await page.waitForFunction((element) => element.complete && element.naturalWidth > 0, handle);
        assert.ok(await image.evaluate((element) => {
          const { width, height } = element.getBoundingClientRect();
          return Math.abs(width * element.naturalHeight / element.naturalWidth - height) <= 1;
        }), 'Cena cortada ou com sobra na moldura: ' + title);
        const url = new URL(await image.evaluate((element) => element.currentSrc));
        assert.equal(url.origin, origin.origin);
        const path = url.searchParams.get('unstable_path') ?? url.pathname;
        const filename = file + (format === 'png' ? '-static.png' : '.webp');
        assert.ok(path.endsWith('/' + filename), path);
        if (!full && step === 1) await checkMovingImage(image);
        if (resume && step === 3) {
          await setVisibility('hidden');
          await setVisibility('visible');
          await heading(title).waitFor();
          await visibleText(step + 'º mistério de ' + total).waitFor();
        }
        await tap('Próximo');
      }
    }
    assert.equal(step, total);
    await heading('Encerramento').waitFor();
    await visibleText(/^Infinitas graças Vos damos.*para mais Vos obrigar/i).waitFor();
    await tap(full ? 'Concluir rosário' : 'Concluir terço');
    await heading(full ? 'Rosário concluído' : 'Terço concluído').waitFor();
    await tap('Voltar ao Terço');
    await heading('Mistérios').waitFor();
    await back();
  }

  await rosary(['sorrowful'], 'webp');
  await rosary(fullRosary, 'webp');
  info('Terço com cinco dezenas e Rosário com vinte, incluindo WebP e movimento na cena do Horto');

  await tap('Ajustes');
  await tap(/Aparência/);
  const reduced = named('switch', 'Reduzir movimento');
  await reduced.click();
  await page.waitForFunction((element) => element.checked || element.getAttribute('aria-checked') === 'true',
    await reduced.elementHandle());
  await back();
  await back();
  await rosary(fullRosary, 'png');
  info('As vinte cenas estáticas foram verificadas em tela compacta');
  await tap('Ajustes');
  await setting('Calendário e Rosário', '3 grupos');
  assert.equal(await named('radio', 'Romano atual (Brasil)').getAttribute('aria-checked'), 'true');
  await back();
  await back();
  await rosary(traditionalRosary, 'png');
  info('Preferência de movimento reduzido e quinze dezenas em PNG, com calendário independente');

  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.waitForLoadState('networkidle');
  await context.setOffline(true);
  await setVisibility('hidden');
  await page.clock.setSystemTime(new Date('2026-12-18T08:20:00Z'));
  await setVisibility('visible');
  await verifyHome('Laudes');
  await button(/Breviário.*Laudes/).click();
  await page.waitForURL((url) => url.pathname === '/breviario/hora');
  assert.equal(new URL(page.url()).searchParams.get('data'), '2026-12-18');
  await visibleText(/Pater noster, qui es in cælis/).first().waitFor({ timeout: 20000 });
  await back();
  await verifyHome('Laudes');
  await verifyLiturgy(/18 de dezembro de 2026/, /19 de dezembro de 2026/, 'Laudes');
  await page.clock.setSystemTime(new Date('2027-02-13T15:00:00Z'));
  await openTab('Liturgia', 'Liturgia Diária');
  await visibleText('Is 58,9b-14').waitFor();
  assert.equal(await visibleText(partialText).count(), 0);
  await visibleText(/Transcrição Emendatio/i).first().waitFor();
  await back();
  await openTab('Orações', 'Orações');
  await tap('Nossa Senhora');
  await heading('Nossa Senhora').waitFor();
  await tap('À vossa proteção');
  await visibleText(/^Buscamos refúgio sob a vossa misericórdia/).waitFor();
  assert.equal(await visibleText(/fonte e edição|Versão aprovada|em revisão/i).count(), 0);
  const versions = named('group', 'Versões de À vossa proteção');
  const latin = versions.getByRole('button', { name: 'Latim · Sub tuum praesidium', exact: true });
  await latin.focus();
  await page.keyboard.press('Enter');
  assert.equal(await latin.getAttribute('aria-pressed'), 'true');
  await visibleText(/^Sub tuum praesidium confugimus/).waitFor();
  await versions.getByRole('button', { name: 'Português', exact: true }).click();
  await visibleText(/^Buscamos refúgio sob a vossa misericórdia/).waitFor();
  await back();
  await back();
  await back();
  await rosary(traditionalRosary, 'png', { resume: true });
  await verifyHome('Sexta');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.deepEqual(await page.evaluate(() => window.brisaRegressionAudit()), { accesses: [], intact: true });
  assert.deepEqual(outside, []);
  assert.deepEqual(errors, []);
  info('Offline após carregar os recursos locais, retorno de aba, virada de data, Laudes, Liturgia, Orações e Rosário reduzido');
} catch (error) {
  if (activePage) console.error('URL da prévia:', activePage.url());
  throw error;
} finally {
  await browser.close();
}
