"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import { useLocale } from "./LocaleProvider";

export interface NavItem {
  href: string;
  label: string;
  current: boolean;
}

/** Menu button and panel shown below 900px: the four links, Sign in (if enabled) and the main action. */
export function MobileNav({
  links,
  signIn,
  cta,
}: {
  links: NavItem[];
  signIn: { href: string; label: string } | null;
  cta: { href: string; label: string };
}) {
  const { t } = useLocale();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [openedAt, setOpenedAt] = useState(pathname);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Close on navigation (render-time reset instead of an effect).
  if (open && openedAt !== pathname) setOpen(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!panelRef.current?.contains(target) && !buttonRef.current?.contains(target)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="menu-btn"
        id="nav-menu-btn"
        aria-expanded={open}
        aria-controls="mobile-nav"
        aria-label={open ? t.nav.closeMenu : t.nav.menu}
        onClick={() => {
          setOpenedAt(pathname);
          setOpen((v) => !v);
        }}
      >
        {open ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
      </button>
      {open && (
        <div className="mobile-nav" id="mobile-nav" ref={panelRef}>
          <nav className="mobile-nav-links" aria-label={t.nav.menu}>
            {links.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={item.current ? "page" : undefined}
                onClick={() => setOpen(false)}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="mobile-nav-actions">
            {signIn && (
              <Link href={signIn.href} className="btn btn-secondary btn-block" onClick={() => setOpen(false)}>
                {signIn.label}
              </Link>
            )}
            <Link href={cta.href} className="btn btn-primary btn-block" onClick={() => setOpen(false)}>
              {cta.label}
            </Link>
          </div>
        </div>
      )}
    </>
  );
}
