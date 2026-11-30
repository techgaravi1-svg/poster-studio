import { useEffect, useRef, useState } from 'react';
import { Copy, Download, FileText, ImagePlus, Loader2, Mail, Trash2, Upload, X } from 'lucide-react';
import {
  DOCUMENT_KIND_LABEL,
  SELLER_CATEGORY_GROUPS,
  formatBytes,
  readDocumentFile,
} from '@/lib/seller-categories';

// ==============================================================================
// ADMIN: create or edit a seller account (business details, assigned categories,
// logo, private documents, and login setup).
// ==============================================================================

type AuthFetch = (url: string, options?: RequestInit) => Promise<Response>;

export interface SellerDocumentMeta {
  id: string;
  kind: string;
  fileName: string;
  mimeType: string;
  size: number;
  uploadedBy: string;
  createdAt: string;
}

export interface SellerFormValues {
  email: string;
  ownerName: string;
  businessName: string;
  phone: string;
  addressLine: string;
  city: string;
  state: string;
  pincode: string;
  gstin: string;
  pan: string;
  description: string;
  categories: string[];
  commissionRate: string;
  logoUrl: string;
  inHouse: boolean;
}

export const emptySellerValues: SellerFormValues = {
  email: '',
  ownerName: '',
  businessName: '',
  phone: '',
  addressLine: '',
  city: '',
  state: '',
  pincode: '',
  gstin: '',
  pan: '',
  description: '',
  categories: [],
  commissionRate: '15',
  logoUrl: '',
  inHouse: false,
};

const smallInput: React.CSSProperties = { height: '38px', fontSize: '13px' };
const label: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: '6px' };
const okBtn: React.CSSProperties = { background: 'rgba(16,185,129,0.15)', borderColor: 'rgba(16,185,129,0.4)', color: '#6ee7b7' };
const dangerBtn: React.CSSProperties = { background: 'rgba(239,68,68,0.12)', borderColor: 'rgba(239,68,68,0.35)', color: '#fca5a5' };
const sectionTitle: React.CSSProperties = { fontSize: '12px', fontWeight: 800, color: '#e2e8f0', textTransform: 'uppercase', letterSpacing: '0.05em', margin: '4px 0 0' };

async function readJson(res: Response) {
  const type = res.headers.get('content-type') || '';
  return type.includes('application/json') ? res.json() : {};
}

