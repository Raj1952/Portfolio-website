// ── All site content lives here. Edit this file, not the components. ──

export const intro = {
  greeting: "hi, raj here.",
  tagline:
    "Software engineer, photographer, and gamer. I build machine learning models by day and small side projects at night.",
};

export const about = {
  paragraphs: [
    "I'm a software engineer who builds machine-learning models — the kind that quietly make things work better. Previously I interned at My Job Grow and Edufyi Tech Solutions, and I spend the hours in between on side projects and a genuinely unreasonable amount of music.",
    "In my free time, I'm nerdy about tech gadgets, deep into literary fiction, and I play far too many story-driven games. Oh, I watch a lot of TV too.",
    "Here are some technologies I have been working with:",
  ],
  technologies: [
    "Python",
    "TypeScript",
    "JavaScript",
    "React.js",
    "Java",
    "Power BI",
    "Pandas & scikit-learn",
    "XGBoost",
    "FastAPI",
    "SQL",
  ],
};

export const experience = [
  {
    company: "My Job Grow",
    title: "AI Intern",
    range: "2025 - 2026",
    bullets: [
      "Built and evaluated machine learning models for live product features with the core team. Handled data preparation through deployment.",
      "Developed Retrieval-Augmented Generation (RAG) pipelines that ground chatbot answers in citable sources.",
      "Helped design and ship a production chatbot. Wrote prompts and integrated the backend.",
    ],
  },
  {
    company: "Edufyi Tech Solutions",
    title: "Cloud Computing Intern",
    range: "2024 - 2025",
    bullets: [
      "Designed and built a serverless email notification system for a client using AWS Lambda and SES.",
      "Completed hands-on training across AWS services, including S3, IAM, and CloudWatch.",
      "Worked with event-driven architectures using triggers, queues, and pay-per-use cost design.",
    ],
  },
];

export const projects = [
  {
    id: "hybrid-ai",
    name: "Hybrid AI Product Success Predictor",
    category: "ML & AI",
    featured: true,
    description:
      "An ML system that forecasts whether a new product will succeed in the market before launch. LLMs read thousands of real reviews, XGBoost learns what drives success in each category, and SHAP explains every prediction.",
    steps: [
      "Read reviews with LLMs",
      "Score category drivers in XGBoost",
      "Explain each output with SHAP",
    ],
    tech: ["Python", "XGBoost", "LLMs", "SHAP", "Streamlit"],
    github: "https://github.com/Raj1952",
  },
  {
    id: "tempo",
    name: "Tempo",
    category: "ML & AI",
    featured: true,
    description:
      "A live World Cup 2026 prediction engine. Match data streams in, team ratings update, and each team's path to the final recalculates after every game.",
    steps: [
      "Ingest live match feed",
      "Update team ratings",
      "Recalculate bracket paths",
    ],
    tech: ["Python", "Machine Learning", "Live Data"],
    github: "https://github.com/Raj1952/WorldCup26",
    website: "https://tempo-worldcup26.streamlit.app/",
  },
  {
    id: "cattle",
    name: "Cattle Breed & Health Predictor",
    category: "Computer vision",
    description:
      "A computer vision system that predicts a cow's breed, health, age, and condition from a photo, then estimates a market price.",
    steps: [
      "Capture input photo",
      "Predict breed, health, and age",
      "Estimate market price",
    ],
    tech: ["Computer Vision", "Machine Learning", "Python"],
    github: "https://github.com/Raj1952",
  },
  {
    id: "loan",
    name: "Loan Rejection Simulation",
    category: "ML & AI",
    description:
      "A banking simulation that shows users why a loan application gets rejected and which factors drive that decision.",
    steps: [
      "Submit applicant profile",
      "Run decision model",
      "Display rejection drivers",
    ],
    tech: ["Machine Learning", "Explainable AI", "Fintech"],
    github: "https://github.com/Raj1952/Modern-Loan-Prediction",
    website: "https://modernloanprediction.streamlit.app/",
  },
  {
    id: "footfall",
    name: "Business Footfall Detection",
    category: "ML & AI",
    description:
      "A data science project that maps which businesses fit each region of Mumbai, with expected footfall and peak market hours.",
    steps: [
      "Segment Mumbai regions",
      "Model expected footfall",
      "Identify peak market hours",
    ],
    tech: ["Data Science", "ML Modeling", "Geo Analytics"],
    github: "https://github.com/Raj1952/Locality",
    website: "https://locality-intelligence-mumbai.streamlit.app/",
  },
  {
    id: "ollama",
    name: "FastAPI x Ollama Engine",
    category: "Systems",
    description:
      "A personal LLM engine built with FastAPI and Ollama. I use it to break down complex coding concepts while studying.",
    steps: [
      "Send study prompt",
      "Route request via FastAPI",
      "Generate response with Ollama",
    ],
    tech: ["FastAPI", "Ollama", "Python"],
    github: "https://github.com/Raj1952/rag-fastapi-ollama",
    writeup: "https://learn.nextwork.org/thoughtful_turquoise_shy_bee/docs/ai-devops-api",
  },
  {
    id: "slipvault",
    name: "Slipvault",
    category: "Games",
    description: "I built a zero-gravity platformer where every dash ends at a wall. Once you learn to turn midair, a hallway you’ve crossed a dozen times can become a shortcut. You can play the full game right here in my portfolio.",
    steps: ["Explore 24 rooms", "Escape three guardians", "Restore the clock"],
    tech: ["TypeScript", "Canvas", "Web Audio"],
    github: "https://github.com/Raj1952/slipvault",
  },
];

