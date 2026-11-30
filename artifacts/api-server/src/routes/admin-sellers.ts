import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { prisma } from '@workspace/db';
import { z } from 'zod';
import { requireAdminAuth } from '../middlewares/security';
import { clientIp, hashPassword } from '../lib/auth';
import { SellerAccountSchema, uniqueStoreSlug, zodMessage } from './seller';
import { round2, SELLABLE_CATEGORY_SLUGS, sellerEarnings, serializeSeller } from '../lib/marketplace';
import { logger } from '../lib/logger';
import { emailConfigured, sendEmail, sellerWelcomeEmail } from '../lib/email';
import { newSecretToken, publicSiteUrl, SETUP_LINK_HOURS } from '../lib/seller-documents';

// ==============================================================================
// ADMIN: MARKETPLACE SELLER MANAGEMENT & LISTING MODERATION
// ==============================================================================

const router: Router = Router();

/** Prisma P2021/P2022 = table/column missing: the marketplace schema has not been pushed yet. */
const SCHEMA_MISSING_ERROR =
  'Database not updated for sellers yet. Run "pnpm --filter @workspace/db run push", then restart the API.';
const isSchemaMissing = (error: any) => error?.code === 'P2021' || error?.code === 'P2022';

const SellerStatusSchema = z.object({
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED']),
  reason: z.string().trim().max(500).optional().nullable(),
  commissionRate: z.number().min(0).max(60).optional(),
});

const CreateSellerSchema = SellerAccountSchema.extend({
  // Leave empty to email the seller a one-time "set your password" link instead
  password: z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? undefined : v), z.string().min(8, 'Password must be at least 8 characters').max(128).optional()),
  commissionRate: z.number().min(0).max(60).optional(),
  applicationId: z.string().max(60).optional(),
  sendSetupEmail: z.boolean().optional(),
  inHouse: z.boolean().optional(),
  logoUrl: z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? undefined : v), z.string().url().max(2048).refine((v) => v.startsWith('https://res.cloudinary.com/'), 'Logo must be uploaded through the admin panel').optional()),
});

const PHONE_RE = /^[6-9]\d{9}$/;
const PINCODE_RE = /^[1-9]\d{5}$/;
const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const PAN_RE = /^[A-Z]{5}\d{4}[A-Z]$/;
const blankToNull = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : v);

/** Every field optional: only what is sent changes. Empty GST / PAN / description clears them. */
const EditSellerSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(150).optional(),
  ownerName: z.string().trim().min(2).max(100).optional(),
  businessName: z.string().trim().min(2).max(100).optional(),
  phone: z.union([z.literal(''), z.string().transform((v) => v.replace(/\D/g, '').slice(-10)).refine((v) => PHONE_RE.test(v), 'Enter a valid 10-digit mobile number')]).optional(),
  gstin: z.preprocess(blankToNull, z.string().transform((v) => v.trim().toUpperCase()).refine((v) => GSTIN_RE.test(v), 'Invalid GSTIN').nullable().optional()),
  pan: z.preprocess(blankToNull, z.string().transform((v) => v.trim().toUpperCase()).refine((v) => PAN_RE.test(v), 'Invalid PAN').nullable().optional()),
  description: z.preprocess(blankToNull, z.string().trim().max(1000).nullable().optional()),
  categories: z.array(z.enum(SELLABLE_CATEGORY_SLUGS as [string, ...string[]])).max(SELLABLE_CATEGORY_SLUGS.length).optional(),
  addressLine: z.string().trim().max(300).optional(),
  city: z.string().trim().max(100).optional(),
  state: z.string().trim().max(100).optional(),
  pincode: z.union([z.literal(''), z.string().trim().refine((v) => PINCODE_RE.test(v), 'Enter a valid 6-digit PIN code')]).optional(),
  commissionRate: z.number().min(0).max(60).optional(),
  logoUrl: z.preprocess(blankToNull, z.string().url().max(2048).refine((v) => v.startsWith('https://res.cloudinary.com/'), 'Logo must be uploaded through the admin panel').nullable().optional()),
  inHouse: z.boolean().optional(),
});

