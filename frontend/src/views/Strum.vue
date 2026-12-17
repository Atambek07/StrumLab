<script setup>
import StateBox from '../components/StateBox.vue'
import { onBeforeUnmount, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Icon from '../components/Icon.vue'
import StrumHand from '../components/StrumHand.vue'
import StrumRow from '../components/StrumRow.vue'
import { createBeat } from '../lib/audio'
import { getStrums } from '../lib/cache'
import { showName } from '../lib/chords'
import { usePractice } from '../lib/practice'
import { useProgress } from '../stores/progress'

const route = useRoute(), router = useRouter(), p = useProgress()
usePractice()
const s = ref(null), error = ref(''), bpm = ref(70), step = ref(-1), now = ref('Am'), started = ref(false), metro = ref(false)
const SEQS = ['Am Dm G C', 'Am', 'Em C G D']
const seq = ref(SEQS[0])
const beat = createBeat()
const loading = ref(true)
const load = () => { error.value = ''; loading.value = true; getStrums().then((all) => { s.value = all.find((x) => x.slug === route.params.slug); if (!s.value) error.value = 'Такого боя нет'; else bpm.value = s.value.default_bpm }).catch((e) => (error.value = e.message)).finally(() => (loading.value = false)) }
load()
const nowEl = ref(null)
function toggle() {
  if (beat.state.on) { beat.stop(); step.value = -1; return }
  started.value = true
  let last = ''
  beat.start(() => ({ pattern: s.value.steps, bpm: bpm.value, metronome: metro.value, chords: seq.value.split(' '), onStep: (i, ch) => {
    step.value = i
    if (ch !== last) { last = ch; now.value = ch; nowEl.value?.animate([{ transform: 'translateY(10px) scale(.9)', opacity: 0.2 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.34,1.56,.64,1)' }) }
  } }))
}
const setBpm = (d) => (bpm.value = Math.max(40, Math.min(160, bpm.value + d)))
onBeforeUnmount(() => beat.stop())
</script>
<template>
  <section class="view">
    <div class="body scroll">
      <div class="appbar"><button class="ib tap" aria-label="Назад" @click="router.back()"><Icon name="back" /></button><div class="t"><h1>{{ s?.name }}</h1><div>{{ s?.meter }} · {{ s?.level }}</div></div></div>
      <StateBox :loading="loading" :error="error" :retry="s ? null : load" />
      <template v-if="s">
        <div ref="nowEl" class="nowchord">{{ showName(now, p.settings.h) }}<small>{{ started ? '&nbsp;' : 'нажми ▶' }}</small></div>
        <StrumRow :pattern="s.steps" :active="step" big />
        <StrumHand :pattern="s.steps" :step="step" :bpm="bpm" />
        <p class="prose">↓ вниз · ↑ вверх · <b style="color:var(--warn)">×</b> глушение · Б бас · 1–3 струны · <b>·</b> пауза, рука не останавливается</p>
        <div class="box"><div class="tempo">
          <span class="step"><button class="tap" aria-label="Медленнее" @click="setBpm(-5)"><span>−</span></button></span>
          <div class="v">{{ bpm }}<small>BPM</small></div>
          <span class="step"><button class="tap" aria-label="Быстрее" @click="setBpm(5)"><span>+</span></button></span>
          <button class="pb go tap" style="margin-left:auto;height:56px;min-width:72px" :aria-label="beat.state.on ? 'Стоп' : 'Играть'" @click="toggle"><Icon :name="beat.state.on ? 'pause' : 'play'" /></button>
        </div>
          <div class="it-row" style="margin-top:6px"><span>Щелчки метронома<br /><small class="prose">на каждую долю, «раз» громче</small></span><button class="switch tap" role="switch" :aria-checked="metro" aria-label="Щелчки метронома" @click="metro = !metro" /></div>
        </div>
        <div class="box"><h5>Звучат аккорды</h5><div class="chips"><button v-for="q in SEQS" :key="q" class="chip tap" :class="{ on: seq === q }" @click="seq = q">{{ q.split(' ').join(' → ') }}</button></div></div>
        <div class="sound" :class="{ gone: started }"><Icon name="sound" style="flex:none;color:var(--accent)" /><div><b>Нажми ▶, чтобы включить звук.</b> На iPhone в беззвучном режиме звука не будет.</div></div>
        <p class="prose"><b>Как играть.</b> {{ s.how }}</p>
        <router-link to="/lesson/mute" class="lrow tap"><span class="ico"><Icon name="hand" /></span><span class="m"><b>Как глушить</b><small>Урок со звуком: так надо и так не надо</small></span><Icon name="chev" class="chev" /></router-link>
      </template>
    </div>
  </section>
</template>
