import { Router, type Request, type Response } from 'express';
import ExcelJS from 'exceljs';
import { prisma } from '@workspace/db';
import { z } from 'zod';
import { requireAdminAuth, requireSellerAuth, type SellerSessionPayload } from '../middlewares/security';
import { clientIp } from '../lib/auth';
import { logger } from '../lib/logger';
import { isPosterCategory } from '../lib/pricing';

// ==============================================================================
// MARKETPLACE GST TRACKER (Excel) built from live orders.
// Same layout as the GST tracker template: Read Me, Orders, Vendors, Settings,
// GSTR-8 Summary. Every calculated cell keeps its Excel formula (so changing a
// rate in Settings recalculates) AND its calculated value (so numbers show even
// in viewers that don't run formulas).
// ==============================================================================

const router: Router = Router();

const BLUE = 'FF1F4E78';
const GREY_HEAD = 'FF595959';
const INPUT_FILL = 'FFFFF2CC';
const CALC_FILL = 'FFF2F2F2';
const TOTAL_FILL = 'FFD9E1F2';
const MONEY = '#,##0.00';
const DATE = 'dd-mmm-yyyy';
const OWN = 'DUNGEONS (Own)';

const STATES: Array<[string, string]> = [
  ['01', 'Jammu & Kashmir'], ['02', 'Himachal Pradesh'], ['03', 'Punjab'], ['04', 'Chandigarh'], ['05', 'Uttarakhand'],
  ['06', 'Haryana'], ['07', 'Delhi'], ['08', 'Rajasthan'], ['09', 'Uttar Pradesh'], ['10', 'Bihar'], ['11', 'Sikkim'],
  ['12', 'Arunachal Pradesh'], ['13', 'Nagaland'], ['14', 'Manipur'], ['15', 'Mizoram'], ['16', 'Tripura'], ['17', 'Meghalaya'],
  ['18', 'Assam'], ['19', 'West Bengal'], ['20', 'Jharkhand'], ['21', 'Odisha'], ['22', 'Chhattisgarh'], ['23', 'Madhya Pradesh'],
  ['24', 'Gujarat'], ['26', 'Dadra & Nagar Haveli and Daman & Diu'], ['27', 'Maharashtra'], ['29', 'Karnataka'], ['30', 'Goa'],
  ['31', 'Lakshadweep'], ['32', 'Kerala'], ['33', 'Tamil Nadu'], ['34', 'Puducherry'], ['35', 'Andaman & Nicobar Islands'],
  ['36', 'Telangana'], ['37', 'Andhra Pradesh'], ['38', 'Ladakh'], ['97', 'Other Territory'],
];
const STATE_BY_CODE = new Map(STATES);

/** Common spellings / abbreviations -> the state names used in the sheet. */
const STATE_ALIASES: Record<string, string> = {
  jk: 'Jammu & Kashmir', 'jammu and kashmir': 'Jammu & Kashmir', hp: 'Himachal Pradesh', pb: 'Punjab', ch: 'Chandigarh',
  uk: 'Uttarakhand', ut: 'Uttarakhand', uttaranchal: 'Uttarakhand', hr: 'Haryana', dl: 'Delhi', 'new delhi': 'Delhi', 'nct of delhi': 'Delhi',
  rj: 'Rajasthan', up: 'Uttar Pradesh', br: 'Bihar', sk: 'Sikkim', ar: 'Arunachal Pradesh', nl: 'Nagaland', mn: 'Manipur',
  mz: 'Mizoram', tr: 'Tripura', ml: 'Meghalaya', as: 'Assam', wb: 'West Bengal', jh: 'Jharkhand', od: 'Odisha', or: 'Odisha', orissa: 'Odisha',
  cg: 'Chhattisgarh', ct: 'Chhattisgarh', mp: 'Madhya Pradesh', gj: 'Gujarat', dnh: 'Dadra & Nagar Haveli and Daman & Diu',
  dd: 'Dadra & Nagar Haveli and Daman & Diu', 'daman and diu': 'Dadra & Nagar Haveli and Daman & Diu',
  'dadra and nagar haveli': 'Dadra & Nagar Haveli and Daman & Diu', mh: 'Maharashtra', ka: 'Karnataka', ga: 'Goa', ld: 'Lakshadweep',
  kl: 'Kerala', tn: 'Tamil Nadu', py: 'Puducherry', pondicherry: 'Puducherry', an: 'Andaman & Nicobar Islands',
  'andaman and nicobar': 'Andaman & Nicobar Islands', 'andaman and nicobar islands': 'Andaman & Nicobar Islands', ts: 'Telangana',
  tg: 'Telangana', ap: 'Andhra Pradesh', la: 'Ladakh',
};

export function normalizeState(raw: unknown): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  const key = s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (STATE_ALIASES[key]) return STATE_ALIASES[key];
  const exact = STATES.find(([, name]) => name.toLowerCase().replace(/&/g, 'and') === key);
  return exact ? exact[1] : s;
}

const stateFromGstin = (gstin?: string | null) => (gstin && gstin.length >= 2 ? STATE_BY_CODE.get(gstin.slice(0, 2)) || '' : '');

/** Product types (Settings table). HSN / SAC codes are starting points: confirm with your CA. */
const PRODUCT_TYPES: Array<{ type: string; hsn: string }> = [
  { type: 'Posters', hsn: '4911' },
  { type: 'Wall Art', hsn: '4911' },
  { type: 'Custom Prints', hsn: '4911' },
  { type: 'Custom Flags', hsn: '6307' },
  { type: 'Custom Pillow Covers', hsn: '6304' },
  { type: 'Custom Bedsheets', hsn: '6302' },
  { type: 'Mirrors', hsn: '7009' },
  { type: 'Bean Bags', hsn: '9401' },
  { type: 'Wall Mounts', hsn: '9403' },
  { type: 'Flags', hsn: '6307' },
  { type: 'Rugs & Carpets', hsn: '5703' },
  { type: 'Couches', hsn: '9401' },
  { type: 'Tables & Chairs', hsn: '9403' },
  { type: 'Curtains', hsn: '6303' },
  { type: 'Other Products', hsn: '' },
  { type: 'Platform Fee', hsn: '9985' },
  { type: 'Shipping Charges', hsn: '9965' },
];
const CATEGORY_TYPE: Record<string, string> = {
  'wall-art': 'Wall Art', mirrors: 'Mirrors', 'bean-bags': 'Bean Bags', 'wall-mounts': 'Wall Mounts', flags: 'Flags',
  'rugs-carpets': 'Rugs & Carpets', couches: 'Couches', 'tables-chairs': 'Tables & Chairs', curtains: 'Curtains',
};

