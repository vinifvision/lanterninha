// Monta a lista fixa de filmes do Lanterninha de Ouro 2026 (public/ouro-2026.json), igual para todo mundo.
// Uso: node scripts/ouro-lista.mjs
// Usa a API do próprio site, então não precisa de chave. Para tirar ou colocar um filme, mude a lista abaixo e rode de novo.
import { writeFileSync } from 'node:fs';

const API = process.env.LANTERNINHA_API || 'https://lanterninha.com/api/';
const OUT = process.env.OURO_SAIDA || new URL('../public/ouro-2026.json', import.meta.url);
const YEAR = '2026';
const MAX_CAST = 12;

/** id no TMDB: nome (só para a gente ler e para avisar se o id for de outro filme) */
const FILMES = {
  // Grandes lançamentos
  969681: 'Homem-Aranha: Um Novo Dia', 1368337: 'A Odisseia', 936075: 'Michael', 687163: 'Devoradores de Estrelas', 1275779: 'Dia D',
  1003596: 'Vingadores: Doutor Destino', 1170608: 'Duna: Parte Três', 1081003: 'Supergirl', 1300968: 'Jogos Vorazes: Amanhecer na Colheita',
  1228710: 'Star Wars: O Mandaloriano e Grogu', 454639: 'Mestres do Universo', 931285: 'Mortal Kombat 2', 1423191: 'Resident Evil',
  1153576: 'Street Fighter', 1314481: 'O Diabo Veste Prada 2', 1273221: 'Todo Mundo em Pânico', 1400940: 'Cara-de-Barro',
  1265609: 'Máquina de Guerra', 1381071: 'Godzilla Minus Zero',
  // Animação e família
  1084244: 'Toy Story 5', 1226863: 'Super Mario Galaxy: O Filme', 1315772: 'Minions & Monstros', 1327819: 'Cara de Um, Focinho de Outro',
  1297842: 'Um Cabra Bom de Bola', 1007757: 'Como Mágica', 980431: 'Avatar Aang: O Último Mestre do Ar', 1204680: 'Coyote vs. Acme',
  1108427: 'Moana', 1301421: 'As Ovelhas Detetives', 940009: 'Ray Gunn', 791523: 'O Bosque Selvagem', 1465063: 'A Ilha Esquecida',
  // Terror e suspense
  1339713: 'Obsessão', 1083381: 'Backrooms: Um Não-Lugar', 1368166: 'A Empregada', 1198994: 'Socorro!', 1304313: 'Maldição da Múmia',
  1272837: 'Extermínio: O Templo dos Ossos', 1159559: 'Pânico 7', 1212763: 'A Morte do Demônio: Em Chamas', 1266127: 'Casamento Sangrento: A Viúva',
  1291595: 'Sobrenatural: Agora Entre Nós', 1430077: 'Hokum: O Pesadelo da Bruxa', 1368314: 'Passageiro do Mal', 1408208: 'Exit 8',
  1315303: 'O Primata', 680493: 'Terror em Silent Hill: Regresso Para o Inferno', 1283515: 'Verity', 1101383: 'O Fim da Rua',
  // Dramas e filmes de premiação
  858024: 'Hamnet: A Vida Antes de Hamlet', 1317288: 'Marty Supreme', 1325734: 'O Drama', 639988: 'A Única Saída', 1151272: 'Sirāt',
  1316092: '“O Morro dos Ventos Uivantes”', 1159831: 'A Noiva!', 1248832: 'Digger', 1457866: 'As Novas Desventuras de Cliff Booth',
  1281331: 'O Outro Lado das Redes', 1214931: 'Nuremberg', 950028: 'O Convite', 1208348: 'Família de Aluguel',
  1160360: 'Se Eu Tivesse Pernas, Eu Te Chutaria', 1480382: 'A Voz de Hind Rajab', 1159206: 'Pai Mãe Irmã Irmão',
  1371185: 'Song Sung Blue: Um Sonho a Dois', 1058424: 'Hope: O Primeiro Impacto',
  // Ação e outros
  1306368: 'Dinheiro Suspeito', 1171145: 'Caminhos do Crime', 1318447: 'O Jogo do Predador', 1290821: 'Missão Refúgio', 1236153: 'Justiça Artificial',
  840464: 'Destruição Final 2', 1168190: 'Dupla Perigosa', 875828: 'Peaky Blinders: O Homem Imortal', 1119449: 'Boa Sorte, Divirta-se, Não Morra',
  1284465: 'A Morte de Robin Hood', 1202033: 'Enola Holmes 3', 1330021: 'Criaturas Extraordinariamente Brilhantes', 1302904: 'Da Magia à Sedução: Feitiço de Amor',
  860508: 'O Homem que Sussurra', 1034716: 'De Férias com Você', 1032863: 'A Hipótese do Amor',
  // Nacionais
  1487861: 'Elize: Sombras de uma Mulher', 1263532: 'Corrida dos Bichos', 1418582: 'Quinze Dias', 1426964: 'Salve Geral: Irmandade',
  1257147: 'Minha Melhor Amiga', 1362786: 'Velhos Bandidos', 1487864: 'Nando Entre Dois Mundos: Um Filme Sintonia', 1315843: 'Um Pai em Apuros',
  1393615: 'Feito Pipa', 1307474: 'Vicentina Pede Desculpas', 1272129: 'O Rei da Internet', 1523898: 'Se Eu Fosse Você 3',
  1432241: 'Cinco Tipos de Medo', 1403903: 'Ato Noturno', 1369243: '(Des)controle',
};
// As três categorias de lista própria, conferidas pelo Vinícius em 30/12/2026
/** Terror: o gênero do TMDB, menos A Morte de Robin Hood, Godzilla Minus Zero e A Noiva! */
const TERROR = [1339713, 1083381, 1423191, 1304313, 1198994, 1212763, 1272837, 1266127, 1159559, 1400940, 1291595, 1430077, 1368314, 1408208, 1315303, 680493];
/** Animação: o gênero do TMDB */
const ANIMACAO = [1084244, 1226863, 1315772, 1327819, 1297842, 1007757, 980431, 1204680, 940009, 791523, 1465063];
/** Roubado do cinema: foi direto para o streaming ou ficou menos de 30 dias só no cinema. O TMDB não informa: cada um foi conferido na imprensa.
 *  O texto aparece embaixo do filme. Nunca com nome de plataforma. */
