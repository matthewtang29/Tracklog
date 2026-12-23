import { expect, test, type Browser, type Page } from "@playwright/test";

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

/** A separate visitor. Searching "x" finds six songs from the album "x". */
async function visitor(browser: Browser, width = 1280): Promise<Page> {
  const context = await browser.newContext({ viewport: { width, height: 860 } });
  await context.route("https://itunes.apple.com/**", (route) => {
    const term = new URL(route.request().url()).searchParams.get("term")!;
    return route.fulfill({ headers: { "access-control-allow-origin": "*" }, json: { results: Array.from({ length: 6 }, (_, i) => ({
      trackId: term.charCodeAt(0) * 100 + i, trackName: `${term} ${i}`, artistName: `${term} band`, collectionName: term, artworkUrl100: "https://is1-ssl.mzstatic.com/a/100x100bb.jpg" })) } });
  });
  await context.route("https://*.mzstatic.com/**", (route) => route.fulfill({ contentType: "image/png", body: PNG }));
  const page = await context.newPage();
  page.on("pageerror", (e) => { throw e; });
  return page;
}
async function pick(page: Page, term: string) {
  await page.getByLabel("Search for songs you love").fill(term);
  const results = page.getByRole("list", { name: "Search results" });
  await expect(results.getByText(`${term} 0`)).toBeVisible();
  for (const button of await results.getByRole("button").all()) await button.click();
}
const noSideScroll = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

test("two friends on different apps blend, join the pond, and delete it", async ({ browser }) => {
  const ana = await visitor(browser);
  await ana.goto("/");
  await ana.getByRole("link", { name: "Start a blend" }).click();
  await expect(ana.getByRole("button", { name: "Next: your duck" })).toBeDisabled();
  await ana.getByText("Apple Music", { exact: true }).click();
  await pick(ana, "meadow");
  await ana.getByRole("button", { name: "Next: your duck" }).click();
  await ana.getByLabel("Name", { exact: true }).fill("Ana");
  await ana.getByText("Headphones").click();
  await ana.getByRole("button", { name: "Get my link" }).click();
  const link = await ana.getByLabel("Your link").inputValue();

  const ben = await visitor(browser, 375);
  await ben.goto(link);
  await expect(ben.getByRole("heading", { name: "Ana wants to blend" })).toBeVisible();
  await ben.getByText("Spotify", { exact: true }).click();
  await pick(ben, "tunnel");
  await noSideScroll(ben);
  await ben.getByRole("button", { name: "Next: your duck" }).click();
  await ben.getByLabel("Name", { exact: true }).fill("Ben");
  await noSideScroll(ben);
  await ben.getByRole("button", { name: "Blend our music" }).click();
  // Nothing in common: he keeps his songs, adds more, and tries again.
  await expect(ben.getByRole("alert")).toContainText("No artists in common");
  await pick(ben, "meadow");
  await ben.getByRole("button", { name: "Next: your duck" }).click();
  await expect(ben.getByLabel("Name", { exact: true })).toHaveValue("Ben");
  await ben.getByRole("button", { name: "Blend our music" }).click();
  await expect(ben.getByRole("heading", { name: "Ana & Ben" })).toBeVisible();
  await expect(ben.getByText("The record you share most is meadow")).toBeVisible();
  await noSideScroll(ben);

  // Ana's page changes by itself.
  await expect(ana.getByRole("heading", { name: "Ana & Ben" })).toBeVisible({ timeout: 10_000 });

  const stranger = await visitor(browser);
  await stranger.goto("/");
  await expect(stranger.getByRole("heading", { name: "1 pair on the pond" })).toBeVisible();
  await stranger.getByRole("button", { name: /Ana & Ben/ }).click();
  await expect(stranger.getByRole("dialog")).toContainText("They both play meadow");

  ana.on("dialog", (d) => d.accept());
  await ana.getByRole("button", { name: /Delete this blend/ }).click();
  await expect(ana.getByRole("heading", { name: "Blend your music" })).toBeVisible();
  await ben.reload();
  await expect(ben.getByRole("heading", { name: "No ducks here" })).toBeVisible();
});

test("an uploaded library works without picking songs", async ({ browser }) => {
  const page = await visitor(browser);
  await page.goto("/new");
  const songs = Array.from({ length: 8 }, (_, i) => `<key>${i}</key><dict><key>Name</key><string>s${i}</string><key>Artist</key><string>a${i}</string></dict>`).join("");
  await page.getByTestId("file").setInputFiles({ name: "Library.xml", mimeType: "text/xml", buffer: Buffer.from(`<plist><dict><key>Tracks</key><dict>${songs}</dict></dict></plist>`) });
  await expect(page.getByText("8 songs found")).toBeVisible();
  await expect(page.getByRole("button", { name: "Next: your duck" })).toBeEnabled();
});
