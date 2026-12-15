import { Link } from "react-router-dom";
import { CheckCircle2, MapPin, Pencil, Star, Trash2 } from "lucide-react";
import { formatPrice } from "../lib/api.js";
import { Button } from "./ui/button.jsx";
import { Badge } from "./ui/badge.jsx";
import { Card, CardContent } from "./ui/card.jsx";

export default function ServiceCard({ servico, acao = "Ver serviço", gestao = null }) {
  const nota = Number(servico.prestador?.mediaAvaliacoes || 0);
  const totalAvaliacoes = Number(servico.prestador?.totalAvaliacoes || 0);
  const nomePrestador = servico.prestador?.nome || "Prestador";

  return (
    <Card className="group flex h-full flex-col overflow-hidden transition-all hover:border-brand-primary/40 hover:shadow-soft">
      <div className="aspect-[4/3] overflow-hidden bg-brand-primarySoft">
        {servico.imagens?.[0] ? (
          <img
            src={servico.imagens[0]}
            alt={servico.titulo}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full items-center justify-center font-display text-2xl font-extrabold text-brand-primary">
            {(servico.categoria?.nome || "S").charAt(0)}
          </div>
        )}
      </div>

      <CardContent className="flex flex-1 flex-col gap-2 p-5">
        <span className="text-xs font-bold uppercase tracking-wider text-brand-primary">
          {servico.categoria?.nome || "Serviço"}
        </span>
        <h3 className="line-clamp-2 font-display text-base font-bold leading-snug text-brand-ink">
          {servico.titulo}
        </h3>

        <div className="mt-1 flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-primarySoft text-xs font-extrabold text-brand-primaryHover" aria-hidden="true">
            {nomePrestador.charAt(0).toUpperCase()}
          </span>
          <span className="min-w-0 truncate text-sm font-medium text-brand-ink">{nomePrestador}</span>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-brand-muted">
          {totalAvaliacoes > 0 ? (
            <span className="inline-flex items-center gap-1.5">
              <Star className="h-4 w-4 fill-brand-star text-brand-star" aria-hidden="true" />
              <strong className="font-semibold text-brand-ink">{nota.toFixed(1)}</strong>
              ({totalAvaliacoes} avaliações)
            </span>
          ) : (
            <span>Sem avaliações</span>
          )}
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />
            {servico.zona || servico.prestador?.zona}
          </span>
        </div>

        {gestao && (
          <div className="mt-2">
            <Badge variant={servico.ativo === false ? "outline" : "success"}>
              {servico.ativo === false ? "Inativo" : "Ativo"}
            </Badge>
          </div>
        )}

        <div className="mt-auto flex items-center justify-between gap-3 pt-4">
          <strong className="font-display text-lg font-extrabold text-brand-ink">{formatPrice(servico.preco)}</strong>
          {!gestao && (
            <Button asChild size="sm">
              <Link to={`/servico/${servico._id}`}>{acao}</Link>
            </Button>
          )}
        </div>

        {gestao && (
          <div className="flex flex-wrap gap-2 pt-3">
            <Button size="sm" variant="outline" type="button" onClick={gestao.onToggle} disabled={gestao.busy}>
              <CheckCircle2 className="h-3.5 w-3.5" /> {servico.ativo === false ? "Ativar" : "Desativar"}
            </Button>
            <Button size="sm" variant="outline" type="button" onClick={gestao.onEditar} disabled={gestao.busy}>
              <Pencil className="h-3.5 w-3.5" /> Editar
            </Button>
            <Button size="sm" variant="outline" type="button" className="text-brand-danger hover:bg-red-50" onClick={gestao.onApagar} disabled={gestao.busy}>
              <Trash2 className="h-3.5 w-3.5" /> Apagar
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
