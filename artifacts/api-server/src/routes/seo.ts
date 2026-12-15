import { Router, type Request, type Response } from 'express';
import { prisma } from '@workspace/db';
import { POSTER_CATEGORY_SLUGS } from '../lib/marketplace';
import { NON_POSTER_CATEGORY_SLUGS } from '../lib/pricing';
import { logger } from '../lib/logger';

// ==============================================================================
// SEO
//   GET /api/sitemap.xml        sitemap of every public page (served at /sitemap.xml by the worker)
//   GET /api/seo/page?path=...  title / description / image / structured data for one URL
//                               (the Cloudflare worker puts this into the HTML before it is sent)
//   GET /api/merchant-feed.xml  product feed for Google Merchant Center (free Shopping listings)
// Read-only, public data only.
// ==============================================================================

const router: Router = Router();

const SITE = (process.env.PUBLIC_SITE_URL || 'https://dungeons.in').replace(/\/+$/, '');
const BRAND = 'DUNGEONS';
const DEFAULT_IMAGE = 'https://res.cloudinary.com/pyjyrmry/image/upload/f_auto,q_80,w_1200,c_limit/v1793352224/dungeons_hero_assets/hero_slide_1.jpg';

/** Same visibility rule as the public product API. */
const PUBLIC_LISTING_FILTER = {
  isActive: true,
  approvalStatus: 'APPROVED' as const,
  OR: [{ sellerId: null }, { seller: { status: 'APPROVED' as const } }],
};

const CATEGORY_NAMES: Record<string, string> = {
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
  mirrors: 'Mirrors',
  'wall-art': 'Wall Art',
  'wall-mounts': 'Wall Mounts',
  'bean-bags': 'Bean Bags',
  flags: 'Flags',
  couches: 'Couches',
  'tables-chairs': 'Tables & Chairs',
  curtains: 'Curtains',
  'rugs-carpets': 'Rugs & Carpets',
};
const categoryName = (slug: string) =>
  CATEGORY_NAMES[slug] || slug.split('-').filter(Boolean).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
const isPosterSlug = (slug: string) => POSTER_CATEGORY_SLUGS.includes(slug);

const xml = (v: unknown) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c] as string);
const clip = (text: string, max: number) => {
  const t = text.replace(/\s+/g, ' ').trim();
  return t.length <= max ? t : `${t.slice(0, max - 1).replace(/\s+\S*$/, '')}…`;
};
const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const cloudinary = (url: string | undefined, width = 1200) => {
  if (!url) return DEFAULT_IMAGE;
  if (!url.includes('res.cloudinary.com') || url.includes('/upload/f_auto')) return url;
  return url.replace('/image/upload/', `/image/upload/f_auto,q_80,w_${width},c_limit/`);
};

interface PageMeta {
  title: string;
  description: string;
  keywords: string;
  canonical: string;
  image: string;
  type: 'website' | 'product';
  robots: string;
  jsonLd: object[];
}

const INDEX = 'index, follow, max-image-preview:large';
const NOINDEX = 'noindex, follow';

function base(path: string, title: string, description: string, keywords: string[], extra: Partial<PageMeta> = {}): PageMeta {
  return {
    title,
    description: clip(description, 160),
    keywords: Array.from(new Set(keywords.map((k) => k.toLowerCase()))).join(', '),
    canonical: `${SITE}${path === '/' ? '/' : path}`,
    image: DEFAULT_IMAGE,
    type: 'website',
    robots: INDEX,
    jsonLd: [],
    ...extra,
  };
}

function breadcrumb(items: Array<{ name: string; path: string }>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: `${SITE}${it.path}` })),
  };
}

const COMMON_KEYWORDS = ['dungeons', 'dungeons.in', 'wall decor india', 'online shopping india'];

const PRIVATE_PREFIXES = ['/admin', '/seller', '/sell', '/checkout', '/bag', '/cart', '/account', '/addresses', '/wishlist', '/search'];

