export function pdfPages(selection: string, count: number): number[] {
  const input = selection.trim();
  if (!input) return Array.from({ length: count }, (_, index) => index);
  if (input.length > 4_000) throw new Error('Sayfa seçimi çok uzun / Page selection is too long.');
  const seen = new Set<number>();
  for (const part of input.split(',')) {
    const match = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!match) throw new Error('Sayfa biçimi / Page format: 1, 3-5');
    const first = Number(match[1]);
    const last = Number(match[2] ?? match[1]);
    if (first < 1 || last > count || first > last) {
      throw new Error(`Sayfa aralığı / Page range: 1–${count}.`);
    }
    for (let number = first; number <= last; number++) {
      if (seen.has(number - 1)) throw new Error(`Tekrarlanan sayfa / Duplicate page: ${number}.`);
      seen.add(number - 1);
    }
  }
  return [...seen];
}
