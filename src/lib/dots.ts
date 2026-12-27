import type { Dot } from './habits.ts';

type Colors = { ramp: string[]; accent: string; todayRing: string; future: string };

/** The dot grid as one SVG picture, shared by the app and the home-screen widget. */
export function dotsSvg(dots: Dot[], c: Colors, o: { cols: number; size: number; gapX: number; gapY: number; offset?: number }) {
  const r = o.size / 2, off = o.offset ?? 0;
  const width = o.cols * o.size + (o.cols - 1) * o.gapX;
  const rows = Math.ceil((dots.length + off) / o.cols);
  const height = rows * o.size + (rows - 1) * o.gapY;
  const n = (x: number) => +x.toFixed(2);
  const body = dots.map((d, i) => {
    const p = `cx="${n(((i + off) % o.cols) * (o.size + o.gapX) + r)}" cy="${n(Math.floor((i + off) / o.cols) * (o.size + o.gapY) + r)}"`;
    if (d === 'future') return `<circle ${p} r="${r - 0.5}" fill="none" stroke="${c.future}" stroke-width="1"/>`;
    if (d === 'today') return `<circle ${p} r="${r - 0.5}" fill="${c.accent}" stroke="${c.todayRing}" stroke-width="1"/>`;
    if (d === 'skipped') return `<circle ${p} r="${n(r * 0.45)}" fill="${c.ramp[2]}"/>`;
    return `<circle ${p} r="${r}" fill="${d === 'none' ? c.ramp[0] : c.ramp[d]}"/>`;
  }).join('');
  return { width, height, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>` };
}
