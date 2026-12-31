/** Chips in pt-BR: 1250 -> "1.250". */
export const chips = (amount: number): string => Math.round(amount).toString().replace(/\B(?=(\d{3})+$)/g, ".");
