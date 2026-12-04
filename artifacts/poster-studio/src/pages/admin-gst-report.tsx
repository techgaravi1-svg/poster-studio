import { useState } from 'react';
import { Download, FileSpreadsheet, Loader2 } from 'lucide-react';

// ==============================================================================
// ADMIN: download the Marketplace GST Tracker (Excel) built from live paid orders.
// ==============================================================================

type AuthFetch = (url: string, options?: RequestInit) => Promise<Response>;

const PREFS_KEY = 'dungeons_gst_report_prefs_v1';
const STATES = [
  'Andaman & Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh',
  'Dadra & Nagar Haveli and Daman & Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu & Kashmir', 'Jharkhand',
  'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland',
  'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
];

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function loadPrefs() {
  try {
    return JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') as Record<string, string>;
  } catch {
    return {};
  }
}

const label: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '11px', fontWeight: 700, color: '#94a3b8' };
const field: React.CSSProperties = { height: '38px', fontSize: '13px' };
const chip: React.CSSProperties = { padding: '6px 10px', fontSize: '11px' };

export function AdminGstReportCard({ authFetch, showToast }: { authFetch: AuthFetch; showToast: (m: string) => void }) {
  const now = new Date();
  const prefs = loadPrefs();
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(ymd(new Date(now.getFullYear(), now.getMonth(), 1)));
  const [to, setTo] = useState(ymd(now));
  const [gstin, setGstin] = useState(prefs.gstin || '');
  const [state, setState] = useState(prefs.state || 'Gujarat');
  const [rate, setRate] = useState(prefs.rate || '18');
  const [basis, setBasis] = useState<'taxable' | 'invoice'>((prefs.basis as 'taxable' | 'invoice') || 'taxable');
  const [scope, setScope] = useState<'all' | 'marketplace'>('all');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const setRange = (kind: 'this' | 'last' | 'fy') => {
    const d = new Date();
    if (kind === 'this') {
      setFrom(ymd(new Date(d.getFullYear(), d.getMonth(), 1)));
      setTo(ymd(d));
    } else if (kind === 'last') {
      setFrom(ymd(new Date(d.getFullYear(), d.getMonth() - 1, 1)));
      setTo(ymd(new Date(d.getFullYear(), d.getMonth(), 0)));
    } else {
      const fyStartYear = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
      setFrom(`${fyStartYear}-04-01`);
      setTo(ymd(d));
    }
  };

  const download = async () => {
    setError('');
    const cleanGstin = gstin.trim().toUpperCase();
    if (cleanGstin && !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(cleanGstin)) return setError('That GSTIN does not look right (15 characters, e.g. 24ABCDE1234F1Z5).');
    if (to < from) return setError('The end date must be on or after the start date.');
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify({ gstin: cleanGstin, state, rate, basis }));
    } catch {
      /* ignore */
    }
    setBusy(true);
    try {
      const qs = new URLSearchParams({ from, to, gstRate: rate || '18', commissionBasis: basis, scope, storeState: state });
      if (cleanGstin) qs.set('storeGstin', cleanGstin);
      const res = await authFetch(`/api/admin/reports/gst-tracker?${qs.toString()}`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError((data as any).error || `Could not build the report (Error ${res.status}).`);
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `DUNGEONS_GST_Tracker_${from}_to_${to}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      showToast('GST report downloaded.');
    } catch (err: any) {
      if (err?.message !== 'Unauthorized') setError('Could not download the report. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="admin-panel-card" style={{ padding: '14px 16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
          <div style={{ width: '40px', height: '40px', flexShrink: 0, borderRadius: '10px', background: 'rgba(16,185,129,0.14)', color: '#34d399', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <FileSpreadsheet size={20} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="admin-panel-title" style={{ fontSize: '14px' }}>GST Report (Excel)</div>
            <div className="admin-panel-desc">Marketplace GST tracker from live paid orders: Orders, Vendors, Settings and GSTR-8 summary.</div>
          </div>
        </div>
        <button type="button" className="admin-btn-secondary" onClick={() => setOpen((v) => !v)} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <Download size={14} /> {open ? 'Hide' : 'Download report'}
        </button>
      </div>

      {open && (
        <div style={{ marginTop: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            <button type="button" className="admin-btn-secondary" style={chip} onClick={() => setRange('this')}>This month</button>
            <button type="button" className="admin-btn-secondary" style={chip} onClick={() => setRange('last')}>Last month</button>
            <button type="button" className="admin-btn-secondary" style={chip} onClick={() => setRange('fy')}>This financial year</button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px' }}>
            <label style={label}>From<input type="date" className="admin-input-field" style={field} value={from} max={to} onChange={(e) => setFrom(e.target.value)} /></label>
            <label style={label}>To<input type="date" className="admin-input-field" style={field} value={to} min={from} onChange={(e) => setTo(e.target.value)} /></label>
            <label style={label}>
              Your store GSTIN (optional)
              <input className="admin-input-field" style={{ ...field, textTransform: 'uppercase' }} maxLength={15} placeholder="e.g. 24ABCDE1234F1Z5" value={gstin} onChange={(e) => setGstin(e.target.value)} />
            </label>
            <label style={label}>
              Your store state {gstin.trim().length >= 2 ? '(taken from GSTIN)' : ''}
              <select className="admin-input-field" style={field} value={state} onChange={(e) => setState(e.target.value)} disabled={gstin.trim().length >= 2}>
                {STATES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
            <label style={label}>
              GST rate on products (%)
              <input type="number" min={0} max={28} step={0.5} className="admin-input-field" style={field} value={rate} onChange={(e) => setRate(e.target.value)} />
            </label>
            <label style={label}>
              Commission charged on
              <select className="admin-input-field" style={field} value={basis} onChange={(e) => setBasis(e.target.value as 'taxable' | 'invoice')}>
                <option value="taxable">Taxable value (excl. GST)</option>
                <option value="invoice">Invoice value (incl. GST)</option>
              </select>
            </label>
            <label style={label}>
              Include
              <select className="admin-input-field" style={field} value={scope} onChange={(e) => setScope(e.target.value as 'all' | 'marketplace')}>
                <option value="all">All orders (own products + sellers)</option>
                <option value="marketplace">Marketplace sellers only</option>
              </select>
            </label>
          </div>
          <p className="admin-panel-desc" style={{ margin: 0 }}>
            Only paid orders are included (refunded and cancelled lines are left out). Each product type starts at this GST rate; you can change rates and HSN codes per type in the Settings tab of the file and everything recalculates.
          </p>
          {error && <div style={{ color: '#fca5a5', fontSize: '12.5px' }}>{error}</div>}
          <div>
            <button
              type="button"
              className="admin-btn-secondary"
              disabled={busy}
              onClick={download}
              style={{ background: 'rgba(16,185,129,0.15)', borderColor: 'rgba(16,185,129,0.4)', color: '#6ee7b7', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              {busy ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />} {busy ? 'Building report…' : 'Download Excel'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
