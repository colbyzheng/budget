import { getImageProps } from "next/image";

// The page background (Colby, Dec 16–17, "use an actual image"):
// - light: Wang Ximeng, "A Thousand Li of Rivers and Mountains" (1113), a section; public domain (Wikimedia Commons).
// - dark: Mong Kok neon at night, Annie Spratt, 2017; CC0 (Wikimedia Commons, from Unsplash).
// One <picture>: the browser downloads only the one for the current colour scheme. Faded into the canvas from the
// top so text never sits on the busy part, and fixed behind everything; cards stay solid, so numbers stay readable.
export function Backdrop() {
  const common = { alt: "", sizes: "100vw" };
  const { props: { srcSet: dark } } = getImageProps({ ...common, src: "/backdrops/neon.jpg", width: 2400, height: 1597 });
  const { props: light } = getImageProps({ ...common, src: "/backdrops/ink.jpg", width: 2400, height: 914 });
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcSet={dark} />
        <img {...light} alt="" className="backdrop-photo absolute bottom-0 left-0 h-[75vh] w-full object-cover" />
      </picture>
      {/* The canvas colour washes over the top of the picture, so the page's text sits on plain paper or night. */}
      <div className="absolute inset-0 bg-gradient-to-b from-canvas from-20% via-canvas/75 via-55% to-canvas/25" />
    </div>
  );
}
