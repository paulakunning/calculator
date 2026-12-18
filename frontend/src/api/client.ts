import type { BinaryOperation, CalcResult, ErrorCode, Operation, UnaryOperation } from './types'

const TIMEOUT_MS = 5000

type ResponseBody = { result?: unknown; error?: { code?: unknown; message?: unknown } | null } | null

const unexpected: CalcResult = { ok: false, code: 'INTERNAL_ERROR', message: 'Unexpected server response' }
const unreachable: CalcResult = { ok: false, code: 'NETWORK_ERROR', message: "Can't reach the server" }

export function calculate(op: BinaryOperation, a: number, b: number): Promise<CalcResult>
export function calculate(op: UnaryOperation, a: number): Promise<CalcResult>
export async function calculate(op: Operation, a: number, b?: number): Promise<CalcResult> {
  try {
    const response = await fetch(`/api/v1/${op}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // JSON.stringify drops b when it is undefined, as unary operations require (A4).
      body: JSON.stringify({ a, b }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    // Proxies and load balancers answer 502-504 when the backend is down (U11).
    if (response.status >= 502 && response.status <= 504) {
      return unreachable
    }
    const body = (await response.json()) as ResponseBody
    if (response.ok && typeof body?.result === 'number') {
      return { ok: true, value: body.result }
    }
    const error = body?.error
    if (!response.ok && typeof error?.code === 'string' && typeof error.message === 'string') {
      return { ok: false, code: error.code as ErrorCode, message: error.message }
    }
    return unexpected
  } catch (err) {
    // A SyntaxError means a non-JSON body; anything else (TypeError, abort,
    // timeout) means the request never completed.
    if (err instanceof SyntaxError) {
      return unexpected
    }
    return unreachable
  }
}
