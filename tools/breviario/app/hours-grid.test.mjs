import assert from 'node:assert/strict';
import test from 'node:test';
import { HOURS_GRID, hoursGrid } from '../../../src/breviario/ui/hoursGrid.ts';

// larguras reais de "Completas" (negrito) e "Antes do repouso", em múltiplos do tamanho da letra
const nameWidth = (scale) => 5.38 * HOURS_GRID.nameSize * scale;
const subWidth = (scale) => 8.39 * HOURS_GRID.subSize * scale;
const EXTRA = 22 / 17;
const widths = [320, 360, 393, 412];

test('tamanho normal: duas colunas em todo celular', () => {
  for (const width of widths) assert.equal(hoursGrid(width, 1).columns, 2, String(width));
});

test('tamanho Extra: uma coluna nas telas estreitas, duas onde o texto cabe', () => {
  assert.deepEqual(widths.map((width) => hoursGrid(width, EXTRA).columns), [1, 1, 2, 2]);
});

test('nome e legenda cabem numa linha em qualquer largura e tamanho oferecido pelo app', () => {
  for (const width of [...widths, 600, 800]) {
    for (const scale of [0.85, 15 / 17, 1, 19 / 17, EXTRA, 1.6]) {
      const { textWidth, columns } = hoursGrid(width, scale);
      const where = `${width} dp, escala ${scale.toFixed(2)}, ${columns} coluna(s)`;
      assert.ok(textWidth >= nameWidth(scale), 'nome em ' + where);
      assert.ok(textWidth >= subWidth(scale), 'legenda em ' + where);
    }
  }
});

test('texto máximo do app somado à fonte ampliada do sistema: o nome continua inteiro', () => {
  for (const width of widths) {
    for (const scale of [EXTRA * 1.3, 1.6 * 1.3, EXTRA * 2]) {
      const grid = hoursGrid(width, scale);
      assert.equal(grid.columns, 1);
      assert.ok(grid.textWidth >= nameWidth(scale), `${width} dp, escala ${scale.toFixed(2)}`);
    }
  }
});
