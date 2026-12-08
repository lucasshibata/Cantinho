import type { Metadata } from "next";
import { ControllerRoom } from "@/components/controller/controller-room";

export const metadata: Metadata = { title: "Entrar na sala" };

export default async function ControllerPage({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  return <ControllerRoom code={codigo.toUpperCase()} />;
}
