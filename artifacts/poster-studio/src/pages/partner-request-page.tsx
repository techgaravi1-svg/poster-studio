import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react';
import { Link } from 'wouter';
import { CheckCircle2, FileText, Loader2, Mail, ShieldCheck, Store, Trash2, Upload } from 'lucide-react';
import { PARTNER_MAILTO_LINK } from '@/components/storefront';
import {
  DOCUMENT_KIND_LABEL,
  SELLER_CATEGORY_GROUPS,
  formatBytes,
  readDocumentFile,
} from '@/lib/seller-categories';
import { PartnerLanding } from '@/pages/partner-landing';
import './seller-portal.css';

// ==============================================================================
// "PARTNER WITH US" REQUEST (/partner)
// Shop owners send their business details and verification documents. The admin
// reviews the request and creates the seller account; nothing is unlocked here.
// ==============================================================================

type DocKind = 'GST_CERTIFICATE' | 'PAN_CARD' | 'OTHER';
interface PendingDoc {
  id: string;
  kind: DocKind;
  fileName: string;
  size: number;
  dataUrl: string;
}

const inputCls =
  'w-full h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10';
const btnPrimary =
  'inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed';
const btnGhost =
  'inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50';

function Field({ label, hint, required, children }: { label: string; hint?: string; required?: boolean; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-700">
      <span>
        {label}
        {required && <span className="text-red-600"> *</span>}
      </span>
      {children}
      {hint && <span className="text-[11px] font-normal text-slate-500">{hint}</span>}
    </label>
  );
}

const emptyForm = {
  ownerName: '',
  email: '',
  phone: '',
  businessName: '',
  addressLine: '',
  city: '',
  state: '',
  pincode: '',
  gstin: '',
  pan: '',
  description: '',
  website: '',
  company: '', // honeypot
};

