<script setup lang="ts">
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { onMounted, onUnmounted, ref, watch } from 'vue';

const props = defineProps<{
  latitude: number;
  longitude: number;
  title: string;
  city: string;
}>();

const mapEl = ref<HTMLElement | null>(null);
let map: L.Map | null = null;
let marker: L.Marker | null = null;

function createPinIcon(): L.DivIcon {
  return L.divIcon({
    className: 'jobhunt-pin-marker',
    html: '<div class="jobhunt-pin-dot is-selected"><span class="jobhunt-pin-core"></span></div>',
    iconSize: [28, 28],
    iconAnchor: [14, 28],
    popupAnchor: [0, -26],
  });
}

function buildPopupNode(title: string, city: string): HTMLElement {
  const wrapper = document.createElement('div');
  wrapper.className = 'text-xs leading-snug';
  const strong = document.createElement('p');
  strong.className = 'font-semibold';
  strong.textContent = title;
  const sub = document.createElement('p');
  sub.className = 'mt-0.5 text-slate-500';
  sub.textContent = city;
  wrapper.append(strong, sub);
  return wrapper;
}

function initOrUpdateMap(): void {
  if (!mapEl.value) return;

  if (!map) {
    map = L.map(mapEl.value, {
      center: [props.latitude, props.longitude],
      zoom: 13,
      scrollWheelZoom: false,
      attributionControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    marker = L.marker([props.latitude, props.longitude], { icon: createPinIcon() })
      .addTo(map)
      .bindPopup(buildPopupNode(props.title, props.city));
  } else {
    map.setView([props.latitude, props.longitude], 13);
    if (marker) {
      marker.setLatLng([props.latitude, props.longitude]);
      marker.setPopupContent(buildPopupNode(props.title, props.city));
    }
  }
}

onMounted(() => {
  initOrUpdateMap();
});

watch(
  () => [props.latitude, props.longitude, props.title, props.city] as const,
  () => {
    initOrUpdateMap();
  },
);

onUnmounted(() => {
  if (map) {
    map.remove();
    map = null;
    marker = null;
  }
});
</script>

<template>
  <div
    ref="mapEl"
    role="region"
    :aria-label="`Office location map for ${props.city}`"
    class="mt-3 h-48 w-full overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700"
  />
</template>
