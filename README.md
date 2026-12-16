# StrumLab

Гитарный песенник для начинающих: свои песни с аккордами над словами, фильтр «без баре», подбор капо, транспонирование, бои и переборы, режим игры. PWA для телефона.

Стек (план): Django + DRF, PostgreSQL, Vue 3 + Vite + Pinia, vite-plugin-pwa.

## Структура
- `design/` — дизайн: `prototype.html` (живой прототип с анимациями), `mockups.html` (холст всех экранов), `app.css`/`app.js` (токены и логика аккордов). Запуск: `python3 -m http.server 5178 --directory design`. Тест: `node design/app.selftest.js`
- `docs/` — описание проекта и решения
- Figma (начато, только токены и палитра): https://www.figma.com/design/aMm5N3j0yWOUkt6W6QUVVa
