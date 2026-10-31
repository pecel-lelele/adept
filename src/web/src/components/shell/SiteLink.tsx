"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { ComponentProps } from "react";

/** Carry the public audience through information pages and back to landing sections. */
export function SiteLink({ href, ...props }: Omit<ComponentProps<typeof Link>, "href"> & { href: string }) {
  const params = useSearchParams();
  const target = new URL(href, "https://adept.invalid");
  if (params.get("for") === "teams" && !target.searchParams.has("for")) {
    target.searchParams.set("for", "teams");
  }
  return <Link {...props} href={target.pathname + target.search + target.hash} />;
}
