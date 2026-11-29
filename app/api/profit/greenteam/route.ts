import { NextRequest, NextResponse } from 'next/server'
import { serverClient } from '../../../../lib/supabase-server'

export async function GET(req: NextRequest) {
  const month = req.nextUrl.searchParams.get('month')
  if (!month) return NextResponse.json({ error: 'month required' }, { status: 400 })

  const [year, mon] = month.split('-').map(Number)
  const start = `${year}-${String(mon).padStart(2, '0')}-01`
  const end   = new Date(year, mon, 1).toISOString().slice(0, 10) // first day of next month

  const db = serverClient()
  const { data, error } = await db
    .from('greenteam_deals')
    .select('id, client_name, closed_at, commission_received_amount, commission_amount, status')
    .gte('closed_at', start)
    .lt('closed_at', end)
    .eq('status', 'akkoord')
    .gt('commission_received_amount', 0)
    .order('closed_at', { ascending: true })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data ?? [])
}
