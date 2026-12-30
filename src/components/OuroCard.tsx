// Cartão do Lanterninha de Ouro no Início. Muda com a fase da premiação: vem aí, votar, já votou, é hoje.
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { cloud, useCloud } from '../lib/cloud';
import { keys } from '../lib/keys';
import { OURO_DATES, ouroEdition, ouroPhase, testPhase, type OuroPhase } from '../lib/ouro';
import { nav } from '../nav';
import { Envelope } from './Envelope';

const CARD: Record<OuroPhase, { title: string; text: string; light?: 'mid' | 'full' }> = {
  vemai: { title: 'Vem aí o Lanterninha de\u00a0Ouro', text: 'A votação dos melhores de 2026 começa em janeiro.' },
  votar: { title: 'Qual foi o melhor filme de\u00a02026?', text: 'Vote até 15 de janeiro.', light: 'mid' },
  votou: { title: 'Você já votou', text: 'O resultado sai no dia 16, às 19h. Até o dia 15, dá para mudar.' },
  hoje: { title: 'É hoje, às\u00a019h', text: 'Os vencedores do Lanterninha de Ouro.', light: 'mid' },
  resultado: { title: 'Saiu o resultado!', text: 'Venha ver quem ganhou.', light: 'full' },
};
/** O maior tempo que o setTimeout aguenta é perto de 24 dias. Para trocar o cartão na hora certa, um dia basta. */
const DAY = 86_400_000;

export function OuroCard() {
  const account = useCloud();
  const uid = account.user?.id ?? '';
  const edition = ouroEdition(), test = testPhase();
  // As datas de verdade moram no banco; as do código valem até elas chegarem (ou sem internet)
  const dates = useQuery({ queryKey: keys.ouroDates(edition), queryFn: () => cloud.ouroDates(edition), staleTime: 10 * 60_000, enabled: !test }).data ?? OURO_DATES;
  const open = test ? test === 'votar' || test === 'votou' : ouroPhase(dates, false) === 'votar';
  const mine = useQuery({ queryKey: keys.myOuro(edition, uid), queryFn: () => cloud.myOuro(edition), enabled: open && !!uid, staleTime: Infinity });
  const voted = !!mine.data?.length;
  const phase = test === 'votar' && voted ? 'votou' : test ?? ouroPhase(dates, voted);

  // Troca de fase com o app aberto: redesenha na hora marcada
  const [, redraw] = useState(0);
  useEffect(() => {
    const wait = Math.min(...[dates.opens, dates.closes, dates.result].map((t) => t - Date.now()).filter((ms) => ms > 0));
    if (wait > DAY) return;
    const t = setTimeout(() => redraw((n) => n + 1), wait + 50);
    return () => clearTimeout(t);
  });

  // O resultado ainda não tem tela (etapa 4): por enquanto, o cartão dele só aparece no modo de teste
  if (phase === 'resultado' && !test) return null;
  const { title, text, light } = CARD[phase];
  const inside = (
    <>
      <svg className="ouroluz" viewBox="0 0 346 150" aria-hidden="true">
        <path d="M286 96 L120 -30 H190Z" fill="#e8494f" />
        <path d="M286 96 L222 -30 H292Z" fill="#f2c97f" />
        <path d="M286 96 L322 -30 H400Z" fill="#fbf3e2" />
      </svg>
      <Envelope />
      <div className="ourot">
        <h2>{title}</h2>
        <p>{text}</p>
        {phase === 'votar' && <button className="ourobt" onClick={() => nav.open({ k: 'votar' })}>Votar</button>}
      </div>
      {phase === 'votou' && <button className="ouroall" aria-label="Ver ou mudar meus votos" onClick={() => nav.open({ k: 'votar', start: 'lista' })} />}
    </>
  );
  // Enquanto não se sabe se a pessoa já votou, o cartão guarda o lugar para a tela não pular
  const wait = open && !!uid && mine.isLoading;
  return <section className={`ouro${wait ? ' wait' : ''}`} data-light={light} aria-label="Lanterninha de Ouro">{inside}</section>;
}
