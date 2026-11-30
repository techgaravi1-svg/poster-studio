import { CIRCLE_PRODUCT_CATEGORIES, posterCategories } from '@/lib/catalog';

// Categories a marketplace seller can be assigned (must match SELLABLE_CATEGORY_SLUGS on the server).
export const SELLER_CATEGORY_GROUPS: Array<{ label: string; items: Array<{ slug: string; name: string }> }> = [
  { label: 'Posters', items: posterCategories.map((c) => ({ slug: c.slug, name: c.name })) },
  { label: 'Wall art & home decor', items: CIRCLE_PRODUCT_CATEGORIES.map((c) => ({ slug: c.slug, name: c.name })) },
];

export const SELLER_CATEGORY_NAME: Record<string, string> = Object.fromEntries(
  SELLER_CATEGORY_GROUPS.flatMap((g) => g.items.map((i) => [i.slug, i.name])),
);

export const sellerCategoryName = (slug: string) =>
  SELLER_CATEGORY_NAME[slug] || slug.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

export const DOCUMENT_KIND_LABEL: Record<string, string> = {
  GST_CERTIFICATE: 'GST certificate',
  PAN_CARD: 'PAN card',
  OTHER: 'Other document',
};

/** Max size per document upload (matches the server). */
export const MAX_DOCUMENT_BYTES = Math.floor(2.5 * 1024 * 1024);

/**
 * Reads a document for upload. Photos are resized/compressed so they stay under the limit;
 * PDFs are sent as they are (must already be under 2.5MB).
 */
export function readDocumentFile(file: File): Promise<{ dataUrl: string; fileName: string; size: number }> {
  return new Promise((resolve, reject) => {
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    const isImage = /^image\/(png|jpe?g|webp)$/i.test(file.type);
    if (!isPdf && !isImage) return reject(new Error('Upload a PDF, JPG, PNG or WEBP file.'));
    if (isPdf) {
      if (file.size > MAX_DOCUMENT_BYTES) return reject(new Error(`${file.name} is larger than 2.5MB. Please upload a smaller PDF or a photo of the document.`));
      const reader = new FileReader();
      reader.onload = () => resolve({ dataUrl: String(reader.result).replace(/^data:[^;]*;/, 'data:application/pdf;'), fileName: file.name, size: file.size });
      reader.onerror = () => reject(new Error('Could not read this file.'));
      reader.readAsDataURL(file);
      return;
    }
    if (file.size > 25 * 1024 * 1024) return reject(new Error(`${file.name} is larger than 25MB.`));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 2000 / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      URL.revokeObjectURL(url);
      if (!ctx) return reject(new Error('Your browser could not process this image.'));
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      let quality = 0.85;
      let dataUrl = canvas.toDataURL('image/jpeg', quality);
      while (dataUrl.length * 0.75 > MAX_DOCUMENT_BYTES && quality > 0.4) {
        quality -= 0.1;
        dataUrl = canvas.toDataURL('image/jpeg', quality);
      }
      resolve({ dataUrl, fileName: file.name.replace(/\.[a-z0-9]+$/i, '') + '.jpg', size: Math.round(dataUrl.length * 0.75) });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('That file does not look like a valid image.'));
    };
    img.src = url;
  });
}

export const formatBytes = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
