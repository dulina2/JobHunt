<script setup lang="ts">
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MarkerClusterGroup } from 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import type { JobMapPin } from '../../types/job';
import {
  formatRelativeDate,
  formatSalaryRange,
  formatWorkMode,
  SRI_LANKA_CITY_COORDS,
} from '../../utils/formatters';

const props = defineProps<{
  pins: JobMapPin[];
  loading: boolean;
  error: string;
  city: string;
  lat: number | null;
  lng: number | null;
  radiusKm: number;
}>();

const emit = defineEmits<{
  searchArea: [payload: { lat: number; lng: number; radiusKm: number }];
  retry: [];
  returnToList: [];
}>();

const router = useRouter();
const mapContainer = ref<HTMLElement | null>(null);
const selectedPinId = ref<number | null>(null);
const viewportDirty = ref(false);

let map: L.Map | null = null;
let clusterGroup: MarkerClusterGroup | null = null;
let radiusCircle: L.Circle | null = null;
let ignoreNextMove = false;
const markersById = new Map<number, L.Marker>();

const SRI_LANKA_CENTER: [number, number] = [7.8731, 80.7718];

const selectedPin = computed(
  () => props.pins.find((p) => p.id === selectedPinId.value) ?? props.pins[0] ?? null,
);

const activeCenter = computed<[number, number] | null>(() => {
  if (props.lat !== null && props.lng !== null) {
    return [props.lat, props.lng];
  }
  const cityKey = props.city.trim().toLowerCase();
  const hub = cityKey ? SRI_LANKA_CITY_COORDS[cityKey] : undefined;
  return hub ? [hub.lat, hub.lng] : null;
});

function createPinIcon(isSelected: boolean): L.DivIcon {
  return L.divIcon({
    className: 'jobhunt-pin-marker',
    html: isSelected
      ? '<div class="jobhunt-pin-dot is-selected"><span class="jobhunt-pin-core"></span></div>'
      : '<div class="jobhunt-pin-dot"><span class="jobhunt-pin-core"></span></div>',
    iconSize: [28, 28],
    iconAnchor: [14, 28],
    popupAnchor: [0, -26],
  });
}

function buildPopupElement(pin: JobMapPin): HTMLElement {
  const root = document.createElement('div');
  root.className = 'min-w-[200px] max-w-[240px] space-y-1.5 text-xs';

  const titleEl = document.createElement('p');
  titleEl.className = 'font-semibold leading-snug text-slate-900 dark:text-slate-100';
  titleEl.textContent = pin.title;

  const companyEl = document.createElement('p');
  companyEl.className = 'text-slate-600 dark:text-slate-300';
  companyEl.textContent = `${pin.companyName} · ${pin.city}`;

  const salaryEl = document.createElement('p');
  salaryEl.className = 'font-mono font-medium tabular-nums text-slate-800 dark:text-slate-200';
  salaryEl.textContent = formatSalaryRange(pin.salaryMin, pin.salaryMax, pin.salaryCurrency);

  const actionBtn = document.createElement('button');
  actionBtn.type = 'button';
  actionBtn.className =
    'mt-1 inline-flex items-center rounded-md bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-indigo-700';
  actionBtn.textContent = 'View role';
  actionBtn.addEventListener('click', () => {
    void router.push(`/jobs/${pin.id}`);
  });

  root.append(titleEl, companyEl, salaryEl, actionBtn);
  return root;
}

function renderMarkersAndBounds(fitBounds = true): void {
  if (!map || !clusterGroup) return;

  clusterGroup.clearLayers();
  markersById.clear();

  if (radiusCircle) {
    radiusCircle.remove();
    radiusCircle = null;
  }

  if (activeCenter.value) {
    radiusCircle = L.circle(activeCenter.value, {
      radius: Math.max(1, props.radiusKm) * 1000,
      color: '#4f46e5',
      weight: 1.5,
      opacity: 0.65,
      fillColor: '#4f46e5',
      fillOpacity: 0.08,
    }).addTo(map);
  }

  const latLngs: L.LatLngExpression[] = [];

  for (const pin of props.pins) {
    const marker = L.marker([pin.latitude, pin.longitude], {
      icon: createPinIcon(pin.id === selectedPinId.value),
      title: pin.title,
    });

    marker.bindPopup(() => buildPopupElement(pin));
    marker.on('click', () => {
      selectedPinId.value = pin.id;
      updateSelectedIcons();
    });

    clusterGroup.addLayer(marker);
    markersById.set(pin.id, marker);
    latLngs.push([pin.latitude, pin.longitude]);
  }

  if (fitBounds) {
    ignoreNextMove = true;
    if (radiusCircle) {
      map.fitBounds(radiusCircle.getBounds(), { padding: [24, 24], maxZoom: 13 });
    } else if (latLngs.length > 0) {
      const bounds = L.latLngBounds(latLngs);
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 13 });
    } else {
      map.setView(SRI_LANKA_CENTER, 7);
    }
    viewportDirty.value = false;
  }
}

