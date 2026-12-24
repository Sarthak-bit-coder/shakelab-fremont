import { useEffect, useState } from 'react'
import type { Jobs } from './worker.ts'

/** Runs one job from worker.ts. A new input stops the old calculation. Pass a memoized input. */
export function useWorker<J extends keyof Jobs>(job: J, input: Parameters<Jobs[J]>[0]) {
  const [done, setDone] = useState<{ input: unknown; result: ReturnType<Jobs[J]> | null; failed: boolean }>()
  useEffect(() => {
    let worker: Worker | undefined
    // Wait for a moving slider to settle
    const start = setTimeout(() => {
      worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = ({ data }) => setDone({ input, result: data, failed: false })
      worker.onerror = () => setDone({ input, result: null, failed: true })
      worker.postMessage([job, input])
    }, 150)
    return () => {
      clearTimeout(start)
      worker?.terminate()
    }
  }, [job, input])
  const busy = done?.input !== input
  return { result: done?.result ?? null, busy, failed: !busy && !!done?.failed }
}

export const waiting = (failed: boolean) =>
  failed ? 'This calculation stopped with an error. Reload the page to try again.' : 'Calculating…'
