import { ImageResponse } from "next/og";

/** The home-screen icon: a white "+" on black (the app's main action). Drawn as an image at any size. */
export function appIcon(px: number) {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center",
        background: "#18181b", color: "white", fontSize: px * 0.7, fontWeight: 300 }}>
        +
      </div>
    ),
    { width: px, height: px },
  );
}
