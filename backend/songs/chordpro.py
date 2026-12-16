"""Логика аккордов: нормализация, транспонирование, баре, разбор вставленного текста в ChordPro.

Тот же алгоритм живёт во frontend/src/lib/chords.js — меняй оба вместе (тесты: songs/test_chordpro.py).
"""
import re

NOTES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "G#", "A", "Bb", "B"]
ALIAS = {"Db": "C#", "D#": "Eb", "Gb": "F#", "Ab": "G#", "A#": "Bb", "H": "B", "Cb": "B", "Fb": "E"}
SUBS = {"F": "Fmaj7", "Bm": "Bm7", "B": "B7"}

# Открытые аппликатуры: всё, чего здесь нет, играется с баре.
OPEN = {
    "Am": "x02210", "A": "x02220", "A7": "x02020", "Am7": "x02010", "Amaj7": "x02120",
    "C": "x32010", "C7": "x32310", "Cmaj7": "x32000", "Cadd9": "x32030",
    "D": "xx0232", "Dm": "xx0231", "D7": "xx0212", "Dm7": "xx0211", "Dmaj7": "xx0222", "Dsus2": "xx0230", "Dsus4": "xx0233",
    "E": "022100", "Em": "022000", "E7": "020100", "Em7": "020000", "Esus4": "022200",
    "G": "320003", "G7": "320001", "Gmaj7": "320002",
    "Fmaj7": "xx3210", "B7": "x21202", "Bm7": "x20202", "Asus2": "x02200", "Asus4": "x02230",
}

CHORD_RE = re.compile(r"^[A-H](#|b)?(maj7|maj|m7|m|7|sus2|sus4|add9|dim|aug|6|9)*(/[A-H](#|b)?)?$")
_SPLIT = re.compile(r"^([A-H])(#|b)?(.*)$")
_BRACKET = re.compile(r"\[([^\]]+)\]")
_LABEL = re.compile(r"^\s*[^\s\[].{0,30}:\s*$")


def split_chord(name: str):
    m = _SPLIT.match(name.strip())
    if not m:
        return None
    root = m.group(1) + (m.group(2) or "")
    return ALIAS.get(root, root), m.group(3)


def normalize(name: str) -> str:
    """H → B, A# → Bb и т.п.; остальное как есть."""
    p = split_chord(name)
    return p[0] + p[1] if p else name


def transpose(name: str, k: int) -> str:
    p = split_chord(name)
    if not p or p[0] not in NOTES:
        return name
    return NOTES[(NOTES.index(p[0]) + k) % 12] + p[1]


def is_barre(name: str) -> bool:
    return normalize(name).split("/")[0] not in OPEN


def substitute(name: str) -> str:
    n = normalize(name)
    return SUBS.get(n, n)


def chords_in(text: str) -> list[str]:
    """Уникальные аккорды песни в порядке появления, нормализованные."""
    seen: dict[str, None] = {}
    for m in _BRACKET.finditer(text or ""):
        if CHORD_RE.match(m.group(1).strip()):
            seen.setdefault(normalize(m.group(1).strip()), None)
    return list(seen)


def is_chord_line(line: str) -> bool:
    tokens = line.split()
    return bool(tokens) and all(CHORD_RE.match(t) for t in tokens)


def to_chordpro(raw: str) -> str:
    """Аккорды над словами и «Припев:» → ChordPro. [Am] внутри строки остаётся как есть."""
    lines = (raw or "").replace("\r", "").replace("\t", "    ").split("\n")
    out: list[str] = []
    i = 0
    while i < len(lines):
        line = lines[i]
        nxt = lines[i + 1] if i + 1 < len(lines) else None
        if _LABEL.match(line) and not is_chord_line(line):
            out.append("# " + line.strip()[:-1])
        elif is_chord_line(line) and nxt is not None and nxt.strip() and not is_chord_line(nxt):
            text = nxt
            for m in reversed(list(re.finditer(r"\S+", line))):
                c = m.start()
                text = text.ljust(c)
                text = text[:c] + "[" + m.group(0) + "]" + text[c:]
            out.append(text.rstrip())
            i += 1
        elif is_chord_line(line):
            out.append(" ".join(f"[{c}]" for c in line.split()))
        else:
            out.append(line)
        i += 1
    return "\n".join(out)


def needs_barre(chords: list[str], with_subs: bool = False) -> bool:
    return any(is_barre(substitute(c) if with_subs else c) for c in chords)


def capo_without_barre(chords: list[str], with_subs: bool = True, max_capo: int = 7) -> int | None:
    """Наименьший лад капо, при котором все аккорды открытые; None — не получается."""
    for k in range(0, max_capo + 1):
        shifted = [transpose(c, -k) for c in chords]
        if not needs_barre(shifted, with_subs):
            return k
    return None
