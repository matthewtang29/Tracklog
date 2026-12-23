// A small streaming parser for Apple's plist XML (the Library.xml format). It
// takes the file in chunks and works in a Web Worker, where DOMParser doesn't exist.

const MAX_DEPTH = 64;
const MAX_PENDING = 16 * 1024 * 1024;
const LEAVES = new Set(["key", "string", "integer", "real", "date", "data", "true", "false"]);
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

export type Plist = string | number | boolean | null | Plist[] | { [key: string]: Plist };
type Open = { kind: "dict"; obj: { [key: string]: Plist }; key?: string } | { kind: "array"; obj: Plist[] };
export class PlistError extends Error {}

const decode = (s: string) => s.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, (whole, e: string) => {
  if (e[0] !== "#") return ENTITIES[e] ?? whole;
  const cp = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
  return cp <= 0x10ffff ? String.fromCodePoint(cp) : whole;
});

export class PlistStream {
  private buf = "";
  private stack: Open[] = [];
  private root: Plist | undefined;
  private leaf: string | null = null;
  private text = "";
  private state: "before" | "inside" | "after" = "before";

  write(chunk: string): void {
    this.buf += chunk;
    this.run();
    if (this.buf.length > MAX_PENDING) throw new PlistError("a tag never closes");
  }

  end(): Plist {
    this.run();
    if (this.buf.trim() || this.leaf || this.stack.length || this.state === "inside") throw new PlistError("the file ends early");
    if (this.root === undefined) throw new PlistError("there's no data in it");
    return this.root;
  }

  private run(): void {
    const b = this.buf;
    let i = 0;
    for (;;) {
      const lt = b.indexOf("<", i);
      if (lt < 0) { this.addText(b.slice(i)); i = b.length; break; }
      this.addText(b.slice(i, lt));
      i = lt;
      // A chunk can end in the middle of "<!--" or "<![CDATA[": wait for more.
      if (b.length - lt < 9 && "<![CDATA[".startsWith(b.slice(lt)) || b.slice(lt) === "<!-") break;
      const [open, close] = b.startsWith("<!--", lt) ? [4, "-->"] : b.startsWith("<![CDATA[", lt) ? [9, "]]>"]
        : b.startsWith("<?", lt) ? [2, "?>"] : [1, ">"];
      const end = b.indexOf(close, lt + open);
      if (end < 0) break;
      const inner = b.slice(lt + open, end);
      if (open === 9) this.addText(inner.replace(/&/g, "&amp;"));
      else if (open === 1 && inner[0] === "!") {
        // Real exports never embed a DTD, and one could define entities.
        if (inner.includes("[")) throw new PlistError("it contains an embedded DTD");
      } else if (open === 1) this.tag(inner);
      i = end + close.length;
    }
    this.buf = b.slice(i);
  }

  private addText(s: string): void {
    if (this.leaf) this.text += s;
    else if (s.trim()) throw new PlistError("it has text outside of any value");
  }

  private tag(inner: string): void {
    if (inner[0] === "/") return this.close(inner.slice(1).trim());
    const empty = inner.endsWith("/");
    const name = (empty ? inner.slice(0, -1) : inner).trim().split(/\s/)[0] ?? "";
    if (this.leaf) throw new PlistError(`there's a <${name}> inside a <${this.leaf}>`);
    if (name === "plist" && this.state === "before") { this.state = empty ? "after" : "inside"; return; }
    if (this.state !== "inside") throw new PlistError("it isn't a library export");
    if (name === "dict" || name === "array") {
      // No prototype, so a "__proto__" key is just a key.
      const open: Open = name === "dict" ? { kind: name, obj: Object.create(null) } : { kind: name, obj: [] };
      if (empty) return this.value(open.obj);
      if (this.stack.length >= MAX_DEPTH) throw new PlistError("it's nested too deeply");
      this.stack.push(open);
      return;
    }
    if (!LEAVES.has(name)) throw new PlistError(`it has an unknown <${name}> tag`);
    if (empty) return this.finishLeaf(name, "");
    this.leaf = name;
    this.text = "";
  }

  private close(name: string): void {
    if (this.leaf) {
      if (name !== this.leaf) throw new PlistError(`a <${this.leaf}> is closed with </${name}>`);
      this.leaf = null;
      return this.finishLeaf(name, this.text);
    }
    if (name === "plist") {
      if (this.stack.length) throw new PlistError("the </plist> comes too early");
      this.state = "after";
      return;
    }
    const top = this.stack.pop();
    if (top?.kind !== name) throw new PlistError(`there's a </${name}> that doesn't match`);
    this.value(top.obj);
  }

  private finishLeaf(name: string, raw: string): void {
    const s = decode(raw);
    if (name === "key") {
      const top = this.stack.at(-1);
      if (top?.kind !== "dict") throw new PlistError("it has a <key> outside a <dict>");
      top.key = s;
    } else if (name === "integer" || name === "real") {
      const n = Number(s);
      this.value(Number.isFinite(n) ? n : null);
    } else this.value(name === "true" ? true : name === "false" ? false : s);
  }

  private value(v: Plist): void {
    const top = this.stack.at(-1);
    if (!top) {
      if (this.root !== undefined) throw new PlistError("it has more than one top-level value");
      this.root = v;
    } else if (top.kind === "array") top.obj.push(v);
    else {
      if (top.key === undefined) throw new PlistError("a value has no <key>");
      top.obj[top.key] = v;
      top.key = undefined;
    }
  }
}
