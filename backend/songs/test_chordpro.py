import pytest

from songs.chordpro import capo_without_barre, chords_in, is_barre, normalize, substitute, to_chordpro, transpose


@pytest.mark.parametrize("name,k,expected", [("Am", 2, "Bm"), ("A#m", 0, "Bbm"), ("Hm", -2, "Am"), ("C7", -1, "B7"), ("F#m", 12, "F#m"), ("D/F#", 2, "E/F#")])
def test_transpose(name, k, expected):
    assert transpose(name, k) == expected


def test_half_diminished_and_open_dim():
    assert chords_in("[Dm7b5]a [F#m7b5]b [Ddim]c") == ["Dm7b5", "F#m7b5", "Ddim"]
    assert not is_barre("Dm7b5") and is_barre("F#m7b5")


def test_normalize_and_barre():
    assert normalize("H7") == "B7"
    assert is_barre("F") and not is_barre("Fmaj7")
    assert not is_barre("D/F#")
    assert substitute("Bm") == "Bm7"


def test_chords_in_unique_ordered():
    assert chords_in("[Am]a [G]b [Am]c [Hm]d [Куплет]") == ["Am", "G", "Bm"]


def test_to_chordpro_chords_over_words():
    assert to_chordpro("Am    Dm\nВечер над горой") == "[Am]Вечер [Dm]над горой"


def test_to_chordpro_label_and_bracket_line():
    assert to_chordpro("Припев:\n[C]Ала-Тоо") == "# Припев\n[C]Ала-Тоо"


def test_to_chordpro_labeled_chord_line():
    assert to_chordpro("Intro: Am  Dm\nПроигрыш: G C") == "# Intro\n[Am] [Dm]\n# Проигрыш\n[G] [C]"
    assert to_chordpro("Время: вечер") == "Время: вечер"


def test_to_chordpro_chord_only_line():
    assert to_chordpro("Am G C\n\nтекст") == "[Am] [G] [C]\n\nтекст"


def test_capo_without_barre():
    assert capo_without_barre(["Am", "C", "G"]) == 0
    assert capo_without_barre(["F#m", "D", "A", "E"]) == 2
    assert capo_without_barre(["F", "C"], with_subs=True) == 0
    assert capo_without_barre(["F", "C"], with_subs=False) == 3  # D и A


from songs.chordpro import difficulty, split_songs  # noqa: E402


def test_difficulty():
    assert difficulty("[Am]a [G]b") == 1
    assert difficulty("[Am]a [F]b") == 1  # F уходит заменой в Fmaj7
    assert difficulty("[Am]a [Bm]b [F#m]c") == 4  # баре не заменить → +2; три смены в строке → +1
    assert difficulty("[Am] [C] [D] [Em] [G] [A] [E]") == 4  # 7 аккордов и частые смены


def test_split_songs_directives_and_sections():
    raw = """{title: Первая}
{artist: Кто-то}
{capo: 2}
{soc}
[Am]Ла-ла [G]ла
{eoc}
{title: Вторая}
{comment: Куплет}
Am    Dm
Слова тут"""
    a, b = split_songs(raw)
    assert (a["title"], a["artist"], a["capo"]) == ("Первая", "Кто-то", 2)
    assert a["text"] == "# Припев\n[Am]Ла-ла [G]ла"
    assert b["title"] == "Вторая" and b["text"] == "# Куплет\n[Am]Слова [Dm]тут" and b["chords"] == ["Am", "Dm"]


def test_split_songs_plain_text_is_one_untitled_song():
    [s] = split_songs("\nAm  G\nпросто текст")
    assert s["title"] == "" and s["chords"] == ["Am", "G"]


from songs.chordpro import strip_lyrics  # noqa: E402


def test_strip_lyrics_keeps_only_chords_and_parts():
    text = "# Куплет\n[Am]Вечер [Dm]на горы\nслова без аккордов\n\n# Припев\n[C]Ала-[G]Тоо"
    assert strip_lyrics(text) == "# Куплет\n[Am] [Dm]\n\n# Припев\n[C] [G]"
    assert "Вечер" not in strip_lyrics(text) and "слова" not in strip_lyrics(text)


def test_site_chord_spellings():
    raw = "intro: Cm G# Fm  G\n Cm      Fm\nЖамгыр төктү\n Dm7-5     G           Cm (G)\nБет алдымдан шамал согуп.\n| Am | C+ | x2\nслова"
    assert to_chordpro(raw) == "# intro\n[Cm] [G#] [Fm] [G]\nЖ[Cm]амгыр тө[Fm]ктү\nБ[Dm7b5]ет алдымда[G]н шамал согу[Cm]п. [G]\nсл[Am]ова  [Caug]"
    assert to_chordpro("Мен (сен) - биз") == "Мен (сен) - биз"


def test_label_without_colon():
    assert to_chordpro("intro Am D Am D\nПроигрыш Am E\nАй Am\nМен сени сүйөм") == "# intro\n[Am] [D] [Am] [D]\n# Проигрыш\n[Am] [E]\nАй Am\nМен сени сүйөм"


def test_unknown_chord_at_line_start_is_not_a_label():
    assert not to_chordpro("Esus E Esus E").startswith("#")
    assert to_chordpro("Bridge Am G") == "# Bridge\n[Am] [G]"


def test_bracketed_label_from_site():
    assert to_chordpro("[Вступление]:Bm G Em\n[Куплет 1]:\nAm    Dm\nСлова тут\n[Am]Своя строка") == "# Вступление\n[Bm] [G] [Em]\n# Куплет 1\n[Am]Слова [Dm]тут\n[Am]Своя строка"