// Drop image files into public/media/Pictures/ and list them here.
// Example: { src: "/media/Pictures/main1.jpg" }
export const photos = [
  { src: "/media/Pictures/main1.jpg" },
  { src: "/media/Pictures/main2.jpg" },
  { src: "/media/Pictures/main3.webp" },
  { src: "/media/Pictures/main3.5.jpg" },
  { src: "/media/Pictures/main4.jpg" },
  { src: "/media/Pictures/main5.jpg" },
  { src: "/media/Pictures/main6.jpg" },
  { src: "/media/Pictures/main7.jpg" },
  { src: "/media/Pictures/main8.jpg" },
  { src: "/media/Pictures/main9.jpg" },
  { src: "/media/Pictures/main10.jpg" },
  { src: "/media/Pictures/showcase1 (28).jpg" }
];

export const morePhotos = [
  { src: "/media/Pictures/showcase1 (1).webp" },
  { src: "/media/Pictures/showcase1 (4).webp" },
  { src: "/media/Pictures/showcase1 (7).webp" },
  { src: "/media/Pictures/showcase1 (7).jpg" },
  { src: "/media/Pictures/showcase1 (19).jpg" },
  { src: "/media/Pictures/showcase1 (23).jpg" },
  { src: "/media/Pictures/showcase1 (32).jpg" },
  { src: "/media/Pictures/showcase1 (36).jpg" },
  { src: "/media/Pictures/showcase1 (40).jpg" },
  { src: "/media/Pictures/showcase1 (45).jpg" },
  { src: "/media/Pictures/showcase1 (50).jpg" },
  { src: "/media/Pictures/showcase1 (53).jpg" },
  { src: "/media/Pictures/showcase1 (56).jpg" },
  { src: "/media/Pictures/showcase1 (59).jpg" },
  { src: "/media/Pictures/showcase1 (63).jpg" },
  { src: "/media/Pictures/showcase1 (67).jpg" },
  { src: "/media/Pictures/showcase1 (12).jpg" },
  { src: "/media/Pictures/showcase1 (1).png" },
  { src: "/media/Pictures/showcase1 (30).jpg" },
  { src: "/media/Pictures/showcase1 (48).jpg" },
  { src: "/media/Pictures/showcase1 (2).webp" },
  { src: "/media/Pictures/showcase1 (5).webp" },
  { src: "/media/Pictures/showcase1 (3).webp" },
  { src: "/media/Pictures/showcase1 (5).jpg" },
  { src: "/media/Pictures/showcase1 (14).jpg" },
  { src: "/media/Pictures/showcase1 (22).jpg" },
  { src: "/media/Pictures/showcase1 (28).jpg" },
  { src: "/media/Pictures/showcase1 (35).jpg" },
  { src: "/media/Pictures/showcase1 (38).jpg" },
  { src: "/media/Pictures/showcase1 (44).jpg" },
  { src: "/media/Pictures/showcase1 (49).jpg" },
  { src: "/media/Pictures/showcase1 (52).jpg" },
  { src: "/media/Pictures/showcase1 (55).jpg" },
  { src: "/media/Pictures/showcase1 (58).jpg" },
  { src: "/media/Pictures/showcase1 (62).jpg" },
  { src: "/media/Pictures/showcase1 (66).jpg" },
  { src: "/media/Pictures/showcase1 (17).jpg" },
  { src: "/media/Pictures/showcase1 (2).jpg" },
  { src: "/media/Pictures/showcase1 (18).jpg" },
  { src: "/media/Pictures/showcase1 (42).jpg" },
  { src: "/media/Pictures/showcase1 (64).jpg" },
  { src: "/media/Pictures/showcase1 (21).jpg" },
  { src: "/media/Pictures/showcase1 (6).webp" },
  { src: "/media/Pictures/showcase1 (3).jpg" },
  { src: "/media/Pictures/showcase1 (4).jpg" },
  { src: "/media/Pictures/showcase1 (8).jpg" },
  { src: "/media/Pictures/showcase1 (20).jpg" },
  { src: "/media/Pictures/showcase1 (26).jpg" },
  { src: "/media/Pictures/showcase1 (34).jpg" },
  { src: "/media/Pictures/showcase1 (37).jpg" },
  { src: "/media/Pictures/showcase1 (43).jpg" },
  { src: "/media/Pictures/showcase1 (47).jpg" },
  { src: "/media/Pictures/showcase1 (51).jpg" },
  { src: "/media/Pictures/showcase1 (54).jpg" },
  { src: "/media/Pictures/showcase1 (57).jpg" },
  { src: "/media/Pictures/showcase1 (61).jpg" },
  { src: "/media/Pictures/showcase1 (65).jpg" },
  { src: "/media/Pictures/nice.jpg" },
  { src: "/media/Pictures/showcase1 (13).jpg" },
  { src: "/media/Pictures/showcase1 (24).jpg" },
  { src: "/media/Pictures/showcase1 (46).jpg" },
  { src: "/media/Pictures/showcase1 (15).jpg" }
];

