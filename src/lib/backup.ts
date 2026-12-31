// Backup em arquivo: exporta e importa todos os filmes do aparelho.
// Os votos do Lanterninha de Ouro também saem no arquivo, só como cópia: importar não vota de novo.
import { cloud } from './cloud';
import { cleanFilm, films } from './films';
import { today } from './format';
import { votesToRows, type OuroVote } from './ouro';
import type { Film } from './types';

const SEM_VOTOS = ' Não consegui incluir seus votos do Lanterninha de Ouro.';

/** Os votos enviados, ou null se não deu para ler. Espera pouco: o celular só deixa compartilhar logo depois do toque. */
const myVotes = (): Promise<OuroVote[] | null> => Promise.race([
  cloud.myOuro('2026').catch(() => null),
  new Promise<null>((r) => setTimeout(() => r(null), 2500)),
]);

/** Baixa (ou compartilha, no celular) um arquivo com todos os filmes. Devolve a mensagem para mostrar. */
export async function exportBackup(): Promise<string> {
  if (!films.all.length) return 'Ainda não há filmes para exportar.';
  const name = `lanterninha-backup-${today()}.json`;
  const votes = await myVotes();
  const note = votes ? '' : SEM_VOTOS;
  const json = JSON.stringify({
    app: 'lanterninha', versao: 1, exportadoEm: new Date().toISOString(), filmes: films.all,
    ...(votes?.length ? { ouro: { '2026': votesToRows(votes).map(({ place }, i) => ({ ...votes[i], lugar: place })) } } : {}),
  }, null, 1);
  try {
    const file = new File([json], name, { type: 'application/json' });
    if (/iPhone|iPad|iPod|Android/i.test(navigator.userAgent) && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] });
      return 'Backup pronto.' + note;
    }
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') return '';
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  return `Backup baixado: ${name}${note && '.' + note}`;
}

export async function importBackup(file: File): Promise<string> {
  try {
    const data = JSON.parse(await file.text()) as unknown;
    const raw = Array.isArray(data) ? data : ((data as { filmes?: unknown[] })?.filmes ?? []);
    const list = raw.map(cleanFilm).filter((f): f is Film => !!f);
    if (!list.length) throw new Error('vazio');
    const { added, updated } = films.merge(list);
    return `${added} novos, ${updated} atualizados.`;
  } catch {
    return 'Não consegui ler esse arquivo.';
  }
}
