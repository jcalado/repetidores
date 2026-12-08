'use client'

import { API_DOCS_PUBLIC_BASE } from '@/lib/api-docs'
import { cn } from '@/lib/utils'
import { Check, Copy, Loader2, Play } from 'lucide-react'
import { useState, useSyncExternalStore } from 'react'
import { CodeBar, CodeSurface, JsonPre } from './JsonBlock'

type Lang = 'curl' | 'js' | 'py'

const LANGS: { id: Lang; label: string }[] = [
  { id: 'curl', label: 'curl' },
  { id: 'js', label: 'JavaScript' },
  { id: 'py', label: 'Python' },
]

const STORAGE_KEY = 'api-docs-lang'
const MAX_LINES = 60

/** Requests from "Experimentar" go to the API this build talks to. */
const RUN_BASE = `${(process.env.NEXT_PUBLIC_PAYLOAD_API_BASE_URL || 'https://api.radioamador.info').replace(/\/$/, '')}/api`

// One language choice shared by every example on the page.
let currentLang: Lang = 'curl'
let restored = false
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  if (!restored) {
    restored = true
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved && saved !== currentLang && LANGS.some((l) => l.id === saved)) {
        currentLang = saved as Lang
        queueMicrotask(() => listeners.forEach((l) => l()))
      }
    } catch {
      // storage unavailable: keep the default
    }
  }
  return () => {
    listeners.delete(listener)
  }
}

function setLang(lang: Lang) {
  currentLang = lang
  try {
    localStorage.setItem(STORAGE_KEY, lang)
  } catch {
    // ignore
  }
  listeners.forEach((l) => l())
}

function snippet(url: string, lang: Lang): string {
  if (lang === 'js') return `const res = await fetch("${url}");\nconst data = await res.json();`
  if (lang === 'py') return `import requests\n\ndata = requests.get("${url}").json()`
  return `curl -g "${url}"`
}

type Result =
  | { kind: 'ok'; status: number; body: string; truncated: boolean }
  | { kind: 'error'; message: string }

const barButton =
  'inline-flex items-center gap-1.5 rounded px-2 py-1 text-xs text-azulejo-300 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-azulejo-300'

export function CodeExample({ path }: { path: string }) {
  const lang = useSyncExternalStore(subscribe, () => currentLang, () => 'curl' as Lang)
  const [copied, setCopied] = useState(false)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<Result | null>(null)

  const code = snippet(`${API_DOCS_PUBLIC_BASE}${path}`, lang)

  async function copy() {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1400)
    } catch {
      // clipboard blocked: the text is still selectable
    }
  }

  async function run() {
    setLoading(true)
    try {
      const res = await fetch(`${RUN_BASE}${path}`, { headers: { Accept: 'application/json' } })
      const text = await res.text()
      let pretty = text
      try {
        pretty = JSON.stringify(JSON.parse(text), null, 2)
      } catch {
        // not JSON: show as received
      }
      const lines = pretty.split('\n')
      const truncated = lines.length > MAX_LINES
      setResult({
        kind: 'ok',
        status: res.status,
        body: truncated ? lines.slice(0, MAX_LINES).join('\n') : pretty,
        truncated,
      })
    } catch {
      setResult({
        kind: 'error',
        message: 'Não foi possível contactar a API. Verifique a ligação e tente outra vez.',
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <CodeSurface>
      <CodeBar>
        <div className="flex gap-0.5" role="group" aria-label="Linguagem do exemplo">
          {LANGS.map((l) => (
            <button
              key={l.id}
              type="button"
              aria-pressed={l.id === lang}
              onClick={() => setLang(l.id)}
              className={cn(barButton, l.id === lang && 'bg-white/10 text-white')}
            >
              {l.label}
            </button>
          ))}
        </div>
        <div className="flex gap-0.5">
          <button type="button" onClick={copy} className={barButton}>
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copiado' : 'Copiar'}
          </button>
          <button type="button" onClick={run} disabled={loading} className={cn(barButton, 'disabled:opacity-60')}>
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
            Experimentar
          </button>
        </div>
      </CodeBar>
      <pre className="overflow-x-auto px-4 py-3.5 font-mono text-[13px] leading-relaxed">
        <code>{code}</code>
      </pre>
      {result && (
        <div className="border-t border-white/10" aria-live="polite">
          {result.kind === 'error' ? (
            <p className="px-4 py-3 text-sm text-amber-200">{result.message}</p>
          ) : (
            <>
              <div className="px-4 pt-3 text-xs text-azulejo-300">
                Resposta em direto · HTTP {result.status}
                {result.truncated && ` · primeiras ${MAX_LINES} linhas`}
              </div>
              <JsonPre source={result.body} />
            </>
          )}
        </div>
      )}
    </CodeSurface>
  )
}
