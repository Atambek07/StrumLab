<script setup>
import { computed } from 'vue'
import { chordSVG, shapeOf, showName } from '../lib/chords'

const props = defineProps({ name: String, shape: String, note: String, h: Boolean, noteWarn: Boolean })
const shp = computed(() => props.shape || shapeOf(props.name))
</script>
<template>
  <figure v-if="shp" class="cd">
    <figcaption>{{ showName(name, h) }}</figcaption>
    <span v-html="chordSVG(shp)" />
    <small v-if="note" :style="noteWarn ? '' : 'color:var(--mute)'">{{ note }}</small>
  </figure>
  <figure v-else class="cd nos"><figcaption>{{ showName(name, h) }}</figcaption><small>баре</small></figure>
</template>
