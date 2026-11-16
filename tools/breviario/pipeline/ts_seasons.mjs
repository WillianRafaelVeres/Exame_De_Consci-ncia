// Etapa 4 — imprime, em JSON, o tempo litúrgico e a Páscoa calculados pelo módulo do app
// (src/breviario/liturgicalCalendar.ts), para check_calendar.py comparar com seasons.py.
// Uso: node ts_seasons.mjs AAAA-MM-DD AAAA-MM-DD   (Node 22.18+ ou 23.6+: lê .ts direto)
import { addDays, easterSunday, firstAdventSunday, liturgicalSeason } from '../../../src/breviario/liturgicalCalendar.ts';

const [start, end] = process.argv.slice(2);
const seasons = {};
for (let d = start; d <= end; d = addDays(d, 1)) seasons[d] = liturgicalSeason(d);
const years = {};
for (let y = Number(start.slice(0, 4)); y <= Number(end.slice(0, 4)); y++) {
  years[y] = { easter: easterSunday(y), advent: firstAdventSunday(y) };
}
process.stdout.write(JSON.stringify({ seasons, years }));
