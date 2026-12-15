import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiBase, readJson } from "../lib/api.js";

export default function Footer() {
  const [categorias, setCategorias] = useState([]);

  useEffect(() => {
    fetch(`${apiBase}/categories`)
      .then(readJson)
      .then((data) => setCategorias(Array.isArray(data) ? data : []))
      .catch(() => setCategorias([]));
  }, []);

  const linkClasse = "text-sm text-white/70 transition-colors hover:text-white";

  return (
    <footer className="bg-brand-band text-white">
      <div className="container grid gap-10 py-14 md:grid-cols-5">
        <div className="md:col-span-2">
          <p className="font-display text-xl font-extrabold tracking-tight">
            servi<span className="text-brand-primary">perto</span>
          </p>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-white/70">
            Serviços locais com profissionais avaliados, marcação simples e acompanhamento do pedido.
          </p>
        </div>

        <nav aria-label="Produto">
          <h3 className="font-display text-sm font-bold uppercase tracking-wider text-white/90">Produto</h3>
          <ul className="mt-4 space-y-2.5">
            <li><Link className={linkClasse} to="/">Explorar serviços</Link></li>
            <li><Link className={linkClasse} to="/#como-funciona">Como funciona</Link></li>
            <li><Link className={linkClasse} to="/pedidos">Os meus pedidos</Link></li>
            <li><Link className={linkClasse} to="/servicos">Os meus serviços</Link></li>
          </ul>
        </nav>

        <nav aria-label="Categorias">
          <h3 className="font-display text-sm font-bold uppercase tracking-wider text-white/90">Categorias</h3>
          <ul className="mt-4 space-y-2.5">
            <li><Link className={linkClasse} to="/">Todas as categorias</Link></li>
            {categorias.slice(0, 6).map((categoria) => (
              <li key={categoria._id}>
                <Link className={linkClasse} to={`/?categoria=${categoria.slug}`}>{categoria.nome}</Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Conta">
          <h3 className="font-display text-sm font-bold uppercase tracking-wider text-white/90">Conta</h3>
          <ul className="mt-4 space-y-2.5">
            <li><Link className={linkClasse} to="/conta">A minha conta</Link></li>
            <li><Link className={linkClasse} to="/conta">Entrar ou registar</Link></li>
            <li><Link className={linkClasse} to="/servicos">Publicar um serviço</Link></li>
          </ul>
        </nav>
      </div>

      <div className="border-t border-white/15">
        <div className="container flex flex-wrap items-center justify-between gap-3 py-5 text-sm text-white/60">
          <span>© {new Date().getFullYear()} ServiPerto</span>
          <span>Feito para aproximar pessoas.</span>
        </div>
      </div>
    </footer>
  );
}
