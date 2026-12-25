"""Стартовые аккорды, замены, бои и популярные песни. Повторный запуск обновляет, а не дублирует."""
import json
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from songs.chordpro import OPEN, difficulty
from songs.models import Chord, ChordSubstitution, Song, StrumPattern

BARRE = {
    "F": "133211", "Fm": "133111", "F7": "131211", "F#": "244322", "F#m": "244222", "F#7": "242322",
    "Gm": "355333", "G#": "466544", "G#m": "466444", "Bb": "x13331", "Bbm": "x13321", "B": "x24442",
    "Bm": "x24432", "Cm": "x35543", "C#": "x46664", "C#m": "x46654", "Eb": "x68886", "Ebm": "x68876",
    "Bb7": "x13131", "Fm7": "131111", "Gm7": "353333", "Cm7": "x35343", "F#m7": "242222", "C#m7": "x46454", "C#7": "x46464",
    "G#7": "464544", "Eb7": "x68686", "Ebm7": "x68676", "G#m7": "464444", "F6": "xx3231", "F#dim": "xx4545", "C#m7b5": "x4545x", "Gm7b5": "3x332x", "F#m7b5": "2x221x", "Bm7b5": "x2323x", "Edim": "xx2323", "Em7b5": "x7878x", "Bbmaj7": "x13231", "Bdim": "x2343x", "F#sus4": "244422", "Ebsus4": "x68896", "Ebm7b5": "x6767x",
}
SUBS = [("F", "Fmaj7", "Мягче звучит, подходит почти везде"), ("Bm", "Bm7", "Или капо на 2 лад и Am"), ("B", "B7", "Открытая аппликатура")]
STRUMS = [
    ("six", "Шестёрка", "strum", "4/4", "D-DU-UDU", 70, "Самый популярный бой", "Вниз, пауза, вниз-вверх, пауза, вверх, вниз-вверх. На паузе рука проходит над струнами."),
    ("six-mute", "Шестёрка с глушением", "strum", "4/4", "D-XU-UXU", 70, "Глушение на 2 и 4", "Как шестёрка, но удары на «два» и «четыре» глушатся ребром ладони."),
    ("four", "Четвёрка", "strum", "4/4", "DUDU", 70, "Самый простой", "Вниз, вверх, вниз, вверх ровно. Акцент на первый удар."),
    ("four-mute", "Четвёрка с глушением", "strum", "4/4", "DUXU", 70, "Глушение на «два»", "Вниз, вверх, вниз с глушением, вверх. Глушение — ребром ладони, будто барабан."),
    # Восьмёрка по шестнадцатым (16 ячеек): два длинных удара вниз, потом вдвое чаще. Рука ходит вниз-вверх на каждую ячейку.
    ("eight", "Восьмёрка", "strum", "4/4", "D---D--UD-DUDU--", 80, "Два длинных вниз, потом быстро",
     "Вниз (пауза), вниз (пауза), вверх, вниз, вниз-вверх, вниз-вверх. Первые два удара длинные, остальные вдвое чаще."),
    ("eight-mute", "Восьмёрка с глушением", "strum", "4/4", "D---X--UD-DUXU--", 80, "Глушение на 2 и 4",
     "Как восьмёрка, но второй удар вниз и предпоследний глушатся ребром ладони: «бум — чк — та-да-да — чк-та»."),
    ("tsoi", "Цой", "strum", "4/4", "DUXUDUX-", 100, "Бой группы «Кино»", "Вниз, вверх, глушение, вверх, вниз, вверх, глушение и короткая пауза."),
    ("waltz", "Вальсовый", "strum", "3/4", "B-D-D-", 80, "Для песен на три", "Бас, удар вниз, удар вниз: «раз-два-три»."),
    ("pick-4", "Перебор четвёрка", "pick", "4/4", "B321", 70, "Самый простой перебор", "Большой палец — бас, затем 3, 2, 1 струна."),
    ("pick-6", "Перебор шестёрка", "pick", "3/4", "B32123", 70, "Для медленных песен на три", "Бас, 3, 2, 1, 2, 3 — туда и обратно."),
    ("pick-8", "Перебор восьмёрка", "pick", "4/4", "B3231323", 70, "Для медленных песен на четыре", "Бас, 3, 2, 3, 1, 3, 2, 3."),
]


# Хиты по языкам: аккорды по частям из открытых подборов (источник у каждой), без текстов песен.
DATA = Path(__file__).resolve().parents[2] / "data"
CATALOG = {"kyrgyz.json": Song.Lang.KY, "kazakh.json": Song.Lang.KK, "russian.json": Song.Lang.RU, "english.json": Song.Lang.EN,
           "world.json": Song.Lang.OTHER}  # итальянские, испанские, французские


def catalog():
    """Песни из data/ как (язык, песня). Номер песни (id) задан в data и не меняется: на него ссылаются «Мои» и прогресс на телефоне."""
    out, seen = [], set()
    for name, lang in CATALOG.items():
        for s in json.loads((DATA / name).read_text(encoding="utf-8")):
            if not isinstance(s.get("id"), int) or s["id"] in seen:
                raise CommandError(f"{name}: «{s['title']}» без номера или номер {s.get('id')} повторяется — дай следующий свободный")
            seen.add(s["id"])
            out.append((lang, s))
    return out


def chords_text(sections):
    lines = []
    for name, chords in sections:
        lines.append(f"# {name}")
        lines += [" ".join(f"[{c}]" for c in chords[i:i + 4]) for i in range(0, len(chords), 4)]
    return "\n".join(lines)


class Command(BaseCommand):
    help = "Заполнить справочники и каталог популярных песен"

    @transaction.atomic
    def handle(self, *args, **opts):
        for i, (name, shape) in enumerate(OPEN.items()):
            Chord.objects.update_or_create(name=name, defaults={"shape": shape, "is_barre": False, "order": i})
        for i, (name, shape) in enumerate(BARRE.items()):
            Chord.objects.update_or_create(name=name, defaults={"shape": shape, "is_barre": True, "order": 100 + i})
        for chord, rep, note in SUBS:
            ChordSubstitution.objects.update_or_create(chord=chord, defaults={"replacement": rep, "note": note})
        strums = {}
        for i, (slug, name, kind, meter, steps, bpm, level, how) in enumerate(STRUMS):
            strums[slug], _ = StrumPattern.objects.update_or_create(slug=slug, defaults=dict(
                name=name, kind=kind, meter=meter, steps=steps, default_bpm=bpm, level=level, how=how, order=i))
        keep = set()
        for lang, s in catalog():
            text = chords_text(s["sections"])
            d = difficulty(text)
            keep.add((s["title"], s["artist"]))
            Song.objects.update_or_create(title=s["title"], artist=s["artist"], owner=None, defaults=dict(
                language=lang, key=s["key"], text=text, strum=strums[s.get("strum", "six")], is_popular=True, bpm=s.get("bpm"),
                level="easy" if d <= 2 else "medium" if d == 3 else "hard", source_url=s["source_url"],
                strum_source=s.get("strum_source", Song.StrumSource.SUGGESTED)))  # «source» — бой указан на странице источника, иначе «шестёрка» как предложение
        # Песни, убранные из data/, уходят и из базы (вместе со статусами пользователей на них).
        gone = [x.id for x in Song.objects.filter(owner=None) if (x.title, x.artist) not in keep]
        Song.objects.filter(id__in=gone).delete()
        self.stdout.write(self.style.SUCCESS(
            f"Аккордов {Chord.objects.count()}, боёв {StrumPattern.objects.count()}, песен в каталоге {Song.objects.filter(owner=None).count()}"))
