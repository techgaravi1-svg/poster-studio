import { logger } from './logger';

// ==============================================================================
// TRANSACTIONAL EMAIL (seller onboarding)
// Uses Resend's HTTP API, so no extra package is needed. Configure on the server:
//   RESEND_API_KEY      = re_...            (https://resend.com → API Keys)
//   SELLER_EMAIL_FROM   = "DUNGEONS <sellers@dungeons.in>"  (a domain verified in Resend)
//   ADMIN_NOTIFY_EMAIL  = optional address that gets an email for every new partner request
// Without these, nothing is sent and the admin panel shows the setup link to share manually.
// ==============================================================================

export function emailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.SELLER_EMAIL_FROM);
}

export interface EmailResult {
  sent: boolean;
  error?: string;
}

export async function sendEmail(input: { to: string; subject: string; html: string; text: string; replyTo?: string }): Promise<EmailResult> {
  if (!emailConfigured()) return { sent: false, error: 'Email sending is not set up on the server (RESEND_API_KEY / SELLER_EMAIL_FROM).' };
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.SELLER_EMAIL_FROM,
        to: [input.to],
        subject: input.subject,
        html: input.html,
        text: input.text,
        ...(input.replyTo ? { reply_to: input.replyTo } : {}),
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      logger.warn({ status: res.status, body: body.slice(0, 300) }, 'email send failed');
      return { sent: false, error: `Email provider returned ${res.status}` };
    }
    return { sent: true };
  } catch (err: any) {
    logger.warn({ err: err?.message }, 'email send failed');
    return { sent: false, error: 'Could not reach the email provider' };
  }
}

export function escapeHtml(value: string): string {
  return String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);
}

/** Welcome email with a one-time "set your password" link (no password is ever emailed). */
export function sellerWelcomeEmail(opts: { businessName: string; email: string; setupUrl: string; loginUrl: string; expiresHours: number }) {
  const name = opts.businessName || 'there';
  const text = [
    `Hi ${name},`,
    '',
    'Your seller account on DUNGEONS is ready.',
    '',
    `Login ID: ${opts.email}`,
    `Set your password (valid for ${opts.expiresHours} hours, one time only): ${opts.setupUrl}`,
    '',
    `After setting your password, sign in any time at ${opts.loginUrl} to add products in the categories assigned to you, track orders and manage your shop profile.`,
    '',
    'If you did not request this, you can ignore this email.',
    '',
    'Team DUNGEONS',
  ].join('\n');
  const html = `
<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;color:#0f172a">
  <h2 style="margin:0 0 12px">Welcome to DUNGEONS, ${escapeHtml(name)}!</h2>
  <p>Your seller account is ready.</p>
  <p style="background:#f1f5f9;border-radius:10px;padding:12px 14px;margin:16px 0"><b>Login ID:</b> ${escapeHtml(opts.email)}</p>
  <p>Choose your password using the button below. The link works once and expires in ${opts.expiresHours} hours.</p>
  <p style="margin:22px 0"><a href="${escapeHtml(opts.setupUrl)}" style="background:#0f172a;color:#fff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:bold;display:inline-block">Set my password</a></p>
  <p style="font-size:13px;color:#475569">Then sign in any time at <a href="${escapeHtml(opts.loginUrl)}">${escapeHtml(opts.loginUrl)}</a> to add products in your assigned categories, manage orders and update your shop profile.</p>
  <p style="font-size:12px;color:#94a3b8">If you did not expect this email, you can ignore it.</p>
</div>`;
  return { subject: 'Your DUNGEONS seller account is ready', text, html };
}
