import type { Blend } from "../../shared/types.ts";

type Complete = Extract<Blend, { status: "complete" }>;

const asDataUrl = async (url: string): Promise<string> => {
  const blob = await (await fetch(url)).blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};

/** Draws the story's last screen as a 1080 x 1350 picture, using the ducks already on the page. */
export async function shareImage(blend: Complete, ducks: SVGSVGElement): Promise<Blob> {
  const style = getComputedStyle(document.documentElement);
  const water = style.getPropertyValue("--water").trim() || "#78bdb4";
  const ink = "#1d3438";
  const svg = ducks.cloneNode(true) as SVGSVGElement;
  svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  svg.setAttribute("width", "1000");
  svg.setAttribute("height", "805");
  // A picture can't load other files or the page's CSS, so both go inside it.
  const css = document.createElementNS("http://www.w3.org/2000/svg", "style");
  css.textContent = `.waterline{fill:${water}}.ripple{fill:none;stroke:#fff;stroke-opacity:.75;stroke-width:4;stroke-linecap:round}.faint{stroke-opacity:.4}`;
  svg.prepend(css);
  const cover = svg.querySelector("image");
  if (cover) {
    try { cover.setAttribute("href", await asDataUrl(cover.getAttribute("href")!)); } catch { cover.remove(); }
  }
  const picture = new Image();
  picture.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
  await picture.decode();
  await document.fonts.ready;

  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const g = canvas.getContext("2d")!;
  g.fillStyle = water;
  g.fillRect(0, 0, 1080, 1350);
  g.drawImage(picture, 40, 60, 1000, 805);
  g.fillStyle = ink;
  g.textAlign = "center";
  const line = (text: string, y: number, size: number, font: string) => {
    do { g.font = `${size}px ${font}`; size -= 2; } while (g.measureText(text).width > 980 && size > 20);
    g.fillText(text, 540, y);
  };
  const display = '"Bagel Fat One", sans-serif';
  const body = '"Figtree Variable", sans-serif';
  line(`${blend.people[0].name} & ${blend.people[1].name}`, 975, 92, display);
  line(`${blend.score}% taste match`, 1085, 72, display);
  const song = blend.together.topSongs[0];
  if (song) line(`Brought together by ${song.title}, ${song.artist}`, 1170, 40, body);
  line("Pondmates", 1290, 40, display);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("The picture couldn’t be made."))), "image/png"));
}
