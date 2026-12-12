import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// Abreviações do lecionário e identificadores de livros do EPUB Scriptura.
export const sourceBookCodes = new Map([
  'Gn:gn Ex:ex Lv:lv Nm:nm Dt:dt Js:jos Jz:jdc Rt:rt 1Sm:1rg 2Sm:2rg 1Rs:3rg 2Rs:4rg 1Cr:1par',
  '2Cr:2par Esd:esr Ne:neh Tb:tob Jt:jdt Est:est 1Mc:1mcc 2Mc:2mcc Jó:job Sl:ps Pr:pr Ecl:ecl Ct:ct',
  'Sb:sap Eclo:sir Is:is Jr:jr Lm:lam Br:bar Ez:ez Dn:dn Os:os Jl:joel Am:am Ab:abd Jn:jon Mq:mch',
  'Na:nah Hab:hab Sf:soph Ag:agg Zc:zach Ml:mal Mt:mt Mc:mc Lc:lc Jo:jo At:act Rm:rom 1Cor:1cor',
  '2Cor:2cor Gl:gal Ef:eph Fl:phlp Cl:col 1Ts:1thes 2Ts:2thes 1Tm:1tim 2Tm:2tim Tt:tit Fm:phlm',
  'Hb:hbr Tg:jac 1Pd:1ptr 2Pd:2ptr 1Jo:1jo 2Jo:2jo 3Jo:3jo Jd:jud Ap:apc',
].join(' ').split(' ').map((entry) => entry.split(':')));

export function readFigueiredoChapters(epubPath, chapterKeys) {
  const verifier = fileURLToPath(new URL('./read-figueiredo-epub.py', import.meta.url));
  const verified = spawnSync('python', ['-I', verifier, epubPath], {
    input: JSON.stringify([...new Set(chapterKeys)]), encoding: 'utf8', maxBuffer: 8 * 1024 * 1024,
  });
  assert.equal(verified.status, 0, verified.error?.message || verified.stderr || 'Falha ao conferir o EPUB.');
  return JSON.parse(verified.stdout);
}
