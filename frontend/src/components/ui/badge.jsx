import * as React from "react";
import { cva } from "class-variance-authority";
import { cn } from "../../lib/utils.js";

const badgeVariants = cva(
  "inline-flex min-h-6 items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors",
  {
    variants: {
      variant: {
        default: "border-transparent bg-brand-primarySoft text-brand-primaryHover",
        primary: "border-transparent bg-brand-primarySoft text-brand-primaryHover",
        secondary: "border-brand-line bg-white text-brand-ink",
        outline: "border-brand-line bg-white text-brand-ink",
        success: "border-transparent bg-emerald-50 text-emerald-700",
        warning: "border-transparent bg-amber-50 text-amber-800",
        danger: "border-transparent bg-red-50 text-red-700",
        muted: "border-transparent bg-brand-mist text-brand-muted",
        submetido: "border-transparent bg-sky-50 text-sky-700",
        aceite: "border-transparent bg-indigo-50 text-indigo-700",
        emExecucao: "border-transparent bg-amber-50 text-amber-800",
        aguardaConfirmacao: "border-transparent bg-violet-50 text-violet-700",
        concluido: "border-transparent bg-emerald-50 text-emerald-700",
        recusado: "border-transparent bg-red-50 text-red-700",
        cancelado: "border-transparent bg-slate-100 text-slate-600",
      },
    },
    defaultVariants: { variant: "default" },
  }
);

const VARIANTE_POR_ESTADO = {
  Submetido: "submetido",
  Aceite: "aceite",
  "Em execução": "emExecucao",
  "Aguarda confirmação": "aguardaConfirmacao",
  "Concluído": "concluido",
  Recusado: "recusado",
  Cancelado: "cancelado",
};

function Badge({ className, variant, ...props }) {
  return <div className={cn(badgeVariants({ variant, className }))} {...props} />;
}

function BadgeEstado({ estado, className }) {
  return (
    <Badge variant={VARIANTE_POR_ESTADO[estado] || "muted"} className={className}>
      {estado}
    </Badge>
  );
}

export { Badge, BadgeEstado, badgeVariants, VARIANTE_POR_ESTADO };
