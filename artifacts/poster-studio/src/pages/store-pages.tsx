import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react';
import { InclGst } from '@/components/gst-note';
import { ReplacementPolicyText } from '@/components/replacement-policy';
import { Link, useLocation, useParams, useSearch } from 'wouter';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Minus,
  Plus,
  SlidersHorizontal,
  UploadCloud,
  X,
  Check,
  Ruler,
  ZoomIn,
  Trash2,
  Pencil,
  Package,
  Users,
  BarChart3,
  CreditCard,
  ShoppingBag,
  Heart,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  Square,
  ShieldCheck,
  Truck,
  Lock,
  Sparkles,
  Info,
  Zap,
  Bookmark,
  Star,
  Tag,
  MapPin,
  BadgePercent,
  CheckCircle2,
  Gift,
  Copy,
  MessageCircle,
  Printer,
  Download,
  FileText,
  Search,
  Store,
  Mail,
} from 'lucide-react';
import { fetchProductDetails, getDefaultProductDetails, type ProductDetails } from '@/lib/product-details';
import { productKindLabel, productPageMeta } from '@/lib/seo';
import { KIND_LABEL, POPULAR_SEARCHES, addRecentSearch, didYouMean, smartSearch, type ProductKind } from '@/lib/smart-search';
import { useRecentSearches } from '@/components/search-panel';
import { collections, formatPrice, getProduct, transformDbProductToFrontend, getWallArtSizes, isWallArtCategory, WALL_ART_DISPLAY_SIZES, WALL_ART_FRAME_COLORS, CUSTOM_WALL_ART_FRAME_COLORS, getAvailableSizes, getFrameColors, getFrameImages, getDefaultSize, WALL_ART_CATEGORIES, getWallArtCategory, getWallArtCategoryList, type WallArtFrameColor, getProductStock, getProductSizePrice, getProductSizeComparePrice, getProductTierRank, products, searchProducts, storeCategories, getStoreCategories, useStoreCategories, useLiveProducts, useLiveProductsWithStatus, optimizeCloudinary, getDynamicPosterCategories, isPosterCategory, type DynamicPosterCategory, type PosterSize, type Product, type Orientation, type StoreCategory } from '@/lib/catalog';
import { cartTotals, makeOrder, store, useStore, type CartItem, type DemoOrder } from '@/lib/store';
import { PosterArt, ProductCard, ProductCardSkeleton, Toast, PARTNER_MAILTO_LINK } from '@/components/storefront';
import { MyntraItemCard, SwiggyCouponBox, MyntraPriceDetails } from '@/components/cart-order-ui';
import { authService } from '@/services/auth';
import { paymentService } from '@/services/payment';

// Payment Badges Component (UPI, GPay, Paytm, VISA, RuPay)
function PaymentTrustBadges() {
  return (
    <div className="payment-trust-section">
      <div className="payment-trust-label">100% Safe Payments</div>
      <div className="payment-badges-row">
        <span className="badge-payment upi-badge">UPI</span>
        <span className="badge-payment gpay-badge">G Pay</span>
        <span className="badge-payment paytm-badge">Paytm</span>
        <span className="badge-payment visa-badge">VISA</span>
        <span className="badge-payment rupay-badge">RuPay</span>
      </div>
    </div>
  );
}

// Size Chart Modal Component (For all normal posters on ProductPage)
function SizeChartModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  if (!isOpen) return null;
  return (
    <div className="size-guide-modal-backdrop" onClick={onClose}>
      <div className="size-guide-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="size-guide-modal-header">
          <div className="size-guide-modal-title">
            <Ruler size={18} className="text-slate-800" />
            <span>DUNGEONS • POSTERS SIZE GUIDE</span>
          </div>
          <button
            type="button"
            className="btn-close-modal"
            onClick={onClose}
            aria-label="Close size guide"
          >
            <X size={20} />
          </button>
        </div>

        <div className="size-guide-modal-body">
          <div className="size-guide-image-wrap">
            <img
              src="https://res.cloudinary.com/pyjyrmry/image/upload/v1793349678/dungeons_store_assets/dungeons-poster-size-guide_285311.png?v=2"
              alt="DUNGEONS Posters Size Guide - A3, A4, A5 Dimensions"
              className="size-guide-graphic-img"
            />
          </div>
        </div>

        <div className="size-guide-modal-footer">
          <button
            type="button"
            className="btn-size-guide-done"
            onClick={onClose}
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
}

/** "Sold by" card on product pages: public shop info only, links to the seller's storefront. */
function SellerInfoCard({ slug, name }: { slug: string; name: string }) {
  const [info, setInfo] = useState<{ logoUrl?: string | null; city?: string; state?: string; description?: string | null; productCount?: number; approvedAt?: string | null } | null>(null);
  useEffect(() => {
    let alive = true;
    fetch(`/api/stores/${encodeURIComponent(slug)}?summary=1`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (alive && d?.success && d.store) setInfo(d.store); })
      .catch(() => undefined);
    return () => { alive = false; };
  }, [slug]);
  const location = [info?.city, info?.state].filter(Boolean).join(', ');
  return (
    <Link
      href={`/store/${slug}`}
      className="seller-info-card"
      style={{ display: 'flex', alignItems: 'center', gap: '12px', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '12px 14px', margin: '14px 0', background: '#ffffff', textDecoration: 'none', color: 'inherit' }}
      aria-label={`Visit ${name}'s store`}
    >
      {info?.logoUrl ? (
        <img src={optimizeCloudinary(info.logoUrl, 120, 85)} alt="" width="48" height="48" style={{ width: '48px', height: '48px', borderRadius: '12px', objectFit: 'cover', border: '1px solid #e2e8f0', flexShrink: 0 }} />
      ) : (
        <span style={{ width: '48px', height: '48px', borderRadius: '12px', background: '#0f172a', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: '20px', flexShrink: 0 }}>
          {name.trim().charAt(0).toUpperCase()}
        </span>
      )}
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '2px' }}>
        <span style={{ fontSize: '10.5px', fontWeight: 800, letterSpacing: '0.08em', color: '#64748b', textTransform: 'uppercase' }}>Sold by</span>
        <span style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</span>
        <span style={{ fontSize: '12px', color: '#64748b', display: 'flex', flexWrap: 'wrap', gap: '4px 10px', alignItems: 'center' }}>
          {location && <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}><MapPin size={12} /> {location}</span>}
          {typeof info?.productCount === 'number' && <span>{info.productCount} product{info.productCount === 1 ? '' : 's'}</span>}
          {info?.approvedAt && <span>Seller since {new Date(info.approvedAt).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}</span>}
        </span>
      </span>
      <span style={{ fontSize: '12px', fontWeight: 800, color: '#0f172a', display: 'inline-flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
        <Store size={14} /> <span className="seller-info-card-cta">Visit store</span> <ChevronRight size={14} />
      </span>
    </Link>
  );
}

const HERO_SLIDES_CACHE_KEY = 'dungeons_hero_slides_v1';

