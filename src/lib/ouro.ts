// Lanterninha de Ouro: a votação dos melhores do ano. Por enquanto, só o cartão "Vem aí" no Início.

/** Fim da votação: meia-noite de 15 para 16/01/2027 em Recife (o -03:00 vale para qualquer fuso de celular). */
const VOTACAO_ATE = Date.parse('2027-01-16T00:00:00-03:00');

/** O "Vem aí" some sozinho quando o prazo passa, para não ficar anunciando algo que já foi. */
export const ouroVemAi = () => Date.now() < VOTACAO_ATE;
