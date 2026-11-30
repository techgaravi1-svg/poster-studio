import { Router, type Request, type Response } from 'express';
import { prisma } from '@workspace/db';
import { z } from 'zod';
import { rateLimiter, requireAdminAuth } from '../middlewares/security';
import { clientIp } from '../lib/auth';
import { logger } from '../lib/logger';
import { SELLABLE_CATEGORY_SLUGS } from '../lib/marketplace';
import { emailConfigured, escapeHtml, sendEmail } from '../lib/email';
import {
  DOCUMENT_KINDS,
  MAX_DOCUMENTS_PER_OWNER,
  hashSecretToken,
  newSecretToken,
  parseDocumentUpload,
  serializeDocument,
} from '../lib/seller-documents';

// ==============================================================================
// "PARTNER WITH US" REQUESTS + PRIVATE SELLER DOCUMENTS
// Public:  POST /api/partner-applications                (business details)
//          POST /api/partner-applications/:id/documents  (one file per request, with the upload token)
// Admin:   list / update requests, list / download / upload / delete documents.
// Documents are stored in the database and are never publicly reachable.
// ==============================================================================

const router: Router = Router();

const SCHEMA_MISSING_ERROR =
  'Database not updated for partner requests yet. Run "pnpm --filter @workspace/db run push", then restart the API.';
const isSchemaMissing = (error: any) => error?.code === 'P2021' || error?.code === 'P2022';

const PHONE_RE = /^[6-9]\d{9}$/;
const PINCODE_RE = /^[1-9]\d{5}$/;
const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const PAN_RE = /^[A-Z]{5}\d{4}[A-Z]$/;
const emptyToUndefined = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? undefined : v);

const ApplicationSchema = z.object({
  ownerName: z.string().trim().min(2, 'Enter your full name').max(100),
  email: z.string().trim().toLowerCase().email('Enter a valid email').max(150),
  phone: z.string().transform((v) => v.replace(/\D/g, '').slice(-10)).refine((v) => PHONE_RE.test(v), 'Enter a valid 10-digit mobile number'),
  businessName: z.string().trim().min(2, 'Enter your shop name').max(100),
  addressLine: z.string().trim().min(5, 'Enter your full shop address').max(300),
  city: z.string().trim().min(2, 'Enter your city').max(100),
  state: z.string().trim().min(2, 'Enter your state').max(100),
  pincode: z.string().trim().refine((v) => PINCODE_RE.test(v), 'Enter a valid 6-digit PIN code'),
  gstin: z.preprocess(emptyToUndefined, z.string().transform((v) => v.trim().toUpperCase()).refine((v) => GSTIN_RE.test(v), 'GST number looks incorrect').optional()),
  pan: z.preprocess(emptyToUndefined, z.string().transform((v) => v.trim().toUpperCase()).refine((v) => PAN_RE.test(v), 'PAN looks incorrect').optional()),
  categories: z.array(z.enum(SELLABLE_CATEGORY_SLUGS as [string, ...string[]])).max(SELLABLE_CATEGORY_SLUGS.length).default([]),
  description: z.preprocess(emptyToUndefined, z.string().trim().max(1500).optional()),
  website: z.preprocess(emptyToUndefined, z.string().trim().max(300).optional()),
  // Honeypot: real people never fill this hidden field
  company: z.string().max(0).optional(),
});

const DocumentUploadSchema = z.object({
  kind: z.enum(DOCUMENT_KINDS),
  fileName: z.string().max(200).optional(),
  data: z.string().min(20),
});

const ApplicationUpdateSchema = z.object({
  status: z.enum(['NEW', 'REVIEWING', 'APPROVED', 'REJECTED']).optional(),
  adminNote: z.preprocess(emptyToUndefined, z.string().trim().max(1000).optional().nullable()),
});

const zodMessage = (err: z.ZodError) => err.issues.map((i) => i.message).join('; ');
const UPLOAD_WINDOW_MS = 2 * 60 * 60 * 1000;

// ------------------------------------------------------------------------------
// PUBLIC: submit a partner request
// ------------------------------------------------------------------------------

