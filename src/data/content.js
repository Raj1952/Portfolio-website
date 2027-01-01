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
      "Built the retrieval pipeline and wrote prompts for a chatbot that cites its sources. I connected it to the backend and helped ship it.",
      "Prepared training data and helped evaluate and deploy models for live product features.",
    ],
  },
  {
    company: "Edufyi Tech Solutions",
    title: "Cloud Computing Intern",
    summary: "Built a client email service with AWS Lambda and SES.",
    range: "2024 - 2025",
    bullets: [
      "Built a notification service that triggers an AWS Lambda function to send client emails through Amazon SES.",
      "Worked with event queues and triggers, and trained on S3, IAM and CloudWatch.",
    ],
  },
];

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
