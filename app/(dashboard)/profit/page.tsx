'use client'

import { useState } from 'react'
import useSWR from 'swr'

const fetcher = (url: string) => fetch(url).then(r => r.json())

function fmt(n: number) {
  return new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n)
}

function fmtExact(n: number) {
  return new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' }).format(n)
}

function monthLabel(m: string) {
  const [y, mon] = m.split('-')
  return new Date(Number(y), Number(mon) - 1, 1).toLocaleDateString('nl-NL', { month: 'long', year: 'numeric' })
}

function prevMonth(m: string) {
  const [y, mon] = m.split('-').map(Number)
  const d = new Date(y, mon - 2, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

function nextMonth(m: string) {
  const [y, mon] = m.split('-').map(Number)
  const d = new Date(y, mon, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

function currentMonthKey() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

type Entry = {
  id: string
  type: 'income' | 'cost'
  source: 'bouwcheck' | 'greenteam' | 'shared'
  description: string
  amount: number
  received: boolean
}

function AddForm({ onAdd, placeholder = 'Omschrijving' }: { onAdd: (desc: string, amount: number) => Promise<void>; placeholder?: string }) {
  const [desc, setDesc] = useState('')
  const [amount, setAmount] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!desc || !amount) return
    setSaving(true)
    await onAdd(desc, parseFloat(amount.replace(',', '.')))
    setDesc('')
    setAmount('')
    setSaving(false)
  }

  return (
    <form onSubmit={submit} style={{ display: 'flex', gap: 6, marginTop: 8 }}>
      <input
        value={desc}
        onChange={e => setDesc(e.target.value)}
        placeholder={placeholder}
        style={{
          flex: 1, padding: '5px 8px', fontSize: 'var(--font-size-xs)',
          background: 'var(--color-surface-raised)', border: '1px solid var(--color-border)',
          borderRadius: 'var(--radius-sm)', color: 'var(--color-ink)',
        }}
      />
      <input
        value={amount}
        onChange={e => setAmount(e.target.value)}
        placeholder="€"
        style={{
          width: 80, padding: '5px 8px', fontSize: 'var(--font-size-xs)',
          background: 'var(--color-surface-raised)', border: '1px solid var(--color-border)',
          borderRadius: 'var(--radius-sm)', color: 'var(--color-ink)', textAlign: 'right',
        }}
      />
      <button type="submit" disabled={saving || !desc || !amount} style={{
        padding: '5px 10px', fontSize: 'var(--font-size-xs)', fontWeight: 600,
        background: 'var(--color-accent)', color: '#fff', border: 'none',
        borderRadius: 'var(--radius-sm)', cursor: saving ? 'default' : 'pointer',
        opacity: saving || !desc || !amount ? 0.5 : 1,
      }}>+</button>
    </form>
  )
}

function CostRow({ entry, onDelete }: { entry: Entry; onDelete: () => void }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '5px 0', borderBottom: '1px solid var(--color-border-subtle)' }}>
      <span style={{ flex: 1, fontSize: 'var(--font-size-xs)', color: 'var(--color-ink-muted)' }}>{entry.description}</span>
      <span style={{ fontSize: 'var(--font-size-xs)', fontWeight: 500, color: 'var(--color-ink)' }}>{fmtExact(Number(entry.amount))}</span>
      <button onClick={onDelete} style={{
        background: 'none', border: 'none', cursor: 'pointer',
        fontSize: 10, color: 'var(--color-ink-faint)', padding: '2px 4px', lineHeight: 1,
      }}>✕</button>
    </div>
  )
}

