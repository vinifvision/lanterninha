// A "central" dos dados que vêm da internet (TanStack Query).
// Guarda o que já foi carregado, mostra na hora e atualiza por trás quando o dado fica velho.
import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,          // fresco por 1 minuto: voltar a uma tela nesse tempo não busca de novo
      gcTime: 30 * 60_000,        // o que saiu da tela continua guardado por 30 minutos
      retry: 1,                   // se falhar, tenta mais uma vez antes de mostrar erro
      refetchOnWindowFocus: true, // voltou para o app: atualiza o que estiver velho
      refetchOnReconnect: true,   // a internet voltou: atualiza também
    },
  },
});
