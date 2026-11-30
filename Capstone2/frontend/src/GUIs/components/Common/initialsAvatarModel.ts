const titles = new Set(['mr', 'mrs', 'ms', 'miss', 'mx', 'dr', 'doctor', 'prof', 'professor', 'sir', 'madam', 'rev', 'fr', 'phd', 'md', 'msc', 'bsc', 'mba', 'med', 'gs', 'pgs', 'ts', 'ths', 'bs', 'pgsts', 'gsts', 'thay', 'co']);
const titlePhrases = ['pho giao su', 'giao su', 'tien si', 'thac si', 'bac si'];
const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');

/** Strip recognized titles at the edges; retain the spelling of the actual name. */
export function userInitials(fullName?: string | null): string {
  const words = (fullName ?? '').normalize('NFC').trim().split(/\s+/).filter(word => /\p{L}/u.test(word));
  let changed = true;
  while (words.length && changed) {
    changed = false;
    for (const phrase of titlePhrases) {
      const length = phrase.split(' ').length;
      if (words.slice(0, length).map(normalize).join(' ') === phrase) { words.splice(0, length); changed = true; }
      if (words.slice(-length).map(normalize).join(' ') === phrase) { words.splice(-length); changed = true; }
    }
    if (titles.has(normalize(words[0] ?? ''))) { words.shift(); changed = true; }
    if (titles.has(normalize(words.at(-1) ?? ''))) { words.pop(); changed = true; }
  }
  return words.slice(-2).map(word => word.match(/\p{L}/u)?.[0] ?? '').join('').toLocaleUpperCase('vi-VN') || '#';
}
