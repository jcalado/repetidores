import { formatMhz } from './format-mhz'

/**
 * Registry of the public, read-only API endpoints documented at /api.
 *
 * This is the single source of truth for that page: add an endpoint here and it
 * shows up in the index and the body. Only list endpoints we are willing to keep
 * stable for third parties. Text wrapped in `backticks` renders as inline code.
 */

/** URL shown in the examples. Always the production API, whatever the build targets. */
export const API_DOCS_PUBLIC_BASE = 'https://api.radioamador.info/api'

export interface ApiParam {
  name: string
  type: string
  description: string
}

export interface ApiSample {
  caption: string
  /** Shown when the API cannot be reached at build time. */
  body: string
  /**
   * Shapes the live response into what the page shows. Return null when the
   * response does not look as expected and the fallback should be used instead.
   */
  trim?: (json: any) => unknown // eslint-disable-line @typescript-eslint/no-explicit-any
}

const MORE = '__more__'

/** Marks omitted fields in a trimmed object: spread it last. Renders as `// … text`. */
const moreFields = (text: string) => ({ [MORE]: text })
/** Marks omitted items in a trimmed array: put it last. Renders as `// … text`. */
const moreItems = (text: string) => `${MORE}:${text}`

function pick(source: Record<string, unknown>, keys: string[]) {
  return Object.fromEntries(keys.filter((k) => k in source).map((k) => [k, source[k]]))
}

/** Pretty-prints a trimmed sample, turning the "more" markers into comments. */
export function formatSample(value: unknown): string {
  const lines = JSON.stringify(value, null, 2).split('\n')
  const marker = /^(\s*)"__more__(?:": "|:)(.*)",?$/
  return lines
    .map((line, i) => {
      const m = line.match(marker)
      if (m) return `${m[1]}// … ${m[2]}`
      // the marker is always last, so the line before it carries a comma JSON would not have
      return marker.test(lines[i + 1] ?? '') ? line.replace(/,$/, '') : line
    })
    .join('\n')
}

const REPEATER_SAMPLE_FIELDS = [
  'id',
  'callsign',
  'status',
  'nodeType',
  'modes',
  'frequencies',
  'latitude',
  'longitude',
  'qth_locator',
  'power',
  'association',
  'owner',
  'updatedAt',
]

export interface ApiEndpoint {
  /** Anchor id, also used in the index. */
  id: string
  navLabel: string
  /** Path relative to the API base. `{name}` marks a path parameter. */
  path: string
  description: string
  params?: ApiParam[]
  /** Path and query of a request that works against production. */
  example: string
  sample?: ApiSample
}

export interface ApiGroup {
  id: string
  title: string
  endpoints: ApiEndpoint[]
}

export const quickStart = {
  example: '/repeaters?where[callsign][equals]=CQ0VLO&depth=0',
  sample: {
    caption: '200 OK · campos abreviados',
    trim: (json) => {
      const doc = json?.docs?.[0]
      if (!doc?.callsign) return null
      const frequencies = (doc.frequencies ?? []).map((f: Record<string, unknown>) =>
        pick(f, ['outputFrequency', 'inputFrequency', 'tone', 'isPrimary'])
      )
      return {
        docs: [{ ...pick({ ...doc, frequencies }, REPEATER_SAMPLE_FIELDS), ...moreFields('restantes campos') }],
        ...pick(json, ['totalDocs', 'limit', 'page', 'totalPages', 'hasNextPage', 'nextPage']),
      }
    },
    body: `{
  "docs": [
    {
      "id": 89,
      "callsign": "CQ0VLO",
      "status": "active",
      "nodeType": "repeater",
      "modes": ["C4FM"],
      "frequencies": [
        { "outputFrequency": 145.7, "inputFrequency": 145.1, "tone": 82.5, "isPrimary": true }
      ],
      "latitude": 40.08916666666667,
      "longitude": -8.178055555555554,
      "qth_locator": "IN50vc",
      "power": 40,
      "association": 14,
      "owner": "Núcleo de Radioamadores de Coimbra",
      "updatedAt": "2026-01-27T12:32:00.641Z"
      // … restantes campos
    }
  ],
  "totalDocs": 1,
  "limit": 10,
  "page": 1,
  "totalPages": 1,
  "hasNextPage": false,
  "nextPage": null
}`,
  } satisfies ApiSample,
}

export interface Readout {
  callsign: string
  place: string
  frequency: string
  rows: { label: string; value: string }[]
}

/** Shown when the API cannot be reached at build time. */
const readoutFallback: Readout = {
  callsign: 'CQ0VLO',
  place: 'NRC',
  frequency: '145.700',
  rows: [
    { label: 'Desvio', value: '−0.600 MHz' },
    { label: 'CTCSS', value: '82.5 Hz' },
    { label: 'Modo', value: 'C4FM' },
    { label: 'Locator', value: 'IN50vc' },
    { label: 'Potência', value: '40 W' },
  ],
}

