import { API_DOCS_PUBLIC_BASE, apiGroups, type ApiEndpoint, type ApiParam } from './api-docs'

/** Registry prose uses `backticks` for inline code; the spec gets plain text. */
const plain = (text: string) => text.replace(/`/g, '')

const paginated = (items: object) => ({
  type: 'object',
  properties: {
    docs: { type: 'array', items },
    totalDocs: { type: 'integer' },
    limit: { type: 'integer' },
    page: { type: 'integer' },
    totalPages: { type: 'integer' },
    hasNextPage: { type: 'boolean' },
    hasPrevPage: { type: 'boolean' },
    nextPage: { type: ['integer', 'null'] },
    prevPage: { type: ['integer', 'null'] },
  },
})

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` })

const schemas = {
  Frequency: {
    type: 'object',
    properties: {
      outputFrequency: { type: 'number', description: 'MHz' },
      inputFrequency: { type: 'number', description: 'MHz' },
      tone: { type: ['number', 'null'], description: 'CTCSS, Hz' },
      isPrimary: { type: 'boolean' },
    },
  },
  Repeater: {
    type: 'object',
    additionalProperties: true,
    properties: {
      id: { type: 'integer' },
      callsign: { type: 'string', examples: ['CQ0VLO'] },
      name: { type: ['string', 'null'], description: 'Nome opcional do repetidor' },
      status: { type: 'string', examples: ['active'] },
      nodeType: { type: 'string', examples: ['repeater', 'simplex'] },
      modes: { type: 'array', items: { type: 'string' }, examples: [['FM', 'DMR']] },
      frequencies: { type: 'array', items: ref('Frequency') },
      latitude: { type: ['number', 'null'], description: 'Graus decimais, WGS84' },
      longitude: { type: ['number', 'null'], description: 'Graus decimais, WGS84' },
      qth_locator: { type: ['string', 'null'], description: 'Maidenhead, 6 caracteres' },
      power: { type: ['number', 'null'], description: 'Watts' },
      association: {
        description: 'Id com depth=0, objeto com depth=1',
        oneOf: [{ type: 'integer' }, ref('Association'), { type: 'null' }],
      },
      dmrConfig: { type: 'object', additionalProperties: true },
      dstarConfig: { type: 'object', additionalProperties: true },
      c4fmConfig: { type: 'object', additionalProperties: true },
      echolinkConfig: { type: 'object', additionalProperties: true },
      allstarConfig: { type: 'object', additionalProperties: true },
      updatedAt: { type: 'string', format: 'date-time' },
    },
  },
  Association: {
    type: 'object',
    additionalProperties: true,
    properties: {
      id: { type: 'integer' },
      name: { type: 'string' },
      abbreviation: { type: 'string' },
      displayName: { type: 'string' },
      slug: { type: 'string' },
      website: { type: ['string', 'null'] },
      repeaterCount: { type: 'integer', description: 'Só em /associations/list' },
    },
  },
  StatusStats: {
    type: 'object',
    properties: {
      up: { type: 'integer' },
      down: { type: 'integer' },
      total: { type: 'integer' },
      windowDays: { type: 'integer' },
      category: { type: 'string', enum: ['ok', 'prob-bad', 'bad', 'unknown'] },
      lastPositiveVote: { type: ['string', 'null'], format: 'date-time' },
    },
  },
  Error: { type: 'object', properties: { error: { type: 'string' } } },
}

/** Response body of each documented endpoint, by registry id. */
const responseSchemas: Record<string, object> = {
  'listar-repetidores': paginated(ref('Repeater')),
  'um-repetidor': ref('Repeater'),
  'listar-associacoes': { type: 'object', properties: { docs: { type: 'array', items: ref('Association') } } },
  'uma-associacao': {
    allOf: [
      ref('Association'),
      { type: 'object', properties: { repeaters: { type: 'array', items: ref('Repeater') } } },
    ],
  },
  'estado-repetidor': ref('StatusStats'),
  'estado-todos': { type: 'object', additionalProperties: ref('StatusStats') },
}

function queryParameter(param: ApiParam) {
  const bracket = param.name.indexOf('[')
  const description = plain(param.description)
  // where[field][operator]=… and select[field]=true are nested objects on the query string
  if (bracket > -1) {
    return {
      name: param.name.slice(0, bracket),
      in: 'query',
      description,
      style: 'deepObject',
      explode: true,
      schema: { type: 'object', additionalProperties: true },
    }
  }
  return {
    name: param.name,
    in: 'query',
    description,
    schema: { type: param.type === 'inteiro' || param.type === '0 ou 1' ? 'integer' : 'string' },
  }
}

function operation(endpoint: ApiEndpoint, tag: string) {
  const pathParameters = [...endpoint.path.matchAll(/\{([^}]+)\}/g)].map(([, name]) => ({
    name,
    in: 'path',
    required: true,
    schema: { type: name === 'id' ? 'integer' : 'string' },
  }))
  return {
    operationId: endpoint.id,
    summary: endpoint.navLabel,
    description: plain(endpoint.description),
    tags: [tag],
    parameters: [...pathParameters, ...(endpoint.params ?? []).map(queryParameter)],
    responses: {
      '200': {
        description: 'OK',
        content: { 'application/json': { schema: responseSchemas[endpoint.id] ?? { type: 'object' } } },
      },
      ...(pathParameters.length > 0 && {
        '404': {
          description: 'Não encontrado',
          content: { 'application/json': { schema: ref('Error') } },
        },
      }),
    },
  }
}

/** OpenAPI 3.1 description of the endpoints documented at /api, built from the same registry. */
export function buildOpenApi() {
  return {
    openapi: '3.1.0',
    info: {
      title: 'Radioamador.info API',
      version: process.env.NEXT_PUBLIC_APP_VERSION || '0.0.0',
      description:
        'Repetidores e associações de radioamadores em Portugal, e o estado reportado pela comunidade. Só leitura, sem autenticação.',
    },
    externalDocs: { url: 'https://www.radioamador.info/api/', description: 'Documentação' },
    servers: [{ url: API_DOCS_PUBLIC_BASE }],
    tags: apiGroups.map((group) => ({ name: group.title })),
    paths: Object.fromEntries(
      apiGroups.flatMap((group) =>
        group.endpoints.map((endpoint) => [endpoint.path, { get: operation(endpoint, group.title) }])
      )
    ),
    components: { schemas },
  }
}
