import { cn } from '@/lib/utils'
import type { ReactNode } from 'react'

const TOKEN = /(\/\/[^\n]*)|("(?:\\.|[^"\\])*")(\s*:)?|\b(?:true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g

/** Colours JSON (plus `// comments`, used to mark trimmed samples). */
function highlight(source: string): ReactNode[] {
  const out: ReactNode[] = []
  let last = 0
  for (const m of source.matchAll(TOKEN)) {
    const index = m.index ?? 0
    if (index > last) out.push(source.slice(last, index))
    const [text, comment, str, colon] = m
    if (comment) {
      out.push(<span key={index} className="text-azulejo-400">{comment}</span>)
    } else if (str && colon) {
      out.push(<span key={index} className="text-azulejo-300">{str}</span>, colon)
    } else if (str) {
      out.push(<span key={index} className="text-amber-200">{str}</span>)
    } else {
      out.push(<span key={index} className="text-emerald-300">{text}</span>)
    }
    last = index + text.length
  }
  if (last < source.length) out.push(source.slice(last))
  return out
}

/** Shared dark surface for every code block on the API page. */
export function CodeSurface({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={cn(
        'min-w-0 overflow-hidden rounded-lg border border-border bg-azulejo-950 text-azulejo-100 dark:bg-card',
        className
      )}
    >
      {children}
    </div>
  )
}

export function CodeBar({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-10 items-center justify-between gap-3 border-b border-white/10 py-1.5 pl-4 pr-2 text-xs text-azulejo-300">
      {children}
    </div>
  )
}

export function JsonPre({ source }: { source: string }) {
  return (
    <pre className="overflow-x-auto px-4 py-3.5 font-mono text-[13px] leading-relaxed">
      <code>{highlight(source)}</code>
    </pre>
  )
}

export function JsonBlock({ caption, source }: { caption: string; source: string }) {
  return (
    <CodeSurface>
      <CodeBar>
        <span>{caption}</span>
      </CodeBar>
      <JsonPre source={source} />
    </CodeSurface>
  )
}
