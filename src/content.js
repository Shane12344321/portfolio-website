/* Content grounded in Shane's public résumé and portfolio. */
const C = {
  name: 'Shane Sarosh',
  first: 'Shane',
  role: 'CS Student · AI & Software Engineering',
  location: 'Kochi, India',
  hours: 'India Standard Time (UTC+5:30)',
  about: [
    "I'm a Computer Science and Engineering undergraduate at VIT, interested in understanding how AI systems work and building software that makes them useful.",
    "My work spans mechanistic interpretability, developer tools, and applied AI. I have probed a chess model's internal representations, built a fault-tolerant job monitoring pipeline, and developed an AI-assisted QA tool during an internship at South Indian Bank."
  ],
  facts: [
    ['Now', 'B.Tech in Computer Science and Engineering, VIT'],
    ['Focus', 'AI research, interpretability, software engineering'],
    ['Experience', 'AI Intern, South Indian Bank (2026)'],
    ['Graduation', 'May 2028']
  ],
  whoami: '$ whoami\nshane: curious about how intelligent systems work\n$ ls projects\nsearchless-chess  hybrid-job-hunter  noteforge  aspf  chalk',
  projects: [
    { id: 'searchless-chess', name: 'Searchless Chess', year: 2026, kind: 'Mechanistic interpretability', role: 'Research project', status: 'Research', art: 'orbit',
      summary: "Probed DeepMind's 270M-parameter Searchless Chess transformer to study what it represents about the board and where those representations appear.",
      stats: [['136', 'linear probes'], ['5,488', 'positions'], ['17', 'layers']],
      highlights: ['Tested eight chess concepts across all 17 layers.', 'Recovered material balance with R² = 0.999 and center control with R² = 0.989 from layer activations.', 'Built a Chrome extension and WebSocket pipeline to visualize move preferences during post-game analysis.'],
      stack: ['Python', 'JAX', 'Scikit-learn', 'WebSockets', 'Chrome Extensions'],
      demo: 'probes',
      case: {
        problem: "DeepMind's 270M-parameter transformer plays grandmaster-level chess without search. What does each of its layers represent about the board, and at what depth does each concept appear?",
        approach: ['Generated 5,488 positions: 4,988 from random self-play and 500 synthetic endgames.', 'Captured the hidden state at all 17 layers (embedding plus 16 blocks) and mean-pooled the 77 board tokens into one 1,024-dimensional vector per layer.', 'Trained 136 linear probes, one per concept per layer: logistic regression for yes/no concepts, ridge regression for numeric ones, on an 80/20 split with no leakage.'],
        result: ['Most concepts peak in layers 1 to 3 and fade with depth: material balance reaches R² 0.999 at layer 1 but only 0.36 by layer 16.', 'King safety emerges later (best at layer 6) and persists longer than simple counting concepts.', 'Layer 8 activations cluster by material balance, though the model was never trained to count pieces.'],
        limits: ['Linear probes only find information that is linearly accessible.', 'Positions come from random play, not grandmaster games.', 'A single 80/20 split, without cross-validation or confidence intervals.']
      },
      link: { label: 'View the research code', href: 'https://github.com/Shane12344321/searchless_chess/tree/main/src/interpretability' } },
    { id: 'hybrid-job-hunter', name: 'Hybrid Job Hunter', year: 2026, kind: 'Job monitoring automation', role: 'Builder', status: 'Open source', art: 'hunter',
      summary: 'Monitors career pages through structured APIs and browser automation, with scheduled runs and per-source fault tracking.',
      stats: [['7', 'career platforms'], ['2', 'adapter modes']],
      highlights: ['Built adapters for seven ATS and career platforms, including JavaScript-rendered sites.', 'Added per-source health tracking, request budgets, and queued retries.', 'Runs on a schedule with GitHub Actions and no dedicated server.'],
      stack: ['Python', 'Playwright', 'GitHub Actions', 'Telegram API'],
      case: {
        problem: 'Internship postings are spread across dozens of applicant-tracking systems and JavaScript-heavy careers pages. Checking them by hand is slow and easy to miss.',
        approach: ['Structured adapters read ATS APIs directly (Ashby, Lever, Greenhouse, Workday, SmartRecruiters and more); Playwright renders custom careers pages.', 'Sources are hunted concurrently, with a per-host politeness limit and a small request budget per run.', 'Every adapter fails loudly on bad data, so a dead source is told apart from one with no matches.'],
        result: ['Runs on a schedule on GitHub Actions with no server, keeping its state in the repository.', 'New matches arrive as Telegram alerts, and a source that fails three runs in a row raises a warning.']
      },
      link: { label: 'View repository', href: 'https://github.com/Shane12344321/hybrid-job-hunter' } },
    { id: 'noteforge', name: 'NoteForge', year: 2026, kind: 'AI-assisted banking QA', role: 'AI Intern, South Indian Bank', status: 'Internship project', art: 'pages',
      summary: 'Turns banking business requirements into structured, traceable test cases for QA workflows.',
      stats: [],
      highlights: ['Built the generation workflow with FastAPI, Pydantic, and LLM-based generation.', 'Validated test cases against digital banking flows covering identity verification, core banking, and real-time payments.'],
      stack: ['Python', 'FastAPI', 'Pydantic', 'LLMs'],
      demo: 'testcases',
      case: {
        problem: 'In banking QA, turning business and software requirement documents into standardized, traceable test cases is slow, manual work.',
        approach: ['A FastAPI and Pydantic backend reads the uploaded requirement documents (BRDs and SRSs).', 'An LLM service generates test scenarios and cases grounded in those documents.', 'People stay in the loop: generated cases are reviewed, appended as editable drafts and finished in the standard workbook.'],
        result: ['Validated against digital banking flows: identity verification (eKYC), core banking, and real-time payments over UPI, IMPS, NEFT and RTGS.']
      },
      link: { label: 'View repository', href: 'https://github.com/Shane12344321/NoteForge' } },
    { id: 'aspf', name: 'Adaptive Shortest-Path Framework', year: 2026, kind: 'Algorithm selection', role: 'Builder', status: 'Research project', art: 'ledger',
      summary: 'Selects among BFS, Dijkstra, and Dial algorithms at runtime using structural features of a graph.',
      stats: [['88%', 'held-out selection accuracy'], ['up to 73%', 'faster on sparse graphs']],
      highlights: ['Trained a Random Forest classifier to choose the fastest shortest-path algorithm.', 'Measured up to 73% faster execution than fixed Dijkstra on sparse graphs and 58% on uniform-weight graphs.'],
      stack: ['C++', 'Python', 'Scikit-learn', 'NetworkX'],
      demo: 'race',
      case: {
        problem: "No single shortest-path algorithm is fastest everywhere: BFS wins on unweighted graphs, Dial's buckets on small integer weights, array Dijkstra on dense graphs and heap Dijkstra elsewhere.",
        approach: ['A two-tier analyzer profiles the graph: an O(1) metadata check, then O(√E) edge sampling for weights and density.', 'A selector maps that profile to BFS, Dial, array Dijkstra or heap Dijkstra.', 'A benchmark harness times each solver with warm-up, reports medians with 95% bootstrap intervals, and checks that every solver agrees.'],
        result: ['88% held-out selection accuracy.', 'Up to 73% faster than always running Dijkstra on sparse graphs, and 58% faster on uniform-weight graphs.']
      },
      link: { label: 'View repository', href: 'https://github.com/Shane12344321/aspf' } },
    { id: 'chalk', name: 'CHALK', year: 2026, kind: 'Conversational whiteboard prototype', role: 'Builder', status: 'Open source prototype', art: 'waves',
      summary: 'An experimental voice-driven whiteboard that turns a conversation into structured, validated drawing instructions.',
      stats: [],
      highlights: ['Separates the voice conversation from generation of board instructions.', 'Validates drawing instructions before rendering them on the board.'],
      stack: ['Realtime voice', 'Structured generation', 'Web'],
      demo: 'chalkboard',
      case: {
        problem: 'A tutor that explains math and physics by talking while it draws, and stops the moment the student interrupts.',
        approach: ['Voice runs over the OpenAI Realtime API; lessons are generated as a validated stream of drawing steps.', 'A deterministic SVG whiteboard renders each accepted step, and later steps never move ink already on the board.', 'Speech and ink are synchronized, and an interruption stops both.'],
        result: ['On a fixed ten-topic rubric: 39 accepted steps with zero repairs, drops or retries.', 'First visible ink in under six seconds.'],
        limits: ['A localhost hackathon prototype, with no authentication, persistence or deployment hardening.']
      },
      link: { label: 'Explore CHALK', href: 'https://shanesarosh.xyz/chalk/' } }
  ],
  work: [
    { company: 'South Indian Bank', title: 'AI Intern', dates: 'May – Jun 2026', place: 'Kochi, India', team: 'AI',
      summary: 'Built NoteForge, an AI-assisted platform for turning banking requirements into traceable QA test cases.',
      points: ['Developed the requirements-to-test-case workflow with FastAPI, Pydantic, and LLM-based generation.', 'Validated against eKYC, core-banking integration, payment limits, and failure handling across UPI, IMPS, NEFT, and RTGS.'],
      stack: ['Python', 'FastAPI', 'Pydantic', 'LLMs'] }
  ],
  education: { school: 'Vellore Institute of Technology (VIT)', degree: 'B.Tech, Computer Science and Engineering', dates: 'Aug 2024 – May 2028',
    notes: ['Vellore, India', 'CGPA: 8.79/10 (as listed on my résumé)'] },
  skills: {
    Languages: { blurb: 'Languages listed on my résumé.', items: ['Python', 'C++', 'JavaScript', 'LaTeX'] },
    'ML & Interpretability': { blurb: 'Methods and libraries used in my projects.', items: ['JAX', 'Scikit-learn', 'Linear probing', 'NetworkX'] },
    'Tools & Infra': { blurb: 'Tools used across my research and engineering work.', items: ['FastAPI', 'Pydantic', 'Playwright', 'GitHub Actions', 'Git', 'WebSockets', 'Chrome Extensions', 'Telegram API'] }
  },
  learning: ['Mechanistic interpretability', 'Interactive learning tools', 'Reliable AI-assisted software'],
  /* Notes open as MacWrite documents; each is notes/<slug>.md, and also appears in the text version */
  notes: [
    { slug: 'chess-transformer-layers', title: 'What a chess transformer knows, layer by layer', date: 'Jun 2026',
      summary: 'Probing the 270M-parameter Searchless Chess model for eight concepts across its 17 layers.' }
  ],
  /* A GoatCounter site code (the "code" in code.goatcounter.com) turns on privacy-friendly analytics */
  analytics: '',
  /* The mug on the desk opens this. Update it whenever it goes stale. */
  now: { updated: 'September 2026', items: [
    ['Studying', 'B.Tech in Computer Science and Engineering at VIT, graduating May 2028'],
    ['Exploring', 'Mechanistic interpretability: what models represent, and where'],
    ['Building', 'This Macintosh, one desk accessory at a time']
  ] },
  contact: {
    email: 'shanesarosh@gmail.com',
    github: { label: 'github.com/Shane12344321', href: 'https://github.com/Shane12344321' },
    linkedin: { label: 'linkedin.com/in/shanesarosh', href: 'https://www.linkedin.com/in/shanesarosh' },
    availability: 'Open to conversations about AI research, software engineering, and interesting projects. Email me to get in touch.'
  },
  repos: [
    ['Hybrid Job Hunter', 'Career-page monitoring pipeline', 'https://github.com/Shane12344321/hybrid-job-hunter'],
    ['NoteForge', 'AI-assisted QA test-case generation', 'https://github.com/Shane12344321/NoteForge'],
    ['CHALK', 'Conversational whiteboard prototype', 'https://github.com/Shane12344321/chalk2']
  ]
};
