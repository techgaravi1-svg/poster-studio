import {
  CIRCLE_PRODUCT_CATEGORIES,
  getWallArtCategory,
  getWallArtCategoryName,
  isPosterCategory,
  isWallArtCategory,
  posterCategories,
  type Product,
} from '@/lib/catalog';

// ==============================================================================
// SMART SEARCH (runs in the browser on the live catalogue)
// - understands plurals ("bags" = "bag"), small typos ("posterr", "anmie")
// - related words ("bag" -> bean bags, "superhero" -> Marvel & DC, "car" -> Automative)
// - ranks title matches above category, tags and description
// - recent searches are kept in this browser (localStorage)
// ==============================================================================

export type ProductKind = 'poster' | 'wall-art' | 'decor';
export const KIND_LABEL: Record<ProductKind, string> = { poster: 'Posters', 'wall-art': 'Wall Art', decor: 'Home Decor' };

export function productKind(p: { category?: string }): ProductKind {
  if (isWallArtCategory(p.category)) return 'wall-art';
  if (isPosterCategory(p.category)) return 'poster';
  return 'decor';
}

const normalize = (s: string) =>
  String(s || '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Light English stemmer: plural forms map to their singular. */
export function stem(word: string): string {
  if (word.length > 4 && word.endsWith('ies')) return word.slice(0, -3) + 'y';
  if (word.length > 4 && /(sses|shes|ches|xes|zes)$/.test(word)) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss') && !word.endsWith('us')) return word.slice(0, -1);
  return word;
}

const STOP_WORDS = new Set(['a', 'an', 'the', 'for', 'of', 'in', 'on', 'and', 'with', 'to', 'my', 'i', 'buy', 'online', 'best', 'new']);

/** Related words, keyed by stem. Values are phrases that should also match. */
const SYNONYMS: Record<string, string[]> = {
  bag: ['bean bag', 'beanbag'],
  beanbag: ['bean bag'],
  seat: ['bean bag', 'couch', 'chair'],
  sofa: ['couch', 'bean bag'],
  couch: ['sofa'],
  chair: ['tables chairs'],
  table: ['tables chairs'],
  rug: ['rugs carpets', 'carpet'],
  carpet: ['rugs carpets', 'rug'],
  mat: ['rugs carpets'],
  mirror: ['mirrors'],
  flag: ['flags'],
  curtain: ['curtains'],
  shelf: ['wall mounts'],
  mount: ['wall mounts'],
  frame: ['wall art', 'framed'],
  framed: ['wall art'],
  canvas: ['wall art'],
  painting: ['wall art'],
  art: ['wall art'],
  decor: ['home decor', 'wall art', 'mirror'],
  poster: ['posters'],
  print: ['poster'],
  superhero: ['marvel dc', 'marvel', 'dc'],
  hero: ['marvel dc'],
  marvel: ['marvel dc'],
  dc: ['marvel dc'],
  batman: ['marvel dc'],
  spiderman: ['spider man', 'marvel dc'],
  car: ['automative', 'automotive'],
  bike: ['automative'],
  automotive: ['automative'],
  football: ['sports', 'soccer'],
  soccer: ['football', 'sports'],
  cricket: ['sports'],
  sport: ['sports'],
  movie: ['movies web series', 'film'],
  film: ['movies web series'],
  series: ['movies web series'],
  music: ['music artists'],
  singer: ['music artists'],
  rapper: ['music artists'],
  game: ['video games', 'gaming'],
  gaming: ['video games'],
  god: ['devotional'],
  spiritual: ['devotional'],
  quote: ['motivational'],
  motivation: ['motivational'],
  gym: ['motivational'],
  nature: ['landscapes', 'nature wildlife'],
  landscape: ['landscapes'],
  animal: ['nature wildlife'],
  wildlife: ['nature wildlife'],
  aesthetic: ['aesthetic'],
  anime: ['anime'],
};

/** Edit distance where swapping two neighbouring letters ("anmie" -> "anime") counts as one typo. */
function levenshtein(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prevPrev: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prevPrev[j - 2] + 1);
      cur[j] = v;
      rowMin = Math.min(rowMin, v);
    }
    if (rowMin > max) return max + 1;
    prevPrev = prev;
    prev = cur;
  }
  return prev[b.length];
}

const allowedTypos = (len: number) => (len >= 8 ? 2 : len >= 4 ? 1 : 0);

