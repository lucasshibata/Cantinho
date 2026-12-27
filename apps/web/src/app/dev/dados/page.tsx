import { notFound } from "next/navigation";
import { DicePlayground } from "./dice-playground";

export const metadata = { title: "Dados (teste)" };

/** Dev-only page to throw the 3D dice of each game and to check new face art. */
export default function DicePage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <DicePlayground />;
}
