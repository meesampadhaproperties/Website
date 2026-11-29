/**
 * WhatsApp wallet: Meta does not let this app read the prepaid balance (it is shown only in Meta's Billing Hub),
 * so the CRM keeps its own: balance = what you recharged (you record each recharge) − what Meta says you spent since.
 * Pure: safe on client and server.
 */

export interface Recharge { id: string; amount: number; at: string; note?: string }
export interface WalletData { recharges: Recharge[]; lowAt: number }

export const WALLET_KEY = 'whatsapp_wallet'
export const DEFAULT_LOW_AT = 20
export const MAX_RECHARGE = 100000

export function normalizeWallet(raw: unknown): WalletData {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>
  const recharges: Recharge[] = (Array.isArray(r.recharges) ? r.recharges : [])
    .map((x: any) => ({ id: String(x?.id || ''), amount: Number(x?.amount), at: String(x?.at || ''), note: typeof x?.note === 'string' ? x.note.slice(0, 80) : undefined }))
    .filter((x: Recharge) => x.id && Number.isFinite(x.amount) && x.amount > 0 && x.amount <= MAX_RECHARGE && !Number.isNaN(Date.parse(x.at)))
    .sort((a: Recharge, b: Recharge) => Date.parse(a.at) - Date.parse(b.at))
    .slice(-200)
  const lowAt = Number(r.lowAt)
  return { recharges, lowAt: Number.isFinite(lowAt) && lowAt >= 0 ? Math.min(lowAt, MAX_RECHARGE) : DEFAULT_LOW_AT }
}

/** Spending counts from the first recharge you recorded. */
export const spendSince = (w: WalletData): Date | null => (w.recharges.length ? new Date(w.recharges[0].at) : null)

/** Adds up `cost` in Meta's pricing analytics response (any nesting of data / data_points). */
export function sumPricingCost(json: any): number {
  let total = 0
  const walk = (v: any) => {
    if (Array.isArray(v)) { v.forEach(walk); return }
    if (v && typeof v === 'object') {
      if (typeof v.cost === 'number' && Number.isFinite(v.cost)) total += v.cost
      for (const k of Object.keys(v)) if (k !== 'cost') walk(v[k])
    }
  }
  walk(json?.pricing_analytics)
  return Math.round(total * 100) / 100
}

export interface WalletView {
  recharged: number
  /** null when Meta's spend could not be read */
  spend: number | null
  balance: number
  low: boolean
  empty: boolean
}

export function computeWallet(w: WalletData, spend: number | null): WalletView {
  const recharged = Math.round(w.recharges.reduce((s, r) => s + r.amount, 0) * 100) / 100
  const balance = Math.round((recharged - (spend ?? 0)) * 100) / 100
  return { recharged, spend, balance, empty: recharged > 0 && balance <= 0, low: recharged > 0 && balance > 0 && balance <= w.lowAt }
}
