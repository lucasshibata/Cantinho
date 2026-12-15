"use client";

import { useState } from "react";
import { BigButton, Icon, cn } from "@party-games/ui";
import { CardRow } from "./card-row";
import { CardView } from "./card-view";
import { Sheet } from "./sheet";
import type { Card, Input, PlayerView, TradeView } from "./types";

const cardsWord = (n: number) => `${n} ${n === 1 ? "carta" : "cartas"}`;

function nameOf(view: PlayerView, id: string): string {
  return view.players.find((p) => p.id === id)?.name ?? "?";
}

function toggleIn(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

/** Read-only list of cards in an offer; tapping one opens it. */
function OfferCards({ cards, onOpen }: { cards: Card[]; onOpen(card: Card): void }) {
  return (
    <ul className="flex flex-col gap-2">
      {cards.map((card) => (
        <li key={card.id}>
          <CardRow card={card} onClick={() => onOpen(card)} trailing="›" ariaLabel={`${card.name}. Toque para ver a carta`} />
        </li>
      ))}
    </ul>
  );
}

function OfferBox({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2 rounded-2xl bg-ink-2/85 p-3 ring-2 ring-white/20">
      <h3 className="text-lg font-black">{title}</h3>
      {children}
    </section>
  );
}

function Side({ label, cards, handCount, onOpen }: { label: string; cards: Card[]; handCount: number; onOpen(card: Card): void }) {
  const nothing = cards.length === 0 && handCount === 0;
  return (
    <div className="flex flex-col gap-2">
      <p className="text-base font-bold text-white/85">{label}</p>
      {nothing && <p className="text-base font-bold text-white/70">Nada (é um presente).</p>}
      <OfferCards cards={cards} onOpen={onOpen} />
      {handCount > 0 && (
        <p className="rounded-xl bg-white/10 px-3 py-2 text-base font-black">
          <Icon name="cards" /> {cardsWord(handCount)} da mão, à escolha de quem dá
        </p>
      )}
    </div>
  );
}

/** Incoming offer: accept (choosing the hand cards it asks for) or refuse. */
function Incoming({ trade, view, send, onOpen }: { trade: TradeView; view: PlayerView; send(input: Input): void; onOpen(card: Card): void }) {
  const [picking, setPicking] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);
  const from = nameOf(view, trade.fromId);
  const accept = (handCardIds: string[]) => send({ type: "answer_trade", tradeId: trade.id, accept: true, handCardIds });
  return (
    <OfferBox title={`${from} quer trocar com você`}>
      <Side label="Você recebe:" cards={trade.give} handCount={0} onOpen={onOpen} />
      <Side label="Você dá:" cards={trade.want} handCount={trade.wantHandCount} onOpen={onOpen} />
      {trade.problem && (
        <p className="rounded-xl bg-red-900/70 px-3 py-2 text-base font-bold" role="status">
          {trade.problem}
        </p>
      )}
      {picking ? (
        <>
          <p className="text-base font-black">
            Escolha {cardsWord(trade.wantHandCount)} da sua mão ({chosen.length}/{trade.wantHandCount}):
          </p>
          <ul className="flex flex-col gap-2">
            {view.hand.map(({ card }) => (
              <li key={card.id}>
                <CardRow
                  card={card}
                  selectable
                  selected={chosen.includes(card.id)}
                  onClick={() =>
                    setChosen((cur) =>
                      cur.includes(card.id) ? cur.filter((x) => x !== card.id) : cur.length < trade.wantHandCount ? [...cur, card.id] : cur,
                    )
                  }
                />
              </li>
            ))}
          </ul>
          <BigButton
            disabled={chosen.length !== trade.wantHandCount || trade.problem !== null}
            aria-label="Confirmar a troca"
            onClick={() => accept(chosen)}
          >
            Confirmar a troca
          </BigButton>
          <BigButton variant="ghost" aria-label="Voltar" onClick={() => setPicking(false)}>
            Voltar
          </BigButton>
        </>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <BigButton
            disabled={trade.problem !== null}
            aria-label="Aceitar a troca"
            onClick={() => (trade.wantHandCount > 0 ? setPicking(true) : accept([]))}
          >
            Aceitar
          </BigButton>
          <BigButton
            variant="danger"
            aria-label="Recusar a troca"
            onClick={() => send({ type: "answer_trade", tradeId: trade.id, accept: false, handCardIds: [] })}
          >
            Recusar
          </BigButton>
        </div>
      )}
    </OfferBox>
  );
}

function Outgoing({ trade, view, send, onOpen }: { trade: TradeView; view: PlayerView; send(input: Input): void; onOpen(card: Card): void }) {
  return (
    <OfferBox title={`Sua proposta para ${nameOf(view, trade.toId)}`}>
      <p className="text-base font-bold text-white/80">Esperando a resposta…</p>
      <Side label="Você dá:" cards={trade.give} handCount={0} onOpen={onOpen} />
      <Side label="Você pede:" cards={trade.want} handCount={trade.wantHandCount} onOpen={onOpen} />
      <BigButton variant="secondary" aria-label="Cancelar a proposta" onClick={() => send({ type: "cancel_trade", tradeId: trade.id })}>
        Cancelar a proposta
      </BigButton>
    </OfferBox>
  );
}