function productTypeFor(category: string | null | undefined, isCustom: boolean, productId?: string | null): string {
  if (productId === 'custom-flag') return 'Custom Flags';
  if (productId === 'custom-pillow-case') return 'Custom Pillow Covers';
  if (productId === 'custom-bedsheet') return 'Custom Bedsheets';
  if (isCustom) return 'Custom Prints';
  const slug = String(category || '').toLowerCase().trim().replace(/[\s_]+/g, '-');
  if (CATEGORY_TYPE[slug]) return CATEGORY_TYPE[slug];
  if (!slug) return 'Other Products';
  return isPosterCategory(slug) ? 'Posters' : 'Other Products';
}

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const maskAccount = (v?: string | null) => (v ? `XXXX${v.slice(-4)}` : '');

const QuerySchema = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  storeGstin: z.string().trim().toUpperCase().regex(/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/).optional().or(z.literal('')),
  storeState: z.string().trim().max(60).optional(),
  gstRate: z.coerce.number().min(0).max(28).default(18),
  commissionBasis: z.enum(['taxable', 'invoice']).default('taxable'),
  scope: z.enum(['all', 'marketplace']).default('all'),
});

const IST_MS = 5.5 * 60 * 60 * 1000;
/** Start of the given IST day as a real instant. */
const istDayStart = (ymd: string) => new Date(Date.parse(`${ymd}T00:00:00Z`) - IST_MS);
/** A date cell showing the IST calendar day (Excel dates have no timezone). */
const istDateCell = (d: Date) => {
  const shifted = new Date(d.getTime() + IST_MS);
  return new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()));
};
const ymdCell = (ymd: string) => new Date(`${ymd}T00:00:00Z`);

interface VendorRow {
  name: string;
  gstin: string;
  pan: string;
  state: string;
  address: string;
  cityPin: string;
  contact: string;
  bank: string;
  tds: 'Yes' | 'No';
  onboarded: Date | null;
  commission: number;
}

interface OrderRow {
  orderNo: string;
  date: Date;
  vendor: string;
  buyerState: string;
  product: string;
  type: string;
  qty: number;
  price: number;
  commissionRate: number | null;
}

