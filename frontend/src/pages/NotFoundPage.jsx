import { Link } from "react-router-dom";
import { Button } from "../components/ui/button.jsx";

export default function NotFoundPage() {
  return (
    <div className="min-h-screen bg-brand-mist px-5 py-24 text-center font-sans">
      <p className="text-sm font-bold uppercase tracking-widest text-brand-purpleDark">404</p>
      <h1 className="mt-3 font-display text-4xl font-extrabold text-brand-navy">Página não encontrada</h1>
      <p className="mx-auto mt-3 max-w-md text-brand-muted">
        O endereço que procuras não existe ou foi movido.
      </p>
      <Button asChild className="mt-7">
        <Link to="/">Voltar ao início</Link>
      </Button>
    </div>
  );
}
