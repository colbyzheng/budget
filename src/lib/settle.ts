// When an owed expense is settled (Colby, #19): once its linked paybacks cover the friends' share (owedCents),
// not the whole expense. settledAt is the manual override: "Mark settled" for cash or off-app paybacks.
export type Owed = { owedCents: number; reimbursedCents: number; settledAt?: Date | string | null };

export const owedLeft = (e: Owed) => Math.max(0, e.owedCents - e.reimbursedCents);
export const isSettled = (e: Owed) => e.settledAt != null || owedLeft(e) === 0;