function IncomeRow({ entry, onDelete, onToggleReceived }: { entry: Entry; onDelete: () => void; onToggleReceived?: () => void }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '5px 0', borderBottom: '1px solid var(--color-border-subtle)' }}>
      {onToggleReceived && (
        <button
          onClick={onToggleReceived}
          title={entry.received ? 'Ontvangen ✓ — klik om te markeren als openstaand' : 'Openstaand — klik als ontvangen'}
          style={{
            flexShrink: 0,
            width: 18, height: 18, borderRadius: 4,
            border: `1.5px solid ${entry.received ? 'var(--color-success)' : 'var(--color-border)'}`,
            background: entry.received ? 'var(--color-success)' : 'transparent',
            cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 10, color: '#fff',
          }}
        >{entry.received ? '✓' : ''}</button>
      )}
      <span style={{ flex: 1, fontSize: 'var(--font-size-xs)', color: entry.received === false && onToggleReceived ? 'var(--color-ink-muted)' : 'var(--color-ink)' }}>
        {entry.description}
        {onToggleReceived && !entry.received && (
          <span style={{ marginLeft: 6, fontSize: 10, color: 'var(--color-warning)', background: 'rgba(210,153,34,0.15)', borderRadius: 3, padding: '1px 4px' }}>openstaand</span>
        )}
      </span>
      <span style={{ fontSize: 'var(--font-size-xs)', fontWeight: 500, color: 'var(--color-ink)' }}>{fmtExact(Number(entry.amount))}</span>
      <button onClick={onDelete} style={{
        background: 'none', border: 'none', cursor: 'pointer',
        fontSize: 10, color: 'var(--color-ink-faint)', padding: '2px 4px', lineHeight: 1,
      }}>✕</button>
    </div>
  )
}

function SectionTotal({ label, value, positive }: { label: string; value: number; positive?: boolean }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 8, marginTop: 4, borderTop: '1px solid var(--color-border)' }}>
      <span style={{ fontSize: 'var(--font-size-xs)', fontWeight: 600, color: 'var(--color-ink-muted)' }}>{label}</span>
      <span style={{ fontSize: 'var(--font-size-sm)', fontWeight: 700, color: positive === false ? 'var(--color-critical)' : positive ? 'var(--color-success)' : 'var(--color-ink)' }}>
        {fmtExact(value)}
      </span>
    </div>
  )
}

