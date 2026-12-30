import { posterUrl } from '../lib/api';
import { useWide } from './hooks';

/** Banner do perfil: uma cena de filme no topo, que some suavemente no fundo da tela. */
export function Banner({ path }: { path: string }) {
  const wide = useWide();
  if (!path) return null;
  return <div className="pbanner" style={{ backgroundImage: `url(${posterUrl(path, wide ? 'w1280' : 'w780')})` }} />;
}
