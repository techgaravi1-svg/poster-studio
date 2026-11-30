import { Router, type Request, type Response } from 'express';
import { prisma } from '@workspace/db';
import { z } from 'zod';
import { requireAdminAuth } from '../middlewares/security';
import { logger } from '../lib/logger';

// ==============================================================================
// PRODUCT PAGE INFO WRITTEN BY THE ADMIN
// "Product Features", "Important Notes" and "Shipping & Delivery" items per product.
// Stored in their own table (product_details) so the products table is untouched.
// If the table does not exist yet (db push not run), the public route answers
// "no details" and the storefront keeps showing its standard text.
// ==============================================================================

const router: Router = Router();

const SCHEMA_MISSING_ERROR =
  'Database not updated for product details yet. Run "pnpm --filter @workspace/db run push", then restart the API.';
const isSchemaMissing = (error: any) => error?.code === 'P2021' || error?.code === 'P2022';

const ItemSchema = z.object({
  title: z.string().trim().max(120),
  text: z.string().trim().max(1500),
});
const SectionSchema = z
  .array(ItemSchema)
  .max(15, 'Up to 15 points per section')
  .transform((items) => items.filter((i) => i.title || i.text));
const DetailsSchema = z.object({
  features: SectionSchema.default([]),
  notes: SectionSchema.default([]),
  shipping: SectionSchema.default([]),
});

const cleanSection = (value: unknown) => {
  const parsed = SectionSchema.safeParse(value);
  return parsed.success ? parsed.data : [];
};
const serialize = (d: any) => ({
  productId: d.productId,
  features: cleanSection(d.features),
  notes: cleanSection(d.notes),
  shipping: cleanSection(d.shipping),
  updatedAt: d.updatedAt,
});

/** Public: details for one product, or null when the admin has not written any. */
router.get('/product-details/:productId', async (req: Request, res: Response) => {
  try {
    const detail = await prisma.productDetail.findUnique({ where: { productId: String(req.params.productId) } });
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=15, stale-while-revalidate=60');
    return res.json({ success: true, details: detail ? serialize(detail) : null });
  } catch (error: any) {
    if (isSchemaMissing(error)) return res.json({ success: true, details: null, configured: false });
    return res.status(500).json({ success: false, error: 'Failed to load product details' });
  }
});

router.get('/admin/product-details/:productId', requireAdminAuth, async (req: Request, res: Response) => {
  try {
    const detail = await prisma.productDetail.findUnique({ where: { productId: String(req.params.productId) } });
    return res.json({ success: true, details: detail ? serialize(detail) : null });
  } catch (error: any) {
    if (isSchemaMissing(error)) return res.json({ success: true, details: null, configured: false });
    return res.status(500).json({ success: false, error: 'Failed to load product details' });
  }
});

router.put('/admin/product-details/:productId', requireAdminAuth, async (req: Request, res: Response) => {
  const parsed = DetailsSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ success: false, error: parsed.error.issues.map((i) => i.message).join(', ') });
  }
  try {
    const productId = String(req.params.productId);
    const product = await prisma.product.findUnique({ where: { id: productId }, select: { id: true } });
    if (!product) return res.status(404).json({ success: false, error: 'Product not found' });
    const data = { features: parsed.data.features, notes: parsed.data.notes, shipping: parsed.data.shipping };
    const detail = await prisma.productDetail.upsert({
      where: { productId },
      create: { productId, ...data },
      update: data,
    });
    return res.json({ success: true, details: serialize(detail) });
  } catch (error: any) {
    if (isSchemaMissing(error)) return res.status(503).json({ success: false, error: SCHEMA_MISSING_ERROR });
    logger.error({ err: error }, 'save product details failed');
    return res.status(500).json({ success: false, error: 'Failed to save product details' });
  }
});

export default router;