router.get('/admin/reports/gst-tracker', requireAdminAuth, async (req: Request, res: Response) => {
  const parsed = QuerySchema.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ success: false, error: 'Choose a valid date range (and a valid GSTIN if you entered one).' });
  const q = parsed.data;
  const start = istDayStart(q.from);
  const end = new Date(istDayStart(q.to).getTime() + 24 * 60 * 60 * 1000);
  if (end <= start) return res.status(400).json({ success: false, error: 'The end date must be on or after the start date.' });
  if (end.getTime() - start.getTime() > 400 * 24 * 60 * 60 * 1000) return res.status(400).json({ success: false, error: 'Please choose a period of up to 12 months.' });

  try {
    const orders = await prisma.order.findMany({
      where: { paymentStatus: 'PAID', createdAt: { gte: start, lt: end } },
      orderBy: { createdAt: 'asc' },
      include: { items: { include: { seller: true } } },
    });

    const productIds = Array.from(new Set(orders.flatMap((o) => o.items.map((i) => i.productId)).filter((v): v is string => Boolean(v))));
    const products = productIds.length
      ? await prisma.product.findMany({ where: { id: { in: productIds } }, select: { id: true, category: true } })
      : [];
    const categoryById = new Map(products.map((p) => [p.id, p.category]));

    // In-house seller accounts are the store itself
    let inHouse = new Set<string>();
    try {
      inHouse = new Set((await prisma.sellerProfile.findMany({ where: { inHouse: true }, select: { sellerId: true } })).map((p) => p.sellerId));
    } catch {
      /* table not created yet */
    }

    const sellers = await prisma.seller.findMany({ where: { status: { not: 'REJECTED' } }, orderBy: { createdAt: 'asc' } });
    const storeState = stateFromGstin(q.storeGstin) || normalizeState(q.storeState) || 'Gujarat';

    // ---------- vendor master ----------
    const vendors: VendorRow[] = [];
    if (q.scope === 'all') {
      vendors.push({
        name: OWN, gstin: q.storeGstin || '', pan: q.storeGstin ? q.storeGstin.slice(2, 12) : '', state: storeState,
        address: '', cityPin: '', contact: 'dungeons.support@gmail.com', bank: '', tds: 'No', onboarded: null, commission: 0,
      });
    }
    const vendorNameById = new Map<string, string>();
    const usedNames = new Set(vendors.map((v) => v.name));
    for (const s of sellers) {
      if (inHouse.has(s.id)) {
        vendorNameById.set(s.id, OWN);
        continue;
      }
      let name = s.businessName.trim() || 'Seller';
      if (usedNames.has(name)) name = `${name} (${s.storeSlug})`;
      usedNames.add(name);
      vendorNameById.set(s.id, name);
      vendors.push({
        name,
        gstin: s.gstin || '',
        pan: s.pan || (s.gstin ? s.gstin.slice(2, 12) : ''),
        state: stateFromGstin(s.gstin) || normalizeState(s.state),
        address: s.addressLine || '',
        cityPin: [s.city, s.pincode].filter(Boolean).join(' '),
        contact: [s.phone, s.email].filter(Boolean).join(' / '),
        bank: [maskAccount(s.bankAccountNumber), s.bankIfsc].filter(Boolean).join(' / ') || s.upiId || '',
        tds: 'Yes',
        onboarded: s.approvedAt || s.createdAt,
        commission: (s.commissionRate ?? 15) / 100,
      });
    }

    // ---------- order lines (coupon discount shared across lines; fees as their own rows) ----------
    const rows: OrderRow[] = [];
    for (const o of orders) {
      const addr = (o.shippingAddress || {}) as Record<string, unknown>;
      const buyerState = normalizeState(addr.state);
      const items = o.items.filter((i) => i.fulfillmentStatus !== 'CANCELLED');
      const gross = items.reduce((s, i) => s + i.price * i.quantity, 0);
      let discountLeft = Math.min(o.discount || 0, gross);
      items.forEach((i, idx) => {
        const lineGross = i.price * i.quantity;
        const share = idx === items.length - 1 ? discountLeft : r2(gross > 0 ? ((o.discount || 0) * lineGross) / gross : 0);
        discountLeft = r2(discountLeft - share);
        const vendor = i.sellerId ? vendorNameById.get(i.sellerId) || i.seller?.businessName || 'Unknown seller' : OWN;
        if (q.scope === 'marketplace' && vendor === OWN) return;
        rows.push({
          orderNo: o.orderNumber,
          date: istDateCell(o.createdAt),
          vendor,
          buyerState,
          product: `${i.title}${i.size && i.size !== 'Standard' ? ` (${i.size})` : ''}`,
          type: productTypeFor(i.productId ? categoryById.get(i.productId) : null, Boolean(i.customUpload), i.productId),
          qty: i.quantity,
          price: r2(Math.max(0, lineGross - share)),
          commissionRate: vendor === OWN ? 0 : typeof i.commissionRate === 'number' ? i.commissionRate / 100 : null,
        });
      });
      if (q.scope === 'all') {
        if (o.platformFee > 0) rows.push({ orderNo: o.orderNumber, date: istDateCell(o.createdAt), vendor: OWN, buyerState, product: 'Platform fee', type: 'Platform Fee', qty: 1, price: r2(o.platformFee), commissionRate: 0 });
        if (o.shippingFee > 0) rows.push({ orderNo: o.orderNumber, date: istDateCell(o.createdAt), vendor: OWN, buyerState, product: 'Shipping charges', type: 'Shipping Charges', qty: 1, price: r2(o.shippingFee), commissionRate: 0 });
      }
    }

    const buffer = await buildWorkbook({ rows, vendors, q, storeState });

    await prisma.auditLog.create({
      data: {
        action: 'GST_REPORT_DOWNLOADED',
        entity: 'Report',
        entityId: `${q.from}_${q.to}`,
        details: { rows: rows.length, orders: orders.length, scope: q.scope, by: (req as any).adminUser?.email },
        ipAddress: clientIp(req),
      },
    }).catch(() => undefined);

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="DUNGEONS_GST_Tracker_${q.from}_to_${q.to}.xlsx"`);
    res.setHeader('Cache-Control', 'private, no-store');
    return res.end(buffer);
  } catch (error) {
    logger.error({ err: error }, 'GST report failed');
    return res.status(500).json({ success: false, error: 'Could not build the GST report. Please try again.' });
  }
});

// ------------------------------------------------------------------------------
// Workbook
// ------------------------------------------------------------------------------

type Q = z.infer<typeof QuerySchema>;

/** Dropdowns / input rules (exceljs supports them at runtime; its typings omit the property). */
function addValidation(ws: ExcelJS.Worksheet, range: string, rule: ExcelJS.DataValidation) {
  (ws as unknown as { dataValidations: { add: (r: string, v: ExcelJS.DataValidation) => void } }).dataValidations.add(range, rule);
}
function fill(cell: ExcelJS.Cell, argb: string) {
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb } };
}
function header(cell: ExcelJS.Cell, value: string, argb = BLUE) {
  cell.value = value;
  fill(cell, argb);
  cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  cell.alignment = { vertical: 'middle', wrapText: true };
}
function input(cell: ExcelJS.Cell, value: ExcelJS.CellValue, numFmt?: string) {
  cell.value = value;
  fill(cell, INPUT_FILL);
  cell.font = { color: { argb: 'FF0000FF' } };
  if (numFmt) cell.numFmt = numFmt;
}
function calc(cell: ExcelJS.Cell, formula: string, result: ExcelJS.CellValue, numFmt?: string) {
  cell.value = { formula, result } as ExcelJS.CellFormulaValue;
  fill(cell, CALC_FILL);
  if (numFmt) cell.numFmt = numFmt;
}
const title = (ws: ExcelJS.Worksheet, ref: string, text: string) => {
  ws.getCell(ref).value = text;
  ws.getCell(ref).font = { bold: true, size: 13 };
};
const note = (ws: ExcelJS.Worksheet, ref: string, text: string) => {
  ws.getCell(ref).value = text;
  ws.getCell(ref).font = { color: { argb: GREY_HEAD } };
};

async function buildWorkbook({ rows, vendors, q, storeState }: { rows: OrderRow[]; vendors: VendorRow[]; q: Q; storeState: string }) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'DUNGEONS Admin';
  wb.created = new Date();
  wb.calcProperties.fullCalcOnLoad = true;

  const gstRate = q.gstRate / 100;
  const basisLabel = q.commissionBasis === 'invoice' ? 'Invoice Value (incl. GST)' : 'Taxable Value (excl. GST)';
  const S = { commission: 0.15, gstOnCommission: 0.18, tcs: 0.005, tds: 0.001, tdsNoPan: 0.05 };

  const ORD_FIRST = 5;
  const ordLast = Math.max(1004, ORD_FIRST + rows.length - 1);
  const VEN_FIRST = 5;
  const venLast = Math.max(204, VEN_FIRST + vendors.length - 1);
  const typeLast = 12 + PRODUCT_TYPES.length; // Settings rows 13..
  const typeRangeEnd = Math.max(32, typeLast);

  // Create the tabs in the template's order, then fill them
  const readMe = wb.addWorksheet('Read Me');
  const ord = wb.addWorksheet('Orders', { views: [{ state: 'frozen', xSplit: 2, ySplit: 4 }] });
  const ven = wb.addWorksheet('Vendors', { views: [{ state: 'frozen', xSplit: 1, ySplit: 4 }] });
  const set = wb.addWorksheet('Settings');
  const sum = wb.addWorksheet('GSTR-8 Summary', { views: [{ state: 'frozen', xSplit: 2, ySplit: 7 }] });

  // ===================== Read Me =====================
  readMe.getColumn(1).width = 3;
  readMe.getColumn(2).width = 110;
  const generated = new Date(Date.now() + IST_MS).toISOString().slice(0, 16).replace('T', ' ');
  const readLines: Array<[number, string, boolean?]> = [
    [2, 'Marketplace GST Tracker (GSTR-1 / GSTR-3B / GSTR-8 support)'],
    [3, `DUNGEONS · live report for ${q.from} to ${q.to} · generated ${generated} IST · paid orders only`],
    [4, 'HOW TO USE', true],
    [5, '1. Settings tab: rates and product types (HSN code + GST rate). Change any yellow cell and every sheet recalculates.'],
    [6, '2. Vendors tab: your marketplace sellers (from the admin panel) plus "DUNGEONS (Own)" for products you sell yourself.'],
    [7, '3. Orders tab: one row per paid order line in this period, taken from the live database. Coupon discounts are shared across the lines of an order; platform fee and shipping are their own rows.'],
    [8, '4. GSTR-8 Summary tab: seller-wise totals for this period. Share this and the Orders tab with your CA.'],
    [10, 'COLOUR KEY', true],
    [11, 'Yellow cell, blue text = value from your store data or a setting you may change.   Grey cell = formula, do not type over it.'],
    [12, 'Commission uses each seller\'s actual commission % saved on the order (Orders column AB). Your own products have no commission, TCS or TDS.'],
    [14, 'HOW EACH NUMBER IS CALCULATED', true],
    [15, 'Taxable value = Price incl. GST / (1 + GST rate).   GST = Price minus Taxable value.   Invoice Value = Taxable value + GST.'],
    [16, 'Intra-State (vendor state = buyer state): GST splits half CGST, half SGST/UTGST.  Inter-State: full amount is IGST.'],
    [17, 'Commission = Commission % x (Taxable value or Invoice value, your choice in Settings).   GST on commission = 18% of commission.'],
    [18, 'TCS (GST Sec 52, for GSTR-8) = TCS rate x Taxable value. Intra-State: half CGST + half SGST. Inter-State: IGST.'],
    [19, "TDS (Income-tax, e-commerce operator) = TDS rate x gross Price incl. GST. 5% if vendor PAN is blank; 0 if the vendor's TDS Applicable = No."],
    [20, 'Net payable to vendor = Price - Commission - GST on commission - TCS - TDS.'],
    [22, 'PLEASE CONFIRM WITH YOUR CA', true],
    [23, 'a) Rates in Settings (TCS 0.5% total, TDS 0.1%) are the rates published after Budget 2024. Change them in Settings if they differ.'],
    [24, "b) TDS has a Rs 5 lakh yearly threshold for individual/HUF vendors. This sheet does not track it; use the vendor's TDS Applicable column."],
    [25, `c) Every product type starts at the GST rate chosen when downloading (${q.gstRate}%). HSN/SAC codes are starting points: verify the slab and code for each type in Settings.`],
    [26, 'd) Whether TDS is taken on price incl. GST or excl. GST, and whether commission is on taxable or invoice value.'],
    [27, 'e) Returns / refunds / credit notes are not covered: refunded orders are left out of this report.'],
  ];
  for (const [r, text, isHead] of readLines) {
    const c = readMe.getCell(`B${r}`);
    if (isHead) header(c, text);
    else {
      c.value = text;
      c.alignment = { wrapText: true, vertical: 'top' };
    }
  }
  readMe.getCell('B2').font = { bold: true, size: 14 };
  readMe.getCell('B3').font = { color: { argb: GREY_HEAD } };

  // ===================== Settings =====================
  [34, 28, 70, 3, 3, 10, 38].forEach((w, i) => (set.getColumn(i + 1).width = w));
  title(set, 'A1', 'Settings (change rates here, all sheets update)');
  header(set.getCell('A3'), 'Item');
  header(set.getCell('B3'), 'Value');
  header(set.getCell('C3'), 'Note / source');
  const settingRows: Array<[number, string, ExcelJS.CellValue, string, string?]> = [
    [4, 'Commission % charged to vendor (fallback)', S.commission, 'Used only when an order line has no commission saved. Each line normally uses the seller\'s own % (Orders column AB).', '0.0%'],
    [5, 'Commission charged on', basisLabel, 'Dropdown. Alternative: Invoice Value (incl. GST). Confirm with CA.'],
    [6, 'GST rate on commission', S.gstOnCommission, 'Commission is a service, taxed at 18%.', '0.0%'],
    [7, 'GST TCS rate (total)', S.tcs, 'Sec 52 CGST Act. 0.5% total (0.25% CGST + 0.25% SGST, or 0.5% IGST) from 10 Jul 2024. Source: Budget 2024 summaries (KPMG).', '0.00%'],
    [8, 'TDS rate for e-commerce (PAN available)', S.tds, 'Sec 194-O, now Sec 393(1) of Income-tax Act 2025. 0.1% from 1 Oct 2024.', '0.00%'],
    [9, 'TDS rate if vendor PAN missing', S.tdsNoPan, 'Higher rate when PAN/Aadhaar is not furnished (Sec 206AA).', '0.00%'],
    [10, 'Own store name', OWN, `Rows for products DUNGEONS sells itself: no commission, TCS or TDS. Store state: ${storeState}.`],
  ];
  for (const [r, label, value, why, fmt] of settingRows) {
    set.getCell(`A${r}`).value = label;
    input(set.getCell(`B${r}`), value, fmt);
    note(set, `C${r}`, why);
  }
  set.getCell('A11').value = 'Product types (add more in the yellow rows)';
  set.getCell('A11').font = { bold: true };
  set.getCell('F11').value = 'GST state codes';
  set.getCell('F11').font = { bold: true };
  header(set.getCell('A12'), 'Product Type');
  header(set.getCell('B12'), 'HSN / SAC Code');
  header(set.getCell('C12'), 'GST Rate');
  header(set.getCell('F12'), 'Code');
  header(set.getCell('G12'), 'State / UT');
  PRODUCT_TYPES.forEach((p, i) => {
    const r = 13 + i;
    input(set.getCell(`A${r}`), p.type);
    input(set.getCell(`B${r}`), p.hsn);
    input(set.getCell(`C${r}`), gstRate, '0.0%');
  });
  for (let r = 13 + PRODUCT_TYPES.length; r <= typeRangeEnd; r++) {
    fill(set.getCell(`A${r}`), INPUT_FILL);
    fill(set.getCell(`B${r}`), INPUT_FILL);
    fill(set.getCell(`C${r}`), INPUT_FILL);
    set.getCell(`C${r}`).numFmt = '0.0%';
  }
  STATES.forEach(([code, name], i) => {
    set.getCell(`F${13 + i}`).value = code;
    set.getCell(`F${13 + i}`).numFmt = '@';
    set.getCell(`G${13 + i}`).value = name;
  });
  note(set, `A${typeRangeEnd + 1}`, 'HSN / SAC codes and GST rates above are starting points: confirm each with your CA.');
  addValidation(set, 'B5', { type: 'list', allowBlank: false, formulae: ['"Taxable Value (excl. GST),Invoice Value (incl. GST)"'] });
  const stateLast = 12 + STATES.length;

  // ===================== Vendors =====================
  [28, 22, 14, 22, 36, 20, 30, 26, 14, 14, 14].forEach((w, i) => (ven.getColumn(i + 1).width = w));
  title(ven, 'A1', 'Vendor master (sellers from the admin panel)');
  note(ven, 'A2', 'Grey State column fills itself from the first 2 digits of the GSTIN (or shows the seller\'s saved state when there is no GSTIN). Bank account numbers are masked.');
  ['Vendor Name', 'GSTIN (15 characters)', 'PAN'].forEach((h, i) => header(ven.getCell(4, i + 1), h));
  header(ven.getCell('D4'), 'State (auto)', GREY_HEAD);
  ['Address', 'City / Pincode', 'Phone / Email', 'Bank A/c & IFSC', 'TDS Applicable? (Yes/No)', 'Onboarded On'].forEach((h, i) => header(ven.getCell(4, i + 5), h));
  header(ven.getCell('K4'), 'Commission %', BLUE);
  vendors.forEach((v, i) => {
    const r = VEN_FIRST + i;
    input(ven.getCell(`A${r}`), v.name);
    input(ven.getCell(`B${r}`), v.gstin, '@');
    input(ven.getCell(`C${r}`), v.pan, '@');
    if (v.gstin) {
      calc(ven.getCell(`D${r}`), `IF(B${r}="","",IFERROR(INDEX(Settings!$G$13:$G$${stateLast},MATCH(LEFT(B${r},2),Settings!$F$13:$F$${stateLast},0)),"Check GSTIN"))`, stateFromGstin(v.gstin) || 'Check GSTIN');
    } else {
      ven.getCell(`D${r}`).value = v.state;
      fill(ven.getCell(`D${r}`), CALC_FILL);
    }
    input(ven.getCell(`E${r}`), v.address);
    input(ven.getCell(`F${r}`), v.cityPin);
    input(ven.getCell(`G${r}`), v.contact);
    input(ven.getCell(`H${r}`), v.bank);
    input(ven.getCell(`I${r}`), v.tds);
    input(ven.getCell(`J${r}`), v.onboarded ? istDateCell(v.onboarded) : '', DATE);
    input(ven.getCell(`K${r}`), v.commission, '0.0%');
  });
  addValidation(ven, `I${VEN_FIRST}:I${venLast}`, { type: 'list', allowBlank: true, formulae: ['"Yes,No"'] });
  addValidation(ven, `B${VEN_FIRST}:B${venLast}`, { type: 'textLength', operator: 'equal', allowBlank: true, formulae: [15] });
  const vendorByName = new Map(vendors.map((v) => [v.name, v]));

  // ===================== Orders =====================
  [12, 13, 24, 20, 30, 18, 7, 15, 20, 18, 9, 8, 14, 12, 12, 11, 11, 11, 15, 12, 13, 10, 11, 10, 10, 12, 16, 14].forEach((w, i) => (ord.getColumn(i + 1).width = w));
  title(ord, 'A1', `Orders: paid order lines from ${q.from} to ${q.to} (live data)`);
  note(ord, 'A2', 'Price = what the customer paid for that line, GST inclusive (after any coupon share). Grey columns are formulas.');
  const blueHeads = ['Order No.', 'Order Date', 'Vendor Name', 'Buyer State (Place of Supply)', 'Product Name', 'Product Type', 'Qty', 'Price incl. GST (Rs)'];
  blueHeads.forEach((h, i) => header(ord.getCell(4, i + 1), h));
  const greyHeads = ['Vendor GSTIN', 'Vendor State', 'HSN', 'GST Rate', 'Taxable Value', 'Total GST', 'Supply Type', 'CGST', 'SGST / UTGST', 'IGST', 'Invoice Value (Rs)', 'Commission', 'GST on Commission', 'TCS CGST', 'TCS SGST / UTGST', 'TCS IGST', 'Total TCS', 'TDS (Income-tax)', 'Net Payable to Vendor', 'Commission % (from order)'];
  greyHeads.forEach((h, i) => header(ord.getCell(4, i + 9), h, GREY_HEAD));
  ord.getRow(4).height = 32;

  const typeRate = new Map(PRODUCT_TYPES.map((p) => [p.type, gstRate]));
  const typeHsn = new Map(PRODUCT_TYPES.map((p) => [p.type, p.hsn]));
  const V = `Vendors!$A$${VEN_FIRST}:$A$${venLast}`;
  const VC = (col: string) => `Vendors!$${col}$${VEN_FIRST}:$${col}$${venLast}`;
  const T_A = `Settings!$A$13:$A$${typeRangeEnd}`;
  const T_ = (col: string) => `Settings!$${col}$13:$${col}$${typeRangeEnd}`;

  interface Calc { vendor: string; m: number; n: number; v: number; w: number; x: number; y: number; t: number; u: number; z: number; aa: number; price: number }
  const calcs: Calc[] = [];

  rows.forEach((row, i) => {
    const r = ORD_FIRST + i;
    const vend = vendorByName.get(row.vendor);
    input(ord.getCell(`A${r}`), row.orderNo);
    input(ord.getCell(`B${r}`), row.date, DATE);
    input(ord.getCell(`C${r}`), row.vendor);
    input(ord.getCell(`D${r}`), row.buyerState);
    input(ord.getCell(`E${r}`), row.product);
    input(ord.getCell(`F${r}`), row.type);
    input(ord.getCell(`G${r}`), row.qty);
    input(ord.getCell(`H${r}`), row.price, MONEY);

    // values the formulas will produce (so the numbers show without recalculation)
    const gstin = vend ? vend.gstin : 'Vendor not found';
    const vState = vend ? (vend.gstin ? stateFromGstin(vend.gstin) || 'Check GSTIN' : vend.state) : '';
    const rate = typeRate.get(row.type) ?? gstRate;
    const m = r2(row.price / (1 + rate));
    const n = r2(row.price - m);
    const supply = vState && row.buyerState ? (vState === row.buyerState ? 'Intra-State' : 'Inter-State') : '';
    const p = supply === 'Intra-State' ? r2(n / 2) : 0;
    const qv = supply === 'Intra-State' ? r2(n - p) : 0;
    const rr = supply === 'Inter-State' ? n : 0;
    const s = r2(m + n);
    const commRate = row.commissionRate ?? vend?.commission ?? S.commission;
    const base = q.commissionBasis === 'invoice' ? s : m;
    const t = r2(base * commRate);
    const u = r2(t * S.gstOnCommission);
    const own = row.vendor === OWN;
    const vv = !supply || own ? 0 : supply === 'Intra-State' ? r2((m * S.tcs) / 2) : 0;
    const ww = !supply || own ? 0 : supply === 'Intra-State' ? r2(r2(m * S.tcs) - vv) : 0;
    const xx = !supply || own ? 0 : supply === 'Inter-State' ? r2(m * S.tcs) : 0;
    const y = r2(vv + ww + xx);
    const tdsRate = !vend ? S.tdsNoPan : vend.tds === 'No' ? 0 : vend.pan ? S.tds : S.tdsNoPan;
    const z = r2(row.price * tdsRate);
    const aa = own ? 0 : r2(row.price - (t + u + y + z));
    calcs.push({ vendor: row.vendor, m, n, v: vv, w: ww, x: xx, y, t, u, z, aa, price: row.price });

    const blankIf = (txt: string | number) => (supply ? txt : '');
    calc(ord.getCell(`I${r}`), `IF($C${r}="","",IFERROR(INDEX(${VC('B')},MATCH($C${r},${V},0)),"Vendor not found"))`, gstin);
    calc(ord.getCell(`J${r}`), `IF($C${r}="","",IFERROR(INDEX(${VC('D')},MATCH($C${r},${V},0)),""))`, vState);
    calc(ord.getCell(`K${r}`), `IF($F${r}="","",IFERROR(INDEX(${T_('B')},MATCH($F${r},${T_A},0)),""))`, typeHsn.get(row.type) ?? '');
    calc(ord.getCell(`L${r}`), `IF($F${r}="","",IFERROR(INDEX(${T_('C')},MATCH($F${r},${T_A},0)),""))`, rate, '0.0%');
    calc(ord.getCell(`M${r}`), `IF(OR($H${r}="",$L${r}=""),"",ROUND($H${r}/(1+$L${r}),2))`, m, MONEY);
    calc(ord.getCell(`N${r}`), `IF(M${r}="","",ROUND($H${r}-M${r},2))`, n, MONEY);
    calc(ord.getCell(`O${r}`), `IF(OR(M${r}="",$J${r}="",$D${r}=""),"",IF($J${r}=$D${r},"Intra-State","Inter-State"))`, supply);
    calc(ord.getCell(`P${r}`), `IF(O${r}="","",IF(O${r}="Intra-State",ROUND(N${r}/2,2),0))`, blankIf(p), MONEY);
    calc(ord.getCell(`Q${r}`), `IF(O${r}="","",IF(O${r}="Intra-State",N${r}-P${r},0))`, blankIf(qv), MONEY);
    calc(ord.getCell(`R${r}`), `IF(O${r}="","",IF(O${r}="Inter-State",N${r},0))`, blankIf(rr), MONEY);
    calc(ord.getCell(`S${r}`), `IF(M${r}="","",ROUND(M${r}+N${r},2))`, s, MONEY);
    calc(ord.getCell(`T${r}`), `IF(M${r}="","",ROUND(IF(Settings!$B$5="Invoice Value (incl. GST)",$S${r},M${r})*IF($AB${r}="",Settings!$B$4,$AB${r}),2))`, t, MONEY);
    calc(ord.getCell(`U${r}`), `IF(T${r}="","",ROUND(T${r}*Settings!$B$6,2))`, u, MONEY);
    calc(ord.getCell(`V${r}`), `IF(O${r}="","",IF($C${r}=Settings!$B$10,0,IF(O${r}="Intra-State",ROUND(M${r}*Settings!$B$7/2,2),0)))`, blankIf(vv), MONEY);
    calc(ord.getCell(`W${r}`), `IF(O${r}="","",IF($C${r}=Settings!$B$10,0,IF(O${r}="Intra-State",ROUND(M${r}*Settings!$B$7,2)-V${r},0)))`, blankIf(ww), MONEY);
    calc(ord.getCell(`X${r}`), `IF(O${r}="","",IF($C${r}=Settings!$B$10,0,IF(O${r}="Inter-State",ROUND(M${r}*Settings!$B$7,2),0)))`, blankIf(xx), MONEY);
    calc(ord.getCell(`Y${r}`), `IF(O${r}="","",V${r}+W${r}+X${r})`, blankIf(y), MONEY);
    calc(
      ord.getCell(`Z${r}`),
      `IF(OR($H${r}="",$C${r}=""),"",ROUND($H${r}*IF(IFERROR(INDEX(${VC('I')},MATCH($C${r},${V},0)),"Yes")="No",0,IF(IFERROR(INDEX(${VC('C')},MATCH($C${r},${V},0)),"")="",Settings!$B$9,Settings!$B$8)),2))`,
      z,
      MONEY,
    );
    calc(ord.getCell(`AA${r}`), `IF(M${r}="","",IF($C${r}=Settings!$B$10,0,ROUND($H${r}-SUM(T${r},U${r},Y${r},Z${r}),2)))`, aa, MONEY);
    // plain value: the commission % saved on the order (or the seller's current %)
    ord.getCell(`AB${r}`).value = commRate;
    ord.getCell(`AB${r}`).numFmt = '0.0%';
    fill(ord.getCell(`AB${r}`), CALC_FILL);
  });
  if (rows.length === 0) note(ord, 'A5', 'No paid orders in this period.');
  addValidation(ord, `C${ORD_FIRST}:C${ordLast}`, { type: 'list', allowBlank: true, formulae: [`=Vendors!$A$${VEN_FIRST}:$A$${venLast}`] });
  addValidation(ord, `D${ORD_FIRST}:D${ordLast}`, { type: 'list', allowBlank: true, formulae: [`=Settings!$G$13:$G$${stateLast}`] });
  addValidation(ord, `F${ORD_FIRST}:F${ordLast}`, { type: 'list', allowBlank: true, formulae: [`=Settings!$A$13:$A$${typeRangeEnd}`] });
  addValidation(ord, `B${ORD_FIRST}:B${ordLast}`, { type: 'date', operator: 'greaterThan', allowBlank: true, formulae: [new Date(Date.UTC(2000, 0, 1))] });
  addValidation(ord, `H${ORD_FIRST}:H${ordLast}`, { type: 'decimal', operator: 'greaterThanOrEqual', allowBlank: true, formulae: [0] });

  // ===================== GSTR-8 Summary =====================
  [28, 20, 9, 16, 15, 13, 12, 13, 12, 12, 13, 13, 11, 17].forEach((w, i) => (sum.getColumn(i + 1).width = w));
  title(sum, 'A1', 'Vendor-wise summary for the period (for GSTR-8 / GSTR-3B working)');
  sum.getCell('A3').value = 'Period start date';
  input(sum.getCell('B3'), ymdCell(q.from), DATE);
  sum.getCell('A4').value = 'Period end date';
  input(sum.getCell('B4'), ymdCell(q.to), DATE);
  const sumHeads = ['Vendor Name', 'GSTIN', 'Orders', 'Gross Sales (incl. GST)', 'Taxable Value', 'Total GST', 'TCS CGST', 'TCS SGST / UTGST', 'TCS IGST', 'Total TCS', 'Commission', 'GST on Commission', 'TDS', 'Net Payable to Vendors'];
  sumHeads.forEach((h, i) => header(sum.getCell(6, i + 1), h, GREY_HEAD));
  sum.getRow(6).height = 32;

  const SUM_FIRST = 8;
  const sumLast = Math.max(207, SUM_FIRST + vendors.length - 1);
  const O = (col: string) => `Orders!$${col}$${ORD_FIRST}:$${col}$${ordLast}`;
  const crit = (r: number) => `${O('C')},$A${r},${O('B')},">="&$B$3,${O('B')},"<="&$B$4`;
  const totals = new Array(14).fill(0);
  vendors.forEach((v, i) => {
    const r = SUM_FIRST + i;
    const mine = calcs.filter((c) => c.vendor === v.name);
    const orderCount = rows.filter((row) => row.vendor === v.name).length;
    const agg = (k: keyof Calc) => r2(mine.reduce((s, c) => s + (c[k] as number), 0));
    sum.getCell(`A${r}`).value = { formula: `IF(Vendors!A${VEN_FIRST + i}="","",Vendors!A${VEN_FIRST + i})`, result: v.name } as ExcelJS.CellFormulaValue;
    sum.getCell(`B${r}`).value = { formula: `IF($A${r}="","",Vendors!B${VEN_FIRST + i})`, result: v.gstin } as ExcelJS.CellFormulaValue;
    const cols: Array<[string, string | null, number]> = [
      ['C', null, orderCount],
      ['D', 'H', agg('price')],
      ['E', 'M', agg('m')],
      ['F', 'N', agg('n')],
      ['G', 'V', agg('v')],
      ['H', 'W', agg('w')],
      ['I', 'X', agg('x')],
      ['J', 'Y', agg('y')],
      ['K', 'T', agg('t')],
      ['L', 'U', agg('u')],
      ['M', 'Z', agg('z')],
      ['N', 'AA', agg('aa')],
    ];
    cols.forEach(([col, src, value], k) => {
      const formula = src ? `IF($A${r}="","",SUMIFS(${O(src)},${crit(r)}))` : `IF($A${r}="","",COUNTIFS(${crit(r)}))`;
      const c = sum.getCell(`${col}${r}`);
      c.value = { formula, result: value } as ExcelJS.CellFormulaValue;
      if (src) c.numFmt = MONEY;
      totals[k] += value;
    });
  });
  const totalCols = ['C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N'];
  const tA = sum.getCell('A7');
  tA.value = 'TOTAL';
  tA.font = { bold: true };
  fill(tA, TOTAL_FILL);
  fill(sum.getCell('B7'), TOTAL_FILL);
  totalCols.forEach((col, k) => {
    const c = sum.getCell(`${col}7`);
    c.value = { formula: `SUM(${col}${SUM_FIRST}:${col}${sumLast})`, result: r2(totals[k]) } as ExcelJS.CellFormulaValue;
    c.font = { bold: true };
    fill(c, TOTAL_FILL);
    if (col !== 'C') c.numFmt = MONEY;
  });

  return Buffer.from(await wb.xlsx.writeBuffer());
}

// ==============================================================================
// SELLER: monthly sales & earnings report (Excel) for the signed-in seller only
// ==============================================================================

const SellerReportQuery = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  gstRate: z.coerce.number().min(0).max(28).default(18),
});

const SELLER_RATES = { gstOnCommission: 0.18, tcs: 0.005, tds: 0.001, tdsNoPan: 0.05 };

router.get('/seller/reports/sales', requireSellerAuth, async (req: Request, res: Response) => {
  const parsed = SellerReportQuery.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ success: false, error: 'Choose a valid period.' });
  const q = parsed.data;
  const start = istDayStart(q.from);
  const end = new Date(istDayStart(q.to).getTime() + 24 * 60 * 60 * 1000);
  if (end <= start) return res.status(400).json({ success: false, error: 'The end date must be on or after the start date.' });
  if (end.getTime() - start.getTime() > 400 * 24 * 60 * 60 * 1000) return res.status(400).json({ success: false, error: 'Please choose a period of up to 12 months.' });

  try {
    const session = (req as any).sellerSession as SellerSessionPayload;
    const seller = await prisma.seller.findUnique({ where: { id: session.sellerId } });
    if (!seller) return res.status(401).json({ success: false, error: 'Please sign in again.' });

    const items = await prisma.orderItem.findMany({
      where: { sellerId: seller.id, fulfillmentStatus: { not: 'CANCELLED' }, order: { paymentStatus: 'PAID', createdAt: { gte: start, lt: end } } },
      orderBy: { createdAt: 'asc' },
      include: { order: { select: { orderNumber: true, createdAt: true, shippingAddress: true, discount: true, items: { select: { price: true, quantity: true } } } } },
    });

    const sellerState = stateFromGstin(seller.gstin) || normalizeState(seller.state);
    const rate = q.gstRate / 100;
    const tdsRate = seller.pan || seller.gstin ? SELLER_RATES.tds : SELLER_RATES.tdsNoPan;

    const lines = items.map((i) => {
      const gross = i.order.items.reduce((s, x) => s + x.price * x.quantity, 0);
      const lineGross = i.price * i.quantity;
      // the customer's coupon is shared across the order's lines
      const discountShare = gross > 0 ? r2(((i.order.discount || 0) * lineGross) / gross) : 0;
      const price = r2(Math.max(0, lineGross - discountShare));
      const taxable = r2(price / (1 + rate));
      const gst = r2(price - taxable);
      const buyerState = normalizeState(((i.order.shippingAddress || {}) as Record<string, unknown>).state);
      const supply = sellerState && buyerState ? (sellerState === buyerState ? 'Intra-State' : 'Inter-State') : '';
      const cgst = supply === 'Intra-State' ? r2(gst / 2) : 0;
      const sgst = supply === 'Intra-State' ? r2(gst - cgst) : 0;
      const igst = supply === 'Intra-State' ? 0 : gst;
      const commissionRate = (i.commissionRate ?? seller.commissionRate ?? 15) / 100;
      const commission = r2(taxable * commissionRate);
      const gstOnCommission = r2(commission * SELLER_RATES.gstOnCommission);
      const tcs = r2(taxable * SELLER_RATES.tcs);
      const tds = r2(price * tdsRate);
      const net = r2(price - commission - gstOnCommission - tcs - tds);
      const date = istDateCell(i.order.createdAt);
      return {
        orderNo: i.order.orderNumber, date, month: date.toISOString().slice(0, 7), product: i.title, size: i.size, qty: i.quantity,
        buyerState, supply, price, taxable, gst, cgst, sgst, igst, commissionRate, commission, gstOnCommission, tcs, tds, net,
        status: i.fulfillmentStatus, tracking: i.trackingNumber || '',
      };
    });

    const wb = new ExcelJS.Workbook();
    wb.creator = 'DUNGEONS Seller Hub';
    wb.created = new Date();
    const sum = wb.addWorksheet('Summary');
    const ord = wb.addWorksheet('Orders', { views: [{ state: 'frozen', xSplit: 1, ySplit: 4 }] });
    const prod = wb.addWorksheet('Products', { views: [{ state: 'frozen', ySplit: 4 }] });

    const total = (k: keyof (typeof lines)[number]) => r2(lines.reduce((s, l) => s + (Number(l[k]) || 0), 0));
    const orderCount = new Set(lines.map((l) => l.orderNo)).size;

    // ---------- Summary ----------
    [36, 20, 16, 16, 16, 16, 16, 16, 18].forEach((w, i) => (sum.getColumn(i + 1).width = w));
    title(sum, 'A1', `Sales & earnings report: ${seller.businessName}`);
    note(sum, 'A2', `Period ${q.from} to ${q.to} · paid orders only (cancelled items left out) · generated ${new Date(Date.now() + IST_MS).toISOString().slice(0, 16).replace('T', ' ')} IST`);
    header(sum.getCell('A4'), 'Item');
    header(sum.getCell('B4'), 'Amount / count');
    const figures: Array<[string, number, boolean]> = [
      ['Orders', orderCount, false],
      ['Units sold', total('qty'), false],
      ['Gross sales (incl. GST)', total('price'), true],
      ['Taxable value', total('taxable'), true],
      ['GST collected on your sales', total('gst'), true],
      ['Commission (DUNGEONS)', total('commission'), true],
      ['GST on commission (18%)', total('gstOnCommission'), true],
      ['TCS deducted (0.5%, GST Sec 52)', total('tcs'), true],
      [`TDS deducted (${(tdsRate * 100).toFixed(1)}%, Income-tax)`, total('tds'), true],
      ['Net earnings (payable to you)', total('net'), true],
    ];
    figures.forEach(([label, value, money], i) => {
      const r = 5 + i;
      sum.getCell(`A${r}`).value = label;
      const c = sum.getCell(`B${r}`);
      c.value = value;
      if (money) c.numFmt = MONEY;
      if (label.startsWith('Net earnings')) {
        sum.getCell(`A${r}`).font = { bold: true };
        c.font = { bold: true };
        fill(sum.getCell(`A${r}`), TOTAL_FILL);
        fill(c, TOTAL_FILL);
      }
    });
    const statusRow = 5 + figures.length + 1;
    const byStatus = (st: string) => lines.filter((l) => l.status === st).length;
    sum.getCell(`A${statusRow}`).value = 'Order lines by status';
    sum.getCell(`A${statusRow}`).font = { bold: true };
    [['To ship (pending / processing)', byStatus('PENDING') + byStatus('PROCESSING')], ['Shipped', byStatus('SHIPPED')], ['Delivered', byStatus('DELIVERED')]].forEach(([label, n], i) => {
      sum.getCell(`A${statusRow + 1 + i}`).value = label as string;
      sum.getCell(`B${statusRow + 1 + i}`).value = n as number;
    });

    const monthRow = statusRow + 5;
    sum.getCell(`A${monthRow}`).value = 'Month-wise';
    sum.getCell(`A${monthRow}`).font = { bold: true };
    ['Month', 'Orders', 'Units', 'Gross sales', 'Commission', 'GST on commission', 'TCS', 'TDS', 'Net earnings'].forEach((h, i) => header(sum.getCell(monthRow + 1, i + 1), h, GREY_HEAD));
    const months = Array.from(new Set(lines.map((l) => l.month))).sort();
    months.forEach((m, i) => {
      const ml = lines.filter((l) => l.month === m);
      const t = (k: keyof (typeof lines)[number]) => r2(ml.reduce((s, l) => s + (Number(l[k]) || 0), 0));
      const r = monthRow + 2 + i;
      const label = new Date(`${m}-01T00:00:00Z`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });
      const values: Array<string | number> = [label, new Set(ml.map((l) => l.orderNo)).size, t('qty'), t('price'), t('commission'), t('gstOnCommission'), t('tcs'), t('tds'), t('net')];
      values.forEach((v, k) => {
        const c = sum.getCell(r, k + 1);
        c.value = v;
        if (k >= 3) c.numFmt = MONEY;
      });
    });
    if (months.length === 0) note(sum, `A${monthRow + 2}`, 'No paid orders in this period.');
    note(sum, `A${monthRow + 3 + Math.max(months.length, 1)}`, `GST worked out at ${q.gstRate}% (prices include GST). Commission is on the taxable value at the rate saved on each order. Confirm figures with your CA before filing.`);

    // ---------- Orders ----------
    const heads = ['Order No.', 'Order Date', 'Product', 'Size', 'Qty', 'Buyer State', 'Supply Type', 'Price incl. GST', 'Taxable Value', 'GST', 'CGST', 'SGST / UTGST', 'IGST', 'Commission %', 'Commission', 'GST on Commission', 'TCS', 'TDS', 'Net Earnings', 'Status', 'Tracking No.'];
    [14, 13, 34, 9, 6, 18, 12, 14, 13, 11, 11, 12, 11, 12, 12, 14, 10, 10, 14, 12, 18].forEach((w, i) => (ord.getColumn(i + 1).width = w));
    title(ord, 'A1', `Order lines: ${q.from} to ${q.to}`);
    note(ord, 'A2', 'One row per item sold. Price is what the customer paid for the line (after their share of any coupon).');
    heads.forEach((h, i) => header(ord.getCell(4, i + 1), h, i < 7 ? BLUE : GREY_HEAD));
    ord.getRow(4).height = 30;
    lines.forEach((l, i) => {
      const r = 5 + i;
      const vals: Array<ExcelJS.CellValue> = [l.orderNo, l.date, l.product, l.size, l.qty, l.buyerState, l.supply, l.price, l.taxable, l.gst, l.cgst, l.sgst, l.igst, l.commissionRate, l.commission, l.gstOnCommission, l.tcs, l.tds, l.net, l.status, l.tracking];
      vals.forEach((v, k) => {
        const c = ord.getCell(r, k + 1);
        c.value = v;
        if (k === 1) c.numFmt = DATE;
        else if (k === 13) c.numFmt = '0.0%';
        else if (k >= 7 && k <= 18) c.numFmt = MONEY;
      });
    });
    if (lines.length) {
      const tr = 5 + lines.length;
      ord.getCell(`A${tr}`).value = 'TOTAL';
      const sumCols: Array<[number, keyof (typeof lines)[number]]> = [[5, 'qty'], [8, 'price'], [9, 'taxable'], [10, 'gst'], [11, 'cgst'], [12, 'sgst'], [13, 'igst'], [15, 'commission'], [16, 'gstOnCommission'], [17, 'tcs'], [18, 'tds'], [19, 'net']];
      for (let k = 1; k <= heads.length; k++) fill(ord.getCell(tr, k), TOTAL_FILL);
      sumCols.forEach(([col, key]) => {
        const c = ord.getCell(tr, col);
        const L = ord.getColumn(col).letter;
        c.value = { formula: `SUM(${L}5:${L}${tr - 1})`, result: total(key) } as ExcelJS.CellFormulaValue;
        if (col !== 5) c.numFmt = MONEY;
      });
      ord.getRow(tr).font = { bold: true };
    } else {
      note(ord, 'A5', 'No paid orders in this period.');
    }

    // ---------- Products ----------
    [40, 10, 16, 16, 16].forEach((w, i) => (prod.getColumn(i + 1).width = w));
    title(prod, 'A1', 'Sales by product');
    ['Product', 'Units', 'Gross sales', 'Commission', 'Net earnings'].forEach((h, i) => header(prod.getCell(4, i + 1), h));
    const byProduct = new Map<string, { units: number; gross: number; commission: number; net: number }>();
    for (const l of lines) {
      const p = byProduct.get(l.product) || { units: 0, gross: 0, commission: 0, net: 0 };
      p.units += l.qty;
      p.gross += l.price;
      p.commission += l.commission + l.gstOnCommission;
      p.net += l.net;
      byProduct.set(l.product, p);
    }
    Array.from(byProduct.entries()).sort((a, b) => b[1].gross - a[1].gross).forEach(([name, p], i) => {
      const r = 5 + i;
      prod.getCell(`A${r}`).value = name;
      prod.getCell(`B${r}`).value = p.units;
      [p.gross, p.commission, p.net].forEach((v, k) => {
        const c = prod.getCell(r, 3 + k);
        c.value = r2(v);
        c.numFmt = MONEY;
      });
    });
    note(prod, 'A3', 'Commission column includes 18% GST on commission.');

    const buffer = Buffer.from(await wb.xlsx.writeBuffer());
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="DUNGEONS_Seller_Report_${q.from}_to_${q.to}.xlsx"`);
    res.setHeader('Cache-Control', 'private, no-store');
    return res.end(buffer);
  } catch (error) {
    logger.error({ err: error }, 'seller report failed');
    return res.status(500).json({ success: false, error: 'Could not build your report. Please try again.' });
  }
});

export default router;
