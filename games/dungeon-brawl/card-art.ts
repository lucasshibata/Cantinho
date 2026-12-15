import type { CardKind } from "./types";

/**
 * Card illustrations (apps/web/public/dungeon-brawl/cartas/<id>.webp, 320x320, transparent),
 * cut from the generated sheets F01 to F11. Cards not listed here render without art.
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
  // F05
  "mod-bombado",
  "mod-de-ressaca",
  "mod-mau-humor",
  "mod-fome-de-segunda",
  "mod-cargo-de-chefia",
  "mod-turbinado",
  "mod-soninho",
  "mod-sem-bateria",
  "mod-resfriadao",
  "mod-fantasia-de-bebe",
  // F06
  "classe-brigao",
  "classe-despachante",
  "classe-catador",
  "classe-camelo",
  "raca-elfo",
  "raca-draconato",
  "raca-goblin",
  "raca-humano",
  // F07
  "capacete-de-panela",
  "colete-de-isopor",
  "chinelo-de-dedo",
  "geladeira-nas-costas",
  "vassoura-de-duas-maos",
  "capacete-de-obra",
  "chapeu-de-festa-junina",
  "touca-de-banho",
  "viseira-de-soldador",
  "coroa-de-papelao",
  // F08
  "bone-aba-reta",
  "jaqueta-de-courino",
  "colete-refletivo",
  "cobertor-de-oncinha",
  "armadura-de-latas",
  "freezer-horizontal",
  "chuteira-furada",
  "galocha-de-pedreiro",
  "meia-com-sandalia",
  "patins-de-quatro-rodas",
  // F09
  "tenis-da-feira",
  "patinete-eletrico",
  "rolo-de-macarrao",
  "panela-de-pressao",
  "frigideira-de-ferro",
  "tampa-de-lixeira",
  "violao-desafinado",
  "escada-de-pedreiro",
  "carrinho-de-supermercado",
  "churrasqueira-portatil",
  // F10
  "pocao-energetico",
  "pocao-sebo-nas-canelas",
  "pocao-cafe-coado",
  "pocao-marmita",
  "pocao-caldo-de-cana",
  "pocao-feijoada",
  "pocao-desculpa-esfarrapada",
  "pocao-olha-o-rapa",
  "pocao-rifa-do-bairro",
  "pocao-fofoca-quente",
  // F11
  "nivel-pix-errado",
  "nivel-promocao",
  "nivel-cashback",
  "nivel-vovo-mandou",
  "nivel-restituicao",
  "nivel-sorteio-condominio",
]);

/** URL of a card's illustration, or null when it has none yet. */
export function cardArtUrl(cardId: string): string | null {
  return CARDS_WITH_ART.has(cardId) ? `/dungeon-brawl/cartas/${cardId}.webp` : null;
}

/**
 * Banner behind a card row (apps/web/public/dungeon-brawl/faixas/<kind>.webp, 540x120).
 * Each is a left cap with the medallion (BANNER_SLICE.left px), a middle piece that tiles
 * (BANNER_SLICE.mid px) and a right cap (BANNER_SLICE.right px), drawn with border-image.
 */
export const BANNER_SLICE = { left: 260, mid: 160, right: 120, height: 120 } as const;

export function bannerUrl(kind: CardKind): string {
  return `/dungeon-brawl/faixas/${kind}.webp`;
}
