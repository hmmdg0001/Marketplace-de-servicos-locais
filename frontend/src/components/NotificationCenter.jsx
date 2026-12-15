import { createContext, useContext, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { onAuthStateChanged } from "firebase/auth";
import { Bell, BellOff, X } from "lucide-react";
import { auth } from "../firebase.js";
import { apiBase, readJson, formatDateTime } from "../lib/api.js";
import EmptyState from "./ui/empty-state.jsx";

const ContextoNotificacoes = createContext(null);

export function useNotificacoes() {
  return useContext(ContextoNotificacoes);
}

export function NotificationProvider({ children }) {
  const [user, setUser] = useState(null);
  const [itens, setItens] = useState([]);
  const [aberto, setAberto] = useState(false);
  const [toast, setToast] = useState(null);
  const ultimoIdRef = useRef(null);
  const primeiroCarregamentoRef = useRef(true);

  useEffect(() => onAuthStateChanged(auth, (u) => setUser(u)), []);

  async function carregar() {
    if (!user) return;
    try {
      const token = await user.getIdToken();
      const data = await fetch(`${apiBase}/notificacoes`, {
        headers: { Authorization: `Bearer ${token}` },
      }).then(readJson);
      if (!Array.isArray(data)) return;

      setItens(data);
      const maisRecente = data[0]?._id || null;
      if (primeiroCarregamentoRef.current) {
        primeiroCarregamentoRef.current = false;
        ultimoIdRef.current = maisRecente;
      } else if (maisRecente && String(maisRecente) !== String(ultimoIdRef.current)) {
        setToast(data.find((n) => String(n._id) === String(maisRecente)) || null);
        ultimoIdRef.current = maisRecente;
      } else if (maisRecente) {
        ultimoIdRef.current = maisRecente;
      }
    } catch (erro) {
      // Falhas em segundo plano não devem interromper a navegação.
      console.error("Erro ao carregar notificações:", erro);
    }
  }

  useEffect(() => {
    if (!user) {
      setItens([]);
      primeiroCarregamentoRef.current = true;
      ultimoIdRef.current = null;
      return;
    }
    carregar();
    const intervalo = setInterval(() => {
      if (!document.hidden) carregar();
    }, 8000);
    return () => clearInterval(intervalo);
  }, [user]);

  useEffect(() => {
    if (!toast) return;
    const temporizador = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(temporizador);
  }, [toast]);

  async function marcarLida(id) {
    if (!user) return;
    try {
      const token = await user.getIdToken();
      const resposta = await fetch(`${apiBase}/notificacoes/${id}/lida`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (resposta.ok) {
        const atualizada = await readJson(resposta);
        setItens((prev) => prev.map((n) => (String(n._id) === String(id) ? atualizada : n)));
      }
    } catch (erro) {
      console.error("Erro ao marcar notificação:", erro);
    }
  }

  async function lerTodas() {
    if (!user) return;
    try {
      const token = await user.getIdToken();
      const resposta = await fetch(`${apiBase}/notificacoes/ler-todas`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (resposta.ok) setItens((prev) => prev.map((n) => ({ ...n, lida: true })));
    } catch (erro) {
      console.error("Erro ao marcar notificações:", erro);
    }
  }

  const naoLidas = itens.filter((n) => !n.lida).length;
  const valor = { itens, naoLidas, aberto, setAberto, marcarLida, lerTodas, recarregar: carregar };

  return (
    <ContextoNotificacoes.Provider value={valor}>
      {children}
      {toast && (
        <div className="fixed right-4 top-4 z-50 flex w-[320px] max-w-[calc(100vw-2rem)] flex-col gap-1 rounded-2xl border border-brand-line border-l-4 border-l-brand-primary bg-white p-4 shadow-soft" role="status">
          <strong className="text-sm text-brand-primaryHover">{toast.titulo}</strong>
          <span className="text-sm leading-relaxed text-brand-muted">{toast.texto}</span>
          <Link to={`/pedidos/${toast.pedidoId}`} className="text-sm font-semibold text-brand-primary hover:underline" onClick={() => { marcarLida(toast._id); setToast(null); }}>
            Ver pedido →
          </Link>
          <button type="button" aria-label="Fechar" onClick={() => setToast(null)} className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-full text-brand-muted hover:bg-brand-mist">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </ContextoNotificacoes.Provider>
  );
}

export function NotificationBell() {
  const contexto = useNotificacoes();
  if (!contexto) return null;

  const { itens, naoLidas, aberto, setAberto, marcarLida, lerTodas } = contexto;

  return (
    <div className="relative flex items-center text-left">
      <button
        type="button"
        className="relative flex h-11 w-11 items-center justify-center rounded-full text-brand-ink transition-colors hover:bg-brand-primarySoft"
        aria-label={`Notificações${naoLidas ? `, ${naoLidas} por ler` : ""}`}
        aria-expanded={aberto}
        onClick={() => setAberto(!aberto)}
      >
        <Bell className="h-5 w-5" aria-hidden="true" />
        {naoLidas > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-danger px-1 text-xs font-bold text-white">
            {naoLidas}
          </span>
        )}
      </button>

      {aberto && (
        <div className="absolute right-0 top-12 z-30 max-h-[380px] w-[320px] max-w-[calc(100vw-2rem)] overflow-y-auto rounded-2xl border border-brand-line bg-white text-left shadow-soft">
          <div className="flex items-center justify-between gap-3 border-b border-brand-line px-4 py-3">
            <strong className="text-sm text-brand-ink">Notificações</strong>
            {naoLidas > 0 && (
              <button type="button" onClick={lerTodas} className="text-xs font-semibold text-brand-primary hover:underline">
                Marcar todas como lidas
              </button>
            )}
          </div>
          {itens.length === 0 ? (
            <div className="p-3">
              <EmptyState compact icon={BellOff} title="Sem notificações" text="Ainda não tens avisos." className="border-0" />
            </div>
          ) : (
            <ul className="space-y-1 p-2">
              {itens.map((item) => (
                <li key={item._id}>
                  <Link
                    to={`/pedidos/${item.pedidoId}`}
                    onClick={() => {
                      marcarLida(item._id);
                      setAberto(false);
                    }}
                    className={`block rounded-xl px-3 py-2.5 hover:bg-brand-mist ${item.lida ? "" : "bg-brand-primarySoft"}`}
                  >
                    <strong className="block text-sm text-brand-primaryHover">{item.titulo}</strong>
                    <span className="mt-0.5 block text-sm leading-relaxed text-brand-muted">{item.texto}</span>
                    <small className="mt-1 block text-xs text-brand-muted">{formatDateTime(item.createdAt)}</small>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