// Pre-balanced 3-column gallery (EXIF-aware exact heights — zero dead space top or bottom)
export const morePhotoColumns = [
  [
    {
      "src": "/media/Pictures/showcase1 (1).webp"
    },
    {
      "src": "/media/Pictures/showcase1 (4).webp"
    },
    {
      "src": "/media/Pictures/showcase1 (7).webp"
    },
    {
      "src": "/media/Pictures/showcase1 (7).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (19).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (23).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (32).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (36).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (40).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (45).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (50).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (53).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (56).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (59).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (63).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (67).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (12).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (1).png"
    },
    {
      "src": "/media/Pictures/showcase1 (30).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (48).jpg"
    }
  ],
  [
    {
      "src": "/media/Pictures/showcase1 (2).webp"
    },
    {
      "src": "/media/Pictures/showcase1 (5).webp"
    },
    {
      "src": "/media/Pictures/showcase1 (3).webp"
    },
    {
      "src": "/media/Pictures/showcase1 (5).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (14).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (22).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (28).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (35).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (38).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (44).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (49).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (52).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (55).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (58).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (62).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (66).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (17).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (2).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (18).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (42).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (64).jpg"
    }
  ],
  [
    {
      "src": "/media/Pictures/showcase1 (21).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (6).webp"
    },
    {
      "src": "/media/Pictures/showcase1 (3).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (4).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (8).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (20).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (26).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (34).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (37).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (43).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (47).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (51).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (54).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (57).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (61).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (65).jpg"
    },
    {
      "src": "/media/Pictures/nice.jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (13).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (24).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (46).jpg"
    },
    {
      "src": "/media/Pictures/showcase1 (15).jpg"
    }
  ]
];

export const interests = {
  games: [
    "Clair Obscur: Expedition 33",
    "Detroit: Become Human",
    "The Witcher 3",
    "Control",
    "A Plague Tale: Innocence",
    "Ori and the Blind Forest",
    "Marvel's Spider-Man 2",
    "Hellblade: Senua's Sacrifice",
    "Hollow Knight",
    "Alan Wake",
    "Sifu",
    "Grand Theft Auto: San Andreas",
  ],
  anime: [
    "Attack on Titan", "Death Note", "Naruto", "Pluto",
    "Violet Evergarden", "Frieren: Beyond Journey's End",
    "Fullmetal Alchemist", "Steins;Gate",
    "Terror in Resonance", "Summer Time Rendering", "My Dress-Up Darling",
    "Bungo Stray Dogs", "Code Geass",
  ],
  manga: [
    "Chainsaw Man", "Jujutsu Kaisen", "Hunter x Hunter", "Bleach",
    "Oshi no Ko", "Mushoku Tensei", "Black Clover", "Naruto",
    "Boruto: Naruto Next Generations", "Vinland Saga", "Tokyo Ghoul", "Vagabond", "Blue Lock",
  ],
  // Paste your Spotify playlist embed URL here, e.g.
  // "https://open.spotify.com/embed/playlist/YOUR_PLAYLIST_ID"
  spotifyEmbedUrl: "",
};

export const links = {
  github: "https://github.com/Raj1952",
  linkedin: "https://www.linkedin.com/in/rajvardhanjagtap/",
  email: "rajjagtap20320@gmail.com",
};
