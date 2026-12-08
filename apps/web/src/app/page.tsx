import Link from "next/link";
import { JoinByCodeForm } from "@/components/shared/join-by-code-form";
import { strings } from "@/lib/strings";

export default function LandingPage() {
  return (
    <main className="safe-area mx-auto flex min-h-dvh w-full max-w-5xl flex-col items-center justify-center gap-10 px-6 py-10">
      <header className="text-center">
        <h1 className="title-pop text-6xl text-pop-yellow sm:text-8xl">{strings.app.name}</h1>
        <p className="mt-4 text-xl font-bold text-white/80 sm:text-2xl">{strings.app.tagline}</p>
      </header>

      <div className="grid w-full gap-6 md:grid-cols-2">
        <section className="flex flex-col justify-between gap-4 rounded-3xl bg-pop-pink/20 p-6 ring-4 ring-pop-pink">
          <div>
            <h2 className="text-3xl font-black">{strings.landing.createRoom}</h2>
            <p className="mt-2 text-lg text-white/70">{strings.landing.createRoomHint}</p>
          </div>
          <Link
            href="/host/nova"
            className="block min-h-14 select-none rounded-2xl bg-pop-pink px-6 py-4 text-center text-xl font-extrabold tracking-wide text-white shadow-[0_6px_0_0_#9d0d56] transition-transform active:translate-y-1.5 active:shadow-none focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
          >
            {strings.landing.createRoom}
          </Link>
        </section>

        <section className="flex flex-col gap-4 rounded-3xl bg-pop-cyan/10 p-6 ring-4 ring-pop-cyan">
          <h2 className="text-3xl font-black">{strings.landing.joinTitle}</h2>
          <JoinByCodeForm />
        </section>
      </div>
    </main>
  );
}
