// Amigos: pedidos de amizade, a lista de amigos e o botão de adicionar. Abre pelo perfil.
import { FriendRow } from "../components/FriendRow";
import { useAct } from "../components/hooks";
import { SentRequest } from "../components/SentRequest";
import { Button } from "../components/ui/Button";
import { cloud, useCloud } from "../lib/cloud";
import { nav } from "../nav";

export function Friends() {
  const { friends } = useCloud();
  const { busy, err, setErr, act } = useAct();
  const empty = !friends.list.length && !friends.outgoing.length;
  return (
    <div className="screen v2diary">
      <div className="v2dtop">
        <h1 className="v2dh">Amigos</h1>
        <Button size="sm" variant="secondary" id="fadd" onClick={() => nav.open({ k: "addFriend" })}>
          Adicionar
        </Button>
      </div>

      {friends.incoming.length > 0 && (
        <section className="v2month">
          <div className="v2mh">
            <h2>Pedidos de amizade</h2>
            <span>{friends.incoming.length}</span>
          </div>
          <div className="frs">
            {friends.incoming.map((p) => (
              <FriendRow
                key={p.id}
                p={p}
                right={
                  <>
                    <Button
                      size="sm"
                      data-ok={p.id}
                      disabled={busy === p.id}
                      onClick={() => void act(cloud.acceptFriend, p.id!)}
                    >
                      Aceitar
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      data-no={p.id}
                      disabled={busy === p.id}
                      onClick={() => void act(cloud.removeFriend, p.id!)}
                    >
                      Recusar
                    </Button>
                  </>
                }
              />
            ))}
          </div>
        </section>
      )}

      <section className="v2month">
        <div className="v2mh">
          <h2>Seus amigos</h2>
          <span>
            {friends.list.length} {friends.list.length === 1 ? "amigo" : "amigos"}
          </span>
        </div>
        <div className="frs">
          {empty && <p className="empty">Ninguém por aqui ainda. Adicione um amigo pelo @ dele.</p>}
          {friends.list.map((p) => (
            <FriendRow key={p.id} p={p} right={<i>›</i>} onClick={() => nav.push({ k: "friend", id: p.id! })} />
          ))}
          {friends.outgoing.map((p) => (
            <SentRequest key={p.id} p={p} onResult={setErr} />
          ))}
        </div>
      </section>
      <p className={`fmsg${err ? " bad" : ""}`} id="fm">
        {err}
      </p>
    </div>
  );
}