const STATIC_PAGES: Record<string, { title: string; description: string; keywords: string[] }> = {
  '/': {
    title: 'DUNGEONS | Buy Posters, Wall Art & Home Decor Online in India',
    description:
      'Shop premium wall posters from ₹79, framed wall art, custom photo posters, bean bags, flags and home decor at DUNGEONS. Anime, Marvel, movies, sports and more, delivered across India.',
    keywords: ['posters online india', 'wall posters', 'buy posters online', 'anime posters', 'marvel posters', 'wall art', 'framed wall art', 'custom posters', 'home decor online', 'room decor', 'bean bags', 'aesthetic posters'],
  },
  '/custom': {
    title: 'Custom Posters & Photo Prints Online | Design Your Own | DUNGEONS',
    description: 'Turn your photos and artwork into custom posters, framed wall art and printed flags. Upload your image, pick a size and get it delivered across India.',
    keywords: ['custom posters', 'photo posters', 'custom wall art', 'personalised posters india', 'print my photo', 'custom framed print'],
  },
  '/partner': {
    title: 'Sell on DUNGEONS | Become a Seller & Grow Your Home Decor Business',
    description: 'Partner with DUNGEONS to sell posters, wall art and home decor to shoppers across India. Simple onboarding, your own store page and seller dashboard.',
    keywords: ['sell on dungeons', 'become a seller', 'sell home decor online', 'sell wall art online india', 'seller partnership'],
  },
  '/best-sellers': {
    title: 'Best Selling Posters Online in India | DUNGEONS',
    description: 'Shop the most popular wall posters at DUNGEONS: anime, Marvel & DC, movies, sports and more. Premium matte prints from ₹79, delivered across India.',
    keywords: ['best selling posters', 'popular posters', 'trending posters india', 'wall posters online'],
  },
  '/faqs': { title: 'FAQs | DUNGEONS', description: 'Answers about orders, shipping, sizes, custom prints, payments and replacements at DUNGEONS.', keywords: ['dungeons faq', 'poster shipping india', 'poster sizes'] },
  '/terms': { title: 'Terms & Conditions | DUNGEONS', description: 'Terms and conditions for shopping on DUNGEONS (dungeons.in).', keywords: ['dungeons terms'] },
  '/returns': { title: 'Return & Replacement Policy | DUNGEONS', description: 'How returns and replacements work for orders placed on DUNGEONS.', keywords: ['dungeons return policy', 'replacement policy'] },
  '/refund-policy': { title: 'Refund Policy | DUNGEONS', description: 'Refund policy for orders placed on DUNGEONS.', keywords: ['dungeons refund policy'] },
  '/shipping-policy': { title: 'Shipping Policy | DUNGEONS', description: 'Dispatch times, delivery timelines and shipping coverage for DUNGEONS orders across India.', keywords: ['dungeons shipping policy', 'poster delivery india'] },
  '/privacy': { title: 'Privacy Policy | DUNGEONS', description: 'How DUNGEONS collects, uses and protects your personal information.', keywords: ['dungeons privacy policy'] },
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

async function buildPageMeta(rawPath: string): Promise<PageMeta> {
  let path = (rawPath.split('?')[0] || '/').replace(/\/+$/, '') || '/';
  path = path.toLowerCase();
  path = ALIASES[path] || path.replace(/^\/(categories|category)\//, '/collections/');

  if (PRIVATE_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`))) {
    return base(path, `${BRAND}`, STATIC_PAGES['/'].description, COMMON_KEYWORDS, { robots: NOINDEX });
  }

  const fixed = STATIC_PAGES[path];
  if (fixed) {
    const meta = base(path, fixed.title, fixed.description, [...fixed.keywords, ...COMMON_KEYWORDS]);
    if (path !== '/') meta.jsonLd.push(breadcrumb([{ name: 'Home', path: '/' }, { name: fixed.title.split(' | ')[0], path }]));
    return meta;
  }

  // ---------------- collections ----------------
  const col = /^\/collections\/([a-z0-9-]+)$/.exec(path);
  if (col) {
    const slug = col[1];
    const where: any = { AND: [PUBLIC_LISTING_FILTER] };
    let title: string;
    let description: string;
    let keywords: string[];
    let name: string;
    if (slug === 'posters' || slug === 'all') {
      name = 'All Posters';
      title = 'Buy Wall Posters Online in India | Anime, Marvel, Movies & More | DUNGEONS';
      description = 'Explore 900+ premium matte wall posters at DUNGEONS: anime, Marvel & DC, movies & web series, music, gaming, sports, cars and motivational. A5, A4 and A3 sizes from ₹79.';
      keywords = ['wall posters', 'posters online india', 'room posters', 'aesthetic posters', 'A3 posters', 'A4 posters', 'poster shop'];
      where.AND.push({ category: { in: POSTER_CATEGORY_SLUGS } });
    } else if (slug === 'wall-art') {
      name = 'Wall Art';
      title = 'Wall Art & Framed Canvas Prints Online in India | DUNGEONS';
      description = 'Shop framed wall art for your home: aesthetic, nature & wildlife, pop art, cars and wall cards. Ready to hang, with frame colour options, delivered across India.';
      keywords = ['wall art', 'framed wall art', 'canvas wall art india', 'wall frames', 'home wall decor', 'living room wall art'];
      where.AND.push({ category: 'wall-art' });
    } else if (isPosterSlug(slug)) {
      name = `${categoryName(slug)} Posters`;
      title = `${categoryName(slug)} Posters Online in India | DUNGEONS`;
      description = `Buy ${categoryName(slug)} wall posters online at DUNGEONS. Premium matte prints in A5, A4 and A3 from ₹79, perfect for bedrooms, studios and gaming rooms. Delivered across India.`;
      keywords = [`${categoryName(slug)} posters`, `${categoryName(slug)} wall posters`, `${categoryName(slug)} posters india`, 'wall posters online'];
      where.AND.push({ category: slug });
    } else if (NON_POSTER_CATEGORY_SLUGS.includes(slug)) {
      name = categoryName(slug);
      title = `Buy ${categoryName(slug)} Online in India | DUNGEONS`;
      description = `Shop ${categoryName(slug).toLowerCase()} online at DUNGEONS. Stylish home decor for your room, delivered across India.`;
      keywords = [`${categoryName(slug)} online`, `buy ${categoryName(slug)} india`, `${categoryName(slug)} for room`, 'home decor online'];
      where.AND.push({ category: slug });
    } else {
      return base(path, `Page not found | ${BRAND}`, STATIC_PAGES['/'].description, COMMON_KEYWORDS, { robots: NOINDEX });
    }
    const items = await prisma.product.findMany({ where, orderBy: [{ isBestSeller: 'desc' }, { createdAt: 'desc' }], take: 20, select: { slug: true, title: true, images: true } });
    const meta = base(path, title, description, [...keywords, ...COMMON_KEYWORDS], { image: cloudinary(items[0]?.images?.[0]) });
    meta.jsonLd.push(
      breadcrumb([{ name: 'Home', path: '/' }, { name, path }]),
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name,
        description: meta.description,
        url: meta.canonical,
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: items.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}/products/${p.slug}`, name: p.title })),
        },
      },
    );
    return meta;
  }

  // ---------------- product ----------------
  const prod = /^\/products\/([^/]+)$/.exec(path);
  if (prod) {
    const slug = decodeURIComponent(prod[1]);
    const p = await prisma.product.findFirst({
      where: { AND: [PUBLIC_LISTING_FILTER, { slug }] },
      include: { seller: { select: { businessName: true, storeSlug: true } } },
    });
    if (!p) return base(path, `Product not found | ${BRAND}`, STATIC_PAGES['/'].description, COMMON_KEYWORDS, { robots: NOINDEX });

    const cat = categoryName(p.category);
    const poster = isPosterSlug(p.category);
    const kind = poster ? `${cat} Poster` : p.category === 'wall-art' ? 'Wall Art' : cat;
    const cleanTitle = p.title.replace(/\s+/g, ' ').trim();
    const ownText = (p.description || '').replace(/\s+/g, ' ').trim();
    const description =
      ownText.length >= 60 && ownText.toLowerCase() !== cleanTitle.toLowerCase()
        ? ownText
        : poster
          ? `Buy ${cleanTitle} poster online at DUNGEONS. Premium matte ${cat.toLowerCase()} wall poster in A5, A4 and A3, from ${inr(p.price)}. Delivered across India.`
          : `Buy ${cleanTitle} online at DUNGEONS for ${inr(p.price)}. ${kind} for your home, delivered across India.`;
    const images = (p.images || []).slice(0, 6).map((u) => cloudinary(u));
    const canonical = `${SITE}/products/${encodeURIComponent(p.slug)}`;
    const brand = p.seller?.businessName || BRAND;
    const meta = base(path, `${clip(cleanTitle, 60)} | ${kind} | ${BRAND}`, description, [cleanTitle, `${cleanTitle} poster`, `${cat} posters`, kind, 'buy online india', ...COMMON_KEYWORDS], {
      canonical,
      image: images[0] || DEFAULT_IMAGE,
      type: 'product',
    });
    meta.jsonLd.push(
      {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: cleanTitle,
        description: clip(description, 500),
        image: images.length ? images : [DEFAULT_IMAGE],
        sku: p.id,
        category: kind,
        brand: { '@type': 'Brand', name: brand },
        offers: {
          '@type': 'Offer',
          url: canonical,
          priceCurrency: 'INR',
          price: Number(p.price.toFixed(2)),
          availability: p.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
          itemCondition: 'https://schema.org/NewCondition',
          seller: { '@type': 'Organization', name: brand },
        },
      },
      breadcrumb([
        { name: 'Home', path: '/' },
        poster
          ? { name: `${cat} Posters`, path: `/collections/${p.category}` }
          : { name: cat, path: `/collections/${p.category}` },
        { name: cleanTitle, path: `/products/${encodeURIComponent(p.slug)}` },
      ]),
    );
    return meta;
  }

  // ---------------- seller store ----------------
  const store = /^\/store\/([a-z0-9-]+)$/.exec(path);
  if (store) {
    const seller = await prisma.seller.findFirst({ where: { storeSlug: store[1], status: 'APPROVED' }, select: { id: true, businessName: true, description: true, city: true, state: true } });
    if (!seller) return base(path, `Store not found | ${BRAND}`, STATIC_PAGES['/'].description, COMMON_KEYWORDS, { robots: NOINDEX });
    const where = [seller.city, seller.state].filter(Boolean).join(', ');
    const meta = base(
      path,
      `${seller.businessName}${where ? ` – ${where}` : ''} | Shop on ${BRAND}`,
      seller.description || `Shop products from ${seller.businessName}${where ? ` in ${where}` : ''} on DUNGEONS. Delivered across India.`,
      [seller.businessName, `${seller.businessName} online`, ...COMMON_KEYWORDS],
    );
    meta.jsonLd.push(breadcrumb([{ name: 'Home', path: '/' }, { name: seller.businessName, path }]));
    return meta;
  }

  return base(path, `Page not found | ${BRAND}`, STATIC_PAGES['/'].description, COMMON_KEYWORDS, { robots: NOINDEX });
}