const NUNCA = 'Nunca passou no cinema';
const ROUBADO = {
  940009: 'Ficou 15 dias no cinema', // 3/12 a 18/12/2026, AdoroCinema
  1457866: 'Só passou em 2 salas no Brasil', // Campinas e Curitiba, por duas semanas, AdoroCinema e Game Over Drive
  980431: NUNCA, // Avatar Aang, 25/07
  875828: NUNCA, // Peaky Blinders, 20/03
  860508: NUNCA, // O Homem que Sussurra, 28/08
  1306368: NUNCA, // Dinheiro Suspeito, 16/01
  1034716: NUNCA, // De Férias com Você, 09/01
  1168190: NUNCA, // Dupla Perigosa, 28/01
  1426964: NUNCA, // Salve Geral: Irmandade, 11/02
  1265609: NUNCA, // Máquina de Guerra, 06/03
  1318447: NUNCA, // O Jogo do Predador, 24/04
  1007757: NUNCA, // Como Mágica, 01/05
  1330021: NUNCA, // Criaturas Extraordinariamente Brilhantes, 08/05
  1202033: NUNCA, // Enola Holmes 3, 01/07
  1487861: NUNCA, // Elize, 22/07
  1263532: NUNCA, // Corrida dos Bichos, 07/08
  1487864: NUNCA, // Nando Entre Dois Mundos, 12/08
  1032863: NUNCA, // A Hipótese do Amor, 23/09
};
/** A data do TMDB está errada para estes: conferido à mão. */
const DATA_CERTA = {
  1368166: '2026-01-01', // A Empregada: 19/12/2025 foi só pré-estreia paga
};
/** O TMDB devolve alguns nomes na escrita original (coreano, japonês...). Aqui vão no nosso alfabeto, como nos créditos internacionais. */
const NOMES = {
  1850319: 'May Elghety', 13275: 'Tadanobu Asano', 6444: 'Yohei Taneda', 1743358: 'Thaneth Warakulnukroh', 5848473: 'Koto Kawaguchi',
  2545661: 'Arseni Khachaturan', 23430: 'Timur Bekmambetov', 86889: 'Son Ye-jin', 93999: 'Park Hee-soon', 141548: 'Lee Sung-min',
  2084416: 'Yeom Hye-ran', 1248450: 'Cha Seung-won', 587675: 'Yoo Yeon-seok', 93252: 'Kim Hae-sook', 5646019: 'Kim Woo-seung',
  4011201: 'Choi So-yul', 5842424: 'Hwang Gyu-chan', 3110254: 'Bae Gi-beom', 1062389: 'Lee Kyoung-mi', 552077: 'Kim Woo-hyung',
  37930: 'Cho Young-wuk', 10109: 'Ryu Seong-hie', 56960: 'Hossein Amini', 68903: 'Hwang Jung-min', 127564: 'Zo In-sung',
  564847: 'Lee Sang-hee', 2370779: 'Eum Moon-suk', 1305674: 'Lim Hyun-sik', 1731537: 'Hwang Seok-jeong', 3214227: 'Han Woo-yeol',
  75915: 'Na Hong-jin', 68909: 'Hong Kyung-pyo', 2159385: 'Lee Hwo-kyoung', 1264679: 'Nobutsugu Ozeki', 2211256: 'Kin Takao',
  2382954: 'Risa Kameda', 4318463: 'Kanakiti', 3462004: 'Gan Furukawa', 60755: 'Takuro Ishizaka', 5000: 'Norihiro Isoda',
  5280462: 'Masako Takayama', 3576845: 'Yamato Kochi', 3661042: 'Kotone Hanase', 1287268: 'Nana Komatsu', 1393397: 'Hirota Otsuka',
  5995080: 'Reo Soda', 1732608: 'Hikakin', 237364: 'Genki Kawamura', 2021333: 'Kentaro Hirase', 2094078: 'Keisuke Imamura',
  2040261: 'Shohei Amimori', 1653834: 'Yasutaka Nakata', 111231: 'Ryo Sugimoto', 1429011: 'Irina Dvorovenko', 8301: 'Akira Yamaoka',
  966306: 'Karren Karagulian', 1422252: 'Amine Bouhafa', 136191: 'Min Tanaka', 87637: 'Masami Nagasawa', 2541: 'Jun Kunimura',
  43659: 'Kozo Shibasaki', 552535: 'Anri Jojo', 5700410: 'Wataru Hirai',
};
const nome = (p) => ({ ...p, name: NOMES[p.id] || p.name });

