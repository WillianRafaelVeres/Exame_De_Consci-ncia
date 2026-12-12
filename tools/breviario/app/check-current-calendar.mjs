import { readFile } from 'node:fs/promises';
import { validateCurrentCalendarPackage } from '../../../src/breviario/currentCalendar.ts';

const path = process.argv[2];
try {
  const data = JSON.parse(await readFile(path ?? new URL('../../../src/breviario/current-calendar-data.json', import.meta.url), 'utf8'));
  const result = validateCurrentCalendarPackage(path ? data : data.brisaCurrentCalendar);
  if (result.ok) {
    const { packageVersion, days, coverage } = result.catalog;
    console.log('Pacote ' + packageVersion + ': ' + Object.keys(days).length + ' dias em ' + coverage.length + ' intervalos.');
  } else if (!path && result.reason === 'ausente' && data.brisaCurrentCalendar === null) {
    console.log('Calendário atual sem pacote no app. Nenhuma data coberta.');
  } else {
    throw new Error('Pacote recusado: ' + result.reason);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
