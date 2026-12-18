import { useEffect } from 'react'
import type { BinaryOperation } from '../api/types'
import type { Key } from '../calculator/reducer'
import { useCalculator } from '../calculator/useCalculator'
import { Display } from './Display'
import { Keypad } from './Keypad'
import './calculator.css'

const SYMBOLS: Record<BinaryOperation, string> = {
  add: '+',
  subtract: '−',
  multiply: '×',
  divide: '÷',
  power: '^',
}

const KEYBOARD: Record<string, Key> = {
  '.': { type: 'decimal' },
  '+': { type: 'operator', op: 'add' },
  '-': { type: 'operator', op: 'subtract' },
  '*': { type: 'operator', op: 'multiply' },
  '/': { type: 'operator', op: 'divide' },
  '^': { type: 'operator', op: 'power' },
  '%': { type: 'unary', op: 'percentage' },
  r: { type: 'unary', op: 'sqrt' },
  n: { type: 'sign' },
  Enter: { type: 'equals' },
  '=': { type: 'equals' },
  Backspace: { type: 'backspace' },
  Escape: { type: 'clear' },
}

function keyFor(event: KeyboardEvent): Key | undefined {
  // Leaves browser shortcuts such as Cmd+R alone.
  if (event.ctrlKey || event.metaKey || event.altKey) {
    return undefined
  }
  if (/^[0-9]$/.test(event.key)) {
    return { type: 'digit', digit: event.key }
  }
  return Object.hasOwn(KEYBOARD, event.key) ? KEYBOARD[event.key] : undefined
}

export function Calculator() {
  const { state, press, busy } = useCalculator()

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const key = keyFor(event)
      if (key !== undefined) {
        // Stops Enter from also clicking a focused key, and / from opening Firefox's quick find.
        event.preventDefault()
        press(key)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [press])

  // The accumulator always comes from the display, so String shows exactly the operand
  // the API will receive; formatNumber would round a typed 15-digit number (U13).
  const pending =
    state.pendingOp !== null && state.accumulator !== null
      ? `${String(state.accumulator)} ${SYMBOLS[state.pendingOp]}`
      : null

  return (
    <div className="calculator">
      <Display value={state.display} error={state.error} pending={pending} />
      <Keypad onKey={press} disabled={busy} />
    </div>
  )
}
