// Product page info the admin writes per product: Product Features, Important Notes,
// Shipping & Delivery. Products the admin has not edited yet show the standard text below,
// which is also what the admin form starts from.

export type DetailItem = { title: string; text: string };
export type ProductDetails = { features: DetailItem[]; notes: DetailItem[]; shipping: DetailItem[] };
export type DetailSectionKey = keyof ProductDetails;

const SHIPPING: DetailItem[] = [
  { title: 'Order Dispatchment', text: 'Orders are processed within 1–2 business days after order confirmation.' },
  { title: 'Delivery Timeline', text: 'Standard delivery within India takes 7–8 business days (may vary depending on courier and location).' },
];

const POSTER_DETAILS: ProductDetails = {
  features: [
    { title: 'Premium Matte Finish', text: 'Sharp, vibrant, and stunning under any light, perfect for showcasing every detail.' },
    { title: 'Archival Matte Paper', text: 'Extra-thick, durable, and premium-grade for a high-quality, luxury feel.' },
    { title: 'Vivid Colors', text: 'High-quality printing ensures rich tones, crisp details, and long-lasting vibrancy.' },
    { title: 'Made to Last', text: 'Designed for luxury, style, and durability so your poster stays looking new for years.' },
    { title: 'Ready for Framing', text: 'Sized to fit standard frames perfectly, giving you a clean, professional display.' },
  ],
  notes: [
    { title: 'No Adhesive Included', text: 'Posters do not come with stickers or glue. Please use your own double-sided tape, poster glue, or wall-safe mounting solution.' },
    { title: 'Frames Not Included', text: 'Posters are sold unframed, but they are fully ready for framing for a polished, gallery-style finish.' },
  ],
  shipping: SHIPPING,
};

const DECOR_DETAILS: ProductDetails = {
  features: [
    { title: 'Artisanal Luxury Craftsmanship', text: 'Engineered using premium grade materials, built to elevate any room or living space.' },
    { title: 'Quality Inspected & Tested', text: 'Individually inspected for flawless structural integrity, seamless joints, and premium finish.' },
    { title: 'Ready to Display & Setup', text: 'Arrives with required mounting hardware, anchors, or fixtures where applicable for quick installation.' },
    { title: 'Eco-Conscious Durability', text: 'Built for long-lasting everyday enjoyment with fade-resistant and scratch-resistant surfaces.' },
  ],
  notes: [
    { title: 'Transit Protection Guarantee', text: 'All items are securely boxed and transit-insured. In the rare event of transit damage, we provide an immediate free replacement.' },
    { title: 'Natural Finishing & Color', text: 'Crafted finishes and ambient display lighting may introduce subtle, beautiful artisanal variations.' },
  ],
  shipping: SHIPPING,
};

const copy = (d: ProductDetails): ProductDetails => ({
  features: d.features.map((i) => ({ ...i })),
  notes: d.notes.map((i) => ({ ...i })),
  shipping: d.shipping.map((i) => ({ ...i })),
});

/** Standard text for a poster or a non-poster product (wall art, mirrors, bean bags, ...). */
export function getDefaultProductDetails(isPoster: boolean): ProductDetails {
  return copy(isPoster ? POSTER_DETAILS : DECOR_DETAILS);
}

function cleanItems(value: unknown): DetailItem[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((i) => i && typeof i === 'object')
    .map((i: any) => ({ title: String(i.title || '').trim(), text: String(i.text || '').trim() }))
    .filter((i) => i.title || i.text);
}

export function normalizeProductDetails(value: any): ProductDetails | null {
  if (!value || typeof value !== 'object') return null;
  return { features: cleanItems(value.features), notes: cleanItems(value.notes), shipping: cleanItems(value.shipping) };
}

/** Saved details for a product, or null when none are saved (or the server is unreachable). */
export async function fetchProductDetails(productId: string): Promise<ProductDetails | null> {
  try {
    const res = await fetch(`/api/product-details/${encodeURIComponent(productId)}`);
    if (!res.ok) return null;
    const data = await res.json();
    return normalizeProductDetails(data?.details);
  } catch {
    return null;
  }
}
