import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { pickOrg } from "@/lib/auth/workspaces";
import { getAccount } from "@/lib/auth/account";

import { LocaleSwitcher } from "../LocaleSwitcher";
import { BrandLogo } from "./Brand";
import { SiteMenu } from "./SiteMenu";
import { SiteLink } from "./SiteLink";

/**
 * Public header (partner design), pinned while scrolling: logo, section links, the audience
 * switch (landing only) and language pill, then sign-in and a green "Create account".
 * Signed-in visitors get a workspace link and an explicit sign-out so the demo can return to auth.
 */
export async function SiteHeader({
  signup,
  audienceSwitch,
}: {
  signup?: ReactNode;
  audienceSwitch?: ReactNode;
}) {
  const t = await getTranslations("ui");
  const impact = await getTranslations("impact");
  const account = await getAccount();
  const member = account ? await pickOrg(["member", "manager", "advisor"]) : null;
  const home = account ? member?.chosen ? (member.chosen.role === "member" ? "/work" : "/org") : account.kind === "org_admin" ? "/org" : "/app" : null;
  const links = (
    <>
      <SiteLink href="/#features">{t("landing.navFeatures")}</SiteLink>
      <SiteLink href="/#how">{t("landing.navHow")}</SiteLink>
      <SiteLink href="/faq">{t("landing.navFaq")}</SiteLink>
      <SiteLink href="/about">{t("landing.navAbout")}</SiteLink>
      <SiteLink href="/impact">{impact("footerLink")}</SiteLink>
    </>
  );
  const homeLink = home ? (
    <Link className="a-btn is-small" href={home}>
      {t("nav.home")} <ArrowUpRight size={15} aria-hidden />
    </Link>
  ) : null;
  return (
    <header className="a-site-head">
      <div className="a-wrap a-site-head-in">
        <BrandLogo href="/" label={t("shell.brandHome")} publicSite />
        <nav className="a-site-nav" aria-label={t("landing.navHow")}>
          {links}
        </nav>
        <div className="a-site-actions">
          {audienceSwitch ?? null}
          <span className="a-site-wide">
            <LocaleSwitcher />
          </span>
          {homeLink ? (
            <>
              {homeLink}
              <span className="a-site-wide a-site-auth">
                <form action="/auth/logout?next=/auth/login" method="post">
                  <button className="a-site-login" type="submit">{t("nav.signOut")}</button>
                </form>
              </span>
            </>
          ) : (
            <span className="a-site-wide a-site-auth">
              <Link className="a-site-login" href="/auth/login">
                {t("auth.signIn")}
              </Link>
              {signup ?? (
                <Link className="a-btn is-small" href="/auth/signup">
                  {t("auth.signUp")} <ArrowUpRight size={15} aria-hidden />
                </Link>
              )}
            </span>
          )}
          <SiteMenu>
            <nav className="a-menu-links" aria-label={t("landing.navHow")}>
              {links}
            </nav>
            <LocaleSwitcher />
            <div className="a-menu-auth">
              {homeLink ? (
                <>
                  {homeLink}
                  <form action="/auth/logout?next=/auth/login" method="post">
                    <button className="a-btn is-ghost is-block" type="submit">{t("nav.signOut")}</button>
                  </form>
                </>
              ) : (
                <>
                  <Link className="a-btn is-ghost is-block" href="/auth/login">
                    {t("auth.signIn")}
                  </Link>
                  {signup ?? (
                    <Link className="a-btn is-block" href="/auth/signup">
                      {t("auth.signUp")}
                    </Link>
                  )}
                </>
              )}
            </div>
          </SiteMenu>
        </div>
      </div>
    </header>
  );
}

/** Public footer (partner design): tagline, three link columns, legal line, a large closing word. */
export async function SiteFooter({ note }: { note?: ReactNode }) {
  const t = await getTranslations("ui.landing");
  const tn = await getTranslations("ui.nav");
  const tu = await getTranslations("ui");
  const privacy = await getTranslations("privacy");
  const pages = await getTranslations("publicPages");
  const impact = await getTranslations("impact");
  const account = await getAccount();
  return (
    <footer className="a-site-foot">
      <div className="a-wrap">
        <div className="a-site-foot-top">
          <div>
            <BrandLogo href="/" label={tu("shell.brandHome")} publicSite />
            <p>{t("footTag")}</p>
          </div>
          <div>
            <b>{t("footPlatform")}</b>
            <SiteLink href="/?for=me">{t("footForMe")}</SiteLink>
            <SiteLink href="/?for=teams">{t("footForTeam")}</SiteLink>
            <SiteLink href="/#how">{t("navHow")}</SiteLink>
          </div>
          <div>
            <b>{t("footExplore")}</b>
            <SiteLink href="/?for=me#start">{t("ctaUpload")}</SiteLink>
            <Link href={account?.kind === "org_admin" ? "/org/radar" : "/app/radar"}>{tn("radar")}</Link>
            <SiteLink href="/faq">{t("navFaq")}</SiteLink>
          </div>
          <div>
            <b>{t("footTrust")}</b>
            <SiteLink href="/about">
              {t("footMethods")} <ArrowUpRight size={13} aria-hidden />
            </SiteLink>
            <span>{t("footHuman")}</span>
            <SiteLink href="/impact">{impact("footerLink")}</SiteLink>
            <SiteLink href="/privacy">{privacy("footerLink")}</SiteLink>
            <SiteLink href="/terms">{pages("terms")}</SiteLink>
            <span>{t("footPlace")}</span>
          </div>
        </div>
        <div className="a-site-foot-bottom">
          <span>{t("footCopy")}</span>
          {note ?? null}
        </div>
        <div className="a-site-foot-word" aria-hidden>
          {t("footWord")}
        </div>
      </div>
    </footer>
  );
}
