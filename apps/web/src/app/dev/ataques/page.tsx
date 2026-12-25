import { notFound } from "next/navigation";
import { AttackPlayground } from "./attack-playground";

export const metadata = { title: "Ataques (teste)" };

interface Props {
  searchParams: Promise<{ cena?: string; lado?: string; t?: string; tela?: string }>;
}

/** Dev-only page to watch the Duelo Elemental attacks without playing a match. */
export default async function AttacksPage({ searchParams }: Props) {
  if (process.env.NODE_ENV === "production") notFound();
  const { cena, lado, t, tela } = await searchParams;
  const freezeAt = t !== undefined && /^\d+$/.test(t) ? Number(t) : null;
  return (
    <AttackPlayground
      initialScene={cena ?? null}
      initialWinnerRight={lado === "direita"}
      freezeAt={freezeAt}
      phone={tela === "celular"}
    />
  );
}
