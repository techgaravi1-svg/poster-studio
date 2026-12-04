import { useEffect, useRef, useState, type ReactNode } from 'react';
import { InclGst } from '@/components/gst-note';
import { Link, useLocation } from 'wouter';
import {
  Menu,
  Search,
  ShoppingBag,
  Heart,
  X,
  Plus,
  Minus,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  ClipboardList,
  MapPin,
  Headphones,
  Trash2,
  Instagram,
  Facebook,
  Check,
  User,
  Package,
  Store,
} from 'lucide-react';
import type { Product } from '@/lib/catalog';
import { formatPrice, products, storeCategories, getStoreCategories, getProductStock, optimizeCloudinary, getDefaultSize } from '@/lib/catalog';
import { cartTotals, store, useStore } from '@/lib/store';
import { SearchPanel } from '@/components/search-panel';
import { addRecentSearch } from '@/lib/smart-search';

export const PARTNER_MAILTO_LINK =
  'mailto:dungeons.support@gmail.com?subject=' +
  encodeURIComponent('Partner With Us - Sell Products on Dungeons') +
  '&body=' +
  encodeURIComponent(
    'Hey there!\n\n' +
    'Got cool home decor products to sell? We might be looking for you!\n\n' +
    'Dungeons is an up-and-coming home decor e-commerce platform bringing together unique, creative and eye-catching products to help people make their spaces truly their own.\n\n' +
    "We're expanding our collection and looking to partner with retailers, independent brands, artists and businesses who have something interesting to offer.\n\n" +
    "Think your products belong on Dungeons? We'd love to hear from you!\n\n" +
    'Just drop us an email with:\n\n' +
    '- Your Brand / Business Name: \n' +
    '- A little about your business: \n' +
    '- Your product catalogue or Instagram / Website link: \n' +
    '- Your contact details: \n\n' +
    "Let's bring some amazing products together and grow!\n\n" +
    'Team Dungeons\n' +
    'Discover. Decorate. Elevate.'
  );

export function PosterArt({
  src,
  treatment,
  title,
  compact = false,
}: {
  src?: string;
  treatment?: string;
  title: string;
  compact?: boolean;
}) {
  const [isLoaded, setIsLoaded] = useState(false);
  const rawSrc = src && src.trim().length > 0 ? src : 'https://res.cloudinary.com/pyjyrmry/image/upload/v1793349698/dungeons_store_assets/poster-01_24409e.jpg';
  const displaySrc = optimizeCloudinary(rawSrc, compact ? 260 : 440, 80);

  return (
    <div className={`poster-art-img-wrapper ${compact ? 'poster-art-compact' : ''}`}>
      {!isLoaded && <div className="skeleton-box poster-image-skeleton" />}
      <img
        src={displaySrc}
        alt={title}
        width={compact ? 130 : 210}
        height={compact ? 173 : 280}
        className={`poster-art-real-img ${isLoaded ? 'img-loaded' : 'img-loading'}`}
        loading="lazy"
        onLoad={() => setIsLoaded(true)}
        onError={(e) => {
          setIsLoaded(true);
          const target = e.currentTarget as HTMLImageElement;
          if (!target.src.includes('poster-01.jpg')) {
            target.src = optimizeCloudinary('https://res.cloudinary.com/pyjyrmry/image/upload/v1793349698/dungeons_store_assets/poster-01_24409e.jpg', compact ? 260 : 440, 80);
          }
        }}
      />
    </div>
  );
}

export function ProductCardSkeleton() {
  return (
    <article className="postgenz-product-card skeleton-card">
      <div className="product-media-wrap">
        <div className="skeleton-box skeleton-poster-media" />
      </div>
      <div className="product-info-block">
        <div className="skeleton-box skeleton-text skeleton-title" />
        <div className="skeleton-box skeleton-text skeleton-price" />
      </div>
    </article>
  );
}

