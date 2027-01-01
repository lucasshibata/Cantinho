import { ACTION_RULES } from "./constants";
import { CHARACTER_WITH_ARTICLE, declarationText, type NameOf } from "./text";
import type { ActionInfo, ActionOption, LossReason, PlayerView, SeatInfo } from "./types";

/* Pure decisions of the phone screen. */

export const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** Names for sentences; I am "você" (capitalize the sentence afterwards). */
export function namer(seats: readonly Pick<SeatInfo, "playerId" | "name">[], meId: string): NameOf {
  return (id) => (id === meId ? "você" : (seats.find((s) => s.playerId === id)?.name ?? "alguém"));
}

/** Only the valid actions, split in the two groups of the screen. */
export function groupActions(actions: readonly ActionOption[]): { general: ActionOption[]; claims: ActionOption[] } {
  return {
    general: actions.filter((a) => ACTION_RULES[a.kind].character === null),
    claims: actions.filter((a) => ACTION_RULES[a.kind].character !== null),
  };
}

/** What is on the table: the block when it is the claim being judged, otherwise the declaration. */
export function claimSentence(action: ActionInfo, nameOf: NameOf): string {
  if (action.block) {
    return capitalize(`${nameOf(action.block.byId)} bloqueia dizendo ter ${CHARACTER_WITH_ARTICLE[action.block.character]}`);
  }
  return capitalize(declarationText(action, nameOf));
}

/** One short line for the top strip. */
export function statusText(view: PlayerView, meId: string): string {
  const nameOf = namer(view.seats, meId);
  if (view.paused) return "Jogo pausado";
  const turn = view.turnId === meId ? "Sua vez" : view.turnId ? `Vez de ${nameOf(view.turnId)}` : "Porto Sino";
  switch (view.phase) {
    case "react":
      if (view.react) return "Reaja!";
      return view.window?.stage === "block" ? "Hora do bloqueio" : "Alguém contesta?";
    case "reveal":
      return "Contestação";
    case "lose":
      if (view.mustLose) return "Sua escolha";
      return view.loss ? capitalize(`${nameOf(view.loss.playerId)} escolhe a carta`) : turn;
    case "exchange":
      return view.exchange ? "Troque suas cartas" : turn;
    default:
      return turn;
  }
}

/** Why I cannot act while a window is open. */
export function waitingText(view: PlayerView, meId: string): { title: string; detail: string } {
  const nameOf = namer(view.seats, meId);
  const mine = view.seats.find((s) => s.playerId === meId);
  const target = view.action?.targetId ?? null;
  let detail = "";
  if (mine?.reaction === "passed") detail = "Você deixou passar.";
  else if (view.window?.stage === "block" && target && target !== meId) detail = `Só ${nameOf(target)} pode bloquear.`;
  return { title: "Esperando os outros", detail };
}

export function lossText(reason: LossReason): string {
  switch (reason) {
    case "coup":
      return "Você levou um Golpe.";
    case "strike":
      return "A Sombra pegou você.";
    case "wrong_challenge":
      return "Você contestou, mas a carta era verdadeira.";
    case "bluff":
      return "Seu blefe foi descoberto.";
  }
}

/** Changes every time the game starts waiting for me; null while it does not. */
export function attentionKey(view: PlayerView): string | null {
  if (view.paused || view.spectator) return null;
  if (view.mustLose) return `lose:${view.match}:${view.turnSeq}:${view.hand.length}`;
  if (view.exchange) return `exchange:${view.match}:${view.turnSeq}`;
  if (view.react) return `react:${view.match}:${view.react.seq}`;
  if (view.actions.length > 0) return `turn:${view.match}:${view.turnSeq}`;
  return null;
}

/** Marks or unmarks an id, never more than `max` (choosing one replaces when `max` is 1). */
export function toggleChoice(chosen: readonly string[], id: string, max: number): string[] {
  if (chosen.includes(id)) return chosen.filter((c) => c !== id);
  if (max === 1) return [id];
  return chosen.length < max ? [...chosen, id] : [...chosen];
}
