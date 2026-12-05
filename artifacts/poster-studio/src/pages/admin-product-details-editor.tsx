import { ArrowDown, ArrowUp, Plus, RotateCcw, Trash2 } from 'lucide-react';
import type { DetailItem, DetailSectionKey, ProductDetails } from '@/lib/product-details';

// Admin editor for the product page info sections. Each section is a list of
// points (heading + text). An empty section is hidden on the product page.

interface Props {
  value: ProductDetails;
  onChange: (next: ProductDetails) => void;
  onResetToStandard: () => void;
  loading?: boolean;
  featuresLabel: string;
}

const MAX_ITEMS = 15;

export function AdminProductDetailsEditor({ value, onChange, onResetToStandard, loading, featuresLabel }: Props) {
  const sections: Array<{ key: DetailSectionKey; label: string; hint: string }> = [
    { key: 'features', label: featuresLabel, hint: 'Shown under the product description.' },
    { key: 'shipping', label: 'Shipping & Delivery', hint: 'Dispatch and delivery times for this product.' },
  ];

  const update = (key: DetailSectionKey, items: DetailItem[]) => onChange({ ...value, [key]: items });

  return (
    <div style={{ background: '#0b1120', border: '1px solid #1e293b', borderRadius: '12px', padding: '14px', marginTop: '10px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '6px' }}>
        <label className="admin-input-label" style={{ margin: 0, color: '#38bdf8', fontWeight: 800 }}>
          📝 Product Page Information
        </label>
        <button
          type="button"
          onClick={onResetToStandard}
          disabled={loading}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', background: 'none', border: '1px solid #1e2638', color: '#94a3b8', borderRadius: '8px', padding: '5px 9px', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}
          title="Replace all three sections with the standard text"
        >
          <RotateCcw size={12} /> Use standard text
        </button>
      </div>
      <p style={{ fontSize: '11px', color: '#64748b', margin: '0 0 12px' }}>
        {loading ? 'Loading saved information…' : 'Write what appears on this product’s page. Remove every point in a section to hide that section. The product description is the Description field above; Important Notes show the same replacement policy on every product.'}
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', opacity: loading ? 0.5 : 1, pointerEvents: loading ? 'none' : 'auto' }}>
        {sections.map(({ key, label, hint }) => {
          const items = value[key] || [];
          return (
            <div key={key} style={{ background: '#0e1628', border: '1px solid #1e2638', borderRadius: '10px', padding: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px', flexWrap: 'wrap', marginBottom: '8px' }}>
                <span style={{ fontSize: '12px', fontWeight: 800, color: '#e2e8f0', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{label}</span>
                <span style={{ fontSize: '10.5px', color: '#64748b' }}>{items.length === 0 ? 'Hidden on product page' : hint}</span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {items.map((item, idx) => (
                  <div key={idx} style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                    <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <input
                        type="text"
                        value={item.title}
                        maxLength={120}
                        placeholder="Heading, e.g. Premium Matte Finish"
                        onChange={(e) => update(key, items.map((it, i) => (i === idx ? { ...it, title: e.target.value } : it)))}
                        className="admin-input-field"
                        style={{ height: '36px', fontWeight: 700 }}
                      />
                      <textarea
                        value={item.text}
                        maxLength={1500}
                        rows={2}
                        placeholder="Details shown under the heading"
                        onChange={(e) => update(key, items.map((it, i) => (i === idx ? { ...it, text: e.target.value } : it)))}
                        className="admin-input-field"
                        style={{ minHeight: '56px', resize: 'vertical', paddingTop: '8px' }}
                      />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <button
                        type="button"
                        aria-label="Move up"
                        disabled={idx === 0}
                        onClick={() => { const next = [...items]; [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]]; update(key, next); }}
                        style={iconBtnStyle(idx === 0)}
                      >
                        <ArrowUp size={13} />
                      </button>
                      <button
                        type="button"
                        aria-label="Move down"
                        disabled={idx === items.length - 1}
                        onClick={() => { const next = [...items]; [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]]; update(key, next); }}
                        style={iconBtnStyle(idx === items.length - 1)}
                      >
                        <ArrowDown size={13} />
                      </button>
                      <button
                        type="button"
                        aria-label="Remove point"
                        onClick={() => update(key, items.filter((_, i) => i !== idx))}
                        style={{ ...iconBtnStyle(false), color: '#fca5a5', borderColor: 'rgba(239,68,68,0.35)', background: 'rgba(239,68,68,0.1)' }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                disabled={items.length >= MAX_ITEMS}
                onClick={() => update(key, [...items, { title: '', text: '' }])}
                style={{ marginTop: '8px', display: 'inline-flex', alignItems: 'center', gap: '5px', background: 'rgba(56,189,248,0.1)', border: '1px solid rgba(56,189,248,0.35)', color: '#38bdf8', borderRadius: '8px', padding: '6px 10px', fontSize: '11px', fontWeight: 800, cursor: items.length >= MAX_ITEMS ? 'not-allowed' : 'pointer', opacity: items.length >= MAX_ITEMS ? 0.5 : 1 }}
              >
                <Plus size={12} /> Add point
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function iconBtnStyle(disabled: boolean): React.CSSProperties {
  return {
    width: '30px',
    height: '30px',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: '8px',
    border: '1px solid #1e2638',
    background: '#0f172a',
    color: '#94a3b8',
    cursor: disabled ? 'not-allowed' : 'pointer',
    opacity: disabled ? 0.35 : 1,
  };
}
