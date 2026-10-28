// Patienten für das Tierarzt-Spiel (viewBox 0 0 800 600).
import type { Animal } from "./types";

export const ANIMALS: Animal[] = [
  {
    id: "hund",
    name: "Der Hund",
    svg: `<g fill="none" stroke="#222" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="400" cy="190" rx="130" ry="115"/><path d="M432.6 301.3 A175 133 0 1 1 367.4 301.3"/><path d="M295 538.4 L295 445 Q295 407 347.5 407 Q400 407 400 445 L400 565"/><path d="M400 445 Q400 407 452.5 407 Q505 407 505 445 L505 538.4"/><path d="M330 553.9 l0 -22" stroke-width="6"/><path d="M365 562.3 l0 -22" stroke-width="6"/><path d="M435 562.3 l0 -22" stroke-width="6"/><path d="M470 553.9 l0 -22" stroke-width="6"/><path d="M300.4 116.1 C200 70 140 250 195 305 C235 345 280 300 274.4 219.8"/><path d="M499.6 116.1 C600 70 660 250 605 305 C565 345 520 300 525.6 219.8"/><ellipse cx="348" cy="168" rx="14" ry="18" fill="#222"/><ellipse cx="452" cy="168" rx="14" ry="18" fill="#222"/><ellipse cx="400" cy="240" rx="66" ry="46"/><ellipse cx="400" cy="218" rx="22" ry="14" fill="#222"/><path d="M400 230 L400 250 M368 252 Q384 272 400 250 Q416 272 432 252"/></g>`,
    mouth: { x: 400, y: 260 },
    wounds: [
      { x: 225, y: 230, r: 36 },
      { x: 400, y: 360, r: 36 },
      { x: 452, y: 465, r: 36 },
    ],
    food: ["🦴", "🥩", "🥕"],
  },
  {
    id: "katze",
    name: "Die Katze",
    svg: `<g fill="none" stroke="#222" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="400" cy="200" rx="130" ry="112"/><path d="M435.2 307.8 A170 130 0 1 1 364.8 307.8"/><path d="M300 540.1 L300 450 Q300 412 350 412 Q400 412 400 450 L400 565"/><path d="M400 450 Q400 412 450 412 Q500 412 500 450 L500 540.1"/><path d="M333.3 554.6 l0 -22" stroke-width="6"/><path d="M366.7 562.5 l0 -22" stroke-width="6"/><path d="M433.3 562.5 l0 -22" stroke-width="6"/><path d="M466.7 554.6 l0 -22" stroke-width="6"/><path d="M277.8 161.7 L285 45 L351.3 96.2"/><path d="M522.2 161.7 L515 45 L448.7 96.2"/><ellipse cx="350" cy="185" rx="14" ry="20" fill="#222"/><ellipse cx="450" cy="185" rx="14" ry="20" fill="#222"/><polygon points="386,228 414,228 400,244" fill="#222"/><path d="M400 244 Q392 262 374 258 M400 244 Q408 262 426 258" stroke-width="6"/><path d="M345 236 L292 226 M345 250 L295 258 M455 236 L508 226 M455 250 L505 258" stroke-width="6"/></g>`,
    mouth: { x: 400, y: 255 },
    wounds: [
      { x: 400, y: 138, r: 34 },
      { x: 400, y: 366, r: 36 },
      { x: 350, y: 466, r: 35 },
    ],
    food: ["🐟", "🥛", "🧀"],
  },
  {
    id: "hase",
    name: "Der Hase",
    svg: `<g fill="none" stroke="#222" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="400" cy="255" rx="125" ry="100"/><path d="M463.6 341.1 A165 118 0 1 1 336.4 341.1"/><path d="M300 543.9 L300 492 Q300 454 350 454 Q400 454 400 492 L400 568"/><path d="M400 492 Q400 454 450 454 Q500 454 500 492 L500 543.9"/><path d="M333.3 557.9 l0 -22" stroke-width="6"/><path d="M366.7 565.6 l0 -22" stroke-width="6"/><path d="M433.3 565.6 l0 -22" stroke-width="6"/><path d="M466.7 557.9 l0 -22" stroke-width="6"/><path d="M304.2 190.7 C215 120 200 30 270 32 C340 34 385 110 378.3 156.5"/><path d="M495.8 190.7 C585 120 600 30 530 32 C460 34 415 110 421.7 156.5"/><ellipse cx="350" cy="240" rx="14" ry="19" fill="#222"/><ellipse cx="450" cy="240" rx="14" ry="19" fill="#222"/><ellipse cx="400" cy="278" rx="15" ry="11" fill="#222"/><path d="M400 288 L400 298 M375 296 Q388 310 400 298 Q412 310 425 296" stroke-width="6"/><path d="M386 304 L386 328 L414 328 L414 304 M400 304 L400 328" stroke-width="6"/><path d="M345 282 L295 272 M345 296 L298 304 M455 282 L505 272 M455 296 L502 304" stroke-width="6"/></g>`,
    mouth: { x: 400, y: 305 },
    wounds: [
      { x: 305, y: 113, r: 38 },
      { x: 400, y: 400, r: 34 },
      { x: 447, y: 502, r: 32 },
    ],
    food: ["🥕", "🥬", "🍎"],
  },
  {
    id: "baer",
    name: "Der Bär",
    svg: `<g fill="none" stroke="#222" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="400" cy="205" rx="140" ry="118"/><path d="M439.2 318.3 A172 125 0 0 1 548.8 502.7"/><path d="M449 559.8 A172 125 0 0 1 351 559.8"/><path d="M251.2 502.7 A172 125 0 0 1 360.8 318.3"/><ellipse cx="300" cy="532" rx="68" ry="42"/><ellipse cx="500" cy="532" rx="68" ry="42"/><ellipse cx="300" cy="538" rx="24" ry="18" stroke-width="6"/><circle cx="270" cy="515.5" r="6" fill="#222"/><circle cx="300" cy="508" r="6" fill="#222"/><circle cx="330" cy="515.5" r="6" fill="#222"/><ellipse cx="500" cy="538" rx="24" ry="18" stroke-width="6"/><circle cx="470" cy="515.5" r="6" fill="#222"/><circle cx="500" cy="508" r="6" fill="#222"/><circle cx="530" cy="515.5" r="6" fill="#222"/><path d="M270.3 160.7 A52 52 0 1 1 333.3 101.3"/><path d="M529.7 160.7 A52 52 0 1 0 466.7 101.3"/><ellipse cx="400" cy="415" rx="80" ry="72"/><ellipse cx="345" cy="190" rx="14" ry="18" fill="#222"/><ellipse cx="455" cy="190" rx="14" ry="18" fill="#222"/><ellipse cx="400" cy="258" rx="72" ry="52"/><ellipse cx="400" cy="238" rx="24" ry="15" fill="#222"/><path d="M400 252 L400 272 M370 274 Q385 292 400 272 Q415 292 430 274"/></g>`,
    mouth: { x: 400, y: 280 },
    wounds: [
      { x: 400, y: 142, r: 36 },
      { x: 400, y: 415, r: 44 },
      { x: 277, y: 443, r: 34 },
    ],
    food: ["🍯", "🫐", "🐟"],
  },
];