function updateSelectedIcons(): void {
  for (const [id, marker] of markersById.entries()) {
    marker.setIcon(createPinIcon(id === selectedPinId.value));
  }
}

function focusPin(pin: JobMapPin): void {
  selectedPinId.value = pin.id;
  updateSelectedIcons();
  if (!map || !clusterGroup) return;

  const marker = markersById.get(pin.id);
  if (!marker) return;

  ignoreNextMove = true;
  clusterGroup.zoomToShowLayer(marker, () => {
    map?.panTo([pin.latitude, pin.longitude]);
    marker.openPopup();
  });
}

function handleSearchThisArea(): void {
  if (!map) return;
  const center = map.getCenter();
  const bounds = map.getBounds();
  const edgeDistanceMeters = center.distanceTo(bounds.getNorthEast());
  const computedRadiusKm = Math.max(5, Math.min(250, Math.round(edgeDistanceMeters / 1000)));
  viewportDirty.value = false;
  emit('searchArea', {
    lat: Number(center.lat.toFixed(4)),
    lng: Number(center.lng.toFixed(4)),
    radiusKm: computedRadiusKm,
  });
}

function handleResetView(): void {
  renderMarkersAndBounds(true);
}

onMounted(async () => {
  await nextTick();
  if (!mapContainer.value) return;

  map = L.map(mapContainer.value, {
    center: activeCenter.value ?? SRI_LANKA_CENTER,
    zoom: activeCenter.value ? 11 : 7,
    attributionControl: true,
  });

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 18,
  }).addTo(map);

  clusterGroup = new MarkerClusterGroup({
    maxClusterRadius: 48,
    showCoverageOnHover: false,
    spiderfyOnMaxZoom: true,
    iconCreateFunction(cluster) {
      const count = Number(cluster.getChildCount());
      return L.divIcon({
        html: `<div class="jobhunt-cluster-badge">${count}</div>`,
        className: 'jobhunt-cluster-marker',
        iconSize: L.point(36, 36),
      });
    },
  });

  map.addLayer(clusterGroup as unknown as L.Layer);

  map.on('moveend zoomend', () => {
    if (ignoreNextMove) {
      ignoreNextMove = false;
      return;
    }
    viewportDirty.value = true;
  });

  if (props.pins.length > 0 && selectedPinId.value === null) {
    selectedPinId.value = props.pins[0].id;
  }
  renderMarkersAndBounds(true);
});

watch(
  () => props.pins,
  (nextPins) => {
    if (nextPins.length > 0 && !nextPins.some((p) => p.id === selectedPinId.value)) {
      selectedPinId.value = nextPins[0].id;
    } else if (nextPins.length === 0) {
      selectedPinId.value = null;
    }
    renderMarkersAndBounds(true);
  },
);

watch(
  () => [props.city, props.lat, props.lng, props.radiusKm] as const,
  () => {
    renderMarkersAndBounds(true);
  },
);

onUnmounted(() => {
  if (map) {
    map.remove();
    map = null;
    clusterGroup = null;
    radiusCircle = null;
    markersById.clear();
  }
});
</script>

