// Cartão do Lanterninha de Ouro no Início. Não abre nada ainda, por isso não é um botão.
import { ouroVemAi } from '../lib/ouro';
import { Envelope } from './Envelope';

export function OuroCard() {
  if (!ouroVemAi()) return null;
  return (
    <section className="ouro" aria-label="Lanterninha de Ouro">
      <svg className="ouroluz" viewBox="0 0 346 150" aria-hidden="true">
        <path d="M286 96 L120 -30 H190Z" fill="#e8494f" />
        <path d="M286 96 L222 -30 H292Z" fill="#f2c97f" />
        <path d="M286 96 L322 -30 H400Z" fill="#fbf3e2" />
      </svg>
      <Envelope />
      <div className="ourot">
        <h2>Vem aí o Lanterninha de&nbsp;Ouro</h2>
        <p>A votação dos melhores de 2026 começa em janeiro.</p>
      </div>
    </section>
  );
}
