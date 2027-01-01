import FadeInSection from "./FadeInSection";
import { experience } from "../data/content";

export default function Experience() {
  return <section id="experience">
    <FadeInSection>
      <h2 className="section-title" data-platform>Experience</h2>
      <div className="chronology">
      {experience.map((job,i)=>
        <details key={job.company} className="role" open={i===0}>
          <summary><span>{job.range}</span><strong>{job.company}</strong><em>{job.title}</em>
            {job.summary && <small>{job.summary}</small>}
          </summary>
          <ul>{job.bullets.map(b=><li key={b}>{b}</li>)}</ul>
        </details>
      )}
      </div>
    </FadeInSection>
  </section>;
}
