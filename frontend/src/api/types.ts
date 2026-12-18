export type BinaryOperation = 'add' | 'subtract' | 'multiply' | 'divide' | 'power'
export type UnaryOperation = 'sqrt' | 'percentage'
export type Operation = BinaryOperation | UnaryOperation

export type ErrorCode =
  | 'INVALID_REQUEST'
  | 'UNKNOWN_OPERATION'
  | 'METHOD_NOT_ALLOWED'
  | 'PAYLOAD_TOO_LARGE'
  | 'DIVISION_BY_ZERO'
  | 'INVALID_OPERAND'
  | 'UNDEFINED_RESULT'
  | 'RESULT_OUT_OF_RANGE'
  | 'INTERNAL_ERROR'
  | 'NETWORK_ERROR'

export type CalcResult = { ok: true; value: number } | { ok: false; code: ErrorCode; message: string }

export function isUnary(op: Operation): op is UnaryOperation {
  return op === 'sqrt' || op === 'percentage'
}
