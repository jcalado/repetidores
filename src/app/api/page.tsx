import { CodeExample } from "@/components/api-docs/CodeExample"
import { JsonBlock } from "@/components/api-docs/JsonBlock"
import {
  API_DOCS_PUBLIC_BASE,
  apiGroups,
  buildReadout,
  formatSample,
  quickStart,
  repeaterFields,
  repeaterFilters,
  statusCategories,
  type ApiEndpoint,
  type ApiParam,
  type ApiSample,
} from "@/lib/api-docs"
import { Fragment, type ReactNode } from "react"

const getApiBaseUrl = () =>
  (
    process.env.PAYLOAD_API_BASE_URL ||
    process.env.NEXT_PUBLIC_PAYLOAD_API_BASE_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "")

/** GETs a documented path at build time; returns null if unreachable or on error. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function fetchJson(path: string): Promise<any> {
  try {
    const response = await fetch(`${getApiBaseUrl()}/api${path}`, { headers: { Accept: "application/json" } })
    return response.ok ? await response.json() : null
  } catch {
    return null
  }
}

/** Returns the trimmed live sample, or the static fallback. */
function renderSample(sample: ApiSample, json: unknown): string {
  if (!sample.trim || !json) return sample.body
  try {
    const trimmed = sample.trim(json)
    return trimmed ? formatSample(trimmed) : sample.body
  } catch {
    return sample.body
  }
}

const inlineCode = "rounded border border-border bg-secondary px-1 py-px font-mono text-[0.86em] break-words"

/** Renders `backticked` spans as inline code. */
function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split("`").map((part, i) =>
        i % 2 === 1 ? (
          <code key={i} className={inlineCode}>
            {part}
          </code>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        )
      )}
    </>
  )
}