export default function ProfitPage() {
  const [month, setMonth] = useState(currentMonthKey)
  const [editingSalary, setEditingSalary] = useState(false)
  const [salaryInput, setSalaryInput] = useState('')

  const entriesKey = `/api/profit/entries?month=${month}`
  const { data: entries = [], mutate: mutateEntries } = useSWR<Entry[]>(entriesKey, fetcher)
  const { data: settings, mutate: mutateSettings } = useSWR<Record<string, string>>('/api/profit/settings', fetcher)

  const dgaSalary = parseFloat(settings?.dga_monthly_salary ?? '4666.67')

  const bwIncome = entries.filter(e => e.source === 'bouwcheck' && e.type === 'income')
  const bwCosts  = entries.filter(e => e.source === 'bouwcheck' && e.type === 'cost')
  const gtIncome = entries.filter(e => e.source === 'greenteam' && e.type === 'income')
  const gtCosts  = entries.filter(e => e.source === 'greenteam' && e.type === 'cost')
  const shared   = entries.filter(e => e.source === 'shared')

  const bwTotalIncome  = bwIncome.reduce((s, e) => s + Number(e.amount), 0)
  const bwTotalCosts   = bwCosts.reduce((s, e) => s + Number(e.amount), 0)
  const bwNetto        = bwTotalIncome - bwTotalCosts

  const gtTotalIncome    = gtIncome.reduce((s, e) => s + Number(e.amount), 0)
  const gtReceivedIncome = gtIncome.filter(e => e.received).reduce((s, e) => s + Number(e.amount), 0)
  const gtOpenIncome     = gtTotalIncome - gtReceivedIncome
  const gtTotalCosts     = gtCosts.reduce((s, e) => s + Number(e.amount), 0)
  const gtNetto          = gtTotalIncome - gtTotalCosts

  const sharedTotal  = shared.reduce((s, e) => s + Number(e.amount), 0)
  const brutoWinst   = bwNetto + gtNetto - sharedTotal
  const nettoWinst   = brutoWinst - dgaSalary
  const totalIncome  = bwTotalIncome + gtTotalIncome
  const margin       = totalIncome > 0 ? Math.round((nettoWinst / totalIncome) * 100) : 0
  const isCurrentMonth = month === currentMonthKey()

  async function addEntry(type: 'income' | 'cost', source: 'bouwcheck' | 'greenteam' | 'shared', description: string, amount: number) {
    const received = type === 'cost' ? true : (source !== 'greenteam')
    await fetch('/api/profit/entries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ month, type, source, description, amount, received }),
    })
    mutateEntries()
  }

  async function deleteEntry(id: string) {
    mutateEntries((prev = []) => prev.filter(e => e.id !== id), false)
    await fetch(`/api/profit/entries/${id}`, { method: 'DELETE' })
    mutateEntries()
  }

  async function toggleReceived(id: string, current: boolean) {
    mutateEntries((prev = []) => prev.map(e => e.id === id ? { ...e, received: !current } : e), false)
    await fetch(`/api/profit/entries/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ received: !current }),
    })
    mutateEntries()
  }

  async function saveSalary() {
    const val = parseFloat(salaryInput.replace(',', '.'))
    if (isNaN(val)) return
    await fetch('/api/profit/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dga_monthly_salary: String(val) }),
    })
    mutateSettings()
    setEditingSalary(false)
  }

  const panelStyle: React.CSSProperties = {
    background: 'var(--color-surface)',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius-lg)',
    padding: '20px',
    display: 'flex',
    flexDirection: 'column',
    gap: 0,
  }

  const sectionHeader = (label: string, icon: string) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10, marginTop: 16 }}>
      <span style={{ fontSize: 13 }}>{icon}</span>
      <span style={{ fontSize: 'var(--font-size-xs)', fontWeight: 600, color: 'var(--color-ink)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{label}</span>
    </div>
  )

  const panelHeader = (label: string, dotColor: string) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, paddingBottom: 12, borderBottom: '1px solid var(--color-border)' }}>
      <div style={{ width: 8, height: 8, borderRadius: '50%', background: dotColor }} />
      <span style={{ fontSize: 'var(--font-size-xs)', fontWeight: 700, color: 'var(--color-ink)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{label}</span>
    </div>
  )

  const nettoBox = (value: number) => (
    <div style={{ marginTop: 16, padding: '12px 14px', background: value >= 0 ? 'rgba(63,185,80,0.07)' : 'rgba(248,81,73,0.07)', borderRadius: 'var(--radius-md)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: 'var(--font-size-xs)', fontWeight: 600, color: 'var(--color-ink-muted)' }}>Netto</span>
        <span style={{ fontSize: 'var(--font-size-md)', fontWeight: 700, color: value >= 0 ? 'var(--color-success)' : 'var(--color-critical)' }}>{fmtExact(value)}</span>
      </div>
    </div>
  )

  return (
    <div className="page-wrap" style={{ maxWidth: 1100 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 'var(--font-size-xl)', fontWeight: 700, color: 'var(--color-ink)', margin: 0 }}>Profit Sheet</h1>
          <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-ink-faint)', marginTop: 2 }}>Netto resultaat na kosten en loon</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button onClick={() => setMonth(prevMonth(month))} style={{
            background: 'var(--color-surface)', border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-md)', padding: '6px 12px', cursor: 'pointer',
            fontSize: 'var(--font-size-sm)', color: 'var(--color-ink-muted)',
          }}>‹</button>
          <div style={{
            padding: '6px 20px', background: 'var(--color-surface)',
            border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)',
            fontSize: 'var(--font-size-sm)', fontWeight: 500, color: 'var(--color-ink)',
            minWidth: 160, textAlign: 'center',
          }}>{monthLabel(month)}</div>
          <button onClick={() => setMonth(nextMonth(month))} disabled={isCurrentMonth} style={{
            background: 'var(--color-surface)', border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-md)', padding: '6px 12px', cursor: isCurrentMonth ? 'default' : 'pointer',
            fontSize: 'var(--font-size-sm)', color: isCurrentMonth ? 'var(--color-ink-faint)' : 'var(--color-ink-muted)',
            opacity: isCurrentMonth ? 0.4 : 1,
          }}>›</button>
        </div>
      </div>

      {/* Stat cards */}
      <div className="cards-5" style={{ marginBottom: 24 }}>
        {[
          { label: 'Bouwcheck netto', val: fmt(bwNetto), sub: `${fmt(bwTotalIncome)} omzet` },
          { label: 'GreenTeam netto', val: fmt(gtNetto), sub: gtOpenIncome > 0 ? `${fmt(gtOpenIncome)} openstaand` : `${fmt(gtTotalIncome)} commissie` },
          { label: 'Bruto winst', val: fmt(brutoWinst), sub: undefined },
          { label: 'DGA loon', val: `-${fmt(dgaSalary)}`, sub: 'per maand' },
          { label: 'Netto winst', val: fmt(nettoWinst), sub: `${margin}% marge`, highlight: nettoWinst >= 0 ? 'green' : 'red' },
        ].map(c => (
          <div key={c.label} style={{
            background: 'var(--color-surface)', border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-lg)', padding: '14px 16px',
          }}>
            <div style={{ fontSize: 'var(--font-size-2xs)', color: 'var(--color-ink-faint)', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6 }}>{c.label}</div>
            <div style={{ fontSize: 'var(--font-size-xl)', fontWeight: 700, color: c.highlight === 'green' ? 'var(--color-success)' : c.highlight === 'red' ? 'var(--color-critical)' : 'var(--color-ink)' }}>{c.val}</div>
            {c.sub && <div style={{ fontSize: 'var(--font-size-2xs)', color: 'var(--color-ink-faint)', marginTop: 3 }}>{c.sub}</div>}
          </div>
        ))}
      </div>

      {/* Panels */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>

        {/* BOUWCHECK */}
        <div style={panelStyle}>
          {panelHeader('Bouwcheck', 'var(--color-accent)')}

          {sectionHeader('Inkomsten', '↗')}
          {bwIncome.length === 0 && <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-ink-faint)', padding: '4px 0' }}>Geen inkomsten</div>}
          {bwIncome.map(e => <IncomeRow key={e.id} entry={e} onDelete={() => deleteEntry(e.id)} />)}
          <AddForm onAdd={(d, a) => addEntry('income', 'bouwcheck', d, a)} placeholder="Commissie omschrijving" />
          <SectionTotal label="Totaal omzet" value={bwTotalIncome} />

          {sectionHeader('Kosten', '↘')}
          {bwCosts.length === 0 && <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-ink-faint)', padding: '4px 0' }}>Geen kosten</div>}
          {bwCosts.map(e => <CostRow key={e.id} entry={e} onDelete={() => deleteEntry(e.id)} />)}
          <AddForm onAdd={(d, a) => addEntry('cost', 'bouwcheck', d, a)} placeholder="Kostenpost" />
          <SectionTotal label="Totaal kosten" value={bwTotalCosts} positive={false} />

          {nettoBox(bwNetto)}
        </div>

        {/* GREENTEAM */}
        <div style={panelStyle}>
          {panelHeader('GreenTeam', 'var(--color-success)')}

          {sectionHeader('Inkomsten', '↗')}
          {gtOpenIncome > 0 && (
            <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-warning)', marginBottom: 8 }}>
              {fmt(gtOpenIncome)} nog openstaand
            </div>
          )}
          {gtIncome.length === 0 && <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-ink-faint)', padding: '4px 0' }}>Geen inkomsten</div>}
          {gtIncome.map(e => (
            <IncomeRow
              key={e.id}
              entry={e}
              onDelete={() => deleteEntry(e.id)}
              onToggleReceived={() => toggleReceived(e.id, e.received)}
            />
          ))}
          <AddForm onAdd={(d, a) => addEntry('income', 'greenteam', d, a)} placeholder="Klant / factuurnr" />
          <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 8, marginTop: 4, borderTop: '1px solid var(--color-border)' }}>
            <span style={{ fontSize: 'var(--font-size-xs)', fontWeight: 600, color: 'var(--color-ink-muted)' }}>Totaal commissies</span>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 'var(--font-size-sm)', fontWeight: 700, color: 'var(--color-ink)' }}>{fmtExact(gtTotalIncome)}</div>
              {gtOpenIncome > 0 && (
                <div style={{ fontSize: 'var(--font-size-2xs)', color: 'var(--color-ink-faint)' }}>
                  {fmtExact(gtReceivedIncome)} ontvangen
                </div>
              )}
            </div>
          </div>

          {sectionHeader('Kosten', '↘')}
          {gtCosts.length === 0 && <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-ink-faint)', padding: '4px 0' }}>Geen kosten (bijv. benzine)</div>}
          {gtCosts.map(e => <CostRow key={e.id} entry={e} onDelete={() => deleteEntry(e.id)} />)}
          <AddForm onAdd={(d, a) => addEntry('cost', 'greenteam', d, a)} placeholder="Benzine / kosten" />
          <SectionTotal label="Totaal kosten" value={gtTotalCosts} positive={false} />

          {nettoBox(gtNetto)}
        </div>
      </div>

      {/* Shared costs */}
      <div style={{ ...panelStyle, marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingBottom: 10, marginBottom: 4, borderBottom: '1px solid var(--color-border)' }}>
          <span style={{ fontSize: 'var(--font-size-sm)', fontWeight: 700, color: 'var(--color-ink)' }}>Gedeelde kosten</span>
          <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-ink-faint)' }}>worden afgetrokken van het totaal</span>
        </div>
        {shared.length === 0 && <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-ink-faint)', padding: '8px 0' }}>Geen gedeelde kosten</div>}
        {shared.map(e => <CostRow key={e.id} entry={e} onDelete={() => deleteEntry(e.id)} />)}
        <AddForm onAdd={(d, a) => addEntry('cost', 'shared', d, a)} placeholder="Gedeelde kostenpost" />
        {shared.length > 0 && <SectionTotal label="Totaal gedeeld" value={sharedTotal} positive={false} />}
      </div>

      {/* Bottom summary */}
      <div style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-lg)', padding: '20px 24px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 0 }}>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: 'var(--font-size-2xs)', color: 'var(--color-ink-faint)', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 600 }}>Totale omzet</div>
            <div style={{ fontSize: 'var(--font-size-lg)', fontWeight: 700, color: 'var(--color-ink)' }}>{fmt(totalIncome)}</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-ink-faint)' }}>Bouwcheck <strong style={{ color: 'var(--color-ink)' }}>{fmt(bwTotalIncome)}</strong></div>
              <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-ink-faint)' }}>GreenTeam <strong style={{ color: 'var(--color-ink)' }}>{fmt(gtTotalIncome)}</strong></div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, borderLeft: '1px solid var(--color-border)', paddingLeft: 24 }}>
            <div style={{ fontSize: 'var(--font-size-2xs)', color: 'var(--color-ink-faint)', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 600 }}>Bruto winst</div>
            <div style={{ fontSize: 'var(--font-size-lg)', fontWeight: 700, color: 'var(--color-ink)' }}>{fmt(brutoWinst)}</div>
            <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-ink-faint)' }}>
              DGA loon{' '}
              {editingSalary ? (
                <span style={{ display: 'inline-flex', gap: 4, alignItems: 'center', marginTop: 2 }}>
                  <input
                    value={salaryInput}
                    onChange={e => setSalaryInput(e.target.value)}
                    style={{ width: 80, padding: '1px 4px', fontSize: 'var(--font-size-xs)', background: 'var(--color-surface-raised)', border: '1px solid var(--color-border)', borderRadius: 4, color: 'var(--color-ink)' }}
                    autoFocus
                  />
                  <button onClick={saveSalary} style={{ fontSize: 11, padding: '1px 6px', background: 'var(--color-accent)', color: '#fff', border: 'none', borderRadius: 4, cursor: 'pointer' }}>Opslaan</button>
                  <button onClick={() => setEditingSalary(false)} style={{ fontSize: 11, padding: '1px 6px', background: 'none', border: '1px solid var(--color-border)', borderRadius: 4, cursor: 'pointer', color: 'var(--color-ink-muted)' }}>✕</button>
                </span>
              ) : (
                <>
                  <strong style={{ color: 'var(--color-critical)' }}>-{fmt(dgaSalary)}</strong>
                  {' '}
                  <button onClick={() => { setSalaryInput(String(dgaSalary)); setEditingSalary(true) }} style={{ fontSize: 10, background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-ink-faint)', padding: '0 2px', textDecoration: 'underline' }}>bewerken</button>
                </>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, borderLeft: '1px solid var(--color-border)', paddingLeft: 24 }}>
            <div style={{ fontSize: 'var(--font-size-2xs)', color: 'var(--color-ink-faint)', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 600 }}>Netto winst</div>
            <div style={{ fontSize: 'var(--font-size-lg)', fontWeight: 700, color: nettoWinst >= 0 ? 'var(--color-success)' : 'var(--color-critical)' }}>
              {fmt(nettoWinst)}
            </div>
            <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-ink-faint)' }}>
              Marge <strong style={{ color: nettoWinst >= 0 ? 'var(--color-success)' : 'var(--color-critical)' }}>{margin}%</strong>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
