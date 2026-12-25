import { useEffect, useState } from 'react'

/** Each menu link covers one or more sections, in page order. */
const MENU: [label: string, sections: [id: string, name: string][]][] = [
  ['Experiment', [['shake', 'Shake it'], ['stress', 'Stress test']]],
  ['Compare fixes', [['compare', 'Compare fixes']]],
  ['Checks', [['check', 'Is it right?'], ['phone', 'Phone Lab']]],
  ['Learn', [['fremont', 'In Fremont'], ['how', 'How it works'], ['teachers', 'For teachers']]],
]
const SECTIONS = MENU.flatMap(([, sections]) => sections)

export function Menu() {
  const [current, setCurrent] = useState('')
  useEffect(() => {
    // A section is current while it crosses a line 40% of the way down the window
    const watch = new IntersectionObserver((entries) => entries.forEach((e) => e.isIntersecting && setCurrent(e.target.id)), {
      rootMargin: '-40% 0px -60%',
    })
    for (const id of ['home', ...SECTIONS.map(([id]) => id)]) watch.observe(document.getElementById(id)!)
    return () => watch.disconnect()
  }, [])
  return (
    <header>
      <a className="name" href="#home">
        ShakeLab Fremont
      </a>
      <nav aria-label="Main">
        {MENU.map(([label, sections]) => (
          <a key={label} href={`#${sections[0][0]}`} aria-current={sections.some(([id]) => id === current) || undefined}>
            {label}
          </a>
        ))}
      </nav>
    </header>
  )
}

/** Links to every section, for the footer. */
export function AllSections() {
  return (
    <nav aria-label="All sections">
      {SECTIONS.map(([id, name]) => (
        <a key={id} href={`#${id}`}>
          {name}
        </a>
      ))}
    </nav>
  )
}
