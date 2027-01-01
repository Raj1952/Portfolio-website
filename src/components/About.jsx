import { useState } from "react";
import FadeInSection from "./FadeInSection.jsx";


const SKILL_GROUPS = [
  {
    key: "ai",
    label: "AI & Agents",
    items: [
      "Python",
      "LLMs & RAG",
      "AI Agents",
      "Chatbot Building",
      "XGBoost",
      "Pandas & scikit-learn",
      "SHAP",
      "Ollama",
    ],
  },
  {
    key: "backend",
    label: "Backend & Cloud",
    items: ["FastAPI", "AWS Lambda & SES", "SQL", "Java"],
  },
  {
    key: "frontend",
    label: "Frontend & UI/UX",
    items: [
      "React.js",
      "TypeScript",
      "JavaScript",
      "UI/UX Design",
      "Design Systems",
      "Interactive Prototyping",
      "Streamlit",
      "Power BI",
    ],
  },
];

const highlights = ["Python", "LLMs & RAG", "XGBoost", "Pandas & scikit-learn", "FastAPI", "AWS Lambda & SES", "SQL", "React.js", "TypeScript"];
const ALL_ITEMS = SKILL_GROUPS.flatMap(g => g.items.filter(name => highlights.includes(name)).map(name => ({ name, group: g.label })));
const TABS = [{ key: "all", label: "All" }, ...SKILL_GROUPS.map(({ key, label }) => ({ key, label }))];

export default function About() {
  const [tab, setTab] = useState("all");
  const [flipped,setFlipped]=useState(false);

  const visible =
    tab === "all"
      ? ALL_ITEMS
      : (SKILL_GROUPS.find((g) => g.key === tab)?.items || []).map((name) => ({
          name,
          group: SKILL_GROUPS.find((g) => g.key === tab)?.label || "",
        }));

  return (
    <section id="about" className="about">
      <FadeInSection>
        <div className="bio-layout">
          <button className="portrait" aria-label="Flip portrait" aria-pressed={flipped} onClick={()=>setFlipped(!flipped)}>
            <span className="portrait-pair">
              <img src="/new.jpg" alt="Rajvardhan Jagtap" loading="lazy" />
              <img src="/frame-1.webp" alt="A sunset I photographed" loading="lazy" />
            </span>
            <span className="flip-label">{flipped?"Behind the lens":"In the frame"} ↻</span>
          </button>
          <div className="bio-copy">
            <h2 className="section-title" data-platform>About me</h2>
            <p>I’m Raj. I build <em>machine learning</em> systems and spend my evenings chasing the last light with a camera.</p>
            <p>I like games with a good story. When I started making Slipvault, I had to decide how jumping would work. If you can land on the ceiling, which way should you jump?</p>
            <div className="sk-wrap" aria-label="Technical skills">
              <div className="sk-tabs" role="group" aria-label="Skill categories">
                {TABS.map((t) => (
                  <button
                    key={t.key}
                    type="button"

                    aria-pressed={tab === t.key}
                    className={`sk-tab${tab === t.key ? " is-on" : ""}`}
                    onClick={() => setTab(t.key)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <ul key={tab} className="sk-list">
                {visible.map((item) => (
                  <li key={`${item.group}-${item.name}`} className="sk-item">
                    <span className="sk-marker" aria-hidden="true">▹</span>
                    <span className="sk-name">{item.name}</span>
                  </li>
                ))}
              </ul>
            </div>

          </div>
        </div>
      </FadeInSection>
    </section>
  );
}
