import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Workspace packages ship TypeScript sources, so Next must compile them.
  transpilePackages: [
    "@party-games/protocol",
    "@party-games/game-sdk",
    "@party-games/ui",
    "@party-games/characters",
    "@party-games/dice",
    "@party-games/game-bowling",
    "@party-games/game-caleidoscopio",
    "@party-games/game-dobradinha",
    "@party-games/game-dungeon-brawl",
    "@party-games/game-table-tennis",
    "@party-games/game-bingo",
    "@party-games/game-tijolinhos",
    "@party-games/game-trivia",
    "@party-games/game-ventania",
    "@party-games/game-elemental-cards",
    "@party-games/game-last-one",
    "@party-games/game-andarilhos",
    "@party-games/game-porto-sino",
    "@party-games/game-poker",
    "@party-games/game-truco",
    "@party-games/game-rota-estelar",
    "@party-games/game-magnatas",
    "@party-games/game-ultima-sirene",
    "@party-games/game-most-likely",
    "@party-games/game-rei-das-lendas",
    "@party-games/game-symbol-match",
  ],
  // Dev server is opened from phones on the LAN.
  allowedDevOrigins: ["*.local", "192.168.*.*", "10.*.*.*", "172.16.*.*"],
};

export default nextConfig;
