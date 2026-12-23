import { readFile } from "node:fs/promises";
import { strToU8, zipSync } from "fflate";
import { expect, test, type Browser, type Page } from "@playwright/test";

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

async function visitor(browser: Browser, width = 1280): Promise<Page> {
  const context = await browser.newContext({ viewport: { width, height: 860 } });
  await context.route("https://*.mzstatic.com/**", (route) => route.fulfill({ contentType: "image/png", body: PNG }));
  const page = await context.newPage();
  page.on("pageerror", (e) => { throw e; });
  return page;
}
/** An Apple Music export: 8 songs by each artist, played 10 times each. */
const appleFile = (...artists: string[]) => ({ name: "Library.xml", mimeType: "text/xml", buffer: Buffer.from(`<plist><dict><key>Tracks</key><dict>${
  artists.flatMap((a) => Array.from({ length: 8 }, (_, i) => `<key>${a}${i}</key><dict><key>Name</key><string>${a} ${i}</string><key>Artist</key><string>${a} band</string><key>Album</key><string>${a}</string><key>Play Count</key><integer>10</integer><key>Total Time</key><integer>180000</integer></dict>`)).join("")}</dict></dict></plist>`) });
/** A Spotify download: the ZIP exactly as it's emailed, one stream per song.
 *  Padded to a real file's size, because big files take a different path when unzipping. */
const spotifyFile = (...artists: string[]) => ({ name: "my_spotify_data.zip", mimeType: "application/zip", buffer: Buffer.from(zipSync({
  "Spotify Extended Streaming History/Streaming_History_Audio_2026_0.json": strToU8(JSON.stringify(artists.flatMap((a) => Array.from({ length: 8 }, (_, i) => ({
    ts: `2026-05-0${i + 1}T10:00:00Z`, ms_played: 200000, master_metadata_track_name: `${a} ${i} - Remastered`, master_metadata_album_artist_name: `${a} band`, master_metadata_album_album_name: a, padding: "x".repeat(100_000) }))))) })) });
const showTitle = (page: Page) => page.evaluate(() => window.scrollTo({ top: innerHeight * 1.35, behavior: "instant" }));
const noSideScroll = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

