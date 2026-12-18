import { describe, expect, it } from 'vitest'
import type { BinaryOperation } from '../api/types'
import { calculatorReducer, formatNumber, initialState, type Action, type State } from './reducer'

const d = (digit: string): Action => ({ type: 'digit', digit })
const dot: Action = { type: 'decimal' }
const sign: Action = { type: 'sign' }
const back: Action = { type: 'backspace' }
const clear: Action = { type: 'clear' }
const equals: Action = { type: 'equals' }
const op = (op: BinaryOperation): Action => ({ type: 'operator', op })
const plus = op('add')
const times = op('multiply')
const sqrt: Action = { type: 'unary', op: 'sqrt' }
const resolved = (value: number): Action => ({ type: 'resolved', value })
const failed = (message: string): Action => ({ type: 'failed', message })

const type = (text: string): Action[] => [...text].map((c) => (c === '.' ? dot : d(c)))

function press(...actions: Action[]): State {
  return actions.reduce(calculatorReducer, initialState)
}

describe('entry', () => {
  it('U9 collapses leading zeros', () => {
    expect(press(...type('007')).display).toBe('7')
  })

  it('U8 decimal on an empty entry gives 0.', () => {
    expect(press(dot).display).toBe('0.')
  })

  it('U8 one decimal point per number', () => {
    expect(press(d('1'), dot, dot, d('5')).display).toBe('1.5')
  })

  it('U7 ignores digits after the 15th', () => {
    expect(press(...type('1234567890123456')).display).toBe('123456789012345')
  })

  it('U7 counts digit characters only', () => {
    expect(press(...type('12345678.901234567')).display).toBe('12345678.9012345')
    expect(press(...type('123456789012345'), sign, d('6')).display).toBe('-123456789012345')
  })

  it('U7 counts a leading 0', () => {
    expect(press(...type('0.123456789012345')).display).toBe('0.12345678901234')
  })

  it('U10 sign toggles the entry', () => {
    expect(press(...type('12'), sign).display).toBe('-12')
    expect(press(...type('12'), sign, sign).display).toBe('12')
  })

  it('U10 sign keeps 0 as 0', () => {
    expect(press(sign).display).toBe('0')
  })

  it('U10 sign toggles 0. to -0.', () => {
    expect(press(dot, sign).display).toBe('-0.')
  })

  it('U10 backspace deletes the last character', () => {
    expect(press(...type('12'), back).display).toBe('1')
    expect(press(d('5'), back).display).toBe('0')
    expect(press(d('5'), sign, back).display).toBe('0')
  })

  it('U10 clear resets everything', () => {
    expect(press(d('2'), plus, d('3'), clear)).toEqual(initialState)
  })
})

