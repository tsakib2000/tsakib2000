// Draws assets/activity.svg: weekly contributions over the last year,
// read from the public GitHub contributions calendar.
import { writeFile } from 'node:fs/promises';

const USER = 'tsakib2000';
const res = await fetch(`https://github.com/users/${USER}/contributions`);
if (!res.ok) throw new Error(`GitHub returned ${res.status}`);
const html = await res.text();

// Each day is a <td id data-date>, with its count in a matching <tool-tip for="id">.
const counts = new Map(
  [...html.matchAll(/<tool-tip[^>]*\bfor="([^"]+)"[^>]*>\s*(No|[\d,]+) contribution/g)].map((m) => [
    m[1],
    m[2] === 'No' ? 0 : Number(m[2].replace(/,/g, '')),
  ]),
);
const days = [...html.matchAll(/<td\b[^>]*\bdata-date="[^"]+"[^>]*>/g)]
  .map(([td]) => ({
    date: td.match(/data-date="([^"]+)"/)[1],
    count: counts.get(td.match(/\bid="([^"]+)"/)?.[1]),
  }))
  .sort((a, b) => a.date.localeCompare(b.date));
// Stop rather than publish a wrong chart if GitHub changes its markup.
if (days.length < 300 || days.some((d) => d.count === undefined)) {
  throw new Error('Could not read the contributions calendar');
}

const weeks = [];
for (let i = 0; i < days.length; i += 7) {
  const week = days.slice(i, i + 7);
  weeks.push({ date: week[0].date, count: week.reduce((sum, d) => sum + d.count, 0) });
}
const total = weeks.reduce((sum, w) => sum + w.count, 0);

const [W, H, L, R, T, B] = [840, 260, 48, 24, 76, 40];
const max = Math.max(4, Math.ceil(Math.max(...weeks.map((w) => w.count)) / 4) * 4);
const x = (i) => +(L + (i * (W - L - R)) / (weeks.length - 1)).toFixed(1);
const y = (n) => +(H - B - (n / max) * (H - T - B)).toFixed(1);
const line = weeks.map((w, i) => `${i ? 'L' : 'M'}${x(i)} ${y(w.count)}`).join('');

const grid = [0, 0.5, 1]
  .map((f) => {
    const gy = y(max * f);
    return `<path d="M${L} ${gy}H${W - R}" stroke="#24302c"/><text x="${L - 10}" y="${gy + 4}" text-anchor="end">${max * f}</text>`;
  })
  .join('');
const month = (d) => new Date(d).toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
let last = -9;
const months = weeks
  .map((w, i) => {
    if (i === 0 || month(w.date) === month(weeks[i - 1].date) || i - last < 3 || i > weeks.length - 2) return '';
    last = i;
    return `<text x="${x(i)}" y="${H - 14}" text-anchor="middle">${month(w.date)}</text>`;
  })
  .join('');

await writeFile(
  new URL('../assets/activity.svg', import.meta.url),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${total} GitHub contributions in the last year, by week">
<defs><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#14b8a6" stop-opacity=".45"/><stop offset="1" stop-color="#14b8a6" stop-opacity="0"/></linearGradient></defs>
<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="12" fill="#0f1513" stroke="#1f2b27"/>
<g font-family="'Segoe UI',Helvetica,Arial,sans-serif" font-size="12" fill="#94a3b8">
<text x="24" y="38" font-size="18" font-weight="600" fill="#2dd4bf">${total} contributions in the last year</text>
<text x="${W - 24}" y="38" text-anchor="end">per week</text>
${grid}
${months}
</g>
<path d="${line}L${x(weeks.length - 1)} ${y(0)}L${x(0)} ${y(0)}Z" fill="url(#a)"/>
<path d="${line}" fill="none" stroke="#2dd4bf" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
</svg>
`,
);
console.log(`${total} contributions, ${weeks.length} weeks, busiest week ${Math.max(...weeks.map((w) => w.count))}`);