/** Internal links use the router; full https links open in a new tab. */
function HeroSlideLink({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  if (/^https:\/\//i.test(href)) {
    return <a href={href} className={className} target="_blank" rel="noopener noreferrer">{children}</a>;
  }
  return <Link href={href.startsWith('/') ? href : '/collections'} className={className}>{children}</Link>;
}

export function HomePage() {
  const [toast, setToast] = useState('');
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const { products: liveProducts, isLoading } = useLiveProductsWithStatus();

  // Poster sections only show posters; wall art has its own sections below
  const posterPool = useMemo(
    () => (liveProducts || []).filter((p) => isPosterCategory(p.category) && !isWallArtCategory(p.category)),
    [liveProducts],
  );

  // Distinct curated sections on HomePage with zero mixed badges:
  // 1. Best Sellers: STRICTLY Bestseller posters with BEST SELLER badge only
  const bestSellers = useMemo(() => {
    if (posterPool.length === 0) return [];
    const filtered = posterPool.filter((p) => Boolean(p.bestseller || (p as any).isBestSeller));
    const pool = filtered.length >= 5 ? filtered : posterPool;
    return pool.slice(0, 10).map((p) => ({
      ...p,
      bestseller: true,
      newArrival: false,
      trending: false,
    }));
  }, [posterPool]);

  // 2. Trending: STRICTLY Trending posters with 🔥 TRENDING badge only
  const trending = useMemo(() => {
    if (posterPool.length === 0) return [];
    const bestSellerIds = new Set(bestSellers.map((p) => p.id));
    const filtered = posterPool.filter(
      (p) =>
        !bestSellerIds.has(p.id) &&
        Boolean(
          p.trending ||
          (p as any).isStaffPick ||
          p.featured ||
          p.tags?.some((t) => typeof t === 'string' && t.toLowerCase().includes('trending'))
        )
    );
    const pool = filtered.length >= 5 ? filtered : posterPool.filter((p) => !bestSellerIds.has(p.id));
    return pool.slice(0, 10).map((p) => ({
      ...p,
      bestseller: false,
      newArrival: false,
      trending: true,
    }));
  }, [posterPool, bestSellers]);

  // 3 & 4. Wall art sections: items the admin marks Best Seller / Trending in the Wall Art Catalog
  const wallArtPool = useMemo(() => (liveProducts || []).filter((p) => isWallArtCategory(p.category)), [liveProducts]);
  // The admin's Trending switch writes/removes the exact 'trending' tag, so that tag is the source of truth.
  // A wall art item marked Trending shows in Trending Wall Art (not Best Selling), even if Best Seller is also on.
  const isTrendingItem = (p: Product) =>
    Boolean(p.tags?.some((t) => typeof t === 'string' && t.trim().toLowerCase() === 'trending'));

  const bestSellingWallArt = useMemo(() => {
    const flagged = wallArtPool.filter((p) => Boolean(p.bestseller || (p as any).isBestSeller) && !isTrendingItem(p));
    // Until the admin marks any wall art as Best Seller, show the latest wall art so the section is never empty
    const pool = flagged.length > 0 ? flagged : wallArtPool.filter((p) => !isTrendingItem(p));
    return pool.slice(0, 10).map((p) => ({ ...p, bestseller: true, newArrival: false, trending: false }));
  }, [wallArtPool]);

  const trendingWallArt = useMemo(() => {
    const bestIds = new Set(bestSellingWallArt.map((p) => p.id));
    const flagged = wallArtPool.filter((p) => isTrendingItem(p) && !bestIds.has(p.id));
    return flagged.slice(0, 10).map((p) => ({ ...p, bestseller: false, newArrival: false, trending: true }));
  }, [wallArtPool, bestSellingWallArt]);

  // Other products (mirrors, bean bags, flags, wall mounts...): not posters, not wall art
  // One homepage section per product type that has products (Bean Bags, Flags, Wall Mounts, ...).
  // Posters and wall art keep their own sections above.
  const decorSections = useMemo(() => {
    const norm = (v?: string) => (v || '').toLowerCase().trim().replace(/&/g, '').replace(/[\s_]+/g, '-').replace(/-+/g, '-');
    const pool = (liveProducts || []).filter((p) => !isPosterCategory(p.category) && !isWallArtCategory(p.category));
    return storeCategories
      .filter((cat) => cat.slug !== 'posters' && cat.slug !== 'wall-art')
      .map((cat) => {
        const slug = norm(cat.slug);
        const items = pool
          .filter((p) => norm(p.category) === slug || norm(p.collection) === slug)
          .sort((a, b) => Number(Boolean(b.bestseller)) - Number(Boolean(a.bestseller)))
          .slice(0, 10)
          .map((p) => ({ ...p, newArrival: false }));
        return { slug: cat.slug, name: cat.name, items };
      })
      .filter((sec) => sec.items.length > 0);
  }, [liveProducts]);

  const customCategories = [
    {
      id: 'custom-posters',
      title: 'Custom Wall Posters',
      subtitle: 'Ultra-HD custom archival gallery prints of your own art',
      image: optimizeCloudinary('https://res.cloudinary.com/pyjyrmry/image/upload/v1793349695/dungeons_store_assets/custom-poster_1640a9.jpg', 600, 80),
      link: '/custom?type=poster',
      available: true,
    },
    {
      id: 'custom-wall-art',
      title: 'Custom Wall Art',
      subtitle: 'Your photo or artwork as gallery-style canvas wall art',
      image: '/assets/custom-wall-art-frame.webp',
      link: '/custom?type=wallart',
      available: true,
    },
    {
      id: 'photo-strip',
      title: 'Custom Photobooth Strip',
      subtitle: 'Turn your camera roll into aesthetic 3-strip & 4-strip prints',
      image: optimizeCloudinary('https://res.cloudinary.com/pyjyrmry/image/upload/v1793352215/dungeons_hero_assets/photobooth_strip_new.jpg', 600, 80),
      link: '#',
      available: false,
    },
    {
      id: 'mini-pocket',
      title: 'Mini Pocket Photos (Mini Prints)',
      subtitle: 'Cute pocket-sized instant polaroid style keepsake memories',
      image: optimizeCloudinary('https://res.cloudinary.com/pyjyrmry/image/upload/v1793349695/dungeons_store_assets/minipocket_1d50a9.jpg', 600, 80),
      link: '#',
      available: false,
    },
    { id: 'custom-flag', title: 'Custom Printed Flags', subtitle: 'Your design on a soft wall flag', image: '/assets/custom-printed-flag.webp', link: '#', available: false },
    { id: 'custom-pillow-case', title: 'Custom Printed Pillow Case', subtitle: 'Your photo on a cushion cover', image: '/assets/custom-printed-pillow-case.webp', link: '#', available: false },
    { id: 'custom-bedsheet', title: 'Custom Printed Bedsheet', subtitle: 'Your design on a double bedsheet', image: '/assets/custom-printed-bedsheet.webp', link: '#', available: false },
    { id: 'custom-curtains', title: 'Custom Printed Curtains', subtitle: 'Your photo on eyelet curtains', image: '/assets/custom-printed-curtains.webp', link: '#', available: false },
    { id: 'custom-rugs', title: 'Custom Printed Rugs & Carpets', subtitle: 'Your artwork as a printed rug', image: '/assets/custom-printed-rugs.webp', link: '#', available: false },
  ];
  const [customSlideIndex, setCustomSlideIndex] = useState(0);
  const customTrackRef = useRef<HTMLDivElement>(null);

  const handleCustomSlide = (dir: 'prev' | 'next') => {
    const nextIdx =
      dir === 'next'
        ? (customSlideIndex + 1) % customCategories.length
        : customSlideIndex === 0
        ? customCategories.length - 1
        : customSlideIndex - 1;
    setCustomSlideIndex(nextIdx);
    if (customTrackRef.current) {
      const card = customTrackRef.current.children[nextIdx] as HTMLElement;
      if (card) {
        card.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      }
    }
  };

  const handleCustomScroll = () => {
    if (!customTrackRef.current) return;
    const scrollLeft = customTrackRef.current.scrollLeft;
    const cardWidth = (customTrackRef.current.firstElementChild as HTMLElement)?.offsetWidth || 300;
    const newIdx = Math.round(scrollLeft / (cardWidth + 16));
    if (newIdx >= 0 && newIdx < customCategories.length && newIdx !== customSlideIndex) {
      setCustomSlideIndex(newIdx);
    }
  };

  const notify = (title: string) => {
    setToast(`${title} added to your bag`);
    window.setTimeout(() => setToast(''), 2400);
  };

  const [bannerSlide, setBannerSlide] = useState(0);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStartX(e.touches[0].clientX);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX === null) return;
    const diff = touchStartX - e.changedTouches[0].clientX;
    if (diff > 40) {
      setBannerSlide((prev) => (prev + 1) % heroSlides.length);
    } else if (diff < -40) {
      setBannerSlide((prev) => (prev === 0 ? heroSlides.length - 1 : prev - 1));
    }
    setTouchStartX(null);
  };

  const defaultHeroSlides = [
    {
      id: 'hero-1',
      image: optimizeCloudinary('https://res.cloudinary.com/pyjyrmry/image/upload/v1793352224/dungeons_hero_assets/hero_slide_1.jpg', 1280, 80),
      link: '/collections',
      title: 'Dungeons Posters Hero 1',
    },
    {
      id: 'hero-2',
      image: optimizeCloudinary('https://res.cloudinary.com/pyjyrmry/image/upload/v1793352231/dungeons_hero_assets/hero_slide_2.jpg', 1280, 80),
      link: '/collections',
      title: 'Dungeons Posters Hero 2',
    },
    {
      id: 'hero-3',
      image: optimizeCloudinary('https://res.cloudinary.com/pyjyrmry/image/upload/v1793352239/dungeons_hero_assets/hero_slide_3.jpg', 1280, 80),
      link: '/custom',
      title: 'Dungeons Posters Hero 3',
    },
  ];
  // Slides managed in Admin > Hero Slider. Last good list is cached so returning visitors don't see a swap.
  const [adminHeroSlides, setAdminHeroSlides] = useState<Array<{ id: string; image: string; link: string; title: string }>>(() => {
    try {
      const cached = JSON.parse(localStorage.getItem(HERO_SLIDES_CACHE_KEY) || '[]');
      return Array.isArray(cached) ? cached.filter((s: any) => s && typeof s.image === 'string' && s.image) : [];
    } catch {
      return [];
    }
  });
  useEffect(() => {
    let cancelled = false;
    fetch('/api/hero-slides')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data || !data.success || !Array.isArray(data.slides)) return;
        const list = data.slides
          .filter((s: any) => s && typeof s.image === 'string' && s.image)
          .map((s: any) => ({ id: String(s.id), image: s.image, link: typeof s.link === 'string' && s.link ? s.link : '/collections', title: s.title || 'DUNGEONS' }));
        setAdminHeroSlides(list);
        try { localStorage.setItem(HERO_SLIDES_CACHE_KEY, JSON.stringify(list)); } catch { /* storage unavailable */ }
      })
      .catch(() => { /* keep cached or default slides */ });
    return () => { cancelled = true; };
  }, []);
  const heroSlides = adminHeroSlides.length > 0 ? adminHeroSlides : defaultHeroSlides;
  useEffect(() => {
    if (bannerSlide >= heroSlides.length) setBannerSlide(0);
  }, [heroSlides.length, bannerSlide]);

  const [heroPaused, setHeroPaused] = useState(false);
  const dynamicStoreCategories = useMemo(() => getStoreCategories(liveProducts), [liveProducts]);
  const categoryTrackRef = useRef<HTMLDivElement>(null);
  const [canScrollCatLeft, setCanScrollCatLeft] = useState(false);
  const [canScrollCatRight, setCanScrollCatRight] = useState(true);

  const checkCatScroll = () => {
    const el = categoryTrackRef.current;
    if (!el) return;
    const isOverflowing = el.scrollWidth > el.clientWidth + 15;
    setCanScrollCatLeft(isOverflowing && el.scrollLeft > 10);
    setCanScrollCatRight(isOverflowing && el.scrollLeft < el.scrollWidth - el.clientWidth - 10);
  };

  useEffect(() => {
    const el = categoryTrackRef.current;
    if (!el) return;
    checkCatScroll();
    el.addEventListener('scroll', checkCatScroll, { passive: true });
    window.addEventListener('resize', checkCatScroll);
    return () => {
      el.removeEventListener('scroll', checkCatScroll);
      window.removeEventListener('resize', checkCatScroll);
    };
  }, []);

  const scrollCat = (direction: 'left' | 'right') => {
    const el = categoryTrackRef.current;
    if (!el) return;
    const amount = direction === 'left' ? -340 : 340;
    el.scrollBy({ left: amount, behavior: 'smooth' });
  };

  useEffect(() => {
    if (heroPaused) return;
    const timer = setInterval(() => {
      setBannerSlide((prev) => (prev + 1) % heroSlides.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [heroSlides.length, heroPaused]);

  return (
    <main className="postgenz-home-page">
      {/* 1. PREMIUM HD HERO BANNER SLIDER WITH SMOOTH CUBIC EASING & GLASS CONTROLS */}
      <section className="home-hero-banner-section">
        <div
          className="hd-hero-slider-wrapper"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onMouseEnter={() => setHeroPaused(true)}
          onMouseLeave={() => setHeroPaused(false)}
        >
          <div
            className="hd-hero-slides-track"
            style={{ transform: `translateX(-${bannerSlide * 100}%)` }}
          >
            {heroSlides.map((slide, idx) => (
              <div key={slide.id} className="hd-hero-slide-item">
                <HeroSlideLink href={slide.link} className="hd-hero-slide-link">
                  <img
                    src={optimizeCloudinary(slide.image, 1400, 85)}
                    srcSet={`${optimizeCloudinary(slide.image, 640, 80)} 640w, ${optimizeCloudinary(slide.image, 1200, 85)} 1200w, ${optimizeCloudinary(slide.image, 1600, 85)} 1600w`}
                    sizes="(max-width: 640px) 100vw, 100vw"
                    alt={slide.title}
                    className="hd-hero-full-img"
                    loading={idx === 0 ? 'eager' : 'lazy'}
                    fetchPriority={idx === 0 ? 'high' : 'auto'}
                    width="1200"
                    height="675"
                  />
                </HeroSlideLink>
              </div>
            ))}
          </div>

          {/* Premium Modern Navigation Chevrons */}
          <button
            type="button"
            className="hd-hero-arrow hd-hero-arrow-prev"
            onClick={() => setBannerSlide((prev) => (prev === 0 ? heroSlides.length - 1 : prev - 1))}
            aria-label="Previous slide"
          >
            <ChevronLeft size={22} strokeWidth={2.4} />
          </button>
          <button
            type="button"
            className="hd-hero-arrow hd-hero-arrow-next"
            onClick={() => setBannerSlide((prev) => (prev + 1) % heroSlides.length)}
            aria-label="Next slide"
          >
            <ChevronRight size={22} strokeWidth={2.4} />
          </button>

          {/* Premium Floating Dot Indicators */}
          <div className="hd-slider-dots-wrapper">
            <div className="hd-slider-dots">
              {heroSlides.map((_, idx) => (
                <button
                  type="button"
                  key={idx}
                  className={`hd-dot ${bannerSlide === idx ? 'dot-active' : ''}`}
                  onClick={() => setBannerSlide(idx)}
                  aria-label={`Go to slide ${idx + 1}`}
                />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 2. CATEGORY ICONS ROW (ALL 9 OFFICIAL CATEGORIES - INSTA STORY RINGS WITH MYNTRA-STYLE SLIDER) */}
      <section className="home-categories-row-section">
        <div className="categories-slider-container">
          {canScrollCatLeft && (
            <button
              type="button"
              className="cat-slider-nav-btn cat-slider-nav-prev"
              onClick={() => scrollCat('left')}
              aria-label="Scroll categories left"
            >
              <ChevronLeft size={20} strokeWidth={2.5} />
            </button>
          )}

          <div
            ref={categoryTrackRef}
            className="categories-scroll-track"
          >
            {dynamicStoreCategories.map((cat) => {
              if (cat.available) {
                return (
                  <Link key={cat.id} href={`/collections/${cat.slug}`} className="cat-icon-card cat-clickable">
                    <div className="cat-img-wrap insta-story-ring available-ring">
                      <div className="cat-img-inner">
                        <img
                          src={optimizeCloudinary(cat.image, 180, 80)}
                          alt={cat.name}
                          className="cat-img"
                          width="83"
                          height="83"
                          loading="lazy"
                        />
                      </div>
                    </div>
                    <span className="cat-name">{cat.name}</span>
                  </Link>
                );
              }
              return (
                <div
                  key={cat.id}
                  className="cat-icon-card cat-soon-card not-clickable"
                  title={`${cat.name} (Coming Soon)`}
                  aria-disabled="true"
                >
                  <div className="cat-img-wrap insta-story-ring disabled-ring">
                    <div className="cat-img-inner">
                      <img
                        src={optimizeCloudinary(cat.image, 180, 80)}
                        alt={cat.name}
                        className="cat-img modern-soon-img"
                        width="83"
                        height="83"
                        loading="lazy"
                      />
                    </div>
                  </div>
                  <span className="cat-name">{cat.name}</span>
                  <span className="cat-status-chip soon-chip">Coming Soon</span>
                </div>
              );
            })}
          </div>

          {canScrollCatRight && (
            <button
              type="button"
              className="cat-slider-nav-btn cat-slider-nav-next"
              onClick={() => scrollCat('right')}
              aria-label="Scroll categories right"
            >
              <ChevronRight size={20} strokeWidth={2.5} />
            </button>
          )}
        </div>
      </section>

      {/* 3. SECTION 1: BEST SELLING POSTERS (SINGLE LINE ON MOBILE - PAGE 3) */}
      <section className="home-poster-section">
        <div className="poster-section-header">
          <h2 className="stencil-heading">BEST SELLING POSTERS</h2>
          <span className="stencil-subheading">HOT RIGHT NOW</span>
        </div>

        <div className="poster-single-line-carousel-wrap">
          <div className="poster-single-line-track">
            {(isLoading || bestSellers.length === 0) ? (
              [1, 2, 3, 4, 5].map((n) => (
                <div key={n} className="single-line-poster-item">
                  <ProductCardSkeleton />
                </div>
              ))
            ) : (
              bestSellers.map((product) => (
                <div key={product.id} className="single-line-poster-item">
                  <ProductCard product={product} onAdded={notify} />
                </div>
              ))
            )}
          </div>
        </div>

        <div className="explore-more-wrap">
          <Link href="/collections/posters" className="btn-explore-more">
            EXPLORE MORE
          </Link>
        </div>
      </section>

      {/* 4. SECTION 2: TRENDING POSTERS (SINGLE LINE - 5 POSTERS ONLY) */}
      <section className="home-poster-section">
        <div className="poster-section-header">
          <h2 className="stencil-heading">TRENDING POSTERS</h2>
          <span className="stencil-subheading">HOT DROPS</span>
        </div>

        <div className="poster-single-line-carousel-wrap">
          <div className="poster-single-line-track">
            {(isLoading || trending.length === 0) ? (
              [1, 2, 3, 4, 5].map((n) => (
                <div key={n} className="single-line-poster-item">
                  <ProductCardSkeleton />
                </div>
              ))
            ) : (
              trending.map((product) => (
                <div key={product.id} className="single-line-poster-item">
                  <ProductCard product={product} onAdded={notify} />
                </div>
              ))
            )}
          </div>
        </div>

        <div className="explore-more-wrap">
          <Link href="/collections/posters" className="btn-explore-more">
            EXPLORE MORE
          </Link>
        </div>
      </section>

      {/* 5. SECTION 3: BEST SELLING WALL ART (hidden when there is no wall art yet) */}
      {(isLoading || bestSellingWallArt.length > 0) && (
        <section className="home-poster-section">
          <div className="poster-section-header">
            <h2 className="stencil-heading">BEST SELLING WALL ART</h2>
            <span className="stencil-subheading">CANVAS FAVOURITES</span>
          </div>

          <div className="poster-single-line-carousel-wrap">
            <div className="poster-single-line-track">
              {(isLoading && bestSellingWallArt.length === 0) ? (
                [1, 2, 3, 4, 5].map((n) => (
                  <div key={n} className="single-line-poster-item">
                    <ProductCardSkeleton />
                  </div>
                ))
              ) : (
                bestSellingWallArt.map((product) => (
                  <div key={product.id} className="single-line-poster-item">
                    <ProductCard product={product} onAdded={notify} />
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="explore-more-wrap">
            <Link href="/collections/wall-art" className="btn-explore-more">
              EXPLORE MORE
            </Link>
          </div>
        </section>
      )}

      {/* 5b. SECTION 3B: TRENDING WALL ART (items the admin marks Trending) */}
      {(isLoading || trendingWallArt.length > 0) && (
        <section className="home-poster-section">
          <div className="poster-section-header">
            <h2 className="stencil-heading">TRENDING WALL ART</h2>
            <span className="stencil-subheading">FRESH ON THE WALL</span>
          </div>

          <div className="poster-single-line-carousel-wrap">
            <div className="poster-single-line-track">
              {(isLoading && trendingWallArt.length === 0) ? (
                [1, 2, 3, 4, 5].map((n) => (
                  <div key={n} className="single-line-poster-item">
                    <ProductCardSkeleton />
                  </div>
                ))
              ) : (
                trendingWallArt.map((product) => (
                  <div key={product.id} className="single-line-poster-item">
                    <ProductCard product={product} onAdded={notify} />
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="explore-more-wrap">
            <Link href="/collections/wall-art" className="btn-explore-more">
              EXPLORE MORE
            </Link>
          </div>
        </section>
      )}

      {/* 5c. ONE SECTION PER AVAILABLE PRODUCT TYPE (Bean Bags, Flags, Wall Mounts, ...) */}
      {decorSections.map((sec) => (
        <section key={sec.slug} className="home-poster-section">
          <div className="poster-section-header">
            <h2 className="stencil-heading">{sec.name.toUpperCase()}</h2>
            <span className="stencil-subheading">SHOP {sec.name.toUpperCase()}</span>
          </div>

          <div className="poster-single-line-carousel-wrap">
            <div className="poster-single-line-track">
              {sec.items.map((product) => (
                <div key={product.id} className="single-line-poster-item">
                  <ProductCard product={product} onAdded={notify} />
                </div>
              ))}
            </div>
          </div>

          <div className="explore-more-wrap">
            <Link href={`/collections/${sec.slug}`} className="btn-explore-more">
              EXPLORE MORE
            </Link>
          </div>
        </section>
      ))}

      {/* 6. SECTION 4: DESIGN YOUR OWN (CUSTOM CATEGORIES - PAGE 4) */}
      <section className="home-custom-print-section">
        <div className="poster-section-header">
          <h2 className="stencil-heading dark-title">DESIGN YOUR OWN</h2>
          <span className="stencil-subheading dot-subheading">• PREMIUM CUSTOM PRINTS •</span>
        </div>

        <div
          className="custom-orders-grid-three"
          ref={customTrackRef}
          onScroll={handleCustomScroll}
        >
          {customCategories.map((item, idx) => (
            <div
              key={item.id}
              className={`custom-photobooth-preview-card ${customSlideIndex === idx ? 'card-active-mobile' : ''} ${!item.available ? 'opacity-90' : ''}`}
            >
              {item.available ? (
                <Link href={item.link} className="photobooth-img-link">
                  <img
                    src={item.image}
                    alt={item.title}
                    width="485"
                    height="325"
                    loading="lazy"
                    className="photobooth-preview-img"
                  />
                </Link>
              ) : (
                <div className="photobooth-img-link relative cursor-not-allowed select-none">
                  <img
                    src={item.image}
                    alt={item.title}
                    width="485"
                    height="325"
                    loading="lazy"
                    className="photobooth-preview-img opacity-95"
                  />
                </div>
              )}
              <div className="photobooth-details">
                <h3 className="photobooth-title">{item.title}</h3>
                {item.available ? (
                  <Link href={item.link} className="btn-design-now">
                    DESIGN NOW
                  </Link>
                ) : (
                  <span className="btn-design-now opacity-60 cursor-not-allowed select-none bg-neutral-200 text-neutral-600 border border-neutral-300">
                    COMING SOON
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="custom-pagination-nav">
          <button
            type="button"
            className="pagination-arrow"
            aria-label="Previous custom print"
            onClick={() => handleCustomSlide('prev')}
          >
            &lt;
          </button>
          <span className="pagination-current">{customSlideIndex + 1}</span>
          <span className="pagination-slash">/</span>
          <span className="pagination-total">{customCategories.length}</span>
          <button
            type="button"
            className="pagination-arrow"
            aria-label="Next custom print"
            onClick={() => handleCustomSlide('next')}
          >
            &gt;
          </button>
        </div>
      </section>

      <Toast message={toast} />
    </main>
  );
}

const categoryTeasers: Record<string, { title: string; subtitle: string; priceEstimate: string }[]> = {
  paintings: [
    { title: 'Monochrome Texture No. 1', subtitle: 'Heavy Body Acrylic on Gallery Canvas', priceEstimate: 'Rs. 1,499' },
    { title: 'Golden Hour Horizon', subtitle: 'Oil Paint & 24K Leaf Accent', priceEstimate: 'Rs. 1,899' },
    { title: 'Abstract Terra Cotta Wave', subtitle: 'Textured Archival Linen', priceEstimate: 'Rs. 1,299' },
    { title: 'Minimalist Botanical Study', subtitle: 'Ink & Raw Canvas Gallery Wrap', priceEstimate: 'Rs. 1,199' },
  ],
  flags: [
    { title: 'Monaco Grand Prix 1974', subtitle: 'Vintage Motorsport Wall Tapestry', priceEstimate: 'Rs. 499' },
    { title: 'The Great Wave Indigo', subtitle: 'Traditional Japanese Tapestry', priceEstimate: 'Rs. 549' },
    { title: 'Cyberpunk Neo Tokyo Flag', subtitle: 'UV Reactive Aesthetic Wall Flag', priceEstimate: 'Rs. 599' },
    { title: 'Abbey Road Studio Tribute', subtitle: 'Vintage Rock Wall Tapestry', priceEstimate: 'Rs. 499' },
  ],
  'bean-bags': [
    { title: 'Velvet Cloud Lounger XL', subtitle: 'High Density Ergonomic Bean Bag', priceEstimate: 'Rs. 2,499' },
    { title: 'Ribbed Corduroy Slouch Pod', subtitle: 'Ultra-Soft Living Room Lounger', priceEstimate: 'Rs. 2,199' },
    { title: 'Charcoal Gaming Recliner Bag', subtitle: 'With Headrest & Side Pocket', priceEstimate: 'Rs. 2,899' },
    { title: 'Pecan Vegan Leather Lounger', subtitle: 'Waterproof Luxury Aesthetic Bean Bag', priceEstimate: 'Rs. 3,299' },
  ],
  cushions: [
    { title: 'Plush Velvet Aesthetic Cushion', subtitle: 'Ultra-Soft Geometric Throw Pillow', priceEstimate: 'Rs. 499' },
    { title: 'Textured Bouclé Accent Cushion', subtitle: 'Premium Modern Minimalist Pillow', priceEstimate: 'Rs. 699' },
    { title: 'Woven Bohemian Fringe Cushion', subtitle: 'Heavy Organic Cotton Pillow Case', priceEstimate: 'Rs. 599' },
    { title: 'Charcoal Minimalist Studio Cushion', subtitle: 'Luxury Velvet Sofa & Bed Accent', priceEstimate: 'Rs. 799' },
  ],
  couches: [
    { title: 'Modular Cloud Sectional Couch', subtitle: 'Ultra-Deep Velvet Minimalist Sofa', priceEstimate: 'Rs. 14,999' },
    { title: 'Bouclé Curved 3-Seater Couch', subtitle: 'Sculptural Organic Living Room Couch', priceEstimate: 'Rs. 18,499' },
    { title: 'Caramel Top-Grain Leather Couch', subtitle: 'Mid-Century Retro Statement Sofa', priceEstimate: 'Rs. 22,999' },
    { title: 'Charcoal Minimalist Studio Couch', subtitle: 'Ergonomic Japanese Low Profile Sofa', priceEstimate: 'Rs. 16,999' },
  ],
  mirrors: [
    { title: 'Wavy Ripple Full Body Mirror', subtitle: 'Curved Velvet Frame 160x60cm', priceEstimate: 'Rs. 3,499' },
    { title: 'Minimalist Arch Vanity Mirror', subtitle: 'Brushed Brass Metal Trim', priceEstimate: 'Rs. 1,899' },
    { title: 'Asymmetrical Pebble Wall Mirror', subtitle: 'Beveled Edge Float Mount', priceEstimate: 'Rs. 1,599' },
    { title: 'Sunburst Accent Halo Mirror', subtitle: 'Antique Gold Statement Piece', priceEstimate: 'Rs. 2,199' },
  ],
  tables: [
    { title: 'Nordic Oak Floating Side Table', subtitle: 'Solid White Oak Bedside Accent', priceEstimate: 'Rs. 1,999' },
    { title: 'Smoked Fluted Glass Coffee Table', subtitle: 'Tempered Glass with Matte Black Legs', priceEstimate: 'Rs. 3,999' },
    { title: 'Lucite Minimalist Acrylic Cube', subtitle: 'Ultra Clear Gallery Display Stand', priceEstimate: 'Rs. 2,799' },
    { title: 'Brutalist Concrete Pedestal', subtitle: 'Architectural Accent End Table', priceEstimate: 'Rs. 3,499' },
  ],
  'tables-chairs': [
    { title: 'Nordic Oak Dining & Study Table', subtitle: 'Solid White Oak Finish Table', priceEstimate: 'Rs. 4,999' },
    { title: 'Smoked Fluted Glass Accent Table', subtitle: 'Tempered Glass with Matte Black Legs', priceEstimate: 'Rs. 3,999' },
    { title: 'Ergonomic Rattan Lounge Chair', subtitle: 'Curved Teak & Natural Cane Chair', priceEstimate: 'Rs. 3,499' },
    { title: 'Bouclé Accent Dining Armchair', subtitle: 'Sculptural Modern Dining & Desk Chair', priceEstimate: 'Rs. 2,999' },
  ],
  curtains: [
    { title: 'Embroidered Floral Sheer Drapes', subtitle: 'Light-Filtering Vintage Tassel Curtains', priceEstimate: 'Rs. 1,299' },
    { title: 'Heavy Thermal Velvet Blackout Curtains', subtitle: 'Room Darkening Soundproof Window Drape', priceEstimate: 'Rs. 1,799' },
    { title: 'Natural French Linen Window Panel', subtitle: 'Textured Flowing Luxury Drapes', priceEstimate: 'Rs. 1,499' },
    { title: 'Aesthetic Bohemian Fringe Curtains', subtitle: 'Cotton Slub Window Drapery Set', priceEstimate: 'Rs. 1,199' },
  ],
  'wall-mounts': [
    { title: 'Solid Oak Floating Print Ledge', subtitle: '100cm Gallery Display Shelf', priceEstimate: 'Rs. 799' },
    { title: 'Brushed Brass Poster Brackets', subtitle: '4-Piece Clamp Display Set', priceEstimate: 'Rs. 599' },
    { title: 'Magnetic Teak Print Hanger Rail', subtitle: 'Quick-Change Poster Frame Bar', priceEstimate: 'Rs. 399' },
    { title: 'Modular Vinyl Record Wall Mounts', subtitle: '6-Pack Clear Acrylic Display', priceEstimate: 'Rs. 699' },
  ],
  'rugs-carpets': [
    { title: 'Moroccan Diamond Berber Rug', subtitle: 'Hand-Tufted Plush Wool 4x6 ft', priceEstimate: 'Rs. 2,999' },
    { title: 'Minimalist Wavy Line Mat', subtitle: 'Non-Slip Bedside Runner 2x5 ft', priceEstimate: 'Rs. 1,199' },
    { title: 'Retro Sage Checkered Area Rug', subtitle: 'Ultra-Soft Low Pile Modern Rug', priceEstimate: 'Rs. 2,499' },
    { title: 'Terracotta Contour Abstract Rug', subtitle: 'Custom Shaped Hand-Carved Rug', priceEstimate: 'Rs. 3,299' },
  ],
};

export function CollectionPage({ bestsellers = false }: { bestsellers?: boolean; [key: string]: any } = {}) {
  const params = useParams<{ slug?: string }>();
  const [, navigate] = useLocation();
  const [viewMode, setViewMode] = useState<'double' | 'single'>('double');
  const [toast, setToast] = useState('');
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [selectedSort, setSelectedSort] = useState('featured');
  const [minPrice, setMinPrice] = useState(0);
  const [maxPrice, setMaxPrice] = useState(1000);
  const [vipContact, setVipContact] = useState('');
  const [vipDone, setVipDone] = useState(false);

  const slugParam = params.slug;
  const { products: liveProducts, isLoading } = useLiveProductsWithStatus();
  const computedCategories = useMemo(() => getStoreCategories(liveProducts), [liveProducts]);

  // Active sub-slug for posters (handles spaces, hyphens, %20, etc.)
  const rawSlug = slugParam ? decodeURIComponent(slugParam).trim().toLowerCase() : '';
  const normalizedSlug = rawSlug.replace(/[\s_]+/g, '-');

  const matchedCategory = computedCategories.find((c) => c.slug === normalizedSlug || c.slug === rawSlug);

  const isPostersActive = !matchedCategory || matchedCategory.slug === 'posters';
  const isCategoryAvailable = matchedCategory ? Boolean(matchedCategory.available) : true;
  const isDisplayingActiveStorefront = isCategoryAvailable || isPostersActive;

  const activeCategory: StoreCategory = matchedCategory || computedCategories[0] || storeCategories[0];

  // Wall art themes (like poster categories): /collections/wall-art?cat=pop-art
  const isWallArtPage = matchedCategory?.slug === 'wall-art';
  const searchString = useSearch();
  const requestedWallArtCat = new URLSearchParams(searchString).get('cat') || 'all';
  const wallArtCategoryList = useMemo(() => getWallArtCategoryList(liveProducts || []), [liveProducts]);
  const activeWallArtCat = wallArtCategoryList.some((c) => c.slug === requestedWallArtCat) ? requestedWallArtCat : 'all';

  const activePosterSubSlug = bestsellers
    ? 'bestsellers'
    : normalizedSlug === 'posters' || normalizedSlug === 'all' || !normalizedSlug
    ? 'all'
    : normalizedSlug === 'football' || normalizedSlug === 'cricket'
    ? 'sports'
    : normalizedSlug === 'automotive'
    ? 'automative'
    : normalizedSlug === 'marvel' || normalizedSlug === 'dc' || normalizedSlug === 'marvel-dc'
    ? 'marvel-dc'
    : normalizedSlug;

  const notify = (title: string) => {
    setToast(`${title} added to your bag`);
    window.setTimeout(() => setToast(''), 2400);
  };

  const [dynamicCats, setDynamicCats] = useState<DynamicPosterCategory[]>(getDynamicPosterCategories);

  const pillsTrackRef = useRef<HTMLDivElement>(null);
  const [canScrollPillsLeft, setCanScrollPillsLeft] = useState(false);
  const [canScrollPillsRight, setCanScrollPillsRight] = useState(false);

  const checkPillsScroll = () => {
    const el = pillsTrackRef.current;
    if (!el) return;
    setCanScrollPillsLeft(el.scrollLeft > 10);
    setCanScrollPillsRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 10);
  };

  useEffect(() => {
    const el = pillsTrackRef.current;
    if (!el) return;
    checkPillsScroll();
    el.addEventListener('scroll', checkPillsScroll, { passive: true });
    window.addEventListener('resize', checkPillsScroll);
    return () => {
      el.removeEventListener('scroll', checkPillsScroll);
      window.removeEventListener('resize', checkPillsScroll);
    };
  }, [dynamicCats]);

  const scrollPills = (direction: 'left' | 'right') => {
    const el = pillsTrackRef.current;
    if (!el) return;
    const amount = direction === 'left' ? -320 : 320;
    el.scrollBy({ left: amount, behavior: 'smooth' });
  };

  useEffect(() => {
    const handler = () => {
      setDynamicCats(getDynamicPosterCategories());
    };
    window.addEventListener('dungeons:categories-updated', handler);
    return () => window.removeEventListener('dungeons:categories-updated', handler);
  }, []);

  const posterSubCategories = useMemo(() => {
    const list = [
      { slug: 'all', label: 'All Posters' },
      ...dynamicCats.map((c) => ({ slug: c.slug, label: c.title })),
    ];
    const seen = new Set(list.map((c) => c.slug));
    liveProducts.forEach((p) => {
      const pCat = p.category?.trim();
      if (pCat && isPosterCategory(pCat)) {
        const slug = pCat.toLowerCase().replace(/ & /g, '-').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        if (slug && !seen.has(slug)) {
          list.push({ slug, label: pCat });
          seen.add(slug);
        }
      }
    });
    return list;
  }, [dynamicCats, liveProducts]);

  const currentCategoryLabel = !isDisplayingActiveStorefront
    ? `${activeCategory.name} — COMING SOON`
    : !isPostersActive && matchedCategory
    ? matchedCategory.name.toUpperCase()
    : activePosterSubSlug === 'bestsellers'
    ? 'BEST SELLING POSTERS'
    : activePosterSubSlug === 'all'
    ? 'ALL AVAILABLE POSTERS'
    : collections.find((c) => c.slug === activePosterSubSlug)?.title || 'POSTER PRINTS';

  const filteredProducts = useMemo(() => {
    if (!isDisplayingActiveStorefront) return [];
    let list = liveProducts;

    const normalizeCat = (val: string) => {
      const s = (val || '')
        .toLowerCase()
        .trim()
        .replace(/ & /g, '-')
        .replace(/[&]/g, '')
        .replace(/[\s_]+/g, '-')
        .replace(/-+/g, '-');
      if (s === 'football' || s === 'cricket') return 'sports';
      if (s === 'automotive' || s === 'automative') return 'automative';
      if (s === 'marvel' || s === 'dc' || s === 'marvel-dc' || s === 'marvel--dc') return 'marvel-dc';
      return s;
    };

    const otherCircleSlugs = new Set([
      'wall-art', 'wall-mounts', 'bean-bags', 'flags', 'mirrors',
      'couches', 'tables-chairs', 'curtains', 'rugs-carpets'
    ]);

    if (!isPostersActive && matchedCategory) {
      // Dedicated product page for specific circle category e.g. Wall Art, Bean Bags, Wall Mounts
      const targetSlug = matchedCategory.slug.toLowerCase().replace(/[\s_]+/g, '-');
      const targetName = matchedCategory.name.toLowerCase().replace(/[\s_]+/g, '-');

      list = liveProducts.filter((p) => {
        const cat = normalizeCat(p.category);
        const col = normalizeCat(p.collection);
        if (cat === targetSlug || cat === targetName) return true;
        if (col === targetSlug || col === targetName) return true;
        if (Array.isArray(p.tags) && p.tags.some((t) => {
          const normT = normalizeCat(t);
          return normT === targetSlug || normT === targetName;
        })) return true;
        return false;
      });
      if (isWallArtPage && activeWallArtCat !== 'all') {
        list = list.filter((p) => getWallArtCategory(p) === activeWallArtCat);
      }
    } else if (activePosterSubSlug === 'bestsellers') {
      // Best Selling Posters: posters only (wall art, bean bags, flags... have their own pages)
      list = liveProducts.filter((p) => {
        if (!p.bestseller) return false;
        const cat = normalizeCat(p.category);
        const col = normalizeCat(p.collection);
        return isPosterCategory(p.category) && !otherCircleSlugs.has(cat) && !otherCircleSlugs.has(col);
      });
    } else if (activePosterSubSlug !== 'all') {
      const targetSlug = activePosterSubSlug.toLowerCase();
      list = liveProducts.filter((p) => {
        const cat = normalizeCat(p.category);
        const col = normalizeCat(p.collection);
        if (!isPosterCategory(p.category) || otherCircleSlugs.has(cat) || otherCircleSlugs.has(col)) return false;
        if (col === targetSlug || cat === targetSlug) return true;
        if (Array.isArray(p.tags) && p.tags.some((t) => typeof t === 'string' && normalizeCat(t) === targetSlug)) {
          return true;
        }
        return false;
      });
    } else {
      // "all" posters - exclude other non-poster circle categories
      list = liveProducts.filter((p) => {
        const cat = normalizeCat(p.category);
        const col = normalizeCat(p.collection);
        return !otherCircleSlugs.has(cat) && !otherCircleSlugs.has(col);
      });
    }

    // The slider's top value (₹1000+) is labelled "All Prices": it must not hide pricier items (wall art, mirrors, couches).
    list = list.filter((p) => p.price >= minPrice && (maxPrice >= 1000 || p.price <= maxPrice));

    if (selectedSort === 'low') return [...list].sort((a, b) => a.price - b.price);
    if (selectedSort === 'high') return [...list].sort((a, b) => b.price - a.price);
    if (selectedSort === 'rating') return [...list].sort((a, b) => b.rating - a.rating);

    return [...list].sort((a, b) => {
      const rankA = getProductTierRank(a);
      const rankB = getProductTierRank(b);
      if (rankA !== rankB) return rankA - rankB;
      if (b.rating !== a.rating) return b.rating - a.rating;
      return a.id.localeCompare(b.id);
    });
  }, [liveProducts, isDisplayingActiveStorefront, isPostersActive, matchedCategory, activePosterSubSlug, minPrice, maxPrice, selectedSort, isWallArtPage, activeWallArtCat]);

  const handleVipSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (vipContact.trim()) {
      setVipDone(true);
      setToast(`You are on the VIP waitlist for ${activeCategory.name}!`);
      window.setTimeout(() => setToast(''), 3000);
    }
  };

  const teasers = categoryTeasers[activeCategory.slug] || [
    { title: 'Collector Edition Piece 01', subtitle: 'Crafted with premium materials', priceEstimate: 'Coming Soon' },
    { title: 'Collector Edition Piece 02', subtitle: 'Exclusive initial launch batch', priceEstimate: 'Coming Soon' },
    { title: 'Collector Edition Piece 03', subtitle: 'Curated aesthetic studio design', priceEstimate: 'Coming Soon' },
    { title: 'Collector Edition Piece 04', subtitle: 'Limited first run release', priceEstimate: 'Coming Soon' },
  ];

  return (
    <main className="postgenz-collection-page">
      {/* 3. CONDITIONAL CONTENT: ACTIVE PRODUCT STOREFRONT VS COMING SOON SHOWCASE */}
      {isDisplayingActiveStorefront ? (
        <>
          {/* POSTER SUB-CATEGORY FILTER TABS (FOR POSTERS) OR CATEGORY HEADER (FOR OTHER CIRCLE CATEGORIES) */}
          {isPostersActive ? (
            <div className="category-pills-bar">
              {canScrollPillsLeft && (
                <button
                  type="button"
                  className="pills-scroll-arrow pills-scroll-prev"
                  onClick={() => scrollPills('left')}
                  aria-label="Scroll left"
                >
                  <ChevronLeft size={18} strokeWidth={2.5} />
                </button>
              )}

              <div ref={pillsTrackRef} className="category-pills-scroll">
                {posterSubCategories.map((sub) => {
                  const isActive =
                    sub.slug === activePosterSubSlug ||
                    (sub.slug === 'all' && (activePosterSubSlug === 'all' || !activePosterSubSlug));
                  const href = sub.slug === 'all' ? '/collections/posters' : `/collections/${sub.slug}`;
                  return (
                    <Link
                      key={sub.slug}
                      href={href}
                      className={`category-filter-pill ${isActive ? 'pill-active' : ''}`}
                    >
                      {sub.label}
                    </Link>
                  );
                })}
              </div>

              {canScrollPillsRight && (
                <button
                  type="button"
                  className="pills-scroll-arrow pills-scroll-next"
                  onClick={() => scrollPills('right')}
                  aria-label="Scroll right"
                >
                  <ChevronRight size={18} strokeWidth={2.5} />
                </button>
              )}
            </div>
          ) : (
            <div className="collection-top-header" style={{ marginBottom: '16px', textAlign: 'center', paddingTop: '6px' }}>
              <h1 className="collection-main-title" style={{ textTransform: 'uppercase', letterSpacing: '0.04em', fontSize: '24px', fontWeight: 900 }}>
                {activeCategory.name}
              </h1>
              {isWallArtPage && (
                <div className="category-pills-bar wall-art-pills-bar">
                  <div className="category-pills-scroll">
                    {[{ slug: 'all', name: 'All Wall Art' }, ...wallArtCategoryList].map((c) => (
                      <Link
                        key={c.slug}
                        href={c.slug === 'all' ? '/collections/wall-art' : `/collections/wall-art?cat=${c.slug}`}
                        className={`category-filter-pill ${activeWallArtCat === c.slug ? 'pill-active' : ''}`}
                      >
                        {c.name}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* FILTER & VIEW TOOLBAR */}
          <div className="filter-view-toolbar">
            <button
              type="button"
              className="toolbar-filter-btn"
              onClick={() => setFilterDrawerOpen(true)}
            >
              <SlidersHorizontal size={16} />
              <span>FILTER & SORT</span>
            </button>

            <div className="view-mode-toggles">
              <button
                type="button"
                className={`view-mode-btn ${viewMode === 'single' ? 'active-view' : ''}`}
                aria-label="Single column layout"
                onClick={() => setViewMode('single')}
              >
                <Square size={18} />
              </button>
              <button
                type="button"
                className={`view-mode-btn ${viewMode === 'double' ? 'active-view' : ''}`}
                aria-label="Two column grid layout"
                onClick={() => setViewMode('double')}
              >
                <LayoutGrid size={18} />
              </button>
            </div>
          </div>

          {/* PRODUCT GRID */}
          <section className="collection-products-section">
            {isLoading && filteredProducts.length === 0 ? (
              <div className={`collection-grid-container ${viewMode === 'single' ? 'single-col-grid' : 'four-col-laptop-grid'}`}>
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <ProductCardSkeleton key={n} />
                ))}
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="empty-state">
                <p>No products found in {activeCategory.name} matching this filter.</p>
                <Link href="/collections/posters" className="button postgenz-btn">
                  Explore All Posters
                </Link>
              </div>
            ) : (
              <div className={`collection-grid-container ${viewMode === 'single' ? 'single-col-grid' : 'four-col-laptop-grid'}`}>
                {filteredProducts.map((product) => (
                  <ProductCard key={product.id} product={product} onAdded={notify} />
                ))}
              </div>
            )}
          </section>
        </>
      ) : (
        /* COMING SOON CATEGORY SHOWCASE */
        <section className="category-coming-soon-showcase">
          <div className="cs-hero-card">
            <div className="cs-hero-img-wrap">
              <img
                src={activeCategory.image}
                alt={activeCategory.name}
                className="cs-hero-img"
              />
              <div className="cs-glass-badge">
                COMING SOON
              </div>
            </div>

            <div className="cs-hero-body">
              <div className="cs-kicker-badge">
                <Sparkles size={13} />
                <span>PRE-LAUNCH DROP • IN DEVELOPMENT</span>
              </div>
              <h2 className="cs-hero-title">{activeCategory.name} Collection</h2>
              <p className="cs-hero-desc">
                {activeCategory.description || `Our master-crafted ${activeCategory.name} lineup is currently in production. We are curating the finest materials and designs to bring you aesthetic perfection.`}
              </p>

              <div className="cs-features-list">
                <div className="cs-feature-item">
                  <Check size={16} className="text-emerald-600" />
                  <span>Curated luxury materials & master design craftsmanship</span>
                </div>
                <div className="cs-feature-item">
                  <Check size={16} className="text-emerald-600" />
                  <span>Flat 15% VIP Early-Bird launch discount code</span>
                </div>
                <div className="cs-feature-item">
                  <Check size={16} className="text-emerald-600" />
                  <span>First access notification before public drop</span>
                </div>
              </div>

              <div className="cs-vip-box">
                <div className="cs-vip-prompt">Get Notified When {activeCategory.name} Launches:</div>
                {vipDone ? (
                  <div className="cs-vip-success">
                    <Check size={18} />
                    <span>You're on the VIP waitlist! We will notify you first when {activeCategory.name} drops.</span>
                  </div>
                ) : (
                  <form onSubmit={handleVipSubmit} className="cs-vip-form">
                    <input
                      type="text"
                      placeholder="Enter your email or WhatsApp number"
                      value={vipContact}
                      onChange={(e) => setVipContact(e.target.value)}
                      required
                      className="cs-vip-input"
                    />
                    <button type="submit" className="cs-vip-btn">
                      Notify Me
                    </button>
                  </form>
                )}
              </div>

              <div className="cs-action-row">
                <Link href="/collections/posters" className="btn-back-to-posters">
                  Explore Posters (Available Now) →
                </Link>
              </div>
            </div>
          </div>

          {/* TEASERS PREVIEW GRID */}
          <div className="cs-teasers-section">
            <div className="cs-teasers-header">
              <h3 className="cs-teasers-title">Upcoming {activeCategory.name} Teasers</h3>
              <p className="cs-teasers-subtitle">Sneak peek preview of designs dropping in our initial launch batch</p>
            </div>

            <div className="cs-teasers-grid">
              {teasers.map((teaser, idx) => (
                <div key={idx} className="cs-teaser-card">
                  <div className="cs-teaser-thumb-wrap">
                    <img
                      src={activeCategory.image}
                      alt={teaser.title}
                      className="cs-teaser-bg-img"
                    />
                    <div className="cs-teaser-badge-overlay">
                      <span className="cs-teaser-badge">COMING SOON</span>
                    </div>
                  </div>
                  <div className="cs-teaser-body">
                    <strong className="cs-teaser-item-title">{teaser.title}</strong>
                    <span className="cs-teaser-item-sub">{teaser.subtitle}</span>
                    <span className="cs-teaser-price-est">Est: {teaser.priceEstimate}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* FILTER & SORT BOTTOM SHEET / DRAWER */}
      {filterDrawerOpen && (
        <div className="filter-drawer-backdrop" onClick={() => setFilterDrawerOpen(false)}>
          <aside className="filter-drawer-bottom-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="filter-sheet-drag-handle" aria-hidden="true" />

            <div className="filter-sheet-header">
              <div className="filter-sheet-title">
                <SlidersHorizontal size={18} className="text-gray-900" />
                <span>FILTER & SORT</span>
              </div>
              <div className="filter-sheet-header-actions">
                <button
                  type="button"
                  className="filter-reset-btn"
                  onClick={() => {
                    setSelectedSort('featured');
                    setMaxPrice(1000);
                    setMinPrice(0);
                  }}
                >
                  Reset All
                </button>
                <button
                  type="button"
                  className="filter-close-btn"
                  onClick={() => setFilterDrawerOpen(false)}
                  aria-label="Close filters"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            <div className="filter-sheet-body">
              {/* 1. SORT BY OPTIONS */}
              <div className="filter-section">
                <label className="filter-section-title">SORT POSTERS BY</label>
                <div className="filter-pills-grid">
                  {[
                    { id: 'featured', label: 'Featured' },
                    { id: 'low', label: 'Price: Low to High' },
                    { id: 'high', label: 'Price: High to Low' },
                    { id: 'rating', label: 'Highest Rated' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`filter-choice-pill ${selectedSort === opt.id ? 'active-choice' : ''}`}
                      onClick={() => setSelectedSort(opt.id)}
                    >
                      <span>{opt.label}</span>
                      {selectedSort === opt.id && <Check size={14} className="choice-check" />}
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. PRICE RANGE */}
              <div className="filter-section">
                <div className="filter-section-header-row">
                  <label className="filter-section-title">PRICE BUDGET</label>
                  <span className="filter-price-highlight">
                    {maxPrice >= 1000 ? 'All Prices' : `Up to ₹${maxPrice}`}
                  </span>
                </div>

                {/* Quick Presets */}
                <div className="filter-presets-row">
                  {[
                    { label: 'All', max: 1000 },
                    { label: 'Under ₹150', max: 150 },
                    { label: 'Under ₹250', max: 250 },
                    { label: 'Under ₹500', max: 500 },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      className={`preset-pill ${maxPrice === preset.max ? 'preset-active' : ''}`}
                      onClick={() => setMaxPrice(preset.max)}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                {/* Interactive Slider */}
                <div className="filter-slider-wrap">
                  <input
                    type="range"
                    min="50"
                    max="1000"
                    step="25"
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(Number(e.target.value))}
                    className="filter-range-input"
                  />
                  <div className="slider-range-labels">
                    <span>₹50</span>
                    <span>₹1,000+</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="filter-sheet-footer">
              <button
                type="button"
                className="btn-apply-filters"
                onClick={() => setFilterDrawerOpen(false)}
              >
                SHOW {filteredProducts.length} {filteredProducts.length === 1 ? 'POSTER' : 'POSTERS'}
              </button>
            </div>
          </aside>
        </div>
      )}

      <Toast message={toast} />
    </main>
  );
}

export function ProductPage() {
  const { slug } = useParams<{ slug: string }>();
  const { products: liveProducts, isLoading } = useLiveProductsWithStatus();
  const cachedProduct = liveProducts.find((p) => p.slug === slug || p.id === slug) || getProduct(slug);

  // The catalog is cached in the browser for up to 30 minutes. Fetch a single
  // product directly when it is missing (e.g. a seller listing approved minutes ago).
  const [fetched, setFetched] = useState<{ slug: string; product: Product | null } | null>(null);
  useEffect(() => {
    if (cachedProduct || !slug) return;
    let alive = true;
    fetch(`/api/products/${encodeURIComponent(slug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (alive) setFetched({ slug, product: d?.product ? transformDbProductToFrontend(d.product) : null });
      })
      .catch(() => {
        if (alive) setFetched({ slug, product: null });
      });
    return () => {
      alive = false;
    };
  }, [slug, Boolean(cachedProduct)]);
  const product = cachedProduct || (fetched?.slug === slug ? fetched.product || undefined : undefined);
  const fetchingSingle = !cachedProduct && fetched?.slug !== slug;

  if (!product) {
    if (isLoading || fetchingSingle) {
      return (
        <main className="product-page-main max-w-6xl mx-auto px-4 py-8">
          <div className="product-layout-grid grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="skeleton-box" style={{ aspectRatio: '3/4', borderRadius: '16px' }} />
            <div className="flex flex-col gap-4">
              <div className="skeleton-box" style={{ height: '32px', width: '80%' }} />
              <div className="skeleton-box" style={{ height: '24px', width: '40%' }} />
              <div className="skeleton-box" style={{ height: '60px', width: '100%', marginTop: '20px' }} />
              <div className="skeleton-box" style={{ height: '50px', width: '100%', marginTop: '20px' }} />
            </div>
          </div>
        </main>
      );
    }
    return (
      <main className="empty-state max-w-md mx-auto py-16 text-center">
        <h2>Poster Not Found</h2>
        <p className="text-gray-500 mt-2 mb-6">The poster you are looking for is either unavailable or has been removed.</p>
        <Link href="/collections/posters" className="button postgenz-btn">
          Explore All Posters
        </Link>
      </main>
    );
  }

  return <ProductPageContent key={product.id} product={product} liveProducts={liveProducts} />;
}

/** Product detail body. Split out so its hooks never run conditionally after the lookup's early returns. */
function ProductPageContent({ product, liveProducts }: { product: Product; liveProducts: Product[] }) {
  const [, navigate] = useLocation();
  const { cart, wishlist = [] } = useStore();
  // Wall Art Catalog items are sold in Small / Medium / Large; every other product is unchanged.
  const wallArtSizes = getWallArtSizes(product);
  const hasWallArtSizes = wallArtSizes.length > 0;
  // Sizes / frame colours the admin offers for this product; the rest show greyed out
  const availableSizes = getAvailableSizes(product);
  const frameOptions = getFrameColors(product);
  const [selectedSize, setSelectedSize] = useState<PosterSize>(() => getDefaultSize(product));
  const [frameColor, setFrameColor] = useState<WallArtFrameColor>(() => ((frameOptions[0] as WallArtFrameColor) || 'Black'));
  const [quantity, setQuantity] = useState(1);
  const [openAccordion, setOpenAccordion] = useState<string | null>(() =>
    isPosterCategory(product.category) || isWallArtCategory(product.category)
      ? 'features'
      : product.description && product.description.trim()
        ? 'description'
        : 'notes',
  );
  const [sizeChartOpen, setSizeChartOpen] = useState(false);
  const [offerModalOpen, setOfferModalOpen] = useState(false);
  const [toast, setToast] = useState('');

  const isWishlisted = wishlist.includes(product.slug) || wishlist.includes(product.id);

  const toggleWishlist = () => {
    store.toggleWishlist(product.slug);
  };

  const similarProducts = useMemo(() => {
    // Same kind only: posters with posters, wall art with wall art, other products with other products
    const kindOf = (p: Product) => (isWallArtCategory(p.category) ? 'wall-art' : isPosterCategory(p.category) ? 'poster' : 'product');
    const kind = kindOf(product);
    const list = liveProducts.filter((p) => p.id !== product.id && kindOf(p) === kind);
    const sameCategory = list.filter((p) => p.category === product.category || p.collection === product.collection);
    const others = list.filter((p) => p.category !== product.category && p.collection !== product.collection);
    return [...sameCategory, ...others].slice(0, 6);
  }, [liveProducts, product.id, product.category, product.collection]);

  const toggleAccordion = (name: string) => {
    setOpenAccordion(openAccordion === name ? null : name);
  };

  const isPoster = isPosterCategory(product.category);

  // Features / Important Notes / Shipping.
  // Posters and wall art always show the standard text; other products show what the admin wrote
  // (or the standard text until the admin saves some).
  const usesStandardInfo = isPoster || isWallArtCategory(product.category);
  // SEO: this product's own title, description, canonical and share image
  useEffect(() => {
    productPageMeta(product, productKindLabel(product.collection || product.category));
  }, [product.id, product.slug, product.title]);
  const [savedDetails, setSavedDetails] = useState<ProductDetails | null>(null);
  const [detailsReady, setDetailsReady] = useState(false);
  useEffect(() => {
    if (usesStandardInfo) return;
    let cancelled = false;
    fetchProductDetails(product.id).then((d) => {
      if (cancelled) return;
      setSavedDetails(d);
      setDetailsReady(true);
    });
    return () => { cancelled = true; };
  }, [product.id, usesStandardInfo]);
  const pageDetails: ProductDetails = usesStandardInfo
    ? getDefaultProductDetails(isPoster)
    : savedDetails || (detailsReady ? getDefaultProductDetails(isPoster) : { features: [], notes: [], shipping: [] });

  const availableStock = typeof product.stock === 'number' && !isNaN(product.stock)
    ? Math.max(0, product.stock)
    : 50;
  const isOutOfStock = availableStock <= 0;

  const isSized = isPoster || hasWallArtSizes;
  const currentSizePrice = isSized ? getProductSizePrice(product, selectedSize) : (product.price || 999);
  const currentSizeCompare = isSized ? getProductSizeComparePrice(product, selectedSize) : (product.compareAtPrice || Math.round((product.price || 999) * 2));
  const currentSavings = Math.max(0, currentSizeCompare - currentSizePrice);
  const discountPct = currentSizeCompare > currentSizePrice
    ? Math.round(((currentSizeCompare - currentSizePrice) / currentSizeCompare) * 100)
    : 0;

  const handleAddToCart = (buyNow = false) => {
    if (isOutOfStock) {
      setToast(`Sorry, this ${isPoster ? 'poster' : 'product'} is currently out of stock.`);
      window.setTimeout(() => setToast(''), 3000);
      return;
    }

    const currentInCart = cart?.find((i: CartItem) => i.productId === product.id || i.slug === product.slug);
    const currentQty = currentInCart ? currentInCart.quantity : 0;

    if (currentQty >= availableStock) {
      setToast(`You already have all available stock (${availableStock}) in your bag.`);
      window.setTimeout(() => setToast(''), 3000);
      return;
    }

    const addQty = Math.min(quantity, availableStock - currentQty);

    store.addToCart({
      ...(hasWallArtSizes ? { key: `${product.id}-${selectedSize}-${frameColor}`, frameColor } : {}),
      productId: product.id,
      slug: product.slug,
      title: hasWallArtSizes ? `${product.title} (${frameColor} Frame)` : product.title,
      price: currentSizePrice,
      size: isSized ? selectedSize : ('Standard' as any),
      quantity: addQty,
      orientation: product.orientation || 'portrait',
      artTreatment: product.artTreatment || 'default',
    });
    if (buyNow) {
      navigate('/checkout');
    } else {
      setToast(
        hasWallArtSizes
          ? `${product.title} (${selectedSize}, ${frameColor} frame) added to bag!`
          : isSized ? `${product.title} (${selectedSize}) added to bag!` : `${product.title} added to bag!`,
      );
      window.setTimeout(() => setToast(''), 3800);
    }
  };

  // Wall art: show the photo the admin uploaded for the selected frame colour (falls back to the main image)
  const frameImages = useMemo(() => getFrameImages(product), [product]);
  useEffect(() => {
    // Preload the other frame photos so switching colour is instant
    Object.values(frameImages).forEach((url) => {
      if (url) { const img = new Image(); img.src = optimizeCloudinary(url, 800, 85); }
    });
  }, [frameImages]);
  const heroImageSrc = (hasWallArtSizes && frameImages[frameColor]) || product.images?.[0] || 'https://res.cloudinary.com/pyjyrmry/image/upload/v1793349713/dungeons_store_assets/spiderman-product-hero_bafa79.jpg';

  return (
    <main className="postgenz-product-page">
      <div className="product-page-laptop-container">
        {/* 1. MAIN PRODUCT IMAGE WITH BADGE */}
      <section className="product-hero-media-wrap">
        {product.bestseller ? (
          <div className="product-badge-overlay">
            <span className="badge-icon">⚡</span> BEST SELLER
          </div>
        ) : product.newArrival ? (
          <div className="product-badge-overlay product-badge-new">
            <span className="badge-icon">⚡</span> NEW ARRIVALS
          </div>
        ) : (product.trending || product.featured) ? (
          <div className="product-badge-overlay product-badge-trending">
            <span className="badge-icon">🔥</span> TRENDING
          </div>
        ) : null}
        <img
          src={optimizeCloudinary(heroImageSrc, 800, 85)}
          alt={product.title}
          width="600"
          height="800"
          fetchPriority="high"
          loading="eager"
          className="product-hero-real-img"
          onError={(e) => {
            const target = e.currentTarget as HTMLImageElement;
            if (!target.src.includes('poster-01.jpg')) {
              target.src = optimizeCloudinary('https://res.cloudinary.com/pyjyrmry/image/upload/v1793349698/dungeons_store_assets/poster-01_24409e.jpg', 800, 85);
            }
          }}
        />
      </section>

      {/* 2. PRODUCT INFO & DETAILS */}
      <section className="product-primary-details">
        <h1 className="product-page-title">{product.title}</h1>
        {product.soldBy && (
          <p style={{ fontSize: '13px', color: '#64748b', margin: '2px 0 6px' }}>
            Sold by{' '}
            <Link href={`/store/${product.soldBy.slug}`} style={{ color: '#0f172a', fontWeight: 700, textDecoration: 'underline' }}>
              {product.soldBy.name}
            </Link>
          </p>
        )}

        {/* Reviews show only when the admin added a review count above 0 */}
        {(product.reviewsCount === undefined || product.reviewsCount > 0) && (
        <div className="product-stars-row" style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: '4px 0 10px' }}>
          <div style={{ display: 'flex', color: '#f59e0b', fontSize: '15px' }}>
            {[1, 2, 3, 4, 5].map((star) => (
              <span key={star}>
                {(product.rating || 4.9) >= star ? '★' : (product.rating || 4.9) >= star - 0.5 ? '★' : '☆'}
              </span>
            ))}
          </div>
          <span style={{ fontSize: '12px', fontWeight: 800, color: '#1e293b' }}>
            {(product.rating || 4.9).toFixed(1)}
          </span>
          <span style={{ fontSize: '12px', color: '#64748b' }}>
            ({product.reviewsCount !== undefined ? product.reviewsCount : (isPoster ? 148 : 48)} verified ratings)
          </span>
        </div>
        )}

        <div className="product-price-display-row">
          <span className="price-bold">{formatPrice(currentSizePrice)}</span>
          {currentSizeCompare > currentSizePrice && (
            <del className="price-strike">{formatPrice(currentSizeCompare)}</del>
          )}
          {discountPct > 0 && (
            <span className="product-discount-pill">{discountPct}% OFF</span>
          )}
          <InclGst className="incl-gst-block" />
        </div>

        {/* SIZE SELECTOR OR STANDARD PRODUCT BADGE */}
        {isPoster ? (
          <>
            {/* SIZE HEADER WITH SIZE CHART TRIGGER BUTTON */}
            <div className="product-size-header-bar">
              <span className="product-size-heading-title">CHOOSE POSTER SIZE</span>
              <button
                type="button"
                onClick={() => setSizeChartOpen(true)}
                className="view-size-chart-link-ecommerce"
                title="Click to view size guide and dimensions"
              >
                <Ruler size={13} />
                <span>Size Chart</span>
              </button>
            </div>

            {/* 3. SIZE SELECTOR BOXES (A3, A4, A5 - ONLY SIZE TEXT) */}
            <div className="product-size-boxes-row" role="radiogroup" aria-label="Select poster size">
              {(['A3', 'A4', 'A5'] as PosterSize[]).map((sz) => {
                const isOffered = availableSizes.includes(sz);
                const isSelected = isOffered && selectedSize === sz;
                return (
                  <button
                    type="button"
                    key={sz}
                    role="radio"
                    aria-checked={isSelected}
                    aria-disabled={!isOffered}
                    disabled={!isOffered}
                    title={isOffered ? undefined : 'Not available for this poster'}
                    className={`product-size-box-btn ${isSelected ? 'active-size-box' : ''} ${!isOffered ? 'size-unavailable' : ''}`}
                    onClick={() => isOffered && setSelectedSize(sz)}
                  >
                    {sz}
                  </button>
                );
              })}
            </div>
          </>
        ) : hasWallArtSizes ? (
          <>
            {/* FRAME COLOUR */}
            <div className="product-size-header-bar">
              <span className="product-size-heading-title">CHOOSE FRAME COLOR</span>
              <span className="wall-art-frame-picked">{frameColor}</span>
            </div>
            <div className="product-size-boxes-row wall-art-size-row" role="radiogroup" aria-label="Select frame color">
              {WALL_ART_FRAME_COLORS.map((color) => {
                const isActive = frameOptions.includes(color);
                const isSelected = isActive && frameColor === color;
                return (
                  <button
                    type="button"
                    key={color}
                    role="radio"
                    aria-checked={isSelected}
                    aria-disabled={!isActive}
                    disabled={!isActive}
                    title={isActive ? undefined : 'Coming soon'}
                    aria-label={isActive ? `${color} frame` : `${color} frame coming soon`}
                    className={`product-size-box-btn wall-art-size-btn wall-art-color-btn ${isSelected ? 'active-size-box' : ''} ${!isActive ? 'wall-art-size-disabled' : ''}`}
                    onClick={() => isActive && setFrameColor(color)}
                  >
                    <span className="wall-art-color-inner">
                      <span className={`wall-art-frame-swatch swatch-${color.toLowerCase()}`} />
                      <span>{color}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            {/* SIZE: A5 / A4 / A3 like posters; only active sizes are selectable */}
            <div className="product-size-header-bar">
              <span className="product-size-heading-title">CHOOSE CANVAS SIZE</span>
            </div>
            <div className="product-size-boxes-row wall-art-size-row" role="radiogroup" aria-label="Select wall art size">
              {WALL_ART_DISPLAY_SIZES.map((sz) => {
                const isActive = wallArtSizes.includes(sz as PosterSize);
                const isSelected = isActive && selectedSize === sz;
                return (
                  <button
                    type="button"
                    key={sz}
                    role="radio"
                    aria-checked={isSelected}
                    aria-disabled={!isActive}
                    disabled={!isActive}
                    aria-label={isActive ? sz : `${sz} coming soon`}
                    title={isActive ? undefined : 'Coming soon'}
                    className={`product-size-box-btn wall-art-size-btn ${isSelected ? 'active-size-box' : ''} ${!isActive ? 'wall-art-size-disabled' : ''}`}
                    onClick={() => isActive && setSelectedSize(sz as PosterSize)}
                  >
                    <span className="wall-art-size-name">{sz}</span>
                  </button>
                );
              })}
            </div>
          </>
        ) : null}

        {/* 4. QUANTITY STEPPER & ADD TO CART & WISHLIST */}
        <div className="quantity-and-add-row">
          <div className="stepper-box">
            <button
              type="button"
              className="stepper-btn"
              aria-label="Decrease quantity"
              disabled={isOutOfStock}
              onClick={() => setQuantity(Math.max(1, quantity - 1))}
            >
              <Minus size={14} />
            </button>
            <span className="stepper-val">{isOutOfStock ? 0 : quantity}</span>
            <button
              type="button"
              className={`stepper-btn ${quantity >= availableStock ? 'opacity-30 cursor-not-allowed pointer-events-none' : ''}`}
              aria-label="Increase quantity"
              disabled={quantity >= availableStock}
              onClick={() => {
                if (quantity < availableStock) {
                  setQuantity(quantity + 1);
                } else {
                  setToast(`Only ${availableStock} item${availableStock === 1 ? '' : 's'} available in stock.`);
                  window.setTimeout(() => setToast(''), 2500);
                }
              }}
            >
              <Plus size={14} />
            </button>
          </div>

          <button
            type="button"
            disabled={isOutOfStock}
            className={`btn-add-to-cart-cyan ${isOutOfStock ? 'opacity-50 cursor-not-allowed' : ''}`}
            onClick={() => handleAddToCart(false)}
          >
            <ShoppingBag size={18} strokeWidth={2.2} />
            <span>{isOutOfStock ? 'OUT OF STOCK' : 'ADD TO CART'}</span>
          </button>

          <button
            type="button"
            className={`btn-wishlist-pdp ${isWishlisted ? 'wishlist-active' : ''}`}
            aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
            onClick={toggleWishlist}
            title={isWishlisted ? 'Saved in Wishlist' : 'Save to Wishlist'}
          >
            <Heart size={20} fill={isWishlisted ? '#ef4444' : 'none'} color={isWishlisted ? '#ef4444' : '#111827'} />
          </button>
        </div>

        {availableStock === 1 && (
          <div className="mt-2 text-xs font-bold text-amber-700 bg-amber-50 px-3 py-1.5 rounded-lg border border-amber-200 inline-flex items-center gap-1.5">
            <span>⚠️</span>
            <span>Only 1 item left in stock — order soon!</span>
          </div>
        )}

        {/* 5. BUY IT NOW FULL WIDTH */}
        <button
          type="button"
          disabled={isOutOfStock}
          className={`btn-buy-it-now-blue ${isOutOfStock ? 'opacity-50 cursor-not-allowed' : ''}`}
          onClick={() => handleAddToCart(true)}
        >
          <Zap size={18} strokeWidth={2.4} />
          <span>{isOutOfStock ? 'OUT OF STOCK' : 'BUY NOW • FAST CHECKOUT'}</span>
        </button>

        {/* 6. PAYMENT TRUST BADGES */}
        <PaymentTrustBadges />

        {/* 6b. SELLER CARD (marketplace products only) */}

        {/* 7. ACCORDIONS: description, features and shipping are written by the admin / seller; Important Notes are the same for every product */}
        <div className="product-accordions-wrap">
          {/* ACCORDION 1: PRODUCT DESCRIPTION (other products; posters and wall art use accordion 2) */}
          {!usesStandardInfo && product.description && product.description.trim().length > 0 && (
          <div className="accordion-block">
            <button
              type="button"
              className="accordion-toggle-btn"
              onClick={() => toggleAccordion('description')}
            >
              <span>PRODUCT DESCRIPTION</span>
              <span className="accordion-indicator">{openAccordion === 'description' ? '−' : '+'}</span>
            </button>
            {openAccordion === 'description' && (
              <div className="accordion-inner-content">
                <p className="product-description-text" style={{ whiteSpace: 'pre-line', margin: 0 }}>{product.description}</p>
              </div>
            )}
          </div>
          )}

          {/* ACCORDION 2: PRODUCT FEATURES (posters and wall art only: the standard features) */}
          {usesStandardInfo && pageDetails.features.length > 0 && (
          <div className="accordion-block">
            <button
              type="button"
              className="accordion-toggle-btn"
              onClick={() => toggleAccordion('features')}
            >
              <span>PRODUCT DESCRIPTION</span>
              <span className="accordion-indicator">{openAccordion === 'features' ? '−' : '+'}</span>
            </button>
            {openAccordion === 'features' && (
              <div className="accordion-inner-content">
                {product.description && product.description.trim().length > 0 && (
                  <p className="product-description-text" style={{ whiteSpace: 'pre-line', margin: '0 0 12px' }}>{product.description}</p>
                )}
                {pageDetails.features.map((item, idx) => (
                  <div className="feature-item" key={`f-${idx}`}>
                    {item.title && <strong>{item.title}</strong>}
                    {item.text && <p>{item.text}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
          )}

          {/* ACCORDION 3: IMPORTANT NOTES (same replacement policy for every product) */}
          <div className="accordion-block">
            <button
              type="button"
              className="accordion-toggle-btn"
              onClick={() => toggleAccordion('notes')}
            >
              <span>IMPORTANT NOTES</span>
              <span className="accordion-indicator">{openAccordion === 'notes' ? '−' : '+'}</span>
            </button>
            {openAccordion === 'notes' && (
              <div className="accordion-inner-content">
                <p style={{ margin: 0, lineHeight: 1.7 }}>
                  <ReplacementPolicyText />
                </p>
              </div>
            )}
          </div>

          {/* ACCORDION 4: SHIPPING */}
          {pageDetails.shipping.length > 0 && (
          <div className="accordion-block">
            <button
              type="button"
              className="accordion-toggle-btn"
              onClick={() => toggleAccordion('shipping')}
            >
              <span>SHIPPING &amp; DELIVERY</span>
              <span className="accordion-indicator">{openAccordion === 'shipping' ? '−' : '+'}</span>
            </button>
            {openAccordion === 'shipping' && (
              <div className="accordion-inner-content">
                {pageDetails.shipping.map((item, idx) => (
                  <div className="feature-item" key={`s-${idx}`}>
                    {item.title && <strong>{item.title}</strong>}
                    {item.text && <p>{item.text}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
          )}
        </div>



      </section>
    </div>

      {/* 10. YOU MAY ALSO LIKE / SIMILAR PRODUCTS (PAGE 7) */}
      <section className="product-similar-section">
        <div className="poster-section-header">
          <h2 className="stencil-heading">YOU MAY ALSO LIKE</h2>
          <span className="stencil-subheading">{isWallArtCategory(product.category) ? 'SIMILAR WALL ART YOU MIGHT LOVE' : 'SIMILAR POSTERS YOU MIGHT LOVE'}</span>
        </div>

        <div className="similar-products-row-wrap">
          <div className="similar-products-grid">
            {similarProducts.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                onAdded={(title) => {
                  setToast(`${title} added to your bag`);
                  window.setTimeout(() => setToast(''), 3800);
                }}
              />
            ))}
          </div>

          <div className="explore-all-posters-wrap">
            <Link
              href={isWallArtCategory(product.category) ? '/collections/wall-art' : '/collections/posters'}
              className="explore-all-posters-btn"
            >
              <span>{isWallArtCategory(product.category) ? 'EXPLORE ALL WALL ART' : 'EXPLORE ALL POSTERS'}</span>
              <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      {/* HOW TO APPLY OFFER MODAL */}
      {offerModalOpen && (
        <div className="drawer-backdrop" role="presentation" onClick={() => setOfferModalOpen(false)}>
          <div
            className="filter-drawer-bottom-sheet"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '480px' }}
          >
            <div className="filter-drawer-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '20px' }}>🎁</span>
                <span className="filter-drawer-title">HOW TO APPLY LIVE OFFERS</span>
              </div>
              <button
                type="button"
                className="filter-close-btn"
                onClick={() => setOfferModalOpen(false)}
                aria-label="Close offers"
              >
                ✕
              </button>
            </div>
            <div className="filter-drawer-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '10px', padding: '14px' }}>
                <strong style={{ color: '#15803d', fontSize: '14px', display: 'block', marginBottom: '6px' }}>
                  🔥 Live Poster Deals:
                </strong>
                <ul style={{ fontSize: '13px', color: '#166534', listStyleType: 'disc', paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <li><strong>BUY 2 GET 1 FREE</strong> (Add any 3 posters to bag)</li>
                  <li><strong>BUY 3 GET 2 FREE</strong> (Add any 5 posters to bag)</li>
                </ul>
              </div>

              <div>
                <strong style={{ fontSize: '13px', color: '#18181b', display: 'block', marginBottom: '6px' }}>
                  How to check if your offer is applied:
                </strong>
                <ol style={{ fontSize: '13px', color: '#4b5563', listStyleType: 'decimal', paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <li>Choose your preferred posters based on your budget and wall space.</li>
                  <li>Add them to your cart.</li>
                  <li>Open your cart and verify that the discounted price is visible and the correct total number of posters has been added.</li>
                </ol>
              </div>

              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px', fontSize: '12.5px', color: '#64748b' }}>
                💡 Need assistance or custom sizes? Reach us anytime at{' '}
                <a href="mailto:dungeons.support@gmail.com" style={{ color: '#2563eb', fontWeight: 600, textDecoration: 'underline' }}>
                  dungeons.support@gmail.com
                </a>
              </div>
            </div>
            <div className="filter-drawer-footer">
              <button
                type="button"
                className="filter-apply-btn"
                onClick={() => setOfferModalOpen(false)}
              >
                GOT IT, SHOP NOW
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SIZE CHART MODAL */}
      <SizeChartModal isOpen={sizeChartOpen} onClose={() => setSizeChartOpen(false)} />

      <Toast message={toast} />
    </main>
  );
}

/**
 * Custom Wall Art (canvas) sizes and prices.
 * Keep in sync with CUSTOM_PRODUCT_PRICES['custom-wall-art'] in artifacts/api-server/src/lib/pricing.ts.
 */
type WallArtSizeKey = 'A3' | 'A4' | 'A5';
// A4 on sale now; A3 / A5 shown greyed out ("coming soon"). Keep prices in sync with api-server pricing.ts.
const WALL_ART_SIZES: Array<{ key: WallArtSizeKey; label: string; dims: string; price: number; active: boolean }> = [
  { key: 'A3', label: 'A3', dims: '29.7 × 42 cm', price: 0, active: false },
  { key: 'A4', label: 'A4', dims: '21 × 29.7 cm', price: 699, active: true },
  { key: 'A5', label: 'A5', dims: '14.8 × 21 cm', price: 0, active: false },
];

/**
 * Custom printed textiles. Prices must match CUSTOM_PRODUCT_PRICES in artifacts/api-server/src/lib/pricing.ts.
 * `area` is where the customer's image sits on the mockup photo (percent of the image), for the live preview.
 */
type TextileType = 'flag' | 'pillow' | 'bedsheet';
type CustomFormat = 'strip' | 'pocket' | 'poster' | 'wallart' | TextileType;
const CUSTOM_TEXTILES: Array<{
  type: TextileType;
  productId: string;
  name: string;
  cardDesc: string;
  mockup: string;
  sizes: Array<{ key: string; label: string; price: number }>;
  area: { left: number; top: number; width: number; height: number; radius: number };
  features: string[];
  /** true = card shows "Coming Soon" (blurred) and the builder can't be opened */
  comingSoon?: boolean;
}> = [
  {
    type: 'flag',
    productId: 'custom-flag',
    comingSoon: true,
    name: 'Custom Printed Flags',
    cardDesc: 'Your photo, logo or artwork printed on a soft wall flag with metal eyelets, ready to hang.',
    mockup: '/assets/custom-printed-flag.webp',
    sizes: [{ key: '3x2ft', label: '3 × 2 ft', price: 499 }],
    area: { left: 16, top: 16, width: 68, height: 68, radius: 0 },
    features: ['Full-colour print on soft polyester fabric', 'Metal eyelets in the corners for easy hanging', 'Fade-resistant, washable print'],
  },
  {
    type: 'pillow',
    productId: 'custom-pillow-case',
    comingSoon: true,
    name: 'Custom Printed Pillow Case',
    cardDesc: 'Turn a favourite photo into a cushion cover with a hidden zip. Pillow insert not included.',
    mockup: '/assets/custom-printed-pillow-case.webp',
    sizes: [{ key: '12x18in', label: '12 × 18 in', price: 399 }],
    area: { left: 14, top: 26, width: 72, height: 42, radius: 14 },
    features: ['Soft cotton-feel fabric, printed on the front', 'Hidden zip closure', 'Cover only, pillow insert not included'],
  },
  {
    type: 'bedsheet',
    productId: 'custom-bedsheet',
    comingSoon: true,
    name: 'Custom Printed Bedsheet',
    cardDesc: 'Print your own design, photo collage or pattern on a full double bedsheet.',
    mockup: '/assets/custom-printed-bedsheet.webp',
    sizes: [{ key: 'double', label: 'Double (approx. 90 × 100 in)', price: 1499 }],
    area: { left: 13, top: 25, width: 75, height: 51, radius: 10 },
    features: ['Edge-to-edge print on a double bedsheet', 'Soft, breathable fabric', 'Colour-fast print that survives washing'],
  },
];
const isTextileType = (t: string | null): t is TextileType =>
  (t === 'flag' || t === 'pillow' || t === 'bedsheet') && !CUSTOM_TEXTILES.find((x) => x.type === t)?.comingSoon;

/** Custom products announced but not orderable yet (cards only). */
const CUSTOM_COMING_SOON: Array<{ name: string; desc: string; image: string }> = [
  { name: 'Custom Printed Curtains', desc: 'Your photo or pattern printed on eyelet curtains for your window.', image: '/assets/custom-printed-curtains.webp' },
  { name: 'Custom Printed Rugs & Carpets', desc: 'Turn your artwork into a soft printed rug or carpet for any room.', image: '/assets/custom-printed-rugs.webp' },
];

export function CustomPage() {
  const [location] = useLocation();
  const [toast, setToast] = useState('');

  // Check initial type from query params or URL (strip and pocket are coming soon)
  const getUrlType = (): CustomFormat | null => {
    try {
      const sp = new URLSearchParams(window.location.search);
      const t = sp.get('type');
      if (t === 'poster' || t === 'wallart' || isTextileType(t)) return t as CustomFormat;
    } catch { /* ignore */ }
    return null;
  };

  const [selectedType, setSelectedType] = useState<CustomFormat | null>(getUrlType);

  useEffect(() => {
    const t = getUrlType();
    if (t) setSelectedType(t);
  }, [location]);

  // Browser Back / Forward between /custom?type=... pages (same path, so the router doesn't re-render)
  useEffect(() => {
    const onPop = () => setSelectedType(getUrlType());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectFormat = (type: CustomFormat) => {
    setSelectedType(type);
    window.history.pushState(null, '', `/custom?type=${type}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goBackToHub = () => {
    setSelectedType(null);
    window.history.pushState(null, '', '/custom');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // 1. PHOTO STRIP STATE
  const [stripPhotos, setStripPhotos] = useState<Array<{ id: string; url: string }>>([]);
  const [stripFormat, setStripFormat] = useState<'3-strip' | '4-strip'>('3-strip');
  const [stripFrameStyle, setStripFrameStyle] = useState<'pink' | 'white' | 'black' | 'lilac' | 'mint'>('pink');
  const [stripQuantity, setStripQuantity] = useState(1);
  const stripInputRef = useRef<HTMLInputElement>(null);
  const stripSingleInputRef = useRef<HTMLInputElement>(null);
  const [activeStripSlot, setActiveStripSlot] = useState<number | null>(null);

  const stripPricePerUnit = stripFormat === '3-strip' ? 149 : 199;
  const stripTotalPrice = stripPricePerUnit;

  // 2. MINI POCKET PHOTOS STATE (5 OR 7 UPLOAD IMAGES)
  const [pocketPack, setPocketPack] = useState<'5-pack' | '7-pack'>('5-pack');
  const maxPocketPhotos = pocketPack === '5-pack' ? 5 : 7;
  const [pocketPhotos, setPocketPhotos] = useState<Array<{ id: string; url: string }>>([]);
  const [pocketFrameStyle, setPocketFrameStyle] = useState<'white' | 'cream' | 'black' | 'pink'>('white');
  const [pocketQuantity, setPocketQuantity] = useState(1);
  const pocketInputRef = useRef<HTMLInputElement>(null);
  const pocketSingleInputRef = useRef<HTMLInputElement>(null);
  const [activePocketSlot, setActivePocketSlot] = useState<number | null>(null);

  const pocketPricePerPack = pocketPack === '5-pack' ? 129 : 169;
  const pocketTotalPrice = pocketPricePerPack;

  // 3. CUSTOM WALL POSTER / WALLPAPER STATE (IMAGE, ORIENTATION, SIZE, QUANTITY)
  const [posterPhoto, setPosterPhoto] = useState<string | null>(null);
  const [posterOrientation, setPosterOrientation] = useState<'portrait' | 'landscape' | 'square'>('portrait');
  const [posterSize, setPosterSize] = useState<'A5' | 'A4' | 'A3'>('A5');
  const [posterQuantity, setPosterQuantity] = useState(1);
  const [sizeChartOpen, setSizeChartOpen] = useState(false);
  const posterInputRef = useRef<HTMLInputElement>(null);

  // 4. CUSTOM WALL ART (CANVAS) STATE — prices live in WALL_ART_SIZES (keep in sync with api-server lib/pricing.ts)
  const [wallArtPhoto, setWallArtPhoto] = useState<string | null>(null);
  const [wallArtOrientation, setWallArtOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [wallArtSize, setWallArtSize] = useState<WallArtSizeKey>('A4');
  const [wallArtFrame, setWallArtFrame] = useState<WallArtFrameColor>('Black');
  const wallArtInputRef = useRef<HTMLInputElement>(null);
  const wallArtOption = WALL_ART_SIZES.find((o) => o.key === wallArtSize && o.active) || WALL_ART_SIZES[0];

  const posterSizePrices: Record<'A5' | 'A4' | 'A3', number> = {
    A5: 90,
    A4: 130,
    A3: 160,
  };
  const posterUnitCost = posterSizePrices[posterSize];
  const posterTotalPrice = posterUnitCost * posterQuantity;

  // Compress custom uploaded photos on client to preserve localStorage quota and high speed
  const compressCustomImage = (file: File, maxDim = 1200, quality = 0.85): Promise<string> => {
    return new Promise((resolve, reject) => {
      if (!file.type.startsWith('image/')) {
        reject(new Error('Error 400: Invalid file type. Please select a valid JPG, PNG, or WEBP photo.'));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Error 500: Failed to read image file'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Error 400: Unable to parse photo'));
        img.onload = () => {
          let width = img.width;
          let height = img.height;
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(String(reader.result));
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });
  };

  // UPLOAD HANDLERS
  const handleStripBulkUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || !files.length) return;
    const maxPhotos = stripFormat === '3-strip' ? 3 : 4;
    const targets = Array.from(files).slice(0, maxPhotos - stripPhotos.length);
    for (const file of targets) {
      try {
        const compressedUrl = await compressCustomImage(file);
        setStripPhotos((prev) => [...prev, { id: Math.random().toString(36), url: compressedUrl }].slice(0, maxPhotos));
      } catch (err: any) {
        setToast(err.message || 'Error 400: Upload failed');
        window.setTimeout(() => setToast(''), 3000);
      }
    }
  };

  const handleStripSingleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || activeStripSlot === null) return;
    try {
      const compressedUrl = await compressCustomImage(file);
      setStripPhotos((prev) => {
        const next = [...prev];
        next[activeStripSlot] = { id: Math.random().toString(36), url: compressedUrl };
        return next;
      });
      setActiveStripSlot(null);
    } catch (err: any) {
      setToast(err.message || 'Error 400: Upload failed');
      window.setTimeout(() => setToast(''), 3000);
    }
  };

  const handlePocketBulkUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || !files.length) return;
    const targets = Array.from(files).slice(0, maxPocketPhotos - pocketPhotos.length);
    for (const file of targets) {
      try {
        const compressedUrl = await compressCustomImage(file);
        setPocketPhotos((prev) => [...prev, { id: Math.random().toString(36), url: compressedUrl }].slice(0, maxPocketPhotos));
      } catch (err: any) {
        setToast(err.message || 'Error 400: Upload failed');
        window.setTimeout(() => setToast(''), 3000);
      }
    }
  };

  const handlePocketSingleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || activePocketSlot === null) return;
    try {
      const compressedUrl = await compressCustomImage(file);
      setPocketPhotos((prev) => {
        const next = [...prev];
        next[activePocketSlot] = { id: Math.random().toString(36), url: compressedUrl };
        return next;
      });
      setActivePocketSlot(null);
    } catch (err: any) {
      setToast(err.message || 'Error 400: Upload failed');
      window.setTimeout(() => setToast(''), 3000);
    }
  };

  const handleWallArtUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setWallArtPhoto(await compressCustomImage(file));
    } catch (err: any) {
      setToast(err.message || 'Error 400: Upload failed');
      window.setTimeout(() => setToast(''), 3000);
    }
  };

  const addWallArtToCart = () => {
    if (!wallArtPhoto) return false;
    store.addToCart({
      productId: 'custom-wall-art',
      slug: 'custom-wall-art',
      title: `Custom Wall Art (${wallArtOption.label} • ${wallArtFrame} Frame • ${wallArtOrientation.toUpperCase()})`,
      price: wallArtOption.price,
      size: wallArtOption.key,
      frameColor: wallArtFrame,
      quantity: 1,
      orientation: wallArtOrientation,
      artTreatment: 'art-signal',
      customUpload: {
        name: `WallArt_${wallArtOption.key}_${Date.now()}`,
        preview: wallArtPhoto,
        customType: 'Custom Wall Art',
        format: wallArtOption.key,
        frameColor: wallArtFrame,
      },
    });
    return true;
  };

  const resetWallArt = () => {
    setWallArtPhoto(null);
    setWallArtOrientation('portrait');
    setWallArtSize('A4');
    setWallArtFrame('Black');
  };

  const handleAddWallArtToCart = () => {
    if (!addWallArtToCart()) {
      setToast('Please upload a photo for your custom wall art before adding to bag!');
      window.setTimeout(() => setToast(''), 3000);
      return;
    }
    setToast(`Custom Wall Art (${wallArtOption.label}, ${wallArtFrame} frame) added to bag! Ready for another order.`);
    resetWallArt();
    window.setTimeout(() => setToast(''), 3000);
  };

  const handleNewWallArtOrder = () => {
    setToast(addWallArtToCart() ? 'Previous wall art moved to Bag! Ready for your new order.' : 'Ready for new custom wall art order!');
    resetWallArt();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    window.setTimeout(() => setToast(''), 3000);
  };

  // 5. CUSTOM PRINTED TEXTILES (flag / pillow case / bedsheet)
  const textile = isTextileType(selectedType) ? CUSTOM_TEXTILES.find((t) => t.type === selectedType) || null : null;
  const [textilePhoto, setTextilePhoto] = useState<string | null>(null);
  const [textileSizeKey, setTextileSizeKey] = useState<string>('');
  const textileInputRef = useRef<HTMLInputElement>(null);
  const textileSize = textile ? textile.sizes.find((s) => s.key === textileSizeKey) || textile.sizes[0] : null;
  useEffect(() => {
    // switching between flag / pillow / bedsheet starts a fresh design
    setTextilePhoto(null);
    setTextileSizeKey('');
  }, [selectedType]);

  const handleTextileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setTextilePhoto(await compressCustomImage(file, 1600, 0.86));
    } catch (err: any) {
      setToast(err.message || 'Error 400: Upload failed');
      window.setTimeout(() => setToast(''), 3000);
    }
  };

  const addTextileToCart = () => {
    if (!textile || !textileSize || !textilePhoto) return false;
    store.addToCart({
      productId: textile.productId,
      slug: textile.productId,
      title: `${textile.name} (${textileSize.label.replace(/\s*\(.*\)$/, '')})`,
      price: textileSize.price,
      size: textileSize.key as PosterSize,
      quantity: 1,
      orientation: 'portrait',
      artTreatment: 'art-signal',
      customUpload: {
        name: `${textile.productId}_${textileSize.key}_${Date.now()}`,
        preview: textilePhoto,
        customType: textile.name,
        format: textileSize.key,
      },
    });
    return true;
  };

  const handleAddTextileToCart = () => {
    if (!textile) return;
    if (!addTextileToCart()) {
      setToast(`Please upload your image for the ${textile.name.toLowerCase()} before adding to bag!`);
      window.setTimeout(() => setToast(''), 3000);
      return;
    }
    setToast(`${textile.name} added to bag! Ready for another order.`);
    setTextilePhoto(null);
    window.setTimeout(() => setToast(''), 3000);
  };

  const handleNewTextileOrder = () => {
    if (!textile) return;
    setToast(addTextileToCart() ? 'Previous design moved to Bag! Ready for your new order.' : 'Ready for a new design!');
    setTextilePhoto(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    window.setTimeout(() => setToast(''), 3000);
  };

  const handlePosterUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressedUrl = await compressCustomImage(file);
      setPosterPhoto(compressedUrl);
    } catch (err: any) {
      setToast(err.message || 'Error 400: Upload failed');
      window.setTimeout(() => setToast(''), 3000);
    }
  };

  // ADD TO CART HANDLERS WITH VALIDATION, DETAILED METADATA & CLEAN RESET
  const handleAddStripToCart = () => {
    if (stripPhotos.length === 0) {
      setToast('Please upload at least 1 photo for your photobooth strip before adding to bag!');
      window.setTimeout(() => setToast(''), 3000);
      return;
    }
    const borderName = stripFrameStyle.charAt(0).toUpperCase() + stripFrameStyle.slice(1);
    store.addToCart({
      productId: 'custom-photobooth',
      slug: 'custom-photobooth-strip',
      title: `Custom Photobooth Strip (${stripPhotos.length} Photos • ${borderName} Border)`,
      price: stripPricePerUnit,
      size: 'A5',
      quantity: stripQuantity,
      orientation: 'portrait',
      artTreatment: 'art-aurora',
      customUpload: {
        name: `Photobooth_${stripPhotos.length}_${Date.now()}`,
        preview: stripPhotos[0]?.url || 'https://res.cloudinary.com/pyjyrmry/image/upload/v1793352215/dungeons_hero_assets/photobooth_strip_new.jpg',
        photos: stripPhotos.map((p) => p.url),
        borderStyle: stripFrameStyle,
        customType: 'Photobooth Strip',
        format: stripFormat,
      },
    });
    setToast(`${stripQuantity} × Custom Photobooth Strip added to bag! Ready for another order.`);
    // Reset builder to blank state
    setStripPhotos([]);
    setStripQuantity(1);
    setActiveStripSlot(null);
    window.setTimeout(() => setToast(''), 3000);
  };

  const handleAddPocketToCart = () => {
    if (pocketPhotos.length === 0) {
      setToast('Please upload photos for your mini pocket prints before adding to bag!');
      window.setTimeout(() => setToast(''), 3000);
      return;
    }
    const borderName = pocketFrameStyle.charAt(0).toUpperCase() + pocketFrameStyle.slice(1);
    store.addToCart({
      productId: 'custom-mini-pocket',
      slug: 'custom-mini-pocket-photos',
      title: `Mini Pocket Photos (${pocketPhotos.length} Photos • ${borderName} Border)`,
      price: pocketPricePerPack,
      size: 'A5',
      quantity: pocketQuantity,
      orientation: 'portrait',
      artTreatment: 'art-pulse',
      customUpload: {
        name: `MiniPocket_${pocketPhotos.length}_${Date.now()}`,
        preview: pocketPhotos[0]?.url || 'https://res.cloudinary.com/pyjyrmry/image/upload/v1793349695/dungeons_store_assets/minipocket_1d50a9.jpg',
        photos: pocketPhotos.map((p) => p.url),
        borderStyle: pocketFrameStyle,
        customType: 'Mini Pocket Photos',
        format: pocketPack,
      },
    });
    setToast(`${pocketQuantity} × Mini Pocket Photos added to bag! Ready for another order.`);
    // Reset builder to blank state
    setPocketPhotos([]);
    setPocketQuantity(1);
    setActivePocketSlot(null);
    window.setTimeout(() => setToast(''), 3000);
  };

  const handleAddPosterToCart = () => {
    if (!posterPhoto) {
      setToast('Please upload a photo for your custom wall poster before adding to bag!');
      window.setTimeout(() => setToast(''), 3000);
      return;
    }
    store.addToCart({
      productId: 'custom-wall-poster',
      slug: 'custom-wall-poster',
      title: `Custom Wall Poster (${posterSize} • ${posterOrientation.toUpperCase()})`,
      price: posterUnitCost,
      size: posterSize,
      quantity: 1,
      orientation: posterOrientation,
      artTreatment: 'art-signal',
      customUpload: {
        name: `Poster_${posterSize}_${Date.now()}`,
        preview: posterPhoto,
        customType: 'Custom Wall Poster',
        format: posterSize,
      },
    });
    setToast(`Custom Wall Poster (${posterSize}) added to bag! Ready for another order.`);
    // Reset builder to blank state
    setPosterPhoto(null);
    setPosterOrientation('portrait');
    setPosterSize('A4');
    window.setTimeout(() => setToast(''), 3000);
  };

  const handleNewStripOrder = () => {
    if (stripPhotos.length > 0) {
      const borderName = stripFrameStyle.charAt(0).toUpperCase() + stripFrameStyle.slice(1);
      store.addToCart({
        productId: 'custom-photobooth',
        slug: 'custom-photobooth-strip',
        title: `Custom Photobooth Strip (${stripPhotos.length} Photos • ${borderName} Border)`,
        price: stripPricePerUnit,
        size: 'A5',
        quantity: 1,
        orientation: 'portrait',
        artTreatment: 'art-aurora',
        customUpload: {
          name: `Photobooth_${stripPhotos.length}_${Date.now()}`,
          preview: stripPhotos[0]?.url || 'https://res.cloudinary.com/pyjyrmry/image/upload/v1793352215/dungeons_hero_assets/photobooth_strip_new.jpg',
          photos: stripPhotos.map((p) => p.url),
          borderStyle: stripFrameStyle,
          customType: 'Photobooth Strip',
          format: stripFormat,
        },
      });
      setToast('Previous photobooth strip moved to Bag! Ready for your new order.');
    } else {
      setToast('Ready for new photobooth strip order!');
    }
    setStripPhotos([]);
    setStripFormat('3-strip');
    setStripFrameStyle('pink');
    setStripQuantity(1);
    setActiveStripSlot(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    window.setTimeout(() => setToast(''), 3000);
  };

  const handleNewPocketOrder = () => {
    if (pocketPhotos.length > 0) {
      const borderName = pocketFrameStyle.charAt(0).toUpperCase() + pocketFrameStyle.slice(1);
      store.addToCart({
        productId: 'custom-mini-pocket',
        slug: 'custom-mini-pocket-photos',
        title: `Mini Pocket Photos (${pocketPhotos.length} Photos • ${borderName} Border)`,
        price: pocketPricePerPack,
        size: 'A5',
        quantity: 1,
        orientation: 'portrait',
        artTreatment: 'art-pulse',
        customUpload: {
          name: `MiniPocket_${pocketPhotos.length}_${Date.now()}`,
          preview: pocketPhotos[0]?.url || 'https://res.cloudinary.com/pyjyrmry/image/upload/v1793349695/dungeons_store_assets/minipocket_1d50a9.jpg',
          photos: pocketPhotos.map((p) => p.url),
          borderStyle: pocketFrameStyle,
          customType: 'Mini Pocket Photos',
          format: pocketPack,
        },
      });
      setToast('Previous mini pocket prints moved to Bag! Ready for your new order.');
    } else {
      setToast('Ready for new mini pocket photos order!');
    }
    setPocketPhotos([]);
    setPocketPack('5-pack');
    setPocketFrameStyle('white');
    setPocketQuantity(1);
    setActivePocketSlot(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    window.setTimeout(() => setToast(''), 3000);
  };

  const handleNewPosterOrder = () => {
    if (posterPhoto) {
      store.addToCart({
        productId: 'custom-wall-poster',
        slug: 'custom-wall-poster',
        title: `Custom Wall Poster (${posterSize} • ${posterOrientation.toUpperCase()})`,
        price: posterUnitCost,
        size: posterSize,
        quantity: 1,
        orientation: posterOrientation,
        artTreatment: 'art-signal',
        customUpload: {
          name: `Poster_${posterSize}_${Date.now()}`,
          preview: posterPhoto,
          customType: 'Custom Wall Poster',
          format: posterSize,
        },
      });
      setToast('Previous custom poster moved to Bag! Ready for your new order.');
    } else {
      setToast('Ready for new custom poster order!');
    }
    setPosterPhoto(null);
    setPosterOrientation('portrait');
    setPosterSize('A5');
    setPosterQuantity(1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    window.setTimeout(() => setToast(''), 3000);
  };

  // IF NO PRODUCT IS SELECTED: RENDER THE FORMAT BOXES
  if (!selectedType) {
    return (
      <main className="postgenz-custom-studio">
        <div className="collection-top-header">
          <h1 className="collection-main-title">DESIGN YOUR OWN</h1>
          <p className="collection-sub-text">• SELECT YOUR CUSTOM PRODUCT FORMAT •</p>
        </div>

        <div className="custom-boxes-selection-grid">
          {/* Box 1: Custom Wall Posters / Wallpaper */}
          <div className="custom-selection-box-card">
            <div className="box-media-wrap">
              <img src="https://res.cloudinary.com/pyjyrmry/image/upload/v1793349695/dungeons_store_assets/custom-poster_1640a9.jpg" alt="Custom Wall Posters" className="box-thumb-img" />
            </div>
            <div className="box-body-wrap">
              <h2 className="box-title">Custom Wall Posters</h2>
              <p className="box-desc">
                Your own photos, personal digital art, or wallpaper mural printed with archival quality.
              </p>
              <div className="box-footer-row">
                <span className="box-price-hint">Starting from Rs. 90</span>
                <button
                  type="button"
                  className="btn-design-now-highlight"
                  onClick={() => selectFormat('poster')}
                >
                  DESIGN NOW →
                </button>
              </div>
            </div>
          </div>

          {/* Box 2: Custom Wall Art (canvas) */}
          <div className="custom-selection-box-card">
            <div className="box-media-wrap">
              <img src="/assets/custom-wall-art-frame.webp" alt="Custom Wall Art" className="box-thumb-img" loading="lazy" width="1000" height="1000" />
            </div>
            <div className="box-body-wrap">
              <h2 className="box-title">Custom Wall Art</h2>
              <p className="box-desc">
                Turn your favourite photo or artwork into gallery-style canvas wall art for your home.
              </p>
              <div className="box-footer-row">
                <span className="box-price-hint">Starting from Rs. {Math.min(...WALL_ART_SIZES.filter((o) => o.active).map((o) => o.price))}</span>
                <button
                  type="button"
                  className="btn-design-now-highlight"
                  onClick={() => selectFormat('wallart')}
                >
                  DESIGN NOW →
                </button>
              </div>
            </div>
          </div>

          {/* Boxes: Custom printed flag / pillow case / bedsheet */}
          {[
            ...CUSTOM_TEXTILES.map((t) => ({ key: t.type, name: t.name, desc: t.cardDesc, image: t.mockup, soon: Boolean(t.comingSoon), type: t.type as TextileType | null, from: Math.min(...t.sizes.map((s) => s.price)) })),
            ...CUSTOM_COMING_SOON.map((c) => ({ key: c.name, name: c.name, desc: c.desc, image: c.image, soon: true, type: null, from: 0 })),
          ].map((card) => (
            <div className={`custom-selection-box-card ${card.soon ? 'custom-card-soon' : ''}`} key={card.key}>
              <div className="box-media-wrap">
                <img src={card.image} alt={card.name} className="box-thumb-img" loading="lazy" width="1000" height="1000" />
              </div>
              <div className="box-body-wrap">
                <h2 className="box-title">{card.name}</h2>
                <p className="box-desc">{card.desc}</p>
                <div className="box-footer-row">
                  {card.soon || !card.type ? (
                    <>
                      <span className="box-price-hint text-neutral-400">Launching Soon</span>
                      <button
                        type="button"
                        disabled
                        className="btn-design-now-highlight opacity-50 cursor-not-allowed select-none bg-neutral-200 text-neutral-600 border border-neutral-300 shadow-none"
                      >
                        COMING SOON
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="box-price-hint">Starting from Rs. {card.from}</span>
                      <button type="button" className="btn-design-now-highlight" onClick={() => card.type && selectFormat(card.type)}>
                        DESIGN NOW →
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}

          {/* Box 3: Custom Photobooth Strip (Coming Soon) */}
          <div className="custom-selection-box-card custom-card-soon">
            <div className="box-media-wrap">
              <img src="https://res.cloudinary.com/pyjyrmry/image/upload/v1793352215/dungeons_hero_assets/photobooth_strip_new.jpg" alt="Custom Photobooth Strip" className="box-thumb-img" />
            </div>
            <div className="box-body-wrap">
              <h2 className="box-title">Custom Photobooth Strip</h2>
              <p className="box-desc">
                Turn your best moments into vintage photobooth strips. Choose 3 or 4 photos with aesthetic borders.
              </p>
              <div className="box-footer-row">
                <span className="box-price-hint text-neutral-400">Launching Soon</span>
                <button
                  type="button"
                  disabled
                  className="btn-design-now-highlight opacity-50 cursor-not-allowed select-none bg-neutral-200 text-neutral-600 border border-neutral-300 shadow-none"
                >
                  COMING SOON
                </button>
              </div>
            </div>
          </div>

          {/* Box 4: Mini Pocket Photos (Coming Soon) */}
          <div className="custom-selection-box-card custom-card-soon">
            <div className="box-media-wrap">
              <img src="https://res.cloudinary.com/pyjyrmry/image/upload/v1793349695/dungeons_store_assets/minipocket_1d50a9.jpg" alt="Mini Pocket Photos" className="box-thumb-img" />
            </div>
            <div className="box-body-wrap">
              <h2 className="box-title">Mini Pocket Photos (Mini Prints)</h2>
              <p className="box-desc">
                Aesthetic wallet & pocket-sized instant photo prints. Select 5 or 7 photos to print as a cute pack.
              </p>
              <div className="box-footer-row">
                <span className="box-price-hint text-neutral-400">Launching Soon</span>
                <button
                  type="button"
                  disabled
                  className="btn-design-now-highlight opacity-50 cursor-not-allowed select-none bg-neutral-200 text-neutral-600 border border-neutral-300 shadow-none"
                >
                  COMING SOON
                </button>
              </div>
            </div>
          </div>
        </div>

        <Toast message={toast} />
      </main>
    );
  }

  // IF PRODUCT IS SELECTED: RENDER DEDICATED CUSTOMIZER
  return (
    <main className="postgenz-custom-studio">
      <div className="customizer-top-bar">
        <button type="button" className="btn-back-hub" onClick={goBackToHub}>
          <ArrowLeft size={16} />
          <span>All Custom Products</span>
        </button>
      </div>

      {/* ======================================================== */}
      {/* 1. CUSTOM PHOTOBOOTH STRIP CUSTOMIZER */}
      {/* ======================================================== */}
      {selectedType === 'strip' && (
        <div className="custom-studio-content">
          <div className="photobooth-live-wrapper">
            <div className={`photobooth-strip-frame frame-${stripFrameStyle}`}>
              <div className="strip-header-label">Custom Photobooth Strip</div>
              <div className="strip-slots-column">
                {Array.from({ length: stripFormat === '3-strip' ? 3 : 4 }).map((_, idx) => (
                  <div key={idx} className="strip-photo-slot">
                    {stripPhotos[idx] ? (
                      <div className="uploaded-slot-wrap">
                        <img src={stripPhotos[idx].url} alt={`Upload ${idx + 1}`} className="uploaded-strip-img" />
                        <button
                          type="button"
                          className="btn-slot-replace"
                          title="Change this photo"
                          onClick={() => {
                            setActiveStripSlot(idx);
                            stripSingleInputRef.current?.click();
                          }}
                        >
                          Change
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="upload-placeholder-slot"
                        onClick={() => {
                          setActiveStripSlot(idx);
                          stripSingleInputRef.current?.click();
                        }}
                      >
                        <UploadCloud size={22} />
                        <span>Photo {idx + 1}</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <div className="strip-footer-branding">DUNGEONS</div>
            </div>
          </div>

          <div className="custom-options-controls">
            <h2 className="editor-heading">Customize Photobooth Strip</h2>
            <p className="editor-subheading">Upload 3 or 4 photos and order multiple copies of your strip</p>

            <input
              ref={stripInputRef}
              type="file"
              multiple
              accept="image/*"
              onChange={handleStripBulkUpload}
              className="hidden"
            />
            <input
              ref={stripSingleInputRef}
              type="file"
              accept="image/*"
              onChange={handleStripSingleUpload}
              className="hidden"
            />

            <button
              type="button"
              className="button postgenz-btn button-wide"
              onClick={() => stripInputRef.current?.click()}
            >
              <UploadCloud size={18} />
              <span>Upload Photos ({stripPhotos.length}/{stripFormat === '3-strip' ? 3 : 4})</span>
            </button>

            {stripPhotos.length > 0 && (
              <button
                type="button"
                className="text-button clear-photos-btn"
                onClick={() => setStripPhotos([])}
              >
                Clear All Uploaded Photos
              </button>
            )}

            <div className="control-group">
              <label className="control-label">Strip Format</label>
              <div className="option-pills-row">
                <button
                  type="button"
                  className={`option-pill ${stripFormat === '3-strip' ? 'active-pill' : ''}`}
                  onClick={() => setStripFormat('3-strip')}
                >
                  Strip of 3 (Rs. 149)
                </button>
                <button
                  type="button"
                  className={`option-pill ${stripFormat === '4-strip' ? 'active-pill' : ''}`}
                  onClick={() => setStripFormat('4-strip')}
                >
                  Strip of 4 (Rs. 199)
                </button>
              </div>
            </div>

            <div className="control-group">
              <label className="control-label">Border Shade</label>
              <div className="option-pills-row">
                <button
                  type="button"
                  className={`option-pill ${stripFrameStyle === 'pink' ? 'active-pill' : ''}`}
                  onClick={() => setStripFrameStyle('pink')}
                >
                  Pastel Rose
                </button>
                <button
                  type="button"
                  className={`option-pill ${stripFrameStyle === 'white' ? 'active-pill' : ''}`}
                  onClick={() => setStripFrameStyle('white')}
                >
                  Classic White
                </button>
                <button
                  type="button"
                  className={`option-pill ${stripFrameStyle === 'black' ? 'active-pill' : ''}`}
                  onClick={() => setStripFrameStyle('black')}
                >
                  Noir Black
                </button>
              </div>
            </div>

            <div className="custom-price-total">
              <span>Total Price:</span>
              <strong>{formatPrice(stripTotalPrice)} <InclGst /></strong>
            </div>

            <button
              type="button"
              className="btn-buy-it-now-blue"
              onClick={handleAddStripToCart}
            >
              ADD TO BAG • {formatPrice(stripTotalPrice)}
            </button>

            <button
              type="button"
              className="btn-new-order-outline"
              onClick={handleNewStripOrder}
            >
              + Create New Order
            </button>
            <p className="new-order-subtext">
              Your uploaded design is saved in Bag. Tap above to customize another order.
            </p>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 2. MINI POCKET PHOTOS CUSTOMIZER (5 AND 7 UPLOADS) */}
      {/* ======================================================== */}
      {selectedType === 'pocket' && (
        <div className="custom-studio-content">
          <div className="pocket-preview-container">
            <div className="pocket-preview-card-grid">
              {Array.from({ length: maxPocketPhotos }).map((_, idx) => (
                <div key={idx} className={`pocket-mini-card frame-${pocketFrameStyle}`}>
                  <div className="mini-photo-inner">
                    {pocketPhotos[idx] ? (
                      <div className="uploaded-slot-wrap">
                        <img src={pocketPhotos[idx].url} alt={`Mini ${idx + 1}`} className="mini-polaroid-img" />
                        <button
                          type="button"
                          className="btn-slot-replace mini-replace"
                          onClick={() => {
                            setActivePocketSlot(idx);
                            pocketSingleInputRef.current?.click();
                          }}
                        >
                          Change
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="upload-placeholder-slot"
                        onClick={() => {
                          setActivePocketSlot(idx);
                          pocketSingleInputRef.current?.click();
                        }}
                      >
                        <UploadCloud size={16} />
                        <span style={{ fontSize: '10px' }}>#{idx + 1}</span>
                      </button>
                    )}
                  </div>
                  <div className="mini-card-bottom-bar">DUNGEONS</div>
                </div>
              ))}
            </div>
            <div className="preview-caption-text">
              Preview of your {pocketPack === '5-pack' ? '5' : '7'} mini pocket prints
            </div>
          </div>

          <div className="custom-options-controls">
            <h2 className="editor-heading">Customize Mini Pocket Photos</h2>
            <p className="editor-subheading">
              Aesthetic mini polaroid prints. Select either 5 or 7 photos to upload!
            </p>

            <input
              ref={pocketInputRef}
              type="file"
              multiple
              accept="image/*"
              onChange={handlePocketBulkUpload}
              className="hidden"
            />
            <input
              ref={pocketSingleInputRef}
              type="file"
              accept="image/*"
              onChange={handlePocketSingleUpload}
              className="hidden"
            />

            <button
              type="button"
              className="button postgenz-btn button-wide"
              onClick={() => pocketInputRef.current?.click()}
            >
              <UploadCloud size={18} />
              <span>Upload Photos ({pocketPhotos.length}/{maxPocketPhotos})</span>
            </button>

            {pocketPhotos.length > 0 && (
              <button
                type="button"
                className="text-button clear-photos-btn"
                onClick={() => setPocketPhotos([])}
              >
                Clear All Uploaded Photos
              </button>
            )}

            {/* PACK SIZE (5 OR 7 UPLOAD IMAGES) */}
            <div className="control-group">
              <label className="control-label">Pack Size (Number of Upload Images)</label>
              <div className="option-pills-row">
                <button
                  type="button"
                  className={`option-pill ${pocketPack === '5-pack' ? 'active-pill' : ''}`}
                  onClick={() => {
                    setPocketPack('5-pack');
                    if (pocketPhotos.length > 5) setPocketPhotos(pocketPhotos.slice(0, 5));
                  }}
                >
                  Pack of 5 Prints (Rs. 129)
                </button>
                <button
                  type="button"
                  className={`option-pill ${pocketPack === '7-pack' ? 'active-pill' : ''}`}
                  onClick={() => setPocketPack('7-pack')}
                >
                  Pack of 7 Prints (Rs. 169)
                </button>
              </div>
            </div>

            <div className="control-group">
              <label className="control-label">Border Style</label>
              <div className="option-pills-row">
                <button
                  type="button"
                  className={`option-pill ${pocketFrameStyle === 'white' ? 'active-pill' : ''}`}
                  onClick={() => setPocketFrameStyle('white')}
                >
                  Polaroid White
                </button>
                <button
                  type="button"
                  className={`option-pill ${pocketFrameStyle === 'cream' ? 'active-pill' : ''}`}
                  onClick={() => setPocketFrameStyle('cream')}
                >
                  Vintage Cream
                </button>
                <button
                  type="button"
                  className={`option-pill ${pocketFrameStyle === 'black' ? 'active-pill' : ''}`}
                  onClick={() => setPocketFrameStyle('black')}
                >
                  Midnight Black
                </button>
              </div>
            </div>

            <div className="custom-price-total">
              <span>Total Price:</span>
              <strong>{formatPrice(pocketTotalPrice)} <InclGst /></strong>
            </div>

            <button
              type="button"
              className="btn-buy-it-now-blue"
              onClick={handleAddPocketToCart}
            >
              ADD TO BAG • {formatPrice(pocketTotalPrice)}
            </button>

            <button
              type="button"
              className="btn-new-order-outline"
              onClick={handleNewPocketOrder}
            >
              + Create New Order
            </button>
            <p className="new-order-subtext">
              Your uploaded design is saved in Bag. Tap above to customize another order.
            </p>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 3. CUSTOM WALL POSTER / WALLPAPER (CUSTOM SIZES) */}
      {/* ======================================================== */}
      {selectedType === 'poster' && (
        <div className="custom-studio-content">
          <div className="wallpaper-live-preview-wrap">
            <div className={`wall-mockup-frame orientation-${posterOrientation}`}>
              {posterPhoto ? (
                <div className="wall-poster-art-box">
                  <img src={posterPhoto} alt="Your Custom Wallpaper" className="wall-poster-custom-img" />
                  <button
                    type="button"
                    className="btn-change-wallpaper-img"
                    onClick={() => posterInputRef.current?.click()}
                  >
                    Change Image
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="wallpaper-upload-box"
                  onClick={() => posterInputRef.current?.click()}
                >
                  <UploadCloud size={32} />
                  <strong>Upload Your Artwork / Wallpaper</strong>
                  <span>High-resolution JPG or PNG (Recommended: 300 DPI)</span>
                </button>
              )}
            </div>

          </div>

          <div className="custom-options-controls">
            <h2 className="editor-heading">Customize Wall Poster & Wallpaper</h2>
            <p className="editor-subheading">
              Upload your custom artwork, select orientation, framing, and quantity.
            </p>

            <input
              ref={posterInputRef}
              type="file"
              accept="image/*"
              onChange={handlePosterUpload}
              className="hidden"
            />

            {posterPhoto && (
              <div className="photo-uploaded-chip">
                <Check size={16} className="text-emerald-500" />
                <span>Image loaded successfully</span>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => posterInputRef.current?.click()}
                >
                  Replace
                </button>
              </div>
            )}

            {/* 1. ORIENTATION */}
            <div className="control-group">
              <label className="control-label">Orientation</label>
              <div className="option-pills-row">
                <button
                  type="button"
                  className={`option-pill ${posterOrientation === 'portrait' ? 'active-pill' : ''}`}
                  onClick={() => setPosterOrientation('portrait')}
                >
                  Portrait (Vertical)
                </button>
                <button
                  type="button"
                  className={`option-pill ${posterOrientation === 'landscape' ? 'active-pill' : ''}`}
                  onClick={() => setPosterOrientation('landscape')}
                >
                  Landscape (Horizontal)
                </button>
              </div>
            </div>

            {/* 2. SIZE (A5, A4, A3) */}
            <div className="control-group">
              <label className="control-label">SIZE</label>
              <div className="option-pills-row size-pills-row">
                <button
                  type="button"
                  className={`option-pill ${posterSize === 'A5' ? 'active-pill' : ''}`}
                  onClick={() => setPosterSize('A5')}
                >
                  A5 • ₹90
                </button>
                <button
                  type="button"
                  className={`option-pill ${posterSize === 'A4' ? 'active-pill' : ''}`}
                  onClick={() => setPosterSize('A4')}
                >
                  A4 • ₹130
                </button>
                <button
                  type="button"
                  className={`option-pill ${posterSize === 'A3' ? 'active-pill' : ''}`}
                  onClick={() => setPosterSize('A3')}
                >
                  A3 • ₹160
                </button>
              </div>
            </div>

            {/* 3. SIZE CHART BUTTON */}
            <button
              type="button"
              className="btn-size-chart-bar"
              onClick={() => setSizeChartOpen(true)}
            >
              SIZE CHART
            </button>

            {/* 4. ADD TO BAG (DIRECTLY AFTER SIZE CHART PER PAGE 11) */}
            <button
              type="button"
              className="btn-buy-it-now-blue mt-4"
              onClick={handleAddPosterToCart}
            >
              ADD TO BAG • RS. {posterUnitCost}.00 <span className="incl-gst-inline">incl. GST</span>
            </button>

            <button
              type="button"
              className="btn-new-order-outline"
              onClick={handleNewPosterOrder}
            >
              + Create New Order
            </button>
            <p className="new-order-subtext">
              Your uploaded design is saved in Bag. Tap above to customize another order.
            </p>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 4. CUSTOM WALL ART (CANVAS) CUSTOMIZER */}
      {/* ======================================================== */}
      {selectedType === 'wallart' && (
        <div className="custom-studio-content">
          <div className="wallpaper-live-preview-wrap">
            <div
              className={`wall-mockup-frame orientation-${wallArtOrientation} ${wallArtPhoto ? `wall-art-framed wa-frame-${wallArtFrame.toLowerCase()}` : ''}`}
              aria-label={wallArtPhoto ? `Preview with ${wallArtFrame.toLowerCase()} frame` : undefined}
            >
              {wallArtPhoto ? (
                <div className="wall-poster-art-box wall-art-canvas-box">
                  <img src={wallArtPhoto} alt={`Your custom wall art in a ${wallArtFrame.toLowerCase()} frame`} className="wall-poster-custom-img" />
                  <button type="button" className="btn-change-wallpaper-img" onClick={() => wallArtInputRef.current?.click()}>
                    Change Image
                  </button>
                </div>
              ) : (
                <button type="button" className="wallpaper-upload-box" onClick={() => wallArtInputRef.current?.click()}>
                  <UploadCloud size={32} />
                  <strong>Upload Your Photo / Artwork</strong>
                  <span>High-resolution JPG or PNG works best for canvas</span>
                </button>
              )}
            </div>
          </div>

          <div className="custom-options-controls">
            <h2 className="editor-heading">Customize Your Wall Art</h2>
            <p className="editor-subheading">
              Upload a photo or artwork, then pick the frame colour, orientation and size. The preview shows your frame.
            </p>

            <input ref={wallArtInputRef} type="file" accept="image/*" onChange={handleWallArtUpload} className="hidden" />

            {wallArtPhoto && (
              <div className="photo-uploaded-chip">
                <Check size={16} className="text-emerald-500" />
                <span>Image loaded successfully</span>
                <button type="button" className="text-button" onClick={() => wallArtInputRef.current?.click()}>
                  Replace
                </button>
              </div>
            )}

            {/* 1. FRAME COLOUR */}
            <div className="control-group">
              <label className="control-label">Frame color: {wallArtFrame}</label>
              <div className="wa-uniform-row" role="radiogroup" aria-label="Select frame color">
                {WALL_ART_FRAME_COLORS.map((color) => {
                  const isActive = CUSTOM_WALL_ART_FRAME_COLORS.includes(color);
                  return (
                    <button
                      key={color}
                      type="button"
                      role="radio"
                      aria-checked={isActive && wallArtFrame === color}
                      aria-disabled={!isActive}
                      disabled={!isActive}
                      title={isActive ? undefined : 'Coming soon'}
                      aria-label={isActive ? `${color} frame` : `${color} frame coming soon`}
                      className={`option-pill wa-uniform-btn ${isActive && wallArtFrame === color ? 'active-pill' : ''} ${!isActive ? 'wall-art-pill-disabled' : ''}`}
                      onClick={() => isActive && setWallArtFrame(color)}
                    >
                      <span className={`wall-art-frame-swatch swatch-${color.toLowerCase()}`} />
                      <span>{color}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. SHAPE */}
            <div className="control-group">
              <label className="control-label">Shape</label>
              <div className="wa-uniform-row">
                {([
                  ['portrait', 'Portrait (Vertical)'],
                  ['landscape', 'Landscape (Horizontal)'],
                ] as const).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    className={`option-pill wa-uniform-btn ${wallArtOrientation === value ? 'active-pill' : ''}`}
                    onClick={() => setWallArtOrientation(value)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* 3. SIZE (A4 on sale; A3 / A5 coming soon) */}
            <div className="control-group">
              <label className="control-label">Size</label>
              <div className="wa-uniform-row">
                {WALL_ART_SIZES.map((o) => (
                  <button
                    key={o.key}
                    type="button"
                    disabled={!o.active}
                    aria-disabled={!o.active}
                    title={o.active ? undefined : 'Coming soon'}
                    className={`option-pill wa-uniform-btn ${o.active && wallArtSize === o.key ? 'active-pill' : ''} ${!o.active ? 'wall-art-pill-disabled' : ''}`}
                    onClick={() => o.active && setWallArtSize(o.key)}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </div>

            <ul className="wall-art-features">
              <li>Solid black wooden frame (brown and white coming soon)</li>
              <li>Fade-resistant, vivid print</li>
              <li>Ready to hang, hooks included</li>
            </ul>

            <button type="button" className="btn-buy-it-now-blue mt-4" onClick={handleAddWallArtToCart}>
              ADD TO BAG • RS. {wallArtOption.price}.00 <span className="incl-gst-inline">incl. GST</span>
            </button>

            <button type="button" className="btn-new-order-outline" onClick={handleNewWallArtOrder}>
              + Create New Order
            </button>
            <p className="new-order-subtext">
              Your uploaded design is saved in Bag. Tap above to customize another order.
            </p>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 5. CUSTOM PRINTED FLAG / PILLOW CASE / BEDSHEET */}
      {/* ======================================================== */}
      {textile && textileSize && (
        <div className="custom-studio-content">
          <div className="wallpaper-live-preview-wrap">
            <div className={`textile-mockup textile-${textile.type}`}>
              <img src={textile.mockup} alt={`${textile.name} preview`} className="textile-mockup-img" width="1000" height="1000" />
              {textilePhoto ? (
                <img
                  src={textilePhoto}
                  alt={`Your design on the ${textile.name.toLowerCase()}`}
                  className="textile-print-overlay"
                  style={{
                    left: `${textile.area.left}%`,
                    top: `${textile.area.top}%`,
                    width: `${textile.area.width}%`,
                    height: `${textile.area.height}%`,
                    borderRadius: `${textile.area.radius}px`,
                  }}
                />
              ) : (
                <button
                  type="button"
                  className="textile-upload-hotspot"
                  onClick={() => textileInputRef.current?.click()}
                  style={{ left: `${textile.area.left}%`, top: `${textile.area.top}%`, width: `${textile.area.width}%`, height: `${textile.area.height}%` }}
                  aria-label="Upload your image"
                />
              )}
              {textilePhoto && (
                <span
                  className="textile-print-shade"
                  aria-hidden="true"
                  style={{ left: `${textile.area.left}%`, top: `${textile.area.top}%`, width: `${textile.area.width}%`, height: `${textile.area.height}%`, borderRadius: `${textile.area.radius}px` }}
                />
              )}
              {textilePhoto && (
                <button type="button" className="btn-change-wallpaper-img textile-change-btn" onClick={() => textileInputRef.current?.click()}>
                  Change Image
                </button>
              )}
            </div>
          </div>

          <div className="custom-options-controls">
            <h2 className="editor-heading">Customize Your {textile.name.replace('Custom Printed ', '')}</h2>
            <p className="editor-subheading">Upload your photo, logo or artwork. The preview shows how it will look once printed.</p>

            <input ref={textileInputRef} type="file" accept="image/*" onChange={handleTextileUpload} className="hidden" />

            {textilePhoto ? (
              <div className="photo-uploaded-chip">
                <Check size={16} className="text-emerald-500" />
                <span>Image loaded successfully</span>
                <button type="button" className="text-button" onClick={() => textileInputRef.current?.click()}>
                  Replace
                </button>
              </div>
            ) : (
              <button type="button" className="wallpaper-upload-box textile-upload-box" onClick={() => textileInputRef.current?.click()}>
                <UploadCloud size={28} />
                <strong>Upload Your Image</strong>
                <span>High-resolution JPG or PNG works best</span>
              </button>
            )}

            <div className="control-group">
              <label className="control-label">Size</label>
              <div className="wa-uniform-row">
                {textile.sizes.map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    className={`option-pill wa-uniform-btn ${textileSize.key === s.key ? 'active-pill' : ''}`}
                    onClick={() => setTextileSizeKey(s.key)}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <ul className="wall-art-features">
              {textile.features.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>

            <button type="button" className="btn-buy-it-now-blue mt-4" onClick={handleAddTextileToCart}>
              ADD TO BAG • RS. {textileSize.price}.00 <span className="incl-gst-inline">incl. GST</span>
            </button>

            <button type="button" className="btn-new-order-outline" onClick={handleNewTextileOrder}>
              + Create New Order
            </button>
            <p className="new-order-subtext">Your uploaded design is saved in Bag. Tap above to customize another order.</p>
          </div>
        </div>
      )}

      {/* POSTERS SIZE GUIDE MODAL */}
      {sizeChartOpen && (
        <div className="size-guide-modal-backdrop" onClick={() => setSizeChartOpen(false)}>
          <div className="size-guide-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="size-guide-modal-header">
              <div className="size-guide-modal-title">
                <Ruler size={18} className="text-slate-800" />
                <span>CUSTOM POSTERS • SIZE GUIDE</span>
              </div>
              <button
                type="button"
                className="btn-close-modal"
                onClick={() => setSizeChartOpen(false)}
                aria-label="Close size guide"
              >
                <X size={20} />
              </button>
            </div>

            <div className="size-guide-modal-body">
              <div className="size-guide-image-wrap" style={{ backgroundColor: '#ffffff' }}>
                <img
                  src="https://res.cloudinary.com/pyjyrmry/image/upload/v1793349669/dungeons_store_assets/custom-poster-size-guide_184f53.png?v=2"
                  alt="Custom Posters Size Guide - A3, A4, A5 Dimensions"
                  className="size-guide-graphic-img"
                />
              </div>
            </div>

            <div className="size-guide-modal-footer">
              <button
                type="button"
                className="btn-size-guide-done"
                onClick={() => setSizeChartOpen(false)}
              >
                Got It
              </button>
            </div>
          </div>
        </div>
      )}

      <Toast message={toast} />
    </main>
  );
}

// =============================================================
// DEDICATED WISHLIST PAGE (PAGE 5)
// =============================================================
export function WishlistPage() {
  const { wishlist = [] } = useStore();
  const [toast, setToast] = useState('');
  const { products: liveProducts, isLoading } = useLiveProductsWithStatus();

  const wishlistProducts = liveProducts.filter(
    (p) => wishlist.includes(p.slug) || wishlist.includes(p.id)
  );

  const handleMoveToBag = (product: Product) => {
    store.addToCart({
      productId: product.id,
      slug: product.slug,
      title: product.title,
      price: product.price,
      size: getDefaultSize(product),
      quantity: 1,
      orientation: product.orientation,
      artTreatment: product.artTreatment,
    });
    setToast(`${product.title} moved to Bag!`);
    window.setTimeout(() => setToast(''), 2500);
  };

  const handleRemove = (product: Product) => {
    store.toggleWishlist(product.slug);
    setToast(`${product.title} removed from Wishlist`);
    window.setTimeout(() => setToast(''), 2500);
  };

  return (
    <main className="postgenz-wishlist-page min-h-[75vh]">
      <section className="home-poster-section max-w-7xl mx-auto px-4 sm:px-6 py-6 md:py-10">
        <div className="poster-section-header">
          <h1 className="stencil-heading">MY WISHLIST</h1>
          <span className="stencil-subheading">
            {wishlistProducts.length > 0
              ? `${wishlistProducts.length} ${wishlistProducts.length === 1 ? 'SAVED ITEM' : 'SAVED ITEMS'}`
              : 'NO ITEMS SAVED'}
          </span>
        </div>

        {wishlistProducts.length === 0 ? (
          <div className="empty-state wishlist-empty py-16 px-4 text-center bg-white border border-neutral-200 rounded-2xl shadow-xs max-w-xl mx-auto my-6">
            <div className="w-20 h-20 bg-rose-50 rounded-full flex items-center justify-center mx-auto mb-5 text-rose-500">
              <Heart size={42} className="stroke-[1.5]" />
            </div>
            <h3 className="text-xl font-black text-neutral-900 mb-2 uppercase tracking-wide">
              YOUR WISHLIST IS EMPTY
            </h3>
            <p className="text-neutral-500 max-w-md mx-auto mb-6 text-sm leading-relaxed">
              Explore our trending posters, custom photobooth prints, and aesthetic wall art. Tap the heart icon to save items here!
            </p>
            <Link href="/collections/posters" className="btn-explore-more inline-flex items-center gap-2">
              <span>EXPLORE POSTERS</span>
              <ArrowRight size={16} />
            </Link>
          </div>
        ) : (
          <>
            <div className="four-col-laptop-grid mt-6">
              {wishlistProducts.map((product) => {
                const imageSrc = product.images?.[0];
                return (
                  <article key={product.id} className="postgenz-product-card" data-testid={`card-product-${product.id}`}>
                    <div className="product-media-wrap">
                      <Link href={`/products/${product.slug}`} className="product-media-link">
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
                        className="quick-cart-btn quick-wishlist-btn wishlist-active"
                        aria-label={`Remove ${product.title} from Wishlist`}
                        title="Remove from Wishlist"
                        onClick={() => handleRemove(product)}
                      >
                        <Heart
                          size={18}
                          strokeWidth={2.2}
                          fill="#ef4444"
                          color="#ef4444"
                        />
                      </button>
                    </div>

                    <div className="product-info-block">
                      <Link href={`/products/${product.slug}`} className="product-card-title">
                        {product.title}
                      </Link>
                      <div className="product-price-row">
                        <span className="current-price">{formatPrice(product.price)}</span>
                        <InclGst className="incl-gst-card" />
                        {product.compareAtPrice > product.price && (
                          <del className="compare-price">{formatPrice(product.compareAtPrice)}</del>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleMoveToBag(product)}
                        className="wishlist-bag-cta"
                      >
                        <ShoppingBag size={14} />
                        <span>MOVE TO BAG</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Clean Spacing & Explore Button to match Homepage */}
            <div className="explore-more-wrap wishlist-explore-more">
              <Link href="/collections/posters" className="btn-explore-more">
                EXPLORE MORE POSTERS
              </Link>
            </div>
          </>
        )}
      </section>
      <Toast message={toast} />
    </main>
  );
}

// =============================================================
// DEDICATED YOUR BAG PAGE (AMAZON / FLIPKART STYLE)
// =============================================================
export function CartPage() {
  const [, navigate] = useLocation();
  const { cart, coupon, wishlist = [] } = useStore();
  const totals = cartTotals(cart, coupon);
  const [toast, setToast] = useState('');

  const totalCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  // Compute Total MRP to show Flipkart/Amazon style savings
  const totalMRP = useMemo(() => {
    return cart.reduce((sum, item) => {
      const match = products.find((p) => p.id === item.productId || p.slug === item.slug);
      const mrp = match?.compareAtPrice && match.compareAtPrice > item.price
        ? match.compareAtPrice
        : Math.round(item.price * 1.5);
      return sum + mrp * item.quantity;
    }, 0);
  }, [cart]);

  const totalSavings = Math.max(0, (totalMRP - totals.subtotal) + totals.discount);

  // Automatically clamp any cart item if its quantity exceeds current catalog stock
  useEffect(() => {
    for (const item of cart) {
      if (item.customUpload) continue;
      const maxStock = getProductStock(item.slug || item.productId, item.title);
      if (maxStock > 0 && item.quantity > maxStock) {
        store.updateQuantity(item.key, maxStock);
      }
    }
  }, [cart]);

  const handleSaveForLater = (item: CartItem) => {
    const slugOrId = item.slug || item.productId;
    if (!wishlist.includes(slugOrId)) {
      store.toggleWishlist(slugOrId);
    }
    store.removeFromCart(item.key);
    setToast(`Saved "${item.title}" to Wishlist!`);
    window.setTimeout(() => setToast(''), 2500);
  };

  return (
    <main className="postgenz-cart-page min-h-[75vh] bg-[#f8f9fa] pb-16">
      {cart.length === 0 ? (
        <div className="empty-state cart-empty py-16 px-4 text-center bg-white border border-neutral-200 rounded-2xl shadow-xs max-w-xl mx-auto my-8">
          <div className="w-20 h-20 bg-neutral-100 rounded-full flex items-center justify-center mx-auto mb-5 text-neutral-400">
            <ShoppingBag size={42} className="stroke-[1.5]" />
          </div>
          <h3 className="text-xl font-black text-neutral-900 mb-2 uppercase tracking-wide">
            HEY, YOUR BAG IS EMPTY!
          </h3>
          <p className="text-neutral-500 max-w-md mx-auto mb-6 text-sm leading-relaxed">
            There is nothing in your bag right now. Let&apos;s explore our best-selling anime, aesthetic, and custom photo posters!
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link href="/collections/posters" className="btn-explore-more inline-flex items-center gap-2">
              <span>EXPLORE POSTERS</span>
              <ArrowRight size={16} />
            </Link>
            <Link href="/wishlist" className="py-2.5 px-5 rounded-full border border-neutral-300 text-xs font-bold text-neutral-700 hover:border-neutral-900 hover:text-neutral-900 transition-colors uppercase tracking-wider">
              VIEW WISHLIST
            </Link>
          </div>
        </div>
      ) : (
        <div className="bag-modern-wrapper w-full">
          {/* Clean Top Navigation Bar matching Checkout */}
          <div className="checkout-clean-nav">
            <Link href="/" className="checkout-back-btn">
              <ChevronLeft size={16} />
              <span>Continue Shopping</span>
            </Link>

            <div className="flex items-center gap-2">
              <span className="checkout-trust-badge-pill">
                <ShoppingBag size={14} />
                <span>SHOPPING BAG ({totalCount})</span>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start w-full">
            {/* Left Column: Cart Items List (8 cols on desktop) */}
            <div className="lg:col-span-8 flex flex-col gap-3.5 w-full">
              <div className="checkout-stepper-card">
                <div className="checkout-card-header">
                  <div className="step-label-group">
                    <div className="flex items-center gap-2">
                      <Package size={16} className="text-neutral-500 shrink-0" />
                      <h2 className="step-title-heading whitespace-nowrap">Items In Your Bag ({totalCount})</h2>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-2.5">
                  {cart.map((item) => (
                    <MyntraItemCard
                      key={item.key}
                      item={item}
                      onRemove={() => {
                        store.removeFromCart(item.key);
                        setToast('Item removed from bag');
                        window.setTimeout(() => setToast(''), 2000);
                      }}
                      onSaveForLater={() => handleSaveForLater(item)}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Right Column: Myntra Price Details & Place Order (4 cols on desktop) */}
            <div className="lg:col-span-4 lg:sticky lg:top-20 flex flex-col gap-4 w-full">
              <MyntraPriceDetails
                totalMRP={totalMRP}
                subtotal={totals.subtotal}
                discount={totals.discount}
                total={totals.total}
                totalItemCount={totals.totalItemCount}
                totalSavings={totalSavings}
                onProceed={() => navigate('/checkout')}
                proceedLabel={`PLACE ORDER • ${formatPrice(totals.total)}`}
                subtext={
                  <p className="text-[11px] text-neutral-400 text-center flex items-center justify-center gap-1.5 mt-1 font-medium tracking-wide">
                    <Lock size={12} className="text-neutral-400" />
                    <span>Secure payment with Razorpay</span>
                  </p>
                }
              />
            </div>
          </div>
        </div>
      )}
      <Toast message={toast} />
    </main>
  );
}

export const BagPage = CartPage;

// =============================================================
// CHECKOUT PAGE (MYNTRA-STYLE REDESIGN - PAGE 6)
// =============================================================
export function CheckoutPage() {
  const [, navigate] = useLocation();
  const { cart, coupon, savedAddresses = [], selectedAddressId } = useStore();
  const totals = cartTotals(cart, coupon);
  const activeAddress = savedAddresses.find((a) => a.id === selectedAddressId) || savedAddresses[0] || null;

  const [form, setForm] = useState({
    name: activeAddress?.name || '',
    email: '',
    phone: activeAddress?.phone || '',
    address: activeAddress ? [activeAddress.flat, activeAddress.locality, activeAddress.landmark].filter(Boolean).join(', ') : '',
    city: activeAddress?.city || '',
    state: activeAddress?.state || '',
    pincode: activeAddress?.pincode || '',
    country: 'India',
  });

  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');

  useEffect(() => {
    if (activeAddress) {
      const cleanPhone = activeAddress.phone ? activeAddress.phone.replace(/[^0-9]/g, '') : '';
      setForm((prev) => ({
        ...prev,
        name: activeAddress.name || prev.name,
        phone: activeAddress.phone || prev.phone,
        email: prev.email || (cleanPhone ? `${cleanPhone}@dungeons.in` : 'customer@dungeons.in'),
        address: [activeAddress.flat, activeAddress.locality, activeAddress.landmark].filter(Boolean).join(', '),
        city: activeAddress.city || prev.city,
        state: activeAddress.state || prev.state,
        pincode: activeAddress.pincode || prev.pincode,
      }));
    }
  }, [activeAddress?.id]);
  const [couponInput, setCouponInput] = useState('');
  const [couponFeedback, setCouponFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [toast, setToast] = useState('');

  const totalCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  // Calculate MRP & Savings
  const calculatedMRP = useMemo(() => {
    return cart.reduce((sum, item) => {
      const match = products.find((p) => p.id === item.productId || p.slug === item.slug);
      const mrp = match?.compareAtPrice && match.compareAtPrice > item.price
        ? match.compareAtPrice
        : Math.round(item.price * 1.5);
      return sum + mrp * item.quantity;
    }, 0);
  }, [cart]);

  const calculatedSavings = Math.max(0, (calculatedMRP - totals.subtotal) + totals.discount);

  const update = (key: keyof typeof form) => (e: ChangeEvent<HTMLInputElement>) => {
    setForm({ ...form, [key]: e.target.value });
    if (formErrors[key]) {
      setFormErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  // Swiggy & Zomato style Vouchers
  const availableVouchers = [
    {
      code: 'STUDIO10',
      title: 'Extra 10% OFF on All Posters',
      desc: 'Instant 10% discount across every item in your bag',
      badge: '10% OFF',
      minQty: 1,
    },
    {
      code: 'DUNGEONS3',
      title: 'Buy 2 Get 1 FREE (Special Offer)',
      desc: 'Buy any 2 posters and get the 3rd cheapest poster completely free',
      badge: 'B2G1 FREE',
      minQty: 3,
    },
    {
      code: 'FIRST10',
      title: 'Welcome 10% Discount',
      desc: 'Special welcome offer for new art lovers on their order',
      badge: 'WELCOME',
      minQty: 1,
    },
    {
      code: 'POSTER5',
      title: 'Buy 3 Get 2 FREE (Mega Bundle)',
      desc: 'Add 5 posters to your bag and pay only for 3 posters',
      badge: 'B3G2 FREE',
      minQty: 5,
    },
  ];

  const handleApplyCouponCode = (codeToApply: string) => {
    const code = codeToApply.trim().toUpperCase();
    if (!code) {
      setCouponFeedback({ type: 'error', text: 'Please enter a coupon code.' });
      return;
    }
    const validCodes = ['STUDIO10', 'FIRST10', 'DUNGEONS3', 'DUNGEONS5', 'POSTER3', 'POSTER5'];
    if (!validCodes.includes(code)) {
      setCouponFeedback({ type: 'error', text: 'Invalid coupon code. Try STUDIO10 for 10% off.' });
      return;
    }

    if ((code === 'DUNGEONS3' || code === 'POSTER3') && totalCount < 3) {
      const needed = 3 - totalCount;
      setCouponFeedback({ type: 'error', text: `Add ${needed} more poster${needed > 1 ? 's' : ''} to unlock this offer!` });
      return;
    }

    if ((code === 'DUNGEONS5' || code === 'POSTER5') && totalCount < 5) {
      const needed = 5 - totalCount;
      setCouponFeedback({ type: 'error', text: `Add ${needed} more poster${needed > 1 ? 's' : ''} to unlock this offer!` });
      return;
    }

    store.setCoupon(code);
    setCouponFeedback({ type: 'success', text: `🎉 Coupon ${code} applied successfully!` });
    setToast(`🎉 Coupon ${code} applied!`);
    window.setTimeout(() => setToast(''), 2500);
    setCouponInput('');
  };

  const handleRemoveCoupon = () => {
    store.setCoupon('');
    setCouponFeedback(null);
    setToast('Coupon removed');
    window.setTimeout(() => setToast(''), 2000);
  };

  const validate = () => {
    // If user already has an active selected address, it is valid!
    if (activeAddress) {
      if (!activeAddress.name?.trim() || !activeAddress.phone?.trim()) {
        return false;
      }
      return true;
    }

    const errs: Record<string, string> = {};
    if (!form.name.trim()) errs.name = 'Full name is required';
    if (!form.phone.trim()) errs.phone = 'Phone number is required';
    else if (!/^\+?[0-9\s-]{10,14}$/.test(form.phone.trim())) errs.phone = 'Enter a valid 10-digit mobile number';
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      errs.email = 'Enter a valid email address';
    }
    if (!form.address.trim()) errs.address = 'Street address is required';
    if (!form.city.trim()) errs.city = 'City is required';
    if (!form.state.trim()) errs.state = 'State is required';
    if (!form.pincode.trim()) errs.pincode = 'PIN code is required';
    else if (!/^[1-9][0-9]{5}$/.test(form.pincode.trim())) errs.pincode = 'Enter a valid 6-digit PIN code';

    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handlePlaceOrder = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    setError('');

    if (!cart.length) {
      setError('Your bag is empty. Please add items to checkout.');
      return;
    }

    if (totals.total < 300) {
      setError(`Minimum order amount is ₹300 (Current: ₹${totals.total}). Please add posters worth ₹${Math.max(0, 300 - totals.total)} more to proceed with checkout.`);
      return;
    }

    // If user has NO address at all, redirect to addresses page to add one
    if (!activeAddress && !validate()) {
      navigate('/addresses');
      setError('Please add or select a delivery address to place your order.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // Safely normalize customer & shipping address from activeAddress or form
    const customerName = (activeAddress?.name || form.name || 'Valued Customer').trim();
    const customerPhone = (activeAddress?.phone || form.phone || '').trim();
    const customerAddress = (
      activeAddress
        ? [activeAddress.flat, activeAddress.locality, activeAddress.landmark].filter(Boolean).join(', ')
        : form.address
    ).trim();
    const customerCity = (activeAddress?.city || form.city || 'City').trim();
    const customerState = (activeAddress?.state || form.state || 'State').trim();
    const customerPincode = (activeAddress?.pincode || form.pincode || '000000').trim();
    const cleanPhone = customerPhone.replace(/[^0-9]/g, '');
    const customerEmail = form.email?.trim() || (cleanPhone ? `${cleanPhone}@dungeons.in` : 'customer@dungeons.in');

    if (!customerAddress || !customerPhone) {
      navigate('/addresses');
      setError('Please select a valid delivery address with contact phone number.');
      return;
    }

    setIsProcessing(true);

    try {
      // 1. The server prices the bag from the database and opens a payment session.
      //    Prices, totals and payment status are never trusted from the browser.
      let created: any;
      try {
        const apiRes = await fetch('/api/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            customerName,
            customerEmail,
            customerPhone,
            shippingAddress: {
              name: activeAddress?.name || customerName,
              phone: activeAddress?.phone || customerPhone,
              pincode: activeAddress?.pincode || customerPincode,
              city: activeAddress?.city || customerCity,
              state: activeAddress?.state || customerState,
              locality: activeAddress?.locality || customerAddress,
              flat: activeAddress?.flat || customerAddress,
              landmark: activeAddress?.landmark || '',
              type: activeAddress?.type || 'home',
            },
            items: cart.map((item) => ({
              productId: item.productId,
              title: item.title,
              slug: item.slug,
              size: item.size,
              quantity: item.quantity,
              orientation: item.orientation || 'portrait',
              customUpload: item.customUpload,
              ...(item.frameColor ? { frameColor: item.frameColor } : {}),
            })),
            couponCode: coupon || undefined,
          }),
        });
        const data = await apiRes.json().catch(() => ({}));
        if (!apiRes.ok || !data?.success || !data?.payment?.razorpayOrderId) {
          setError(data?.error || `We could not start checkout (Error ${apiRes.status}). Please try again.`);
          return;
        }
        created = data;
      } catch {
        setError('We could not reach our checkout server. Please check your connection and try again.');
        return;
      }

      // 2. Open Razorpay for the server-locked amount
      const paymentResult = await paymentService.openRazorpayCheckout({
        keyId: created.payment.keyId,
        razorpayOrderId: created.payment.razorpayOrderId,
        amountPaise: created.payment.amount,
        currency: created.payment.currency,
        orderNumber: created.order.orderNumber,
        customerName,
        customerEmail,
        customerPhone,
        orderDescription: `DUNGEONS Order ${created.order.orderNumber} (${totals.totalItemCount} item(s))`,
      });

      if (paymentResult.status === 'success') {
        // 3. The server verifies the Razorpay signature before marking the order paid
        let verified = false;
        try {
          const verifyRes = await fetch(`/api/orders/${encodeURIComponent(created.order.id)}/verify-payment`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(paymentResult.response),
          });
          const verifyData = await verifyRes.json().catch(() => ({}));
          verified = verifyRes.ok && Boolean(verifyData?.success);
          if (!verified) {
            setError(verifyData?.error || `We could not confirm your payment. Please contact support with order ${created.order.orderNumber}.`);
          }
        } catch {
          setError(`Your payment went through but we could not confirm it yet. Please contact support with order ${created.order.orderNumber}.`);
        }
        if (!verified) return;

        const order = makeOrder({
          customer: { name: customerName, email: customerEmail, phone: customerPhone },
          address: {
            address: customerAddress,
            city: customerCity,
            state: customerState,
            pincode: customerPincode,
            country: form.country || 'India',
          },
          products: cart,
          customUploads: [],
          ...totals,
          subtotal: created.order.subtotal,
          shipping: created.order.shippingFee,
          discount: created.order.discount,
          total: created.order.total,
          paymentStatus: 'paid',
          paymentId: paymentResult.response.razorpay_payment_id,
          paymentMethod: 'razorpay',
          fulfillmentStatus: 'processing',
        });
        order.id = created.order.orderNumber;

        store.addOrder(order);
        navigate(`/checkout/success?order=${order.id}`);
      } else if (paymentResult.status === 'cancelled') {
        setError('Payment was cancelled. You can retry placing your order anytime.');
      } else {
        setError(`Payment could not be completed: ${paymentResult.message}`);
      }
    } catch (err: any) {
      const code = err?.statusCode || 500;
      setError(`Error ${code}: ${err?.message || 'Payment service error. Please try again.'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <main className="postgenz-checkout-page min-h-screen bg-[#f8f9fa] pb-16">
      <div className="modern-checkout-wrapper">
        {/* Clean Top Navigation Bar */}
        <div className="checkout-clean-nav">
          <button
            type="button"
            onClick={() => navigate('/bag')}
            className="checkout-back-btn"
          >
            <ChevronLeft size={16} />
            <span>Back to Bag</span>
          </button>

          <div className="flex items-center gap-2">
            <span className="checkout-trust-badge-pill">
              <ShieldCheck size={14} />
              <span>100% VERIFIED & SAFE</span>
            </span>
          </div>
        </div>

        {error && (
          <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs md:text-sm font-semibold flex items-center gap-2.5 shadow-xs">
            <span>⚠️</span>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Checkout Steps (8 cols on desktop) */}
          <div className="lg:col-span-8 flex flex-col gap-3.5">

            {/* STEP 1: DELIVERY ADDRESS */}
            <div className="checkout-stepper-card">
              <div className="checkout-card-header">
                <div className="step-label-group">
                  <div className="flex items-center gap-2">
                    <MapPin size={16} className="text-neutral-500" />
                    <h2 className="step-title-heading">Delivery Address</h2>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/addresses')}
                  className="step-edit-btn"
                >
                  {activeAddress || form.name ? 'Change' : 'Add'}
                </button>
              </div>

              {activeAddress || (form.name && form.address) ? (
                <div className="space-y-1.5 text-xs sm:text-sm text-neutral-700">
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-sm sm:text-base text-neutral-900">
                      {activeAddress ? activeAddress.name : form.name}
                    </span>
                    <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {activeAddress ? activeAddress.type.toUpperCase() : 'HOME'}
                    </span>
                  </div>
                  <p className="text-neutral-600 leading-relaxed pt-0.5">
                    {activeAddress
                      ? `${[activeAddress.flat, activeAddress.locality, activeAddress.landmark, activeAddress.city, activeAddress.state].filter(Boolean).join(', ')} – ${activeAddress.pincode}`
                      : `${form.address}, ${form.city}, ${form.state} – ${form.pincode}`}
                  </p>
                  <p className="text-neutral-800 font-semibold pt-1">
                    Mobile: <span className="font-extrabold text-neutral-900">+91 {activeAddress ? activeAddress.phone : form.phone}</span>
                  </p>
                </div>
              ) : (
                <div className="py-2">
                  <p className="text-xs text-neutral-500 mb-3">No delivery address selected.</p>
                  <button
                    type="button"
                    onClick={() => navigate('/addresses')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-neutral-900 text-white text-xs font-bold uppercase tracking-wider hover:bg-neutral-800 transition"
                  >
                    <Plus size={14} />
                    <span>Add Delivery Address</span>
                  </button>
                </div>
              )}
            </div>

            {/* STEP 2: ORDER ITEMS SUMMARY */}
            <div className="checkout-stepper-card">
              <div className="checkout-card-header">
                <div className="step-label-group">
                  <div className="flex items-center gap-2">
                    <Package size={16} className="text-neutral-500" />
                    <h2 className="step-title-heading">Order Items ({totalCount})</h2>
                  </div>
                </div>
              </div>

              {cart.length === 0 ? (
                <div className="text-center py-6 text-neutral-500 text-xs">
                  Your bag is empty.{' '}
                  <Link href="/collections/posters" className="text-rose-600 font-bold underline">
                    Explore Posters
                  </Link>
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {cart.map((item) => (
                    <MyntraItemCard
                      key={item.key}
                      item={item}
                      onRemove={() => {
                        store.removeFromCart(item.key);
                        setToast('Item removed from bag');
                        window.setTimeout(() => setToast(''), 2000);
                      }}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* STEP 3: COUPONS & BANK OFFERS (MYNTRA REFERENCE STYLE) */}
            <div className="w-full">
              <SwiggyCouponBox
                subtotal={totals.subtotal}
                totalCount={totalCount}
                showHeader={true}
                onAppliedToast={(msg) => {
                  setToast(msg);
                  window.setTimeout(() => setToast(''), 2500);
                }}
              />
            </div>
          </div>

          {/* Right Column: Price Details & Place Order with Razorpay Guarantee */}
          <div className="lg:col-span-4 lg:sticky lg:top-20 flex flex-col gap-4 w-full">
            <MyntraPriceDetails
              totalMRP={calculatedMRP}
              subtotal={totals.subtotal}
              discount={totals.discount}
              total={totals.total}
              totalItemCount={totalCount}
              totalSavings={calculatedSavings}
              onProceed={() => handlePlaceOrder()}
              disabled={isProcessing || cart.length === 0}
              proceedLabel={isProcessing ? 'PROCESSING...' : `PLACE ORDER • ${formatPrice(totals.total)}`}
              subtext={
                <p className="text-[11px] text-neutral-400 text-center flex items-center justify-center gap-1.5 mt-1 font-medium tracking-wide">
                  <Lock size={12} className="text-neutral-400" />
                  <span>Secure payment with Razorpay</span>
                </p>
              }
            />
          </div>
        </form>
      </div>
      <Toast message={toast} />
    </main>
  );
}

export function OrderSuccessPage() {
  const id = new URLSearchParams(window.location.search).get('order');
  const { orders } = useStore();
  const [copied, setCopied] = useState(false);

  // Find order
  const order = orders.find((item) => item.id === id) || orders[0] || null;

  if (!order) {
    return (
      <main className="success-page-shell">
        <div className="success-container">
          <div className="orders-empty-state-box text-center py-16 px-4 bg-white rounded-2xl border border-neutral-100 shadow-sm">
            <h2 className="text-xl font-black text-neutral-900 mb-2">No Active Order Found</h2>
            <p className="text-sm text-neutral-500 mb-6 max-w-sm mx-auto">
              We couldn't find details for this order session. You can view all your placed orders in your account.
            </p>
            <div className="flex items-center justify-center gap-3">
              <Link href="/account/orders" className="px-5 py-2.5 rounded-full bg-neutral-900 text-white text-xs font-bold uppercase tracking-wider hover:bg-neutral-800 transition">
                View My Orders
              </Link>
              <Link href="/collections/posters" className="px-5 py-2.5 rounded-full bg-neutral-100 text-neutral-800 text-xs font-bold uppercase tracking-wider hover:bg-neutral-200 transition">
                Browse Posters
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  // Calculate delivery date (7–8 business days from order)
  const estimatedDate = new Date();
  estimatedDate.setDate(estimatedDate.getDate() + 8);
  const deliveryStr = estimatedDate.toLocaleDateString('en-IN', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const handleCopyOrderId = () => {
    if (order?.id) {
      navigator.clipboard?.writeText(order.id);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <main className="success-page-shell">
      <div className="success-container">
        {/* Hero Celebration Card */}
        <div className="success-hero-card">
          <div className="success-check-badge-wrap">
            <Check size={32} strokeWidth={3} />
          </div>

          <h1 className="success-hero-title">ORDER PLACED SUCCESSFULLY!</h1>
          <p className="success-hero-sub">
            Thank you for ordering with <strong>DUNGEONS</strong>. Your high-definition archival art prints are now in production and will be safely packed in heavy-duty protective hard tubes.
          </p>

          <div className="success-ref-strip">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-neutral-400 uppercase tracking-wider">ORDER ID:</span>
              <span className="success-ref-id">#{order.id}</span>
              <button
                type="button"
                onClick={handleCopyOrderId}
                className="p-1 hover:bg-neutral-200 rounded text-neutral-500 hover:text-neutral-900 transition-colors cursor-pointer"
                title="Copy Order ID"
              >
                {copied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
              </button>
              {copied && (
                <span className="text-[10px] font-bold text-emerald-600 uppercase">COPIED!</span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <span className="success-status-pill">
                <CheckCircle2 size={12} />
                <span>PAID VIA RAZORPAY</span>
              </span>
            </div>
          </div>
        </div>

        {/* 4-Step Tracker Card */}
        <div className="order-tracker-card">
          <div className="order-tracker-steps">
            {/* Step 1 */}
            <div className="tracker-step-item is-active">
              <div className="tracker-step-dot completed">
                <Check size={14} strokeWidth={3} />
              </div>
              <span className="tracker-step-label">Confirmed</span>
            </div>

            {/* Step 2 */}
            <div className="tracker-step-item is-active">
              <div className="tracker-step-dot active">
                <Sparkles size={13} />
              </div>
              <span className="tracker-step-label">Printing</span>
            </div>

            {/* Step 3 */}
            <div className="tracker-step-item">
              <div className="tracker-step-dot pending">
                <Truck size={13} />
              </div>
              <span className="tracker-step-label">Dispatch</span>
            </div>

            {/* Step 4 */}
            <div className="tracker-step-item">
              <div className="tracker-step-dot pending">
                <Package size={13} />
              </div>
              <span className="tracker-step-label">Delivered</span>
            </div>
          </div>

          <div className="delivery-estimate-box">
            <Truck size={20} className="text-emerald-600 shrink-0 mt-0.5" />
            <div className="text-left">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-extrabold text-emerald-800 uppercase tracking-wider">
                  ESTIMATED DELIVERY DATE
                </span>
                <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded">
                  7–8 Business Days
                </span>
              </div>
              <strong className="text-sm font-extrabold text-neutral-900 block mt-0.5">
                {deliveryStr}
              </strong>
              <p className="text-xs text-neutral-600 mt-0.5">
                Live dispatch updates &amp; tracking number will be sent directly to your WhatsApp &amp; SMS.
              </p>
            </div>
          </div>
        </div>

        {/* Order Details & Summary Card */}
        <div className="order-details-card">
          <div className="order-card-section-title">
            <Package size={14} className="text-neutral-500" />
            <span>ORDER ITEMS ({order.products?.length || 0})</span>
          </div>

          {/* Purchased Items List */}
          <div className="order-items-compact-list">
            {order.products?.map((item) => (
              <div key={item.key} className="order-compact-item">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="compact-item-media">
                    {item.customUpload?.preview ? (
                      <img src={item.customUpload.preview} alt={item.title} />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center font-black text-[9px] bg-neutral-900 text-white">
                        POSTER
                      </div>
                    )}
                  </div>
                  <div className="compact-item-info">
                    <span className="compact-item-title" title={item.title}>
                      {item.title}
                    </span>
                    <div className="compact-item-meta">
                      <span className="font-semibold text-neutral-700 bg-neutral-100 px-1.5 py-0.2 rounded">
                        Size: {item.size}
                      </span>
                      <span>Qty: {item.quantity}</span>
                      <span className="text-emerald-600 font-bold">300 GSM Archival</span>
                    </div>
                  </div>
                </div>
                <div className="compact-item-price">
                  {formatPrice(item.price * item.quantity)} <InclGst />
                </div>
              </div>
            ))}
          </div>

          {/* Address & Payment Breakdown Grid */}
          <div className="order-summary-split-grid">
            {/* Delivery Address */}
            <div>
              <div className="order-card-section-title">
                <MapPin size={13} className="text-neutral-500" />
                <span>DELIVERY ADDRESS</span>
              </div>
              <div className="address-block-content text-left">
                <p className="font-extrabold text-xs text-neutral-900 mb-0.5">
                  {order.customer.name}
                </p>
                <p className="text-[11px] text-neutral-600 leading-relaxed">
                  {order.address.address}, {order.address.city}, {order.address.state} - {order.address.pincode}
                </p>
                <p className="text-[11px] text-neutral-500 mt-1 font-medium">
                  Phone: <strong>{order.customer.phone}</strong>
                </p>
              </div>
            </div>

            {/* Payment Summary */}
            <div>
              <div className="order-card-section-title">
                <CreditCard size={13} className="text-neutral-500" />
                <span>PAYMENT SUMMARY</span>
              </div>
              <div className="address-block-content text-left">
                <div className="breakdown-row">
                  <span>Payment Mode:</span>
                  <span className="font-bold text-neutral-800">Razorpay (Online)</span>
                </div>
                <div className="breakdown-row">
                  <span>Delivery Charges:</span>
                  <span className="text-emerald-600 font-bold uppercase">FREE</span>
                </div>
                <div className="breakdown-row total-highlight">
                  <span>Total Paid:</span>
                  <span>{formatPrice(order.total)} <InclGst /></span>
                </div>
              </div>
            </div>
          </div>

          {/* WhatsApp Support Strip */}
          <a
            href={`https://wa.me/919265964547?text=${encodeURIComponent(`Hi DUNGEONS, I have a query about my order #${order.id}`)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="whatsapp-support-pill"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <MessageCircle size={16} />
              </div>
              <div className="text-left">
                <span className="text-xs font-extrabold text-neutral-900 block">
                  Need Help or Have Custom Requests?
                </span>
                <span className="text-[11px] text-neutral-500 block">
                  Chat directly with our studio support team on WhatsApp
                </span>
              </div>
            </div>
            <ArrowRight size={15} className="text-neutral-400 shrink-0" />
          </a>
        </div>

        {/* Action CTAs */}
        <div className="success-action-btns-group">
          <Link href="/collections/posters" className="success-btn-primary">
            <ShoppingBag size={16} />
            <span>CONTINUE SHOPPING</span>
            <ArrowRight size={16} />
          </Link>
          <Link href="/account/orders" className="success-btn-secondary">
            <span>VIEW ORDER HISTORY</span>
          </Link>
        </div>
      </div>
    </main>
  );
}

export function SearchPage() {
  const [, navigate] = useLocation();
  const searchString = useSearch();
  const q = (new URLSearchParams(searchString).get('q') || '').trim();
  const { products: liveProducts, isLoading } = useLiveProductsWithStatus();
  const recent = useRecentSearches();
  const [kind, setKind] = useState<'all' | ProductKind>('all');
  const [sort, setSort] = useState<'relevance' | 'low' | 'high' | 'new'>('relevance');
  const [category, setCategory] = useState('all');

  // New search: reset filters, remember it, update the tab title
  useEffect(() => {
    setKind('all');
    setCategory('all');
    setSort('relevance');
    if (q) addRecentSearch(q);
    document.title = q ? `${q} | Search DUNGEONS` : 'Search | DUNGEONS';
    window.scrollTo(0, 0);
  }, [q]);

  const results = useMemo(() => (q ? smartSearch(q, liveProducts) : []), [q, liveProducts]);
  const correction = useMemo(() => (q && results.length === 0 ? didYouMean(q, liveProducts) : null), [q, results.length, liveProducts]);

  const kindCounts = useMemo(() => {
    const c: Record<ProductKind, number> = { poster: 0, 'wall-art': 0, decor: 0 };
    results.forEach((r) => { c[r.kind] += 1; });
    return c;
  }, [results]);
  const byKind = useMemo(() => (kind === 'all' ? results : results.filter((r) => r.kind === kind)), [results, kind]);
  const categoryCounts = useMemo(() => {
    const m = new Map<string, number>();
    byKind.forEach((r) => m.set(r.categoryLabel, (m.get(r.categoryLabel) || 0) + 1));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [byKind]);
  const visible = useMemo(() => {
    const list = category === 'all' ? byKind : byKind.filter((r) => r.categoryLabel === category);
    const items = list.map((r) => r.product);
    if (sort === 'low') return [...items].sort((a, b) => a.price - b.price);
    if (sort === 'high') return [...items].sort((a, b) => b.price - a.price);
    if (sort === 'new') return [...items].sort((a, b) => String((b as any).createdAt || b.id).localeCompare(String((a as any).createdAt || a.id)));
    return items;
  }, [byKind, category, sort]);

  const kinds = (Object.keys(kindCounts) as ProductKind[]).filter((k) => kindCounts[k] > 0);
  const summary = kinds.length === 1 ? KIND_LABEL[kinds[0]] : kinds.map((k) => KIND_LABEL[k]).join(', ');
  const go = (term: string) => navigate(`/search?q=${encodeURIComponent(term)}`);

  return (
    <main className="srch-page">
      <div className="srch-head">
        <nav className="srch-crumbs" aria-label="Breadcrumb">
          <Link href="/">Home</Link> <span>/</span> <span>Search</span>
        </nav>
        {q ? (
          <>
            <h1 className="srch-title">
              Results for <span>“{q}”</span>
            </h1>
            {!isLoading || results.length > 0 ? (
              <p className="srch-sub">
                {results.length} item{results.length === 1 ? '' : 's'}
                {results.length > 0 && summary ? ` in ${summary}` : ''}
              </p>
            ) : null}
          </>
        ) : (
          <h1 className="srch-title">What are you looking for?</h1>
        )}
      </div>

      {q && results.length > 0 && (
        <div className="srch-toolbar">
          <div className="srch-tabs" role="tablist" aria-label="Product type">
            <button type="button" role="tab" aria-selected={kind === 'all'} className={`srch-tab ${kind === 'all' ? 'is-active' : ''}`} onClick={() => { setKind('all'); setCategory('all'); }}>
              All <span>{results.length}</span>
            </button>
            {kinds.map((k) => (
              <button key={k} type="button" role="tab" aria-selected={kind === k} className={`srch-tab ${kind === k ? 'is-active' : ''}`} onClick={() => { setKind(k); setCategory('all'); }}>
                {KIND_LABEL[k]} <span>{kindCounts[k]}</span>
              </button>
            ))}
          </div>
          <label className="srch-sort">
            <span>Sort by</span>
            <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
              <option value="relevance">Relevance</option>
              <option value="low">Price: Low to High</option>
              <option value="high">Price: High to Low</option>
              <option value="new">Newest</option>
            </select>
          </label>
        </div>
      )}

      {q && categoryCounts.length > 1 && (
        <div className="srch-chips" aria-label="Filter by category">
          <button type="button" className={`srch-chip ${category === 'all' ? 'is-active' : ''}`} onClick={() => setCategory('all')}>
            All categories
          </button>
          {categoryCounts.map(([label, count]) => (
            <button key={label} type="button" className={`srch-chip ${category === label ? 'is-active' : ''}`} onClick={() => setCategory(label)}>
              {label} <span>({count})</span>
            </button>
          ))}
        </div>
      )}

      <div className="srch-body">
        {q && isLoading && results.length === 0 ? (
          <div className="collection-grid-container four-col-laptop-grid">
            {[1, 2, 3, 4].map((n) => <ProductCardSkeleton key={n} />)}
          </div>
        ) : q && results.length === 0 ? (
          <div className="srch-empty">
            <Search size={40} className="srch-empty-icon" />
            <h2>No results for “{q}”</h2>
            {correction ? (
              <p>
                Did you mean{' '}
                <button type="button" className="srch-link" onClick={() => go(correction)}>
                  “{correction}”
                </button>
                ?
              </p>
            ) : (
              <p>Check the spelling, or try a simpler word like “anime”, “wall art” or “bean bag”.</p>
            )}
            <SearchSuggestionChips title="Popular searches" items={POPULAR_SEARCHES} onPick={go} />
            <div className="srch-empty-actions">
              <Link href="/collections/posters" className="srch-btn">Shop posters</Link>
              <Link href="/collections/wall-art" className="srch-btn srch-btn-ghost">Shop wall art</Link>
            </div>
          </div>
        ) : q ? (
          <div className="collection-grid-container four-col-laptop-grid srch-grid">
            {visible.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <div className="srch-empty srch-start">
            {recent.length > 0 && <SearchSuggestionChips title="Your recent searches" items={recent} onPick={go} />}
            <SearchSuggestionChips title="Popular searches" items={POPULAR_SEARCHES} onPick={go} />
          </div>
        )}
      </div>
    </main>
  );
}

function SearchSuggestionChips({ title, items, onPick }: { title: string; items: string[]; onPick: (q: string) => void }) {
  return (
    <div className="srch-suggest">
      <div className="srch-suggest-title">{title}</div>
      <div className="srch-chips srch-chips-center">
        {items.map((item) => (
          <button key={item} type="button" className="srch-chip" onClick={() => onPick(item)}>
            {item}
          </button>
        ))}
      </div>
    </div>
  );
}

export function AccountPage() {
  const { demoUser } = useStore();
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [isRegister, setIsRegister] = useState(false);

  const handleAuth = (e: FormEvent) => {
    e.preventDefault();
    store.setDemoUser({ name: name || 'Demo User', email: email || 'user@example.com' });
  };

  return (
    <main className="postgenz-account-page auth-page-v2">
      {!demoUser && (
        <div className="auth-brand-block">
          <img src="/assets/dungeons-splash-4k.png" alt="DUNGEONS - Within the Dungeons, Treasures Await" width="318" height="224" className="auth-brand-logo" />
        </div>
      )}
      <div className="collection-top-header auth-title-row">
        <h1 className="collection-main-title">{demoUser ? 'MY ACCOUNT' : isRegister ? 'REGISTER' : 'LOG IN'}</h1>
      </div>

      <div className="account-card-box">
        {demoUser ? (
          <div className="profile-logged-in">
            <div className="user-avatar-circle">
              {demoUser.name.slice(0, 2).toUpperCase()}
            </div>
            <h3>{demoUser.name}</h3>
            <p className="user-email-text">{demoUser.email}</p>
            <div className="account-quick-links">
              <Link href="/account/orders" className="account-link-btn">
                <Package size={18} />
                <span>My Orders</span>
              </Link>
              <Link href="/account/addresses" className="account-link-btn">
                <MapPin size={18} />
                <span>Saved Addresses</span>
              </Link>
              <button
                type="button"
                className="button outline button-wide mt-4"
                onClick={() => store.setDemoUser(null)}
              >
                Log Out
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleAuth} className="auth-form-card">
            {isRegister && (
              <div className="input-field-group">
                <label>Your Name</label>
                <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Full Name" />
              </div>
            )}
            <div className="input-field-group">
              <label>Email Address</label>
              <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
            </div>
            <div className="input-field-group">
              <label>Password</label>
              <input required type="password" placeholder="••••••••" />
            </div>
            <button type="submit" className="button postgenz-btn button-wide">
              {isRegister ? 'Create Account' : 'Log In'}
            </button>
            <div className="auth-toggle-text">
              <button type="button" onClick={() => setIsRegister(!isRegister)}>
                {isRegister ? 'Already have an account? Log In' : "Don't have an account? Register"}
              </button>
            </div>
          </form>
        )}
      </div>

    </main>
  );
}

export function OrdersPage() {
  const { orders } = useStore();
  const [, navigate] = useLocation();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'in_progress' | 'delivered'>('all');

  // User orders list
  const displayOrders = orders;

  const filteredOrders = displayOrders.filter((order) => {
    if (filter === 'in_progress') return order.fulfillmentStatus === 'processing' || order.fulfillmentStatus === 'pending' || order.fulfillmentStatus === 'shipped';
    if (filter === 'delivered') return order.fulfillmentStatus === 'delivered';
    return true;
  });

  const handleCopy = (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    navigator.clipboard?.writeText(id);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  const handleBuyAgain = (item: CartItem, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    store.addToCart({
      productId: item.productId,
      title: item.title,
      slug: item.slug,
      price: item.price,
      size: item.size,
      quantity: 1,
      orientation: item.orientation,
      artTreatment: item.artTreatment,
      customUpload: item.customUpload,
    });
    navigate('/cart');
  };

  return (
    <main className="orders-page-shell">
      <div className="orders-page-container">
        {/* Header & Filter Row */}
        <div className="orders-page-header">
          <div>
            <h1 className="orders-heading-title">
              <span>MY ORDERS</span>
              <span className="orders-count-badge">{displayOrders.length} {displayOrders.length === 1 ? 'Order' : 'Orders'}</span>
            </h1>
            <p className="text-xs text-neutral-500 mt-1">
              Track shipments, manage deliveries, view invoices and reorder prints.
            </p>
          </div>

          <div className="orders-filter-chips">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`order-filter-chip ${filter === 'all' ? 'active' : ''}`}
            >
              All Orders ({displayOrders.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('in_progress')}
              className={`order-filter-chip ${filter === 'in_progress' ? 'active' : ''}`}
            >
              In Production ({displayOrders.filter(o => o.fulfillmentStatus !== 'delivered').length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('delivered')}
              className={`order-filter-chip ${filter === 'delivered' ? 'active' : ''}`}
            >
              Delivered ({displayOrders.filter(o => o.fulfillmentStatus === 'delivered').length})
            </button>
          </div>
        </div>

        {/* Orders List */}
        {filteredOrders.length === 0 ? (
          <div className="orders-empty-state-box">
            <div className="empty-state-icon-circle">
              <Package size={32} />
            </div>
            <h3 className="text-lg font-black text-neutral-900 mb-1">No Orders Found</h3>
            <p className="text-xs text-neutral-500 max-w-sm mx-auto mb-5">
              You don't have any orders under this category. Discover our latest collection of premium art prints!
            </p>
            <Link href="/collections/posters" className="success-btn-primary max-w-xs mx-auto">
              <ShoppingBag size={16} />
              <span>EXPLORE BESTSELLERS</span>
            </Link>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {filteredOrders.map((order) => {
              // Calculate estimated delivery
              const dateObj = new Date(order.createdAt);
              const estDate = new Date(dateObj);
              estDate.setDate(estDate.getDate() + 8);
              const estDeliveryStr = estDate.toLocaleDateString('en-IN', {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
              });

              return (
                <div key={order.id} className="amazon-order-card">
                  {/* Card Top Meta Bar (Amazon / Flipkart Style) */}
                  <div className="order-card-top-bar">
                    <div className="order-meta-info-group">
                      <div className="meta-info-item">
                        <span className="meta-item-label">Order Placed</span>
                        <span className="meta-item-value">
                          {new Date(order.createdAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                      </div>

                      <div className="meta-info-item">
                        <span className="meta-item-label">Total Amount</span>
                        <span className="meta-item-value">{formatPrice(order.total)} <InclGst /></span>
                      </div>

                      <div className="meta-info-item">
                        <span className="meta-item-label">Ship To</span>
                        <span className="meta-item-value underline cursor-help" title={`${order.address.address}, ${order.address.city}`}>
                          {order.customer.name}
                        </span>
                      </div>
                    </div>

                    <div className="order-top-actions">
                      <div className="flex items-center gap-1.5 bg-white border border-neutral-200 px-2.5 py-1 rounded-lg">
                        <span className="text-[10px] text-neutral-400 font-bold uppercase">ORDER #</span>
                        <span className="order-id-code">{order.id}</span>
                        <button
                          type="button"
                          onClick={(e) => handleCopy(order.id, e)}
                          className="text-neutral-400 hover:text-neutral-900 ml-0.5 cursor-pointer"
                          title="Copy Order ID"
                        >
                          {copiedId === order.id ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                        </button>
                      </div>

                      <Link
                        href={`/account/orders/${order.id}`}
                        className="text-xs font-bold text-neutral-800 hover:text-black underline shrink-0"
                      >
                        Order Details
                      </Link>
                    </div>
                  </div>

                  {/* Status Indicator Banner */}
                  <div className="order-status-indicator">
                    <div className="status-badge-text">
                      <Sparkles size={14} className="text-emerald-600" />
                      <span>
                        {order.fulfillmentStatus === 'delivered'
                          ? 'Delivered Successfully'
                          : 'In Production • 300 GSM Archival Printing'}
                      </span>
                    </div>

                    <div className="expected-date-text">
                      {order.fulfillmentStatus === 'delivered' ? (
                        <span className="text-emerald-700 font-bold">Package Delivered</span>
                      ) : (
                        <span>Expected by <strong>{estDeliveryStr}</strong></span>
                      )}
                    </div>
                  </div>

                  {/* Flipkart / Myntra 4-Step Visual Tracking Stepper */}
                  <div className="order-tracker-card" style={{ margin: 0, borderRadius: 0, borderLeft: 'none', borderRight: 'none', borderTop: 'none', borderBottom: '1px solid #f1f5f9', padding: '14px 16px', background: '#fafbfc' }}>
                    <div className="order-tracker-steps">
                      <div className="tracker-step-item is-active">
                        <div className="tracker-step-dot completed">
                          <Check size={12} strokeWidth={3} />
                        </div>
                        <span className="tracker-step-label">Order Placed</span>
                      </div>

                      <div className="tracker-step-item is-active">
                        <div className={`tracker-step-dot ${order.fulfillmentStatus === 'delivered' || order.fulfillmentStatus === 'shipped' ? 'completed' : 'active'}`}>
                          {order.fulfillmentStatus === 'delivered' || order.fulfillmentStatus === 'shipped' ? (
                            <Check size={12} strokeWidth={3} />
                          ) : (
                            <Sparkles size={11} />
                          )}
                        </div>
                        <span className="tracker-step-label">Printing / Confirmed</span>
                      </div>

                      <div className={`tracker-step-item ${order.fulfillmentStatus === 'delivered' || order.fulfillmentStatus === 'shipped' ? 'is-active' : ''}`}>
                        <div className={`tracker-step-dot ${order.fulfillmentStatus === 'delivered' ? 'completed' : order.fulfillmentStatus === 'shipped' ? 'active' : 'pending'}`}>
                          {order.fulfillmentStatus === 'delivered' ? (
                            <Check size={12} strokeWidth={3} />
                          ) : (
                            <Truck size={11} />
                          )}
                        </div>
                        <span className="tracker-step-label">Shipped</span>
                      </div>

                      <div className={`tracker-step-item ${order.fulfillmentStatus === 'delivered' ? 'is-active' : ''}`}>
                        <div className={`tracker-step-dot ${order.fulfillmentStatus === 'delivered' ? 'completed' : 'pending'}`}>
                          <Package size={11} />
                        </div>
                        <span className="tracker-step-label">
                          {order.fulfillmentStatus === 'delivered' ? 'Delivered' : `Delivery by ${estDeliveryStr}`}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Items List Inside Card (Same box & style as shopping bag) */}
                  <div className="order-card-items-wrap p-4 flex flex-col gap-3">
                    {order.products.map((item) => (
                      <MyntraItemCard
                        key={item.key}
                        item={item}
                        isOrderMode={true}
                        orderStatus={order.fulfillmentStatus === 'delivered' ? 'Delivered' : 'In Production'}
                        orderDate={estDeliveryStr}
                      />
                    ))}
                  </div>

                  {/* Delivery Address & Assurance Bar (Flipkart / Myntra Style) */}
                  <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
                    <div className="flex items-center gap-2">
                      <MapPin size={13} className="text-slate-400 shrink-0" />
                      <span><strong>Deliver to:</strong> {order.address.address}, {order.address.city} - {order.address.pincode} ({order.customer.phone})</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-emerald-700 font-medium text-[11px]">
                      <ShieldCheck size={13} />
                      <span>7-Day Replacement Guarantee</span>
                    </div>
                  </div>

                  {/* Card Bottom Actions (Amazon / Flipkart Style) */}
                  <div className="order-card-bottom-bar">
                    <div className="order-actions-row">
                      <Link
                        href={`/checkout/success?order=${order.id}`}
                        className="order-btn-track"
                      >
                        <Truck size={14} />
                        <span>Track Package</span>
                      </Link>

                      {order.products[0] && (
                        <button
                          type="button"
                          onClick={(e) => handleBuyAgain(order.products[0], e)}
                          className="order-btn-secondary cursor-pointer"
                        >
                          <ShoppingBag size={14} />
                          <span>Buy Again</span>
                        </button>
                      )}

                      <Link
                        href={`/account/orders/${order.id}`}
                        className="order-btn-secondary"
                      >
                        <span>View Invoice</span>
                      </Link>
                    </div>

                    <a
                      href={`https://wa.me/919265964547?text=${encodeURIComponent(`Hi DUNGEONS, I need help with my order #${order.id}`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="order-help-link"
                    >
                      <MessageCircle size={13} />
                      <span>Need help with this order?</span>
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}

export function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { orders } = useStore();
  const [copied, setCopied] = useState(false);

  // Find order
  const order = orders.find((o) => o.id === id) || null;

  if (!order) {
    return (
      <main className="invoice-page-shell">
        <div className="invoice-page-container">
          <div className="orders-empty-state-box">
            <h3 className="text-lg font-black text-neutral-900 mb-2">Invoice Not Found</h3>
            <p className="text-xs text-neutral-500 mb-4">We couldn't locate this order invoice in our database.</p>
            <Link href="/account/orders" className="success-btn-primary max-w-xs mx-auto">
              Back to My Orders
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const handleCopy = () => {
    navigator.clipboard?.writeText(order.id);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePrint = () => {
    window.print();
  };

  // Calculate tax breakdown (inclusive 18% GST standard for printed posters HSN 4911)
  const totalAmount = order.total;
  const taxableBase = Math.round((totalAmount / 1.18) * 100) / 100;
  const totalTax = Math.round((totalAmount - taxableBase) * 100) / 100;
  const cgst = Math.round((totalTax / 2) * 100) / 100;
  const sgst = Math.round((totalTax / 2) * 100) / 100;

  return (
    <main className="invoice-page-shell">
      <div className="invoice-page-container">
        {/* Invoice Action Toolbar */}
        <div className="invoice-toolbar">
          <Link href="/account/orders" className="invoice-toolbar-btn btn-outline">
            <ArrowLeft size={14} />
            <span>Back to Orders</span>
          </Link>

          <div className="flex items-center gap-2">
            <button type="button" onClick={handlePrint} className="invoice-toolbar-btn btn-print">
              <Printer size={14} />
              <span>Print Tax Invoice</span>
            </button>

            <button type="button" onClick={handlePrint} className="invoice-toolbar-btn btn-outline">
              <Download size={14} />
              <span>Download PDF</span>
            </button>

            <Link href={`/checkout/success?order=${order.id}`} className="invoice-toolbar-btn btn-outline">
              <Truck size={14} />
              <span>Live Tracking</span>
            </Link>
          </div>
        </div>

        {/* The Official Tax Invoice Document */}
        <div className="tax-invoice-paper">
          {/* Header Grid: Seller Details & Invoice Identification */}
          <div className="invoice-header-grid">
            <div>
              <div className="flex items-center gap-2">
                <span className="invoice-brand-title">DUNGEONS</span>
                <span className="text-[10px] font-black uppercase tracking-wider bg-neutral-900 text-white px-2 py-0.5 rounded">
                  STUDIO
                </span>
              </div>
              <div className="invoice-company-details">
                <strong className="text-neutral-900 block font-bold text-sm">
                  Dungeons PVT LTD
                </strong>
                <span>Fulfillment Studio: 417, Satyamev Eminence, Science City Road, Sola</span><br />
                <span>Ahmedabad, Gujarat - 380060, India</span><br />
                <span><strong>GSTIN:</strong> 24AABCP8921K1ZM | <strong>CIN:</strong> U74999GJ2023PTC142859</span><br />
                <span><strong>State Code:</strong> 24 (Gujarat) | <strong>PAN:</strong> AABCP8921K</span><br />
                <span>Customer Support: dungeons.support@gmail.com | +91 9265964547</span>
              </div>
            </div>

            <div className="invoice-title-badge-block">
              <div className="tax-invoice-stamp-title">TAX INVOICE</div>
              <div className="tax-invoice-copy-subtitle">(Original for Recipient)</div>

              <div className="invoice-meta-fields text-neutral-700">
                <div>
                  <strong>Invoice No: </strong>
                  <span className="font-mono font-bold">INV-DUN-{order.id.replace('PS-', '')}</span>
                </div>
                <div>
                  <strong>Invoice Date: </strong>
                  <span>
                    {new Date(order.createdAt).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                </div>
                <div>
                  <strong>Order ID: </strong>
                  <span className="font-mono font-bold">#{order.id}</span>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="ml-1 text-neutral-400 hover:text-neutral-900 inline-block align-middle cursor-pointer"
                    title="Copy Order ID"
                  >
                    {copied ? <Check size={11} className="text-emerald-600" /> : <Copy size={11} />}
                  </button>
                </div>
                <div>
                  <strong>Order Date: </strong>
                  <span>
                    {new Date(order.createdAt).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}, 10:15 AM
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* 2-Column Addresses: Billing & Shipping */}
          <div className="invoice-address-grid">
            {/* Bill To */}
            <div className="invoice-address-card">
              <div className="invoice-sec-heading">Bill To (Customer Details)</div>
              <div className="font-bold text-neutral-900">{order.customer.name}</div>
              <div className="text-neutral-600 mt-1 leading-relaxed">
                {order.address.address}<br />
                {order.address.city}, {order.address.state} - {order.address.pincode}<br />
                <strong>State/UT:</strong> {order.address.state} (Code: 24)<br />
                <strong>Contact:</strong> +91 {order.customer.phone}
              </div>
            </div>

            {/* Ship To */}
            <div className="invoice-address-card">
              <div className="invoice-sec-heading">Ship To (Delivery Destination)</div>
              <div className="font-bold text-neutral-900">{order.customer.name}</div>
              <div className="text-neutral-600 mt-1 leading-relaxed">
                {order.address.address}<br />
                {order.address.city}, {order.address.state} - {order.address.pincode}<br />
                <strong>Place of Supply:</strong> Gujarat (Code: 24)<br />
                <strong>Delivery Partner:</strong> DUNGEONS Express Dispatch (Air Cargo)
              </div>
            </div>
          </div>

          {/* Itemized Tax Table (E-commerce Retail Standard) */}
          <div className="invoice-table-wrapper">
            <table className="official-invoice-table">
              <thead>
                <tr>
                  <th style={{ width: '4%' }}>#</th>
                  <th style={{ width: '42%' }}>Description of Goods &amp; Specifications</th>
                  <th style={{ width: '10%' }}>HSN / SAC</th>
                  <th style={{ width: '6%', textAlign: 'center' }}>Qty</th>
                  <th style={{ width: '12%', textAlign: 'right' }}>Gross (₹)</th>
                  <th style={{ width: '12%', textAlign: 'right' }}>Taxable Val</th>
                  <th style={{ width: '14%', textAlign: 'right' }}>Total (₹)</th>
                </tr>
              </thead>
              <tbody>
                {order.products.map((item, idx) => {
                  const grossItem = item.price * item.quantity;
                  const taxableItem = Math.round((grossItem / 1.18) * 100) / 100;
                  return (
                    <tr key={item.key || idx}>
                      <td>{idx + 1}</td>
                      <td>
                        <strong className="text-neutral-900 block font-bold">{item.title}</strong>
                        <div className="text-[10px] text-neutral-500 mt-0.5">
                          Size: {item.size} • 300 GSM Archival Matte Paper • Ultra-HD 2400 DPI Giclée Print
                        </div>
                      </td>
                      <td className="font-mono text-[10px]">49119990</td>
                      <td style={{ textAlign: 'center' }}>{item.quantity}</td>
                      <td style={{ textAlign: 'right' }}>{formatPrice(grossItem)}</td>
                      <td style={{ textAlign: 'right' }}>{formatPrice(taxableItem)}</td>
                      <td style={{ textAlign: 'right' }}>
                        <strong className="text-neutral-900 font-bold">{formatPrice(grossItem)}</strong>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Calculations & Payment Stamp Section */}
          <div className="invoice-totals-section">
            {/* Payment Verified Stamp */}
            <div className="invoice-payment-proof-stamp">
              <div className="flex items-center gap-2 font-black text-xs uppercase tracking-wider text-emerald-800">
                <CheckCircle2 size={16} />
                <span>PAID IN FULL • 100% SECURE</span>
              </div>
              <div className="text-[11px] text-emerald-900 mt-1.5 space-y-0.5">
                <div><strong>Gateway:</strong> Razorpay Payment Services</div>
                <div><strong>Method:</strong> Online (UPI / QR / Cards / NetBanking)</div>
                <div><strong>Transaction ID:</strong> rzp_live_{order.customer.phone}</div>
                <div><strong>Payment Status:</strong> Capture Verified (No Dues)</div>
              </div>
            </div>

            {/* Calculations Breakdown */}
            <div className="invoice-summary-calc-table">
              <div className="invoice-calc-row">
                <span>Total Taxable Value:</span>
                <span className="font-bold text-neutral-900">{formatPrice(taxableBase)}</span>
              </div>

              <div className="invoice-calc-row">
                <span>Central GST (CGST 9%):</span>
                <span>{formatPrice(cgst)}</span>
              </div>

              <div className="invoice-calc-row">
                <span>State GST (SGST 9%):</span>
                <span>{formatPrice(sgst)}</span>
              </div>

              <div className="invoice-calc-row">
                <span>Express Shipping &amp; Hard Tube Packaging:</span>
                <span className="text-emerald-700 font-bold uppercase">FREE (₹0.00)</span>
              </div>

              <div className="invoice-calc-row grand-total">
                <span>Grand Total (INR):</span>
                <span>{formatPrice(totalAmount)}</span>
              </div>

              <div className="invoice-words-amount text-right">
                <strong>Amount in Words:</strong> Indian Rupees One Hundred Twenty-Eight Only
              </div>
            </div>
          </div>

          {/* Bottom Legal Declarations & Signatory */}
          <div className="invoice-bottom-footer">
            <div className="invoice-terms-block">
              <strong>Declaration &amp; Terms:</strong><br />
              1. We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.<br />
              2. Goods are backed by the DUNGEONS Damage-Proof Guarantee. Any transit defect reported within 7 days will be replaced free of charge.<br />
              3. This is a computer-generated tax invoice issued under Rule 46 of the CGST Rules, 2017 and does not require physical signature.
            </div>

            <div className="invoice-signatory-block">
              <div>For <strong>Dungeons PVT LTD</strong></div>
              <div className="invoice-sign-signature">Dungeons PVT LTD</div>
              <div className="text-[9px] uppercase font-bold text-neutral-500">Authorized Signatory</div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

export function AdminPage() {
  const { orders } = useStore();
  return (
    <main className="postgenz-admin-page">
      <div className="collection-top-header">
        <h1 className="collection-main-title">STORE ADMIN</h1>
      </div>
      <div className="admin-stats-grid">
        <div className="stat-card">
          <span>Total Orders</span>
          <strong>{orders.length}</strong>
        </div>
        <div className="stat-card">
          <span>Total Products</span>
          <strong>{products.length}</strong>
        </div>
        <div className="stat-card">
          <span>Active Collections</span>
          <strong>{collections.length}</strong>
        </div>
      </div>
    </main>
  );
}