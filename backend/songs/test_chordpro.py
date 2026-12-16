import pytest

from songs.chordpro import capo_without_barre, chords_in, is_barre, normalize, substitute, to_chordpro, transpose


@pytest.mark.parametrize("name,k,expected", [("Am", 2, "Bm"), ("A#m", 0, "Bbm"), ("Hm", -2, "Am"), ("C7", -1, "B7"), ("F#m", 12, "F#m"), ("D/F#", 2, "E/F#")])
def test_transpose(name, k, expected):
    assert transpose(name, k) == expected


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


def test_to_chordpro_chord_only_line():
    assert to_chordpro("Am G C\n\nтекст") == "[Am] [G] [C]\n\nтекст"


def test_capo_without_barre():
    assert capo_without_barre(["Am", "C", "G"]) == 0
    assert capo_without_barre(["F#m", "D", "A", "E"]) == 2
    assert capo_without_barre(["F", "C"], with_subs=True) == 0
    assert capo_without_barre(["F", "C"], with_subs=False) == 3  # D и A
