import type { PublicPlayer } from "@party-games/protocol";
import { Icon, InlineAvatar, cn } from "@party-games/ui";
import { DECK_LABEL, VARIANT_RULES } from "./constants";
import { TEAM_THEME } from "./host-theme";
import { deckText, teamName, turnLimitText, variantSummary } from "./text";
import { VARIANTS, type HostView, type Team, type Variant } from "./types";

function VariantCard({ variant, chosen }: { variant: Variant; chosen: boolean }) {
  return (
    <div
      className={cn(
        "w-[41em] rounded-[1.5em] border-[0.4em] px-[1.5em] py-[0.8em] transition duration-300",
        chosen
          ? "scale-[1.03] border-pop-yellow bg-ink-3"
          : "border-white/20 bg-ink-2/80 opacity-55",
      )}
      aria-current={chosen}
    >
      <div className="flex items-center justify-between">
        <span className="text-[3em]">{VARIANT_RULES[variant].label}</span>
        {chosen && (
          <Icon name="checkCircle" label="Escolhido" className="text-[2.6em] text-pop-yellow" />
        )}
      </div>
      <dl className="mt-[0.3em] flex flex-col gap-[0.3em]">
        {variantSummary(variant).map((line) => (
          <div key={line.label} className="text-[1.4em]">
            <dt className="inline text-pop-yellow">{line.label}: </dt>
            <dd className="inline">{line.text}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function TeamList({
  view,
  team,
  byId,
}: {
  view: HostView;
  team: Team;
  byId: ReadonlyMap<string, PublicPlayer>;
}) {
  const theme = TEAM_THEME[team];
  return (
    <div
      className="w-[33em] rounded-[1.5em] border-[0.4em] bg-ink-2/90 px-[1.2em] py-[0.6em]"
      style={{ borderColor: theme.fill }}
    >
      <div className="text-center text-[2.2em]" style={{ color: theme.soft }}>
        {teamName(team)}
      </div>
      <ul className="flex flex-col gap-[0.3em]">
        {view.seats
          .filter((s) => s.team === team)
          .map((seat) => {
            const player = byId.get(seat.playerId);
            return (
              <li key={seat.playerId} className="flex items-center gap-[0.8em]">
                {player ? (
                  <InlineAvatar player={player} className="text-[2.2em]" />
                ) : (
                  <Icon name="robot" className="text-[2.2em]" />
                )}
                <span className="min-w-0 truncate text-[2em]">{seat.name}</span>
                {seat.auto && <Icon name="robot" label="Robô" className="text-[1.5em]" />}
              </li>
            );
          })}
      </ul>
    </div>
  );
}

export function Setup({ view, byId }: { view: HostView; byId: ReadonlyMap<string, PublicPlayer> }) {
  return (
    <div className="flex h-full flex-col items-center justify-between py-[0.5em] text-center">
      <h2 className="text-[3em]">Quem manda na mesa está escolhendo</h2>
      <div className="flex items-stretch gap-[3em] text-left">
        {VARIANTS.map((v) => (
          <VariantCard key={v} variant={v} chosen={v === view.options.variant} />
        ))}
      </div>
      <div className="flex gap-[2em] rounded-full bg-ink-2/90 px-[1.2em] py-[0.2em]">
        <span className="text-[1.6em]">
          <span className="text-pop-yellow">{DECK_LABEL[view.options.deck]}:</span> {deckText(view.options)}
        </span>
        <span className="text-[1.6em]">
          <Icon name="timer" /> {turnLimitText(view.options.turnMs)}
        </span>
      </div>
      <div className="flex items-center gap-[2em] text-left">
        <TeamList view={view} team={0} byId={byId} />
        <span className="title-pop text-[3em]">x</span>
        <TeamList view={view} team={1} byId={byId} />
      </div>
    </div>
  );
}
