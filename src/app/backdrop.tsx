// The page background (Colby, Dec 16): light mode is a Chinese ink-wash landscape (shan shui): ridges fading
// into mist, a red sun like a seal. Dark mode is a Hong Kong neon night: a skyline under pink and cyan glow.
// Fixed behind everything; cards stay solid so numbers stay readable. Drawn once on the server, no images.

/** A ridge line across the 1440-wide box: a few sine waves added up, so it looks hand-drawn but is the same every render. */
function ridge(base: number, height: number, seed: number): string {
  const pts: string[] = [];
  for (let x = 0; x <= 1440; x += 24) {
    const y = base - height * (0.55 * Math.sin(x / 210 + seed) + 0.3 * Math.sin(x / 83 + seed * 2.3) + 0.15 * Math.sin(x / 31 + seed * 5.1));
    pts.push(`${x},${y.toFixed(1)}`);
  }
  return `M0,900 L${pts.join(" L")} L1440,900 Z`;
}

/** Skyline blocks: widths and heights from a fixed sequence so they don't change between renders. */
function skyline() {
  const blocks: { x: number; w: number; h: number }[] = [];
  for (let x = 0, i = 0; x < 1440; i++) {
    const w = 38 + ((i * 37) % 54), h = 90 + ((i * 71) % 230);
    blocks.push({ x, w, h });
    x += w + 4;
  }
  return blocks;
}

export function Backdrop() {
  const ridges = [
    { d: ridge(560, 120, 1), o: 0.07 },
    { d: ridge(650, 110, 4), o: 0.1 },
    { d: ridge(740, 90, 7), o: 0.14 },
    { d: ridge(820, 70, 2.5), o: 0.2 },
  ];
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {/* Light: ink wash */}
      <svg className="backdrop-ink absolute inset-x-0 bottom-0 h-[70vh] w-full" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMax slice">
        <defs>
          {ridges.map((_, i) => (
            <linearGradient key={i} id={`mist${i}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#2a3442" stopOpacity="1" />
              <stop offset="0.7" stopColor="#2a3442" stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>
        {ridges.map((r, i) => <path key={i} d={r.d} fill={`url(#mist${i})`} opacity={r.o} />)}
      </svg>
      {/* Red sun and three birds, up in the corner where no numbers sit. */}
      <div className="backdrop-ink absolute right-[6%] max-sm:!hidden top-[3.5rem] size-24 rounded-full bg-[#c8402f] opacity-[0.13]" />
      <svg className="backdrop-ink absolute right-[14%] max-sm:!hidden top-[5rem] h-10 w-24" viewBox="0 0 100 40">
        <g stroke="#2a3442" strokeWidth="2" fill="none" opacity="0.25" strokeLinecap="round">
          <path d="M10 20 q8 -7 16 0 q8 -7 16 0" /><path d="M55 8 q6 -5 12 0 q6 -5 12 0" /><path d="M40 34 q5 -4 10 0 q5 -4 10 0" />
        </g>
      </svg>
      {/* Dark: neon night */}
      <div className="backdrop-neon absolute inset-0">
        <div className="absolute -left-40 top-[-10%] size-[42rem] rounded-full bg-[#ff3d9a] opacity-[0.10] blur-[120px]" />
        <div className="absolute -right-40 top-[20%] size-[38rem] rounded-full bg-[#22d3ee] opacity-[0.09] blur-[120px]" />
        <svg className="absolute inset-x-0 bottom-0 h-[38vh] w-full" viewBox="0 0 1440 400" preserveAspectRatio="xMidYMax slice">
          <defs>
            <linearGradient id="city" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#0b1022" stopOpacity="0.2" />
              <stop offset="1" stopColor="#0b1022" stopOpacity="1" />
            </linearGradient>
          </defs>
          {skyline().map((b, i) => (
            <g key={i}>
              <rect x={b.x} y={400 - b.h} width={b.w} height={b.h} fill="url(#city)" />
              {/* A few lit windows, pink or cyan */}
              {i % 3 === 0 && <rect x={b.x + 8} y={400 - b.h + 18} width="6" height="4" fill={i % 2 ? "#22d3ee" : "#ff3d9a"} opacity="0.55" />}
              {i % 4 === 1 && <rect x={b.x + b.w - 16} y={400 - b.h + 40} width="6" height="4" fill="#fbbf24" opacity="0.4" />}
            </g>
          ))}
          <rect x="0" y="398" width="1440" height="2" fill="#ff3d9a" opacity="0.35" />
        </svg>
      </div>
    </div>
  );
}
