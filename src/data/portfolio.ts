export type ProjectId = 'event-finder' | 'tranquility-base' | 'scarlet-exchange';

export type Link = {
  label: string;
  href: string;
};

export type Project = {
  id: ProjectId;
  title: string;
  summary: string;
  links: Link[];
};

export type Experience = {
  id: string;
  area: string;
  organization: string;
  dates: string;
  details: string[];
};

export type PortfolioData = {
  name: string;
  affiliation: string;
  intro: string;
  email: string;
  contactLinks: Link[];
  worldIntro: Record<'town' | 'observatory' | 'house', { eyebrow: string; title?: string; description: string }>;
  projects: Project[];
  experience: Experience[];
  personalPanels: Record<'training-grounds' | 'music' | 'games', { title: string; paragraphs: string[] }>;
  resumeHref: string | null;
};

// Project summaries describe the linked repositories, without personal contribution claims.
export const portfolio: PortfolioData = {
  name: 'Tanish Banota',
  affiliation: 'Rutgers University',
  intro: 'I build software projects and contribute to research, teaching, and student events at Rutgers University. Explore selected work and experience below.',
  email: 'banotatanish@gmail.com',
  personalPanels: {
    music: { title: 'Music & Cello', paragraphs: ['More about my time playing cello and the music I love is coming soon.'] },
    games: { title: 'Games', paragraphs: ['Favorite games and what I’m currently playing are coming soon.'] },
    'training-grounds': {
      title: 'Training Grounds',
      paragraphs: [
        'I’m a huge fan of exercise. I started taekwondo when I was around 10 and did it for about eight years, right up until I left for college. Around that time, I started getting into weightlifting, and getting a good workout in has become a great way to relieve stress.',
        'I’m still proud that my first-ever bench press was 100 pounds. I try to train three times a week, and I enjoy it most with a friend (although our efficiency drops like crazy lmao).',
      ],
    },
  },
  contactLinks: [
    { label: 'GitHub', href: 'https://github.com/tanish-banota' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/tbanota/' },
  ],
  worldIntro: {
    town: {
      eyebrow: 'Town walk',
      description: 'Walk with WASD or arrow keys. Press E when an interaction prompt appears. Enter the purple-roofed house for music, games, and experience.',
    },
    observatory: {
      eyebrow: 'Observatory',
      title: 'Look to the Moon.',
      description: 'Press E at the telescope to see Tranquility Base, or at the doorway to return to town.',
    },
    house: {
      eyebrow: 'Inside the house',
      description: 'Explore the cello, gaming desk, and experience journal. Press E near a display, or at the marked doorway to return to town.',
    },
  },
  projects: [
    {
      id: 'tranquility-base',
      title: 'Tranquility Base',
      summary: 'A lunar south-pole landing-site explorer with NASA terrain and ephemeris data, interactive 3D views, and a fast search across 5,000 candidate sites. Gemini turns natural-language mission requirements into constraints and explains the results.',
      links: [
        { label: 'Live demo', href: 'https://tranquility-base.rohansh2017.workers.dev' },
        { label: 'GitHub', href: 'https://github.com/rohansh2017/Space-Apps-2026' },
      ],
    },
    {
      id: 'scarlet-exchange',
      title: 'Scarlet Exchange',
      summary: 'A campus prediction market for virtual YES/NO shares on Rutgers bus and sports outcomes, with LMSR pricing, live charts, and automated bus-market settlement.',
      links: [{ label: 'GitHub', href: 'https://github.com/Nirmit651/HackRU2026' }],
    },
    {
      id: 'event-finder',
      title: 'Event Finder',
      summary: 'A Rutgers campus event discovery app with a searchable, tag-filtered event feed and event pages.',
      links: [{ label: 'GitHub', href: 'https://github.com/tanish-banota/RTSWEPROJECT' }],
    },
  ],
  experience: [
    {
      id: 'teaching',
      area: 'Teaching Assistant',
      organization: 'Rutgers University · CS111 & CS112',
      dates: 'Aug 2026 – Present',
      details: [
        'Supported CS111 and CS112 instruction (around 800 students per course), assisting with debugging, programming concepts, and assignments while emphasizing computational thinking and problem solving.',
        'Created and refactored student coding assignments to reinforce core programming concepts and effective problem-solving strategies.',
        'Provided technical guidance by explaining programming concepts and adapting instruction to students with varied experience and learning needs.',
      ],
    },
    {
      id: 'usacs',
      area: 'Education Chair',
      organization: 'Undergraduate Student Alliance of Computer Scientists (USACS)',
      dates: 'Jul 2026 – Present',
      details: [
        'Increased attendance at USACS education events by 40% through targeted event planning, student outreach, and content aligned with student interests and educational needs.',
        'Planned educational and career-development events focused on technical skills, internship preparation, and professional development for computer science students.',
        'Organized student-focused events and built relationships with USACS alumni and industry professionals to provide mentorship, career guidance, and internship preparation opportunities.',
      ],
    },
    {
      id: 'research',
      area: 'Research Assistant',
      organization: 'Rutgers University',
      dates: 'Mar 2026 – Aug 2026',
      details: [
        'Investigated student perceptions of predictive-model-based interventions designed to identify and support at-risk students in introductory computer science courses.',
        'Analyzed CS1 interview data on help-seeking, emotional responses, and instructor outreach; coded transcripts in NVivo 14 using hybrid deductive–inductive thematic analysis.',
        'Refined coding schemes, identified recurring themes, reconciled coding differences, and achieved inter-rater agreement of κ ≥ 0.85.',
      ],
    },
  ],
  resumeHref: __RESUME_AVAILABLE__ ? `${import.meta.env.BASE_URL}resume.pdf` : null,
};
