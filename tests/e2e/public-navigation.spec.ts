import { expect, test, type Page } from "@playwright/test";

async function navigate(page: Page, path: string) {
  const header = page.locator(".a-site-head");
  const menu = header.locator(".a-burger");
  if (await menu.isVisible()) await menu.click();
  await header.locator(`nav:visible a[href="${path}"]`).click();
}

async function expectSection(page: Page, audience: "me" | "team", section: "features" | "how") {
  await expect(page.locator(".a-audience")).toHaveAttribute("data-audience", audience);
  await expect(page).toHaveURL(new RegExp(`#${section}$`));
  await expect.poll(async () => {
    const bounds = await page.locator(`#${section}`).boundingBox();
    const header = await page.locator(".a-site-head").boundingBox();
    return Boolean(bounds && header && bounds.y >= header.height && bounds.y < 130);
  }).toBe(true);
  await expect(page.locator(`#${section} .a-for-${audience}`).first()).toBeVisible();
}

for (const audience of ["me", "team"] as const) {
  test(`${audience}: navbar section links keep the audience through every information page`, async ({ page }) => {
    const query = audience === "team" ? "?for=teams" : "";
    await page.goto(`/${query}`);
    await page.evaluate(() => { document.documentElement.dataset.navigationTest = "client"; });
    for (const section of ["features", "how"] as const) {
      await navigate(page, `/${query}#${section}`);
      await expectSection(page, audience, section);
    }
    for (const route of ["/faq", "/about", "/impact"]) {
      for (const section of ["features", "how"] as const) {
        await navigate(page, `${route}${query}`);
        await expect(page).toHaveURL(`${route}${query}`);
        await expect(page.locator("main")).toHaveCSS("animation-name", "a-page-in");
        await navigate(page, `/${query}#${section}`);
        await expectSection(page, audience, section);
      }
    }
    // All of these links use the router; the document itself stays mounted.
    await expect(page.locator("html")).toHaveAttribute("data-navigation-test", "client");
  });
}

test("audience changes, deep links, history and explicit footer choices stay in sync", async ({ page }) => {
  await page.goto("/?for=teams#how");
  await expectSection(page, "team", "how");
  await page.getByRole("radio", { name: "For me", exact: true }).click();
  await expect(page.locator(".a-audience")).toHaveAttribute("data-audience", "me");
  await expect(page).toHaveURL("/");
  await navigate(page, "/#features");
  await expectSection(page, "me", "features");
  await page.getByRole("radio", { name: "For my team", exact: true }).click();
  await expect(page.locator(".a-audience")).toHaveAttribute("data-audience", "team");
  await navigate(page, "/faq?for=teams");
  await page.goBack();
  await expect(page.locator(".a-audience")).toHaveAttribute("data-audience", "team");
  await page.goForward();
  await expect(page).toHaveURL("/faq?for=teams");
  await page.locator('.a-site-foot a[href="/?for=me"]').click();
  await expect(page.locator(".a-audience")).toHaveAttribute("data-audience", "me");
  await page.locator('.a-site-foot a[href="/?for=teams"]').click();
  await expect(page.locator(".a-audience")).toHaveAttribute("data-audience", "team");
  await page.locator('.a-site-foot a[href="/?for=me#start"]').click();
  await expect(page.locator(".a-audience")).toHaveAttribute("data-audience", "me");
  await expect(page.locator("#start")).toBeInViewport();
});

test("public page transitions respect reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/?for=teams");
  for (const route of ["/faq", "/about", "/impact"]) {
    await navigate(page, `${route}?for=teams`);
    await expect(page.locator("main")).toHaveCSS("animation-name", "none");
  }
  await navigate(page, "/?for=teams#features");
  await expectSection(page, "team", "features");
});
