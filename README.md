<div align="center">

<img src="frontend/public/icon-512.png" width="112" alt="Иконка StrumLab">

# StrumLab

**Гитарный песенник и тренажёр для начинающих: аккорды, бои, уроки и свой путь от первого аккорда до свободной игры.**

Работает на телефоне без интернета. Внутри 126 хитов: кыргызские, казахские, русские и английские. Песню с amdm.ru, mychords.net или guitarsongs.club можно добавить по ссылке.

[![Скачать APK](https://img.shields.io/badge/Скачать-APK_для_Android-f0b03c?style=for-the-badge&logo=android&logoColor=white)](https://github.com/Atambek07/StrumLab/releases/latest/download/StrumLab.apk)

[![CI](https://github.com/Atambek07/StrumLab/actions/workflows/ci.yml/badge.svg)](https://github.com/Atambek07/StrumLab/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/Atambek07/StrumLab?color=f0b03c)](https://github.com/Atambek07/StrumLab/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Android 8.0+](https://img.shields.io/badge/Android-8.0%2B-3ddc84?logo=android&logoColor=white)
![Vue 3](https://img.shields.io/badge/Vue-3-42b883?logo=vuedotjs&logoColor=white)
![Django 5.2](https://img.shields.io/badge/Django-5.2-092e20?logo=django&logoColor=white)

</div>

<p align="center">
  <img src="docs/screenshots/my-songs.png" width="200" alt="Мои песни">
  <img src="docs/screenshots/song.png" width="200" alt="Страница песни">
  <img src="docs/screenshots/play.png" width="200" alt="Режим игры">
  <img src="docs/screenshots/path.png" width="200" alt="Мой путь">
</p>

---

## Содержание

- [Зачем это](#зачем-это)
- [Возможности](#возможности)
- [Скриншоты](#скриншоты)
- [Установка на Android](#установка-на-android)
- [Каталог песен](#каталог-песен)
- [Как устроено](#как-устроено)
- [Структура репозитория](#структура-репозитория)
- [Запуск для разработки](#запуск-для-разработки)
- [Сборка APK](#сборка-apk)
- [Тесты и CI](#тесты-и-ci)
- [Продакшен с сервером](#продакшен-с-сервером)
- [API](#api)
- [Формат песен (ChordPro)](#формат-песен-chordpro)
- [Резервная копия](#резервная-копия)
- [Дорожная карта](#дорожная-карта)
- [Участие в разработке](#участие-в-разработке)
- [Лицензия и авторские права](#лицензия-и-авторские-права)

---

## Зачем это

Обычный сценарий новичка: нашёл песню на сайте, а там баре F на втором аккорде, бой не указан, текст и аккорды разъезжаются на экране телефона. StrumLab закрывает это за один экран:

> **Открыл на телефоне → нашёл песню → играешь.**

- Песню без баре видно сразу, а сложные аккорды заменяются на простые (F → Fmaj7, Bm → Bm7, B → B7).
- Тон меняется кнопками − / +, капо подбирается под открытые аккорды.
- Бой и перебор можно послушать со звуком и метрономом.
- Есть уроки техники и теории, путь из 8 этапов и тренажёр смены аккордов.

## Возможности

### 🎵 Песни
| Функция | Что делает |
|---|---|
| **Мои песни** | Три полки: «Учу», «Умею», «Хочу». Сортировка: недавние, А–Я, сложность, «могу сыграть» (все аккорды знаешь). |
| **Поиск** | По названию и исполнителю, без кыргызской и казахской раскладки («козим» найдёт «Көзім»). Фильтры: популярные, язык (кыргызские, казахские, русские, английские), без баре, только мои аккорды, лёгкие. |
| **Страница песни** | Тон, капо, бой, темп. Схемы аккордов песни. Аккорды по частям: вступление, куплет, припев. Ссылка на источник текста. |
| **Транспонирование** | Сдвиг на полутон кнопками − / +, аккорды и схемы пересчитываются сразу. |
| **Без баре** | Метка на карточке: «без баре», «без баре с заменой» или список аккордов с баре. Замены включаются в настройках. |
| **Режим игры** | Полноэкранный автоскролл с регулировкой скорости, режим «по темпу» от BPM, крупный шрифт, экран не гаснет. |
| **Своя песня** | Вставь ссылку на песню с amdm.ru, mychords.net или guitarsongs.club и нажми «Загрузить»: название, исполнитель, аккорды и источник подставятся сами. Или вставь текст с любого сайта: аккорды над словами и строки вида «Intro: Am Dm» разбираются сами. |
| **Импорт пачкой** | Много песен за раз в формате ChordPro, с предпросмотром до сохранения. |
| **Сет-листы** | Свои подборки с порядком песен, например «для костра». |
| **Печать** | Страница песни печатается без лишнего интерфейса. |

### 🥁 Бои и переборы
- 6 боёв: шестёрка, шестёрка с глушением, четвёрка, восьмёрка, «Цой», вальсовый.
- 3 перебора.
- Каждый можно послушать: стрелки вниз/вверх, глушение «×», метроном с регулировкой темпа.

### 🎼 Аккорды
- Схемы открытых аккордов и аккордов с баре, включая m7b5, dim, m6, maj7, sus и add9.
- Отметка «умею» по нажатию. Из этих отметок работают фильтр «мои аккорды» и сортировка «могу сыграть».
- Несколько аппликатур для одного аккорда: выбираешь удобную.
- Нотация Си: B или H (немецкая).

### 📚 Учёба — 14 уроков
| Техника | Теория |
|---|---|
| Глушение | Как устроена гитара |
| Как зажать баре | Как читать схему |
| Смена аккордов | Ритм и доли |
| Бас + удар | Мажор и минор |
| Медиатор или пальцы | Тональность, транспонирование, капо |
| G тремя способами | Настройка гитары |
| Ритм с паузой | Как подобрать песню на слух |

Тренажёры:
- **«Смена аккордов за минуту»:** 6 пар (Am ↔ Em, C ↔ G, F ↔ C…), рекорды сохраняются.
- **«Бой с метрономом»:** темп от 40 до 160 BPM.

### 🗺️ Мой путь
8 этапов:

1. Старт
2. Первые бои
3. Глушение и восьмёрка
4. Обход баре
5. Малое баре
6. Полное баре
7. Переборы
8. Свободная игра

Также на экране:
- задание на сегодня;
- график занятий по дням недели и цель в минутах (30 / 60 / 120 / 180);
- серия дней подряд;
- счётчики «Умею / Учу / Хочу».

### ⚙️ Настройки
Тёмная и светлая тема, размер текста песни, нотация Си, замены для баре, резервная копия в файл и восстановление, импорт.

## Скриншоты

Снято на офлайн-сборке (как в APK), тёмная тема, экран 390×844.

### Песни

| Мои песни | Поиск | Песня | Режим игры |
|:-:|:-:|:-:|:-:|
| <img src="docs/screenshots/my-songs.png" width="200" alt="Мои песни"> | <img src="docs/screenshots/search.png" width="200" alt="Поиск"> | <img src="docs/screenshots/song.png" width="200" alt="Песня"> | <img src="docs/screenshots/play.png" width="200" alt="Режим игры"> |

### Бои, аккорды и своя песня

| Бои и переборы | Разбор боя | Аккорды | Песня по ссылке |
|:-:|:-:|:-:|:-:|
| <img src="docs/screenshots/strums.png" width="200" alt="Бои и переборы"> | <img src="docs/screenshots/strum.png" width="200" alt="Разбор боя"> | <img src="docs/screenshots/chords.png" width="200" alt="Аккорды"> | <img src="docs/screenshots/add-song.png" width="200" alt="Песня по ссылке"> |

### Учёба и прогресс

| Учёба | Урок | Тренажёр | Мой путь |
|:-:|:-:|:-:|:-:|
| <img src="docs/screenshots/study.png" width="200" alt="Учёба"> | <img src="docs/screenshots/lesson.png" width="200" alt="Урок"> | <img src="docs/screenshots/trainer.png" width="200" alt="Тренажёр"> | <img src="docs/screenshots/path.png" width="200" alt="Мой путь"> |

### Ещё

| Сет-листы | Настройки |
|:-:|:-:|
| <img src="docs/screenshots/setlists.png" width="200" alt="Сет-листы"> | <img src="docs/screenshots/settings.png" width="200" alt="Настройки"> |

## Установка на Android

1. Скачай **[StrumLab.apk](https://github.com/Atambek07/StrumLab/releases/latest/download/StrumLab.apk)** со страницы [Releases](https://github.com/Atambek07/StrumLab/releases).
2. Открой файл. Android спросит разрешение на установку из этого источника (браузера или «Файлов»): **Настройки → Разрешить из этого источника**.
3. Нажми **Установить**. Play Защита может предупредить о неизвестном разработчике: **Подробнее → Всё равно установить**.
4. Готово. Интернет не нужен: все данные хранятся на телефоне.

| Требование | Значение |
|---|---|
| Android | 8.0 (API 26) и новее |
| Разрешения | Нет. Резервная копия сохраняется в папку «Документы». |
| Интернет | Не нужен. Только кнопка «Открыть источник» ведёт на сайт. |

> **Обновление:** установи новый APK поверх старого, данные сохранятся. Перед удалением приложения сделай резервную копию: удаление стирает данные.

## Каталог песен

126 песен, которые знают и поют:

| Язык | Песен | Например |
|---|:-:|---|
| Кыргызские | 47 | «Кечки Бишкек», «Жалынам», «Саратан», «Токтогулга кетесиңби?», «Энекем», «Аселдейим», «Садагам» |
| Казахские | 19 | «Көзімнің қарасы», «Алматы түні», «Арыс жағасында», «Той жыры», «Елім-ай», «Үкілі қамшат» |
| Русские | 32 | «Звезда по имени Солнце», «Выхода нет», «Полковнику никто не пишет», «Лесник», «Районы-кварталы», «Медина» |
| Английские | 28 | «Wonderwall», «Let It Be», «Hotel California», «Perfect», «Hallelujah», «Zombie», «Wind of Change» |

- Для каждой песни хранятся **только аккорды по частям**, тон, бой, сложность и **ссылка на источник**. Текстов песен нет: см. [авторские права](#лицензия-и-авторские-права).
- Аккорды — примерный подбор по открытым источникам (amdm.ru, mychords.net, guitarsongs.club). Редкие аккорды (sus, add9) упрощены до тех, у которых есть схема. Бой по умолчанию — «шестёрка» с пометкой «предложен». Перед игрой сверь на слух.
- Источник каталога: `backend/songs/data/` (`kyrgyz.json`, `kazakh.json`, `russian.json`, `english.json`) и команда `seed`. Для офлайн-приложения каталог выгружается в `frontend/src/content/catalog.json` командой `export_catalog`.

Хочешь добавить песню в общий каталог? См. [Участие в разработке](#участие-в-разработке).

## Как устроено

```mermaid
flowchart LR
    subgraph Phone["📱 Android APK (Capacitor)"]
        UI["Vue 3 + Pinia"] --> API["lib/api.js"]
        API -- "VITE_LOCAL=1" --> Local["lib/local.js<br/>localStorage"]
        Local --> Cat["content/catalog.json"]
        Local --> FS["Capacitor Filesystem<br/>резервная копия"]
    end
    subgraph Server["🖥️ Веб-версия (опционально)"]
        API2["lib/api.js"] -- "fetch /api" --> DRF["Django REST"]
        DRF --> DB[("SQLite / PostgreSQL")]
    end
```

- **Один фронтенд, два режима.** `lib/api.js` решает, куда идёт запрос. При `VITE_LOCAL=1` (сборка APK) вызовы уходят в `lib/local.js`: это тот же API, но данные хранятся в `localStorage` телефона. Без флага запросы идут на Django.
- **Логика аккордов продублирована** на Python (`backend/songs/chordpro.py`) и JS (`frontend/src/lib/chords.js`): разбор ChordPro, транспонирование, определение баре и замен. Меняешь одну — меняй обе и запускай оба набора тестов.
- **Звук** боёв и метронома синтезируется через Web Audio (`lib/audio.js`), аудиофайлов нет.
- **Дизайн:** тёмная тема по умолчанию, акцент янтарный `#f0b03c` на `#14100d`. Живой прототип лежит в `design/prototype.html`, холст экранов — в `design/mockups.html`.

### Стек
| Слой | Технологии |
|---|---|
| Фронтенд | Vue 3.5, Vue Router 4, Pinia 3, Vite 7, Vitest 3 |
| Мобильное приложение | Capacitor 9 (Android), `@capacitor/filesystem` |
| Бэкенд | Python 3.12, Django 5.2, Django REST Framework 3.16, WhiteNoise |
| База данных | SQLite локально, PostgreSQL через `DATABASE_URL` |
| CI | GitHub Actions: pytest, проверка миграций, vitest, сборка |

## Структура репозитория

```
StrumLab/
├── backend/                  # Django: API, админка, каталог
│   ├── config/               # settings, urls, wsgi; переменные из окружения
│   ├── songs/                # песни, аккорды, бои, замены, ChordPro-парсер
│   │   ├── chordpro.py       # разбор, транспонирование, баре (зеркало chords.js)
│   │   ├── data/             # каталог по языкам: аккорды по частям + источник
│   │   └── management/commands/
│   │       ├── seed.py           # наполнить базу: аккорды, бои, песни
│   │       └── export_catalog.py # выгрузить каталог для офлайн-APK
│   └── learning/             # мои песни, мои аккорды, прогресс, сет-листы, вход
├── frontend/                 # Vue 3 SPA
│   ├── src/
│   │   ├── views/            # 19 экранов (MySongs, Song, Play, Trainer, Path…)
│   │   ├── components/       # SongCard, ChordDiagram, StrumRow, BarChart…
│   │   ├── stores/           # Pinia: library, auth, progress
│   │   ├── lib/              # api, local (офлайн), chords, audio, backup, path
│   │   └── content/          # catalog.json, learning.js (уроки, путь, пары)
│   ├── android/              # Capacitor Android-проект (kg.strumlab.app)
│   └── capacitor.config.json
├── design/                   # прототип и макеты
├── docs/                     # описание продукта, скриншоты
└── .github/workflows/ci.yml
```

## Запуск для разработки

**Требования:** Python 3.12 и [uv](https://docs.astral.sh/uv/), Node.js 24, npm. Для APK дополнительно нужны JDK 21+ и Android SDK (проще всего поставить Android Studio).

### Бэкенд
```bash
cd backend
uv venv --python 3.12 .venv
uv pip install --python .venv/bin/python -r requirements.txt
cp .env.example .env
export $(grep -v '^#' .env | xargs)
DJANGO_DEBUG=1 .venv/bin/python manage.py migrate
DJANGO_DEBUG=1 .venv/bin/python manage.py seed        # аккорды, бои, песни
DJANGO_DEBUG=1 .venv/bin/python manage.py runserver 127.0.0.1:8000
```

### Фронтенд
```bash
cd frontend
npm ci
npm run dev          # http://localhost:5173, /api проксируется на Django
```

Для **офлайн-режима без бэкенда** запусти фронтенд так:
```bash
cd frontend
VITE_LOCAL=1 npm run dev
```

Локальный тестовый пользователь (только для `localhost`): `demo` / `Gitara-demo-2026`. Админка: создай пользователя через `createsuperuser` и открой `/admin/`.

### Переменные окружения (`backend/.env`)
| Переменная | Назначение |
|---|---|
| `DJANGO_DEBUG` | `1` для разработки |
| `DJANGO_SECRET_KEY` | обязательна в продакшене |
| `DJANGO_ALLOWED_HOSTS` | хосты через запятую |
| `DJANGO_CSRF_TRUSTED_ORIGINS` | origin фронтенда через запятую |
| `DATABASE_URL` | PostgreSQL. Если не задана, используется SQLite |

## Сборка APK

```bash
# 1. Если менялся каталог, выгрузи его из базы
cd backend && DJANGO_DEBUG=1 .venv/bin/python manage.py export_catalog

# 2. Офлайн-сборка фронтенда → frontend/dist-apk
cd ../frontend && npm run build:apk

# 3. Перенести сборку в Android-проект
npx cap sync android

# 4. Собрать APK
cd android
JAVA_HOME=/opt/android-studio/jbr ANDROID_HOME=$HOME/Android/Sdk ./gradlew assembleDebug
# → app/build/outputs/apk/debug/app-debug.apk
```

Проект можно открыть и в Android Studio: `npx cap open android`.

## Тесты и CI

```bash
cd backend && .venv/bin/python -m pytest -q     # 36 тестов: парсер, API, импорт, права
cd frontend && npm test                          # 25 тестов: аккорды, офлайн-API, звук, путь
```

GitHub Actions (`.github/workflows/ci.yml`) запускается на каждый push и PR. Проверки:
- pytest;
- `makemigrations --check` (нет забытых миграций);
- vitest;
- production-сборка фронтенда.

## Продакшен с сервером

Всё работает как один сервис:
1. `npm run build` в `frontend/`;
2. `collectstatic` в `backend/`;
3. Django через WhiteNoise отдаёт и API, и Vue.

Нужны переменные `DJANGO_SECRET_KEY`, `DJANGO_ALLOWED_HOSTS`, `DJANGO_CSRF_TRUSTED_ORIGINS` и `DATABASE_URL`.

## API

| Метод | Путь | Что |
|---|---|---|
| GET | `/api/songs/?q=&popular=1&no_barre=1&my_chords=1&lang=ky&level=easy&own=1` | каталог и свои песни |
| GET/POST/PATCH/DELETE | `/api/songs/{id}/` | песня; в поле `raw` можно передать текст с сайта, он разберётся сам |
| GET/POST/PATCH/DELETE | `/api/my/songs/` | статус «хочу / учу / умею», тон, капо, заметки, своя сложность, «проверено», последнее открытие |
| GET/PUT | `/api/my/chords/` | аккорды «умею» |
| GET/POST/PATCH/DELETE | `/api/my/setlists/` | сет-листы: название и порядок песен (`song_ids`) |
| POST | `/api/songs/{id}/share/` | ссылка «поделиться» (токен) |
| GET / POST | `/api/share/{token}/`, `/api/share/{token}/copy/` | песня по ссылке без входа (только аккорды и бой); «добавить себе» |
| GET/PATCH | `/api/my/progress/` | путь, уроки, рекорды, журнал тренажёра, минуты по дням, серия, настройки |
| GET | `/api/my/export/` | резервная копия одним файлом |
| POST | `/api/my/import/` | `{chordpro, dry_run, language, status}` для пачки песен (`{title: …}` разделяет песни); `{export}` для восстановления из копии |
| GET | `/api/chords/`, `/api/strums/`, `/api/substitutions/` | справочники |
| POST / GET | `/api/auth/login/`, `register/`, `logout/`; `me/` | вход |

## Формат песен (ChordPro)

Своя песня или импорт принимают [ChordPro](https://www.chordpro.org/) или обычный текст с аккордами над строками:

```
{title: Моя песня}
{artist: Исполнитель}
{key: Am}

{start_of_verse}
[Am]Строка [Dm]куплета
[E]Ещё [Am]строка
{end_of_verse}

{start_of_chorus}
[F]При[G]пев [C]...
{end_of_chorus}
```

Поддерживаемые аккорды:
- мажор и минор;
- 6, 7, 9, maj7, m7, m7b5;
- dim, aug;
- sus2, sus4, add9;
- басы через слеш (`C/G`).

Нотация Си: B или H.

## Резервная копия

**Настройки → Резервная копия всех песен** сохраняет файл `strumlab-ГГГГ-ММ-ДД.json`:
- на Android — в папку «Документы»;
- в браузере — скачиванием.

В копию входят свои песни, статусы, аккорды «умею», прогресс, сет-листы и настройки. Восстановление: **Настройки → Импорт → выбрать файл**. Индикатор показывает ход восстановления.

## Дорожная карта

- [x] Песни, аккорды, транспонирование, режим игры
- [x] Бои и переборы со звуком, метроном
- [x] Уроки, путь из 8 этапов, тренажёр
- [x] Офлайн-APK для Android
- [x] 126 хитов на четырёх языках
- [x] Своя иконка приложения
- [x] Добавление песни по ссылке с amdm.ru, mychords.net и guitarsongs.club
- [ ] Шрифты внутри APK (сейчас без интернета подставляются системные)
- [ ] Синхронизация между устройствами через сервер
- [ ] Подписанный release-APK и публикация в Google Play
- [ ] Больше песен (в том числе «Кино» и «Наутилус» с полными подборами) и сверка аккордов на слух

## Участие в разработке

1. Сделай форк и создай ветку: `git checkout -b feat/моя-фича`.
2. Пиши тесты: `pytest` для бэкенда, `vitest` для фронтенда. CI должен быть зелёным.
3. Меняешь разбор аккордов — правь **обе** реализации: `chordpro.py` и `chords.js`.
4. Коммиты в стиле [Conventional Commits](https://www.conventionalcommits.org/ru/): `feat(songs): …`, `fix(chords): …`.
5. Открой Pull Request в `main`.

**Добавить песню в каталог:** допиши её в файл своего языка в `backend/songs/data/`. Нужны название, исполнитель, тон, аккорды по частям, бой, сложность и `source_url`. **Без текста песни.**

Ошибки и идеи пиши в [Issues](https://github.com/Atambek07/StrumLab/issues).

## Лицензия и авторские права

Код распространяется по лицензии **[MIT](LICENSE)** © 2026 Atambek.

Тексты песен принадлежат их авторам, поэтому **StrumLab их не хранит и не распространяет**. В каталоге есть только последовательности аккордов (подбор для обучения) и ссылки на источники. Если ты правообладатель и хочешь убрать песню из каталога, открой Issue, и она будет удалена.
