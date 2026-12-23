const SOURCES = {
  usgs: 'https://www.usgs.gov/publications/haywired-earthquake-scenario-earthquake-hazards',
  cgs: 'https://www.conservation.ca.gov/index/Pages/HaywardFaultFactSheet.aspx',
  code: 'https://www.codepublishing.com/CA/Fremont/html/Fremont15/Fremont1575.html',
}

export function Fremont() {
  return (
    <section id="fremont">
      <h2>Fremont’s soft-story problem</h2>
      <p className="lead">The city sits on the Hayward Fault, and its code requires weak apartment buildings to be fixed.</p>
      <p>
        Also in this part: <a href="#how">how the model works</a> and <a href="#teachers">a lesson for teachers</a>.
      </p>
      <div className="prose">
        <h3>The fault</h3>
        <p>
          The last large earthquake on the Hayward Fault was a magnitude 6.8 in 1868. The U.S. Geological Survey reports a 33% chance of a magnitude 6.7
          or larger on this fault within 30 years, as calculated in 2014 (<a href={SOURCES.usgs}>USGS HayWired report</a>).
        </p>
        <p>
          The 1868 rupture started in Fremont’s Warm Springs area. A repeat would affect more than five million people (
          <a href={SOURCES.cgs}>California Geological Survey</a>).
        </p>
        <h3>The buildings</h3>
        <p>
          A soft-story building has a first floor that is much weaker or more flexible than the floors above, often because it was opened up for
          parking. The upper floors stay stiff, so the sideways movement collects in the first floor.
        </p>
        <h3>What the city requires</h3>
        <p>
          <a href={SOURCES.code}>Fremont Municipal Code chapter 15.75</a> covers wood-frame buildings with several homes, built before 1978, with
          parking or similar open space on the ground floor. For apartment houses, the owner must have a licensed engineer or architect study the
          building. If it falls short, the owner must strengthen it. For condominiums, this is voluntary.
        </p>
      </div>
      <div className="scroll" tabIndex={0} role="group" aria-label="Table of retrofit deadlines">
        <table>
          <caption>Deadlines, counted from the city’s notice to the owner</caption>
          <thead>
            <tr>
              <th scope="col">Apartment house</th>
              <th scope="col">Plans and permit</th>
              <th scope="col">Work finished</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">More than 10 units, or more than two stories</th>
              <td>24 months</td>
              <td>48 months</td>
            </tr>
            <tr>
              <th scope="row">10 units or fewer, and one or two stories</th>
              <td>36 months</td>
              <td>60 months</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div className="prose">
        <p>
          The code’s goal is to lower the risk of death and injury. It says a retrofit won’t necessarily prevent damage. We read the chapter in
          December 2026; check the link for the current rules.
        </p>
        <p className="notice">
          <strong>ShakeLab can’t tell you whether a real building is safe.</strong> If you live in or own a building like this, ask the owner or the
          city about its retrofit, and ask a licensed engineer before making any decision.
        </p>
      </div>
    </section>
  )
}
