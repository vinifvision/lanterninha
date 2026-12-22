# Fluxo: avaliar um filme

Como uma nota nasce, é corrigida e editada no Lanterninha. Vale a partir da versão 2.5.

## O caminho principal

```mermaid
flowchart LR
  A[Página do filme<br/>ou aba Avaliar] --> B[Dar a nota<br/>Quiz.tsx]
  B -- "Me ajuda a decidir" --> P[Perguntas e<br/>comparação]
  P -- a nota volta --> B
  B -- Continuar<br/>a nota é salva aqui --> C[Review e detalhes<br/>Details.tsx]
  C -- Continuar --> D[Nota pronta<br/>Result.tsx]
  C -- voltar ou "mudar" --> B
  D -- Pronto --> E[Página do filme]
```

1. **Dar a nota** (`screens/Quiz.tsx`): estrelas e o chip "Revi" (só se o filme já tinha nota). Não pergunta onde você viu. Embaixo das estrelas fica **"Quando você viu?"**: uma sessão nova começa em hoje, e corrigindo a nota aparece a data que o filme já tem. Com o "Revi" ligado, mostra a nota da outra vez.
2. Ao tocar em **Continuar**, a nota já é gravada (`films.putRated`). Daqui em diante ela existe, mesmo que a pessoa saia.
3. **Review e detalhes** (`screens/Details.tsx`): tudo opcional. Cada mudança grava na hora. O botão "Continuar" fica preso embaixo.
4. **Nota pronta** (`screens/Result.tsx`): o ingresso, a sua review (ou "Escrever review") e o som do rolo.

## Desistir no meio

- Voltando de Review e detalhes, as estrelas aparecem **só com o X** (sem a seta). O X, o voltar do Android e o do navegador **desfazem** a nota (`films.undoRated`) e devolvem a avaliação que existia antes.
- A review que já estava escrita não se perde: vira rascunho.

## Ver de novo

**"Vi de novo"** (página do filme e Editar) abre as estrelas com o "Revi" ligado. É uma sessão nova:

```mermaid
flowchart LR
  A[Vi de novo] --> B[pushPast:<br/>a sessão atual vai<br/>para o começo de old]
  B --> C[O filme recebe a nota,<br/>a data e a review novas]
  C --> D[Página do filme, Diário,<br/>Reviews e estatísticas]
```

- **A data manda na ordem.** A sessão com a data mais nova é a que vale (cartão, média, amigos). Dá para registrar hoje uma sessão do ano passado: ela vai para "Da outra vez".
  - Quem arruma é o `films.settle`, no fim da avaliação (`App.tsx`) e no "Pronto" do Editar. Até lá, a sessão que você acabou de registrar continua na tela.
  - `cleanFilm` faz o mesmo com tudo que entra no app e com o que sobe para a nuvem.
  - Sessão sem data não sai do lugar. No mesmo dia, vale a registrada por último.
- A review, o lugar e o ingresso começam vazios. Nada da sessão antiga é apagado.
- Sem o "Revi", muda só a nota da última sessão.
- As antigas ficam recolhidas no rodapé do cartão "Minha nota", na página do filme: "Da outra vez" ou, com mais de uma, "Outras 3 vezes". Cada uma tem o seu Editar.
- **Apagar uma sessão** (`films.removeSession`): se for a última, a anterior volta a valer.
- Em **Reviews**, as antigas ficam recolhidas em "Da outra vez" (`components/OtherTimes.tsx`), a sua e a dos amigos.

## Corrigir só a nota

Tocar nas estrelas de "Minha nota" (página do filme) ou em "Mudar nota" (Editar) abre uma folha só com as estrelas (`components/FixRating.tsx`).

- Muda só o campo `s`. Data, ingresso e review continuam.
- Não passa por Review e detalhes nem pela Nota pronta.
- O horário `ts` **não muda**: o filme fica no mesmo lugar do diário e o anel dos amigos não acende.
- O mesmo vale para "Refazer as perguntas" e para o Avaliar sem o "Revi" (`screens/Quiz.tsx`): sem sessão nova, o `ts` continua o de antes.
- A sincronização descobre o que mudou pelo conteúdo (`fhash`), não pelo horário, então a nota nova sobe normalmente.

## Editar do filme

`overlays/FilmEdit.tsx` edita uma sessão: a última ou, com `no`, uma antiga. Trabalha numa **cópia**:

