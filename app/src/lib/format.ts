// Lithuanian number formatting: decimal comma.
export const price3 = (v: number) => v.toFixed(3).replace('.', ',');
export const euro = (v: number) => `${v.toFixed(2).replace('.', ',')} €`;
export const km = (v: number) => `${(v < 10 ? v.toFixed(1) : String(Math.round(v))).replace('.', ',')} km`;
export const ct = (v: number) => String(v).replace('.', ',');
export const street = (address: string) => {
  const p = address.split(',');
  return (p.length > 1 ? p[1] : p[0]).trim();
};
export const city = (address: string) => address.split(',')[0].trim();
export const initials = (text: string) => {
  const w = text.replace(/^(UAB|AB)\s+/i, '').replace(/[^A-Za-zĄČĘĖĮŠŲŪŽąčęėįšųūž ]/g, '').trim().split(/\s+/);
  return ((w[0] || '?')[0] + (w[1] ? w[1][0] : (w[0][1] || ''))).toUpperCase();
};
export function ago(iso: string): string {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return 'ką tik';
  if (m < 60) return `prieš ${m} min.`;
  const h = Math.round(m / 60);
  if (h < 24) return `prieš ${h} val.`;
  const d = Math.round(h / 24);
  return d < 7 ? `prieš ${d} d.` : new Date(iso).toLocaleDateString('lt-LT');
}
