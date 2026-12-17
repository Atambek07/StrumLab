import pytest
from django.contrib.auth import get_user_model
from django.core.management import call_command
from rest_framework.test import APIClient

from learning.models import UserSong
from songs.models import Song

pytestmark = pytest.mark.django_db
BATCH = "{title: Апам}\n{artist: Бакыт}\n[Am]Апа[Dm]жан\n{title: Жол}\nEm   C\nЖол узун\n{title: Пустая}\nтекст без аккордов"


@pytest.fixture
def client():
    c = APIClient()
    c.force_authenticate(get_user_model().objects.create_user("u", password="Strong-pass-123"))
    return c


def test_batch_dry_run_then_import(client):
    r = client.post("/api/my/import/", {"chordpro": BATCH, "dry_run": True}, format="json")
    assert [(s["title"], bool(s["error"])) for s in r.data["songs"]] == [("Апам", False), ("Жол", False), ("Пустая", True)]
    assert Song.objects.count() == 0
    r = client.post("/api/my/import/", {"chordpro": BATCH, "status": "learn"}, format="json")
    assert r.status_code == 201 and r.data["created"] == 2 and r.data["skipped"] == 1
    assert set(UserSong.objects.values_list("song__title", "status")) == {("Апам", "learn"), ("Жол", "learn")}
    assert Song.objects.get(title="Апам").language == "ky"
    # повторный импорт не дублирует
    assert client.post("/api/my/import/", {"chordpro": BATCH}, format="json").data["created"] == 0


def test_export_restore_roundtrip(client):
    call_command("seed", verbosity=0)
    client.post("/api/my/import/", {"chordpro": BATCH}, format="json")
    client.post("/api/my/songs/", {"song_id": Song.objects.get(title="Кукушка").id, "status": "know", "notes": "капо 2"}, format="json")
    client.put("/api/my/chords/", {"chords": ["Am", "G"]}, format="json")
    client.patch("/api/my/progress/", {"road": ["tune"], "best": {"Am-Em": 31}, "practice": {"2026-12-17": 600}, "trainer_log": [["2026-12-17", "Am-Em", 31]]}, format="json")
    dump = client.get("/api/my/export/").data

    other = APIClient()
    other.force_authenticate(get_user_model().objects.create_user("v", password="Strong-pass-123"))
    r = other.post("/api/my/import/", {"export": dump}, format="json")
    assert r.status_code == 201 and r.data["created"] == 2
    mine = {m["song"]["title"]: m for m in other.get("/api/my/songs/").data}
    assert mine["Кукушка"]["status"] == "know" and mine["Кукушка"]["notes"] == "капо 2"
    assert set(other.get("/api/my/chords/").data["chords"]) == {"Am", "G"}
    p = other.get("/api/my/progress/").data
    assert p["road"] == ["tune"] and p["best"] == {"Am-Em": 31}
    assert p["practice"] == {"2026-12-17": 600} and p["trainer_log"] == [["2026-12-17", "Am-Em", 31]]


def test_import_rejects_garbage(client):
    assert client.post("/api/my/import/", {"export": {"format": "other"}}, format="json").status_code == 400
    assert client.post("/api/my/import/", {"chordpro": ""}, format="json").status_code == 400
    assert APIClient().post("/api/my/import/", {"chordpro": BATCH}, format="json").status_code == 403


def test_progress_practice_and_trainer_log(client):
    ok = {"practice": {"2026-12-17": 900}, "trainer_log": [["2026-12-17", "Am-Em", 31]]}
    assert client.patch("/api/my/progress/", ok, format="json").status_code == 200
    data = client.get("/api/my/progress/").data
    assert data["practice"] == {"2026-12-17": 900} and data["trainer_log"] == [["2026-12-17", "Am-Em", 31]]
    for bad in ({"practice": {"вчера": 10}}, {"practice": {"2026-12-17": -5}}, {"trainer_log": [["2026-12-17", "Am-Em"]]}, {"trainer_log": "много"}):
        assert client.patch("/api/my/progress/", bad, format="json").status_code == 400, bad
