import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { calculate } from '../api/client'
import type { CalcResult } from '../api/types'
import { Calculator } from './Calculator'

vi.mock('../api/client')
const calc = vi.mocked(calculate)

beforeEach(() => {
  calc.mockReset()
})

function setup() {
  const user = userEvent.setup()
  const view = render(<Calculator />)
  return { user, ...view }
}

async function click(user: UserEvent, ...names: string[]) {
  for (const name of names) {
    await user.click(screen.getByRole('button', { name }))
  }
}

async function expectDisplay(text: string) {
  await waitFor(() => expect(screen.getByRole('status').textContent).toBe(text))
}

function deferred() {
  let resolve: (result: CalcResult) => void = () => {}
  const promise = new Promise<CalcResult>((r) => {
    resolve = r
  })
  return { promise, resolve }
}

const ok = (value: number): CalcResult => ({ ok: true, value })

it('computes 2 + 3', async () => {
  calc.mockResolvedValue(ok(5))
  const { user } = setup()

  await click(user, '2', 'add', '3', 'equals')

  expect(calc).toHaveBeenCalledWith('add', 2, 3)
  await expectDisplay('5')
})

it('U1 chains operations', async () => {
  calc.mockResolvedValueOnce(ok(5)).mockResolvedValueOnce(ok(20))
  const { user } = setup()

  await click(user, '2', 'add', '3', 'multiply')
  await expectDisplay('5')
  await click(user, '4', 'equals')

  expect(calc).toHaveBeenNthCalledWith(1, 'add', 2, 3)
  expect(calc).toHaveBeenNthCalledWith(2, 'multiply', 5, 4)
  await expectDisplay('20')
})

it('U4 square root', async () => {
  calc.mockResolvedValue(ok(3))
  const { user } = setup()

  await click(user, '9', 'square root')

  expect(calc).toHaveBeenCalledWith('sqrt', 9)
  await expectDisplay('3')
})

it('U11 shows API errors', async () => {
  calc.mockResolvedValue({ ok: false, code: 'DIVISION_BY_ZERO', message: 'cannot divide by zero' })
  const { user } = setup()

  await click(user, '1', 'divide', '0', 'equals')

  expect(await screen.findByRole('alert')).toHaveTextContent('cannot divide by zero')
})

it('U11 shows network errors', async () => {
  calc.mockResolvedValue({ ok: false, code: 'NETWORK_ERROR', message: "Can't reach the server" })
  const { user } = setup()

  await click(user, '1', 'add', '2', 'equals')

  expect(await screen.findByRole('alert')).toHaveTextContent("Can't reach the server")
})

it('U12 disables keys while loading', async () => {
  const pending = deferred()
  calc.mockReturnValue(pending.promise)
  const { user } = setup()

  await click(user, '2', 'add', '3', 'equals')

  const buttons = screen.getAllByRole('button')
  expect(buttons).toHaveLength(22)
  for (const button of buttons) {
    expect(button).toHaveAttribute('aria-disabled', 'true')
  }
  await click(user, '7')
  await act(async () => pending.resolve(ok(5)))
  for (const button of buttons) {
    expect(button).toHaveAttribute('aria-disabled', 'false')
  }
  await expectDisplay('5')
})

it('U13 rounds the display', async () => {
  calc.mockResolvedValue(ok(0.30000000000000004))
  const { user } = setup()

  await click(user, '1', 'add', '2', 'equals')

  await expectDisplay('0.3')
})

it('U14 keyboard input', async () => {
  calc.mockResolvedValue(ok(15))
  const { user } = setup()

  await user.keyboard('12+3{Enter}')
  expect(calc).toHaveBeenCalledWith('add', 12, 3)
  await expectDisplay('15')

  await user.keyboard('{Escape}')
  await expectDisplay('0')

  await user.keyboard('7{Backspace}')
  await expectDisplay('0')
})

it('U14 Enter on a focused key computes once', async () => {
  calc.mockResolvedValue(ok(5))
  const { user } = setup()

  await click(user, '2', 'add', '3')
  screen.getByRole('button', { name: 'equals' }).focus()
  await user.keyboard('{Enter}')

  expect(calc).toHaveBeenCalledTimes(1)
  await expectDisplay('5')
})

it('U14 r and n keys', async () => {
  calc.mockResolvedValue(ok(3))
  const { user } = setup()

  await user.keyboard('9r')
  expect(calc).toHaveBeenCalledWith('sqrt', 9)
  await expectDisplay('3')

  await user.keyboard('n')
  await expectDisplay('-3')
})

it('ignores keys with modifiers', async () => {
  const { user } = setup()

  await user.keyboard('{Control>}7{/Control}{Meta>}8{/Meta}{Alt>}9{/Alt}{Meta>}r{/Meta}')

  expect(calc).not.toHaveBeenCalled()
  await expectDisplay('0')
})

it('shows the pending operation', async () => {
  calc.mockResolvedValue(ok(5))
  const { user } = setup()

  await click(user, '2', 'add')
  expect(screen.getByText('2 +')).toBeInTheDocument()
  expect(screen.getByRole('status')).not.toHaveTextContent('+')

  await click(user, '3')
  expect(screen.getByText('2 +')).toBeInTheDocument()

  await click(user, 'equals')
  await expectDisplay('5')
  expect(screen.queryByText('2 +')).not.toBeInTheDocument()
})

it('U13 the pending operation shows the exact operand', async () => {
  const { user } = setup()

  await user.keyboard('123456789012345*')

  expect(screen.getByText('123456789012345 ×')).toBeInTheDocument()
})

it('shows ^ for a pending power', async () => {
  const { user } = setup()

  await click(user, '2', 'power')

  expect(screen.getByText('2 ^')).toBeInTheDocument()
})

it('ignores a response after unmount', async () => {
  const pending = deferred()
  calc.mockReturnValue(pending.promise)
  const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
  const { user, unmount } = setup()

  await click(user, '2', 'add', '3', 'equals')
  unmount()
  await act(async () => pending.resolve(ok(5)))

  expect(consoleError).not.toHaveBeenCalled()
  consoleError.mockRestore()
})
