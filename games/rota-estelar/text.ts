import { LAST_ORBIT, PLANET, PORTAL, isSafe, type Position } from "./board";
import { MAX_MISSED_TURNS, QUICK_SHIPS } from "./constants";
import type { MatchOptions, MoveOption, Outcome } from "./types";

type NameOf = (id: string) => string;

export function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? "Ninguém";
  return `${names.slice(0, -1).join(", ")} e ${names.at(-1) ?? ""}`;
}

export const OPTIONS: readonly { key: keyof MatchOptions; label: string; hint: string }[] = [
  { key: "quick", label: "Partida rápida", hint: `Cada um joga com ${QUICK_SHIPS} naves, e uma já começa na plataforma de lançamento.` },
  { key: "field", label: "Campo de força", hint: "2 ou mais naves suas na mesma casa comum bloqueiam a passagem dos outros." },
  { key: "fullRanking", label: "Classificação completa", hint: "A partida segue depois do primeiro vencedor, até restar um." },
];

export const REMOVED_TEXT = `Você saiu desta partida: ${MAX_MISSED_TURNS} turnos seguidos com o tempo esgotado.`;

export interface Notice {
  tone: "good" | "bad" | "plain";
  title: string;
  detail: string;
}

const owners = (move: MoveOption, nameOf: NameOf) => joinNames([...new Set(move.captured.map((c) => nameOf(c.playerId)))]);

/** What just happened, in a few words; null for a plain walk. */
export function describeOutcome(outcome: Outcome, nameOf: NameOf): Notice | null {
  const who = nameOf(outcome.playerId);
  const { move } = outcome;
  if (outcome.kind === "third_six") return { tone: "bad", title: "Terceiro 6 seguido!", detail: `${who} perdeu a vez.` };
  if (!move) return { tone: "plain", title: "Sem movimento", detail: outcome.extra ? "Mas o 6 vale outro lançamento." : `${who} passou a vez.` };
  if (outcome.finished) return { tone: "good", title: "Missão completa!", detail: `${who} levou todas as naves ao Portal.` };
  if (move.captured.length > 0) {
    const ships = move.captured.length === 1 ? "uma nave" : `${move.captured.length} naves`;
    return { tone: "bad", title: "Captura!", detail: `${who} mandou ${ships} de volta: ${owners(move, nameOf)}.` };
  }
  if (move.to === PORTAL) return { tone: "good", title: "Chegou ao Portal!", detail: `Mais uma nave de ${who}.` };
  if (move.from === PLANET) return { tone: "good", title: "Lançamento!", detail: `${who} pôs uma nave em órbita.` };
  if (outcome.extra) return { tone: "plain", title: "Tirou 6!", detail: `${who} joga outra vez.` };
  return null;
}

/** What a choice does, for the buttons of the phone. */
export function describeMove(move: MoveOption, position: Position, nameOf: NameOf): string {
  if (move.captured.length > 0) return `Captura ${owners(move, nameOf)}`;
  if (move.from === PLANET) return "Lança do planeta";
  if (move.to === PORTAL) return "Chega ao Portal";
  if (move.to > LAST_ORBIT) return move.from > LAST_ORBIT ? "Avança no túnel" : "Entra no túnel";
  if (isSafe(position, move.to)) return "Casa segura";
  return `Anda ${move.to - move.from}`;
}
