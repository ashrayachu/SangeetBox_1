import React from "react";
import { Link } from "react-router-dom";

// A quiet line at the end of each page: where else to go, and whose site this is.
const LINKS = [
  { to: "/", label: "Home" },
  { to: "/search", label: "Search" },
  { to: "/recent", label: "Recently played" },
  { to: "/account", label: "Account" },
];

function Footer() {
  return (
    <footer className="px-5 md:px-8 pt-16 pb-8 text-sm text-neutral-500 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2">
        {LINKS.map((link) => (
          <Link key={link.to} to={link.to} className="hover:text-white hover:underline underline-offset-4">
            {link.label}
          </Link>
        ))}
      </nav>
      <p>© {new Date().getFullYear()} SangeethBox</p>
    </footer>
  );
}

export default Footer;
