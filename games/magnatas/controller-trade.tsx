"use client";

import { Icon, cn } from "@party-games/ui";
import { ICON, rowFrame } from "./art";
import { propertyAt } from "./board";
import { canSendDraft, clampGoods, limitsOf, toggleProperty, type Draft } from "./controller-logic";
import type { PanelProps } from "./controller-props";
import { Action, chip } from "./controller-ui";
import { Sign } from "./look";
import { goodsText, money } from "./text";
import { propertyColor } from "./theme";
import type { Goods } from "./types";

const CASH_STEPS = [10, 50, 100] as const;
const SMALL = {
  className: cn(chip().className, "min-h-11 min-w-11 touch-manipulation px-1 text-lg active:brightness-75 disabled:opacity-30"),
  style: chip().style,
};

interface SideProps {
  title: string;
  ownerId: string;
  goods: Goods;
  onChange(goods: Goods): void;
  view: PanelProps["view"];
  explain(message: string): void;
}

function Side({ title, ownerId, goods, onChange, view, explain }: SideProps) {
  const limits = limitsOf(view, ownerId);
  const owned = view.properties.filter((p) => p.ownerId === ownerId);
  const setCash = (cash: number) => onChange(clampGoods({ ...goods, cash }, limits));
  return (
    <fieldset className="flex min-w-0 shrink-0 flex-col gap-2 p-1" style={rowFrame()}>
      <legend className="float-left w-full text-xl leading-tight text-pop-yellow">{title}</legend>
      <label className="flex items-center gap-2 text-lg">
        $
        <input
          type="number"
          inputMode="numeric"
          min={0}
          max={limits.cash}
          value={goods.cash === 0 ? "" : goods.cash}
          placeholder="0"
          onChange={(e) => setCash(Number(e.target.value))}
          className="min-h-11 w-full min-w-0 rounded-xl bg-white px-2 text-xl text-ink"
        />
        <span className="shrink-0 text-base text-white/70">de {money(limits.cash)}</span>
      </label>
      <div className="grid grid-cols-4 gap-1">
        {CASH_STEPS.map((step) => (
          <button key={step} type="button" {...SMALL} disabled={goods.cash >= limits.cash} onClick={() => setCash(goods.cash + step)}>
            +{step}
          </button>
        ))}
        <button type="button" {...SMALL} disabled={goods.cash === 0} onClick={() => setCash(0)}>
          Zerar
        </button>
      </div>
      {limits.jailCards > 0 && (
        <div className="flex items-center gap-2 text-lg">
          <span className="flex-1">Saída Livre</span>
          <button type="button" aria-label="Menos uma Saída Livre" {...SMALL} disabled={goods.jailCards === 0} onClick={() => onChange({ ...goods, jailCards: goods.jailCards - 1 })}>
            −
          </button>
          <span className="w-6 text-center text-xl tabular-nums">{goods.jailCards}</span>
          <button type="button" aria-label="Mais uma Saída Livre" {...SMALL} disabled={goods.jailCards >= limits.jailCards} onClick={() => onChange({ ...goods, jailCards: goods.jailCards + 1 })}>
            +
          </button>
        </div>
      )}
      <ul className="flex flex-col gap-1">
        {owned.map((p) => {
          const locked = view.untradable.includes(p.id);
          const on = goods.properties.includes(p.id);
          return (
            <li key={p.id}>
              <button
                type="button"
                aria-pressed={on}
                aria-disabled={locked}
                onClick={() =>
                  locked
                    ? explain("Há construções neste grupo: venda-as antes de trocar.")
                    : onChange(toggleProperty(goods, p.id))
                }
                className={cn(
                  "flex min-h-11 w-full touch-manipulation items-center gap-2 rounded-xl px-2 text-left text-lg leading-tight",
                  on ? "bg-emerald-700" : "bg-ink",
                  locked && "opacity-40",
                )}
                style={{ borderLeft: `0.6rem solid ${propertyColor(propertyAt(p.id))}` }}
              >
                <span className="min-w-0 flex-1">
                  {propertyAt(p.id).name}
                  {p.mortgaged && <span className="text-rose-300"> (hipotecada)</span>}
                  {locked && <span className="block text-sm">Grupo com construções</span>}
                </span>
                {locked ? <Icon name="lock" /> : on && <Icon name="check" />}
              </button>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}

interface ComposerProps extends PanelProps {
  draft: Draft;
  onDraft(draft: Draft): void;
  /** Set when answering with a counteroffer. */
  counterId: number | null;
  onClose(): void;
}

export function TradeComposer({ view, me, nameOf, send, locked, explain, draft, onDraft, counterId, onClose }: ComposerProps) {
  const partners = view.seats.filter((s) => !s.out && s.playerId !== me.id);
  const give = clampGoods(draft.give, limitsOf(view, me.id));
  const want = clampGoods(draft.want, limitsOf(view, draft.toId));
  const ready = canSendDraft({ toId: draft.toId, give, want });
  const submit = () => {
    send(
      counterId === null
        ? { type: "propose", toId: draft.toId, give, want }
        : { type: "counter", tradeId: counterId, give, want },
    );
    onClose();
  };
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex shrink-0 items-center gap-2">
        <h2 className="min-w-0 flex-1 text-xl leading-tight">
          {counterId === null ? "Propor troca" : `Contraproposta para ${nameOf(draft.toId)}`}
        </h2>
        <button type="button" onClick={onClose} {...SMALL} aria-label="Fechar a troca">
          <Sign src={ICON.no} />
        </button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
        {counterId === null && (
          <>
            <p className="text-base text-white/70">Restam {view.proposalsLeft} propostas neste turno.</p>
            <div role="group" aria-label="Com quem trocar" className="flex shrink-0 flex-wrap gap-1">
              {partners.map((s) => (
                <button
                  key={s.playerId}
                  type="button"
                  aria-pressed={draft.toId === s.playerId}
                  onClick={() => onDraft({ toId: s.playerId, give: draft.give, want: { cash: 0, properties: [], jailCards: 0 } })}
                  className={cn(
                    "min-h-11 min-w-[30%] flex-1 touch-manipulation truncate px-1 text-base",
                    chip().className,
                  )}
                  style={chip(draft.toId === s.playerId).style}
                >
                  {nameOf(s.playerId)}
                </button>
              ))}
            </div>
          </>
        )}
        {draft.toId !== "" && (
          <>
            <Side title="Você dá" ownerId={me.id} goods={give} onChange={(g) => onDraft({ ...draft, give: g })} view={view} explain={explain} />
            <Side title="Você recebe" ownerId={draft.toId} goods={want} onChange={(g) => onDraft({ ...draft, want: g })} view={view} explain={explain} />
          </>
        )}
      </div>
      {draft.toId !== "" && (
        <p className="max-h-16 shrink-0 overflow-y-auto text-base leading-tight">
          Você dá <span className="text-pop-yellow">{goodsText(give)}</span> e recebe{" "}
          <span className="text-pop-yellow">{goodsText(want)}</span>.
        </p>
      )}
      <Action
        tone="main"
        locked={locked}
        reason={ready ? null : "Escolha com quem trocar e o que entra na troca."}
        explain={explain}
        onClick={submit}
      >
        <Sign src={ICON.trade} /> Enviar proposta
      </Action>
    </div>
  );
}
