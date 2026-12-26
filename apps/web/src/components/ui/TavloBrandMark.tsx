export function TavloBrandMark({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" fill="none" aria-hidden="true" className={className}>
      <rect width="28" height="28" rx="8" fill="#1677D2" />
      <path
        d="M8.5 18.5L14 9.5L19.5 18.5"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M10.5 16.5H17.5" stroke="#86EFAC" strokeWidth="2" strokeLinecap="round" />
      <circle cx="14" cy="9.5" r="2.2" fill="#FFFFFF" />
      <circle cx="8.5" cy="18.5" r="2.2" fill="#86EFAC" />
      <circle cx="19.5" cy="18.5" r="2.2" fill="#FFFFFF" />
    </svg>
  );
}