export function PartnerRequestPage() {
  const [f, setF] = useState(emptyForm);
  const [categories, setCategories] = useState<string[]>([]);
  const [docs, setDocs] = useState<PendingDoc[]>([]);
  const [docKind, setDocKind] = useState<DocKind>('GST_CERTIFICATE');
  const [reading, setReading] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [done, setDone] = useState<{ uploaded: number; failed: string[] } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  // /partner shows the "Why sell on Dungeons" landing page; /partner?apply=1 shows the request form
  const readApply = () => {
    try {
      return new URLSearchParams(window.location.search).get('apply') === '1';
    } catch {
      return false;
    }
  };
  const [showForm, setShowForm] = useState(readApply);

  useEffect(() => {
    document.title = 'Sell on DUNGEONS | Become a Seller & Grow Your Home Decor Business';
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const onPop = () => setShowForm(readApply());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const startSelling = () => {
    try {
      window.history.pushState(null, '', `${window.location.pathname}?apply=1`);
    } catch {
      /* ignore */
    }
    setShowForm(true);
    window.scrollTo(0, 0);
  };

  const set = (k: keyof typeof f) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((p) => ({ ...p, [k]: e.target.value }));

  const pickFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    setError('');
    setReading(true);
    for (const file of files.slice(0, 8 - docs.length)) {
      try {
        const read = await readDocumentFile(file);
        setDocs((prev) => [...prev, { id: `${Date.now()}-${Math.random()}`, kind: docKind, fileName: read.fileName, size: read.size, dataUrl: read.dataUrl }].slice(0, 8));
      } catch (err: any) {
        setError(err?.message || 'Could not read this file.');
      }
    }
    setReading(false);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (categories.length === 0) return setError('Choose at least one category you want to sell in.');
    setBusy(true);
    setProgress('Sending your details…');
    try {
      const res = await fetch('/api/partner-applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...f, categories }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setError(data.error || 'Could not send your request. Please try again.');
        return;
      }
      const failed: string[] = [];
      let uploaded = 0;
      for (let i = 0; i < docs.length; i++) {
        const d = docs[i];
        setProgress(`Uploading documents (${i + 1} of ${docs.length})…`);
        try {
          const up = await fetch(`/api/partner-applications/${encodeURIComponent(data.applicationId)}/documents`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-upload-token': data.uploadToken },
            body: JSON.stringify({ kind: d.kind, fileName: d.fileName, data: d.dataUrl }),
          });
          const upData = await up.json().catch(() => ({}));
          if (up.ok && upData.success) uploaded += 1;
          else failed.push(`${d.fileName}: ${upData.error || 'upload failed'}`);
        } catch {
          failed.push(`${d.fileName}: upload failed`);
        }
      }
      setDone({ uploaded, failed });
      window.scrollTo(0, 0);
    } catch {
      setError('Could not reach the server. Check your connection and try again.');
    } finally {
      setBusy(false);
      setProgress('');
    }
  };

  if (!showForm && !done) return <PartnerLanding onStart={startSelling} />;

  if (done) {
    return (
      <main className="seller-scope bg-[#f8f9fa] px-4 py-14">
        <div className="mx-auto max-w-xl rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-sm md:p-10">
          <CheckCircle2 className="mx-auto text-emerald-600" size={44} />
          <h1 className="mt-4 text-2xl font-black text-slate-900">Request received</h1>
          <p className="mt-2 text-sm text-slate-600">
            Thank you, {f.ownerName.split(' ')[0] || 'partner'}! Our team will review <b>{f.businessName}</b> and your documents. Once approved, we&apos;ll email your seller login details to <b>{f.email}</b>.
          </p>
          {done.uploaded > 0 && <p className="mt-3 text-xs font-semibold text-emerald-700">{done.uploaded} document{done.uploaded === 1 ? '' : 's'} uploaded securely.</p>}
          {done.failed.length > 0 && (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-left text-xs text-amber-900">
              <b>Some documents did not upload:</b>
              <ul className="mt-1 list-disc pl-4">
                {done.failed.map((m) => <li key={m}>{m}</li>)}
              </ul>
              <p className="mt-2">
                Please email them to <a className="font-semibold underline" href={PARTNER_MAILTO_LINK}>dungeons.support@gmail.com</a> with your shop name.
              </p>
            </div>
          )}
          <Link href="/" className={`${btnPrimary} mt-6`}>Back to shop</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="seller-scope bg-[#f8f9fa] pb-16">
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl flex-col gap-3 px-4 py-8 md:py-10">
          <span className="inline-flex w-fit items-center gap-2 rounded-full bg-slate-900 px-3 py-1 text-xs font-bold tracking-wider text-white">
            <Store size={14} /> PARTNER WITH US
          </span>
          <h1 className="text-2xl font-black leading-tight text-slate-900 md:text-3xl">Sell your products on DUNGEONS</h1>
          <p className="max-w-2xl text-sm text-slate-600">
            Tell us about your shop and attach your GST and PAN documents. Our team reviews every request, creates your seller account and emails you the login details. You&apos;ll then get your own seller dashboard and a public store page.
          </p>
          <p className="flex items-center gap-2 text-xs text-slate-500">
            <ShieldCheck size={14} className="text-emerald-600" /> Your documents are stored privately and only seen by the DUNGEONS team.
          </p>
        </div>
      </section>

      <form onSubmit={submit} className="mx-auto mt-6 flex max-w-4xl flex-col gap-6 px-4" noValidate={false}>
        {error && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            {error}
          </div>
        )}

        <div className="rounded-3xl border border-slate-200 bg-white p-5 md:p-7">
          <h2 className="mb-4 text-base font-black text-slate-900">Owner &amp; contact</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Owner's full name" required><input className={inputCls} required minLength={2} maxLength={100} value={f.ownerName} onChange={set('ownerName')} autoComplete="name" /></Field>
            <Field label="Mobile number" required><input className={inputCls} required inputMode="numeric" maxLength={14} value={f.phone} onChange={set('phone')} autoComplete="tel" placeholder="10-digit mobile" /></Field>
            <div className="sm:col-span-2"><Field label="Email address" required hint="Your seller login details will be sent here"><input className={inputCls} type="email" required maxLength={150} value={f.email} onChange={set('email')} autoComplete="email" /></Field></div>
          </div>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-5 md:p-7">
          <h2 className="mb-4 text-base font-black text-slate-900">Shop details</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><Field label="Shop / business name" required><input className={inputCls} required minLength={2} maxLength={100} value={f.businessName} onChange={set('businessName')} autoComplete="organization" /></Field></div>
            <div className="sm:col-span-2"><Field label="Complete shop address" required><input className={inputCls} required minLength={5} maxLength={300} value={f.addressLine} onChange={set('addressLine')} autoComplete="street-address" placeholder="Shop no., building, street, area" /></Field></div>
            <Field label="City" required><input className={inputCls} required maxLength={100} value={f.city} onChange={set('city')} autoComplete="address-level2" /></Field>
            <Field label="State" required><input className={inputCls} required maxLength={100} value={f.state} onChange={set('state')} autoComplete="address-level1" /></Field>
            <Field label="PIN code" required><input className={inputCls} required inputMode="numeric" maxLength={6} value={f.pincode} onChange={set('pincode')} autoComplete="postal-code" /></Field>
            <Field label="Website / Instagram (optional)"><input className={inputCls} maxLength={300} value={f.website} onChange={set('website')} placeholder="https://" /></Field>
            <div className="sm:col-span-2"><Field label="About your products (optional)" hint="What you make or sell, price range, monthly capacity"><textarea className={`${inputCls} h-24 py-2`} maxLength={1500} value={f.description} onChange={set('description')} /></Field></div>
          </div>
          {/* Honeypot, hidden from people */}
          <input type="text" tabIndex={-1} autoComplete="off" value={f.company} onChange={set('company')} aria-hidden="true" style={{ position: 'absolute', left: '-9999px', width: 1, height: 1, opacity: 0 }} />
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-5 md:p-7">
          <h2 className="text-base font-black text-slate-900">What do you want to sell? <span className="text-red-600">*</span></h2>
          <p className="mb-4 mt-1 text-xs text-slate-500">Choose every category that fits. The DUNGEONS team confirms which ones you can sell in.</p>
          <div className="flex flex-col gap-4">
            {(() => {
              // One "Posters" option (covers every poster theme) + each wall art / home decor category
              const posterSlugs = SELLER_CATEGORY_GROUPS.find((g) => g.label === 'Posters')?.items.map((c) => c.slug) || [];
              const decor = SELLER_CATEGORY_GROUPS.filter((g) => g.label !== 'Posters').flatMap((g) => g.items);
              const options = [{ key: 'posters', name: 'Posters', slugs: posterSlugs }, ...decor.map((c) => ({ key: c.slug, name: c.name, slugs: [c.slug] }))];
              return (
                <div>
                  <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">Product Category</div>
                  <div className="flex flex-wrap gap-2">
                    {options.map((o) => {
                      const on = o.slugs.length > 0 && o.slugs.every((sl) => categories.includes(sl));
                      return (
                        <button
                          key={o.key}
                          type="button"
                          aria-pressed={on}
                          onClick={() =>
                            setCategories((prev) => (on ? prev.filter((x) => !o.slugs.includes(x)) : Array.from(new Set([...prev, ...o.slugs]))))
                          }
                          className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${on ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300 bg-white text-slate-700 hover:border-slate-500'}`}
                        >
                          {o.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-5 md:p-7">
          <h2 className="text-base font-black text-slate-900">Tax &amp; verification documents</h2>
          <p className="mb-4 mt-1 text-xs text-slate-500">GST is needed if your business is GST-registered. PAN is needed for every seller.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="GST registration number (if applicable)"><input className={`${inputCls} uppercase`} maxLength={15} value={f.gstin} onChange={set('gstin')} placeholder="22AAAAA0000A1Z5" /></Field>
            <Field label="PAN number"><input className={`${inputCls} uppercase`} maxLength={10} value={f.pan} onChange={set('pan')} placeholder="ABCDE1234F" /></Field>
          </div>

          <div className="mt-5 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <Field label="Document type">
                <select className={inputCls} value={docKind} onChange={(e) => setDocKind(e.target.value as DocKind)}>
                  <option value="GST_CERTIFICATE">GST certificate / registration proof</option>
                  <option value="PAN_CARD">PAN card</option>
                  <option value="OTHER">Other business document</option>
                </select>
              </Field>
              <button type="button" className={btnGhost} disabled={reading || docs.length >= 8} onClick={() => fileRef.current?.click()}>
                {reading ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />} Attach file
              </button>
              <input ref={fileRef} type="file" accept="application/pdf,image/png,image/jpeg,image/webp" multiple hidden onChange={pickFiles} />
            </div>
            <p className="mt-2 text-[11px] text-slate-500">PDF, JPG, PNG or WEBP. Photos are compressed automatically; PDFs must be under 2.5MB. Up to 8 files.</p>
            {docs.length > 0 && (
              <ul className="mt-3 flex flex-col gap-2">
                {docs.map((d) => (
                  <li key={d.id} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2">
                    <FileText size={16} className="shrink-0 text-slate-500" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-slate-800">{d.fileName}</div>
                      <div className="text-[11px] text-slate-500">{DOCUMENT_KIND_LABEL[d.kind]} · {formatBytes(d.size)}</div>
                    </div>
                    <button type="button" aria-label={`Remove ${d.fileName}`} className="rounded-lg p-1.5 text-red-600 hover:bg-red-50" onClick={() => setDocs((prev) => prev.filter((x) => x.id !== d.id))}>
                      <Trash2 size={15} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <button type="submit" className={`${btnPrimary} w-full sm:w-auto`} disabled={busy || reading}>
            {busy && <Loader2 size={16} className="animate-spin" />} {busy ? progress || 'Sending…' : 'Send partnership request'}
          </button>
          <a href={PARTNER_MAILTO_LINK} className="inline-flex items-center justify-center gap-2 text-sm font-semibold text-slate-600 underline-offset-2 hover:underline">
            <Mail size={15} /> Prefer email? Send your details to us
          </a>
        </div>
        <p className="text-xs text-slate-500">
          Already a seller? <Link href="/seller" className="font-semibold text-slate-800 underline">Sign in to Seller Hub</Link>
        </p>
      </form>
    </main>
  );
}
