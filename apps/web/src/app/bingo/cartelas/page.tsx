import { PrintSheet } from "./print-loader";

export const metadata = { title: "Cartelas de bingo" };

/** Cartelas de papel do Bingo, para imprimir ou salvar em PDF. */
export default function BingoCardsPage() {
  return <PrintSheet />;
}
