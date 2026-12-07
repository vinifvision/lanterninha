import type { Profile } from '../../lib/types';

interface Props {
  p?: Pick<Profile, 'avatar' | 'display_name' | 'username'> | null;
  /** Usado para a inicial quando não há nome (ex.: o e-mail no cadastro) */
  fallback?: string;
  /** Anel aceso: a pessoa tem algo novo que você ainda não viu. Só use com esse sentido. */
  ring?: boolean;
  /** s = 28px (listas pequenas), m = 40px (linhas), l = 72px (perfil). Sem size, quem manda é o CSS da tela. */
  size?: 's' | 'm' | 'l';
}

/** Foto de perfil, ou a inicial do nome quando não há foto. */
export function Avatar({ p, fallback, ring, size }: Props) {
  const letter = ((p && (p.display_name || p.username)) || fallback || '?')[0].toUpperCase();
  const av = (
    <div className={size ? `av av-${size}` : 'av'}>
      {p?.avatar ? <img src={p.avatar} alt="" /> : letter}
    </div>
  );
  return ring ? <div className="avr" aria-label="Tem novidade">{av}</div> : av;
}
