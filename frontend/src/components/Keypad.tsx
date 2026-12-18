import type { Key } from '../calculator/reducer'

type KeyDef = { label: string; name: string; key: Key; className?: string }

const digit = (d: string): KeyDef => ({ label: d, name: d, key: { type: 'digit', digit: d } })

// Row-major order; CSS grid places = across two rows and 0 across two columns.
const KEYS: KeyDef[] = [
  { label: 'AC', name: 'clear', key: { type: 'clear' } },
  { label: '⌫', name: 'backspace', key: { type: 'backspace' } },
  { label: '%', name: 'percent', key: { type: 'unary', op: 'percentage' } },
  { label: '÷', name: 'divide', key: { type: 'operator', op: 'divide' }, className: 'key-operator' },
  { label: '√', name: 'square root', key: { type: 'unary', op: 'sqrt' } },
  { label: 'xʸ', name: 'power', key: { type: 'operator', op: 'power' } },
  { label: '±', name: 'toggle sign', key: { type: 'sign' } },
  { label: '×', name: 'multiply', key: { type: 'operator', op: 'multiply' }, className: 'key-operator' },
  digit('7'),
  digit('8'),
  digit('9'),
  { label: '−', name: 'subtract', key: { type: 'operator', op: 'subtract' }, className: 'key-operator' },
  digit('4'),
  digit('5'),
  digit('6'),
  { label: '+', name: 'add', key: { type: 'operator', op: 'add' }, className: 'key-operator' },
  digit('1'),
  digit('2'),
  digit('3'),
  { label: '=', name: 'equals', key: { type: 'equals' }, className: 'key-equals' },
  { ...digit('0'), className: 'key-zero' },
  { label: '.', name: 'decimal point', key: { type: 'decimal' } },
]

type KeypadProps = {
  onKey: (key: Key) => void
  disabled: boolean
}

export function Keypad({ onKey, disabled }: KeypadProps) {
  return (
    <div className="keypad">
      {KEYS.map(({ label, name, key, className }) => (
        <button
          key={name}
          type="button"
          className={className ? `key ${className}` : 'key'}
          aria-label={name}
          // aria-disabled instead of disabled keeps focus on the key during a request;
          // the reducer already ignores keys while one is in flight (U12).
          aria-disabled={disabled}
          onClick={() => onKey(key)}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
