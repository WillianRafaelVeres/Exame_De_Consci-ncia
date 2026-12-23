import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { activeSelection, isOfficeStale, localTodayISO, selectDay } from '../../../src/breviario/ui/dayRollover.ts';

const at = (y, m, d, h = 0, min = 0) => new Date(y, m - 1, d, h, min);

test('hoje é a data civil do fuso do aparelho, nunca a data UTC', () => {
  const module = new URL('../../../src/breviario/ui/dayRollover.ts', import.meta.url).href;
  const todayIn = (TZ, instant) => execFileSync(process.execPath, [
    '--disable-warning=MODULE_TYPELESS_PACKAGE_JSON', '--disable-warning=ExperimentalWarning', '--input-type=module', '-e',
    `import { localTodayISO } from ${JSON.stringify(module)}; process.stdout.write(localTodayISO(new Date(${JSON.stringify(instant)})));`,
  ], { env: { ...process.env, TZ }, encoding: 'utf8' });

  // 31/12 às 22h em São Paulo já é 01/01 em UTC
  assert.equal(todayIn('America/Sao_Paulo', '2027-01-01T01:00:00Z'), '2026-12-31');
  assert.equal(todayIn('America/Sao_Paulo', '2027-01-01T02:59:59Z'), '2026-12-31');
  assert.equal(todayIn('America/Sao_Paulo', '2027-01-01T03:00:00Z'), '2027-01-01');
  assert.equal(todayIn('Asia/Tokyo', '2026-12-31T15:00:00Z'), '2027-01-01');
});

test('hoje muda exatamente à meia-noite local', () => {
  assert.equal(localTodayISO(at(2026, 12, 31, 23, 59)), '2026-12-31');
  assert.equal(localTodayISO(at(2027, 1, 1, 0, 0)), '2027-01-01');
  assert.equal(localTodayISO(at(2028, 2, 29, 12)), '2028-02-29');
});

test('o dia escolhido vale só no dia da escolha', () => {
  const selection = selectDay('2027-01-01', at(2026, 12, 31, 22));
  assert.equal(activeSelection(selection, '2026-12-31'), '2027-01-01');
  assert.equal(activeSelection(selection, '2027-01-01'), null);
  assert.equal(activeSelection(selection, '2027-01-02'), null);
  assert.equal(activeSelection(selectDay(null, at(2026, 12, 31)), '2026-12-31'), null);
});

test('escolha feita logo depois da meia-noite vale mesmo se a tela ainda não atualizou "hoje"', () => {
  const selection = selectDay('2026-12-31', at(2027, 1, 1, 0, 0));
  assert.equal(activeSelection(selection, '2026-12-31'), '2026-12-31');
  assert.equal(activeSelection(selection, '2027-01-01'), '2026-12-31');
});

test('hora deixada aberta de um dia para o outro fica vencida', () => {
  const evening = { date: '2026-12-31', openedOn: '2026-12-31', leftAt: at(2026, 12, 31, 21, 30) };
  assert.equal(isOfficeStale({ ...evening, backAt: at(2027, 1, 1, 8) }), true);
  assert.equal(isOfficeStale({ ...evening, backAt: at(2027, 1, 5, 8) }), true);
  assert.equal(isOfficeStale({ ...evening, backAt: at(2026, 12, 31, 23, 59) }), false, 'mesmo dia');
});

test('pausa curta depois da meia-noite não interrompe a oração', () => {
  const praying = { date: '2026-12-31', openedOn: '2026-12-31' };
  assert.equal(isOfficeStale({ ...praying, leftAt: at(2026, 12, 31, 23, 55), backAt: at(2027, 1, 1, 0, 10) }), false);
  // terminou depois da meia-noite, largou o celular e só voltou de manhã
  assert.equal(isOfficeStale({ ...praying, leftAt: at(2027, 1, 1, 0, 15), backAt: at(2027, 1, 1, 8) }), true);
});

test('dia antigo aberto de propósito é respeitado; dia adiantado vence quando passa', () => {
  const leftAt = at(2026, 12, 31, 21);
  assert.equal(isOfficeStale({ date: '2026-12-25', openedOn: '2026-12-31', leftAt, backAt: at(2027, 1, 1, 8) }), false);
  const matins = { date: '2027-01-01', openedOn: '2026-12-31', leftAt };
  assert.equal(isOfficeStale({ ...matins, backAt: at(2027, 1, 1, 8) }), false);
  assert.equal(isOfficeStale({ ...matins, backAt: at(2027, 1, 2, 8) }), true);
});