/** Creates a one-time password setup link (older unused links for this seller stop working). */
async function createSetupLink(sellerId: string, req: Request) {
  const { token, hash } = newSecretToken();
  const expiresAt = new Date(Date.now() + SETUP_LINK_HOURS * 60 * 60 * 1000);
  await prisma.sellerSetupToken.deleteMany({ where: { sellerId, usedAt: null } });
  await prisma.sellerSetupToken.create({ data: { sellerId, tokenHash: hash, expiresAt } });
  const site = publicSiteUrl(req);
  return { setupUrl: `${site}/seller?setup=${encodeURIComponent(token)}`, loginUrl: `${site}/seller`, expiresAt };
}

async function sendWelcome(seller: { email: string; businessName: string }, link: { setupUrl: string; loginUrl: string }) {
  if (!emailConfigured()) return { sent: false, error: 'Email sending is not set up yet, so copy the link and send it to the seller yourself.' };
  const mail = sellerWelcomeEmail({ businessName: seller.businessName, email: seller.email, setupUrl: link.setupUrl, loginUrl: link.loginUrl, expiresHours: SETUP_LINK_HOURS });
  return sendEmail({ to: seller.email, ...mail });
}

async function readInHouse(sellerId: string): Promise<boolean> {
  try {
    return Boolean((await prisma.sellerProfile.findUnique({ where: { sellerId } }))?.inHouse);
  } catch {
    return false;
  }
}

/** Seller logo lives in its own table; returns null if that table isn't created yet. */
async function readLogo(sellerId: string): Promise<string | null> {
  try {
    return (await prisma.sellerProfile.findUnique({ where: { sellerId } }))?.logoUrl ?? null;
  } catch {
    return null;
  }
}

