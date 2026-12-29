"use client";

import { Icon, cn } from "@party-games/ui";
import { isProperty, propertyAt, spaceOn } from "./board";
import { BID_RAISES, JAIL_FEE } from "./constants";
import { mainAction, perspective, type MainAction } from "./controller-logic";
import type { PanelProps } from "./controller-props";
import { PropertyList } from "./controller-properties";
import { Action, Deed } from "./controller-ui";
import { describeEvent, goodsText, money, waitingText } from "./text";

export interface GameProps extends PanelProps {
  openProperties(): void;
  openTrade(): void;
  /** Opens the composer with the offer on the table, swapped. */
  openCounter(): void;
  openDeed(id: number): void;
}

/** "Propor troca", and why not when it is blocked. */
function ProposeButton({ view, explain, openTrade }: GameProps) {
  return (
    <Action reason={view.proposeBlocked} explain={explain} onClick={openTrade}>
      <Icon name="handshake" /> Propor troca
    </Action>
  );
}

function TurnLinks(props: GameProps) {
  return (
    <div className="grid shrink-0 grid-cols-2 gap-2">
      <Action onClick={props.openProperties}>Construir e hipotecas</Action>
      <ProposeButton {...props} />
    </div>
  );
}

function History({ view, nameOf }: PanelProps) {
  return (
    <ul className="flex flex-col gap-1 text-base leading-tight text-white/85">
      {view.log
        .slice(-4)
        .reverse()
        .map((entry) => (
          <li key={entry.seq} className="rounded-xl bg-ink-3 px-2 py-1">
            {describeEvent(entry, nameOf)}
          </li>
        ))}
    </ul>
  );
}

function Jail(props: GameProps) {
  const { view, me, send, locked, explain } = props;
  const seat = view.seats.find((s) => s.playerId === me.id);
  return (
    <>
      <h2 className="text-center text-2xl leading-tight">Você está na Detenção</h2>
      <Action tone="main" locked={locked} onClick={() => send({ type: "roll" })}>
        <Icon name="dice" /> Tentar uma dupla
      </Action>
      <Action
        tone="good"
        locked={locked}
        reason={(seat?.cash ?? 0) < JAIL_FEE ? `Você não tem ${money(JAIL_FEE)} em dinheiro.` : null}
        explain={explain}
        onClick={() => send({ type: "jail_pay" })}
      >
        Pagar {money(JAIL_FEE)}
      </Action>
      {(seat?.jailCards ?? 0) > 0 && (
        <Action tone="good" locked={locked} onClick={() => send({ type: "jail_card" })}>
          Usar Saída Livre
        </Action>
      )}
      <TurnLinks {...props} />
    </>
  );
}

function Buy(props: GameProps) {
  const { view, me, nameOf, send, locked, explain, openProperties } = props;
  const seat = view.seats.find((s) => s.playerId === me.id);
  const space = spaceOn(view.layout, seat?.position ?? 0);
  if (!isProperty(space)) return null;
  const short = space.price - (seat?.cash ?? 0);
  return (
    <>
      {short > 0 && (
        <div className="flex shrink-0 flex-col gap-1">
          <p className="text-center text-xl text-rose-300">Faltam {money(short)}</p>
          <Action onClick={openProperties}>Levantar dinheiro com as propriedades</Action>
        </div>
      )}
      {/* Above the deed: a short phone must show both answers without scrolling. */}
      <div className="grid shrink-0 grid-cols-2 gap-2">
        <Action
          tone="main"
          locked={locked}
          reason={short > 0 ? `Faltam ${money(short)} para comprar.` : null}
          explain={explain}
          onClick={() => send({ type: "buy" })}
        >
          Comprar por {money(space.price)}
        </Action>
        <Action tone="bad" locked={locked} onClick={() => send({ type: "decline" })}>
          Recusar{view.options.auction && " (vai a leilão)"}
        </Action>
      </div>
      <Deed id={space.id} nameOf={nameOf} />
      <TurnLinks {...props} />
    </>
  );
}

function AuctionPanel({ view, me, nameOf, send, locked, explain, openDeed }: GameProps) {
  const auction = view.auction;
  if (!auction) return null;
  const cash = view.seats.find((s) => s.playerId === me.id)?.cash ?? 0;
  const leading = auction.leaderId === me.id;
  return (
    <>
      <button
        type="button"
        onClick={() => openDeed(auction.property)}
        className="min-h-11 shrink-0 touch-manipulation text-center text-2xl leading-tight"
      >
        Leilão: {propertyAt(auction.property).name} <Icon name="question" />
      </button>
      <div className={cn("shrink-0 rounded-2xl p-2 text-center", leading ? "bg-emerald-700" : "bg-ink-3")} role="status">
        <p className="text-5xl leading-none text-pop-yellow tabular-nums">{money(auction.price)}</p>
        <p className="text-xl leading-tight">
          {leading ? "Você está ganhando!" : auction.leaderId ? `${nameOf(auction.leaderId)} está ganhando` : "Sem lances"}
        </p>
      </div>
      <div className="grid shrink-0 grid-cols-3 gap-2">
        {BID_RAISES.map((raise) => {
          const total = auction.price + raise;
          return (
            <Action
              key={raise}
              tone="good"
              locked={locked}
              reason={leading ? "O lance mais alto já é seu." : total > cash ? "Você não tem esse dinheiro." : null}
              explain={explain}
              onClick={() => send({ type: "bid", price: auction.price, raise })}
              size="bid"
            >
              <span>+{raise}</span>
              <span className="text-base">{money(total)}</span>
            </Action>
          );
        })}
      </div>
      <p className="text-center text-lg">Seu dinheiro: {money(cash)}</p>
    </>
  );
}

