import { useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/barlow/latin-400.css'
import '@fontsource/barlow/latin-600.css'
import './style.css'
import { Compare } from './Compare.tsx'
import { Fremont } from './Fremont.tsx'
import { Home } from './Home.tsx'
import { HowItWorks } from './HowItWorks.tsx'
import { PhoneLab } from './PhoneLab.tsx'
import type { Settings } from './settings.ts'
import { ShakeIt } from './ShakeIt.tsx'
import { DEFAULTS } from './sim/config.ts'
import type { GroundRecord } from './sim/simulate.ts'
import { Teachers } from './Teachers.tsx'
import { Validation } from './Validation.tsx'

const SECTIONS = [
  ['shake', 'Shake it'],
  ['compare', 'Compare fixes'],
  ['check', 'Is it right?'],
  ['phone', 'Phone Lab'],
  ['fremont', 'In Fremont'],
  ['how', 'How it works'],
  ['teachers', 'For teachers'],
]

function App({ records, citation }: { records: GroundRecord[]; citation: string }) {
  // The VA roof records include that building's own motion, so they can't stand in for the ground.
  const stations = useMemo(() => records.filter((r) => !r.id.startsWith('0853')), [records])
  const fremont = stations.find((r) => r.id === '2261c')!
  const [settings, setSettings] = useState<Settings>({
    record: fremont,
    scale: 1,
    stories: DEFAULTS.stories,
    softFactor: DEFAULTS.softFactor,
  })
  // The sections don't exist until the records load, so the browser can't find a link's target by itself
  useEffect(() => document.getElementById(location.hash.slice(1))?.scrollIntoView(), [])

  return (
    <>
      <header>
        <a className="name" href="#home">
          ShakeLab Fremont
        </a>
        <nav aria-label="Sections">
          {SECTIONS.map(([id, label]) => (
            <a key={id} href={`#${id}`}>
              {label}
            </a>
          ))}
        </nav>
      </header>
      <main>
        <Home record={fremont} />
        <ShakeIt stations={stations} settings={settings} change={(part) => setSettings((s) => ({ ...s, ...part }))} />
        <Compare settings={settings} />
        <Validation records={records} />
        <PhoneLab />
        <Fremont />
        <HowItWorks settings={settings} records={records} />
        <Teachers />
      </main>
      <footer>
        <p>Earthquake records: U.S. Geological Survey. {citation}</p>
        <p>
          ShakeLab Fremont is a teaching tool, not engineering advice. A high school student in Fremont made it for the Computational Science
          Challenge 2026, with help from Claude Code. <a href="https://github.com/Sarthak-bit-coder/shakelab-fremont">Read the source code</a>.
        </p>
      </footer>
    </>
  )
}

const root = createRoot(document.getElementById('root')!)
try {
  const response = await fetch(`${import.meta.env.BASE_URL}data/loma-prieta-1989.json`)
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const data = await response.json()
  await Promise.allSettled([document.fonts.load('13px Barlow'), document.fonts.load('600 13px Barlow')]) // canvas text needs the font first
  root.render(<App {...data} />)
} catch (error) {
  root.render(
    <p role="alert" className="loading">
      The earthquake records didn’t load ({String(error)}). Check your connection, then reload the page.
    </p>,
  )
}
