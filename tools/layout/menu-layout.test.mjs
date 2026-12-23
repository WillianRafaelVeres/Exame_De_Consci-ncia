import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MENU_GAP, MENU_PADDING, menuColumns, menuTextScale } from '../../src/utils/menuLayout.ts';

test('usa duas colunas somente quando a palavra mais larga cabe nas duas', () => {
  const cell = 130;
  const exact = 2 * cell + MENU_GAP + 2 * MENU_PADDING;
  assert.equal(menuColumns(exact, cell), 2);
  assert.equal(menuColumns(exact - 1, cell), 1);
});

test('em tela larga, a conta usa a largura máxima do conteúdo', () => {
  assert.equal(menuColumns(1200, 300), 2);
  assert.equal(menuColumns(1200, 310), 1);
});

test('a preferência amplia o menu sem somar demais com a fonte do sistema', () => {
  assert.equal(menuTextScale(1, 1), 1);
  assert.equal(menuTextScale(22 / 17, 1), 22 / 17);
  assert.equal(menuTextScale(1.6, 1.28), 1.25);
  assert.equal(menuTextScale(1.6, 2), 1);
  assert.equal(menuTextScale(0.85, 1), 1);
});
