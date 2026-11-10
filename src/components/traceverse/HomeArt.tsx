/** Illustrations for the Home hero and communities. Original artwork, drawn in code. */

/** A reader in an armchair by a moonlit window, lit by the glow of an open book. */
export function ReaderScene({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 320 300"
      preserveAspectRatio="xMaxYMax slice"
      className={className}
      role="img"
      aria-label="Illustration of a young reader sitting in an armchair, reading a glowing book beside a moonlit window"
    >
      <defs>
        <linearGradient id="rsRoom" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#140a2e" />
          <stop offset=".6" stopColor="#2a0f55" />
          <stop offset="1" stopColor="#4a1a7a" />
        </linearGradient>
        <linearGradient id="rsWin" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1c1250" />
          <stop offset=".6" stopColor="#6a2a9c" />
          <stop offset="1" stopColor="#e8609c" />
        </linearGradient>
        <radialGradient id="rsBook" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#ffd9a0" stopOpacity=".95" />
          <stop offset="1" stopColor="#ff9a5a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="rsChair" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5a2aa8" />
          <stop offset="1" stopColor="#2a1060" />
        </linearGradient>
      </defs>
      <rect width="320" height="300" fill="url(#rsRoom)" />
      {/* window */}
      <rect x="150" y="26" width="140" height="150" rx="6" fill="url(#rsWin)" />
      <g fill="#fff" opacity=".85">
        <circle cx="172" cy="52" r="1.2" />
        <circle cx="206" cy="42" r="1" />
        <circle cx="262" cy="60" r="1.3" />
        <circle cx="238" cy="84" r="1" />
      </g>
      <circle cx="248" cy="62" r="13" fill="#ffd9a8" />
      <circle cx="248" cy="62" r="26" fill="#ffd9a8" opacity=".16" />
      <path d="M150 150 L176 128 L196 144 L222 118 L250 142 L290 124 L290 176 L150 176Z" fill="#2a1060" opacity=".85" />
      <path d="M220 26v150M150 101h140" stroke="#0e0622" strokeWidth="5" />
      <rect x="150" y="26" width="140" height="150" rx="6" fill="none" stroke="#0e0622" strokeWidth="6" />
      {/* bookshelf */}
      <g fill="#0e0622">
        <rect x="8" y="30" width="112" height="190" rx="4" />
      </g>
      <g stroke="#3a1a70" strokeWidth="2">
        <path d="M8 84h112M8 138h112M8 192h112" />
      </g>
      <g>
        {[0, 1, 2].map((row) => (
          <g key={row} transform={`translate(0 ${row * 54})`}>
            <rect x="16" y="46" width="9" height="34" rx="1.5" fill="#8b19ff" opacity=".8" />
            <rect x="27" y="40" width="8" height="40" rx="1.5" fill="#ff5c93" opacity=".75" />
            <rect x="37" y="50" width="10" height="30" rx="1.5" fill="#554cff" opacity=".85" />
            <rect x="50" y="42" width="8" height="38" rx="1.5" fill="#bd35ff" opacity=".7" />
            <rect x="61" y="48" width="11" height="32" rx="1.5" fill="#ffb38a" opacity=".6" />
            <rect x="75" y="44" width="8" height="36" rx="1.5" fill="#8b19ff" opacity=".6" />
            <rect x="86" y="50" width="10" height="30" rx="1.5" fill="#ff5c93" opacity=".55" />
            <rect x="99" y="40" width="9" height="40" rx="1.5" fill="#554cff" opacity=".7" />
          </g>
        ))}
      </g>
      {/* floor glow */}
      <ellipse cx="190" cy="268" rx="150" ry="22" fill="#8b19ff" opacity=".22" />
      {/* armchair */}
      <path d="M96 150 C96 118 128 108 160 112 C206 108 270 120 300 156 L312 300 L70 300 L76 190Z" fill="url(#rsChair)" />
      <path d="M180 200 C220 184 270 190 304 218 L312 300 L170 300Z" fill="#1d0a48" opacity=".9" />
      <path d="M96 150 C110 126 140 120 168 126" stroke="#8b6bff" strokeWidth="2" fill="none" opacity=".6" />
      {/* reader */}
      <path d="M150 240 C150 206 168 184 196 178 L232 176 C252 180 262 200 262 226 L262 262 L150 262Z" fill="#1a0f3a" />
      <path d="M196 178 C206 170 224 170 234 178 L232 196 L200 196Z" fill="#251452" />
      <circle cx="214" cy="146" r="20" fill="#3b2216" />
      <path d="M194 138 C196 120 232 118 236 138 C226 130 206 130 194 138Z" fill="#0d0716" />
      <path d="M232 140 C236 146 236 156 230 162" stroke="#ffb07a" strokeWidth="1.6" fill="none" opacity=".7" strokeLinecap="round" />
      <path d="M170 220 C176 204 196 196 214 204" stroke="#2a1660" strokeWidth="12" strokeLinecap="round" fill="none" />
      {/* book + glow */}
      <circle cx="196" cy="206" r="46" fill="url(#rsBook)" />
      <path d="M168 212 L196 202 L226 212 L226 232 L196 222 L168 232Z" fill="#fff2d6" />
      <path d="M196 202 V222" stroke="#c98a4a" strokeWidth="1.5" />
      <path d="M174 216 L192 210 M174 222 L192 216 M200 210 L220 216 M200 216 L220 222" stroke="#c98a4a" strokeWidth="1" opacity=".7" />
      {/* lamp light on face */}
      <ellipse cx="214" cy="156" rx="14" ry="8" fill="#ffb07a" opacity=".16" />
    </svg>
  );
}

/** An acacia tree against a violet and orange African sunset. */
export function SunsetScene({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 320 160"
      preserveAspectRatio="xMaxYMid slice"
      className={className}
      role="img"
      aria-label="Illustration of an acacia tree against a purple and orange African sunset"
    >
      <defs>
        <linearGradient id="ssSky2" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1d0b4a" />
          <stop offset=".5" stopColor="#8a2a9c" />
          <stop offset=".85" stopColor="#f0629c" />
          <stop offset="1" stopColor="#ffb38a" />
        </linearGradient>
      </defs>
      <rect width="320" height="160" fill="url(#ssSky2)" />
      <g fill="#fff" opacity=".8">
        <circle cx="30" cy="22" r="1" />
        <circle cx="90" cy="34" r="1.2" />
        <circle cx="150" cy="14" r="1" />
        <circle cx="290" cy="26" r="1.2" />
      </g>
      <circle cx="210" cy="112" r="34" fill="#ffd9b0" opacity=".95" />
      <circle cx="210" cy="112" r="56" fill="#ffd9b0" opacity=".14" />
      <path d="M0 120 C60 104 110 128 170 116 C230 104 280 126 320 112 L320 160 L0 160Z" fill="#3a1060" />
      <path d="M0 140 C70 128 130 148 200 138 C260 130 300 144 320 136 L320 160 L0 160Z" fill="#150726" />
      <g fill="#0e0620">
        <path d="M232 142 L236 100 C230 92 222 88 212 84 L218 82 C228 86 234 90 238 96 L242 80 L247 81 L243 96 C248 90 256 86 266 83 L269 87 C258 90 250 96 244 104 L246 142Z" />
        <ellipse cx="240" cy="74" rx="52" ry="12" />
        <ellipse cx="212" cy="82" rx="26" ry="8" />
        <ellipse cx="272" cy="80" rx="22" ry="7" />
      </g>
    </svg>
  );
}