describe('operators', () => {
  it('first operator stores the operand', () => {
    expect(press(d('2'), plus)).toMatchObject({
      accumulator: 2,
      pendingOp: 'add',
      awaitingOperand: true,
      request: null,
    })
  })

  it('U2 replaces a pending operator', () => {
    expect(press(d('2'), plus, times)).toMatchObject({ pendingOp: 'multiply', request: null })
  })

  it('U1 requests the pending operation when another operator follows', () => {
    expect(press(d('2'), plus, d('3'), times).request).toEqual({ op: 'add', a: 2, b: 3, then: 'multiply' })
  })

  it('U1 keeps the next operator pending after the result', () => {
    expect(press(d('2'), plus, d('3'), times, resolved(5))).toMatchObject({
      display: '5',
      accumulator: 5,
      pendingOp: 'multiply',
      awaitingOperand: true,
      overwrite: true,
      request: null,
    })
  })

  it('equals requests the pending operation and clears it after the result', () => {
    expect(press(d('2'), plus, d('3'), equals).request).toEqual({ op: 'add', a: 2, b: 3, then: null })
    expect(press(d('2'), plus, d('3'), equals, resolved(5))).toMatchObject({
      display: '5',
      accumulator: null,
      pendingOp: null,
    })
  })

  it('U3 equals with nothing pending does nothing', () => {
    expect(press(equals)).toEqual(initialState)
  })

  it('U3 equals right after an operator does nothing', () => {
    const state = press(d('2'), plus)
    expect(calculatorReducer(state, equals)).toBe(state)
  })

  it('U4 unary operations apply to the displayed value', () => {
    expect(press(d('9'), sqrt).request).toEqual({ op: 'sqrt', a: 9, then: null })
  })

  it('U4 a unary result becomes the second operand', () => {
    const state = press(d('2'), plus, d('9'), sqrt, resolved(3))
    expect(state).toMatchObject({ display: '3', pendingOp: 'add', accumulator: 2, awaitingOperand: false })
    expect(calculatorReducer(state, equals).request).toEqual({ op: 'add', a: 2, b: 3, then: null })
  })

  it('chains an operator from a result', () => {
    expect(press(d('2'), plus, d('3'), equals, resolved(5), plus)).toMatchObject({
      accumulator: 5,
      pendingOp: 'add',
    })
  })

  it('trailing decimal point is sent as a number', () => {
    expect(press(d('5'), dot, plus).accumulator).toBe(5)
  })

  it('U10 sign right after an operator starts a negative operand', () => {
    expect(press(d('2'), plus, sign).display).toBe('-0')
    expect(press(d('2'), plus, sign, d('5'), equals).request).toEqual({ op: 'add', a: 2, b: -5, then: null })
  })

  it('U10 backspace right after an operator does nothing', () => {
    const state = press(d('2'), plus)
    expect(calculatorReducer(state, back)).toBe(state)
  })
})

describe('results', () => {
  const result = () => press(d('2'), plus, d('3'), equals, resolved(5))

  it('U5 a digit after a result starts a new number', () => {
    expect(calculatorReducer(result(), d('7')).display).toBe('7')
  })

  it('U5 decimal after a result starts 0.', () => {
    expect(calculatorReducer(result(), dot).display).toBe('0.')
  })

  it('U10 backspace on a result does nothing', () => {
    const state = result()
    expect(calculatorReducer(state, back)).toBe(state)
  })

  it('U10 sign on a result toggles it and the next digit starts a new number', () => {
    const toggled = calculatorReducer(result(), sign)
    expect(toggled.display).toBe('-5')
    expect(calculatorReducer(toggled, d('7')).display).toBe('7')
  })

  it('U13 formats results to 12 significant digits', () => {
    expect(press(d('1'), plus, d('2'), equals, resolved(0.30000000000000004)).display).toBe('0.3')
    expect(formatNumber(1e21)).toBe('1e+21')
    expect(formatNumber(1e-7)).toBe('1e-7')
    expect(formatNumber(-0)).toBe('0')
  })

  it('U13 later operations use the displayed value', () => {
    const state = press(d('1'), plus, d('2'), equals, resolved(0.30000000000000004), times, d('1'), d('0'), equals)
    expect(state.request?.a).toBe(0.3)
  })

  it('ignores a result with no request in flight', () => {
    expect(calculatorReducer(initialState, resolved(5))).toBe(initialState)
  })
})

describe('requests and errors', () => {
  it('U12 ignores every key while a request is in flight', () => {
    const inFlight = press(d('2'), plus, d('3'), equals)
    for (const key of [d('1'), dot, sign, back, clear, equals, plus, sqrt]) {
      expect(calculatorReducer(inFlight, key)).toBe(inFlight)
    }
  })

  it('U11 stores the error message', () => {
    expect(press(d('1'), op('divide'), d('0'), equals, failed('cannot divide by zero'))).toMatchObject({
      error: 'cannot divide by zero',
      request: null,
    })
  })

  it('U6 any key after an error starts fresh', () => {
    const errored = press(d('1'), op('divide'), d('0'), equals, failed('cannot divide by zero'))
    expect(calculatorReducer(errored, d('7'))).toEqual(press(d('7')))
  })
})
