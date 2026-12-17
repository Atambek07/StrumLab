# StrumLab

Гитарный песенник для начинающих: свои песни с аккордами над словами, фильтр «без баре», подбор капо, транспонирование, бои и переборы со звуком, уроки техники и теории, путь развития и тренажёр смены аккордов. Сайт для телефона (PWA — следующий шаг).

## Стек
- `backend/` — Django 5.2, DRF, сессии Django; SQLite локально, PostgreSQL через `DATABASE_URL`.
- `frontend/` — Vue 3, Vite, Pinia, Vue Router, Vitest.
- `design/` — дизайн: `prototype.html` (живой прототип), `mockups.html` (холст экранов), `app.css`/`app.js`.
- Логика аккордов продублирована: `backend/songs/chordpro.py` и `frontend/src/lib/chords.js`. Меняй обе и запускай оба набора тестов.

## Запуск для разработки
```bash
cd backend
uv venv --python 3.12 .venv && uv pip install --python .venv/bin/python -r requirements.txt
cp .env.example .env   # переменные читаются из окружения: export $(grep -v '^#' .env | xargs)
DJANGO_DEBUG=1 .venv/bin/python manage.py migrate
DJANGO_DEBUG=1 .venv/bin/python manage.py seed        # аккорды, бои, популярные песни
DJANGO_DEBUG=1 .venv/bin/python manage.py runserver 127.0.0.1:8000
```
```bash
cd frontend && npm ci && npm run dev   # http://localhost:5173, /api проксируется на Django
```
Локальный тестовый пользователь (только для `localhost`): `demo` / `Gitara-demo-2026`. Админка: `createsuperuser`, затем `/admin/`.

## Тесты
```bash
cd backend && .venv/bin/python -m pytest -q
cd frontend && npm test
```

## Продакшен (один сервис)
`npm run build` в `frontend/` → `collectstatic` в `backend/` → Django отдаёт и API, и Vue (WhiteNoise). Нужны `DJANGO_SECRET_KEY`, `DJANGO_ALLOWED_HOSTS`, `DJANGO_CSRF_TRUSTED_ORIGINS`, `DATABASE_URL`.

## API
| Метод | Путь | Что |
|---|---|---|
| GET | `/api/songs/?q=&popular=1&no_barre=1&my_chords=1&lang=ky&level=easy&own=1` | каталог + свои песни |
| GET/POST/PATCH/DELETE | `/api/songs/{id}/` | песня; `raw` — текст с сайта, разберётся сам |
| GET/POST/PATCH/DELETE | `/api/my/songs/` | статусы «хочу / учу / умею», тон, капо, заметки, своя сложность, «проверено», последнее открытие |
| GET/PUT | `/api/my/chords/` | аккорды «умею» |
| GET/POST/PATCH/DELETE | `/api/my/setlists/` | сет-листы: название и порядок песен (`song_ids`) |
| POST | `/api/songs/{id}/share/` | ссылка «поделиться» (токен) |
| GET / POST | `/api/share/{token}/`, `/api/share/{token}/copy/` | песня по ссылке без входа — только аккорды и бой; «добавить себе» |
| GET/PATCH | `/api/my/progress/` | дорога, уроки, рекорды, журнал тренажёра, минуты занятий по дням, серия дней, настройки |
| GET | `/api/my/export/` | резервная копия одним файлом |
| POST | `/api/my/import/` | `{chordpro, dry_run, language, status}` — песни пачкой (`{title: …}` разделяет); `{export}` — восстановление из копии |
| GET | `/api/chords/`, `/api/strums/`, `/api/substitutions/` | справочники |
| POST | `/api/auth/login/`, `register/`, `logout/`; GET `me/` | вход |

Описание продукта: https://claude.ai/artifact/NqwfKnrB4TnigwZiWvGeYT
