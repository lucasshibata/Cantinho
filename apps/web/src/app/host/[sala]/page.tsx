import type { Metadata } from "next";
import { HostRoom } from "@/components/host/host-room";

export const metadata: Metadata = { title: "Host" };

export default async function HostPage({ params }: { params: Promise<{ sala: string }> }) {
  const { sala } = await params;
  return <HostRoom code={sala.toUpperCase()} />;
}
