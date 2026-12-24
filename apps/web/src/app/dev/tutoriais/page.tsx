import { notFound } from "next/navigation";
import { TutorialPlayground, type PlaygroundView } from "./tutorial-playground";

export const metadata = { title: "Tutoriais (teste)" };

interface Props {
  searchParams: Promise<{ jogo?: string; tela?: string; cena?: string; passo?: string }>;
}

const VIEWS: readonly PlaygroundView[] = ["folha", "tv", "celular"];

/**
 * Dev-only page to check the tutorials without a room.
 * `?jogo=<id>&tela=folha` (every beat of every scene, still), `tela=tv` (the real TV screen,
 * playing) or `tela=celular`. With `folha`, `cena=<id>` keeps one scene and `passo=<n>` one beat.
 */
export default async function TutorialsPage({ searchParams }: Props) {
  if (process.env.NODE_ENV === "production") notFound();
  const { jogo, tela, cena, passo } = await searchParams;
  return (
    <TutorialPlayground
      gameId={jogo ?? null}
      view={VIEWS.find((v) => v === tela) ?? "folha"}
      sceneId={cena ?? null}
      beat={passo !== undefined && /^\d+$/.test(passo) ? Number(passo) : null}
    />
  );
}
