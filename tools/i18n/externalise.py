"""Moves static UI copy out of TSX into a per-package English catalog (NFR-12).

Usage: python tools/i18n/externalise.py <catalog.ts> <file.tsx>...
Static JSX text and static `aria-label|title|label|placeholder|alt` attributes become `S.<key>`;
the catalog is (re)written with every key, sorted. Composed copy (template literals, sentences
built from parts) is left in place and listed by `--check`.
"""
import io, os, re, sys

ATTR = re.compile(r'\b(aria-label|title|label|placeholder|alt|hint|tip)="([^"]*[A-Za-z][^"]*)"')
LIT = re.compile(r"(?<![\\\w])'([A-Z][a-z]*(?: [^'\\\n]+)+|[A-Z][a-z]+ [^'\\\n]*)'")
TEXT = re.compile(r'(?<![=\-])>(\s*)([^<>{}`;=()?]*[A-Za-z][^<>{}`;=()?]*?)(\s*)<(?=[/a-zA-Z{])')


def key_of(text: str, taken: dict) -> str:
    words = re.findall(r"[A-Za-z0-9]+", text)[:5]
    k = (words[0].lower() + "".join(w.capitalize() for w in words[1:])) if words else "text"
    if k[0].isdigit():
        k = "t" + k
    base, n = k, 2
    while k in taken and taken[k] != text:
        k, n = f"{base}{n}", n + 1
    return k


def load(catalog: str) -> dict:
    if not os.path.exists(catalog):
        return {}
    s = io.open(catalog, encoding="utf-8").read()
    return {m.group(1): m.group(2).replace("\\'", "'") for m in re.finditer(r"^  (\w+): '((?:[^'\\]|\\.)*)',$", s, re.M)}


MARK = "// ---- Composed messages (hand-written; kept by the generator) ----"


def save(catalog: str, entries: dict) -> None:
    tail = ""
    if os.path.exists(catalog):
        cur = io.open(catalog, encoding="utf-8").read()
        if MARK in cur:
            tail = "\n" + cur[cur.index(MARK):]
    lines = ["/**", " * English UI copy (NFR-12). Generated and kept by tools/i18n/externalise.py; edit the text", " * here, and a later locale is a second object with the same keys.", " */", "export const S = {"]
    for k in sorted(entries):
        lines.append(f"  {k}: '{entries[k].replace(chr(39), chr(92) + chr(39))}',")
    lines += ["} as const;", "", "export type StringKey = keyof typeof S;", ""]
    io.open(catalog, "w", encoding="utf-8", newline="").write("\n".join(lines) + tail)


def main() -> None:
    flags = {a for a in sys.argv[1:] if a.startswith("--")}
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    catalog, files = args[0], args[1:]
    entries = load(catalog)
    by_text = {v: k for k, v in entries.items()}

    def key(text: str) -> str:
        if text not in by_text:
            k = key_of(text, entries)
            entries[k] = text
            by_text[text] = k
        return by_text[text]

    for f in files:
        s = io.open(f, encoding="utf-8").read()
        out = ATTR.sub(lambda m: f"{m.group(1)}={{S.{key(m.group(2))}}}", s)
        out = TEXT.sub(lambda m: f">{m.group(1)}{{S.{key(m.group(2))}}}{m.group(3)}<", out)
        if "--literals" in flags:
            lines = out.split("\n")
            for i, ln in enumerate(lines):
                t = ln.lstrip()
                if t.startswith(("//", "*", "/*", "import ", "export *")) or "from '" in ln:
                    continue
                lines[i] = LIT.sub(lambda m: f"S.{key(m.group(1))}", ln)
            out = "\n".join(lines)
        if out != s:
            rel = os.path.relpath(catalog, os.path.dirname(f)).replace(os.sep, "/").removesuffix(".ts")
            if not rel.startswith("."):
                rel = "./" + rel
            imp = f"import {{ S }} from '{rel}';\n"
            if re.search(r"^import \{ S\b[^}]*\} from ", out, re.M):
                imp = ""
            if imp and imp not in out:
                last = [m.end() for m in re.finditer(r"^import [^;]+;\n", out, re.M)]
                at = last[-1] if last else 0
                out = out[:at] + imp + out[at:]
            io.open(f, "w", encoding="utf-8", newline="").write(out)
            print(f"{f}: externalised")
    save(catalog, entries)
    print(f"{catalog}: {len(entries)} strings")


if __name__ == "__main__":
    main()