const CATEGORY_NAMES: Record<string, string> = Object.fromEntries([
  ...posterCategories.map((c) => [c.slug, c.name]),
  ...CIRCLE_PRODUCT_CATEGORIES.map((c) => [c.slug, c.name]),
]);
export const categoryDisplayName = (slug: string) =>
  CATEGORY_NAMES[String(slug || '').toLowerCase()] || String(slug || '').split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

interface IndexedProduct {
  product: Product;
  kind: ProductKind;
  categoryLabel: string;
  title: string[];
  titleText: string;
  category: string[];
  tags: string[];
  description: string[];
}

const words = (s: string) => normalize(s).split(' ').filter(Boolean).map(stem);

/** Category label shown to shoppers, e.g. "Bean Bags", "Anime", "Wall Art · Aesthetic". */
export function productCategoryLabel(p: Product): string {
  const slug = String(p.collection || p.category || '').toLowerCase();
  if (isWallArtCategory(slug)) {
    const sub = getWallArtCategory(p);
    return sub ? `Wall Art · ${getWallArtCategoryName(sub)}` : 'Wall Art';
  }
  return categoryDisplayName(slug);
}

const indexCache = new WeakMap<Product[], IndexedProduct[]>();

export function buildIndex(list: Product[]): IndexedProduct[] {
  const cached = indexCache.get(list);
  if (cached) return cached;
  const index = list.map((p) => {
    const categoryLabel = productCategoryLabel(p);
    const wallSub = isWallArtCategory(p.category) ? getWallArtCategoryName(getWallArtCategory(p)) : '';
    return {
      product: p,
      kind: productKind(p),
      categoryLabel,
      title: words(p.title),
      titleText: normalize(p.title),
      category: words(`${categoryLabel} ${String(p.category || '').replace(/-/g, ' ')} ${wallSub} ${KIND_LABEL[productKind(p)]}`),
      tags: words((p.tags || []).filter((t) => typeof t === 'string' && !t.includes(':')).join(' ')),
      description: words(String(p.description || '').slice(0, 400)),
    };
  });
  indexCache.set(list, index);
  return index;
}

function fieldScore(fieldWords: string[], token: string, exact: number, prefix: number, fuzzy: number): number {
  let best = 0;
  const typos = allowedTypos(token.length);
  for (const w of fieldWords) {
    if (w === token) return exact;
    if (token.length >= 2 && w.startsWith(token)) best = Math.max(best, prefix);
    else if (fuzzy && typos && w.length >= 3 && levenshtein(w, token, typos) <= typos) best = Math.max(best, fuzzy);
  }
  return best;
}

function tokenScore(item: IndexedProduct, token: string): number {
  return Math.max(
    fieldScore(item.title, token, 10, 7, 5),
    fieldScore(item.category, token, 8, 6, 4),
    fieldScore(item.tags, token, 5, 3, 2),
    fieldScore(item.description, token, 2, 1, 0),
  );
}

function phraseScore(item: IndexedProduct, phrase: string): number {
  const parts = words(phrase);
  if (!parts.length) return 0;
  const inTitle = parts.every((p) => item.title.includes(p));
  const inCat = parts.every((p) => item.category.includes(p));
  return inTitle ? 8 : inCat ? 7 : 0;
}

export interface SearchResult {
  product: Product;
  score: number;
  kind: ProductKind;
  categoryLabel: string;
}

export function queryTokens(query: string): string[] {
  const all = words(query);
  const meaningful = all.filter((w) => !STOP_WORDS.has(w));
  return meaningful.length ? meaningful : all;
}

/** Ranked search over the catalogue. */
export function smartSearch(query: string, list: Product[]): SearchResult[] {
  const tokens = queryTokens(query);
  if (!tokens.length || !list.length) return [];
  const index = buildIndex(list);
  const fullPhrase = normalize(query);
  const results: SearchResult[] = [];
  const allowMisses = tokens.length >= 3 ? 1 : 0;

  for (const item of index) {
    let total = 0;
    let misses = 0;
    for (const token of tokens) {
      let s = tokenScore(item, token);
      const related = SYNONYMS[token];
      if (related) for (const phrase of related) s = Math.max(s, phraseScore(item, phrase) * 0.85, tokenScore(item, stem(normalize(phrase).split(' ')[0])) * 0.6);
      if (s <= 0) misses += 1;
      total += s;
    }
    if (misses > allowMisses || total <= 0) continue;
    if (fullPhrase.length > 2 && item.titleText.includes(fullPhrase)) total += 8;
    if (item.product.bestseller) total += 0.5;
    if (typeof item.product.stock === 'number' && item.product.stock <= 0) total -= 3;
    results.push({ product: item.product, score: total, kind: item.kind, categoryLabel: item.categoryLabel });
  }
  return results.sort((a, b) => b.score - a.score || a.product.title.localeCompare(b.product.title));
}

