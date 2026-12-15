import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { Menu, X } from "lucide-react";
import { auth } from "../firebase.js";
import { Button } from "./ui/button.jsx";
import { NotificationBell } from "./NotificationCenter.jsx";

export default function Header() {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [menuAberto, setMenuAberto] = useState(false);
  const rota = useLocation().pathname;

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    setMenuAberto(false);
  }, [rota]);

  const nome = user?.displayName?.trim() || user?.email?.split("@")[0] || "A minha conta";

  async function sair() {
    setMenuAberto(false);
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

        <div className="flex items-center gap-1 sm:gap-2">
          <nav className="hidden items-center gap-2 text-sm md:flex" aria-label="Navegação principal">
            {authReady && !user && (
              <>
                <Link to="/servicos" className={linkClasse("/servicos")}>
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
                <Link to="/servicos" className={linkClasse("/servicos")}>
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
          </nav>

          <NotificationBell />

          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="min-h-[44px] min-w-[44px] px-2 md:hidden"
            aria-expanded={menuAberto}
            aria-controls="menu-mobile"
            aria-label={menuAberto ? "Fechar menu" : "Abrir menu"}
            onClick={() => setMenuAberto((aberto) => !aberto)}
          >
            {menuAberto ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </Button>
        </div>
      </div>

      {menuAberto && (
        <div id="menu-mobile" className="absolute inset-x-0 top-full border-b border-brand-line bg-white shadow-soft md:hidden">
          <nav className="container flex flex-col gap-1 py-3" aria-label="Navegação principal (mobile)">
            {authReady && !user && (
              <>
                <Link to="/servicos" className={`${linkClasse("/servicos")} w-full`}>
                  Juntar como profissional
                </Link>
                <Link to="/conta" className={`${linkClasse("/conta")} w-full`}>
                  Entrar
                </Link>
                <Button asChild size="sm" className="mt-1 w-full justify-start">
                  <Link to="/conta">Registar</Link>
                </Button>
              </>
            )}

            {authReady && user && (
              <>
                <Link to="/pedidos" className={`${linkClasse("/pedidos")} w-full`}>
                  Os meus pedidos
                </Link>
                <Link to="/servicos" className={`${linkClasse("/servicos")} w-full`}>
                  Os meus serviços
                </Link>
                <Link to="/conta" className={`${linkClasse("/conta")} w-full truncate`}>
                  {nome}
                </Link>
                <Button type="button" variant="ghost" size="sm" className="w-full justify-start" onClick={sair}>
                  Sair
                </Button>
              </>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
