"""Каталог для офлайн-приложения (APK): аккорды, замены, бои и песни общего каталога → JSON во фронтенд.

Запуск после `seed`: python manage.py export_catalog  (пишет frontend/src/content/catalog.json)
"""
import json
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand

from songs.models import ChordSubstitution, Song, StrumPattern
from songs.serializers import StrumSerializer

from .seed import catalog

OUT = settings.BASE_DIR.parent / "frontend" / "src" / "content" / "catalog.json"


class Command(BaseCommand):
    help = "Выгрузить общий каталог в JSON для офлайн-режима"

    def add_arguments(self, parser):
        parser.add_argument("--out", default=str(OUT))

    def handle(self, *args, out, **opts):
        data_songs = {(s["title"], s["artist"]): s for _, s in catalog()}  # номер и сверка с оригиналом — из data, а не из локальной базы
        ids = {k: s["id"] for k, s in data_songs.items()}
        songs = [
            {"id": ids[(s.title, s.artist)], "title": s.title, "artist": s.artist, "language": s.language, "key": s.key, "capo": s.capo, "bpm": s.bpm,
             "strum": s.strum.slug if s.strum else None, "strum_source": s.strum_source, "text": s.text, "level": s.level,
             "is_popular": s.is_popular, "source_url": s.source_url,
             # Сверка с отрывком оригинала: на сколько полутонов оригинал выше аккордов; аккорды почти не совпали со звуком.
             "orig_shift": data_songs[(s.title, s.artist)].get("orig_shift"), "chords_doubt": bool(data_songs[(s.title, s.artist)].get("chords_doubt"))}
            for s in Song.objects.filter(owner=None).select_related("strum").order_by("id")
        ]
        songs.sort(key=lambda x: x["id"])
        data = {
            "strums": StrumSerializer(StrumPattern.objects.all(), many=True).data,
            "substitutions": list(ChordSubstitution.objects.values("chord", "replacement", "note")),
            "songs": songs,
        }
        Path(out).write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        self.stdout.write(self.style.SUCCESS(f"Каталог: песен {len(songs)}, боёв {len(data['strums'])} → {out}"))
