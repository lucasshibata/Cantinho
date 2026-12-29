"use client";

import { Icon, cn } from "@party-games/ui";
import { ART, ICON, noteFrame, propertyArt, rowFrame } from "./art";
import { isProperty, propertyAt, spaceOn } from "./board";
import { AUCTION_COMMISSION_PERCENT, BID_RAISES, JAIL_FEE, auctionCommission } from "./constants";
import { mainAction, perspective, type MainAction } from "./controller-logic";
import type { PanelProps } from "./controller-props";
import { PropertyList } from "./controller-properties";
import { Action, Deed } from "./controller-ui";
import { Art, Mark, Mascot, Sign } from "./look";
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
    <Action tone="trade" reason={view.proposeBlocked} explain={explain} onClick={openTrade}>
      <Sign src={ICON.trade} /> Propor troca
    </Action>
  );
}

function TurnLinks(props: GameProps) {
  return (
    <div className="grid shrink-0 grid-cols-2 gap-2">
      <Action onClick={props.openProperties}>
        <Sign src={ICON.build} /> Construir e hipotecas
      </Action>
      <ProposeButton {...props} />
    </div>
  );
}

function History({ view, nameOf }: PanelProps) {
  return (
    <ul className="flex flex-col gap-1 text-base leading-tight text-ink">
      {view.log
        .slice(-4)
        .reverse()
        .map((entry) => (
          <li key={entry.seq} className="px-2" style={noteFrame()}>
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
      <h2 className="shrink-0 text-center text-2xl leading-tight">
        <Mark src={ART.jail} /> Você está na Detenção
      </h2>
      <Action tone="main" locked={locked} onClick={() => send({ type: "roll" })}>
        <Sign src={ICON.roll} /> Tentar uma dupla
      </Action>
      <Action
        tone="good"
        locked={locked}
        reason={(seat?.cash ?? 0) < JAIL_FEE ? `Você não tem ${money(JAIL_FEE)} em dinheiro.` : null}
        explain={explain}
        onClick={() => send({ type: "jail_pay" })}
      >
        <Sign src={ICON.bail} /> Pagar {money(JAIL_FEE)}
      </Action>
      {(seat?.jailCards ?? 0) > 0 && (
        <Action tone="good" locked={locked} onClick={() => send({ type: "jail_card" })}>
          <Sign src={ART.key} /> Usar Saída Livre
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
          <Action onClick={openProperties}>
            <Sign src={ICON.mortgage} /> Levantar dinheiro com as propriedades
          </Action>
        </div>
      )}
      {/* Above the deed: a short phone must show both answers without scrolling. */}
      <div className="grid shrink-0 grid-cols-2 gap-2">
        <Action
          tone="main"
          size="answer"
          locked={locked}
          reason={short > 0 ? `Faltam ${money(short)} para comprar.` : null}
          explain={explain}
          onClick={() => send({ type: "buy" })}
        >
          <Sign src={ICON.buy} />
          <span>Comprar por {money(space.price)}</span>
        </Action>
        <Action tone="bad" size="answer" locked={locked} onClick={() => send({ type: "decline" })}>
          <Sign src={ICON.refuse} />
          <span>Recusar{view.options.auction && " (vai a leilão)"}</span>
        </Action>
      </div>
      <Deed id={space.id} nameOf={nameOf} />
      <TurnLinks {...props} />
    </>
  );
}

const BID_ICON = [ICON.bid1, ICON.bid2, ICON.bid3];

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
        className="flex min-h-11 shrink-0 touch-manipulation items-center justify-center gap-2 text-2xl leading-tight"
      >
        <Art src={propertyArt(propertyAt(auction.property))} className="size-16" />
        <span className="min-w-0">
          <Mark src={ICON.auction} /> Leilão: {propertyAt(auction.property).name} <Icon name="question" />
        </span>
      </button>
      <div className={cn("shrink-0 rounded-2xl p-2 text-center", leading ? "bg-emerald-700" : "bg-ink-3")} role="status">
        <p className="text-5xl leading-none text-pop-yellow tabular-nums">{money(auction.price)}</p>
        <p className="text-xl leading-tight">
          {leading ? "Você está ganhando!" : auction.leaderId ? `${nameOf(auction.leaderId)} está ganhando` : "Sem lances"}
        </p>
      </div>
      <div className="grid shrink-0 grid-cols-3 gap-2">
        {BID_RAISES.map((raise, i) => {
          const total = auction.price + raise;
          return (
            <Action
              key={raise}
              tone="bid"
              locked={locked}
              reason={leading ? "O lance mais alto já é seu." : total > cash ? "Você não tem esse dinheiro." : null}
              explain={explain}
              onClick={() => send({ type: "bid", price: auction.price, raise })}
            >
              <span className="flex items-center gap-1">
                <Sign src={BID_ICON[i] ?? ICON.bid3} /> +{raise}
              </span>
              <span className="text-base">{money(total)}</span>
            </Action>
          );
        })}
      </div>
      <p className="text-center text-lg">Seu dinheiro: {money(cash)}</p>
      {auction.declinedBy === me.id && (
        <p className="shrink-0 text-balance text-center text-base leading-tight" style={noteFrame()}>
          <span className="text-ink">
            {leading
              ? "Vencendo, você fica sem comissão"
              : auction.price > 0
                ? `Se outro vencer, você ganha ${money(auctionCommission(auction.price))}`
                : `Se outro vencer, você ganha ${AUCTION_COMMISSION_PERCENT}%`}
          </span>
        </p>
      )}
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
      <h2 className="shrink-0 text-center text-2xl leading-tight">
        <Mark src={ART.deal} /> {nameOf(otherId)} propõe uma troca
      </h2>
      <Terms give={goodsText(iGive)} get={goodsText(iGet)} />
      <div className="grid shrink-0 grid-cols-2 gap-2">
        <Action
          tone="main"
          size="answer"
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
          <Sign src={ICON.yes} /> Aceitar
        </Action>
        <Action tone="bad" size="answer" locked={locked} onClick={() => answer(false)}>
          <Sign src={ICON.refuse} /> Recusar
        </Action>
      </div>
      <Action tone="trade" onClick={openCounter}>
        <Sign src={ICON.counter} /> Fazer contraproposta
      </Action>
    </>
  );
}

function Terms({ give, get }: { give: string; get: string }) {
  return (
    <dl className="shrink-0 p-2 text-xl leading-tight" style={rowFrame()}>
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
        <p className="text-3xl">
          <Mark src={ART.broke} /> Faltam {money(debt.missing)}
        </p>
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
        <Sign src={ICON.debt} /> Resolver agora
      </Action>
      {view.proposeBlocked === null && (
        <Action tone="trade" explain={explain} onClick={openTrade}>
          <Sign src={ICON.trade} /> Propor troca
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
        <p role="status" className="flex flex-col items-center gap-3 rounded-2xl bg-ink/70 py-6 text-center text-3xl leading-tight text-pop-yellow">
          <Mascot pose="aponta" className="h-44" />
          <Art src={ICON.tv} className="size-16" />
          {view.phase === "order" ? "Sorteando a ordem. Olhe para a TV!" : "Olhe para a TV!"}
        </p>
      );
    case "roll":
      return (
        <>
          <Action tone="main" locked={locked} size="huge" onClick={() => send({ type: "roll" })}>
            <Sign src={ICON.roll} /> Rolar os dados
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
                <Sign src={ICON.again} /> Rolar de novo
              </>
            ) : (
              <>
                <Sign src={ICON.end} /> Encerrar turno
              </>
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
          <p role="status" className="rounded-2xl bg-ink/70 px-2 py-3 text-center text-2xl leading-tight">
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
