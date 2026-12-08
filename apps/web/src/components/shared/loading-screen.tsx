export function LoadingScreen({ label }: { label: string }) {
  return (
    <main className="safe-area flex min-h-dvh flex-col items-center justify-center gap-4 text-center">
      <div className="h-12 w-12 animate-spin rounded-full border-8 border-white/20 border-t-pop-cyan" />
      <p className="text-xl font-bold text-white/80">{label}</p>
    </main>
  );
}
