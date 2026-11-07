export default function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="SupaRalph">
      <rect width="64" height="64" rx="6" className="fill-ink" />
      <rect x="13" y="13" width="38" height="38" rx="2" fill="none" stroke="#F6F4EE" strokeWidth="3.5" />
      <text x="32" y="43" fontFamily="var(--font-plex-mono), monospace" fontWeight="700" fontSize="21" fill="#F6F4EE" textAnchor="middle">
        SR
      </text>
      <rect x="41" y="7" width="13" height="13" rx="1" className="fill-accent" />
    </svg>
  );
}
