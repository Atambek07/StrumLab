"""Логика аккордов: нормализация, транспонирование, баре, разбор вставленного текста в ChordPro.

Тот же алгоритм живёт во frontend/src/lib/chords.js — меняй оба вместе (тесты: songs/test_chordpro.py).
"""
import re

NOTES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "G#", "A", "Bb", "B"]
ALIAS = {"Db": "C#", "D#": "Eb", "Gb": "F#", "Ab": "G#", "A#": "Bb", "H": "B", "Cb": "B", "Fb": "E"}
SUBS = {"F": "Fmaj7", "Bm": "Bm7", "B": "B7"}

# Открытые аппликатуры: всё, чего здесь нет, играется с баре.
OPEN = {
    "Am": "x02210", "Am7b5": "x01013", "A": "x02220", "Bm6": "x20102", "A7": "x02020", "Am7": "x02010", "Amaj7": "x02120",
    "C": "x32010", "C7": "x32310", "Cmaj7": "x32000", "Cadd9": "x32030",
    "D": "xx0232", "D6": "xx0202", "Dm": "xx0231", "D7": "xx0212", "Dm7": "xx0211", "Dmaj7": "xx0222", "Dsus2": "xx0230", "Dsus4": "xx0233",
    "E": "022100", "Em": "022000", "E7": "020100", "Em7": "020000", "Esus4": "022200",
    "G": "320003", "G7": "320001", "Gmaj7": "320002", "G6": "320000", "C6": "x32210",
    "Fmaj7": "xx3210", "B7": "x21202", "Bm7": "x20202", "Asus2": "x02200", "Asus4": "x02230",
    "Dm7b5": "xx0111", "Ddim": "xx0101", "Ddim7": "xx0101", "Dm6": "xx0201",
}

CHORD_RE = re.compile(r"^[A-H](#|b)?(maj7|maj|m7|m|7|b5|sus2|sus4|add9|dim|aug|6|9)*(/[A-H](#|b)?)?$")
_SPLIT = re.compile(r"^([A-H])(#|b)?(.*)$")
_BRACKET = re.compile(r"\[([^\]]+)\]")
_LABEL = re.compile(r"^\s*[^\s\[].{0,30}:\s*$")
_LABELED_CHORDS = re.compile(r"^\s*([^\s\[][^:]{0,30}):\s+(\S.*)$")  # «Intro: Am Dm»
_BRACKET_LABEL = re.compile(r"^\s*\[([^\]]+)\]\s*:?\s*(.*)$")
_PART_EN = re.compile(r"^(bridge|chorus|coda|break|ending|end|fill)$", re.I)  # подписи с A–H; «Esus E» — не подпись
_PREFIX_LABEL = re.compile(r"^\s*([^\W\d_]{2,20})\s+(\S.*)$")  # «intro Am D Am D»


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


_FILLER = re.compile(r"^(\||-|–|\(?[xх×]\d+\)?|\(?\d+[xх×]\)?)$", re.I)  # | - x2 (х2)


def clean_chord(token: str) -> str | None:
    """Как пишут на сайтах → как у нас: (G) → G, Dm7-5 → Dm7b5, C+ → Caug. Не аккорд → None."""
    c = re.sub(r"\+5?$", "aug", re.sub(r"-5$", "b5", re.sub(r"^\((.+)\)$", r"\1", token)))
    return c if CHORD_RE.match(c) else None


def is_chord_line(line: str) -> bool:
    tokens = [t for t in line.split() if not _FILLER.match(t)]
    return bool(tokens) and all(clean_chord(t) for t in tokens)


def _bracket_line(line: str) -> str:
    return " ".join(f"[{c}]" for c in map(clean_chord, line.split()) if c)


