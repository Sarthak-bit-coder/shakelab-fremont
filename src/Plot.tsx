import { useEffect, useRef } from 'react'
import uPlot from 'uplot'
import 'uplot/dist/uPlot.min.css'

export interface Line {
  label: string
  stroke: string
  width?: number
  dash?: number[]
}

interface PlotProps {
  title: string
  xLabel?: string
  yLabel: string
  height?: number
  lines: Line[]
  data: uPlot.AlignedData
  /** Smallest half-height of the y axis, so small results look small. */
  minRange?: number
  /** Dashed reference lines at plus and minus each value. */
  guides?: number[]
  /** Receives a function that moves the time marker. */
  onMarker?: (move: (x: number) => void) => void
}

const FONT = '13px Barlow, sans-serif'
const INK = '#12303a'
const GRID = { stroke: '#d3dfe0', width: 1 }

export function Plot({ title, xLabel = 'Time (s)', yLabel, height = 200, lines, data, minRange, guides, onMarker }: PlotProps) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const box = ref.current!
    const axis = { stroke: INK, font: FONT, labelFont: FONT, labelSize: 20, grid: GRID, ticks: GRID }
    const plot = new uPlot(
      {
        width: box.clientWidth,
        height,
        legend: { show: lines.length > 1, live: false },
        cursor: { show: false },
        scales: {
          x: { time: false },
          y: minRange
            ? {
                range: (_, low, high) => {
                  const r = Math.max(minRange, Math.abs(low) * 1.1, Math.abs(high) * 1.1)
                  return [-r, r]
                },
              }
            : {},
        },
        axes: [
          { ...axis, label: xLabel, size: 34 },
          { ...axis, label: yLabel, size: 46 },
        ],
        series: [{ label: xLabel }, ...lines.map((line) => ({ width: 1.5, points: { show: false }, ...line }))],
        hooks: {
          draw: [
            (u) => {
              const { ctx, bbox } = u
              ctx.save()
              ctx.strokeStyle = INK
              ctx.setLineDash([2 * devicePixelRatio, 4 * devicePixelRatio])
              for (const g of (guides ?? []).flatMap((g) => [g, -g])) {
                const y = u.valToPos(g, 'y', true)
                if (y < bbox.top || y > bbox.top + bbox.height) continue
                ctx.beginPath()
                ctx.moveTo(bbox.left, y)
                ctx.lineTo(bbox.left + bbox.width, y)
                ctx.stroke()
              }
              ctx.restore()
            },
          ],
        },
      },
      data,
      box,
    )
    if (onMarker) {
      const marker = document.createElement('div')
      marker.className = 'marker'
      plot.over.append(marker)
      onMarker((x) => {
        marker.style.transform = `translateX(${plot.valToPos(x, 'x')}px)`
      })
    }
    const resize = new ResizeObserver(() => {
      if (box.clientWidth !== plot.width) plot.setSize({ width: box.clientWidth, height })
    })
    resize.observe(box)
    return () => {
      resize.disconnect()
      plot.destroy()
    }
  }, [title, xLabel, yLabel, height, lines, data, minRange, guides, onMarker])
  return (
    <figure className="plot">
      <figcaption>{title}</figcaption>
      <div ref={ref} aria-hidden="true" />
    </figure>
  )
}
