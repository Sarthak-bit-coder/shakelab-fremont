import { useEffect, type RefObject } from 'react'

export const wantsMotion = () => !matchMedia('(prefers-reduced-motion: reduce)').matches

/** While playing, advances `time` in real seconds from `from` to `to`, then starts over. It waits while `stage` is off screen. */
export function usePlayback(
  stage: RefObject<HTMLElement | null>,
  playing: boolean,
  time: RefObject<number>,
  [from, to]: [number, number],
  show: (t: number) => void,
) {
  useEffect(() => {
    if (!playing) return
    let visible = false
    const watch = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting))
    watch.observe(stage.current!)
    let last = performance.now()
    let frame = requestAnimationFrame(function tick(now) {
      // A hidden tab stops frames; don't jump ahead when it comes back
      const t = time.current + Math.min(0.1, Math.max(0, now - last) / 1000)
      last = now
      if (visible) show(t > to ? from : t)
      frame = requestAnimationFrame(tick)
    })
    return () => {
      cancelAnimationFrame(frame)
      watch.disconnect()
    }
  }, [stage, playing, time, from, to, show])
}
