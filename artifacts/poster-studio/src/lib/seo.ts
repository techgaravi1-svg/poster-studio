// Client-side SEO tags for in-app navigation. The first page load already gets these tags
// from the Cloudflare worker; this keeps title / description / canonical / robots right as
// shoppers move between pages, and tells Google Tag Manager about each page view.

export const SITE_URL = 'https://dungeons.in';
const BRAND = 'DUNGEONS';
const DEFAULT_DESCRIPTION =
  'Shop premium wall posters from ₹79, framed wall art, custom photo posters, bean bags, flags and home decor at DUNGEONS. Anime, Marvel, movies, sports and more, delivered across India.';
const DEFAULT_IMAGE = 'https://res.cloudinary.com/pyjyrmry/image/upload/f_auto,q_80,w_1200,c_limit/v1793352224/dungeons_hero_assets/hero_slide_1.jpg';

export interface PageMetaInput {
  title: string;
  description?: string;
  path?: string; // canonical path; defaults to the current path without query
  image?: string;
  noindex?: boolean;
}

const POSTER_NAMES: Record<string, string> = {
  'marvel-dc': 'Marvel & DC',
  anime: 'Anime',
  'movies-web-series': 'Movies & Web Series',
  'music-artists': 'Music Artists',
  'video-games': 'Video Games',
  sports: 'Sports',
  landscapes: 'Landscapes',
  diva: 'Diva',
  automative: 'Automotive',
  motivational: 'Motivational',
  devotional: 'Devotional',
};
const PRODUCT_NAMES: Record<string, string> = {
  mirrors: 'Mirrors',
  'wall-mounts': 'Wall Mounts',
  'bean-bags': 'Bean Bags',
  flags: 'Flags',
  couches: 'Couches',
  'tables-chairs': 'Tables & Chairs',
  curtains: 'Curtains',
  'rugs-carpets': 'Rugs & Carpets',
};

const STATIC: Record<string, { title: string; description: string }> = {
  '/': { title: `${BRAND} | Buy Posters, Wall Art & Home Decor Online in India`, description: DEFAULT_DESCRIPTION },
  '/custom': { title: `Custom Posters & Photo Prints Online | Design Your Own | ${BRAND}`, description: 'Turn your photos and artwork into custom posters, framed wall art and printed flags. Upload your image, pick a size and get it delivered across India.' },
  '/partner': { title: `Sell on ${BRAND} | Become a Seller & Grow Your Home Decor Business`, description: 'Partner with DUNGEONS to sell posters, wall art and home decor to shoppers across India. Simple onboarding, your own store page and seller dashboard.' },
  '/best-sellers': { title: `Best Selling Posters Online in India | ${BRAND}`, description: 'Shop the most popular wall posters at DUNGEONS: anime, Marvel & DC, movies, sports and more. Premium matte prints from ₹79, delivered across India.' },
  '/faqs': { title: `FAQs | ${BRAND}`, description: 'Answers about orders, shipping, sizes, custom prints, payments and replacements at DUNGEONS.' },
  '/terms': { title: `Terms & Conditions | ${BRAND}`, description: 'Terms and conditions for shopping on DUNGEONS (dungeons.in).' },
  '/returns': { title: `Return & Replacement Policy | ${BRAND}`, description: 'How returns and replacements work for orders placed on DUNGEONS.' },
  '/refund-policy': { title: `Refund Policy | ${BRAND}`, description: 'Refund policy for orders placed on DUNGEONS.' },
  '/shipping-policy': { title: `Shipping Policy | ${BRAND}`, description: 'Dispatch times, delivery timelines and shipping coverage for DUNGEONS orders across India.' },
  '/privacy': { title: `Privacy Policy | ${BRAND}`, description: 'How DUNGEONS collects, uses and protects your personal information.' },
};
const ALIASES: Record<string, string> = {
  '/faq': '/faqs',
  '/terms-and-conditions': '/terms',
  '/return-policy': '/returns',
  '/privacy-policy': '/privacy',
  '/partner-with-us': '/partner',
  '/collections': '/collections/posters',
  '/categories': '/collections/posters',
  '/category': '/collections/posters',
};
const PRIVATE = ['/admin', '/seller', '/sell', '/checkout', '/bag', '/cart', '/account', '/addresses', '/wishlist', '/search'];

function setMeta(selector: string, attr: 'name' | 'property', key: string, value: string) {
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', value);
}

let firstPath: string | null = null;

