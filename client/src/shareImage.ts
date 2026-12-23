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
  const ink = "#fffbef";
  const svg = ducks.cloneNode(true) as SVGSVGElement;
  svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  svg.setAttribute("width", "1000");
  svg.setAttribute("height", "965");
  // A picture can't load other files, so the cover goes inside it.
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
  const water = new Image();
  water.src = "/paint/night.webp";
  await water.decode();
  g.drawImage(water, 460, 0, 1040, 1300, 0, 0, 1080, 1350);
  g.drawImage(picture, 100, 30, 880, 849);
  g.fillStyle = ink;
  g.textAlign = "center";
  const line = (text: string, y: number, size: number, font: string) => {
    do { g.font = `${font === display ? 800 : 500} ${size}px ${font}`; size -= 2; } while (g.measureText(text).width > 980 && size > 20);
    g.fillText(text, 540, y);
  };
  const display = '"Shantell Sans Variable", sans-serif';
  const body = '"Figtree Variable", sans-serif';
  line(`${blend.people[0].name} & ${blend.people[1].name}`, 975, 92, display);
  line(`${blend.score}% taste match`, 1085, 72, display);
  const song = blend.together.topSongs[0];
  if (song) line(`Brought together by ${song.title}, ${song.artist}`, 1170, 40, body);
  line("Pondmates", 1290, 40, display);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("The picture couldn’t be made."))), "image/png"));
}
