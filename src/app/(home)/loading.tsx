import { HomeSkeleton, pageFrame } from "../skeletons";

// In a route group so it wraps Home only: at the root it would also stand in for every other page while it loads.
export default function Loading() {
  return <main className={pageFrame}><HomeSkeleton /></main>;
}