router.get('/seo/page', async (req: Request, res: Response) => {
  const path = typeof req.query.path === 'string' ? req.query.path.slice(0, 500) : '/';
  try {
    const meta = await buildPageMeta(path.startsWith('/') ? path : `/${path}`);
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=600, stale-while-revalidate=3600');
    return res.json({ success: true, meta });
  } catch (error) {
    logger.warn({ err: error, path }, 'seo page meta failed');
    return res.status(500).json({ success: false, error: 'Could not build page info' });
  }
});

// ---------------- sitemap ----------------
router.get('/sitemap.xml', async (_req: Request, res: Response) => {
  try {
    const [products, sellers, categories] = await Promise.all([
      prisma.product.findMany({ where: PUBLIC_LISTING_FILTER, select: { slug: true, updatedAt: true, images: true, title: true }, orderBy: { updatedAt: 'desc' }, take: 45000 }),
      prisma.seller.findMany({ where: { status: 'APPROVED', products: { some: PUBLIC_LISTING_FILTER } }, select: { storeSlug: true, updatedAt: true } }),
      prisma.product.groupBy({ by: ['category'], where: PUBLIC_LISTING_FILTER, _max: { updatedAt: true } }),
    ]);
    const latest = products[0]?.updatedAt || new Date();
    const day = (d: Date) => d.toISOString().slice(0, 10);
    const urls: string[] = [];
    const add = (path: string, lastmod: Date, priority: string, changefreq: string, image?: { url: string; title: string }) => {
      urls.push(
        `  <url><loc>${xml(SITE + path)}</loc><lastmod>${day(lastmod)}</lastmod><changefreq>${changefreq}</changefreq><priority>${priority}</priority>${
          image ? `<image:image><image:loc>${xml(image.url)}</image:loc><image:title>${xml(image.title)}</image:title></image:image>` : ''
        }</url>`,
      );
    };
    add('/', latest, '1.0', 'daily');
    add('/collections/posters', latest, '0.9', 'daily');
    add('/best-sellers', latest, '0.8', 'daily');
    add('/custom', latest, '0.8', 'weekly');
    for (const c of categories) {
      if (c.category && (isPosterSlug(c.category) || NON_POSTER_CATEGORY_SLUGS.includes(c.category))) {
        add(`/collections/${c.category}`, c._max.updatedAt || latest, '0.8', 'daily');
      }
    }
    add('/partner', latest, '0.5', 'monthly');
    for (const p of ['/faqs', '/shipping-policy', '/returns', '/refund-policy', '/terms', '/privacy']) add(p, latest, '0.3', 'yearly');
    for (const s of sellers) add(`/store/${s.storeSlug}`, s.updatedAt, '0.5', 'weekly');
    for (const p of products) {
      add(`/products/${encodeURIComponent(p.slug)}`, p.updatedAt, '0.7', 'weekly', p.images?.[0] ? { url: cloudinary(p.images[0]), title: p.title } : undefined);
    }
    const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls.join('\n')}\n</urlset>\n`;
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400');
    return res.send(body);
  } catch (error) {
    logger.error({ err: error }, 'sitemap failed');
    return res.status(500).type('text/plain').send('Sitemap temporarily unavailable');
  }
});

// ---------------- Google Merchant Center feed ----------------
router.get('/merchant-feed.xml', async (_req: Request, res: Response) => {
  try {
    const products = await prisma.product.findMany({
      where: PUBLIC_LISTING_FILTER,
      include: { seller: { select: { businessName: true } } },
      orderBy: { createdAt: 'desc' },
      take: 20000,
    });
    const items = products
      .filter((p) => p.images?.[0] && p.price > 0)
      .map((p) => {
        const cat = categoryName(p.category);
        const poster = isPosterSlug(p.category);
        const title = clip(p.title, 150);
        const ownText = (p.description || '').trim();
        const desc = ownText.length >= 30 ? ownText : poster ? `${title} premium matte wall poster. Available in A5, A4 and A3 sizes.` : `${title}. ${cat} from DUNGEONS.`;
        const googleCat = poster || p.category === 'wall-art' ? 'Home &amp; Garden &gt; Decor &gt; Artwork &gt; Posters, Prints, &amp; Visual Artwork' : 'Home &amp; Garden &gt; Decor';
        const extra = (p.images || []).slice(1, 6).map((u) => `      <g:additional_image_link>${xml(cloudinary(u))}</g:additional_image_link>`).join('\n');
        return `    <item>
      <g:id>${xml(p.id)}</g:id>
      <g:title>${xml(title)}</g:title>
      <g:description>${xml(clip(desc, 4900))}</g:description>
      <g:link>${xml(`${SITE}/products/${encodeURIComponent(p.slug)}`)}</g:link>
      <g:image_link>${xml(cloudinary(p.images[0]))}</g:image_link>
${extra}
      <g:availability>${p.stock > 0 ? 'in_stock' : 'out_of_stock'}</g:availability>
      <g:price>${p.price.toFixed(2)} INR</g:price>
      <g:brand>${xml(p.seller?.businessName || BRAND)}</g:brand>
      <g:condition>new</g:condition>
      <g:identifier_exists>no</g:identifier_exists>
      <g:google_product_category>${googleCat}</g:google_product_category>
      <g:product_type>${xml(poster ? `Posters > ${cat}` : cat)}</g:product_type>
    </item>`;
      });
    const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>DUNGEONS</title>
    <link>${SITE}</link>
    <description>Posters, wall art and home decor from DUNGEONS</description>
${items.join('\n')}
  </channel>
</rss>
`;
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400');
    return res.send(body);
  } catch (error) {
    logger.error({ err: error }, 'merchant feed failed');
    return res.status(500).type('text/plain').send('Feed temporarily unavailable');
  }
});

export default router;
