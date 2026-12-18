import { isUnary, type BinaryOperation, type Operation, type UnaryOperation } from '../api/types'

export type Key =
  | { type: 'digit'; digit: string }
  | { type: 'decimal' }
  | { type: 'sign' }
  | { type: 'backspace' }
  | { type: 'clear' }
  | { type: 'equals' }
  | { type: 'operator'; op: BinaryOperation }
  | { type: 'unary'; op: UnaryOperation }

export type Action = Key | { type: 'resolved'; value: number } | { type: 'failed'; message: string }

export type PendingRequest = { op: Operation; a: number; b?: number; then: BinaryOperation | null }

export type State = {
  display: string
  accumulator: number | null
  pendingOp: BinaryOperation | null
  overwrite: boolean
  awaitingOperand: boolean
  request: PendingRequest | null
  error: string | null
}

export const initialState: State = {
  display: '0',
  accumulator: null,
  pendingOp: null,
  overwrite: false,
  awaitingOperand: false,
  request: null,
  error: null,
}

// 15 significant digits always round-trip through float64 (U7).
const MAX_DIGITS = 15

export function formatNumber(value: number): string {
  return String(Number(value.toPrecision(12)))
}

export function calculatorReducer(state: State, action: Action): State {
  if (action.type === 'resolved') {
    return resolve(state, action.value)
  }
  if (action.type === 'failed') {
    return { ...initialState, error: action.message }
  }
  if (state.request !== null) {
    return state
  }
  if (state.error !== null) {
    return calculatorReducer(initialState, action)
  }
  return pressKey(state, action)
}

function resolve(state: State, value: number): State {
  const { request } = state
  if (request === null) {
    return state
  }
  const display = formatNumber(value)
  if (isUnary(request.op)) {
    return { ...state, display, overwrite: true, awaitingOperand: false, request: null }
  }
  return {
    ...state,
    display,
    // The displayed value, not the raw one, is what later operations use (U13).
    accumulator: request.then === null ? null : Number(display),
    pendingOp: request.then,
    overwrite: true,
    awaitingOperand: request.then !== null,
    request: null,
  }
}

function pressKey(state: State, key: Key): State {
  const startsNewEntry = state.overwrite || state.awaitingOperand
  const newEntry = (display: string): State => ({ ...state, display, overwrite: false, awaitingOperand: false })

  switch (key.type) {
    case 'digit': {
      if (startsNewEntry) {
        return newEntry(key.digit)
      }
      if (state.display.replace(/\D/g, '').length >= MAX_DIGITS) {
        return state
      }
      const display = state.display.replace(/^(-?)0$/, '$1') + key.digit
      return { ...state, display }
    }
    case 'decimal':
      if (startsNewEntry) {
        return newEntry('0.')
      }
      return state.display.includes('.') ? state : { ...state, display: state.display + '.' }
    case 'sign':
      if (state.awaitingOperand) {
        return newEntry('-0')
      }
      if (state.display === '0') {
        return state
      }
      return {
        ...state,
        display: state.display.startsWith('-') ? state.display.slice(1) : '-' + state.display,
      }
    case 'backspace': {
      if (startsNewEntry) {
        return state
      }
      const display = state.display.slice(0, -1)
      return { ...state, display: display === '' || display === '-' ? '0' : display }
    }
    case 'clear':
      return initialState
    case 'equals':
      if (state.pendingOp === null || state.accumulator === null || state.awaitingOperand) {
        return state
      }
      return {
        ...state,
        request: { op: state.pendingOp, a: state.accumulator, b: Number(state.display), then: null },
      }
    case 'operator':
      if (state.awaitingOperand) {
        return { ...state, pendingOp: key.op }
      }
      if (state.pendingOp !== null && state.accumulator !== null) {
        return {
          ...state,
          request: { op: state.pendingOp, a: state.accumulator, b: Number(state.display), then: key.op },
        }
      }
      return { ...state, accumulator: Number(state.display), pendingOp: key.op, overwrite: false, awaitingOperand: true }
    case 'unary':
      return { ...state, request: { op: key.op, a: Number(state.display), then: null } }
  }
}