/** Opens a private document (admin only) in a new tab via an authenticated download. */
export async function openSellerDocument(authFetch: AuthFetch, doc: { id: string; fileName: string }) {
  const res = await authFetch(`/api/admin/seller-documents/${encodeURIComponent(doc.id)}`);
  if (!res.ok) throw new Error('Could not open the document');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener';
  a.download = doc.fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export function DocumentList({
  authFetch,
  documents,
  onDelete,
  showToast,
}: {
  authFetch: AuthFetch;
  documents: SellerDocumentMeta[];
  onDelete?: (doc: SellerDocumentMeta) => void;
  showToast: (m: string) => void;
}) {
  if (documents.length === 0) return <p style={{ fontSize: '12px', color: '#64748b', margin: 0 }}>No documents yet.</p>;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
      {documents.map((d) => (
        <div key={d.id} style={{ display: 'flex', alignItems: 'center', gap: '10px', background: '#080c16', border: '1px solid #1e2638', borderRadius: '10px', padding: '8px 10px' }}>
          <FileText size={15} style={{ color: '#94a3b8', flexShrink: 0 }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#e2e8f0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.fileName}</div>
            <div style={{ fontSize: '10.5px', color: '#64748b' }}>
              {DOCUMENT_KIND_LABEL[d.kind] || d.kind} · {formatBytes(d.size)} · {d.uploadedBy === 'admin' ? 'added by admin' : 'from seller'}
            </div>
          </div>
          <button
            type="button"
            className="admin-btn-secondary"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
            onClick={() => openSellerDocument(authFetch, d).catch((e) => showToast(e.message))}
          >
            <Download size={13} /> View
          </button>
          {onDelete && (
            <button type="button" className="admin-btn-secondary" style={dangerBtn} aria-label={`Delete ${d.fileName}`} onClick={() => onDelete(d)}>
              <Trash2 size={13} />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

export function CategoryPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      {SELLER_CATEGORY_GROUPS.map((g) => {
        const allOn = g.items.every((c) => value.includes(c.slug));
        return (
          <div key={g.label}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
              <span style={{ fontSize: '10.5px', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{g.label}</span>
              <button
                type="button"
                onClick={() => onChange(allOn ? value.filter((s) => !g.items.some((c) => c.slug === s)) : Array.from(new Set([...value, ...g.items.map((c) => c.slug)])))}
                style={{ background: 'none', border: 'none', color: '#38bdf8', fontSize: '11px', fontWeight: 700, cursor: 'pointer', padding: 0 }}
              >
                {allOn ? 'Clear all' : 'Select all'}
              </button>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {g.items.map((c) => {
                const on = value.includes(c.slug);
                return (
                  <button
                    key={c.slug}
                    type="button"
                    aria-pressed={on}
                    onClick={() => onChange(on ? value.filter((s) => s !== c.slug) : [...value, c.slug])}
                    style={{
                      padding: '6px 11px',
                      borderRadius: '999px',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      border: on ? '1px solid #38bdf8' : '1px solid #1e2638',
                      background: on ? 'rgba(56,189,248,0.15)' : '#0f172a',
                      color: on ? '#38bdf8' : '#94a3b8',
                    }}
                  >
                    {on ? '✓ ' : ''}{c.name}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

interface CreatedResult {
  email: string;
  businessName: string;
  setupUrl: string | null;
  emailSent: boolean;
  emailError: string | null;
  usedPassword: string | null;
  warnings: string[];
}

export function AdminSellerForm({
  authFetch,
  showToast,
  mode,
  sellerId,
  initial,
  applicationId,
  applicationDocuments,
  onClose,
  onSaved,
}: {
  authFetch: AuthFetch;
  showToast: (m: string) => void;
  mode: 'create' | 'edit';
  sellerId?: string;
  initial?: Partial<SellerFormValues>;
  applicationId?: string;
  applicationDocuments?: SellerDocumentMeta[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [v, setV] = useState<SellerFormValues>({ ...emptySellerValues, ...initial });
  const [loginMethod, setLoginMethod] = useState<'link' | 'password'>('link');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [logoBusy, setLogoBusy] = useState(false);
  const [docs, setDocs] = useState<SellerDocumentMeta[]>([]);
  const [queuedDocs, setQueuedDocs] = useState<Array<{ id: string; kind: string; fileName: string; size: number; dataUrl: string }>>([]);
  const [docKind, setDocKind] = useState('GST_CERTIFICATE');
  const [docBusy, setDocBusy] = useState(false);
  const [created, setCreated] = useState<CreatedResult | null>(null);
  const [copied, setCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const logoRef = useRef<HTMLInputElement>(null);

  const set = (k: keyof SellerFormValues) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV((p) => ({ ...p, [k]: e.target.value }));

  useEffect(() => {
    if (mode !== 'edit' || !sellerId) return;
    authFetch(`/api/admin/sellers/${encodeURIComponent(sellerId)}/documents`)
      .then(readJson)
      .then((d: any) => setDocs(Array.isArray(d.documents) ? d.documents : []))
      .catch(() => undefined);
  }, [mode, sellerId, authFetch]);

  const uploadLogo = async (file?: File | null) => {
    if (!file) return;
    setLogoBusy(true);
    try {
      const read = await readDocumentFile(file);
      if (!read.dataUrl.startsWith('data:image')) throw new Error('Logo must be an image (JPG, PNG or WEBP).');
      const res = await authFetch('/api/admin/upload-image', { method: 'POST', body: JSON.stringify({ image: read.dataUrl, name: `seller_logo_${v.businessName || 'store'}` }) });
      const data: any = await readJson(res);
      if (res.ok && data.url) setV((p) => ({ ...p, logoUrl: data.url }));
      else showToast(data.error || 'Logo upload failed.');
    } catch (err: any) {
      if (err?.message !== 'Unauthorized') showToast(err?.message || 'Logo upload failed.');
    } finally {
      setLogoBusy(false);
    }
  };

  const uploadDocTo = async (id: string, d: { kind: string; fileName: string; dataUrl: string }) => {
    const res = await authFetch(`/api/admin/sellers/${encodeURIComponent(id)}/documents`, {
      method: 'POST',
      body: JSON.stringify({ kind: d.kind, fileName: d.fileName, data: d.dataUrl }),
    });
    const data: any = await readJson(res);
    if (!res.ok || !data.success) throw new Error(data.error || 'Upload failed');
    return data.document as SellerDocumentMeta;
  };

  const pickDocs = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    setDocBusy(true);
    for (const file of files) {
      try {
        const read = await readDocumentFile(file);
        if (mode === 'edit' && sellerId) {
          const saved = await uploadDocTo(sellerId, { kind: docKind, fileName: read.fileName, dataUrl: read.dataUrl });
          setDocs((prev) => [...prev, saved]);
          showToast(`${saved.fileName} uploaded.`);
        } else {
          setQueuedDocs((prev) => [...prev, { id: `${Date.now()}-${Math.random()}`, kind: docKind, fileName: read.fileName, size: read.size, dataUrl: read.dataUrl }]);
        }
      } catch (err: any) {
        if (err?.message !== 'Unauthorized') showToast(err?.message || 'Could not add this document.');
      }
    }
    setDocBusy(false);
  };

  const deleteDoc = async (d: SellerDocumentMeta) => {
    if (!window.confirm(`Delete ${d.fileName}? This cannot be undone.`)) return;
    try {
      const res = await authFetch(`/api/admin/seller-documents/${encodeURIComponent(d.id)}`, { method: 'DELETE' });
      const data: any = await readJson(res);
      if (res.ok && data.success) setDocs((prev) => prev.filter((x) => x.id !== d.id));
      else showToast(data.error || 'Could not delete.');
    } catch {
      /* authFetch handles 401 */
    }
  };

  const payload = () => ({
    email: v.email.trim(),
    ownerName: v.ownerName.trim(),
    businessName: v.businessName.trim(),
    phone: v.phone.trim(),
    addressLine: v.addressLine.trim(),
    city: v.city.trim(),
    state: v.state.trim(),
    pincode: v.pincode.trim(),
    gstin: v.gstin.trim(),
    pan: v.pan.trim(),
    description: v.description.trim(),
    categories: v.categories,
    commissionRate: Number(v.commissionRate),
    logoUrl: v.logoUrl,
    inHouse: v.inHouse,
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const rate = Number(v.commissionRate);
    if (!Number.isFinite(rate) || rate < 0 || rate > 60) return setError('Commission must be between 0 and 60%.');
    if (v.categories.length === 0 && !window.confirm('No categories selected. This seller will not be able to add any products until you assign some. Continue?')) return;
    if (mode === 'create' && loginMethod === 'password' && password.length < 8) return setError('Password must be at least 8 characters.');
    setBusy(true);
    try {
      if (mode === 'create') {
        const body: Record<string, unknown> = { ...payload() };
        // Optional fields: send only what was filled
        for (const k of Object.keys(body)) if (body[k] === '') delete body[k];
        if (!v.inHouse) delete body.inHouse;
        if (loginMethod === 'password') body.password = password;
        if (applicationId) body.applicationId = applicationId;
        const res = await authFetch('/api/admin/sellers', { method: 'POST', body: JSON.stringify(body) });
        const data: any = await readJson(res);
        if (!res.ok || !data.success) {
          setError(data.error || `Could not create the seller (Error ${res.status}).`);
          return;
        }
        const warnings: string[] = [...(data.warnings || [])];
        for (const d of queuedDocs) {
          try {
            await uploadDocTo(data.seller.id, d);
          } catch (err: any) {
            warnings.push(`${d.fileName}: ${err?.message || 'upload failed'}`);
          }
        }
        setCreated({
          email: data.seller.email,
          businessName: data.seller.businessName,
          setupUrl: data.setupUrl,
          emailSent: Boolean(data.emailSent),
          emailError: data.emailError,
          usedPassword: loginMethod === 'password' ? password : null,
          warnings,
        });
        onSaved();
      } else if (sellerId) {
        const res = await authFetch(`/api/admin/sellers/${encodeURIComponent(sellerId)}`, { method: 'PUT', body: JSON.stringify(payload()) });
        const data: any = await readJson(res);
        if (!res.ok || !data.success) {
          setError(data.error || 'Could not save the seller.');
          return;
        }
        const extra = data.listingsTakenDown ? ` ${data.listingsTakenDown} listing(s) in removed categories were taken off the store.` : '';
        showToast(`Seller details saved.${extra}`);
        (data.warnings || []).forEach((w: string) => showToast(w));
        onSaved();
        onClose();
      }
    } catch (err: any) {
      if (err?.message !== 'Unauthorized') setError(err?.message || 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  if (created) {
    const loginUrl = `${window.location.origin}/seller`;
    const message = created.setupUrl
      ? `Hi ${created.businessName},\n\nYour seller account on DUNGEONS is ready.\n\nLogin ID: ${created.email}\nSet your password (one-time link, valid 72 hours): ${created.setupUrl}\n\nAfter that, sign in any time at ${loginUrl} to add products in your assigned categories.\n\nTeam DUNGEONS`
      : `Hi ${created.businessName},\n\nYour seller account on DUNGEONS is ready.\n\nLogin: ${loginUrl}\nLogin ID: ${created.email}\nTemporary password: ${created.usedPassword}\n\nPlease change your password after signing in (Profile & payouts).\n\nTeam DUNGEONS`;
    const mailto = `mailto:${encodeURIComponent(created.email)}?subject=${encodeURIComponent('Your DUNGEONS seller account is ready')}&body=${encodeURIComponent(message)}`;
    return (
      <div className="admin-panel-card" style={{ borderColor: 'rgba(16,185,129,0.4)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
          <div>
            <h3 className="admin-panel-title" style={{ fontSize: '15px' }}>Seller account created: {created.businessName}</h3>
            <p className="admin-panel-desc">
              {created.emailSent
                ? `A welcome email with the login ID and a one-time password setup link was sent to ${created.email}.`
                : created.setupUrl
                  ? 'Send the seller the login ID and setup link below (by email or WhatsApp). The link works once and expires in 72 hours.'
                  : 'Send the seller these login details. Ask them to change the password after signing in.'}
            </p>
            {!created.emailSent && created.emailError && <p style={{ fontSize: '11px', color: '#fbbf24', margin: '4px 0 0' }}>{created.emailError}</p>}
          </div>
          <button type="button" className="admin-btn-secondary" onClick={onClose} aria-label="Close"><X size={14} /></button>
        </div>
        <pre style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', background: '#080c16', border: '1px solid #1e2638', borderRadius: '10px', padding: '12px', fontSize: '12px', color: '#e2e8f0', margin: 0 }}>{message}</pre>
        {created.warnings.length > 0 && (
          <ul style={{ fontSize: '11.5px', color: '#fbbf24', margin: 0, paddingLeft: '18px' }}>
            {created.warnings.map((w) => <li key={w}>{w}</li>)}
          </ul>
        )}
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="admin-btn-secondary"
            style={{ ...okBtn, display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(message);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              } catch {
                /* select manually */
              }
            }}
          >
            <Copy size={13} /> {copied ? 'Copied' : 'Copy message'}
          </button>
          {!created.emailSent && (
            <a href={mailto} className="admin-btn-secondary" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', textDecoration: 'none' }}>
              <Mail size={13} /> Open in email app
            </a>
          )}
          <button type="button" className="admin-btn-secondary" onClick={onClose}>Done</button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="admin-panel-card" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
        <div>
          <h3 className="admin-panel-title" style={{ fontSize: '15px' }}>{mode === 'create' ? 'Create seller account' : `Edit seller: ${initial?.businessName || ''}`}</h3>
          <p className="admin-panel-desc">
            {mode === 'create'
              ? applicationId
                ? 'Details are filled in from the partner request. Check them, assign categories, then create the account.'
                : 'Only the email is required. Assign the categories this seller may list products in.'
              : 'Changes apply immediately. Removing a category takes this seller’s listings in it off the store.'}
          </p>
        </div>
        <button type="button" className="admin-btn-secondary" onClick={onClose} aria-label="Close"><X size={14} /></button>
      </div>
      {error && <div style={{ color: '#fca5a5', fontSize: '13px' }}>{error}</div>}

      <p style={sectionTitle}>Owner &amp; contact</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
        <label className="admin-input-label" style={label}>Login email (seller ID) *<input className="admin-input-field" style={smallInput} type="email" required value={v.email} onChange={set('email')} autoComplete="off" /></label>
        <label className="admin-input-label" style={label}>Owner full name<input className="admin-input-field" style={smallInput} value={v.ownerName} onChange={set('ownerName')} maxLength={100} /></label>
        <label className="admin-input-label" style={label}>Mobile number<input className="admin-input-field" style={smallInput} value={v.phone} onChange={set('phone')} inputMode="numeric" maxLength={14} /></label>
      </div>

      <p style={sectionTitle}>Shop</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
        <label className="admin-input-label" style={label}>Shop / business name<input className="admin-input-field" style={smallInput} value={v.businessName} onChange={set('businessName')} maxLength={100} /></label>
        <label className="admin-input-label" style={{ ...label, gridColumn: '1 / -1' }}>Complete shop address<input className="admin-input-field" style={smallInput} value={v.addressLine} onChange={set('addressLine')} maxLength={300} /></label>
        <label className="admin-input-label" style={label}>City<input className="admin-input-field" style={smallInput} value={v.city} onChange={set('city')} maxLength={100} /></label>
        <label className="admin-input-label" style={label}>State<input className="admin-input-field" style={smallInput} value={v.state} onChange={set('state')} maxLength={100} /></label>
        <label className="admin-input-label" style={label}>PIN code<input className="admin-input-field" style={smallInput} value={v.pincode} onChange={set('pincode')} inputMode="numeric" maxLength={6} /></label>
        <label className="admin-input-label" style={label}>Commission %<input className="admin-input-field" style={smallInput} type="number" min={0} max={60} step={0.5} value={v.commissionRate} onChange={set('commissionRate')} /></label>
        <label className="admin-input-label" style={{ ...label, gridColumn: '1 / -1' }}>About the shop (shown on its public store page)<textarea className="admin-input-field" style={{ height: '64px', padding: '10px', fontSize: '12px' }} value={v.description} onChange={set('description')} maxLength={1000} /></label>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
        {v.logoUrl ? (
          <img src={v.logoUrl} alt="Shop logo" style={{ width: '52px', height: '52px', borderRadius: '12px', objectFit: 'cover', border: '1px solid #1e2638' }} />
        ) : (
          <div style={{ width: '52px', height: '52px', borderRadius: '12px', background: '#0f172a', border: '1px dashed #334155', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#475569' }}><ImagePlus size={18} /></div>
        )}
        <button type="button" className="admin-btn-secondary" disabled={logoBusy} onClick={() => logoRef.current?.click()} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          {logoBusy ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />} {v.logoUrl ? 'Change logo' : 'Upload shop logo'}
        </button>
        {v.logoUrl && <button type="button" className="admin-btn-secondary" style={dangerBtn} onClick={() => setV((p) => ({ ...p, logoUrl: '' }))}>Remove</button>}
        <input ref={logoRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { uploadLogo(e.target.files?.[0]); e.target.value = ''; }} />
      </div>

      <p style={sectionTitle}>GST &amp; PAN</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
        <label className="admin-input-label" style={label}>GST number<input className="admin-input-field" style={{ ...smallInput, textTransform: 'uppercase' }} value={v.gstin} onChange={set('gstin')} maxLength={15} placeholder="Leave empty if not registered" /></label>
        <label className="admin-input-label" style={label}>PAN number<input className="admin-input-field" style={{ ...smallInput, textTransform: 'uppercase' }} value={v.pan} onChange={set('pan')} maxLength={10} /></label>
      </div>

      <div style={{ background: '#0b1120', border: '1px solid #1e293b', borderRadius: '12px', padding: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ fontSize: '12px', fontWeight: 800, color: '#e2e8f0' }}>Documents (private, admin only)</div>
        {applicationDocuments && applicationDocuments.length > 0 && mode === 'create' && (
          <>
            <div style={{ fontSize: '11px', color: '#94a3b8' }}>From the partner request (attached to the seller automatically):</div>
            <DocumentList authFetch={authFetch} documents={applicationDocuments} showToast={showToast} />
          </>
        )}
        {mode === 'edit' && <DocumentList authFetch={authFetch} documents={docs} onDelete={deleteDoc} showToast={showToast} />}
        {queuedDocs.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {queuedDocs.map((d) => (
              <div key={d.id} style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '12px', color: '#cbd5e1' }}>
                <FileText size={14} /> <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.fileName}</span>
                <span style={{ color: '#64748b' }}>{DOCUMENT_KIND_LABEL[d.kind]} · {formatBytes(d.size)}</span>
                <button type="button" className="admin-btn-secondary" style={dangerBtn} onClick={() => setQueuedDocs((prev) => prev.filter((x) => x.id !== d.id))} aria-label={`Remove ${d.fileName}`}><Trash2 size={12} /></button>
              </div>
            ))}
          </div>
        )}
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          <select className="admin-input-field" style={{ ...smallInput, width: 'auto', minWidth: '200px' }} value={docKind} onChange={(e) => setDocKind(e.target.value)}>
            <option value="GST_CERTIFICATE">GST certificate</option>
            <option value="PAN_CARD">PAN card</option>
            <option value="OTHER">Other document</option>
          </select>
          <button type="button" className="admin-btn-secondary" disabled={docBusy} onClick={() => fileRef.current?.click()} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            {docBusy ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />} {mode === 'edit' ? 'Upload document' : 'Add document'}
          </button>
          <input ref={fileRef} type="file" accept="application/pdf,image/png,image/jpeg,image/webp" multiple hidden onChange={pickDocs} />
          <span style={{ fontSize: '10.5px', color: '#64748b' }}>PDF/JPG/PNG/WEBP, max 2.5MB each</span>
        </div>
      </div>

      <label style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', background: v.inHouse ? 'rgba(56,189,248,0.08)' : '#0b1120', border: `1px solid ${v.inHouse ? 'rgba(56,189,248,0.4)' : '#1e293b'}`, borderRadius: '12px', padding: '12px', cursor: 'pointer' }}>
        <input type="checkbox" checked={v.inHouse} onChange={(e) => setV((p) => ({ ...p, inHouse: e.target.checked }))} style={{ marginTop: '3px' }} />
        <span style={{ fontSize: '12.5px', color: '#cbd5e1' }}>
          <b style={{ color: '#e2e8f0' }}>In-house account: sell as DUNGEONS</b>
          <br />
          Use this for accounts your own team uses to upload products. Customers won’t see this seller’s name, “Sold by” card or store page; the products show as DUNGEONS’ own.
        </span>
      </label>

      <p style={sectionTitle}>Categories this seller can sell in</p>
      <CategoryPicker value={v.categories} onChange={(categories) => setV((p) => ({ ...p, categories }))} />

      {mode === 'create' && (
        <>
          <p style={sectionTitle}>Login</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '12.5px', color: '#cbd5e1' }}>
            <label style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', cursor: 'pointer' }}>
              <input type="radio" checked={loginMethod === 'link'} onChange={() => setLoginMethod('link')} style={{ marginTop: '3px' }} />
              <span><b>Send a one-time password setup link</b> (recommended). The seller chooses their own password; no password is shared by email.</span>
            </label>
            <label style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', cursor: 'pointer' }}>
              <input type="radio" checked={loginMethod === 'password'} onChange={() => setLoginMethod('password')} style={{ marginTop: '3px' }} />
              <span>Set a temporary password myself</span>
            </label>
            {loginMethod === 'password' && (
              <input className="admin-input-field" style={{ ...smallInput, maxWidth: '320px' }} value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} placeholder="At least 8 characters" autoComplete="off" />
            )}
          </div>
        </>
      )}

      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        <button type="submit" className="admin-btn-secondary" style={okBtn} disabled={busy}>
          {busy ? 'Saving…' : mode === 'create' ? 'Create seller account' : 'Save changes'}
        </button>
        <button type="button" className="admin-btn-secondary" onClick={onClose}>Cancel</button>
      </div>
    </form>
  );
}
