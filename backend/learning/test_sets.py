import pytest
from django.contrib.auth import get_user_model
from django.core.management import call_command
from rest_framework.test import APIClient

from songs.models import Song

pytestmark = pytest.mark.django_db


@pytest.fixture
def client():
    call_command("seed", verbosity=0)
    c = APIClient()
    c.force_authenticate(get_user_model().objects.create_user("u", password="Strong-pass-123"))
    return c


def test_setlist_order_and_access(client):
    a, b = Song.objects.filter(owner=None)[:2]
    other = get_user_model().objects.create_user("o", password="Strong-pass-123")
    secret = Song.objects.create(title="Чужая", text="[Am]x", owner=other)
    assert client.post("/api/my/setlists/", {"name": "Костёр", "song_ids": [b.id, secret.id]}, format="json").status_code == 400
    assert client.post("/api/my/setlists/", {"name": "  ", "song_ids": []}, format="json").status_code == 400
    r = client.post("/api/my/setlists/", {"name": "Костёр", "song_ids": [b.id, a.id]}, format="json")
    assert r.status_code == 201 and [s["id"] for s in r.data["songs"]] == [b.id, a.id]
    a.delete()
    assert [s["id"] for s in client.get(f"/api/my/setlists/{r.data['id']}/").data["songs"]] == [b.id]
    stranger = APIClient()
    stranger.force_authenticate(other)
    assert stranger.get(f"/api/my/setlists/{r.data['id']}/").status_code == 404
