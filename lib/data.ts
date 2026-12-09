export type Project = {
  name: string;
  kind: string;
  description: string;
  tags: string[];
  url: string;
  accent: string;
  surface: string;
  image?: string;
};

export const projects: Project[] = [
  {
    name: "CineOrbit",
    kind: "Movie discovery platform",
    description:
      "A legal way to discover movies, anime and dramas — live TMDB data, trailers, and links to the official platforms where each title actually streams. No piracy, just a clean way to decide what to watch tonight.",
    tags: ["Next.js", "TMDB API", "Tailwind"],
    url: "https://cineorbit1.vercel.app/",
    accent: "#c9973f",
    surface: "#17130d",
  },
  {
    name: "FreshHire",
    kind: "Fresher-only job board",
    description:
      "A job board built only for freshers: real entry-level roles pulled from live sources, saved jobs, email alerts, employer posting with approval, and one-click Easy Apply.",
    tags: ["Next.js", "Supabase", "PostgreSQL"],
    url: "https://freshhirehub.vercel.app/",
    accent: "#2f7d5c",
    surface: "#f4f1ea",
    image: "/freshhire.webp",
  },
  {
    name: "Wavvy",
    kind: "Music streaming site",
    description:
      "Search and play music in the browser, like and follow artists, build playlists, and download uploaded songs for offline listening with background playback.",
    tags: ["Next.js", "Custom backend"],
    url: "https://wavvyplay.vercel.app/",
    accent: "#b4552d",
    surface: "#1c1410",
  },
  {
    name: "Falcon Warriors",
    kind: "eFootball tournament platform",
    description:
      "Tournament home for an eFootball community — players, fixtures, results and standings kept in one place so every match night runs itself.",
    tags: ["Next.js", "Supabase"],
    url: "https://falcon-warriors.vercel.app/",
    accent: "#7a4a21",
    surface: "#141a12",
  },
];

export const extraProjects: Project[] = [
  {
    name: "Fourier",
    kind: "Audio enhancer",
    description: "A small tool for cleaning up and enhancing audio in the browser.",
    tags: ["React", "Web Audio"],
    url: "https://github.com/Aiman03-del",
    accent: "#8a6d3b",
    surface: "#191612",
  },
  {
    name: "This portfolio",
    kind: "3D interactive web",
    description:
      "The site you are looking at — a scroll-driven 3D journey built with Three.js and GSAP.",
    tags: ["Three.js", "GSAP", "Next.js"],
    url: "https://aiman-uddin.vercel.app/",
    accent: "#c96f2e",
    surface: "#1a120c",
  },
];

export const favourites = [
  { title: "Breaking Bad", hue: "#3d5a3a", poster: "/posters/breaking-bad.webp" },
  { title: "Money Heist", hue: "#7a2e2e", poster: "/posters/money-heist.webp" },
  { title: "Game of Thrones", hue: "#3a4149", poster: "/posters/game-of-thrones.webp" },
  { title: "Peaky Blinders", hue: "#4a3b2c", poster: "/posters/peaky-blinders.webp" },
  { title: "The Office", hue: "#8a7a4a", poster: "/posters/the-office.webp" },
  { title: "Dark", hue: "#2c3436", poster: "/posters/dark.webp" },
  { title: "Interstellar", hue: "#31435c", poster: "/posters/interstellar.webp" },
  { title: "Your Name", hue: "#7a5a72", poster: "/posters/your-name.webp" },
  { title: "A Silent Voice", hue: "#5a7a72", poster: "/posters/a-silent-voice.webp" },
  { title: "Queen of Tears", hue: "#8a5a5e", poster: "/posters/queen-of-tears.webp" },
];

export type StarEntry = { name: string; title: string; x: number; y: number; size: number };

export const seedStars: StarEntry[] = [
  { name: "Rahim", title: "Interstellar", x: 12, y: 22, size: 5 },
  { name: "Tanvir", title: "Breaking Bad", x: 24, y: 14, size: 4 },
  { name: "Nusrat", title: "Your Name", x: 36, y: 28, size: 6 },
  { name: "Arif", title: "Dark", x: 48, y: 16, size: 4 },
  { name: "Sharmin", title: "Queen of Tears", x: 58, y: 30, size: 5 },
  { name: "Hasan", title: "Peaky Blinders", x: 68, y: 18, size: 4 },
  { name: "Priya", title: "A Silent Voice", x: 78, y: 26, size: 6 },
  { name: "Kamal", title: "Money Heist", x: 86, y: 14, size: 4 },
  { name: "Farhana", title: "The Office", x: 18, y: 40, size: 4 },
  { name: "Imran", title: "Game of Thrones", x: 44, y: 42, size: 5 },
  { name: "Sabbir", title: "Spirited Away", x: 64, y: 44, size: 4 },
  { name: "Mitu", title: "Coco", x: 82, y: 42, size: 5 },
];

export const links = {
  email: "ausiaam83@gmail.com",
  github: "https://github.com/Aiman03-del",
  linkedin: "https://www.linkedin.com/in/aiman-uddin-721011204",
  fiverr: "https://www.fiverr.com/aimanuddin",
};
