/*
 * Modelo de quiz que a TV oferece em "Baixar modelo".
 */
export const QUIZ_TEMPLATE_FILENAME = "modelo-quiz.txt";

export const QUIZ_TEMPLATE: string = `# MODELO DE QUIZ
# Linhas que começam com # são comentários e são ignoradas.
# TEMPO (segundos) e PONTOS são opcionais e podem ficar no topo,
# na rodada ou em uma pergunta. O mais específico vence.

TITULO: Noite de Trívia
TEMPO: 20
PONTOS: 1000
EMBARALHAR_PERGUNTAS: NAO
EMBARALHAR_OPCOES: SIM

# ---------------- RODADA 1 ----------------
RODADA: Geografia

P: Qual é a capital da Austrália?
A) Sydney
B) Melbourne
C) Camberra
D) Perth
RESPOSTA: C
EXPLICACAO: Camberra foi escolhida como meio-termo entre Sydney e Melbourne.

P: Qual é o maior oceano do mundo?
A) Pacífico
B) Atlântico
C) Índico
D) Ártico
RESPOSTA: A

P: Em que continente fica o Egito?
A) Europa
B) América do Sul
C) Oceania
D) África
RESPOSTA: D

# ---------------- RODADA 2 ----------------
RODADA: Conhecimentos Gerais
TEMPO: 15

P: Qual é o símbolo químico do ouro?
A) Ag
B) Au
C) Fe
D) Pb
RESPOSTA: B
EXPLICACAO: Au vem de "aurum", ouro em latim.

P: Qual planeta é conhecido como Planeta Vermelho?
A) Vênus
B) Júpiter
C) Marte
D) Saturno
RESPOSTA: C

# Pergunta final valendo o dobro e com mais tempo
P: Quem escreveu "Dom Casmurro"?
A) Machado de Assis
B) José de Alencar
C) Clarice Lispector
D) Jorge Amado
RESPOSTA: A
TEMPO: 30
PONTOS: 2000
`;
