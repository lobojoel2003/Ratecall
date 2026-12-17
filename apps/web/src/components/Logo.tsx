export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      focusable="false"
      className="logo-mark"
    >
      <rect width="64" height="64" rx="16" fill="currentColor" />
      <path d="M36 8 18 36h12l-4 20 20-30H34l2-18z" fill="#f5b301" />
    </svg>
  );
}