router.post('/partner-applications', rateLimiter({ windowMs: 60 * 60 * 1000, maxRequests: 5 }), async (req: Request, res: Response) => {
  const parsed = ApplicationSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ success: false, error: zodMessage(parsed.error) });
  try {
    const { company: _hp, ...data } = parsed.data;
    const upload = newSecretToken();
    const application = await prisma.sellerApplication.create({
      data: {
        ...data,
        uploadTokenHash: upload.hash,
        uploadTokenExpires: new Date(Date.now() + UPLOAD_WINDOW_MS),
        ipAddress: clientIp(req),
      },
    });

    const notify = process.env.ADMIN_NOTIFY_EMAIL;
    if (notify && emailConfigured()) {
      sendEmail({
        to: notify,
        subject: `New seller request: ${data.businessName}`,
        text: `${data.ownerName} (${data.email}, ${data.phone}) sent a partner request for "${data.businessName}" in ${data.city}, ${data.state}. Review it in Admin > Marketplace Sellers > Partner requests.`,
        html: `<p><b>${escapeHtml(data.ownerName)}</b> (${escapeHtml(data.email)}, ${escapeHtml(data.phone)}) sent a partner request for <b>${escapeHtml(data.businessName)}</b> in ${escapeHtml(data.city)}, ${escapeHtml(data.state)}.</p><p>Review it in Admin &gt; Marketplace Sellers &gt; Partner requests.</p>`,
        replyTo: data.email,
      }).catch(() => undefined);
    }

    return res.status(201).json({ success: true, applicationId: application.id, uploadToken: upload.token });
  } catch (error: any) {
    if (isSchemaMissing(error)) return res.status(503).json({ success: false, error: 'Partner requests are not open yet. Please email us instead.' });
    logger.error({ err: error }, 'partner application failed');
    return res.status(500).json({ success: false, error: 'Could not send your request. Please try again.' });
  }
});

router.post('/partner-applications/:id/documents', rateLimiter({ windowMs: 10 * 60 * 1000, maxRequests: 25 }), async (req: Request, res: Response) => {
  const token = String(req.get('x-upload-token') || '');
  const parsed = DocumentUploadSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ success: false, error: 'Choose a document type and file.' });
  try {
    const application = await prisma.sellerApplication.findUnique({ where: { id: String(req.params.id) } });
    const valid =
      application &&
      token &&
      application.uploadTokenHash === hashSecretToken(token) &&
      application.uploadTokenExpires &&
      application.uploadTokenExpires.getTime() > Date.now();
    if (!valid || !application) return res.status(403).json({ success: false, error: 'This upload link has expired. Please email the documents to us instead.' });

    const doc = parseDocumentUpload(parsed.data.data, parsed.data.fileName);
    if ('error' in doc) return res.status(400).json({ success: false, error: doc.error });
    const count = await prisma.sellerDocument.count({ where: { applicationId: application.id } });
    if (count >= MAX_DOCUMENTS_PER_OWNER) return res.status(400).json({ success: false, error: `Up to ${MAX_DOCUMENTS_PER_OWNER} documents per request.` });

    const saved = await prisma.sellerDocument.create({
      data: { applicationId: application.id, kind: parsed.data.kind, fileName: doc.fileName, mimeType: doc.mimeType, size: doc.data.length, data: doc.data, uploadedBy: 'applicant' },
    });
    return res.status(201).json({ success: true, document: serializeDocument(saved) });
  } catch (error: any) {
    if (isSchemaMissing(error)) return res.status(503).json({ success: false, error: 'Document uploads are not open yet. Please email them instead.' });
    logger.error({ err: error }, 'partner document upload failed');
    return res.status(500).json({ success: false, error: 'Could not upload this document. Please try again.' });
  }
});

// ------------------------------------------------------------------------------
// ADMIN: partner requests
// ------------------------------------------------------------------------------

const docMeta = { id: true, kind: true, fileName: true, mimeType: true, size: true, uploadedBy: true, createdAt: true } as const;

router.get('/admin/seller-applications', requireAdminAuth, async (req: Request, res: Response) => {
  try {
    const status = typeof req.query.status === 'string' ? req.query.status.toUpperCase() : '';
    const where = ['NEW', 'REVIEWING', 'APPROVED', 'REJECTED'].includes(status) ? { status } : {};
    const applications = await prisma.sellerApplication.findMany({ where, orderBy: { createdAt: 'desc' }, take: 300 });
    const docs = applications.length
      ? await prisma.sellerDocument.findMany({ where: { applicationId: { in: applications.map((a) => a.id) } }, select: { ...docMeta, applicationId: true }, orderBy: { createdAt: 'asc' } })
      : [];
    const counts = await prisma.sellerApplication.groupBy({ by: ['status'], _count: { _all: true } });
    return res.json({
      success: true,
      counts: Object.fromEntries(counts.map((c) => [c.status, c._count._all])),
      applications: applications.map(({ uploadTokenHash: _t, uploadTokenExpires: _e, ...a }) => ({
        ...a,
        documents: docs.filter((d) => d.applicationId === a.id).map(serializeDocument),
      })),
    });
  } catch (error: any) {
    if (isSchemaMissing(error)) return res.status(503).json({ success: false, error: SCHEMA_MISSING_ERROR });
    return res.status(500).json({ success: false, error: 'Failed to load partner requests' });
  }
});