def to_chordpro(raw: str) -> str:
    """Аккорды над словами и «Припев:» → ChordPro. [Am] внутри строки остаётся как есть."""
    lines = (raw or "").replace("\r", "").replace("\t", "    ").split("\n")
    out: list[str] = []
    i = 0
    while i < len(lines):
        line = lines[i]
        nxt = lines[i + 1] if i + 1 < len(lines) else None
        br = _BRACKET_LABEL.match(line)  # amdm: «[Припев]:Am F» — подпись в скобках, не аккорд
        if br and not clean_chord(br.group(1).strip()):
            out.append("# " + br.group(1).strip())
            rest = br.group(2)
            if rest.strip():
                out.append(_bracket_line(rest) if is_chord_line(rest) else rest)
            i += 1
            continue
        lab = _LABELED_CHORDS.match(line)
        if lab and not is_chord_line(line) and is_chord_line(lab.group(2)):
            out.append("# " + lab.group(1).strip())
            out.append(_bracket_line(lab.group(2)))
        elif (pre := _PREFIX_LABEL.match(line)) and not clean_chord(pre.group(1)) and is_chord_line(pre.group(2)) \
                and (not re.match(r"[A-H]", pre.group(1)) or _PART_EN.match(pre.group(1))) \
                and sum(1 for t in pre.group(2).split() if clean_chord(t)) >= 2:
            out.append("# " + pre.group(1))
            out.append(_bracket_line(pre.group(2)))
        elif _LABEL.match(line) and not is_chord_line(line):
            out.append("# " + line.strip()[:-1])
        elif is_chord_line(line) and nxt is not None and nxt.strip() and not is_chord_line(nxt):
            text = nxt
            for m in reversed(list(re.finditer(r"\S+", line))):
                ch, c = clean_chord(m.group(0)), m.start()
                if not ch:
                    continue
                text = text.ljust(c)
                text = text[:c] + "[" + ch + "]" + text[c:]
            out.append(text.rstrip())
            i += 1
        elif is_chord_line(line):
            out.append(_bracket_line(line))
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


def difficulty(text: str) -> int:
    """Сложность 1–5 по аккордам: сколько их, есть ли баре (с учётом замен), как часто меняются в строке."""
    chords = chords_in(text)
    if not chords:
        return 1
    lines = [ln for ln in (text or "").split("\n") if "[" in ln]
    per_line = sum(len(_BRACKET.findall(ln)) for ln in lines) / max(len(lines), 1)
    score = 1 + (len(chords) >= 5) + (len(chords) >= 7) + 2 * needs_barre(chords, with_subs=True) + (per_line >= 3)
    return min(score, 5)


_DIRECTIVE = re.compile(r"^\{\s*([a-z_]+)\s*(?::\s*(.*?))?\s*\}$", re.I)
_SECTION = {"start_of_chorus": "Припев", "soc": "Припев", "start_of_verse": "Куплет", "sov": "Куплет",
            "start_of_bridge": "Бридж", "sob": "Бридж", "start_of_tab": "Табулатура", "sot": "Табулатура"}
_META = {"title": "title", "t": "title", "artist": "artist", "subtitle": "artist", "st": "artist", "key": "key",
         "capo": "capo", "tempo": "bpm"}


def split_songs(raw: str) -> list[dict]:
    """Несколько песен в ChordPro (каждая начинается с {title: …}) → список песен для создания.

    Директивы {artist}, {key}, {capo}, {tempo} уходят в поля; {soc}/{sov}/{comment: …} — в подписи «# Припев».
    Текст без {title} — одна песня без названия: её название заполнит пользователь.
    """
    songs: list[dict] = []
    cur: dict | None = None
    for line in (raw or "").replace("\r", "").split("\n"):
        m = _DIRECTIVE.match(line.strip())
        if m:
            name, val = m.group(1).lower(), (m.group(2) or "").strip()
            if _META.get(name) == "title":
                cur = {"title": val[:200], "artist": "", "lines": []}
                songs.append(cur)
                continue
            if cur is None:
                cur = {"title": "", "artist": "", "lines": []}
                songs.append(cur)
            field = _META.get(name)
            if field in ("capo", "bpm"):
                cur[field] = int(val) if val.isdigit() else None
            elif field:
                cur[field] = val[:200]
            elif name in _SECTION:
                cur["lines"].append("# " + _SECTION[name])
            elif name in ("comment", "c", "ci"):
                cur["lines"].append("# " + val)
            continue  # end_of_* и незнакомые директивы пропускаем
        if cur is None:
            if not line.strip():
                continue
            cur = {"title": "", "artist": "", "lines": []}
            songs.append(cur)
        cur["lines"].append(line)
    out = []
    for s in songs:
        text = to_chordpro("\n".join(s.pop("lines")).strip())
        out.append({**s, "text": text, "chords": chords_in(text)})
    return out


def strip_lyrics(text: str) -> str:
    """Только структура и аккорды, без слов: для ссылки «поделиться» (тексты песен не раздаём)."""
    out: list[str] = []
    for line in (text or "").split("\n"):
        if line.startswith("#"):
            out.append(line)
            continue
        chords = [c.strip() for c in _BRACKET.findall(line) if CHORD_RE.match(c.strip())]
        if chords:
            out.append(" ".join(f"[{c}]" for c in chords))
        elif not line.strip() and out and out[-1]:
            out.append("")
    return "\n".join(out).strip()
