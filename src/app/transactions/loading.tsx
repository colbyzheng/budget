import { pageFrame, TransactionsSkeleton } from "../skeletons";
import { TransactionsHeader } from "./header";

export default function Loading() {
  return <main className={pageFrame}><TransactionsHeader /><TransactionsSkeleton /></main>;
}
