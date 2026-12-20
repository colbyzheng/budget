import { BalancesSkeleton, pageFrame } from "../skeletons";

export default function Loading() {
  return <main className={pageFrame}><h1 className="mb-6 text-3xl font-bold tracking-tight">Balances</h1><BalancesSkeleton /></main>;
}
