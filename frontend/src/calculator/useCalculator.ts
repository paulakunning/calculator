import { useEffect, useReducer } from 'react'
import { calculate } from '../api/client'
import { isUnary } from '../api/types'
import { calculatorReducer, initialState, type Key, type State } from './reducer'

export function useCalculator(): { state: State; press: (key: Key) => void; busy: boolean } {
  const [state, dispatch] = useReducer(calculatorReducer, initialState)
  const { request } = state

  useEffect(() => {
    if (request === null) {
      return
    }
    // Drops the response of a request abandoned by unmount or a StrictMode re-run.
    let cancelled = false
    const result = isUnary(request.op)
      ? calculate(request.op, request.a)
      : // The reducer always sets b on binary requests.
        calculate(request.op, request.a, request.b!)
    result.then((r) => {
      if (!cancelled) {
        dispatch(r.ok ? { type: 'resolved', value: r.value } : { type: 'failed', message: r.message })
      }
    })
    return () => {
      cancelled = true
    }
  }, [request])

  return { state, press: dispatch, busy: request !== null }
}
