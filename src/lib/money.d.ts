export type Balance = { member_id: string; net_cents: number };
export type SuggestedPayment = { from: string; to: string; cents: number };

export function parseCents(value: string | number | null | undefined): number | null;
export function equalSplit(amountCents: number, memberCount: number): number[] | null;
export function percentSplit(amountCents: number, percentages: number[]): number[] | null;
export function suggestPayments(balances: Balance[]): SuggestedPayment[];
export function formatCents(cents: number): string;
