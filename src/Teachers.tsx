const PLAN = [
  ['5 min', 'Predict', 'Show the two buildings on the first screen, paused. Students write down which floor will move most, and why.'],
  ['10 min', 'Shake it', 'In pairs, students switch on the soft first story and record the peak drift of every story. Then they try all three fixes and rank them.'],
  ['15 min', 'Build', 'Groups build a two-story frame from popsicle sticks: four columns on each story, glued to cardboard floors. They tape two coins to each floor and shake the base by hand. Then they remove two first-story columns and shake it again.'],
  ['7 min', 'Compare', 'Groups compare the model with the website. Where did each one bend? What did removing the columns change about its rhythm?'],
  ['3 min', 'Wrap up', 'Each student writes one sentence: which fix would you choose for this building, and what number supports it?'],
]

export function Teachers() {
  return (
    <section id="teachers">
      <h2>For teachers</h2>
      <p className="lead">A 40-minute lesson on stiffness, drift and natural period. No lab equipment needed.</p>
      <p>
        <strong>For each group:</strong> 20 popsicle sticks, three pieces of cardboard about 10 cm square, tape, glue that sets fast, four coins, and
        one device with a browser. If students use hot glue, supervise them. Build one yourself first, to check the timing.
      </p>
      <ol className="plan">
        {PLAN.map(([time, name, what]) => (
          <li key={name}>
            <span>{time}</span>
            <div>
              <h3>{name}</h3>
              <p>{what}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="prose">
        <h3>Questions to ask</h3>
        <ul>
          <li>The ground motion is the same for both buildings. Why does only one first floor drift so much?</li>
          <li>The damper sits on the roof, but the problem is on the first floor. What does that do to its effect?</li>
          <li>The model never cracks. How would a real building behave differently?</li>
        </ul>
        <p>
          <strong>More time?</strong> Tape a phone to the model and measure its natural frequency with <a href="#phone">Phone Lab</a>.
        </p>
      </div>
    </section>
  )
}
