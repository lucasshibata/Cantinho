import type { PublicPlayer } from "@party-games/protocol";
import { Icon, InlineAvatar, cn } from "@party-games/ui";
import { beanArt, frame, mascotArt } from "./art";
import { DECK_LABEL, VARIANT_RULES } from "./constants";
import { TEAM_THEME } from "./host-theme";
import { Picture } from "./look";
import { deckText, teamName, turnLimitText, variantSummary } from "./text";
import { VARIANTS, type HostView, type Team, type Variant } from "./types";

function VariantCard({ variant, chosen }: { variant: Variant; chosen: boolean }) {
  return (
    <div
      className={cn(
        "w-[41em] px-[2em] py-[1.1em] transition duration-300",
        chosen ? "scale-[1.03]" : "brightness-50",
      )}
      style={frame("board", "1.8em")}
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
      className="w-[30em] px-[1.8em] py-[0.9em]"
      style={frame("board", "1.6em")}
    >
      <div className="flex items-center justify-center gap-[0.3em] text-[2.2em]" style={{ color: theme.soft }}>
        <Picture src={beanArt(team)} className="h-[0.9em]" />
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
    <div className="relative flex h-full flex-col items-center justify-between py-[0.5em] text-center">
      <Picture src={mascotArt("acena")} className="absolute -bottom-[0.5em] -left-[1em] size-[13em]" />
      <h2 className="rounded-full bg-ink/80 px-[0.8em] text-[3em]">Quem manda na mesa está escolhendo</h2>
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