export function ProductCard({
  product,
  onAdded,
}: {
  product: Product;
  onAdded?: (title: string) => void;
}) {
  const { wishlist = [] } = useStore();
  const isWishlisted = wishlist.includes(product.slug) || wishlist.includes(product.id);

  const toggleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    store.toggleWishlist(product.slug);
  };

  const imageSrc = product.images?.[0] || 'https://res.cloudinary.com/pyjyrmry/image/upload/v1793349698/dungeons_store_assets/poster-01_24409e.jpg';

  return (
    <article className="postgenz-product-card" data-testid={`card-product-${product.id}`}>
      <div className="product-media-wrap">
        <Link href={`/products/${product.slug}`} className="product-media-link" data-testid={`link-product-${product.id}`}>
          {product.bestseller ? (
            <div className="badge-best-seller">
              <span className="badge-icon">⚡</span> BEST SELLER
            </div>
          ) : product.newArrival ? (
            <div className="badge-new-arrival">
              <span className="badge-icon">⚡</span> NEW ARRIVALS
            </div>
          ) : (product.trending || product.featured) ? (
            <div className="badge-trending">
              <span className="badge-icon">🔥</span> TRENDING
            </div>
          ) : null}
          <PosterArt src={imageSrc} treatment={product.artTreatment} title={product.title} />
        </Link>
        <button
          type="button"
          className={`quick-cart-btn quick-wishlist-btn ${isWishlisted ? 'wishlist-active' : ''}`}
          aria-label={isWishlisted ? `Remove ${product.title} from Wishlist` : `Add ${product.title} to Wishlist`}
          title={isWishlisted ? 'Saved in Wishlist' : 'Add to Wishlist'}
          data-testid={`button-wishlist-${product.id}`}
          onClick={toggleWishlist}
        >
          <Heart
            size={18}
            strokeWidth={2.2}
            fill={isWishlisted ? '#ef4444' : 'none'}
            color={isWishlisted ? '#ef4444' : '#18181b'}
          />
        </button>
      </div>
      <div className="product-info-block">
        <Link href={`/products/${product.slug}`} className="product-card-title">
          {product.title}
        </Link>
        <div className="product-price-row">
          <span className="current-price">{formatPrice(product.price)}</span>
          {product.compareAtPrice > product.price && (
            <del className="compare-price">{formatPrice(product.compareAtPrice)}</del>
          )}
          <InclGst className="incl-gst-card" />
        </div>
      </div>
    </article>
  );
}