export function setPageMeta(input: PageMetaInput) {
  if (typeof document === 'undefined') return;
  const path = input.path || window.location.pathname;
  const canonical = `${SITE_URL}${path === '/' ? '/' : path.replace(/\/+$/, '')}`;
  const description = (input.description || DEFAULT_DESCRIPTION).replace(/\s+/g, ' ').trim().slice(0, 160);
  const image = input.image || DEFAULT_IMAGE;
  const robots = input.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large';

  document.title = input.title;
  setMeta('meta[name="description"]', 'name', 'description', description);
  setMeta('meta[name="robots"]', 'name', 'robots', robots);
  setMeta('meta[property="og:title"]', 'property', 'og:title', input.title);
  setMeta('meta[property="og:description"]', 'property', 'og:description', description);
  setMeta('meta[property="og:image"]', 'property', 'og:image', image);
  setMeta('meta[property="og:url"]', 'property', 'og:url', canonical);
  setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', input.title);
  setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', description);
  setMeta('meta[name="twitter:image"]', 'name', 'twitter:image', image);

  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'canonical';
    document.head.appendChild(link);
  }
  link.href = canonical;

  // Structured data the worker added belongs to the first page only
  if (firstPath === null) firstPath = window.location.pathname;
  if (window.location.pathname !== firstPath) {
    document.head.querySelectorAll('script[data-seo="page"]').forEach((s) => s.remove());
  }
}

const titleCase = (slug: string) => slug.split('-').filter(Boolean).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

/** Default tags for a route. Product and store pages refine them once their data loads. */
export function applyRouteDefaults(rawPath: string) {
  let path = (rawPath.split('?')[0] || '/').replace(/\/+$/, '') || '/';
  path = ALIASES[path] || path.replace(/^\/(categories|category)\//, '/collections/');

  if (PRIVATE.some((p) => path === p || path.startsWith(`${p}/`))) {
    setPageMeta({ title: BRAND, path, noindex: true });
  } else if (STATIC[path]) {
    setPageMeta({ ...STATIC[path], path });
  } else if (/^\/collections\/[a-z0-9-]+$/.test(path)) {
    const slug = path.split('/').pop() as string;
    if (slug === 'posters' || slug === 'all') {
      setPageMeta({ title: `Buy Wall Posters Online in India | Anime, Marvel, Movies & More | ${BRAND}`, description: 'Explore 900+ premium matte wall posters at DUNGEONS: anime, Marvel & DC, movies & web series, music, gaming, sports, cars and motivational. A5, A4 and A3 sizes from ₹79.', path });
    } else if (slug === 'wall-art') {
      setPageMeta({ title: `Wall Art & Framed Canvas Prints Online in India | ${BRAND}`, description: 'Shop framed wall art for your home: aesthetic, nature & wildlife, pop art, cars and wall cards. Ready to hang, with frame colour options, delivered across India.', path });
    } else if (POSTER_NAMES[slug]) {
      const n = POSTER_NAMES[slug];
      setPageMeta({ title: `${n} Posters Online in India | ${BRAND}`, description: `Buy ${n} wall posters online at DUNGEONS. Premium matte prints in A5, A4 and A3 from ₹79, perfect for bedrooms, studios and gaming rooms. Delivered across India.`, path });
    } else {
      const n = PRODUCT_NAMES[slug] || titleCase(slug);
      setPageMeta({ title: `Buy ${n} Online in India | ${BRAND}`, description: `Shop ${n.toLowerCase()} online at DUNGEONS. Stylish home decor for your room, delivered across India.`, path });
    }
  } else if (path.startsWith('/products/') || path.startsWith('/store/')) {
    setPageMeta({ title: BRAND, path }); // refined by the page when its data loads
  } else {
    setPageMeta({ title: `Page not found | ${BRAND}`, path, noindex: true });
  }

  // Page view for Google Tag Manager / GA4 (single-page app navigation)
  try {
    const w = window as any;
    w.dataLayer = w.dataLayer || [];
    w.dataLayer.push({ event: 'virtual_page_view', page_path: rawPath, page_location: window.location.href, page_title: document.title });
  } catch {
    /* ignore */
  }
}

/** "Anime Poster", "Wall Art", "Bean Bags"... (matches the server's page titles) */
export function productKindLabel(category?: string): string {
  const slug = (category || '').toLowerCase().trim().replace(/&/g, '').replace(/[\s_]+/g, '-').replace(/-+/g, '-');
  if (slug === 'wall-art') return 'Wall Art';
  if (POSTER_NAMES[slug]) return `${POSTER_NAMES[slug]} Poster`;
  return PRODUCT_NAMES[slug] || (slug ? titleCase(slug) : 'Poster');
}

export function productPageMeta(p: { title: string; slug: string; description?: string; category?: string; price?: number; images?: string[] }, kindLabel: string) {
  const title = p.title.replace(/\s+/g, ' ').trim();
  const own = (p.description || '').replace(/\s+/g, ' ').trim();
  const description =
    own.length >= 60 && own.toLowerCase() !== title.toLowerCase()
      ? own
      : `Buy ${title} online at DUNGEONS${p.price ? ` from ₹${Math.round(p.price).toLocaleString('en-IN')}` : ''}. ${kindLabel} delivered across India.`;
  setPageMeta({
    title: `${title.length > 60 ? `${title.slice(0, 59)}…` : title} | ${kindLabel} | ${BRAND}`,
    description,
    path: `/products/${encodeURIComponent(p.slug)}`,
    image: p.images?.[0],
  });
}
