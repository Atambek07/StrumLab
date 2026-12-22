<script setup>
import { computed } from 'vue'
import Icon from '../components/Icon.vue'
import { LESSONS } from '../content/learning'
import { useProgress } from '../stores/progress'

const p = useProgress()
const next = computed(() => Object.entries(LESSONS).find(([id, l]) => l.kind === 'tech' && !p.lessons.includes(id)) || Object.entries(LESSONS).find(([id]) => !p.lessons.includes(id)))
const HUB = [['/strums', 'strum', 'Бои и переборы', 'Схемы со звуком, счётом и темпом'], ['/lessons/tech', 'hand', 'Техника', 'Глушение, баре, смена аккордов'], ['/chords', 'chords', 'Аккорды', 'Схемы, «умею», замены баре'], ['/lessons/theory', 'theory', 'Теория', 'Строй, доли, мажор и минор, капо']]
</script>
<template>
  <section class="view tabbed">
    <div class="body scroll">
      <div class="appbar"><h1>Учёба</h1></div>
      <router-link v-if="next" :to="`/lesson/${next[0]}`" class="resume tap"><span class="ico"><Icon name="play" /></span><span class="m"><small>Продолжить</small><b>{{ next[1].t }}</b><small>{{ next[1].sub }} · {{ next[1].min }} мин</small></span><Icon name="chev" class="chev" /></router-link>
      <div v-else class="resume"><span class="m"><b>Все уроки пройдены</b><small>Переходи к упражнениям в «Пути»</small></span></div>
      <div class="hub">
        <router-link v-for="([to, icon, t, s], i) in HUB" :key="to" :to="to" class="hcard tap" :style="{ animation: `rise .36s ${40 + i * 45}ms var(--ease) backwards` }"><span class="ico"><Icon :name="icon" /></span><b>{{ t }}</b><small>{{ s }}</small></router-link>
      </div>
      <div class="sec-h">Тренажёры</div>
      <router-link to="/trainer/Am,Em" class="lrow tap"><span class="ico"><Icon name="timer" /></span><span class="m"><b>Смена аккордов за минуту</b><small>{{ p.best['Am-Em'] ? `Рекорд Am ↔ Em: ${p.best['Am-Em']} смен` : 'Am ↔ Em, C ↔ G, F ↔ C' }}</small></span><Icon name="chev" class="chev" /></router-link>
      <router-link to="/tuner" class="lrow tap"><span class="ico"><Icon name="sound" /></span><span class="m"><b>Тюнер</b><small>Настрой гитару: дёрни струну — стрелка покажет</small></span><Icon name="chev" class="chev" /></router-link>
      <router-link to="/check" class="lrow tap"><span class="ico"><Icon name="sound" /></span><span class="m"><b>Проверка аккорда на слух</b><small>Микрофон слышит, какая струна не звучит</small></span><Icon name="chev" class="chev" /></router-link>
      <router-link to="/strum/six" class="lrow tap"><span class="ico"><Icon name="strum" /></span><span class="m"><b>Бой с метрономом</b><small>Шестёрка, темп от 40 до 160</small></span><Icon name="chev" class="chev" /></router-link>
    </div>
  </section>
</template>
