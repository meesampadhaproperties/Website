import { createHmac, randomBytes, timingSafeEqual } from 'crypto'

/**
 * "Connect to Meta" from the CRM: the Facebook login round trip carries a signed `state` so the callback knows
 * it was started by a signed-in Super Admin of this CRM (and not forged). Server only.
 */

export const META_MAX_ACCOUNTS = 5
const PREFIX = 'd1.'
const TTL_MS = 15 * 60 * 1000

const b64 = (b: Buffer | string) => Buffer.from(b).toString('base64url')

function secret(): string {
  const s = process.env.CRON_SECRET || process.env.META_APP_SECRET
  if (!s) throw new Error('CRON_SECRET is not configured.')
  return s
}

const mac = (payload: string) => createHmac('sha256', secret()).update(payload).digest()

export const isDirectState = (state: string | null | undefined) => String(state || '').startsWith(PREFIX)

export function signDirectState(userId: string, now = new Date()): string {
  const payload = b64(JSON.stringify({ u: userId, x: now.getTime() + TTL_MS, n: randomBytes(8).toString('hex') }))
  return `${PREFIX}${payload}.${b64(mac(payload))}`
}

/** The user who started the login, if the state is genuine and still fresh. */
export function verifyDirectState(state: string | null | undefined, now = new Date()): { userId: string } | null {
  const raw = String(state || '')
  if (!raw.startsWith(PREFIX)) return null
  const [payload, sig] = raw.slice(PREFIX.length).split('.')
  if (!payload || !sig) return null
  let expected: Buffer
  try { expected = mac(payload) } catch { return null }
  const given = Buffer.from(sig, 'base64url')
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null
  try {
    const { u, x } = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
    if (typeof u !== 'string' || !u || !Number.isFinite(x) || x < now.getTime()) return null
    return { userId: u }
  } catch { return null }
}