/**
 * The quick-start record read the way you would key it into a radio.
 * `repeaterList` is the quick-start response, `associations` the docs of /associations/list.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function buildReadout(repeaterList: any, associations: any[] | null): Readout {
  const doc = repeaterList?.docs?.[0]
  const pair = doc?.frequencies?.find((f: { isPrimary?: boolean }) => f.isPrimary) ?? doc?.frequencies?.[0]
  if (!doc?.callsign || typeof pair?.outputFrequency !== 'number') return readoutFallback

  const rows: Readout['rows'] = []
  if (typeof pair.inputFrequency === 'number') {
    const shift = pair.inputFrequency - pair.outputFrequency
    const sign = shift < 0 ? '−' : shift > 0 ? '+' : ''
    rows.push({ label: 'Desvio', value: `${sign}${Math.abs(shift).toFixed(3)} MHz` })
  }
  if (typeof pair.tone === 'number') rows.push({ label: 'CTCSS', value: `${pair.tone} Hz` })
  if (Array.isArray(doc.modes) && doc.modes.length) rows.push({ label: 'Modo', value: doc.modes.join(' · ') })
  if (doc.qth_locator) rows.push({ label: 'Locator', value: doc.qth_locator })
  if (typeof doc.power === 'number') rows.push({ label: 'Potência', value: `${doc.power} W` })

  const associationId = typeof doc.association === 'object' ? doc.association?.id : doc.association
  const association = associations?.find((a) => a.id === associationId)

  return {
    callsign: doc.callsign,
    place: association?.abbreviation ?? '',
    frequency: formatMhz(pair.outputFrequency),
    rows,
  }
}

export const repeaterFilters: { goal: string; query: string }[] = [
  { goal: 'Apenas DMR', query: 'where[modes][in]=DMR' },
  {
    goal: 'Banda de 70 cm',
    query: 'where[outputFrequency][greater_than_equal]=430&where[outputFrequency][less_than_equal]=440',
  },
  { goal: 'Ativos, ordenados por indicativo', query: 'where[status][equals]=active&sort=callsign' },
  { goal: 'De uma associação', query: 'where[association][equals]=14' },
  { goal: 'Apenas indicativo e locator', query: 'select[callsign]=true&select[qth_locator]=true' },
]

export const repeaterFields: ApiParam[] = [
  { name: 'callsign', type: 'texto', description: 'Indicativo, único. Exemplo: `CQ0VLO`.' },
  { name: 'name', type: 'texto', description: 'Nome opcional do repetidor, por exemplo o local. Pode ser `null`.' },
  { name: 'status', type: 'texto', description: 'Estado declarado pelo responsável, por exemplo `active`.' },
  { name: 'nodeType', type: 'texto', description: '`repeater`, `simplex` e outros tipos de nó.' },
  { name: 'modes', type: 'lista', description: 'Modos suportados: `FM`, `DMR`, `D-STAR`, `C4FM`, `EchoLink`…' },
  {
    name: 'frequencies[]',
    type: 'lista',
    description:
      'Um par por banda: `outputFrequency` e `inputFrequency` em MHz, `tone` (CTCSS) em Hz. `isPrimary` marca o par principal. Desvio = entrada − saída.',
  },
  { name: 'latitude, longitude', type: 'número', description: 'Graus decimais, WGS84.' },
  { name: 'qth_locator', type: 'texto', description: 'Maidenhead de 6 caracteres, calculado a partir das coordenadas.' },
  { name: 'dmrConfig', type: 'objeto', description: 'Color code, DMR ID, rede e talkgroups por time slot.' },
  { name: 'dstarConfig, c4fmConfig', type: 'objeto', description: 'Módulo e refletor D-STAR; rede, nó e sala C4FM.' },
  { name: 'echolinkConfig, allstarConfig', type: 'objeto', description: 'Número de nó e conferência, quando existem.' },
  { name: 'power', type: 'número', description: 'Potência em watts.' },
  { name: 'association', type: 'id ou objeto', description: 'Associação responsável. Depende de `depth`.' },
  { name: 'updatedAt', type: 'data ISO', description: 'Última alteração ao registo, em UTC.' },
]

export const statusCategories: { name: string; meaning: string }[] = [
  { name: 'ok', meaning: 'mais de 70% de votos positivos' },
  { name: 'prob-bad', meaning: 'entre 30% e 70%' },
  { name: 'bad', meaning: 'menos de 30%' },
  { name: 'unknown', meaning: 'menos de 5 votos' },
]

export const apiGroups: ApiGroup[] = [
  {
    id: 'repetidores',
    title: 'Repetidores',
    endpoints: [
      {
        id: 'listar-repetidores',
        navLabel: 'Listar e filtrar',
        path: '/repeaters',
        description:
          'Lista paginada de repetidores, hotspots e nós simplex. Exclui repetidores desativados.',
        params: [
          {
            name: 'limit',
            type: 'inteiro',
            description: 'Registos por página (10 por omissão). `limit=200` devolve a lista completa em duas páginas.',
          },
          {
            name: 'page',
            type: 'inteiro',
            description: 'Número da página, a partir de 1. Avance enquanto `hasNextPage` for `true`.',
          },
          {
            name: 'depth',
            type: '0 ou 1',
            description: '`0` devolve só o id em `association`; `1` devolve o objeto completo.',
          },
          {
            name: 'sort',
            type: 'campo',
            description: 'Campo de ordenação, por exemplo `sort=callsign`. O prefixo `-` inverte a ordem.',
          },
          {
            name: 'where[campo][operador]',
            type: 'filtro',
            description: 'Filtro por campo. Vários filtros combinam-se com E.',
          },
          {
            name: 'select[campo]',
            type: 'true',
            description: 'Limita a resposta aos campos indicados.',
          },
        ],
        example: '/repeaters?limit=200&page=1&depth=0&where[modes][in]=DMR',
      },
      {
        id: 'um-repetidor',
        navLabel: 'Um repetidor',
        path: '/repeaters/{id}',
        description:
          'Repetidor por id numérico. Para pesquisar por indicativo, use `where[callsign][equals]`.',
        example: '/repeaters/89?depth=1',
      },
    ],
  },
  {
    id: 'associacoes',
    title: 'Associações',
    endpoints: [
      {
        id: 'listar-associacoes',
        navLabel: 'Listar',
        path: '/associations/list',
        description:
          'Associações e clubes por ordem de sigla, com o número de repetidores de cada. Sem paginação.',
        example: '/associations/list',
        sample: {
          caption: '200 OK · primeiro registo',
          trim: (json) => {
            const docs = json?.docs
            if (!Array.isArray(docs) || docs.length === 0) return null
            const first = pick(docs[0], [
              'id',
              'name',
              'abbreviation',
              'displayName',
              'slug',
              'website',
              'repeaterCount',
            ])
            return { docs: docs.length > 1 ? [first, moreItems(`mais ${docs.length - 1} associações`)] : [first] }
          },
          body: `{
  "docs": [
    {
      "id": 38,
      "name": "Associação Amigos da Rádio do Norte",
      "abbreviation": "AARN",
      "displayName": "Associação Amigos da Rádio do Norte (AARN)",
      "slug": "aarn",
      "website": "https://www.arnorte.pt/",
      "repeaterCount": 2
    }
    // … mais 41 associações
  ]
}`,
        },
      },
      {
        id: 'uma-associacao',
        navLabel: 'Uma associação',
        path: '/associations/{slug}',
        description:
          'Associação por `slug`, com os seus repetidores em `repeaters`, ordenados por indicativo. Mesmos campos de `/repeaters`.',
        example: '/associations/nrc',
        sample: {
          caption: '200 OK · campos abreviados',
          trim: (json) => {
            if (!json?.slug || !Array.isArray(json.repeaters)) return null
            return {
              ...pick(json, ['id', 'name', 'abbreviation', 'slug']),
              repeaters: json.repeaters.map((r: Record<string, unknown>) => pick(r, ['id', 'callsign', 'modes'])),
            }
          },
          body: `{
  "id": 14,
  "name": "Núcleo de Radioamadores de Coimbra",
  "abbreviation": "NRC",
  "slug": "nrc",
  "repeaters": [
    { "id": 88, "callsign": "CQ0ULO", "modes": ["C4FM"] },
    { "id": 89, "callsign": "CQ0VLO", "modes": ["C4FM"] }
  ]
}`,
        },
      },
    ],
  },
  {
    id: 'estado',
    title: 'Estado',
    endpoints: [
      {
        id: 'estado-repetidor',
        navLabel: 'Votos de um repetidor',
        path: '/repeaters/stats/{indicativo}',
        description:
          'Votos dos operadores nos últimos 30 dias. A chave é o indicativo, não o id.',
        example: '/repeaters/stats/CQ0VAL',
        sample: {
          caption: '200 OK',
          trim: (json) => (typeof json?.total === 'number' ? json : null),
          body: `{
  "up": 2,
  "down": 0,
  "total": 2,
  "windowDays": 30,
  "category": "unknown",
  "lastPositiveVote": "2026-12-08T16:40:47.987Z"
}`,
        },
      },
      {
        id: 'estado-todos',
        navLabel: 'Votos de todos',
        path: '/vote-stats',
        description:
          'O mesmo resumo para todos os repetidores com votos, num objeto indexado por indicativo.',
        example: '/vote-stats',
      },
    ],
  },
]
