/** Soda can enemy sprite - simple cylinder shape (no external asset) */
export default function EnemyCan() {
  return (
    <svg
      viewBox="0 0 24 32"
      width="24"
      height="32"
      className="enemy-can"
      aria-hidden
    >
      <defs>
        <linearGradient id="can-body" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#c00" />
          <stop offset="30%" stopColor="#e00" />
          <stop offset="70%" stopColor="#e00" />
          <stop offset="100%" stopColor="#a00" />
        </linearGradient>
        <linearGradient id="can-top" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#fff" />
          <stop offset="100%" stopColor="#ccc" />
        </linearGradient>
      </defs>
      {/* Can body */}
      <rect x="4" y="6" width="16" height="22" rx="2" fill="url(#can-body)" />
      {/* White stripe */}
      <rect x="4" y="14" width="16" height="6" fill="#fff" opacity="0.95" />
      {/* Top rim */}
      <ellipse cx="12" cy="6" rx="8" ry="3" fill="url(#can-top)" />
      {/* Bottom rim */}
      <ellipse cx="12" cy="28" rx="8" ry="3" fill="#888" />
    </svg>
  )
}
