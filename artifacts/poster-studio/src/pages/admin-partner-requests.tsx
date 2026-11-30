import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, UserPlus } from 'lucide-react';
import { sellerCategoryName } from '@/lib/seller-categories';
import { DocumentList, type SellerDocumentMeta, type SellerFormValues } from '@/pages/admin-seller-form';

// ==============================================================================
// ADMIN: "Partner With Us" requests. Review details + documents, keep notes,
// then create the seller account from the request (details are prefilled).
// ==============================================================================

type AuthFetch = (url: string, options?: RequestInit) => Promise<Response>;
type ReqStatus = 'NEW' | 'REVIEWING' | 'APPROVED' | 'REJECTED';

export interface PartnerRequest {
  id: string;
  status: ReqStatus;
  ownerName: string;
  email: string;
  phone: string;
  businessName: string;
  addressLine: string;
  city: string;
  state: string;
  pincode: string;
  gstin?: string | null;
  pan?: string | null;
  categories: string[];
  description?: string | null;
  website?: string | null;
  adminNote?: string | null;
  sellerId?: string | null;
  createdAt: string;
  documents: SellerDocumentMeta[];
}

const STATUS_STYLE: Record<ReqStatus, React.CSSProperties> = {
  NEW: { background: 'rgba(56,189,248,0.15)', color: '#7dd3fc' },
  REVIEWING: { background: 'rgba(251,191,36,0.15)', color: '#fcd34d' },
  APPROVED: { background: 'rgba(16,185,129,0.15)', color: '#6ee7b7' },
  REJECTED: { background: 'rgba(239,68,68,0.15)', color: '#fca5a5' },
};
const STATUS_LABEL: Record<ReqStatus, string> = { NEW: 'New', REVIEWING: 'Reviewing', APPROVED: 'Seller created', REJECTED: 'Declined' };

async function readJson(res: Response) {
  const type = res.headers.get('content-type') || '';
  return type.includes('application/json') ? res.json() : {};
}

export function requestToSellerValues(r: PartnerRequest): Partial<SellerFormValues> {
  return {
    email: r.email,
    ownerName: r.ownerName,
    businessName: r.businessName,
    phone: r.phone,
    addressLine: r.addressLine,
    city: r.city,
    state: r.state,
    pincode: r.pincode,
    gstin: r.gstin || '',
    pan: r.pan || '',
    description: r.description || '',
    categories: r.categories,
  };
}