// Iguais aos de src/lib/ouro-filmes.ts: quem aparece como a própria pessoa não está atuando
const SELF = /\b(self|himself|herself|themselves)\b|\bel[ea] mesm[oa]\b/i;
const DOCUMENTARY = 99;

async function get(path) {
  for (let n = 1; ; n++) {
    try {
      const r = await fetch(API + path);
      if (r.ok) return await r.json();
      throw new Error('resposta ' + r.status);
    } catch (e) {
      if (n === 3) throw new Error(`${path}: ${e.message}`);
      await new Promise((ok) => setTimeout(ok, n * 1000));
    }
  }
}

// 1. Título e pôster vêm da lista de 2026, que já está do mais votado ao menos: é essa ordem que fica
const falta = new Set(Object.keys(FILMES).map(Number));
const achados = [];
async function varrer(filtro, paginas) {
  for (let page = 1; page <= paginas && falta.size; page++) {
    for (const f of (await get(`discover?list=ouro${filtro}&page=${page}`)).results) if (falta.delete(f.id)) achados.push(f);
  }
}
await varrer('', 14);
await varrer('&m=br', 6);

// 2. Confere a primeira estreia no Brasil e pega quem fez, poucos por vez
const fora = [];
async function montar(f) {
  const [m, c] = [await get('movie?id=' + f.id), await get('credits?id=' + f.id)];
  // Mesma regra de isEligible, em src/lib/ouro-filmes.ts: estrear só lá fora não basta
  const chegou = m.brazilian || Object.values(m.providers || {}).some((onde) => onde?.length > 0);
  const estreia = DATA_CERTA[f.id] || m.releaseBR || (chegou ? m.release : '');
  if (!estreia.startsWith(YEAR)) { fora.push(`${f.title}: ${estreia ? 'estreou em ' + estreia : 'sem sinal de lançamento no Brasil'}`); return null; }
  if (f.title !== FILMES[f.id]) console.log(`  confira o nome: esperava "${FILMES[f.id]}", veio "${f.title}"`);
  const cast = m.genreIds.includes(DOCUMENTARY) ? [] : c.cast.filter((p) => p.id && !SELF.test(p.character || ''));
  return {
    film: { id: f.id, t: f.title, y: (m.release || estreia).slice(0, 4), img: f.poster },
    brazilian: m.brazilian,
    cats: [...(TERROR.includes(f.id) ? ['terror'] : []), ...(ANIMACAO.includes(f.id) ? ['animacao'] : []), ...(ROUBADO[f.id] ? ['roubado'] : [])],
    ...(ROUBADO[f.id] ? { cinema: ROUBADO[f.id] } : {}),
    cast: cast.slice(0, MAX_CAST).map(({ id, name, photo, gender }) => nome({ id, name, photo, gender })),
    heads: Object.fromEntries(Object.entries(c.heads).map(([area, pessoas]) => [area, pessoas.map(nome)])),
  };
}
const prontos = [];
for (let i = 0; i < achados.length; i += 6) prontos.push(...await Promise.all(achados.slice(i, i + 6).map(montar)));
const lista = prontos.filter(Boolean);