<template>
  <div class="space-y-4">
    <!-- Error Alert -->
    <div
      v-if="props.error"
      role="alert"
      class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
    >
      <span>{{ props.error }}</span>
      <button
        type="button"
        class="rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200"
        @click="emit('retry')"
      >
        Retry
      </button>
    </div>

    <div class="grid gap-4 lg:grid-cols-12 lg:items-stretch">
      <!-- Interactive Leaflet Map Surface -->
      <div
        class="relative overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-7 dark:border-slate-800 dark:bg-slate-900"
      >
        <div
          ref="mapContainer"
          role="region"
          aria-label="Interactive job map with marker clusters"
          class="h-[440px] w-full lg:h-[560px]"
        />

        <!-- Top Map Controls -->
        <div
          class="pointer-events-none absolute top-3 right-3 left-14 z-10 flex flex-wrap items-center justify-between gap-2"
        >
          <span
            class="pointer-events-auto rounded-lg border border-slate-200 bg-white/95 px-3 py-1.5 font-mono text-xs font-medium text-slate-700 tabular-nums shadow-sm backdrop-blur-xs dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-200"
          >
            {{ props.pins.length }} pinned
            {{ props.pins.length === 1 ? 'vacancy' : 'vacancies' }}
          </span>

          <div class="pointer-events-auto flex items-center gap-2">
            <button
              v-if="viewportDirty"
              type="button"
              class="min-h-9 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap text-white shadow-md transition hover:bg-indigo-700"
              @click="handleSearchThisArea"
            >
              Search this area
            </button>
            <button
              type="button"
              class="min-h-9 rounded-lg border border-slate-200 bg-white/95 px-3 py-1.5 text-xs font-medium whitespace-nowrap text-slate-700 shadow-sm transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-200 dark:hover:bg-slate-800"
              @click="handleResetView"
            >
              Fit pins
            </button>
          </div>
        </div>

        <!-- Loading Overlay -->
        <div
          v-if="props.loading"
          class="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-white/60 backdrop-blur-[1px] dark:bg-slate-950/60"
        >
          <span
            class="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            Updating map pins...
          </span>
        </div>
      </div>

      <!-- Synchronized Pinned Roles Sidebar -->
      <aside
        aria-label="Pinned jobs list"
        class="flex h-[440px] flex-col rounded-xl border border-slate-200 bg-white lg:col-span-5 lg:h-[560px] dark:border-slate-800 dark:bg-slate-900"
      >
        <div
          class="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800"
        >
          <h2 class="text-sm font-semibold text-slate-900 dark:text-white">Mapped Vacancies</h2>
          <button
            type="button"
            class="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
            @click="emit('returnToList')"
          >
            Switch to list
          </button>
        </div>

        <div
          v-if="!props.loading && props.pins.length === 0"
          class="flex flex-1 flex-col items-center justify-center p-6 text-center"
        >
          <p class="text-sm font-semibold text-slate-900 dark:text-white">
            No geocoded jobs match these filters
          </p>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Remote-only positions without an office coordinate appear in List view.
          </p>
          <button
            type="button"
            class="mt-4 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            @click="emit('returnToList')"
          >
            View all results in list
          </button>
        </div>

        <div v-else class="flex-1 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
          <div
            v-for="pin in props.pins"
            :key="pin.id"
            class="cursor-pointer px-4 py-3.5 transition-colors"
            :class="
              selectedPin?.id === pin.id
                ? 'bg-indigo-50/80 dark:bg-indigo-950/40'
                : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
            "
            @click="focusPin(pin)"
          >
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <h3 class="truncate text-sm font-semibold text-slate-900 dark:text-white">
                  {{ pin.title }}
                </h3>
                <p class="mt-0.5 truncate text-xs text-slate-600 dark:text-slate-400">
                  {{ pin.companyName }} · {{ pin.city }} · {{ formatWorkMode(pin.workMode) }}
                </p>
              </div>
              <span
                v-if="pin.distanceKm !== null"
                class="shrink-0 font-mono text-xs text-indigo-600 tabular-nums dark:text-indigo-400"
              >
                {{ pin.distanceKm }} km
              </span>
            </div>

            <div class="mt-2 flex items-center justify-between gap-2 text-xs">
              <span class="font-mono font-medium text-slate-800 tabular-nums dark:text-slate-200">
                {{ formatSalaryRange(pin.salaryMin, pin.salaryMax, pin.salaryCurrency) }}
              </span>
              <div class="flex items-center gap-3">
                <span class="font-mono text-slate-400 tabular-nums">
                  {{ formatRelativeDate(pin.postedAt) }}
                </span>
                <RouterLink
                  :to="`/jobs/${pin.id}`"
                  class="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                  @click.stop
                >
                  Open &rarr;
                </RouterLink>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </div>
  </div>
</template>