const ResetPasswordSchema = z.object({
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

const ListingReviewSchema = z.object({
  approvalStatus: z.enum(['APPROVED', 'REJECTED', 'PENDING_REVIEW']),
  reason: z.string().trim().max(500).optional().nullable(),
});

/** GET /api/admin/sellers?status=PENDING&search= */
router.get('/admin/sellers', requireAdminAuth, async (req: Request, res: Response) => {
  try {
    const status = typeof req.query.status === 'string' ? req.query.status.toUpperCase() : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const where: any = {};
    if (['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'].includes(status)) where.status = status;
    if (search) {
      where.OR = [
        { businessName: { contains: search, mode: 'insensitive' } },
        { ownerName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search } },
      ];
    }

    const sellers = await prisma.seller.findMany({
      where,
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      take: 500,
      include: { _count: { select: { products: true } } },
    });

    const paidItems = await prisma.orderItem.findMany({
      where: { sellerId: { in: sellers.map((s) => s.id) }, order: { paymentStatus: 'PAID' } },
      select: { sellerId: true, price: true, quantity: true, commissionRate: true },
    });
    const totals = new Map<string, { gross: number; commission: number; net: number }>();
    for (const i of paidItems) {
      if (!i.sellerId) continue;
      const seller = sellers.find((s) => s.id === i.sellerId);
      const e = sellerEarnings(i.price, i.quantity, i.commissionRate ?? seller?.commissionRate);
      const t = totals.get(i.sellerId) || { gross: 0, commission: 0, net: 0 };
      t.gross += e.gross;
      t.commission += e.commission;
      t.net += e.net;
      totals.set(i.sellerId, t);
    }

    let logos = new Map<string, string | null>();
    let inHouseIds = new Set<string>();
    try {
      const profiles = await prisma.sellerProfile.findMany({ where: { sellerId: { in: sellers.map((s) => s.id) } } });
      logos = new Map(profiles.map((p) => [p.sellerId, p.logoUrl]));
      inHouseIds = new Set(profiles.filter((p) => p.inHouse).map((p) => p.sellerId));
    } catch {
      /* table not created yet */
    }

    return res.json({
      success: true,
      emailConfigured: emailConfigured(),
      sellers: sellers.map(({ _count, ...s }) => {
        const t = totals.get(s.id) || { gross: 0, commission: 0, net: 0 };
        return {
          ...serializeSeller(s),
          logoUrl: logos.get(s.id) || null,
          inHouse: inHouseIds.has(s.id),
          productCount: _count.products,
          grossSales: round2(t.gross),
          commissionEarned: round2(t.commission),
          payoutDue: round2(t.net),
        };
      }),
    });
  } catch (error) {
    logger.error({ err: error }, 'Admin sellers list failed');
    return res.status(500).json({ success: false, error: isSchemaMissing(error) ? SCHEMA_MISSING_ERROR : 'Failed to retrieve sellers' });
  }
});

/**
 * POST /api/admin/sellers
 * Admin creates a seller account (after reviewing their "Partner With Us" email).
 * The account is approved immediately; the admin shares the email + password with the seller.
 */
router.post('/admin/sellers', requireAdminAuth, async (req: Request, res: Response) => {
  try {
    const parsed = CreateSellerSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, error: zodMessage(parsed.error) });
    const { password, commissionRate, applicationId, sendSetupEmail, logoUrl, inHouse, ...input } = parsed.data;
    // Neutral placeholder name (never the email username, which would show publicly as "Sold by").
    // The seller can rename their store under "Profile & payouts".
    const placeholder = `Seller ${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const businessName = input.businessName || placeholder;
    const data = {
      ...input,
      businessName,
      ownerName: input.ownerName || businessName,
      phone: input.phone || '',
      addressLine: input.addressLine || '',
      city: input.city || '',
      state: input.state || '',
      pincode: input.pincode || '',
      categories: input.categories || [],
    };

    const existing = await prisma.seller.findUnique({ where: { email: data.email }, select: { id: true } });
    if (existing) return res.status(409).json({ success: false, error: 'A seller with this email already exists.' });

    const seller = await prisma.seller.create({
      data: {
        ...data,
        storeSlug: await uniqueStoreSlug(data.businessName),
        // No password chosen: an unguessable one until the seller sets theirs through the setup link
        passwordHash: hashPassword(password || crypto.randomBytes(32).toString('hex')),
        status: 'APPROVED',
        approvedAt: new Date(),
        ...(commissionRate !== undefined ? { commissionRate } : {}),
      },
    });

    await prisma.auditLog.create({
      data: {
        action: 'SELLER_CREATED_BY_ADMIN',
        entity: 'Seller',
        entityId: seller.id,
        details: { businessName: seller.businessName, categories: seller.categories, applicationId: applicationId || null, by: (req as any).adminUser?.email },
        ipAddress: clientIp(req),
      },
    });

    // Optional extras (new tables): never fail the account creation because of them
    const warnings: string[] = [];
    if (logoUrl || inHouse) {
      try {
        const profile = { ...(logoUrl ? { logoUrl } : {}), ...(inHouse ? { inHouse: true } : {}) };
        await prisma.sellerProfile.upsert({ where: { sellerId: seller.id }, create: { sellerId: seller.id, ...profile }, update: profile });
      } catch {
        warnings.push('Logo / in-house setting not saved (database update pending).');
      }
    }
    if (applicationId) {
      try {
        await prisma.sellerDocument.updateMany({ where: { applicationId }, data: { sellerId: seller.id } });
        await prisma.sellerApplication.updateMany({ where: { id: applicationId }, data: { status: 'APPROVED', sellerId: seller.id } });
      } catch {
        warnings.push('Request documents could not be linked (database update pending).');
      }
    }

    let setup: { setupUrl: string; expiresAt: Date } | null = null;
    let email: { sent: boolean; error?: string } = { sent: false };
    if (!password) {
      try {
        const link = await createSetupLink(seller.id, req);
        setup = { setupUrl: link.setupUrl, expiresAt: link.expiresAt };
        if (sendSetupEmail !== false) email = await sendWelcome(seller, link);
      } catch {
        warnings.push('Setup link could not be created (database update pending). Set a password for the seller instead.');
      }
    }

    return res.status(201).json({
      success: true,
      seller: serializeSeller(seller),
      setupUrl: setup?.setupUrl || null,
      setupExpiresAt: setup?.expiresAt || null,
      emailSent: email.sent,
      emailError: email.sent ? null : email.error || null,
      warnings,
    });
  } catch (error: any) {
    if (error?.code === 'P2002') return res.status(409).json({ success: false, error: 'A seller with this email already exists.' });
    logger.error({ err: error }, 'Admin seller create failed');
    return res.status(500).json({ success: false, error: isSchemaMissing(error) ? SCHEMA_MISSING_ERROR : 'Could not create the seller account.' });
  }
});

/**
 * PUT /api/admin/sellers/:id — edit a seller's business details, documents info and assigned categories.
 * Removing a category takes that seller's listings in it off the store (marked rejected with a reason).
 */
router.put('/admin/sellers/:id', requireAdminAuth, async (req: Request, res: Response) => {
  const parsed = EditSellerSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ success: false, error: zodMessage(parsed.error) });
  try {
    const id = String(req.params.id);
    const existing = await prisma.seller.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ success: false, error: 'Seller not found' });
    const { logoUrl, inHouse, ...data } = parsed.data;

    if (data.email && data.email !== existing.email) {
      const taken = await prisma.seller.findUnique({ where: { email: data.email }, select: { id: true } });
      if (taken) return res.status(409).json({ success: false, error: 'Another seller already uses this email.' });
    }

    const seller = await prisma.seller.update({ where: { id }, data });

    let listingsTakenDown = 0;
    if (data.categories) {
      const removed = existing.categories.filter((c) => !data.categories!.includes(c));
      if (removed.length) {
        const result = await prisma.product.updateMany({
          where: { sellerId: id, category: { in: removed }, approvalStatus: { not: 'REJECTED' } },
          data: { approvalStatus: 'REJECTED', rejectionReason: 'This category is no longer assigned to your store. Contact DUNGEONS to sell in it again.' },
        });
        listingsTakenDown = result.count;
      }
    }

    let logoSaved = true;
    if (logoUrl !== undefined || inHouse !== undefined) {
      try {
        const before = await prisma.sellerProfile.findUnique({ where: { sellerId: id } });
        const profile = { ...(logoUrl !== undefined ? { logoUrl } : {}), ...(inHouse !== undefined ? { inHouse } : {}) };
        await prisma.sellerProfile.upsert({ where: { sellerId: id }, create: { sellerId: id, ...profile }, update: profile });
        // In-house switch changed: touch the seller's products so the storefront catalogue refreshes right away
        if (inHouse !== undefined && Boolean(before?.inHouse) !== inHouse) {
          await prisma.product.updateMany({ where: { sellerId: id }, data: { updatedAt: new Date() } });
        }
      } catch {
        logoSaved = false;
      }
    }

    await prisma.auditLog.create({
      data: {
        action: 'SELLER_UPDATED_BY_ADMIN',
        entity: 'Seller',
        entityId: id,
        details: { fields: Object.keys(parsed.data), categories: data.categories ?? null, listingsTakenDown, by: (req as any).adminUser?.email },
        ipAddress: clientIp(req),
      },
    });

    return res.json({
      success: true,
      seller: { ...serializeSeller(seller), logoUrl: await readLogo(id), inHouse: await readInHouse(id) },
      listingsTakenDown,
      warnings: logoSaved ? [] : ['Logo / in-house setting not saved: run the database update (db push) first.'],
    });
  } catch (error: any) {
    if (error?.code === 'P2002') return res.status(409).json({ success: false, error: 'Another seller already uses this email.' });
    logger.error({ err: error }, 'Admin seller update failed');
    return res.status(500).json({ success: false, error: 'Could not update the seller.' });
  }
});

/** POST /api/admin/sellers/:id/setup-link — new one-time "set your password" link (emailed when email is set up). */
router.post('/admin/sellers/:id/setup-link', requireAdminAuth, async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const seller = await prisma.seller.findUnique({ where: { id }, select: { id: true, email: true, businessName: true } });
    if (!seller) return res.status(404).json({ success: false, error: 'Seller not found' });
    const link = await createSetupLink(id, req);
    const email = req.body?.sendEmail === false ? { sent: false, error: undefined } : await sendWelcome(seller, link);
    await prisma.auditLog.create({
      data: { action: 'SELLER_SETUP_LINK_CREATED', entity: 'Seller', entityId: id, details: { emailSent: email.sent, by: (req as any).adminUser?.email }, ipAddress: clientIp(req) },
    });
    return res.json({ success: true, setupUrl: link.setupUrl, setupExpiresAt: link.expiresAt, emailSent: email.sent, emailError: email.sent ? null : email.error || null });
  } catch (error: any) {
    if (isSchemaMissing(error)) return res.status(503).json({ success: false, error: SCHEMA_MISSING_ERROR });
    logger.error({ err: error }, 'setup link failed');
    return res.status(500).json({ success: false, error: 'Could not create a setup link.' });
  }
});

/** POST /api/admin/sellers/:id/password — set a new password for a seller (e.g. they forgot it). */
router.post('/admin/sellers/:id/password', requireAdminAuth, async (req: Request, res: Response) => {
  try {
    const parsed = ResetPasswordSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, error: zodMessage(parsed.error) });
    const id = String(req.params.id);
    const exists = await prisma.seller.findUnique({ where: { id }, select: { id: true } });
    if (!exists) return res.status(404).json({ success: false, error: 'Seller not found' });

    await prisma.seller.update({ where: { id }, data: { passwordHash: hashPassword(parsed.data.password) } });
    await prisma.auditLog.create({
      data: { action: 'SELLER_PASSWORD_RESET', entity: 'Seller', entityId: id, details: { by: (req as any).adminUser?.email }, ipAddress: clientIp(req) },
    });
    return res.json({ success: true, message: 'Seller password updated.' });
  } catch (error) {
    logger.error({ err: error }, 'Admin seller password reset failed');
    return res.status(500).json({ success: false, error: 'Could not update the password.' });
  }
});

/** PATCH /api/admin/sellers/:id/status — approve, reject, suspend or reinstate a seller. */
router.patch('/admin/sellers/:id/status', requireAdminAuth, async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const parsed = SellerStatusSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, error: 'Invalid seller status update' });
    const { status, reason, commissionRate } = parsed.data;

    if ((status === 'REJECTED' || status === 'SUSPENDED') && !reason) {
      return res.status(400).json({ success: false, error: 'Please give the seller a reason.' });
    }

    const existing = await prisma.seller.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ success: false, error: 'Seller not found' });

    const seller = await prisma.seller.update({
      where: { id },
      data: {
        status,
        statusReason: status === 'APPROVED' ? null : reason || null,
        ...(commissionRate !== undefined ? { commissionRate } : {}),
        ...(status === 'APPROVED' && !existing.approvedAt ? { approvedAt: new Date() } : {}),
      },
    });

    await prisma.auditLog.create({
      data: {
        action: 'SELLER_STATUS_UPDATED',
        entity: 'Seller',
        entityId: id,
        details: { from: existing.status, to: status, reason: reason || null, commissionRate: commissionRate ?? null, by: (req as any).adminUser?.email },
        ipAddress: clientIp(req),
      },
    });

    return res.json({ success: true, seller: serializeSeller(seller) });
  } catch (error) {
    logger.error({ err: error }, 'Admin seller status update failed');
    return res.status(500).json({ success: false, error: 'Failed to update seller' });
  }
});

/** GET /api/admin/listings?status=PENDING_REVIEW — seller listings awaiting moderation. */
router.get('/admin/listings', requireAdminAuth, async (req: Request, res: Response) => {
  try {
    const status = typeof req.query.status === 'string' ? req.query.status.toUpperCase() : 'PENDING_REVIEW';
    const products = await prisma.product.findMany({
      where: {
        sellerId: { not: null },
        ...(['PENDING_REVIEW', 'APPROVED', 'REJECTED'].includes(status) ? { approvalStatus: status as any } : {}),
      },
      orderBy: { updatedAt: 'desc' },
      take: 500,
      include: { seller: { select: { id: true, businessName: true, storeSlug: true, status: true, email: true } } },
    });
    return res.json({ success: true, products });
  } catch (error) {
    return res.status(500).json({ success: false, error: 'Failed to retrieve listings' });
  }
});

/** PATCH /api/admin/products/:id/approval — approve or reject a seller listing. */
router.patch('/admin/products/:id/approval', requireAdminAuth, async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const parsed = ListingReviewSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, error: 'Invalid review decision' });
    const { approvalStatus, reason } = parsed.data;
    if (approvalStatus === 'REJECTED' && !reason) {
      return res.status(400).json({ success: false, error: 'Please tell the seller why the listing was rejected.' });
    }

    const product = await prisma.product.update({
      where: { id },
      data: { approvalStatus, rejectionReason: approvalStatus === 'REJECTED' ? reason : null },
      include: { seller: { select: { id: true, businessName: true } } },
    });

    await prisma.auditLog.create({
      data: {
        action: 'LISTING_REVIEWED',
        entity: 'Product',
        entityId: id,
        details: { approvalStatus, reason: reason || null, sellerId: product.sellerId, by: (req as any).adminUser?.email },
        ipAddress: clientIp(req),
      },
    });

    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    return res.json({ success: true, product });
  } catch (error: any) {
    if (error?.code === 'P2025') return res.status(404).json({ success: false, error: 'Listing not found' });
    return res.status(500).json({ success: false, error: 'Failed to review listing' });
  }
});

export default router;
