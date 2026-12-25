# Boliche

Contexto deste jogo (`games/bowling`). O funcionamento geral (salas, bots, contrato, convenções) está no `CLAUDE.md` da raiz. Mudou algo aqui? Atualize este arquivo e registre em `HISTORICO.md`.

**Em standby:** não apague nada; como reativar está em "Jogos implementados", no `CLAUDE.md` da raiz.

**Resumo:** Movimento, 3D. Aceita bots. Jogadores: 1 a 6.

- Por turnos, 10 frames com a pontuação oficial (strike, spare, 10º frame com até 3 bolas): `progress`, `frameTotals` e `frameMarks` em `rules.ts`. A vez passa para o próximo jogador **a cada jogada** (não só a cada frame); cada jogador tem os próprios pinos em pé. Quem some do jogo é pulado; quem demora mais de `TURN_MS` joga automaticamente.
- Inputs: `{ type: "aim", x }` (posição da bola, enviado a ~10 Hz enquanto arrasta) e `{ type: "throw", aim, power, spin }`. O servidor valida e limita os valores; só o jogador da vez, na fase `aiming`, pode enviar.
- O servidor decide quantos pinos caem (`simulateRoll` em `rules.ts`: trajetória com efeito, canaleta, reação em cadeia direcional e "bolsão" entre o pino 1 e o 3, usando `room.random()`). O resultado vai em `roll.knocked` e o host só anima; os pinos só mudam no estado quando a animação termina (`finishRoll`).
- Fases: `ready`, `aiming`, `rolling`, `result`, `final`. Sem `tick`: tudo por eventos e `room.schedule`.
- Celular: arraste para mirar, segure o botão, balance como uma bola de boliche e solte (como no Wii). `throw-detector.ts` (puro, com teste) mede a força pelo pico de aceleração e o efeito pela rotação do pulso (`rotationRate.gamma`); `spinSign` inverte o lado se necessário. Sem sensor (PC, HTTPS ausente, permissão negada) aparecem um medidor de força que oscila e botões de efeito.
- Host: cena three.js em `bowling-scene.ts` (carregada com `import()` dinâmico; se o WebGL falhar, mostra `FlatLane`) e as cartelas de pontuação em HTML.
- Os números de equilíbrio (taxa de strike, alcance dos pinos, `HOOK`) estão no topo de `rules.ts` e **ainda precisam de ajuste jogando em celular real**.