export function AdminPartnerRequests({
  authFetch,
  showToast,
  onCreateSeller,
  refreshKey,
}: {
  authFetch: AuthFetch;
  showToast: (m: string) => void;
  onCreateSeller: (r: PartnerRequest) => void;
  refreshKey: number;
}) {
  const [filter, setFilter] = useState<'ALL' | ReqStatus>('NEW');
  const [items, setItems] = useState<PartnerRequest[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await authFetch(`/api/admin/seller-applications${filter === 'ALL' ? '' : `?status=${filter}`}`);
      const data: any = await readJson(res);
      if (res.ok && data.success) {
        setItems(data.applications || []);
        setCounts(data.counts || {});
      } else setError(data.error || 'Could not load partner requests.');
    } catch {
      /* authFetch handles 401 */
    } finally {
      setLoading(false);
    }
  }, [authFetch, filter]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const update = async (r: PartnerRequest, status: ReqStatus) => {
    try {
      const res = await authFetch(`/api/admin/seller-applications/${encodeURIComponent(r.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, adminNote: notes[r.id] ?? r.adminNote ?? '' }),
      });
      const data: any = await readJson(res);
      if (res.ok && data.success) {
        showToast(`Request from ${r.businessName} marked ${STATUS_LABEL[status].toLowerCase()}.`);
        load();
      } else showToast(data.error || 'Could not update the request.');
    } catch {
      /* handled */
    }
  };

  return (
    <div className="admin-panel-card">
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '14px', alignItems: 'center' }}>
        {(['NEW', 'REVIEWING', 'APPROVED', 'REJECTED', 'ALL'] as const).map((st) => (
          <button
            key={st}
            type="button"
            className="admin-btn-secondary"
            onClick={() => setFilter(st)}
            style={filter === st ? { borderColor: '#38bdf8', color: '#e0f2fe' } : undefined}
          >
            {st === 'ALL' ? 'All' : STATUS_LABEL[st]}
            {st !== 'ALL' && counts[st] ? ` (${counts[st]})` : ''}
          </button>
        ))}
        <button type="button" className="admin-btn-secondary" style={{ marginLeft: 'auto' }} onClick={load} aria-label="Refresh">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {error && <p style={{ color: '#fca5a5', fontSize: '13px' }}>{error}</p>}
      {!loading && !error && items.length === 0 && (
        <p style={{ textAlign: 'center', color: '#64748b', padding: '28px', fontSize: '13px' }}>
          No requests here. Shop owners apply from the “Partner With Us” page (/partner).
        </p>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {items.map((r) => {
          const open = openId === r.id;
          return (
            <div key={r.id} style={{ border: '1px solid #1e2638', borderRadius: '14px', background: '#0a1020', overflow: 'hidden' }}>
              <button
                type="button"
                onClick={() => setOpenId(open ? null : r.id)}
                style={{ width: '100%', textAlign: 'left', background: 'none', border: 'none', padding: '12px 14px', cursor: 'pointer', display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}
              >
                <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                  <div style={{ fontWeight: 800, color: '#fff', fontSize: '13.5px' }}>{r.businessName}</div>
                  <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                    {r.ownerName} · {r.city}, {r.state} · {new Date(r.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </div>
                </div>
                <span style={{ fontSize: '11px', color: '#94a3b8' }}>{r.documents.length} doc{r.documents.length === 1 ? '' : 's'}</span>
                <span style={{ ...STATUS_STYLE[r.status], fontSize: '11px', fontWeight: 800, padding: '3px 9px', borderRadius: '999px' }}>{STATUS_LABEL[r.status] || r.status}</span>
              </button>

              {open && (
                <div style={{ padding: '0 14px 14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px', fontSize: '12px', color: '#cbd5e1' }}>
                    <Info label="Email" value={r.email} />
                    <Info label="Mobile" value={r.phone} />
                    <Info label="Shop address" value={[r.addressLine, r.city, r.state, r.pincode].filter(Boolean).join(', ')} />
                    <Info label="GST number" value={r.gstin || 'Not provided'} />
                    <Info label="PAN" value={r.pan || 'Not provided'} />
                    <Info label="Website / social" value={r.website || '—'} />
                    <Info label="Wants to sell" value={r.categories.map(sellerCategoryName).join(', ') || '—'} />
                  </div>
                  {r.description && <p style={{ fontSize: '12px', color: '#94a3b8', margin: 0, whiteSpace: 'pre-wrap' }}>{r.description}</p>}
                  <div>
                    <div className="admin-input-label" style={{ marginBottom: '6px' }}>Documents</div>
                    <DocumentList authFetch={authFetch} documents={r.documents} showToast={showToast} />
                  </div>
                  <label className="admin-input-label" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    Internal note (not shown to the applicant)
                    <textarea
                      className="admin-input-field"
                      style={{ height: '56px', padding: '10px', fontSize: '12px' }}
                      value={notes[r.id] ?? r.adminNote ?? ''}
                      onChange={(e) => setNotes((p) => ({ ...p, [r.id]: e.target.value }))}
                      maxLength={1000}
                    />
                  </label>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {r.status !== 'APPROVED' && (
                      <button
                        type="button"
                        className="admin-btn-secondary"
                        style={{ background: 'rgba(16,185,129,0.15)', borderColor: 'rgba(16,185,129,0.4)', color: '#6ee7b7', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                        onClick={() => onCreateSeller(r)}
                      >
                        <UserPlus size={13} /> Create seller account from this request
                      </button>
                    )}
                    {r.status === 'NEW' && <button type="button" className="admin-btn-secondary" onClick={() => update(r, 'REVIEWING')}>Mark reviewing</button>}
                    {r.status !== 'REJECTED' && r.status !== 'APPROVED' && (
                      <button type="button" className="admin-btn-secondary" style={{ background: 'rgba(239,68,68,0.12)', borderColor: 'rgba(239,68,68,0.35)', color: '#fca5a5' }} onClick={() => update(r, 'REJECTED')}>
                        Decline
                      </button>
                    )}
                    {(r.status === 'REJECTED' || r.status === 'REVIEWING') && <button type="button" className="admin-btn-secondary" onClick={() => update(r, r.status === 'REJECTED' ? 'REVIEWING' : 'NEW')}>Move back</button>}
                    <button type="button" className="admin-btn-secondary" onClick={() => update(r, r.status)}>Save note</button>
                    <a className="admin-btn-secondary" style={{ textDecoration: 'none' }} href={`mailto:${encodeURIComponent(r.email)}?subject=${encodeURIComponent('Your DUNGEONS partner request')}`}>Email applicant</a>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ background: '#080c16', border: '1px solid #1e2638', borderRadius: '10px', padding: '8px 10px' }}>
      <div style={{ fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.06em', color: '#64748b', fontWeight: 700 }}>{label}</div>
      <div style={{ marginTop: '2px', wordBreak: 'break-word' }}>{value}</div>
    </div>
  );
}
