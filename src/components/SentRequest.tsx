// Pedido de amizade que você enviou e ainda não foi respondido. Dá para cancelar, com segundo toque para confirmar.
import { useState } from 'react';
import { cloud } from '../lib/cloud';
import type { Profile } from '../lib/types';
import { FriendRow } from './FriendRow';
import { useArmed } from './hooks';
import { Button } from './ui/Button';

/** `onResult` recebe '' quando o pedido foi cancelado, ou a mensagem para mostrar. */
export function SentRequest({ p, onResult }: { p: Profile; onResult: (msg: string) => void }) {
  const [armed, press] = useArmed();
  const [busy, setBusy] = useState(false);
  const cancel = async () => {
    if (!press()) return;
    setBusy(true);
    const msg = await cloud.cancelRequest(p.id!);
    setBusy(false);
    onResult(msg);
  };
  return (
    <FriendRow
      p={p} small="Pedido enviado"
      right={<Button size="sm" variant="secondary" disabled={busy} onClick={() => void cancel()}>{armed ? 'Cancelar mesmo?' : 'Cancelar'}</Button>}
    />
  );
}
