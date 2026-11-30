import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Clock, LayoutGrid, Search, TrendingUp, X } from 'lucide-react';
import { formatPrice, optimizeCloudinary, useLiveProducts, type Product } from '@/lib/catalog';
import {
  POPULAR_SEARCHES,
  clearRecentSearches,
  didYouMean,
  getRecentSearches,
  onRecentSearchesChange,
  queryTokens,
  removeRecentSearch,
  smartSearch,
  suggestCategories,
} from '@/lib/smart-search';

// ==============================================================================
// Search popup content (desktop dropdown + mobile overlay):
// empty  -> recent searches, popular searches, shop by category
// typing -> matching categories, top products with photos, "see all results"
// ==============================================================================

const SHOP_CATEGORIES = [
  { label: 'Posters', href: '/collections/posters' },
  { label: 'Wall Art', href: '/collections/wall-art' },
  { label: 'Bean Bags', href: '/collections/bean-bags' },
  { label: 'Mirrors', href: '/collections/mirrors' },
  { label: 'Wall Mounts', href: '/collections/wall-mounts' },
  { label: 'Flags', href: '/collections/flags' },
  { label: 'Rugs & Carpets', href: '/collections/rugs-carpets' },
  { label: 'Custom Orders', href: '/custom' },
];

export function useRecentSearches(): string[] {
  const [recent, setRecent] = useState<string[]>(() => getRecentSearches());
  useEffect(() => onRecentSearchesChange(() => setRecent(getRecentSearches())), []);
  return recent;
}

/** Bold the parts of the title that match what was typed. */
function Highlight({ text, query }: { text: string; query: string }) {
  const tokens = queryTokens(query).filter((t) => t.length >= 2);
  if (!tokens.length) return <>{text}</>;
  const alt = tokens.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const parts = text.split(new RegExp(`(${alt})`, 'ig'));
  const isMatch = new RegExp(`^(${alt})$`, 'i');
  return (
    <>
      {parts.map((part, i) => (part && isMatch.test(part) ? <mark key={i} className="ssp-mark">{part}</mark> : <span key={i}>{part}</span>))}
    </>
  );
}

export function SearchPanel({
  query,
  onSearch,
  onNavigate,
}: {
  query: string;
  onSearch: (q: string) => void;
  onNavigate: (href: string, q?: string) => void;
}) {
  const products = useLiveProducts();
  const recent = useRecentSearches();
  const q = query.trim();

  const results = useMemo(() => (q.length >= 2 ? smartSearch(q, products) : []), [q, products]);
  const categories = useMemo(() => (q.length >= 2 ? suggestCategories(q) : []), [q]);
  const correction = useMemo(() => (q.length >= 3 && results.length === 0 ? didYouMean(q, products) : null), [q, results.length, products]);

  if (!q) {
    return (
      <div className="ssp-panel" role="listbox" aria-label="Search suggestions">
        {recent.length > 0 && (
          <section className="ssp-section">
            <div className="ssp-section-head">
              <span>Recent searches</span>
              <button type="button" className="ssp-link-btn" onMouseDown={(e) => e.preventDefault()} onClick={() => clearRecentSearches()}>
                Clear all
              </button>
            </div>
            <ul className="ssp-list">
              {recent.map((r) => (
                <li key={r} className="ssp-row">
                  <button type="button" className="ssp-row-main" onMouseDown={(e) => e.preventDefault()} onClick={() => onSearch(r)}>
                    <Clock size={15} className="ssp-row-icon" />
                    <span className="ssp-row-text">{r}</span>
                  </button>
                  <button
                    type="button"
                    className="ssp-row-remove"
                    aria-label={`Remove ${r} from recent searches`}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => removeRecentSearch(r)}
                  >
                    <X size={14} />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section className="ssp-section">
          <div className="ssp-section-head">
            <span>Popular searches</span>
          </div>
          <div className="ssp-chips">
            {POPULAR_SEARCHES.map((p) => (
              <button key={p} type="button" className="ssp-chip" onMouseDown={(e) => e.preventDefault()} onClick={() => onSearch(p)}>
                <TrendingUp size={13} /> {p}
              </button>
            ))}
          </div>
        </section>
        <section className="ssp-section">
          <div className="ssp-section-head">
            <span>Shop by category</span>
          </div>
          <div className="ssp-chips">
            {SHOP_CATEGORIES.map((c) => (
              <button key={c.href} type="button" className="ssp-chip ssp-chip-outline" onMouseDown={(e) => e.preventDefault()} onClick={() => onNavigate(c.href)}>
                <LayoutGrid size={13} /> {c.label}
              </button>
            ))}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="ssp-panel" role="listbox" aria-label="Search suggestions">
      {categories.length > 0 && (
        <ul className="ssp-list">
          {categories.map((c) => (
            <li key={c.href} className="ssp-row">
              <button type="button" className="ssp-row-main" onMouseDown={(e) => e.preventDefault()} onClick={() => onNavigate(c.href, q)}>
                <Search size={15} className="ssp-row-icon" />
                <span className="ssp-row-text">
                  {q} <span className="ssp-row-sub">in {c.label}</span>
                </span>
                <ArrowUpRight size={14} className="ssp-row-arrow" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {results.length > 0 && (
        <section className="ssp-section">
          <div className="ssp-section-head">
            <span>Products</span>
          </div>
          <ul className="ssp-products">
            {results.slice(0, 6).map(({ product, categoryLabel }) => (
              <li key={product.id}>
                <button type="button" className="ssp-product" onMouseDown={(e) => e.preventDefault()} onClick={() => onNavigate(`/products/${product.slug}`, q)}>
                  <ProductThumb product={product} />
                  <span className="ssp-product-info">
                    <span className="ssp-product-title"><Highlight text={product.title} query={q} /></span>
                    <span className="ssp-product-meta">{categoryLabel}</span>
                  </span>
                  <span className="ssp-product-price">{formatPrice(product.price)}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {results.length === 0 && (
        <div className="ssp-empty">
          <p>
            No exact matches for <b>“{q}”</b>.
          </p>
          {correction && (
            <button type="button" className="ssp-link-btn" onMouseDown={(e) => e.preventDefault()} onClick={() => onSearch(correction)}>
              Did you mean “{correction}”?
            </button>
          )}
        </div>
      )}

      <button type="button" className="ssp-see-all" onMouseDown={(e) => e.preventDefault()} onClick={() => onSearch(q)}>
        <Search size={15} /> {results.length > 0 ? `See all ${results.length} result${results.length === 1 ? '' : 's'} for “${q}”` : `Search for “${q}”`}
      </button>
    </div>
  );
}

function ProductThumb({ product }: { product: Product }) {
  const src = product.images?.[0];
  return src ? (
    <img className="ssp-thumb" src={optimizeCloudinary(src, 120, 70)} alt="" width="44" height="56" loading="lazy" />
  ) : (
    <span className="ssp-thumb ssp-thumb-empty" />
  );
}
