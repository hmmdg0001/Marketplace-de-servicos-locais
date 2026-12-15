import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  Bug,
  Car,
  ClipboardList,
  Droplets,
  Hammer,
  Leaf,
  MapPin,
  PaintRoller,
  PlugZap,
  Scissors,
  Search,
  Settings,
  Shirt,
  SlidersHorizontal,
  Sparkles,
  Truck,
  Wrench,
} from "lucide-react";
import { PORTUGAL_CITIES } from "../data/cities.js";
import { apiBase, readJson, formatPrice } from "../lib/api.js";
import { Button } from "../components/ui/button.jsx";
import { Input, Select } from "../components/ui/input.jsx";
import { Card, CardContent } from "../components/ui/card.jsx";
import ServiceCard from "../components/ServiceCard.jsx";
import EmptyState from "../components/ui/empty-state.jsx";

const CITIES = PORTUGAL_CITIES.flatMap((group) => group.cities);

const PRICE_OPTIONS = [
  { label: "Qualquer preço", value: "" },
  { label: "Até 25 €", value: "25" },
  { label: "Até 50 €", value: "50" },
  { label: "Até 100 €", value: "100" },
  { label: "Até 250 €", value: "250" },
];

const SORT_OPTIONS = [
  { label: "Mais recentes", value: "" },
  { label: "Preço mais baixo", value: "preco_asc" },
  { label: "Preço mais alto", value: "preco_desc" },
];

const RATING_OPTIONS = [
  { label: "Qualquer classificação", value: "" },
  { label: "4 estrelas ou mais", value: "4" },
  { label: "4,5 estrelas ou mais", value: "4.5" },
];

const PESQUISAS_POPULARES = ["Limpeza de casa", "Canalização", "Eletricidade", "Pintura", "Jardinagem", "Mudanças"];

const ICONE_CATEGORIA = {
  limpeza: Sparkles,
  reparacao: Wrench,
  montagem: Hammer,
  beleza: Scissors,
  auto: Car,
  decoracao: PaintRoller,
  jardinagem: Leaf,
  instalacao: PlugZap,
  lavandaria: Shirt,
  manutencao: Settings,
  mudancas: Truck,
  pragas: Bug,
  impermeabilizacao: Droplets,
};

const PASSOS = [
  {
    titulo: "Descreve o que precisas",
    texto: "Conta o trabalho e a zona em poucas palavras.",
  },
  {
    titulo: "Compara profissionais e avaliações",
    texto: "Vê preços, fotografias e avaliações verificadas antes de escolher.",
  },
  {
    titulo: "Marca e acompanha o pedido",
    texto: "Escolhe um horário, fala com o profissional e acompanha cada estado.",
  },
];

