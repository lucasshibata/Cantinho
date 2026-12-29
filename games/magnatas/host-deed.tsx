"use client";

import { propertyAt } from "./board";
import { deedRows } from "./host-logic";
import { money } from "./text";
import { PAPER, propertyColor, propertyGroupName } from "./theme";

/** Deed card of a property, sized by the font size around it. */
export function Deed({ id }: { id: number }) {
  const property = propertyAt(id);
  return (
    <article className="w-[15em] shrink-0 animate-pop-in overflow-hidden rounded-[0.5em] text-ink" style={{ background: PAPER }}>
      <header className="px-[0.5em] py-[0.25em] text-center" style={{ background: propertyColor(property) }}>
        <p className="mx-auto inline-block rounded-full bg-white px-[0.7em] leading-tight">{propertyGroupName(property)}</p>
        <h3 className="text-balance text-[1.5em] leading-none text-white [text-shadow:0_0.08em_0_#0b0618]">{property.name}</h3>
      </header>
      <p className="text-center text-[1.6em] leading-tight">{money(property.price)}</p>
      <dl className="px-[0.8em] pb-[0.5em] leading-[1.15]">
        {deedRows(id).map((row) => (
          <div key={row.label} className="flex justify-between gap-[0.5em] border-t border-ink/20">
            <dt>{row.label}</dt>
            <dd className="tabular-nums">{row.value}</dd>
          </div>
        ))}
      </dl>
    </article>
  );
}
