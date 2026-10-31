"use client";

import { Building2, UserRound } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { createContext, useContext, type ReactNode } from "react";
import { flushSync } from "react-dom";

import { onRadioKeyDown, radioTabIndex } from "@/components/radioGroup";

export type Audience = "me" | "team";
const AUDIENCES = ["me", "team"] as const satisfies readonly Audience[];

const AudienceContext = createContext<{ audience: Audience; set: (a: Audience) => void }>({
  audience: "me",
  set: () => undefined,
});

type ViewTransitionDoc = Document & {
  startViewTransition?: (update: () => void) => { ready: Promise<void> };
};

/**
 * Wraps the landing. The audience swaps the whole page: white and personal for individuals,
 * sage with deep forest-green blocks for organisations. Switching lands on the other view's
 * hero, which wipes down like a curtain (View Transitions, where supported).
 * The choice is mirrored in the URL (?for=teams) so it can be shared.
 */
export function AudienceRoot({ children }: { children: ReactNode }) {
  const params = useSearchParams();
  const audience: Audience = params.get("for") === "teams" ? "team" : "me";

  const set = (next: Audience) => {
    if (next === audience) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const doc = document as ViewTransitionDoc;
    // Land on the other audience's hero, wherever the visitor was on this page.
    const swap = () => {
      const url = new URL(window.location.href);
      if (next === "team") url.searchParams.set("for", "teams");
      else url.searchParams.delete("for");
      url.hash = "";
      // Next syncs native history changes with useSearchParams. No mount effect may
      // erase an incoming #features/#how or compete with client navigation/history.
      flushSync(() => window.history.replaceState(null, "", url.pathname + url.search));
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    };
    if (reduced || !doc.startViewTransition) {
      swap();
      return;
    }
    doc
      .startViewTransition(swap)
      .ready.then(() => {
        document.documentElement.animate(
          { clipPath: ["inset(0 0 100% 0)", "inset(0 0 0% 0)"] },
          { duration: 650, easing: "cubic-bezier(.65,0,.35,1)", pseudoElement: "::view-transition-new(root)" },
        );
      })
      .catch(() => undefined);
  };

  return (
    <AudienceContext.Provider value={{ audience, set }}>
      <div
        className="a-page a-audience"
        data-audience={audience}
        data-mode={audience === "team" ? "organisation" : "individual"}
      >
        {children}
      </div>
    </AudienceContext.Provider>
  );
}

/**
 * "Individual | Organisation" segmented control (partner design): two icon buttons; the chosen
 * one fills in. Labels show on wide screens; phones keep the icons.
 */
export function AudienceToggle() {
  const t = useTranslations("ui.landing");
  const { audience, set } = useContext(AudienceContext);
  const options = [
    { id: "me" as const, label: t("forMe"), Icon: UserRound },
    { id: "team" as const, label: t("forTeam"), Icon: Building2 },
  ];
  return (
    <div className="a-aud" role="radiogroup" aria-label={t("switchLabel")} data-audience={audience}>
      {options.map(({ id, label, Icon }) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={audience === id}
          tabIndex={radioTabIndex(audience === id)}
          title={label}
          onClick={() => set(id)}
          onKeyDown={(e) => onRadioKeyDown(e, AUDIENCES, audience, set)}
        >
          <Icon size={15} strokeWidth={1.8} aria-hidden />
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
}