function PainelFiltros({
  categories,
  categoria,
  escolherCategoria,
  zona,
  setZona,
  precoMax,
  setPrecoMax,
  avaliacaoMin,
  setAvaliacaoMin,
  sort,
  setSort,
}) {
  const classeSelect = "mt-2 h-11 w-full rounded-xl border border-brand-line bg-white px-3 text-sm text-brand-ink outline-none focus:ring-2 focus:ring-primary";
  const rotulo = "text-xs font-semibold text-brand-muted";

  return (
    <div className="space-y-6">
      <section>
        <h3 className="font-display text-sm font-bold text-brand-ink">Categoria</h3>
        <div className="mt-3 space-y-1">
          <button
            type="button"
            onClick={() => escolherCategoria("")}
            className={`flex min-h-[44px] w-full items-center justify-between rounded-xl px-3 text-left text-sm transition-colors ${
              categoria === "" ? "bg-brand-primarySoft font-semibold text-brand-primaryHover" : "text-brand-muted hover:bg-brand-mist"
            }`}
          >
            <span>Todas</span>
          </button>
          {categories.map((item) => (
            <button
              key={item._id}
              type="button"
              onClick={() => escolherCategoria(item.slug)}
              className={`flex min-h-[44px] w-full items-center justify-between rounded-xl px-3 text-left text-sm transition-colors ${
                categoria === item.slug ? "bg-brand-primarySoft font-semibold text-brand-primaryHover" : "text-brand-muted hover:bg-brand-mist"
              }`}
            >
              <span>{item.nome}</span>
              <span className="text-xs">{item.totalServicos}</span>
            </button>
          ))}
        </div>
      </section>

      <label className={`block ${rotulo}`}>
        Zona
        <select value={zona} onChange={(event) => setZona(event.target.value)} className={classeSelect}>
          <option value="">Todo o país</option>
          {CITIES.map((city) => (
            <option key={city} value={city}>{city}</option>
          ))}
        </select>
      </label>

      <label className={`block ${rotulo}`}>
        Preço máximo
        <select value={precoMax} onChange={(event) => setPrecoMax(event.target.value)} className={classeSelect}>
          {PRICE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </label>

      <label className={`block ${rotulo}`}>
        Avaliação mínima
        <select value={avaliacaoMin} onChange={(event) => setAvaliacaoMin(event.target.value)} className={classeSelect}>
          {RATING_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </label>

      <label className={`block ${rotulo}`}>
        Ordenar
        <select value={sort} onChange={(event) => setSort(event.target.value)} className={classeSelect}>
          {SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </label>
    </div>
  );
}

export default function HomePage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const q = searchParams.get("q") || "";
  const zona = searchParams.get("zona") || "";
  const categoria = searchParams.get("categoria") || "";
  const precoMax = searchParams.get("precoMax") || "";
  const avaliacaoMin = searchParams.get("avaliacaoMin") || "";
  const sort = searchParams.get("sort") || "";
  const page = Math.max(1, Number(searchParams.get("page") || 1));

  const [categories, setCategories] = useState([]);
  const [resultado, setResultado] = useState({ items: [], total: 0, pages: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formQ, setFormQ] = useState(q);
  const [formZona, setFormZona] = useState(zona);
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);

  useEffect(() => {
    fetch(`${apiBase}/categories`)
      .then(readJson)
      .then((data) => setCategories(Array.isArray(data) ? data : []))
      .catch((err) => console.error("Erro ao carregar categorias:", err));
  }, []);

  useEffect(() => {
    const params = new URLSearchParams({ page: String(page), limit: "12" });
    if (q) params.set("q", q);
    if (zona) params.set("zona", zona);
    if (categoria) params.set("categoria", categoria);
    if (precoMax) params.set("precoMax", precoMax);
    if (avaliacaoMin) params.set("avaliacaoMin", avaliacaoMin);
    if (sort) params.set("sort", sort);

    let cancelado = false;
    setLoading(true);
    setError("");

    fetch(`${apiBase}/services?${params.toString()}`)
      .then(readJson)
      .then((data) => {
        if (cancelado) return;
        setResultado({
          items: Array.isArray(data.items) ? data.items : [],
          total: data.total || 0,
          pages: data.pages || 0,
        });
      })
      .catch(() => {
        if (!cancelado) setError("Não foi possível carregar os serviços.");
      })
      .finally(() => {
        if (!cancelado) setLoading(false);
      });

    return () => {
      cancelado = true;
    };
  }, [q, zona, categoria, precoMax, avaliacaoMin, sort, page]);

  function atualizarParametros(novos) {
    const params = new URLSearchParams(searchParams);
    Object.entries(novos).forEach(([chave, valor]) => {
      if (valor === undefined || valor === null || valor === "") params.delete(chave);
      else params.set(chave, String(valor));
    });
    setSearchParams(params);
  }

  function rolarParaResultados() {
    const seccao = document.getElementById("resultados");
    if (!seccao) return;
    const reduzMovimento = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    seccao.scrollIntoView({ behavior: reduzMovimento ? "auto" : "smooth", block: "start" });
  }

  function pesquisar(event) {
    event.preventDefault();
    atualizarParametros({ q: formQ.trim(), zona: formZona, page: undefined });
    rolarParaResultados();
  }

  function pesquisarPopular(termo) {
    setFormQ(termo);
    atualizarParametros({ q: termo, page: undefined });
    rolarParaResultados();
  }

  function escolherCategoria(slug) {
    atualizarParametros({ categoria: slug || undefined, page: undefined });
    rolarParaResultados();
  }

  function mudarPagina(novaPagina) {
    const seccao = document.getElementById("resultados");
    const utilizadorAbaixo = seccao ? seccao.getBoundingClientRect().top < 0 : false;
    atualizarParametros({ page: novaPagina });
    if (utilizadorAbaixo) rolarParaResultados();
  }

  function limparFiltros() {
    setFormQ("");
    setFormZona("");
    setFiltrosAbertos(false);
    setSearchParams(new URLSearchParams());
  }

  const temFiltros = Boolean(q || zona || categoria || precoMax || avaliacaoMin || sort);
  const destaques = resultado.items.slice(0, 4);

  const filtrosProps = {
    categories,
    categoria,
    escolherCategoria,
    zona,
    setZona: (valor) => atualizarParametros({ zona: valor, page: undefined }),
    precoMax,
    setPrecoMax: (valor) => atualizarParametros({ precoMax: valor, page: undefined }),
    avaliacaoMin,
    setAvaliacaoMin: (valor) => atualizarParametros({ avaliacaoMin: valor, page: undefined }),
    sort,
    setSort: (valor) => atualizarParametros({ sort: valor, page: undefined }),
  };

  return (
    <div className="bg-white font-sans text-brand-ink [&_a]:no-underline">
      <section className="border-b border-brand-line bg-brand-primarySoft">
        <div className="container mx-auto max-w-4xl px-5 py-10 text-center md:py-14">
          <h1 className="text-balance font-display text-4xl font-extrabold leading-[1.08] tracking-tight text-brand-ink md:text-5xl">
            Encontra profissionais perto de ti
          </h1>
          <p className="mx-auto mt-4 max-w-lg text-balance text-base leading-relaxed text-brand-muted md:text-lg">
            Compara avaliações e preços de profissionais locais e pede um orçamento em poucos minutos.
          </p>

          <form onSubmit={pesquisar} className="mt-8 flex flex-col gap-3 rounded-2xl border border-brand-line bg-white p-3 text-left shadow-soft md:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted" aria-hidden="true" />
              <Input
                type="search"
                value={formQ}
                onChange={(event) => setFormQ(event.target.value)}
                placeholder="Que serviço procuras?"
                aria-label="Pesquisar serviço"
                className="h-12 pl-11"
              />
            </div>
            <div className="relative md:w-60">
              <MapPin className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted" aria-hidden="true" />
              <Select
                value={formZona}
                onChange={(event) => setFormZona(event.target.value)}
                aria-label="Localização"
                className="h-12 pl-11"
              >
                <option value="">Todo o país</option>
                {CITIES.map((city) => (
                  <option key={city} value={city}>{city}</option>
                ))}
              </Select>
            </div>
            <Button type="submit" size="lg" className="shrink-0">
              Procurar <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <span className="text-sm text-brand-muted">Pesquisas populares:</span>
            {PESQUISAS_POPULARES.map((termo) => (
              <button
                key={termo}
                type="button"
                onClick={() => pesquisarPopular(termo)}
                className="inline-flex min-h-[44px] items-center rounded-full border border-brand-line bg-white px-4 text-sm font-medium text-brand-muted transition-colors hover:border-brand-primary hover:text-brand-primaryHover"
              >
                {termo}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-white py-16 md:py-20">
        <div className="container">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-3xl font-extrabold tracking-tight text-brand-ink">Categorias</h2>
              <p className="mt-2 text-brand-muted">Escolhe uma área e vê os serviços disponíveis.</p>
            </div>
            <Button type="button" variant="outline" onClick={() => escolherCategoria("")}>
              Ver todas
            </Button>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
            {categories.map((item) => {
              const Icone = ICONE_CATEGORIA[item.slug] || Sparkles;
              const ativa = categoria === item.slug;
              return (
                <button key={item._id} type="button" onClick={() => escolherCategoria(item.slug)} className="text-left" aria-pressed={ativa}>
                  <span
                    className={`flex min-h-[108px] flex-col gap-2.5 rounded-2xl border bg-white p-4 transition-colors ${
                      ativa ? "border-brand-primary bg-brand-primarySoft" : "border-brand-line hover:border-brand-primary/60 hover:bg-brand-mist"
                    }`}
                  >
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-primarySoft text-brand-primary">
                      <Icone className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="font-display text-base font-bold text-brand-ink">{item.nome}</span>
                    <span className="text-sm text-brand-muted">
                      {item.totalServicos} {item.totalServicos === 1 ? "serviço" : "serviços"}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section id="como-funciona" className="bg-brand-mist py-16 md:py-20">
        <div className="container">
          <h2 className="text-center font-display text-3xl font-extrabold tracking-tight text-brand-ink">Como funciona</h2>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {PASSOS.map((passo, indice) => (
              <Card key={passo.titulo} className="p-6">
                <span className="font-display text-3xl font-extrabold text-brand-primary">{indice + 1}</span>
                <h3 className="mt-4 font-display text-lg font-bold text-brand-ink">{passo.titulo}</h3>
                <p className="mt-2 text-sm leading-relaxed text-brand-muted">{passo.texto}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-white py-16 md:py-20">
        <div className="container">
          <h2 className="font-display text-3xl font-extrabold tracking-tight text-brand-ink">Serviços em destaque</h2>
          <p className="mt-2 text-brand-muted">Profissionais e serviços da tua comunidade.</p>

          {destaques.length === 0 ? (
            <p className="mt-8 text-sm text-brand-muted">{loading ? "A carregar profissionais…" : "Sem destaques de momento."}</p>
          ) : (
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {destaques.map((servico) => (
                <ServiceCard key={servico._id} servico={servico} acao="Pedir orçamento" />
              ))}
            </div>
          )}
        </div>
      </section>

      <section id="resultados" className="scroll-mt-24 bg-brand-mist py-16 md:py-20">
        <div className="container">
          <div className="grid gap-8 lg:grid-cols-[280px_1fr]">
            <aside className="hidden lg:block" aria-label="Filtros do catálogo">
              <div className="sticky top-24 rounded-2xl border border-brand-line bg-white p-6 shadow-card">
                <h2 className="font-display text-lg font-bold text-brand-ink">Filtros</h2>
                <div className="mt-5">
                  <PainelFiltros {...filtrosProps} />
                </div>
              </div>
            </aside>

            <div className="min-w-0">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="font-display text-3xl font-extrabold tracking-tight text-brand-ink">Serviços perto de ti</h2>
                  <p className="mt-2 text-brand-muted">
                    {loading ? "A carregar serviços…" : `${resultado.total} serviço(s) encontrado(s)`}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button type="button" variant="outline" className="lg:hidden" onClick={() => setFiltrosAbertos((aberto) => !aberto)} aria-expanded={filtrosAbertos}>
                    <SlidersHorizontal className="h-4 w-4" /> Filtros
                  </Button>
                  {temFiltros && (
                    <Button type="button" variant="ghost" size="sm" onClick={limparFiltros}>
                      Limpar filtros
                    </Button>
                  )}
                </div>
              </div>

              {filtrosAbertos && (
                <div className="mt-5 rounded-2xl border border-brand-line bg-white p-6 shadow-card lg:hidden">
                  <PainelFiltros {...filtrosProps} />
                </div>
              )}

              {error && <p className="mt-6 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

              {!loading && !error && resultado.items.length === 0 && (
                <EmptyState
                  icon={Search}
                  title="Sem resultados"
                  text="Não encontrámos serviços com estes filtros. Experimenta outra pesquisa."
                  className="mt-8"
                />
              )}

              <div className="mt-8 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {resultado.items.map((servico) => (
                  <ServiceCard key={servico._id} servico={servico} acao="Ver serviço" />
                ))}
              </div>

              {resultado.pages > 1 && (
                <nav className="mt-10 flex items-center justify-center gap-4" aria-label="Paginação">
                  <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => mudarPagina(page - 1)}>
                    Anterior
                  </Button>
                  <span className="text-sm text-brand-muted">Página {page} de {resultado.pages}</span>
                  <Button type="button" variant="outline" size="sm" disabled={page >= resultado.pages} onClick={() => mudarPagina(page + 1)}>
                    Seguinte
                  </Button>
                </nav>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="bg-brand-band py-14 text-white md:py-16">
        <div className="container flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div>
            <h2 className="font-display text-3xl font-extrabold tracking-tight">És profissional?</h2>
            <p className="mt-2 max-w-xl leading-relaxed text-white/70">
              Publica os teus serviços, recebe pedidos e acompanha o trabalho num só lugar.
            </p>
          </div>
          <Button asChild size="lg" className="bg-white text-brand-primary hover:bg-brand-primarySoft">
            <Link to="/servicos">Publicar um serviço</Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