/** "Did you mean …?" for searches with no results: closest catalogue words to each search word. */
export function didYouMean(query: string, list: Product[]): string | null {
  const tokens = queryTokens(query);
  if (!tokens.length) return null;
  const vocab = new Set<string>();
  for (const item of buildIndex(list)) {
    item.title.forEach((w) => w.length >= 3 && vocab.add(w));
    item.category.forEach((w) => w.length >= 3 && vocab.add(w));
  }
  let changed = false;
  const fixed = tokens.map((t) => {
    // Short words ("car") are never "corrected"; longer ones allow 1-2 typos
    const maxD = t.length >= 8 ? 2 : t.length >= 4 ? 1 : 0;
    if (vocab.has(t) || maxD === 0) return t;
    let best = t;
    let bestD = maxD + 1;
    for (const w of vocab) {
      const d = levenshtein(w, t, maxD);
      if (d < bestD) {
        bestD = d;
        best = w;
      }
    }
    if (best !== t) changed = true;
    return best;
  });
  return changed ? fixed.join(' ') : null;
}

export interface CategorySuggestion {
  label: string;
  href: string;
  kind: ProductKind;
}

/** Category shortcuts that match what is being typed. */
export function suggestCategories(query: string): CategorySuggestion[] {
  const tokens = queryTokens(query);
  if (!tokens.length) return [];
  const all: CategorySuggestion[] = [
    { label: 'Wall Art', href: '/collections/wall-art', kind: 'wall-art' },
    { label: 'All Posters', href: '/collections/posters', kind: 'poster' },
    ...posterCategories.map((c) => ({ label: `${c.name} Posters`, href: `/collections/${c.slug}`, kind: 'poster' as const })),
    ...CIRCLE_PRODUCT_CATEGORIES.filter((c) => c.slug !== 'wall-art').map((c) => ({ label: c.name, href: `/collections/${c.slug}`, kind: 'decor' as const })),
  ];
  const expanded = tokens.flatMap((t) => [t, ...(SYNONYMS[t] || []).flatMap((p) => words(p))]);
  return all
    .map((c) => {
      const cw = words(c.label);
      const score = expanded.reduce((s, t) => s + fieldScore(cw, t, 3, 2, 1), 0);
      return { c, score };
    })
    .filter((x) => x.score >= 2)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((x) => x.c);
}

// ------------------------------------------------------------------------------
// Recent + popular searches
// ------------------------------------------------------------------------------

const RECENT_KEY = 'dungeons_recent_searches_v1';
const RECENT_EVENT = 'dungeons:recent-searches';
const MAX_RECENT = 8;

export function getRecentSearches(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
    return Array.isArray(raw) ? raw.filter((s) => typeof s === 'string' && s.trim()).slice(0, MAX_RECENT) : [];
  } catch {
    return [];
  }
}

function writeRecent(list: string[]) {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, MAX_RECENT)));
  } catch {
    /* storage unavailable (private mode) */
  }
  try {
    window.dispatchEvent(new CustomEvent(RECENT_EVENT));
  } catch {
    /* ignore */
  }
}

export function addRecentSearch(query: string) {
  const q = String(query || '').trim().replace(/\s+/g, ' ').slice(0, 60);
  if (q.length < 2) return;
  writeRecent([q, ...getRecentSearches().filter((s) => s.toLowerCase() !== q.toLowerCase())]);
}

export function removeRecentSearch(query: string) {
  writeRecent(getRecentSearches().filter((s) => s.toLowerCase() !== query.toLowerCase()));
}

export function clearRecentSearches() {
  writeRecent([]);
}

export function onRecentSearchesChange(cb: () => void): () => void {
  const handler = () => cb();
  window.addEventListener(RECENT_EVENT, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(RECENT_EVENT, handler);
    window.removeEventListener('storage', handler);
  };
}

export const POPULAR_SEARCHES = ['Bean Bags', 'Anime', 'Wall Art', 'Marvel', 'Mirrors', 'Spiderman', 'Cars', 'Football', 'Aesthetic', 'Ronaldo'];
