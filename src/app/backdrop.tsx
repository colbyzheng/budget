import { getImageProps } from "next/image";

// The page background (Colby, Dec 17: "landscape / city skyline / night sky you can see on the edges"):
// - light: Li River karst peaks, Yangshuo, Guilin; Huangdan2060, 2014, CC0 (Wikimedia Commons).
// - dark: Hong Kong from Victoria Peak at night; Benjamin Ceci, 2023, CC0 (Wikimedia Commons).
// One <picture>: the browser downloads only the one for the current colour scheme. The picture fills the screen
// and shows clearly at the edges; a soft oval of canvas colour sits behind the middle, where content goes.
// Cards stay solid, so numbers stay readable.
export function Backdrop() {
  const common = { alt: "", sizes: "100vw" };
  const { props: { srcSet: dark } } = getImageProps({ ...common, src: "/backdrops/night.jpg", width: 2400, height: 1800 });
  const { props: light } = getImageProps({ ...common, src: "/backdrops/day.jpg", width: 2400, height: 1800 });
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcSet={dark} />
        <img {...light} alt="" className="backdrop-photo absolute inset-0 size-full object-cover" />
      </picture>
      <div className="backdrop-wash absolute inset-0" />
    </div>
  );
}
