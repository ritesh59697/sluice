import { ArrowUpRight, Github } from "lucide-react";
import { site } from "./site";

export function Logo() {
  return (
    <a className="logo" href="/" aria-label={`${site.name} home`}>
      <span className="logo-mark" aria-hidden>
        <span />
        <span />
        <span />
      </span>
      {site.name}
    </a>
  );
}

/** Sticky top bar shared by the landing page and the demo screen. */
export function Nav({ links, cta }: { links: { href: string; label: string }[]; cta?: React.ReactNode }) {
  return (
    <nav className="nav" aria-label="Main">
      <div className="nav-inner">
        <Logo />
        {links.length > 0 && (
          <ul className="nav-links">
            {links.map((l) => (
              <li key={l.href}>
                <a href={l.href}>{l.label}</a>
              </li>
            ))}
          </ul>
        )}
        <div className="nav-side">
          <a className="btn btn-ghost btn-small nav-gh" href={site.repoUrl} target="_blank" rel="noreferrer">
            <Github aria-hidden />
            <span>GitHub</span>
            <ArrowUpRight aria-hidden className="nav-gh-arrow" />
          </a>
          {cta}
        </div>
      </div>
    </nav>
  );
}

/** Solid pill CTA with the arrow-in-a-circle. */
export function CtaLink({
  href,
  children,
  tone = "accent",
  size = "large",
}: {
  href: string;
  children: React.ReactNode;
  tone?: "accent" | "ink";
  size?: "small" | "large";
}) {
  return (
    <a className={`btn btn-cta btn-${tone === "accent" ? "primary" : "ink"}${size === "small" ? " btn-cta-sm" : ""}`} href={href}>
      {children}
      <span className="cta-arrow" aria-hidden>
        <ArrowUpRight />
      </span>
    </a>
  );
}
