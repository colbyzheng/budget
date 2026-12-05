import { appIcon } from "@/lib/app-icon";

// iPhone "Add to Home Screen" uses this one (iOS wants a 180×180 PNG).
export const size = { width: 180, height: 180 };
export const contentType = "image/png";
export default function AppleIcon() {
  return appIcon(180);
}
