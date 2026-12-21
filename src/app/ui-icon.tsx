/** A stroked icon on a 20×20 grid. Drawn, not typed, so it sits in the exact centre of its box
 *  (a typed "+" sits on the text baseline and looks off). */
export function Icon({ d, size = 20, stroke = 2 }: { d: string; size?: number; stroke?: number }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor"
      strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}
