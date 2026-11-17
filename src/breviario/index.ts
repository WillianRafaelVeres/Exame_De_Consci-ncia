/**
 * Breviário Romano (1962) — ponto de entrada do módulo.
 *
 *   import { getBreviario, HOUR_NAMES_PT } from '@/breviario';
 *   const brev = await getBreviario();
 *   const laudes = await brev.getOffice('2026-12-08', 1);
 *   const dia = await brev.getDay('2026-12-08');
 *
 * Formato e status de tradução: docs/breviario/formato-do-banco.md.
 */
export { getBreviario, BreviarioUnavailableError } from './database';
export {
  BreviarioRepository,
  HOUR_IDS,
  HOUR_NAMES_PT,
  displayPtLine,
  isPairable,
  isPending,
  plainText,
  statusSummary,
} from './repository';
export type {
  Block,
  Celebration,
  Day,
  DbInfo,
  Header,
  HourIndex,
  Line,
  LineKind,
  LiturgicalColor,
  OfficeHour,
  PtStatus,
  Run,
  Season,
  SqlAdapter,
} from './repository';
export { BREVIARIO_DB } from './dbManifest';
export { easterSunday, firstAdventSunday, liturgicalSeason, SEASON_NAMES } from './liturgicalCalendar';