function TradeAnswer({ view, me, nameOf, send, locked, confirm, openCounter }: GameProps) {
  const trade = view.myTrade;
  if (!trade) return null;
  const { iGive, iGet, otherId } = perspective(trade, me.id);
  const answer = (accept: boolean) => send({ type: "answer", tradeId: trade.id, accept });
  return (
    <>
      <h2 className="text-center text-2xl leading-tight">{nameOf(otherId)} propõe uma troca</h2>
      <Terms give={goodsText(iGive)} get={goodsText(iGet)} />
      <Action
        tone="main"
        locked={locked}
        onClick={() =>
          confirm({
            title: "Aceitar a troca?",
            text: `Você dá ${goodsText(iGive)} e recebe ${goodsText(iGet)}.`,
            label: "Aceitar",
            onConfirm: () => answer(true),
          })
        }
      >
        Aceitar
      </Action>
      <Action tone="bad" locked={locked} onClick={() => answer(false)}>
        Recusar
      </Action>
      <Action onClick={openCounter}>Fazer contraproposta</Action>
    </>
  );
}

function Terms({ give, get }: { give: string; get: string }) {
  return (
    <dl className="shrink-0 rounded-2xl bg-ink-3 p-3 text-xl leading-tight">
      <dt className="text-base text-rose-300">Você dá</dt>
      <dd>{give}</dd>
      <dt className="mt-2 text-base text-emerald-300">Você recebe</dt>
      <dd>{get}</dd>
    </dl>
  );
}

function TradeWait({ view, me, nameOf }: GameProps) {
  if (!view.myTrade) return null;
  const { iGive, iGet, otherId } = perspective(view.myTrade, me.id);
  return (
    <>
      <h2 className="text-center text-2xl leading-tight">Esperando {nameOf(otherId)} responder…</h2>
      <Terms give={goodsText(iGive)} get={goodsText(iGet)} />
    </>
  );
}

function DebtPanel(props: GameProps) {
  const { view, nameOf, send, locked, confirm, explain, openTrade, openDeed } = props;
  const debt = view.debt;
  if (!debt) return null;
  const to = debt.creditorIds.length === 0 ? "ao banco" : `a ${debt.creditorIds.map(nameOf).join(", ")}`;
  return (
    <>
      <div className="shrink-0 rounded-2xl bg-rose-700 p-2 text-center leading-tight">
        <p className="text-3xl">Faltam {money(debt.missing)}</p>
        <p className="text-lg">
          Dívida de {money(debt.total)} {to}
        </p>
        <p className="text-base">Dá para levantar até {money(view.maxRaise)}</p>
      </div>
      <Action
        tone="main"
        locked={locked}
        onClick={() =>
          confirm({
            title: "Resolver agora?",
            text: "O jogo vende e hipoteca só o necessário. Se nem vendendo tudo der para pagar, você vai à falência.",
            label: "Resolver agora",
            onConfirm: () => send({ type: "liquidate" }),
          })
        }
      >
        Resolver agora
      </Action>
      {view.proposeBlocked === null && (
        <Action explain={explain} onClick={openTrade}>
          <Icon name="handshake" /> Propor troca
        </Action>
      )}
      <PropertyList {...props} only={["sell", "mortgage"]} onOpen={openDeed} />
    </>
  );
}

function Panel({ action, ...props }: GameProps & { action: MainAction }) {
  const { view, send, locked, nameOf } = props;
  switch (action) {
    case "tv":
      return (
        <p role="status" className="flex flex-col items-center gap-3 py-10 text-center text-3xl leading-tight text-pop-yellow">
          <Icon name="eye" className="text-6xl" />
          {view.phase === "order" ? "Sorteando a ordem. Olhe para a TV!" : "Olhe para a TV!"}
        </p>
      );
    case "roll":
      return (
        <>
          <Action tone="main" locked={locked} size="huge" onClick={() => send({ type: "roll" })}>
            <Icon name="dice" /> Rolar os dados
          </Action>
          <TurnLinks {...props} />
        </>
      );
    case "jail":
      return <Jail {...props} />;
    case "buy":
      return <Buy {...props} />;
    case "free":
      return (
        <>
          <Action tone="main" locked={locked} size="huge" onClick={() => send({ type: view.again ? "roll" : "end" })}>
            {view.again ? (
              <>
                <Icon name="dice" /> Rolar de novo
              </>
            ) : (
              "Encerrar turno"
            )}
          </Action>
          <TurnLinks {...props} />
          <History {...props} />
        </>
      );
    case "auction":
      return <AuctionPanel {...props} />;
    case "trade_answer":
      return <TradeAnswer {...props} />;
    case "trade_wait":
      return <TradeWait {...props} />;
    case "debt":
      return <DebtPanel {...props} />;
    default:
      return (
        <>
          <p role="status" className="py-3 text-center text-2xl leading-tight">
            {waitingText(view, nameOf)}
          </p>
          <History {...props} />
        </>
      );
  }
}

/** The "Jogo" tab: only what is valid now. */
export function GamePanel(props: GameProps) {
  return <Panel {...props} action={mainAction(props.view, props.me.id)} />;
}
