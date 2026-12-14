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

1. **Dar a nota** (`screens/Quiz.tsx`): estrelas e o chip "Revi" (só se o filme já tinha nota). Não pergunta onde você viu.
2. Ao tocar em **Continuar**, a nota já é gravada (`films.putRated`). Daqui em diante ela existe, mesmo que a pessoa saia.
3. **Review e detalhes** (`screens/Details.tsx`): tudo opcional. Cada mudança grava na hora. O botão "Continuar" fica preso embaixo.
4. **Nota pronta** (`screens/Result.tsx`): o ingresso, a sua review (ou "Escrever review") e o som do rolo.

## Desistir no meio

- Voltando de Review e detalhes, as estrelas aparecem **só com o X** (sem a seta). O X, o voltar do Android e o do navegador **desfazem** a nota (`films.undoRated`) e devolvem a avaliação que existia antes.
- A review que já estava escrita não se perde: vira rascunho.

## Corrigir só a nota

No **Editar do filme**, "Mudar nota" abre uma folha só com as estrelas (`components/FixRating.tsx`).

- Muda só o campo `s`. Data, ingresso e review continuam.
- Não passa por Review e detalhes nem pela Nota pronta.
- O horário `ts` **não muda**: o filme fica no mesmo lugar do diário e o anel dos amigos não acende.
- A sincronização descobre o que mudou pelo conteúdo (`fhash`), não pelo horário, então a nota nova sobe normalmente.

## Editar do filme

`overlays/FilmEdit.tsx` trabalha numa **cópia**:

- Review, onde viu, ingresso, com quem viu e data só são gravados no **Pronto**. Os convites do ingresso só saem nessa hora.
- **Fechar** (e os dois voltar) com mudanças: o primeiro toque avisa ("Descartar?"), o segundo descarta.
- Enquanto está aberto, a sincronização não traz nada da nuvem (`cloud.setPaused`).
- "Refazer as perguntas" e "Reassisti" gravam o que foi ajeitado antes de começar.

## Peças reaproveitadas

| Peça | O que faz | Onde aparece |
| --- | --- | --- |
| `ReviewField` + `useReview` | Caixa de review, spoiler e rascunho | Detalhes, Editar, editor de review |
| `WherePicker` | Cinema, Em casa, Outro lugar (tocar de novo desmarca) | Detalhes, Editar |
| `TicketEditor`, `WatchedWith`, `WhenRow` | Ingresso, com quem viu, data | Detalhes, Editar, ingresso aberto |
| `MyReview` | Cartão "Sua review" ou "Escrever review" | Nota pronta |
| `StarPicker` | Estrelas de meia em meia | Dar a nota, Corrigir a nota |

As peças de editar a sessão **não gravam sozinhas**: recebem `value` e avisam pelo `onChange`. Quem decide quando gravar é a tela. Detalhes grava na hora com `saveSession` (`lib/session.ts`), e o Editar espera o Pronto.

## O que fica guardado

Cada filme é um registro (`Film`, em `lib/types.ts`), salvo no aparelho e na tabela `films` do Supabase (campo `data`).

| Campo | O que é |
| --- | --- |
| `s` | Nota, de 0,5 a 5 |
| `ts` | Quando a avaliação foi feita (ordem do diário e anel dos amigos) |
| `d` | Data em que viu |
| `w` | Onde viu: `cine`, `casa` ou `outro` |
| `tk` | Ingresso: cinema e amigos que foram junto (eles confirmam) |
| `com` | Com quem viu fora do cinema (só uma anotação sua) |
| `note`, `sp` | Review e se tem spoiler |
| `p`, `n` | Nota anterior e quantas vezes viu (no "Revi") |

**Rascunhos** (`lib/draft.ts`), só no aparelho, apagados ao sair da conta:

- `lantRascunhos`: texto de review ainda não salvo.
- `lantEdicoes`: mudanças do Editar ainda sem Pronto.

## Limite conhecido

Hoje existe **um registro por filme**. Com o "Revi", a sessão nova substitui a antiga: a data, o ingresso e a review antigos se perdem (fica só a nota anterior, em `p`). Guardar cada sessão está planejado na 2.5.

## Testes

`src/screens/avaliar.test.tsx` cobre este fluxo. Rodar: `npx vitest run src/screens/avaliar.test.tsx`.
