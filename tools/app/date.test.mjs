import assert from 'node:assert/strict';
import test from 'node:test';

process.env.TZ = 'America/Sao_Paulo';
const { formatDate, formatRelative, todayISO } = await import('../../src/utils/date.ts');

test('o dia de hoje segue o fuso do aparelho depois das 21h', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-18T00:10:00Z') });
  assert.equal(todayISO(), '2026-12-17');
  assert.equal(formatRelative('2026-12-17'), 'hoje');
  assert.equal(formatRelative('2026-12-16'), 'ontem');
});

test('uma data do calendário não recua um dia', () => {
  assert.equal(formatDate('2026-12-17'), '17 de dezembro de 2026');
});
