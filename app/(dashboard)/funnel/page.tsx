import {
  cachedSnapshotDistribution,
  cachedNichePerformance,
  currentMonth,
} from '../../../lib/metrics'
import { serverClient } from '../../../lib/supabase-server'
import { DateRangePicker } from '../../components/ui/DateRangePicker'
import { PipelineView }    from '../../components/funnel/PipelineView'
import { NicheBreakdown }  from '../../components/funnel/NicheBreakdown'

export const dynamic = 'force-dynamic'

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 style={{
      fontSize: 'var(--font-size-xs)', fontWeight: 600,
      color: 'var(--color-ink-faint)', textTransform: 'uppercase',
      letterSpacing: '0.08em', margin: 0,
    }}>
      {children}
    </h2>
  )
}

function Card({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <div style={{
      background: 'var(--color-surface)', border: '1px solid var(--color-border)',
      borderRadius: 'var(--radius-lg)', padding: '20px 24px', ...style,
    }}>
      {children}
    </div>
  )
}

interface Props {
  searchParams: Promise<{ from?: string; to?: string }>
}

function isoDate(d: Date) { return d.toISOString().slice(0, 10) }

function getQuickRanges() {
  const now   = new Date()
  const today = isoDate(now)
  const y     = now.getFullYear()
  const m     = now.getMonth()
  const dow   = now.getDay() === 0 ? 6 : now.getDay() - 1

  const thisMonday    = isoDate(new Date(now.getTime() - dow * 86_400_000))
  const lastSunday    = isoDate(new Date(now.getTime() - (dow + 1) * 86_400_000))
  const lastMonday    = isoDate(new Date(now.getTime() - (dow + 7) * 86_400_000))
  const thisMonthStart = isoDate(new Date(y, m, 1))
  const thisMonthEnd   = isoDate(new Date(y, m + 1, 0))
  const prevMonthStart = isoDate(new Date(y, m - 1, 1))
  const prevMonthEnd   = isoDate(new Date(y, m, 0))

  return [
    { label: 'Deze week',    from: thisMonday,     to: today           },
    { label: 'Vorige week',  from: lastMonday,     to: lastSunday      },
    { label: 'Deze maand',   from: thisMonthStart, to: thisMonthEnd    },
    { label: 'Vorige maand', from: prevMonthStart, to: prevMonthEnd    },
  ]
}

function periodLabel(from: string, to: string): string {
  const ranges = getQuickRanges()
  const match  = ranges.find(r => r.from === from && r.to === to)
  if (match) return match.label
  const now = new Date()
  const y   = now.getFullYear()
  if (from === `${y}-01-01` && to === isoDate(now)) return 'Dit jaar'
  return `${from} t/m ${to}`
}

export default async function FunnelPage({ searchParams }: Props) {
  const params = await searchParams

  const def     = currentMonth()
  const fromStr = params.from ?? def.from.toISOString().slice(0, 10)
  const toStr   = params.to   ?? def.to.toISOString().slice(0, 10)
  const fromISO = (params.from ? new Date(params.from) : def.from).toISOString()
  const toISO   = (params.to   ? new Date(params.to + 'T23:59:59.999Z') : def.to).toISOString()

  const db = serverClient()
  // distribution: snapshot zonder periode-filter → toont ALLE actieve leads nu (pipeline bars)
  // niches: periode-gebaseerd → top kaartjes + Per branche sectie
  const [distribution, niches, { count: dealsWon }] = await Promise.all([
    cachedSnapshotDistribution(),
    cachedNichePerformance(fromISO, toISO),
    db.from('closed_deals').select('*', { count: 'exact', head: true })
      .gte('closed_at', fromStr)
      .lte('closed_at', toStr),
  ])

  const label      = periodLabel(fromStr, toStr)
  const quickRanges = getQuickRanges()

  // Top kaartjes: periode-gebaseerd vanuit niches (consistent met Per branche sectie)
  const leadsIn   = niches.reduce((s, r) => s + r.leads, 0)
  const doorgezet = niches.reduce((s, r) => s + r.routed + r.inspecties, 0)
  const gewonnen  = dealsWon ?? 0

  return (
    <div className="page-wrap" style={{ maxWidth: 900 }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 20, gap: 16, flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ fontSize: 'var(--font-size-2xl)', fontWeight: 600, color: 'var(--color-ink)', margin: 0 }}>Funnel</h1>
          <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-ink-muted)', marginTop: 4, marginBottom: 0 }}>
            {label}
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {quickRanges.map(r => {
            const active = r.from === fromStr && r.to === toStr
            return (
              <a
                key={r.label}
                href={`?from=${r.from}&to=${r.to}`}
                style={{
                  fontSize: 'var(--font-size-xs)',
                  fontWeight: active ? 600 : 500,
                  color: active ? 'var(--color-ink)' : 'var(--color-ink-muted)',
                  background: active ? 'var(--color-surface-raised, var(--color-border))' : 'transparent',
                  border: '1px solid var(--color-border)',
                  borderRadius: 'var(--radius-sm)',
                  padding: '4px 10px',
                  textDecoration: 'none',
                  whiteSpace: 'nowrap',
                }}
              >
                {r.label}
              </a>
            )
          })}
          <DateRangePicker from={fromStr} to={toStr} />
        </div>
      </div>

      {/* Top 3 stat cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginBottom: 24 }}>
        {[
          { label: 'Leads ontvangen', value: leadsIn,   color: 'var(--color-info)'    },
          { label: 'Doorgezet',       value: doorgezet, color: 'var(--color-quote)'   },
          { label: 'Gewonnen',        value: gewonnen,  color: 'var(--color-success)' },
        ].map(s => (
          <div key={s.label} style={{
            background: 'var(--color-surface)', border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-lg)', padding: '16px 20px',
          }}>
            <div style={{ fontSize: 'var(--font-size-2xs)', color: 'var(--color-ink-faint)', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 600, marginBottom: 8 }}>
              {s.label}
            </div>
            <div style={{ fontSize: 'var(--font-size-3xl)', fontWeight: 700, color: s.color, lineHeight: 1 }}>
              {s.value}
            </div>
            {s.label !== 'Leads ontvangen' && leadsIn > 0 && (
              <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-ink-faint)', marginTop: 6 }}>
                {Math.round((s.value / leadsIn) * 100)}% van leads
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Pipeline */}
      <Card style={{ marginBottom: 28 }}>
        <div style={{ marginBottom: 20 }}>
          <SectionTitle>Huidige verdeling (snapshot)</SectionTitle>
        </div>
        <PipelineView distribution={distribution} wonFromDeals={dealsWon ?? 0} />
      </Card>

      {/* Niche breakdown */}
      <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
        <SectionTitle>Per branche</SectionTitle>
        <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-ink-faint)' }}>
          — {leadsIn} leads ({label})
        </span>
      </div>
      <NicheBreakdown niches={niches} />

    </div>
  )
}
