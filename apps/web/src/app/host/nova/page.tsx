import type { Metadata } from "next";
import { NewRoom } from "@/components/host/new-room";

export const metadata: Metadata = { title: "Criar sala" };

export default function NewRoomPage() {
  return <NewRoom />;
}
