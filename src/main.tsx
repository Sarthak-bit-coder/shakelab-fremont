import { createRoot } from 'react-dom/client'
import '@fontsource/barlow/latin-400.css'
import '@fontsource/barlow/latin-600.css'
import './style.css'
import { ShakeIt } from './ShakeIt.tsx'
import type { GroundRecord } from './sim/simulate.ts'
import { Validation } from './Validation.tsx'

const root = createRoot(document.getElementById('root')!)
try {
  const response = await fetch(`${import.meta.env.BASE_URL}data/loma-prieta-1989.json`)
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const { records, citation } = (await response.json()) as { records: GroundRecord[]; citation: string }
  await Promise.allSettled([document.fonts.load('13px Barlow'), document.fonts.load('600 13px Barlow')]) // canvas text needs the font first
  root.render(
    <>
      <header>
        <h1>ShakeLab Fremont</h1>
        <p>Shake a building with motion recorded in Fremont in 1989. Then take away its first-floor walls.</p>
      </header>
      <main>
        <ShakeIt records={records} />
        <Validation records={records} />
      </main>
      <footer>
        <p>Earthquake records: U.S. Geological Survey. {citation}</p>
      </footer>
    </>,
  )
} catch (error) {
  root.render(<p role="alert">The earthquake records didn’t load ({String(error)}). Check your connection, then reload the page.</p>)
}
