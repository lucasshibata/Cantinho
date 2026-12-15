/**
 * Card illustrations (apps/web/public/dungeon-brawl/cartas/<id>.webp, 320x320, transparent).
 * Cut from the sheets described in art-prompts.md. Cards not listed here render without art.
 */
export const CARDS_WITH_ART: ReadonlySet<string> = new Set([
  // F01
  "pombo-de-praca",
  "boleto-vencido",
  "sindico-do-apocalipse",
  "mosquito-de-madrugada",
  "vira-lata-pidao",
  "barata-voadora",
  "telemarketing",
  "crianca-birrenta",
  "flanelinha",
  "tiozao-do-zap",
  "fiscal-de-camelo",
  "ex-mal-resolvido",
  // F02
  "gamba-do-quintal",
  "motoboy-apressado",
  "fila-do-posto",
  "cunhado-palestrinha",
  "coach-de-prosperidade",
  "pagodeiro-do-vizinho",
  "gerente-do-banco",
  "cachorro-do-vizinho",
  "vendedor-de-consorcio",
  "enxame-de-marimbondos",
  "atendente-de-cartorio",
  "fantasma-da-assembleia",
  // F03
  "sogra-de-plantao",
  "onibus-lotado",
  "granizo-no-carro-novo",
  "trio-eletrico-desgovernado",
  "leao-do-imposto",
  "fatura-do-cartao",
  "monstro-penetra",
  "monstro-visita-sem-aviso",
  "monstro-parente-de-surpresa",
  // F04
  "maldicao-wifi-caiu",
  "maldicao-conta-de-luz",
  "maldicao-multa-do-sindico",
  "maldicao-calcada-molhada",
  "maldicao-gripe-de-verao",
  "maldicao-grupo-da-familia",
  "maldicao-esqueci-a-senha",
  "maldicao-teste-de-dna",
  "maldicao-pneu-furado",
  "maldicao-fila-do-banco",
]);

/** URL of a card's illustration, or null when it has none yet. */
export function cardArtUrl(cardId: string): string | null {
  return CARDS_WITH_ART.has(cardId) ? `/dungeon-brawl/cartas/${cardId}.webp` : null;
}
