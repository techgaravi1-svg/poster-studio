/**
 * The replacement / returns policy. Shown as the "Important Notes" of every product,
 * and on the Customer Protection & Return and Help & Support Hub pages.
 */
export function ReplacementPolicyText({ linkClassName }: { linkClassName?: string }) {
  return (
    <>
      Because every item is made on demand, we can&apos;t accept returns or exchanges for a change of mind, an order placed by
      mistake, the wrong size or design being selected, or minor colour differences between your screen and the final printed
      product. We will gladly offer a replacement if your item arrives damaged, defective, or different from what you ordered.
      To make a claim, email us at{' '}
      <a href="mailto:dungeons.support@gmail.com" className={linkClassName} style={{ fontWeight: 700, textDecoration: 'underline', whiteSpace: 'nowrap' }}>
        dungeons.support@gmail.com
      </a>{' '}
      within 2 days of delivery with your order number, and a clear, unedited unboxing video. Once approved, we&apos;ll send your
      replacement at no extra cost.
    </>
  );
}