router.patch('/admin/seller-applications/:id', requireAdminAuth, async (req: Request, res: Response) => {
  const parsed = ApplicationUpdateSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ success: false, error: zodMessage(parsed.error) });
  try {
    const id = String(req.params.id);
    const existing = await prisma.sellerApplication.findUnique({ where: { id }, select: { id: true } });
    if (!existing) return res.status(404).json({ success: false, error: 'Request not found' });
    const application = await prisma.sellerApplication.update({ where: { id }, data: parsed.data });
    await prisma.auditLog.create({
      data: { action: 'PARTNER_REQUEST_UPDATED', entity: 'SellerApplication', entityId: id, details: { ...parsed.data, by: (req as any).adminUser?.email }, ipAddress: clientIp(req) },
    });
    const { uploadTokenHash: _t, uploadTokenExpires: _e, ...safe } = application;
    return res.json({ success: true, application: safe });
  } catch (error: any) {
    if (isSchemaMissing(error)) return res.status(503).json({ success: false, error: SCHEMA_MISSING_ERROR });
    return res.status(500).json({ success: false, error: 'Failed to update request' });
  }
});

// ------------------------------------------------------------------------------
// ADMIN: documents (seller accounts + requests)
// ------------------------------------------------------------------------------

router.get('/admin/sellers/:id/documents', requireAdminAuth, async (req: Request, res: Response) => {
  try {
    const documents = await prisma.sellerDocument.findMany({ where: { sellerId: String(req.params.id) }, select: docMeta, orderBy: { createdAt: 'asc' } });
    return res.json({ success: true, documents: documents.map(serializeDocument) });
  } catch (error: any) {
    if (isSchemaMissing(error)) return res.json({ success: true, documents: [], configured: false });
    return res.status(500).json({ success: false, error: 'Failed to load documents' });
  }
});

router.post('/admin/sellers/:id/documents', requireAdminAuth, async (req: Request, res: Response) => {
  const parsed = DocumentUploadSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ success: false, error: 'Choose a document type and file.' });
  try {
    const sellerId = String(req.params.id);
    const seller = await prisma.seller.findUnique({ where: { id: sellerId }, select: { id: true } });
    if (!seller) return res.status(404).json({ success: false, error: 'Seller not found' });
    const doc = parseDocumentUpload(parsed.data.data, parsed.data.fileName);
    if ('error' in doc) return res.status(400).json({ success: false, error: doc.error });
    const count = await prisma.sellerDocument.count({ where: { sellerId } });
    if (count >= MAX_DOCUMENTS_PER_OWNER * 2) return res.status(400).json({ success: false, error: 'Too many documents for this seller. Delete old ones first.' });
    const saved = await prisma.sellerDocument.create({
      data: { sellerId, kind: parsed.data.kind, fileName: doc.fileName, mimeType: doc.mimeType, size: doc.data.length, data: doc.data, uploadedBy: 'admin' },
    });
    await prisma.auditLog.create({
      data: { action: 'SELLER_DOCUMENT_UPLOADED', entity: 'Seller', entityId: sellerId, details: { kind: saved.kind, documentId: saved.id, by: (req as any).adminUser?.email }, ipAddress: clientIp(req) },
    });
    return res.status(201).json({ success: true, document: serializeDocument(saved) });
  } catch (error: any) {
    if (isSchemaMissing(error)) return res.status(503).json({ success: false, error: SCHEMA_MISSING_ERROR });
    logger.error({ err: error }, 'admin document upload failed');
    return res.status(500).json({ success: false, error: 'Could not upload the document' });
  }
});

router.get('/admin/seller-documents/:id', requireAdminAuth, async (req: Request, res: Response) => {
  try {
    const doc = await prisma.sellerDocument.findUnique({ where: { id: String(req.params.id) } });
    if (!doc) return res.status(404).json({ success: false, error: 'Document not found' });
    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader('Content-Length', String(doc.data.length));
    res.setHeader('Content-Disposition', `attachment; filename="${doc.fileName.replace(/"/g, '')}"`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.end(Buffer.from(doc.data));
  } catch (error: any) {
    if (isSchemaMissing(error)) return res.status(503).json({ success: false, error: SCHEMA_MISSING_ERROR });
    return res.status(500).json({ success: false, error: 'Could not open the document' });
  }
});

router.delete('/admin/seller-documents/:id', requireAdminAuth, async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const doc = await prisma.sellerDocument.findUnique({ where: { id }, select: { id: true, sellerId: true, applicationId: true, kind: true } });
    if (!doc) return res.status(404).json({ success: false, error: 'Document not found' });
    await prisma.sellerDocument.delete({ where: { id } });
    await prisma.auditLog.create({
      data: { action: 'SELLER_DOCUMENT_DELETED', entity: 'SellerDocument', entityId: id, details: { ...doc, by: (req as any).adminUser?.email }, ipAddress: clientIp(req) },
    });
    return res.json({ success: true });
  } catch (error: any) {
    if (isSchemaMissing(error)) return res.status(503).json({ success: false, error: SCHEMA_MISSING_ERROR });
    return res.status(500).json({ success: false, error: 'Could not delete the document' });
  }
});

export default router;
