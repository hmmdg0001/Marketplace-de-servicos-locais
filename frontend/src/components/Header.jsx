import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth } from "../firebase.js";
import { Button } from "./ui/button.jsx";
import { NotificationBell } from "./NotificationCenter.jsx";

export default function Header() {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const rota = useLocation().pathname;

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const nome = user?.displayName?.trim() || user?.email?.split("@")[0] || "A minha conta";

  async function sair() {
    try {
      await signOut(auth);
    } catch (erro) {
      console.error("Erro ao terminar sessão:", erro);
    }
  }

  const linkClasse = (destino) =>
    `inline-flex min-h-[44px] items-center rounded-full px-3 py-2 text-sm font-semibold transition-colors hover:bg-brand-primarySoft sm:px-4 ${
      rota === destino ? "text-brand-primary" : "text-brand-ink"
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-brand-line bg-white">
      <div className="container flex h-16 items-center justify-between gap-4">
        <Link to="/" className="font-display text-xl font-extrabold tracking-tight text-brand-ink" aria-label="ServiPerto, início">
          servi<span className="text-brand-primary">perto</span>
        </Link>

        <nav className="flex items-center gap-1 text-sm sm:gap-2" aria-label="Navegação principal">
          {authReady && !user && (
            <>
              <Link to="/servicos" className={`${linkClasse("/servicos")} hidden md:inline-flex`}>
                Juntar como profissional
              </Link>
              <Link to="/conta" className={linkClasse("/conta")}>
                Entrar
              </Link>
              <Button asChild size="sm">
                <Link to="/conta">Registar</Link>
              </Button>
            </>
          )}

          {authReady && user && (
            <>
              <Link to="/pedidos" className={linkClasse("/pedidos")}>
                Os meus pedidos
              </Link>
              <Link to="/servicos" className={`${linkClasse("/servicos")} hidden md:inline-flex`}>
                Os meus serviços
              </Link>
              <Link to="/conta" className={`${linkClasse("/conta")} max-w-[160px] truncate`}>
                {nome}
              </Link>
              <Button type="button" variant="ghost" size="sm" onClick={sair}>
                Sair
              </Button>
            </>
          )}

          <NotificationBell />
        </nav>
      </div>
    </header>
  );
}