function CartDrawer({ onClose }: { onClose: () => void }) {
  const { cart, coupon } = useStore();
  const totals = cartTotals(cart, coupon);
  return (
    <div className="drawer-backdrop" role="presentation" onMouseDown={onClose}>
      <aside
        className="cart-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-drawer-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="drawer-header">
          <div>
            <h2 id="cart-drawer-title">
              Your Bag <span>({cart.reduce((sum, item) => sum + item.quantity, 0)})</span>
            </h2>
          </div>
          <button className="icon-button" type="button" aria-label="Close cart" onClick={onClose}>
            <X size={20} />
          </button>
        </div>
        {cart.length === 0 ? (
          <div className="empty-state compact-empty">
            <ShoppingBag size={48} className="empty-cart-icon" />
            <h3>Your cart is empty.</h3>
            <p>Add your favorite posters or photobooth strips.</p>
            <Link href="/collections" className="button postgenz-btn" onClick={onClose}>
              Explore Editions <ArrowRight size={14} />
            </Link>
          </div>
        ) : (
          <>
            <div className="drawer-items">
              {cart.map((item) => (
                <div className="drawer-item" key={item.key}>
                  <div className="drawer-item-thumb">
                    <PosterArt treatment={item.artTreatment} title={item.title} compact />
                  </div>
                  <div className="drawer-item-copy">
                    <Link href={`/products/${item.slug}`} onClick={onClose}>
                      <strong>{item.title}</strong>
                    </Link>
                    <span>Size: {item.size}{item.customUpload ? ' / Custom Print' : ''}</span>
                    <div className="qty-control">
                      <button
                        type="button"
                        aria-label={`Decrease ${item.title}`}
                        onClick={() => store.updateQuantity(item.key, item.quantity - 1)}
                      >
                        <Minus size={13} />
                      </button>
                      <span>{item.quantity}</span>
                      <button
                        type="button"
                        disabled={item.quantity >= (item.customUpload ? 999 : getProductStock(item.slug || item.productId, item.title))}
                        className={item.quantity >= (item.customUpload ? 999 : getProductStock(item.slug || item.productId, item.title)) ? 'opacity-30 cursor-not-allowed' : ''}
                        aria-label={`Increase ${item.title}`}
                        onClick={() => {
                          const stockLimit = item.customUpload ? 999 : getProductStock(item.slug || item.productId, item.title);
                          if (item.quantity < stockLimit) {
                            store.updateQuantity(item.key, item.quantity + 1);
                          }
                        }}
                      >
                        <Plus size={13} />
                      </button>
                    </div>
                  </div>
                  <strong className="drawer-item-price">{formatPrice(item.price * item.quantity)}<InclGst className="incl-gst-block" /></strong>
                </div>
              ))}
            </div>
            <div className="drawer-footer-actions">
              <div className="drawer-total flex flex-col gap-1 w-full text-xs text-gray-500 mb-2">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="font-semibold text-gray-900">{formatPrice(totals.subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Platform Fee</span>
                  <span className="font-semibold text-gray-900">{formatPrice(totals.platformFee)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Shipping</span>
                  <span className={totals.shipping === 0 ? "font-semibold text-emerald-600" : "font-semibold text-gray-900"}>
                    {totals.shipping === 0 ? "FREE" : formatPrice(totals.shipping)}
                  </span>
                </div>
                {totals.discount > 0 && (
                  <div className="flex justify-between text-emerald-600 font-semibold">
                    <span>Coupon Discount</span>
                    <span>−{formatPrice(totals.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-bold text-gray-950 pt-1 border-t border-gray-100">
                  <span>Total Amount <InclGst /></span>
                  <span>{formatPrice(totals.total)}</span>
                </div>
              </div>

              {!totals.isOrderEligible && (
                <div className="mb-2 p-2 bg-amber-50 border border-amber-300 rounded-lg text-amber-900 text-[11px] font-semibold text-center">
                  ⚠️ Minimum order must be ₹300 (Add ₹{totals.minOrderShortfall} more)
                </div>
              )}

              {totals.isOrderEligible ? (
                <Link className="button postgenz-btn button-wide" href="/checkout" onClick={onClose}>
                  Proceed to Checkout <ArrowRight size={14} />
                </Link>
              ) : (
                <Link className="button postgenz-btn button-wide opacity-50 pointer-events-none" href="/checkout" onClick={onClose}>
                  Add ₹{totals.minOrderShortfall} More to Order
                </Link>
              )}
            </div>
          </>
        )}
      </aside>
    </div>
  );
}

function MenuDrawer({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const [postersOpen, setPostersOpen] = useState(false);
  const [comingSoonOpen, setComingSoonOpen] = useState(false);
  const [location] = useLocation();

  if (!isOpen) return null;

  return (
    <div className="drawer-backdrop" role="presentation" onMouseDown={onClose}>
      <aside
        className="postgenz-menu-drawer"
        role="dialog"
        aria-modal="true"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="menu-drawer-top">
          <Link href="/" onClick={onClose} className="header-brand-logo" aria-label="DUNGEONS Home">
            <img
              src={optimizeCloudinary("https://res.cloudinary.com/pyjyrmry/image/upload/v1793349716/dungeons_store_assets/header-logo_b11022.png", 360, 85)}
              alt="DUNGEONS"
              width="180"
              height="43"
              className="postgenz-logo-img dungeons-navbar-logo"
            />
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="header-icon-btn"
            aria-label="Close navigation menu"
          >
            <X size={22} />
          </button>
        </div>
        <div className="menu-drawer-content">
          <div className="menu-section">
            <div className="menu-section-heading">SHOP</div>
            <nav className="menu-nav-list">
              <Link
                href="/"
                className={`menu-nav-item ${location === '/' ? 'active-pill' : ''}`}
                onClick={onClose}
              >
                Home
              </Link>
              <Link
                href="/custom"
                className={`menu-nav-item ${location === '/custom' ? 'active-pill' : ''}`}
                onClick={onClose}
              >
                <span>Custom Orders</span>
                <span className="badge-new-pill">NEW</span>
              </Link>
              <Link
                href="/collections/wall-art"
                className={`menu-nav-item ${location.startsWith('/collections/wall-art') ? 'active-pill' : ''}`}
                onClick={onClose}
              >
                Wall Art
              </Link>
              <div className="menu-categories-accordion">
                <button
                  type="button"
                  className="menu-nav-item categories-toggle"
                  onClick={() => setPostersOpen(!postersOpen)}
                >
                  <span>Posters</span>
                  {postersOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                </button>
                {postersOpen && (
                  <div className="categories-sublist">
                    <Link href="/collections/marvel-dc" onClick={onClose} className="sublist-cat-item">
                      <span>Marvel &amp; DC</span>
                    </Link>
                    <Link href="/collections/anime" onClick={onClose} className="sublist-cat-item">
                      <span>Anime</span>
                    </Link>
                    <Link href="/collections/sports" onClick={onClose} className="sublist-cat-item">
                      <span>Sports</span>
                    </Link>
                    <Link href="/collections/landscapes" onClick={onClose} className="sublist-cat-item">
                      <span>Landscapes</span>
                    </Link>
                    <Link href="/collections/diva" onClick={onClose} className="sublist-cat-item">
                      <span>Diva</span>
                    </Link>
                    <Link href="/collections/automative" onClick={onClose} className="sublist-cat-item">
                      <span>Automative</span>
                    </Link>
                    <Link href="/collections/motivational" onClick={onClose} className="sublist-cat-item">
                      <span>Motivational</span>
                    </Link>
                    <Link href="/collections/devotional" onClick={onClose} className="sublist-cat-item">
                      <span>Devotional</span>
                    </Link>
                    <Link href="/collections/posters" onClick={onClose} className="sublist-all">View All Available Posters →</Link>
                  </div>
                )}
              </div>
              <div className="menu-categories-accordion">
                <button
                  type="button"
                  className="menu-nav-item categories-toggle"
                  onClick={() => setComingSoonOpen(!comingSoonOpen)}
                >
                  <span>Coming Soon</span>
                  {comingSoonOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                </button>
                {comingSoonOpen && (
                  <div className="categories-sublist">
                    {getStoreCategories(products).filter((c) => !c.available).map((cat) => (
                      <div key={cat.id} className="sublist-cat-item coming-soon disabled" aria-disabled="true">
                        <span>{cat.name}</span>
                        <span className="sublist-soon-badge">Coming Soon</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </nav>
          </div>

          <div className="menu-section">
            <div className="menu-section-heading">MY ACCOUNT</div>
            <nav className="menu-nav-list">
              <Link href="/account/orders" className="menu-nav-item with-icon" onClick={onClose}>
                <ClipboardList size={20} className="menu-icon" />
                <span>Orders</span>
              </Link>
              <Link href="/account/addresses" className="menu-nav-item with-icon" onClick={onClose}>
                <MapPin size={20} className="menu-icon" />
                <span>Addresses</span>
              </Link>
              <a href="mailto:dungeons.support@gmail.com" className="menu-nav-item with-icon" onClick={onClose}>
                <Headphones size={20} className="menu-icon" />
                <span>Customer Support</span>
              </a>
            </nav>
          </div>
        </div>

        <div className="menu-account-card">
          <div className="menu-account-heading">ACCOUNT</div>
          <div className="menu-account-actions">
            <Link href="/account" className="btn-menu-login" onClick={onClose}>
              Log In
            </Link>
            <Link href="/account" className="btn-menu-register" onClick={onClose}>
              Register
            </Link>
          </div>
          <div className="menu-partner-row">
            <Link
              href="/partner"
              className="btn-partner-action"
              onClick={onClose}
              title="Partner with us — Sell your home decor & art products on Dungeons"
            >
              <Store size={15} />
              <span>Partner With Us</span>
              <span className="partner-chip-new">RETAIL</span>
            </Link>
          </div>
        </div>

        <div className="menu-drawer-footer-social">
          <span className="social-label">Follow Us</span>
          <a
            href="https://www.instagram.com/dungeons.in?mdxt=Nnd6MTViOG95d2Uw"
            target="_blank"
            rel="noopener noreferrer"
            className="menu-social-link"
            aria-label="Instagram"
            title="Follow DUNGEONS on Instagram"
          >
            <Instagram size={18} />
          </a>
        </div>
      </aside>
    </div>
  );
}

export function Header() {
  const [, navigate] = useLocation();
  const { cart, wishlist = [] } = useStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [wishlistOpen, setWishlistOpen] = useState(false);
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const desktopInputRef = useRef<HTMLInputElement>(null);
  const [desktopOpen, setDesktopOpen] = useState(false);

  /** Runs a search: remembers it in recent searches and opens the results page. */
  const runSearch = (raw: string) => {
    const q = raw.trim();
    if (!q) return;
    addRecentSearch(q);
    setQuery(q);
    setSearchOpen(false);
    setDesktopOpen(false);
    desktopInputRef.current?.blur();
    navigate(`/search?q=${encodeURIComponent(q)}`);
  };

  /** Opens a product / category picked from the suggestions. */
  const goFromSearch = (href: string, q?: string) => {
    if (q) addRecentSearch(q);
    setSearchOpen(false);
    setDesktopOpen(false);
    desktopInputRef.current?.blur();
    navigate(href);
  };

  useEffect(() => {
    if (searchOpen) inputRef.current?.focus();
  }, [searchOpen]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSearchOpen(false);
        setDesktopOpen(false);
        setMenuOpen(false);
        setWishlistOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault();
    runSearch(query);
  };

  const totalCartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <>
      <header className={`postgenz-header ${menuOpen ? 'header-menu-active' : ''}`}>
        <div className="header-inner">
          <div className="header-left-group">
            <button
              type="button"
              className="header-icon-btn menu-toggle md:hidden"
              aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
              onClick={() => {
                setMenuOpen((prev) => !prev);
                setSearchOpen(false);
              }}
            >
              {menuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>

            {!menuOpen && (
              <Link href="/" className="header-brand-logo" aria-label="DUNGEONS Home">
                <img
                  src={optimizeCloudinary("https://res.cloudinary.com/pyjyrmry/image/upload/v1793349716/dungeons_store_assets/header-logo_b11022.png", 360, 85)}
                  alt="DUNGEONS"
                  width="180"
                  height="43"
                  className="postgenz-logo-img dungeons-navbar-logo"
                />
              </Link>
            )}

            {!menuOpen && (
              <nav className="desktop-nav-links" aria-label="Desktop navigation">
                <Link href="/" className="desktop-nav-item">
                  <span>Home</span>
                </Link>

                {/* Posters Dropdown */}
                <div className="desktop-categories-dropdown">
                  <button type="button" className="desktop-nav-item categories-dropdown-trigger">
                    <span>Posters</span>
                    <ChevronDown size={12} className="dropdown-chevron-icon" />
                  </button>
                  <div className="desktop-dropdown-menu">
                    <div className="dropdown-section-title">POSTER CATEGORIES</div>
                    <div className="dropdown-poster-sublinks">
                      <Link href="/collections/marvel-dc">Marvel &amp; DC</Link>
                      <Link href="/collections/anime">Anime</Link>
                      <Link href="/collections/sports">Sports</Link>
                      <Link href="/collections/landscapes">Landscapes</Link>
                      <Link href="/collections/diva">Diva</Link>
                      <Link href="/collections/automative">Automative</Link>
                      <Link href="/collections/motivational">Motivational</Link>
                      <Link href="/collections/devotional">Devotional</Link>
                    </div>
                    <Link href="/collections/posters" className="dropdown-view-all">All Available Posters →</Link>
                  </div>
                </div>

                {/* Custom Orders with NEW badge */}
                <Link href="/custom" className="desktop-nav-item">
                  <span>Custom Orders</span>
                  <span className="badge-new-pill">NEW</span>
                </Link>

                {/* Wall Art */}
                <Link href="/collections/wall-art" className="desktop-nav-item">
                  <span>Wall Art</span>
                </Link>

                {/* Coming Soon Dropdown */}
                <div className="desktop-categories-dropdown">
                  <button type="button" className="desktop-nav-item categories-dropdown-trigger">
                    <span>Coming Soon</span>
                    <ChevronDown size={12} className="dropdown-chevron-icon" />
                  </button>
                  <div className="desktop-dropdown-menu">
                    <div className="dropdown-section-title">UPCOMING LUXURY COLLECTIONS</div>
                    <div className="dropdown-soon-grid">
                      {getStoreCategories(products).filter((c) => !c.available).map((cat) => (
                        <div key={cat.id} className="dropdown-soon-chip disabled" aria-disabled="true" title={`${cat.name} (Coming Soon)`}>
                          <span>{cat.name}</span>
                          <span className="chip-soon-badge">Coming Soon</span>
                        </div>
                      ))}
                    </div>
                    <div className="dropdown-view-all text-neutral-400 font-normal">Launching soon • Pre-order notification available</div>
                  </div>
                </div>
              </nav>
            )}
          </div>

          {!menuOpen && (
            <div className="header-center-search">
              {/* Desktop Myntra / Flipkart Search Bar */}
              <div className="ssp-desktop-wrap">
                <form onSubmit={submitSearch} className="desktop-header-search-bar" role="search">
                  <Search size={15} className="desktop-search-icon" />
                  <input
                    ref={desktopInputRef}
                    type="search"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setDesktopOpen(true);
                    }}
                    onFocus={() => setDesktopOpen(true)}
                    onClick={() => setDesktopOpen(true)}
                    onBlur={() => setDesktopOpen(false)}
                    placeholder="Search for posters, wall art, bean bags..."
                    className="desktop-search-input"
                    aria-label="Search products"
                    aria-expanded={desktopOpen}
                    autoComplete="off"
                    enterKeyHint="search"
                  />
                  {query && (
                    <button
                      type="button"
                      className="ssp-clear-btn"
                      aria-label="Clear search"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        setQuery('');
                        desktopInputRef.current?.focus();
                      }}
                    >
                      <X size={14} />
                    </button>
                  )}
                </form>
                {desktopOpen && (
                  <div className="ssp-desktop-dropdown">
                    <SearchPanel query={query} onSearch={runSearch} onNavigate={goFromSearch} />
                  </div>
                )}
              </div>
            </div>
          )}

          {!menuOpen && (
            <div className="header-actions-right">
              {/* Mobile Search Button (<768px ONLY) */}
              <button
                type="button"
                className="header-icon-btn mobile-search-btn"
                aria-label="Search"
                onClick={() => setSearchOpen(true)}
              >
                <Search size={20} />
              </button>

              {/* Flipkart / Myntra 24x7 Customer Support Direct Link (DESKTOP ONLY) */}
              <a
                href="mailto:dungeons.support@gmail.com"
                className="hidden md:flex desktop-header-action-item desktop-support-action"
                title="Customer Support"
              >
                <Headphones size={18} strokeWidth={2.2} />
                <span className="action-item-label">Support</span>
              </a>

              {/* Profile / Account Dropdown (Myntra / Flipkart layout - DESKTOP ONLY) */}
              <div className="hidden md:flex desktop-account-dropdown">
                <button
                  type="button"
                  className="desktop-header-action-item"
                  aria-label="Profile and Orders menu"
                >
                  <User size={18} strokeWidth={2.2} />
                  <span className="action-item-label">Profile</span>
                </button>
                <div className="desktop-account-menu">
                  <div className="account-menu-header">
                    <p className="account-menu-title">Welcome to DUNGEONS</p>
                    <p className="account-menu-sub">To view orders and manage account</p>
                  </div>
                  <div className="account-menu-links">
                    <Link href="/account/orders" className="account-dropdown-row">
                      <Package size={16} />
                      <span>My Orders</span>
                    </Link>
                    <Link href="/account/addresses" className="account-dropdown-row">
                      <MapPin size={16} />
                      <span>Saved Addresses</span>
                    </Link>
                    <Link href="/wishlist" className="account-dropdown-row">
                      <Heart size={16} />
                      <span>Wishlist</span>
                    </Link>
                    <Link
                      href="/partner"
                      className="account-dropdown-row partner-dropdown-row"
                      title="Partner with us — Sell your home decor & art products on Dungeons"
                    >
                      <Store size={16} />
                      <span>Partner With Us</span>
                      <span className="partner-chip-new">RETAIL</span>
                    </Link>
                    <a href="mailto:dungeons.support@gmail.com" className="account-dropdown-row">
                      <Headphones size={16} />
                      <span>Customer Support</span>
                    </a>
                  </div>
                </div>
              </div>

              {/* Wishlist Action Item */}
              <Link
                href="/wishlist"
                className="header-icon-btn md:desktop-header-action-item header-wishlist-btn"
                aria-label="Wishlist"
              >
                <div className="action-icon-rel">
                  <Heart size={18} strokeWidth={2} />
                </div>
                <span className="action-item-label">Wishlist</span>
              </Link>

              {/* Bag Action Item - early clean bag icon, no count number */}
              <Link
                href="/bag"
                className="header-icon-btn md:desktop-header-action-item cart-btn-wrap"
                aria-label="Bag"
              >
                <div className="action-icon-rel">
                  <ShoppingBag size={18} strokeWidth={2} />
                </div>
                <span className="action-item-label">Bag</span>
              </Link>
            </div>
          )}
        </div>
      </header>

      {menuOpen && <MenuDrawer isOpen={menuOpen} onClose={() => setMenuOpen(false)} />}

      {searchOpen && (
        <div className="search-overlay" onClick={() => setSearchOpen(false)}>
          <div className="search-box" onClick={(e) => e.stopPropagation()}>
            <form onSubmit={submitSearch} className="postgenz-search-form">
              <Search size={20} className="search-icon-inside text-neutral-500" />
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search posters, wall art, bean bags..."
                aria-label="Search products"
                autoComplete="off"
                enterKeyHint="search"
                autoFocus
              />
              <button
                type="button"
                className="icon-button"
                aria-label="Close search"
                onClick={() => setSearchOpen(false)}
              >
                <X size={20} />
              </button>
            </form>
            <div className="ssp-mobile-body">
              <SearchPanel query={query} onSearch={runSearch} onNavigate={goFromSearch} />
            </div>
          </div>
        </div>
      )}

      {wishlistOpen && (
        <div className="drawer-backdrop" onClick={() => setWishlistOpen(false)}>
          <aside className="cart-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-header">
              <div>
                <span className="section-kicker">POSTGENZ</span>
                <h2>Your Wishlist {wishlist.length > 0 ? `(${wishlist.length})` : ''}</h2>
              </div>
              <button className="icon-button" onClick={() => setWishlistOpen(false)}>
                <X size={20} />
              </button>
            </div>
            {wishlist.length === 0 ? (
              <div className="empty-state compact-empty">
                <Heart size={44} className="empty-cart-icon text-rose-500" />
                <h3>Saved for Later</h3>
                <p>Posters you love will appear here.</p>
                <Link href="/collections" className="button postgenz-btn" onClick={() => setWishlistOpen(false)}>
                  Explore Wall Art
                </Link>
              </div>
            ) : (
              <div className="drawer-items-list" style={{ padding: '16px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {products
                  .filter((p) => wishlist.includes(p.slug) || wishlist.includes(p.id))
                  .map((item) => (
                    <div key={item.id} style={{ display: 'flex', gap: '12px', alignItems: 'center', background: '#f9fafb', padding: '10px', borderRadius: '10px' }}>
                      <Link href={`/products/${item.slug}`} onClick={() => setWishlistOpen(false)} style={{ width: '56px', height: '72px', flexShrink: 0, borderRadius: '6px', overflow: 'hidden' }}>
                        <img src={item.images[0]} alt={item.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      </Link>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <Link href={`/products/${item.slug}`} onClick={() => setWishlistOpen(false)} style={{ fontSize: '13px', fontWeight: 700, color: '#111827', display: '-webkit-box', WebkitLineClamp: 1, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                          {item.title}
                        </Link>
                        <div style={{ fontSize: '14px', fontWeight: 800, color: '#0284c7', marginTop: '2px' }}>{formatPrice(item.price)} <InclGst /></div>
                        <div style={{ display: 'flex', gap: '8px', marginTop: '6px', alignItems: 'center' }}>
                          <button
                            type="button"
                            style={{ background: '#111827', color: '#fff', fontSize: '11px', fontWeight: 700, padding: '4px 10px', borderRadius: '6px' }}
                            onClick={() => {
                              store.addToCart({
                                productId: item.id,
                                slug: item.slug,
                                title: item.title,
                                price: item.price,
                                size: getDefaultSize(item),
                                quantity: 1,
                                orientation: item.orientation,
                                artTreatment: item.artTreatment,
                              });
                            }}
                          >
                            Add to Bag
                          </button>
                          <button
                            type="button"
                            style={{ color: '#ef4444', padding: '4px' }}
                            onClick={() => store.toggleWishlist(item.slug)}
                            aria-label="Remove from wishlist"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </aside>
        </div>
      )}

      {cartOpen && <CartDrawer onClose={() => setCartOpen(false)} />}
    </>
  );
}

export function Footer() {
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);
  const [subscribeError, setSubscribeError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail) return;

    setSubscribeError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        const status = res.status;
        if (status === 409) {
          setSubscribeError('You are already subscribed to drops & updates!');
        } else if (status >= 500) {
          setSubscribeError(`Error ${status}: Server temporarily unavailable. Please retry shortly.`);
        } else {
          setSubscribeError(`Error ${status}: ${data.error || 'Failed to subscribe'}`);
        }
        return;
      }

      setSubscribed(true);
      setEmail('');
      window.setTimeout(() => setSubscribed(false), 4000);
    } catch (err: any) {
      setSubscribeError(`Error 500: Server connection failed (${err.message || 'Offline'})`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="postgenz-black-footer">
      <div className="footer-inner-content">
        <div className="footer-grid-sections">
          {/* Col 1: Brand & Contact */}
          <div className="footer-block footer-brand-block">
            <Link href="/" className="footer-brand-link" aria-label="DUNGEONS Home">
              <img
                src={optimizeCloudinary("https://res.cloudinary.com/pyjyrmry/image/upload/v1793349716/dungeons_store_assets/footer-logo_53c8ed.png", 320, 85)}
                alt="DUNGEONS"
                width="150"
                height="98"
                loading="lazy"
                className="footer-dungeons-logo"
              />
            </Link>
            <div className="footer-contact-wrap">
              <h4 className="footer-subheading">Contact info</h4>
              <div className="footer-subitem">
                <a
                  href="mailto:dungeons.support@gmail.com"
                  className="footer-link footer-email-link"
                >
                  Mail: dungeons.support@gmail.com
                </a>
              </div>
              <div className="footer-partner-badge-wrap">
                <Link
                  href="/partner"
                  className="footer-partner-pill-btn"
                  title="Partner with us — Sell your home decor & art products on Dungeons"
                >
                  <Store size={14} />
                  <span>Partner With Us</span>
                </Link>
              </div>
            </div>
          </div>

          {/* Col 2: Quick links */}
          <div className="footer-block">
            <h4 className="footer-title">Quick links</h4>
            <ul className="footer-links-list">
              <li><Link href="/account/orders">Track your order</Link></li>
              <li>
                <Link
                  href="/partner"
                  className="footer-link-partner"
                  title="Partner with us — Sell your home decor & art products on Dungeons"
                >
                  Partner With Us
                </Link>
              </li>
              <li><Link href="/terms">Terms and Conditions</Link></li>
              <li><Link href="/returns">Customer Protection &amp; Return</Link></li>
              <li><Link href="/shipping-policy">Shipping Policy</Link></li>
              <li><Link href="/privacy-policy">Privacy Policy</Link></li>
              <li><Link href="/faqs">Help &amp; Support Hub</Link></li>
            </ul>
          </div>

          {/* Col 4: Newsletter */}
          <div className="footer-block newsletter-block">
            <h4 className="footer-title">Subscribe to Our E-mails</h4>
            <p className="footer-newsletter-desc">
              Be the first to know about new drops, limited editions, and exclusive member discounts.
            </p>
            <form onSubmit={handleSubscribe} className="footer-newsletter-form">
              <div className="newsletter-input-wrap">
                <input
                  type="email"
                  required
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="newsletter-input"
                  aria-label="Email address"
                />
                <button type="submit" className="newsletter-submit-btn" aria-label="Submit email">
                  {subscribed ? <Check size={18} /> : <ArrowRight size={18} />}
                </button>
              </div>
            </form>
            {subscribed && (
              <p className="newsletter-thanks">Thank you for subscribing!</p>
            )}
            {subscribeError && (
              <p style={{ color: '#f87171', fontSize: '11px', marginTop: '6px', fontWeight: 600 }}>
                {subscribeError}
              </p>
            )}
          </div>
        </div>

        <div className="footer-divider-line" />

        <div className="footer-bottom-bar">
          <div className="footer-copyright">
            © 2026 DUNGEONS. All rights reserved.
          </div>

          <div className="footer-developer-credit">
            Developed by{' '}
            <a
              href="https://hhtinfotech.in"
              target="_blank"
              rel="noopener noreferrer"
              className="developer-credit-link"
            >
              hhtinfotech.in
            </a>
          </div>

          <div className="footer-social-row">
            <a
              href="https://www.instagram.com/dungeons.in?mdxt=Nnd6MTViOG95d2Uw"
              target="_blank"
              rel="noopener noreferrer"
              className="social-icon-box"
              aria-label="Instagram"
              title="Follow DUNGEONS on Instagram"
            >
              <Instagram size={18} />
            </a>
            <a
              href="https://www.facebook.com/share/19tuh1G27c/"
              target="_blank"
              rel="noopener noreferrer"
              className="social-icon-box"
              aria-label="Facebook"
              title="Follow DUNGEONS on Facebook"
            >
              <Facebook size={18} />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}

export function WishlistSnackbar() {
  const { wishlistNotice } = useStore();
  const [visible, setVisible] = useState(false);
  const [currentNotice, setCurrentNotice] = useState<{ type: 'added' | 'removed' } | null>(null);
  const timerRef = useRef<any>(null);

  useEffect(() => {
    const handleWishlistChange = (e: any) => {
      if (e.detail?.type) {
        setCurrentNotice({ type: e.detail.type });
        setVisible(true);
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => {
          setVisible(false);
        }, 2800);
      }
    };

    window.addEventListener('wishlist-change', handleWishlistChange);
    return () => {
      window.removeEventListener('wishlist-change', handleWishlistChange);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (wishlistNotice?.timestamp) {
      setCurrentNotice({ type: wishlistNotice.type });
      setVisible(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        setVisible(false);
      }, 2800);
    }
  }, [wishlistNotice?.timestamp]);

  if (!visible || !currentNotice) return null;

  const isAdded = currentNotice.type === 'added';

  return (
    <div className="flipkart-wishlist-snackbar" role="status" aria-live="polite">
      <div className="snackbar-left">
        <Heart
          size={18}
          strokeWidth={2.4}
          fill={isAdded ? '#ef4444' : 'none'}
          color={isAdded ? '#ef4444' : '#9ca3af'}
        />
        <span className="snackbar-text">
          {isAdded ? 'Added to Wishlist' : 'Removed from Wishlist'}
        </span>
      </div>
      {isAdded && (
        <Link href="/wishlist" className="snackbar-link">
          VIEW WISHLIST
        </Link>
      )}
    </div>
  );
}

export function SiteShell({ children }: { children: ReactNode }) {
  return (
    <div className="app-container">
      <div className="mobile-canvas-wrapper">
        <Header />
        <div className="main-content-flow">
          {children}
        </div>
        <Footer />
        <WishlistSnackbar />
      </div>
    </div>
  );
}

export function Toast({ message, onClose }: { message: string; onClose?: () => void }) {
  const [visible, setVisible] = useState(false);
  const [currentMessage, setCurrentMessage] = useState('');
  const timerRef = useRef<any>(null);

  useEffect(() => {
    if (message) {
      setCurrentMessage(message);
      setVisible(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        setVisible(false);
        if (onClose) onClose();
      }, 3500);
    }
  }, [message, onClose]);

  if (!visible || !currentMessage) return null;

  const isBag =
    currentMessage.toLowerCase().includes('bag') ||
    currentMessage.toLowerCase().includes('cart') ||
    currentMessage.toLowerCase().includes('order');

  // Clean item title for display without repetitive boilerplate
  const cleanedItemName = currentMessage
    .replace(/\s*(added to (bag|your bag|cart)!?|moved to (bag|your bag|cart)!?|ready for (another|new) order\.?)/gi, '')
    .trim();

  return (
    <div className="flipkart-cart-snackbar" role="status" aria-live="polite">
      <div className="cart-snackbar-main">
        <div className="cart-snackbar-icon-wrap" aria-hidden="true">
          <Check size={16} strokeWidth={3} className="cart-snackbar-check-svg" />
        </div>
        <div className="cart-snackbar-text-col">
          <span className="cart-snackbar-headline">
            {isBag ? 'Added to Cart' : 'Notification'}
          </span>
          <span className="cart-snackbar-subtext" title={cleanedItemName}>
            {cleanedItemName || currentMessage}
          </span>
        </div>
      </div>

      <div className="cart-snackbar-actions">
        {isBag && (
          <Link href="/bag" className="btn-cart-snackbar-view" onClick={() => setVisible(false)}>
            GO TO BAG →
          </Link>
        )}
        <button
          type="button"
          className="cart-snackbar-close"
          aria-label="Dismiss notification"
          onClick={() => {
            if (timerRef.current) clearTimeout(timerRef.current);
            setVisible(false);
            if (onClose) onClose();
          }}
        >
          <X size={15} />
        </button>
      </div>
    </div>
  );
}