test("two friends on different apps blend, join the pond, and delete it", async ({ browser }) => {
  const ana = await visitor(browser);
  await ana.goto("/");
  // The pond comes first; the name and the button surface as you scroll.
  await expect(ana.getByText("Nobody’s on the pond yet")).toBeVisible();
  await expect(ana.getByRole("link", { name: "Start a blend" })).toBeHidden();
  await showTitle(ana);
  await ana.getByRole("link", { name: "Start a blend" }).click();
  await ana.getByTestId("file").setInputFiles({ name: "x.xml", mimeType: "text/xml", buffer: Buffer.from("<html>") });
  await expect(ana.getByRole("alert")).toContainText("can't be read");
  await ana.getByTestId("file").setInputFiles(appleFile("meadow", "creek"));
  await expect(ana.getByText("Your Apple Music library is in.")).toBeVisible();
  await ana.getByLabel("Name", { exact: true }).fill("Ana");
  await ana.getByRole("button", { name: "Get my link" }).click();
  const link = await ana.getByLabel("Your link").inputValue();
  // While she waits she can dress her duck. One choice is saved, one is still unsaved when Ben joins.
  await ana.getByText("Beanie").click();
  await ana.getByRole("button", { name: "Save my duck" }).click();
  await expect(ana.getByText("Saved. You can change it any time.")).toBeVisible();
  await ana.getByTitle("Plum").first().click();

  const ben = await visitor(browser, 375);
  await ben.goto(link);
  await expect(ben.getByRole("heading", { name: "Ana wants to blend" })).toBeVisible();
  await ben.getByText("Spotify", { exact: true }).click();
  await noSideScroll(ben);
  await ben.getByTestId("file").setInputFiles(spotifyFile("tunnel"));
  await expect(ben.getByText("Your Spotify library is in.")).toBeVisible();
  await noSideScroll(ben);
  await ben.getByLabel("Name", { exact: true }).fill("Ben");
  await noSideScroll(ben);
  await ben.getByRole("button", { name: "Blend our libraries" }).click();
  // Nothing in common: he can go back and try a fuller file.
  await expect(ben.getByRole("alert")).toContainText("don't share a single artist");
  await ben.getByRole("button", { name: "Use a different file" }).click();
  await ben.getByTestId("file").setInputFiles(spotifyFile("tunnel", "meadow"));
  await expect(ben.getByLabel("Name", { exact: true })).toHaveValue("Ben");
  await ben.getByRole("button", { name: "Blend our libraries" }).click();
  // The story plays by itself, then hands over to the blend.
  const story = ben.getByRole("dialog", { name: "Blend story" });
  await expect(story).toContainText("Ana & Ben, your blend is ready");
  await story.getByRole("button", { name: "Next" }).click();
  await expect(story).toContainText("Your taste match");
  await story.getByRole("button", { name: "Next" }).click();
  await expect(story).toContainText("The song that brings you together");
  await noSideScroll(ben);
  await story.getByRole("button", { name: "Close" }).click();
  await expect(ben.getByRole("heading", { name: "Ana & Ben" })).toBeVisible();
  await expect(ben.getByText("The record you share most is meadow")).toBeVisible();
  await expect(ben.getByRole("row", { name: "Plays 160 16" })).toBeVisible();
  await expect(ben.getByText("1 artist, 1 album and 8 songs are in both libraries.")).toBeVisible();
  await expect(ben.getByRole("heading", { name: "New to Ben" })).toBeVisible();
  await noSideScroll(ben);

  // Ana's page changes by itself.
  await ana.getByRole("dialog", { name: "Blend story" }).getByRole("button", { name: "Close" }).click({ timeout: 10_000 });
  await expect(ana.getByRole("heading", { name: "Ana & Ben" })).toBeVisible({ timeout: 10_000 });

  // Last step: each dresses their own duck. The pair is public only once both have.
  const stranger = await visitor(browser);
  await expect(ana.getByRole("radio", { name: "Beanie" })).toBeChecked();
  await expect(ana.getByRole("radio", { name: "Plum" }).first()).toBeChecked();
  await ana.getByText("Headphones").click();
  await ana.getByRole("button", { name: "Put us on the pond" }).click();
  await expect(ana.getByText("You two")).toBeVisible();
  await stranger.goto("/");
  await expect(stranger.getByText("Nobody’s on the pond yet")).toBeVisible();
  await noSideScroll(ben);
  await ben.getByText("Sun hat").click();
  await ben.getByRole("button", { name: "Put us on the pond" }).click();
  await expect(ben.getByText("You two")).toBeVisible();
  await noSideScroll(ben);
  await stranger.reload();
  await expect(stranger.getByText("1 pair on the pond")).toBeVisible();
  await stranger.getByRole("button", { name: /Ana's duck and Ben's duck carrying meadow/ }).press("Enter");
  await expect(stranger.getByRole("dialog")).toContainText("They both play meadow");

  await ana.goto(link);
  ana.on("dialog", (d) => d.accept());
  await ana.getByRole("button", { name: /Delete this blend/ }).click();
  await expect(ana.getByText("Nobody’s on the pond yet")).toBeVisible();
  await ben.goto(link);
  await expect(ben.getByRole("heading", { name: "No ducks here" })).toBeVisible();
});

test("the sample blend makes a playlist file and a share picture", async ({ browser }) => {
  const page = await visitor(browser);
  await page.goto("/");
  await showTitle(page);
  await page.getByRole("button", { name: "Try a sample" }).click();
  const story = page.getByRole("dialog", { name: "Blend story" });
  await expect(story).toBeVisible({ timeout: 15_000 });
  for (let i = 0; i < 4; i++) await story.getByRole("button", { name: "Next" }).click();
  const [picture] = await Promise.all([page.waitForEvent("download"), story.getByRole("button", { name: "Share this story" }).click()]);
  expect(picture.suggestedFilename()).toBe("Sample A and Sample B blend.png");
  expect((await readFile(await picture.path())).length).toBeGreaterThan(20_000);
  await story.getByRole("button", { name: "See your blend" }).click();
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download the playlist" }).click()]);
  expect(file.suggestedFilename()).toBe("Sample A + Sample B.csv");
  const lines = (await readFile(await file.path(), "utf8")).trimEnd().split("\r\n");
  expect(lines[0]).toBe("Track name,Artist name,Album,Playlist name");
  expect(lines).toHaveLength(51);
  await expect(page.getByText("Your playlist is saved.")).toBeVisible();
});
