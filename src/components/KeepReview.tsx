// Pergunta ao sair do Compartilhar sem ter compartilhado: guardar ou descartar a review que a pessoa acabou de mexer ali.
// É a mesma folha do Corrigir a nota. Tocar fora (ou voltar) só fecha a pergunta e continua no Compartilhar.
import { OverlayPortal } from './Overlay';
import { Button } from './ui/Button';

/** `edited`: já existia uma review antes, e descartar volta o texto dela. */
export function KeepReview({ title, edited, onKeep, onDiscard, onClose }: { title: string; edited: boolean; onKeep: () => void; onDiscard: () => void; onClose: () => void }) {
  return (
    <OverlayPortal>
      <div className="fixwrap" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <div className="fixsheet" role="dialog" aria-labelledby="keept">
          <span className="fixgrab" aria-hidden="true" />
          <h2 id="keept">{edited ? 'Guardar a mudança?' : 'Guardar sua review?'}</h2>
          <p className="fixsub">{title}</p>
          <p className="fixnote">{edited ? 'Se descartar, a review volta a ser como era antes.' : 'Você não compartilhou a imagem, mas a review pode ficar salva no seu diário.'}</p>
          <Button block id="keepok" onClick={onKeep}>Guardar</Button>
          <button type="button" className="fixno" id="keepno" onClick={onDiscard}>Descartar</button>
        </div>
      </div>
    </OverlayPortal>
  );
}