// 3. Grava, um filme por linha: no Git dá para ver o que mudou
writeFileSync(OUT, '[\n' + lista.map((f) => JSON.stringify(f)).join(',\n') + '\n]\n');
console.log(`\n${lista.length} filmes gravados (${lista.filter((f) => f.brazilian).length} brasileiros).`);
if (fora.length) console.log('\nFicaram de fora, não estrearam no Brasil em 2026:\n  ' + fora.join('\n  '));
if (falta.size) console.log('\nNão achei na lista do TMDB:\n  ' + [...falta].map((id) => `${FILMES[id]} (${id})`).join('\n  '));
const quantos = (cat) => lista.filter((f) => f.cats.includes(cat)).length;
console.log(`Terror: ${quantos('terror')}. Animação: ${quantos('animacao')}. Roubado do cinema: ${quantos('roubado')}.`);
const perdidos = [...TERROR, ...ANIMACAO, ...Object.keys(ROUBADO).map(Number)].filter((id) => !FILMES[id]);
if (perdidos.length) console.log('\nEstão numa categoria, mas não na lista de filmes: ' + perdidos.join(', '));
const semAtuacao = lista.filter((f) => !f.cast.length).map((f) => f.film.t);
if (semAtuacao.length) console.log('\nSem elenco (não aparecem em atriz e ator):\n  ' + semAtuacao.join('\n  '));
const estranho = lista.flatMap((f) => [...f.cast, ...Object.values(f.heads).flat()]).filter((p) => /[^\u0000-\u024f\u1e00-\u1eff\u2010-\u203a\u02bb\u02bc]/.test(p.name));
if (estranho.length) console.log('\nNomes em outro alfabeto (dá para acrescentar em NOMES):\n  ' + estranho.map((p) => `${p.name} (${p.id})`).join('\n  '));
