import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { calculate } from './client'

const fetchMock = vi.fn()

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
  fetchMock.mockReset()
})

function respond(status: number, body: string) {
  fetchMock.mockResolvedValue(new Response(body, { status }))
}

const networkError = { ok: false, code: 'NETWORK_ERROR', message: "Can't reach the server" }

it('sends a binary operation', async () => {
  respond(200, '{"result":5}')

  const result = await calculate('add', 2, 3)

  expect(fetchMock).toHaveBeenCalledWith('/api/v1/add', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{"a":2,"b":3}',
    signal: expect.any(AbortSignal),
  })
  expect(result).toEqual({ ok: true, value: 5 })
})

it('sends a unary operation without b', async () => {
  respond(200, '{"result":3}')

  const result = await calculate('sqrt', 9)

  expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/sqrt')
  expect(fetchMock.mock.calls[0][1].body).toBe('{"a":9}')
  expect(result).toEqual({ ok: true, value: 3 })
})

it('returns the API error', async () => {
  respond(422, '{"error":{"code":"DIVISION_BY_ZERO","message":"cannot divide by zero"}}')

  expect(await calculate('divide', 1, 0)).toEqual({
    ok: false,
    code: 'DIVISION_BY_ZERO',
    message: 'cannot divide by zero',
  })
})

it('U11 network failure', async () => {
  fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))

  expect(await calculate('add', 1, 2)).toEqual(networkError)
})

it('U11 timeout', async () => {
  fetchMock.mockRejectedValue(new DOMException('', 'TimeoutError'))

  expect(await calculate('add', 1, 2)).toEqual(networkError)
})

it('unexpected JSON response', async () => {
  respond(200, '{"value":5}')

  expect(await calculate('add', 1, 2)).toEqual({
    ok: false,
    code: 'INTERNAL_ERROR',
    message: 'Unexpected server response',
  })
})

it('unexpected response', async () => {
  respond(500, 'Internal Server Error')

  expect(await calculate('add', 1, 2)).toEqual({
    ok: false,
    code: 'INTERNAL_ERROR',
    message: 'Unexpected server response',
  })
})

it('U11 gateway error', async () => {
  for (const status of [502, 503, 504]) {
    respond(status, '')

    expect(await calculate('add', 1, 2), `status ${status}`).toEqual(networkError)
  }
})
