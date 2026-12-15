# DUNGEONS SEO guide (dungeons.in)

## What the site now does automatically

| Feature | Where |
|---|---|
| Own title, description, keywords, canonical and share image for every product, category, seller store and policy page | `worker.ts` (first load) + `src/lib/seo.ts` (in-app navigation) |
| Google structured data: Product (price in INR, stock), Breadcrumbs, Collection lists, Organization, WebSite search box | `/api/seo/page`, `index.html` |
| Sitemap of every live product, category, seller store and page, with product images | https://dungeons.in/sitemap.xml |
| Google Merchant Center product feed (free Shopping listings) | https://dungeons.in/merchant-feed.xml |
| robots.txt: blocks admin, seller hub, checkout, bag, account, search results; points to the sitemap | https://dungeons.in/robots.txt |
| Private / unknown pages marked `noindex` | checkout, bag, account, removed products |
| Google Tag Manager start event + a `virtual_page_view` event on every in-app page change | `index.html`, `src/lib/seo.ts` |
| Search Console verification file | https://dungeons.in/googled6840cd1bb8f15e2.html |

No star ratings are sent to Google on purpose: the "4.9 (148 ratings)" numbers are typed in by the admin, and Google penalises review markup that is not from real customer reviews.

## After deploying (one time)

1. **Deploy both parts**: the API (Vercel) and the storefront + `worker.ts` (Cloudflare). Then open:
   - https://dungeons.in/googled6840cd1bb8f15e2.html (must show the verification line)
   - https://dungeons.in/sitemap.xml (must be XML, not the homepage)
   - https://dungeons.in/robots.txt
2. **Search Console → Settings → Ownership verification**: verify with the HTML file method.
3. **Search Console → Sitemaps**: submit `sitemap.xml`.
4. **Search Console → URL Inspection**: test the homepage, one category (e.g. `/collections/anime`) and one product, click *Test live URL* → *View tested page*: the title and description should be the page's own. Click *Request indexing* for the homepage and top categories.
5. **Rich Results Test** (https://search.google.com/test/rich-results): test a product URL; it should find *Product* and *Breadcrumb*.
6. **Google Merchant Center** (free): create an account for dungeons.in, link it to Search Console, set shipping (India) and return policy, then *Products → Feeds → Add feed → Scheduled fetch* with `https://dungeons.in/merchant-feed.xml` (daily). This puts your products in the free Shopping tab and Google Images with prices.
7. **Google Tag Manager / GA4**: in GTM make sure the GA4 Configuration (Google tag) fires on *Initialization – All Pages*, and GA4 *Enhanced measurement → Page changes based on browser history events* is ON (counts in-app page changes). Optionally add a trigger on the custom event `virtual_page_view`. Publish the container.
8. **Google Business Profile**: create/claim "DUNGEONS" as an online store (service area India) with the website link; it helps brand searches.

## Ongoing (monthly)

- Search Console → **Pages**: fix anything in "Not indexed" that should be indexed.
- Search Console → **Performance**: find queries with many impressions but low clicks; improve those product/category titles and descriptions (product descriptions are written in the admin panel).
- Give every new product a unique description of 2–3 sentences (what it is, size/material, who it suits). Products without one get an automatic description, but unique text ranks better.
- Use clear, searchable product names, e.g. "Goku Ultra Instinct Anime Poster" rather than "1-BEAN BAGS".
- Earn links: Instagram bio link, Facebook page, YouTube/Pinterest pins of products, local business directories (JustDial, IndiaMART), collaborations with creators.
- Check Core Web Vitals in Search Console (mobile speed); keep product images on Cloudinary.

## Target keywords already used

Homepage: posters online india, wall posters, buy posters online, anime posters, marvel posters, wall art, framed wall art, custom posters, home decor online, room decor, bean bags, aesthetic posters.
Categories: "{Category} posters online in India" (anime, marvel & dc, movies & web series, music artists, video games, sports, landscapes, automotive, motivational, devotional), wall art / framed canvas, bean bags, flags, wall mounts, rugs & carpets.
Products: "{product name} | {category} Poster | DUNGEONS".
