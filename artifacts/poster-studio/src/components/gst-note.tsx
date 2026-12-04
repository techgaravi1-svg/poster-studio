/** Small "incl. GST" note shown next to selling prices and totals (prices already include GST). */
export function InclGst({ className = '' }: { className?: string }) {
  return <span className={`incl-gst-note ${className}`.trim()}>incl. GST</span>;
}
