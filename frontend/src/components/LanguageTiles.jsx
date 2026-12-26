import React from "react";
import { Link } from "react-router-dom";

// Each language's name in its own script, on its own colour: the way in to its playlists.
const LANGUAGES = [
  { to: "/hindi", script: "हिन्दी", label: "Hindi", tile: "bg-rani text-white" },
  { to: "/tamil", script: "தமிழ்", label: "Tamil", tile: "bg-marigold text-black" },
  { to: "/malayalam", script: "മലയാളം", label: "Malayalam", tile: "bg-peacock text-white" },
  { to: "/english", script: "English", label: "English", tile: "bg-indigo-night text-white" },
  { to: "/kpop", script: "케이팝", label: "K-Pop", tile: "bg-coral text-black" },
  { to: "/trending", script: "Trending", label: "What's popular now", tile: "bg-white text-black" },
];

export default function LanguageTiles({ compact = false }) {
  return (
    <ul className="grid grid-cols-2 md:grid-cols-3 gap-2 md:gap-3">
      {LANGUAGES.map((lang) => (
        <li key={lang.to}>
          <Link
            to={lang.to}
            className={`@container group relative flex flex-col justify-between overflow-hidden rounded-xl p-4 md:p-5 ${compact ? "h-28 md:h-32" : "h-32 md:h-44"} ${lang.tile} outline-none focus-visible:ring-4 focus-visible:ring-white/70`}
          >
            <span className="text-sm font-semibold opacity-80">{lang.label}</span>
            <span
              lang={lang.label === "Hindi" ? "hi" : undefined}
              className="font-display text-[clamp(1.6rem,17cqi,4rem)] leading-none whitespace-nowrap transition-transform duration-300 group-hover:-translate-y-1 motion-reduce:transition-none"
            >
              {lang.script}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
