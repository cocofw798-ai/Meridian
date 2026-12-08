export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-semibold tracking-tight text-ink ${className}`}>
      <svg viewBox="0 0 24 24" aria-hidden className="h-6 w-6">
        <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-brand-700" />
        <path d="M12 2v20" stroke="currentColor" strokeWidth="1.5" className="text-brand-700" />
        <path d="M2 12h20" stroke="currentColor" strokeWidth="1.5" className="text-brand-600" opacity=".5" />
      </svg>
      Meridian
    </span>
  );
}