- Review, onde viu, ingresso, com quem viu e data só são gravados no **Pronto**. Os convites do ingresso só saem nessa hora.
- **Fechar** (e os dois voltar) com mudanças: o primeiro toque avisa ("Descartar?"), o segundo descarta.
- Enquanto está aberto, a sincronização não traz nada da nuvem (`cloud.setPaused`).
- "Refazer as perguntas" e "Vi de novo" gravam o que foi ajeitado antes de começar.

## Ver as reviews

```mermaid
flowchart LR
  A[Página do filme<br/>Reviews] --> R[Reviews do filme<br/>ReviewsPage.tsx]
  B[Minhas reviews] --> R
  C[Perfil do amigo] --> R
```

- **Minha nota** (`components/MyRating.tsx`): a sua avaliação inteira num cartão só, na página do filme.
  - Estrelas: corrigem a nota. Texto (ou "Escreva o que achou"): abre o editor. Lápis: abre o Editar.
  - Etiquetas: data e lugar abrem o Editar. No cinema, a etiqueta abre o ingresso.
  - Curtidas: o rosto de até 2 amigos, e o resto vira número.
- **Reviews dos amigos** (`Disse`, em `screens/FilmPage.tsx`): até 2, com o nome. "Ver todas" aparece com mais de 2.
- **Minhas reviews** (`screens/MyReviews.tsx`): tocar abre a sua review. De uma sessão antiga, ela já vem aberta em "Da outra vez".
- **Ordem em Reviews** (`overlays/ReviewsPage.tsx`): a sua primeiro. Abrindo a de um amigo (`focusId`), a dele vem antes, depois a sua e as dos outros.

## Avisos: o anel e o sininho

As regras ficam em `lib/avisos.ts`, e quem marca como visto é `lib/seen.ts`.

| Aviso | Acende | Apaga |
| --- | --- | --- |
| Anel do amigo (aba Amigos) | Nota nova, "Revi" ou review escrita depois da nota (`ts` ou `nts`, o mais novo) | Ao abrir a review dele em qualquer tela. Se ele só deu a nota, ao abrir a página do filme |
| Bolinha do sininho (e da aba Início) | Convite de ingresso, pedido de amizade ou curtida numa review sua | Ao abrir a tela de Avisos |

**Tela de Avisos** (`screens/Notices.tsx`), aberta pelo sininho (`components/Bell.tsx`):

- **Esperando sua resposta** (`components/AskCards.tsx`): convites e pedidos ficam aqui até você responder, mesmo com a bolinha já apagada.
- **Novos** e **Antes** (`components/LikeNotices.tsx`): uma linha por filme. A nova desce para "Antes" quando você toca nela, puxa para recarregar ou sai da tela. Em "Antes", some uma semana depois da curtida. Abrir a sua review por outro caminho também conta como visto.
- **"Sim, eu fui"**: o convite vira as estrelas no mesmo lugar (`components/RateOffer.tsx` e `films.rateSeen`). Filme que já tem nota abre o ingresso.

**O que você já viu** fica na nuvem, para valer em todos os aparelhos, e só você lê:

| O quê | Onde |
| --- | --- |
| Reviews dos amigos | Tabela `friend_seen` (uma data por amigo) |
| Curtidas | Tabela `likes_seen` (uma data por filme) |
| Convites e pedidos | Dados da conta, campo `avisos` (número do último convite e quem pediu amizade) |

- Corrigir a nota ou mudar um texto que já existia **não** acende o anel.
- Nota, review ou curtida que você nunca abriu: só é nova se for da última semana.
- **Palpite:** enquanto ele está aberto, a nota daquele amigo naquele filme não aparece no Início (`useGuess`, em `screens/Home.tsx`).

## Compartilhar

`overlays/ShareSheet.tsx` mostra a prévia, e `lib/share.ts` desenha a imagem.

| Estilo | O que leva |
| --- | --- |
| Pôster | Só o pôster, o nome e as estrelas. **Nunca** a review |
| Ingresso | O filme num ingresso, com até 2 linhas da review |
| Só a review | A review (até 11 linhas), as estrelas e o nome. Só liga quando há texto |

- O texto é a review da **última** sessão, a mesma do app. Longa demais, termina em reticências.
- **Sem review**, "Escrever review" abre o mesmo editor. **Com review**, tocar no texto da prévia também abre. São botões por cima da prévia: nunca saem na imagem.
- **Ao voltar do editor**, a prévia se refaz sozinha: cada imagem é guardada com uma chave feita do que aparece nela. Mudou algo, a chave muda e a imagem é feita de novo.
- **Sair sem compartilhar** depois de mexer na review ali pergunta se guarda ou descarta (`components/KeepReview.tsx`). Descartar volta a review de quando a tela abriu. Quem compartilhou ou salvou a imagem não vê a pergunta.
- Review marcada com spoiler mostra um aviso em destaque nos dois estilos que levam o texto.

