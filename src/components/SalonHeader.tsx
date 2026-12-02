"use client";

import { LanguageMenu } from "./LanguageMenu";

/**
 * The salon's own header on the pet-owner intake: its name and place, and the language menu.
 * Still the single demo salon (hardcoded) until salon accounts carry their own details.
 */
export function SalonHeader() {
  return (
    <header className="site-header salon-header">
      <div className="container-narrow site-header-inner">
        <div className="brand-mark">
          <span className="brand-emblem" aria-hidden="true">
            K
          </span>
          <div>
            <div className="salon-name">Kumo Pet Atelier</div>
            <div className="salon-place">Cambie Village, Vancouver</div>
          </div>
        </div>
        <LanguageMenu mode="buttons" />
      </div>
    </header>
  );
}