/** Builds a new offer: who, what I give, what I ask for. */
function Composer({ view, send, onClose }: { view: PlayerView; send(input: Input): void; onClose(): void }) {
  const [toId, setToId] = useState<string | null>(null);
  const [giveIds, setGiveIds] = useState<string[]>([]);
  const [wantIds, setWantIds] = useState<string[]>([]);
  const [handCount, setHandCount] = useState(0);
  const me = view.players.find((p) => p.id === view.meId);
  const others = view.players.filter((p) => p.id !== view.meId && !p.dead);
  const target = others.find((p) => p.id === toId) ?? null;

  if (!target) {
    return (
      <Sheet title="Trocar com quem?" onClose={onClose}>
        <p className="text-base font-bold text-white/80">Ninguém na TV fica sabendo. Só vocês dois veem a proposta.</p>
        <div className="flex flex-col gap-2">
          {others.map((p) => (
            <BigButton key={p.id} variant="secondary" aria-label={`Trocar com ${p.name}`} onClick={() => setToId(p.id)}>
              {p.isBot && <Icon name="bot" />} {p.name} · nível {p.level} · <Icon name="cards" /> {p.handCount}
            </BigButton>
          ))}
        </div>
      </Sheet>
    );
  }

  const mine: Card[] = [...view.hand.map((h) => h.card), ...(me?.equipped ?? [])];
  const empty = giveIds.length === 0 && wantIds.length === 0 && handCount === 0;
  return (
    <Sheet title={`Proposta para ${target.name}`} onClose={onClose}>
      <h3 className="text-lg font-black">Você dá</h3>
      {mine.length === 0 && <p className="text-base text-white/80">Você não tem cartas.</p>}
      <ul className="flex flex-col gap-2">
        {mine.map((card) => (
          <li key={card.id}>
            <CardRow
              card={card}
              selectable
              selected={giveIds.includes(card.id)}
              onClick={() => setGiveIds((cur) => toggleIn(cur, card.id))}
              trailing={me?.equipped.some((e) => e.id === card.id) ? "equipado" : undefined}
            />
          </li>
        ))}
      </ul>
      <h3 className="text-lg font-black">Você pede</h3>
      {target.equipped.length === 0 && <p className="text-base text-white/80">{target.name} não tem itens equipados.</p>}
      <ul className="flex flex-col gap-2">
        {target.equipped.map((card) => (
          <li key={card.id}>
            <CardRow
              card={card}
              selectable
              selected={wantIds.includes(card.id)}
              onClick={() => setWantIds((cur) => toggleIn(cur, card.id))}
            />
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-ink-2/85 p-3">
        <span className="text-base font-bold">Cartas da mão dele (ele escolhe)</span>
        <span className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Menos uma carta"
            disabled={handCount <= 0}
            onClick={() => setHandCount((n) => Math.max(0, n - 1))}
            className="min-h-12 min-w-12 rounded-xl bg-white/20 text-3xl font-black disabled:opacity-40"
          >
            −
          </button>
          <output aria-live="polite" className="w-10 text-center text-3xl font-black">
            {handCount}
          </output>
          <button
            type="button"
            aria-label="Mais uma carta"
            disabled={handCount >= target.handCount}
            onClick={() => setHandCount((n) => Math.min(target.handCount, n + 1))}
            className="min-h-12 min-w-12 rounded-xl bg-white/20 text-3xl font-black disabled:opacity-40"
          >
            +
          </button>
        </span>
      </div>
      <BigButton
        disabled={empty}
        aria-label="Enviar a proposta"
        onClick={() => {
          send({ type: "propose_trade", toId: target.id, giveIds, wantIds, wantHandCount: handCount });
          onClose();
        }}
      >
        Enviar proposta
      </BigButton>
      <BigButton variant="ghost" aria-label="Escolher outra pessoa" onClick={() => setToId(null)}>
        Escolher outra pessoa
      </BigButton>
    </Sheet>
  );
}

/** Secret trades tab: nothing here reaches the TV. */
export function TradeTab({ view, send }: { view: PlayerView; send(input: Input): void }) {
  const [composing, setComposing] = useState(false);
  const [opened, setOpened] = useState<Card | null>(null);
  const { incoming, outgoing } = view.trades;
  return (
    <div className="flex flex-col gap-3">
      <p className={cn("text-base font-bold", view.canTrade ? "text-white/85" : "text-amber-200")}>
        <Icon name="handshake" />{" "}
        {view.canTrade
          ? "Troque cartas e itens por baixo dos panos: a TV não mostra nada."
          : "Trocas só fora da briga (e vivo)."}
      </p>
      {view.notice && (
        <p className="rounded-xl bg-sky-900/80 px-3 py-2 text-base font-bold ring-2 ring-sky-300/50" role="status">
          {view.notice.text}
        </p>
      )}
      <BigButton disabled={!view.canTrade} aria-label="Nova proposta de troca" onClick={() => setComposing(true)}>
        Nova proposta
      </BigButton>
      {incoming.map((t) => (
        <Incoming key={t.id} trade={t} view={view} send={send} onOpen={setOpened} />
      ))}
      {outgoing.map((t) => (
        <Outgoing key={t.id} trade={t} view={view} send={send} onOpen={setOpened} />
      ))}
      {incoming.length === 0 && outgoing.length === 0 && (
        <p className="p-4 text-center text-lg font-bold text-white/80">Nenhuma proposta no momento.</p>
      )}
      {composing && <Composer view={view} send={send} onClose={() => setComposing(false)} />}
      {opened && (
        <Sheet title={opened.name} onClose={() => setOpened(null)}>
          <div className="flex justify-center">
            <CardView card={opened} size="xl" />
          </div>
        </Sheet>
      )}
    </div>
  );
}
