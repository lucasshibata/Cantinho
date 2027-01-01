import { INN_NAMES, INNS, PATH, VILLAGE_NAME, type AwardId, type Category, type SpaceKind, type ViewKind, RICE_COINS, SPRING_POINTS, TEMPLE_MAX, TEMPLE_MIN, MEAL_POINTS, VIEW_PARTS } from "./config";

/** Names shared by the TV, the phone and the tutorial (pt-BR). */
export const SPACE_NAMES: Readonly<Record<SpaceKind, string>> = {
  village: "Vila",
  inn: "Hospedaria",
  market: "Mercado",
  rice: "Arrozal",
  temple: "Santuário",
  spring: "Fonte termal",
  encounter: "Encontro",
  bamboo: "Bambuzal",
  mountain: "Montanha",
  sea: "Mar",
};
const viewHint = (view: ViewKind) => `Revela uma parte da pintura (${VIEW_PARTS[view]} partes)`;
/** What each space offers, in one line. */
export const SPACE_HINTS: Readonly<Record<SpaceKind, string>> = {
  village: "Início da viagem",
  inn: `Escolha um prato: ${MEAL_POINTS} pontos`,
  market: "Compre lembranças para a coleção",
  rice: `Ganhe ${RICE_COINS} moedas`,
  temple: `Ofereça de ${TEMPLE_MIN} a ${TEMPLE_MAX} moedas: 1 ponto cada`,
  spring: `Ganhe ${SPRING_POINTS.join(" ou ")} pontos`,
  encounter: "Um viajante traz uma surpresa",
  bamboo: viewHint("bamboo"),
  mountain: viewHint("mountain"),
  sea: viewHint("sea"),
};
export const CATEGORY_NAMES: Readonly<Record<Category, string>> = {
  ceramics: "Cerâmica",
  sweets: "Doces",
  fabrics: "Tecidos",
  amulets: "Amuletos",
};
export const AWARD_TEXTS: Readonly<Record<AwardId, { title: string; detail: string }>> = {
  meals: { title: "Melhor apetite", detail: "Mais moedas gastas em refeições" },
  springs: { title: "Alma lavada", detail: "Mais visitas a fontes termais" },
  encounters: { title: "Boa companhia", detail: "Mais encontros no caminho" },
  souvenirs: { title: "Mala cheia", detail: "Mais lembranças" },
  bamboo: { title: "Pintura do bambuzal", detail: "Completou a paisagem antes de todos" },
  mountain: { title: "Pintura da montanha", detail: "Completou a paisagem antes de todos" },
  sea: { title: "Pintura do mar", detail: "Completou a paisagem antes de todos" },
  temple: { title: "Devoção", detail: "Mais moedas oferecidas nos santuários" },
};

/** "Mercado", or the proper name of the inns and of the village. */
export function placeName(position: number): string {
  if (position === 0) return VILLAGE_NAME;
  const inn = INNS.indexOf(position);
  if (inn >= 0) return INN_NAMES[inn] ?? SPACE_NAMES.inn;
  return SPACE_NAMES[PATH[position]?.kind ?? "village"];
}
export const plural = (n: number, one: string, many: string) => `${n} ${Math.abs(n) === 1 ? one : many}`;