function DocTable({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="bg-secondary text-left">
            {head.map((h) => (
              <th
                key={h}
                className="border-b border-border px-3.5 py-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&_td]:border-b [&_td]:border-border [&_td]:px-3.5 [&_td]:py-2 [&_td]:align-top [&_tr:last-child_td]:border-b-0">
          {children}
        </tbody>
      </table>
    </div>
  )
}

function ParamRows({ rows }: { rows: ApiParam[] }) {
  return rows.map((row) => (
    <tr key={row.name}>
      <td className="whitespace-nowrap font-mono text-[13px]">{row.name}</td>
      <td className="whitespace-nowrap font-mono text-xs text-muted-foreground">{row.type}</td>
      <td>
        <Rich text={row.description} />
      </td>
    </tr>
  ))
}

function Signature({ path }: { path: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <span className="rounded bg-azulejo-100 px-2 py-0.5 font-mono text-xs font-medium tracking-wide text-azulejo-600 dark:bg-azulejo-900/60 dark:text-azulejo-300">
        GET
      </span>
      <span className="min-w-0 break-words font-mono font-medium">
        {path.split(/(\{[^}]+\})/).map((part, i) =>
          part.startsWith("{") ? (
            <span key={i} className="text-azulejo-600 dark:text-azulejo-300">
              {part}
            </span>
          ) : (
            <Fragment key={i}>{part}</Fragment>
          )
        )}
      </span>
    </div>
  )
}

function Endpoint({
  endpoint,
  sample,
  children,
}: {
  endpoint: ApiEndpoint
  sample?: string
  children?: ReactNode
}) {
  return (
    <div
      id={endpoint.id}
      className="flex min-w-0 scroll-mt-24 flex-col gap-4 border-t border-border pt-8 first:border-t-0 first:pt-0"
    >
      <Signature path={endpoint.path} />
      <p className="max-w-[66ch]">
        <Rich text={endpoint.description} />
      </p>
      {endpoint.params && (
        <DocTable head={["Parâmetro", "Tipo", "Descrição"]}>
          <ParamRows rows={endpoint.params} />
        </DocTable>
      )}
      {children}
      <CodeExample path={endpoint.example} />
      {endpoint.sample && sample && <JsonBlock caption={endpoint.sample.caption} source={sample} />}
    </div>
  )
}

const sectionTitle = "border-b border-border pb-3 text-2xl font-semibold tracking-tight"
const navLink = "py-0.5 text-foreground transition-colors hover:text-azulejo-600 dark:hover:text-azulejo-300"

export default async function ApiDocsPage() {
  const sampled = apiGroups.flatMap((group) => group.endpoints).filter((endpoint) => endpoint.sample)
  const [quickStartJson, associationsJson, totalsJson, ...sampleJsons] = await Promise.all([
    fetchJson(quickStart.example),
    fetchJson("/associations/list"),
    fetchJson("/repeaters?limit=1&depth=0&select[callsign]=true"),
    ...sampled.map((endpoint) => fetchJson(endpoint.example)),
  ])

  const associations: { id: number; abbreviation?: string }[] | null = Array.isArray(associationsJson?.docs)
    ? associationsJson.docs
    : null
  const counts =
    associations && typeof totalsJson?.totalDocs === "number"
      ? { repeaters: totalsJson.totalDocs as number, associations: associations.length }
      : null
  const readout = buildReadout(quickStartJson, associations)
  const samples = new Map(
    sampled.map((endpoint, i) => [endpoint.id, renderSample(endpoint.sample as ApiSample, sampleJsons[i])])
  )

  const nav = [
    {
      title: "Começar",
      links: [
        { href: "#inicio", label: "Introdução" },
        { href: "#primeiro-pedido", label: "Primeiro pedido" },
      ],
    },
    ...apiGroups.map((group) => ({
      title: group.title,
      links: [
        ...group.endpoints.map((e) => ({ href: `#${e.id}`, label: e.navLabel })),
        ...(group.id === "repetidores" ? [{ href: "#campos", label: "Campos" }] : []),
      ],
    })),
    { title: "Regras", links: [{ href: "#boas-praticas", label: "Erros e boas práticas" }] },
  ]

  return (
    <main className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-14 lg:px-8 lg:py-12">
      <aside className="text-sm lg:sticky lg:top-24 lg:self-start">
        <nav aria-label="Índice da documentação" className="flex gap-5 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0">
          {nav.map((group) => (
            <div key={group.title} className="flex shrink-0 items-baseline gap-3 whitespace-nowrap lg:flex-col lg:items-stretch lg:gap-0.5 lg:whitespace-normal">
              <h2 className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground lg:mb-1">
                {group.title}
              </h2>
              {group.links.map((link) => (
                <a key={link.href} href={link.href} className={navLink}>
                  {link.label}
                </a>
              ))}
            </div>
          ))}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-col gap-14 leading-relaxed">
        <section id="inicio" className="grid scroll-mt-24 items-end gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,300px)] md:gap-10">
          <div className="flex min-w-0 flex-col gap-4">
            <h1 className="text-balance text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl">
              Repetidores portugueses em JSON.
            </h1>
            <p className="max-w-[60ch] text-lg text-muted-foreground">
              Dados do Radioamador.info para codeplugs, mapas e apps. Acesso público, sem chave nem registo.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 text-sm">
              <span>URL base</span>
              <code className="break-all rounded-md border border-border bg-secondary px-2.5 py-1 font-mono">
                {API_DOCS_PUBLIC_BASE}
              </code>
            </div>
            <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
              {counts && (
                <>
                  <li>
                    <b className="font-semibold tabular-nums text-foreground">{counts.repeaters}</b> repetidores
                  </li>
                  <li>
                    <b className="font-semibold tabular-nums text-foreground">{counts.associations}</b> associações
                  </li>
                </>
              )}
              <li>
                <b className="font-semibold text-foreground">JSON</b> · HTTPS
              </li>
              <li>Apenas leitura</li>
              <li>
                <a
                  href="/api/openapi.json"
                  className="font-medium text-azulejo-600 underline underline-offset-4 hover:text-azulejo-700 dark:text-azulejo-300 dark:hover:text-azulejo-200"
                >
                  OpenAPI
                </a>
              </li>
            </ul>
          </div>

          <div
            className="flex flex-col gap-3 rounded-lg border border-border bg-secondary px-5 py-4"
            aria-label={`Exemplo: o registo de ${readout.callsign} lido como um canal`}
          >
            <div className="flex items-baseline justify-between text-[13px] text-muted-foreground">
              <b className="font-mono text-sm font-medium text-foreground">{readout.callsign}</b>
              {readout.place && <span>{readout.place}</span>}
            </div>
            <div className="font-mono text-4xl leading-none tracking-tight tabular-nums">
              {readout.frequency}
              <small className="ml-1.5 text-sm tracking-normal text-muted-foreground">MHz</small>
            </div>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[13px]">
              {readout.rows.map((row) => (
                <Fragment key={row.label}>
                  <dt className="text-muted-foreground">{row.label}</dt>
                  <dd className="text-right font-mono tabular-nums">{row.value}</dd>
                </Fragment>
              ))}
            </dl>
            <p className="text-[13px] text-muted-foreground">
              Gerado a partir de um registo da API.
            </p>
          </div>
        </section>

        <section id="primeiro-pedido" className="flex min-w-0 scroll-mt-24 flex-col gap-5">
          <h2 className={sectionTitle}>Primeiro pedido</h2>
          <p className="max-w-[66ch]">
            <Rich text="Consulta por indicativo. Os resultados vêm em `docs` com metadados de paginação." />
          </p>
          <CodeExample path={quickStart.example} />
          <JsonBlock caption={quickStart.sample.caption} source={renderSample(quickStart.sample, quickStartJson)} />
        </section>

        {apiGroups.map((group) => (
          <section key={group.id} className="flex min-w-0 flex-col gap-6">
            <h2 className={sectionTitle}>{group.title}</h2>
            {group.endpoints.map((endpoint) => (
              <Endpoint key={endpoint.id} endpoint={endpoint} sample={samples.get(endpoint.id)}>
                {endpoint.id === "listar-repetidores" && (
                  <>
                    <h3 className="font-semibold">Filtros rápidos</h3>
                    <DocTable head={["Objetivo", "Query"]}>
                      {repeaterFilters.map((filter) => (
                        <tr key={filter.query}>
                          <td className="whitespace-nowrap">{filter.goal}</td>
                          <td>
                            <code className={inlineCode}>{filter.query}</code>
                          </td>
                        </tr>
                      ))}
                    </DocTable>
                  </>
                )}
                {endpoint.id === "estado-repetidor" && (
                  <div className="grid overflow-hidden rounded-lg border border-border sm:grid-cols-4">
                    {statusCategories.map((category) => (
                      <div
                        key={category.name}
                        className="flex flex-col gap-0.5 border-b border-border px-3.5 py-3 text-[13px] text-muted-foreground last:border-b-0 sm:border-b-0 sm:border-r sm:last:border-r-0"
                      >
                        <b className="font-mono text-sm font-medium text-foreground">{category.name}</b>
                        {category.meaning}
                      </div>
                    ))}
                  </div>
                )}
              </Endpoint>
            ))}

            {group.id === "repetidores" && (
              <div id="campos" className="flex min-w-0 scroll-mt-24 flex-col gap-4 border-t border-border pt-8">
                <h3 className="font-semibold">Campos</h3>
                <DocTable head={["Campo", "Tipo", "Descrição"]}>
                  <ParamRows rows={repeaterFields} />
                </DocTable>
                <p className="max-w-[66ch] text-[13px] text-muted-foreground">
                  <Rich text="Compatibilidade: `outputFrequency`, `inputFrequency`, `tone` e `modulation` espelham o par principal. Prefira `frequencies[]` e `modes` em código novo." />
                </p>
              </div>
            )}
          </section>
        ))}

        <section id="boas-praticas" className="flex min-w-0 scroll-mt-24 flex-col gap-5">
          <h2 className={sectionTitle}>Erros e boas práticas</h2>
          <ul className="flex max-w-[66ch] list-disc flex-col gap-2 pl-5">
            <li>
              <Rich text={'Erros devolvem código HTTP adequado e `{ "error": "Association not found" }`. Filtros sem correspondência devolvem `docs` vazio (HTTP 200).'} />
            </li>
            <li>Guarde uma cópia local e atualize-a uma vez por dia: os dados alteram-se poucas vezes por semana.</li>
            <li>Faça os pedidos a partir do seu servidor ou script e sirva a cópia ao cliente.</li>
            <li>Atribua a fonte ao Radioamador.info; envie correções na ficha de cada repetidor no site.</li>
          </ul>
        </section>
      </div>
    </main>
  )
}