## Peças reaproveitadas

| Peça | O que faz | Onde aparece |
| --- | --- | --- |
| `ReviewField` + `useReview` | Caixa de review, spoiler e rascunho | Detalhes, Editar, editor de review (aberto também pelo Compartilhar) |
| `WherePicker` | Cinema, Em casa, Outro lugar (tocar de novo desmarca) | Detalhes, Editar |
| `TicketEditor`, `WatchedWith`, `WhenRow` | Ingresso, com quem viu, data | Detalhes, Editar, ingresso aberto |
| `OtherTimes` | As outras vezes, recolhidas | Minha nota (com Editar) e Reviews do filme |
| `ReviewCard` | Cartão de review das listas | Minhas reviews, perfil do amigo e reviews dele |
| `MyReview` | Cartão "Sua review" ou "Escrever review" | Nota pronta, Compartilhar |
| `StarPicker` | Estrelas de meia em meia | Dar a nota, Corrigir a nota |

As peças de editar a sessão **não gravam sozinhas**: recebem `value` e avisam pelo `onChange`. Quem decide quando gravar é a tela. Detalhes grava na hora com `saveSession` (`lib/session.ts`), e o Editar espera o Pronto.

## O que fica guardado

Cada filme é um registro (`Film`, em `lib/types.ts`), salvo no aparelho e na tabela `films` do Supabase (campo `data`).

| Campo | O que é |
| --- | --- |
| `s` | Nota, de 0,5 a 5 |
| `ts` | Quando a avaliação foi feita (ordem do diário e anel dos amigos) |
| `nts` | Quando a review foi escrita (anel dos amigos). Só na última sessão |
| `d` | Data em que viu |
| `w` | Onde viu: `cine`, `casa` ou `outro` |
| `tk` | Ingresso: cinema e amigos que foram junto (eles confirmam) |
| `com` | Com quem viu fora do cinema (só uma anotação sua) |
| `note`, `sp` | Review e se tem spoiler |
| `p`, `n` | Nota anterior e quantas vezes viu |
| `old` | As sessões anteriores, da mais nova para a mais antiga (no máximo 30). Cada uma tem `s`, `ts`, `d`, `w`, `tk`, `com`, `note` e `sp` |

Os campos de cima são sempre os da **última** sessão. Por isso a média, os amigos e o resto do app não precisam saber que existem sessões antigas.

**Por que dentro do filme, e não numa tabela nova?** A sincronização, o uso sem internet, o backup e as regras de acesso (RLS) já funcionam por filme. Uma tabela só de sessões pediria refazer tudo isso. O custo é o tamanho: o limite de um filme subiu de 32 KB para 256 KB (`supabase-sessoes.sql`).

**Funções de sessão** (`lib/films.ts`):

| Função | Para quê |
| --- | --- |
| `pastOf(film)` | As sessões anteriores |
| `sessionAt(film, no)` | Uma sessão para editar. `no` 0 é a mais antiga |
| `entriesOf(films)` | Todas as sessões no formato de filme (Diário, reviews, estatísticas). São cópias |
| `draftKey(key, film, no)` | A chave do rascunho daquela sessão |

**Como conta um filme revisto:** 1 filme no total, na meta e na média do ano, com a nota mais recente daquele ano. Cada sessão conta no Diário, nas reviews e na sequência de dias.

**Rascunhos** (`lib/draft.ts`), só no aparelho, apagados ao sair da conta:

- `lantRascunhos`: texto de review ainda não salvo.
- `lantEdicoes`: mudanças do Editar ainda sem Pronto.

## Limites conhecidos

- O convite do ingresso é **um por amigo e por filme**: ir de novo ao cinema com o mesmo amigo não manda outro convite.
- As curtidas são do filme: aparecem na review mais nova.
- Antes da 2.5, o "Revi" guardava só a nota anterior (`p`). Nesses filmes, a sessão antiga aparece sem data e sem review, e dá para preencher.

## Testes

`src/screens/avaliar.test.tsx` cobre este fluxo. As sessões também estão em `films.test.ts`, `stats.test.ts`, `diario.test.tsx` e `ReviewsPage.test.tsx`, o cartão "Minha nota" em `FilmPage.test.tsx`, e o Compartilhar em `ShareSheet.test.tsx`. Os avisos estão em `avisos.test.ts`, `seen.test.ts` e `Notices.test.tsx`, e o Palpite em `Home.test.tsx`. Rodar tudo: `npm test`.
