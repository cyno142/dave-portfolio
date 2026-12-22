import { useState } from 'react';
import { Menu, X } from 'lucide-react';

interface HeaderProps {
  displayName: string;
  isAdmin: boolean;
  onAddWork: () => void;
}

const PUBLIC_NAV_LINKS = [
  { href: '#works', label: 'Works' },
  { href: '#showreel', label: 'Showreel' },
  { href: '#about', label: 'About' },
];

const ADMIN_NAV_LINKS = [
  { href: '#works', label: 'Works' },
  { href: '#showreel', label: 'Showreel' },
  { href: '#about', label: 'About' },
  { href: '#contact', label: 'Contact' },
];

export function Header({ displayName, isAdmin, onAddWork }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const navLinks = isAdmin ? ADMIN_NAV_LINKS : PUBLIC_NAV_LINKS;

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-xs border-b-2 border-[#0a0a0a]">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single brand wordmark */}
        <a
          href="#top"
          className="font-sketch text-3xl font-bold tracking-tight text-[#0a0a0a] whitespace-nowrap shrink-0 hover:opacity-75 transition-opacity"
        >
          {displayName}
        </a>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-8 text-lg text-[#262626]"
        >
          {navLinks.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="whitespace-nowrap shrink-0 hover:text-[#0a0a0a] hover:underline decoration-2 underline-offset-4 transition-colors"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Single action — Add Work strictly visible only to verified owner */}
        <div className="flex items-center gap-3 shrink-0">
          {isAdmin ? (
            <button
              type="button"
              onClick={onAddWork}
              className="sketch-btn-primary px-4 py-2 text-base whitespace-nowrap shrink-0 cursor-pointer"
            >
              Add Work
            </button>
          ) : (
            <a
              href="#contact"
              className="sketch-btn-primary px-4 py-2 text-base whitespace-nowrap shrink-0"
            >
              Contact
            </a>
          )}

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
            className="md:hidden w-10 h-10 border-2 border-[#0a0a0a] bg-white text-[#0a0a0a] flex items-center justify-center shrink-0 cursor-pointer"
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden bg-white border-t-2 border-[#0a0a0a] px-5 py-4 flex flex-col gap-3"
        >
          {ADMIN_NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => setMenuOpen(false)}
              className="text-lg py-1.5 text-[#0a0a0a] border-b border-[#e5e5e5] last:border-b-0"
            >
              {item.label}
            </a>
          ))}
        </nav>
      )}
    </header>
  );
}
