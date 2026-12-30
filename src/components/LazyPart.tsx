// Parte do app baixada só na hora de usar (lazy). Enquanto baixa, mostra um fundo; se não der, oferece recarregar.
// Isso acontece sem internet ou quando saiu uma versão nova e o arquivo antigo não existe mais no site.
import { Component, Suspense, type ReactNode } from 'react';
import { nav } from '../nav';
import { Button } from './ui/Button';

export class LazyPart extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return <Suspense fallback={<div className="lazyp" aria-busy="true" />}>{this.props.children}</Suspense>;
    return (
      <div className="lazyp" role="alert">
        <p>Não consegui abrir agora. Confira a internet e tente de novo.</p>
        <Button onClick={() => location.reload()}>Tentar de novo</Button>
        <button className="lnk" onClick={() => nav.close()}>Voltar</button>
      </div>
    );
  }
}
