import crypto from 'node:crypto';
import type { Request } from 'express';

// ==============================================================================
// SELLER VERIFICATION DOCUMENTS + SETUP LINKS (shared helpers)
// ==============================================================================

export const DOCUMENT_KINDS = ['GST_CERTIFICATE', 'PAN_CARD', 'OTHER'] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

/** Each upload is one request; keep it under the hosting body limit (~4.5MB after base64). */
export const MAX_DOCUMENT_BYTES = Math.floor(2.5 * 1024 * 1024);
export const MAX_DOCUMENTS_PER_OWNER = 8;

const ALLOWED: Record<string, (b: Buffer) => boolean> = {
  'application/pdf': (b) => b.subarray(0, 5).toString('latin1') === '%PDF-',
  'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/png': (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  'image/webp': (b) => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP',
};

export interface ParsedDocument {
  mimeType: string;
  data: Buffer;
  fileName: string;
}

/** Validates a data: URL upload (PDF / JPG / PNG / WEBP, checked by file signature) and returns its bytes. */
export function parseDocumentUpload(dataUrl: unknown, fileName: unknown): ParsedDocument | { error: string } {
  if (typeof dataUrl !== 'string') return { error: 'Choose a file to upload.' };
  const match = /^data:([a-z]+\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/i.exec(dataUrl.slice(0, 8 * 1024 * 1024));
  if (!match) return { error: 'Upload a PDF, JPG, PNG or WEBP file.' };
  const mimeType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  const check = ALLOWED[mimeType];
  if (!check) return { error: 'Only PDF, JPG, PNG or WEBP files are accepted.' };
  const data = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
  if (data.length === 0) return { error: 'That file is empty.' };
  if (data.length > MAX_DOCUMENT_BYTES) return { error: 'Each file must be under 2.5MB. Please upload a smaller scan or photo.' };
  if (!check(data)) return { error: 'That file does not look like a valid PDF or image.' };
  const ext = mimeType === 'application/pdf' ? 'pdf' : mimeType.split('/')[1].replace('jpeg', 'jpg');
  const base = String(fileName || 'document')
    .replace(/\.[a-z0-9]{1,5}$/i, '')
    .replace(/[^\w .-]+/g, '')
    .trim()
    .slice(0, 80) || 'document';
  return { mimeType, data, fileName: `${base}.${ext}` };
}

export const serializeDocument = (d: { id: string; kind: string; fileName: string; mimeType: string; size: number; uploadedBy: string; createdAt: Date }) => ({
  id: d.id,
  kind: d.kind,
  fileName: d.fileName,
  mimeType: d.mimeType,
  size: d.size,
  uploadedBy: d.uploadedBy,
  createdAt: d.createdAt,
});

export function newSecretToken(): { token: string; hash: string } {
  const token = crypto.randomBytes(32).toString('base64url');
  return { token, hash: hashSecretToken(token) };
}

export function hashSecretToken(token: string): string {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

/** Public site address for links in emails: PUBLIC_SITE_URL, else the admin's own site origin. */
export function publicSiteUrl(req: Request): string {
  const configured = (process.env.PUBLIC_SITE_URL || '').trim().replace(/\/+$/, '');
  if (/^https?:\/\/[^\s/]+$/i.test(configured)) return configured;
  const origin = String(req.get('origin') || '').trim().replace(/\/+$/, '');
  if (/^https:\/\/[^\s/]+$/i.test(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return origin;
  return 'https://dungeons.in';
}

export const SETUP_LINK_HOURS = 72;
