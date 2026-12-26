import './styles.css';
import { config, observationsUrl, translateUrl } from './config.js';

const app = document.querySelector('#app');
const modalRoot = document.querySelector('#modal-root');
const toastRoot = document.querySelector('#toast-root');

const ICONS = {
  leaf: '<path d="M20.5 3.5C11.7 3.5 5 7.6 5 14.8c0 2.4.7 4.4 2 5.9 2.8-4.7 6.4-7.4 10.8-9.3-3.6 2.8-6.5 6.5-7.9 11.3 6.4-.4 10-4.7 10.6-19.2Z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  pin: '<path d="M12 21s7-5.3 7-11a7 7 0 1 0-14 0c0 5.7 7 11 7 11Z"/><circle cx="12" cy="10" r="2.5"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 11h18"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>',
  pencil: '<path d="M4 20h4l10-10-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-4-4L5 21"/>',
  video: '<rect x="3" y="5" width="14" height="14" rx="2"/><path d="m17 10 4-2v8l-4-2"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  alert: '<path d="M12 3 2 21h20L12 3Z"/><path d="M12 10v5M12 18h.01"/>',
  cloud: '<path d="M7 18h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6 9.5 4.5 4.5 0 0 0 7 18Z"/>',
  database: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>',
  code: '<path d="m9 18-6-6 6-6M15 6l6 6-6 6"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 6.7M20 4v7h-7"/>',
  spark: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3Z"/>',
  camera: '<path d="M4 7h3l1.5-2h7L17 7h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="3.5"/>',
  film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>'
};

function icon(name, className = '') {
  const path = ICONS[name] || ICONS.info;
  return `<svg${className ? ` class="${className}"` : ''} viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function uid() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `obs-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

const state = {
  observations: [],
  loading: true,
  error: null,
  query: '',
  sort: 'newest',
  modal: null,
  detail: null,
  form: null,
  deleting: null,
  lastFocus: null,
  loadSequence: 0
};

const LANGUAGE_NAMES = {
  fr: 'French',
  ga: 'Irish',
  es: 'Spanish',
  de: 'German',
  it: 'Italian'
};

const SPECIES_SUGGESTIONS = [
  'Vulpes vulpes',
  'Parus major',
  'Cervus elaphus',
  'Lutra lutra',
  'Alcedo atthis',
  'Lepus timidus',
  'Tyto alba',
  'Sciurus vulgaris',
  'Erinaceus europaeus',
  'Phoca vitulina'
];

function cleanObservation(raw) {
  if (!raw || typeof raw !== 'object') return {};
  const copy = { ...raw };
  Object.keys(copy).forEach((key) => {
    if (key.startsWith('_')) delete copy[key];
  });
  return copy;
}

function normalizeObservation(raw) {
  const observation = cleanObservation(raw);
  observation.id = observation.id || observation.observationId || '';
  observation.observationId = observation.observationId || observation.id;
  observation.observationTitle = observation.observationTitle || 'Untitled observation';
  observation.speciesTag = observation.speciesTag || 'Unidentified';
  observation.observationNotes = observation.observationNotes || '';
  observation.locationName = observation.locationName || '';
  observation.mediaAssets = Array.isArray(observation.mediaAssets) ? observation.mediaAssets : [];
  return observation;
}

function mediaOf(observation) {
  return observation?.mediaAssets?.[0] || null;
}

function mediaUrlOf(observation) {
  const media = mediaOf(observation);
  return media?.blobFileLocator || media?.url || '';
}

function thumbnailUrlOf(observation) {
  const media = mediaOf(observation);
  const original = mediaUrlOf(observation);
  if (media && String(media.mediaType || '').startsWith('video/')) {
    return observation?.thumbnailUrl || '';
  }
  return observation?.thumbnailUrl || original;
}

function isVideoObservation(observation) {
  return String(mediaOf(observation)?.mediaType || '').startsWith('video/');
}

function asDate(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function timestampOf(observation) {
  const date = asDate(observation?.observationTimestamp) || asDate(observation?.createdAt);
  return date ? date.getTime() : 0;
}

function formatDate(value) {
  const date = asDate(value);
  if (!date) return 'Undated';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  }).format(date);
}

function formatDateTime(value) {
  const date = asDate(value);
  if (!date) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date);
}

function toDatetimeLocal(value) {
  const date = asDate(value) || new Date();
  const pad = (number) => String(number).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatBytes(bytes) {
  const number = Number(bytes);
  if (!Number.isFinite(number) || number <= 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = number;
  let index = 0;
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index += 1;
  }
  return `${value.toFixed(index === 0 || value >= 10 ? 0 : 1)} ${units[index]}`;
}

function locationText(observation) {
  if (observation?.locationName) return observation.locationName;
  const gps = observation?.gpsLocation;
  if (gps && Number.isFinite(Number(gps.lat)) && Number.isFinite(Number(gps.lon))) {
    return `${Number(gps.lat).toFixed(3)}, ${Number(gps.lon).toFixed(3)}`;
  }
  return 'Location not specified';
}

function coordinatesText(observation) {
  const gps = observation?.gpsLocation;
  if (gps && Number.isFinite(Number(gps.lat)) && Number.isFinite(Number(gps.lon))) {
    return `${Number(gps.lat).toFixed(4)}, ${Number(gps.lon).toFixed(4)}`;
  }
  return 'Not provided';
}

function safeFilePart(filename) {
  const cleaned = String(filename || 'media')
    .normalize('NFKD')
    .replace(/[^\w.\-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
  return (cleaned || 'media').slice(-80);
}

function inferMime(filename, provided) {
  if (provided) return provided;
  const extension = String(filename || '').split('.').pop()?.toLowerCase();
  const map = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    gif: 'image/gif',
    mp4: 'video/mp4',
    webm: 'video/webm',
    mov: 'video/quicktime'
  };
  return map[extension] || 'application/octet-stream';
}

function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('The selected file could not be read.'));
    reader.readAsDataURL(file);
  });
}

async function requestJson(url, options = {}) {
  if (!url) throw new Error('The API URL is not configured for this build.');
  let response;
  try {
    response = await fetch(url, options);
  } catch (error) {
    throw new Error(`Network error while contacting the API: ${error.message}`);
  }

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!response.ok) {
    let message = '';
    if (typeof data === 'string') message = data;
    else if (data && typeof data === 'object') {
      message = data.error?.message || data.message || data.error || data.Message || '';
      if (typeof message !== 'string') message = JSON.stringify(message);
    }
    throw new Error(message || `The API responded with HTTP ${response.status}.`);
  }

  return data;
}

function showToast(message, variant = 'success') {
  const toast = document.createElement('div');
  toast.className = `toast${variant === 'error' ? ' error' : ''}`;
  toast.innerHTML = `${icon(variant === 'error' ? 'alert' : 'check')}<div>${escapeHtml(message)}</div>`;
  toastRoot.appendChild(toast);
  globalThis.setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(8px)';
    toast.style.transition = 'opacity 180ms ease, transform 180ms ease';
    globalThis.setTimeout(() => toast.remove(), 220);
  }, 4200);
}

function renderShell() {
  app.innerHTML = `
    <header class="site-header">
      <div class="header-inner">
        <a class="brand" href="#" aria-label="WildWatch home">
          <span class="brand-mark">${icon('leaf', '')}</span>
          <span class="brand-text">
            <span class="brand-name">WildWatch</span>
            <span class="brand-tag">Citizen science · Azure</span>
          </span>
        </a>
        <nav class="main-nav" aria-label="Primary">
          <a class="nav-link" href="#observations">Gallery</a>
        </nav>
        <div class="header-actions">
          <button class="btn btn-ghost" type="button" data-action="open-developer" title="Architecture and API">
            ${icon('code')}<span>Architecture</span>
          </button>
          <button class="btn btn-primary" type="button" data-action="open-create">
            ${icon('plus')}<span>Add observation</span>
          </button>
        </div>
      </div>
    </header>
    <main>
      <section class="hero">
        <img class="hero-bg" src="./hero.jpg" alt="" onerror="this.style.display='none'" />
        <div class="hero-inner">
          <div class="eyebrow">Citizen science · WildWatch</div>
          <h1 class="hero-title">Wild places.<br /><em>Real observations.</em></h1>
          <p class="hero-copy">WildWatch is a cloud-native field journal for volunteers and researchers. Share wildlife photos and short clips, record species and GPS locations, and explore what others have seen.</p>
          <div class="hero-actions">
            <button class="btn btn-primary" type="button" data-action="open-create">
              ${icon('plus')} Share a sighting
            </button>
            <a class="btn btn-ghost" href="#observations">Browse observations ${icon('arrow')}</a>
          </div>
          <div class="hero-chips" aria-label="Platform technologies">
            <span class="chip">${icon('cloud')} Azure Blob Storage</span>
            <span class="chip">${icon('database')} Azure Cosmos DB</span>
            <span class="chip">${icon('code')} Azure Logic Apps</span>
            <span class="chip">${icon('spark')} Azure Functions</span>
          </div>
        </div>
      </section>
      <div class="page">
        <section id="observations" class="section" aria-labelledby="gallery-title">
          <div class="section-head">
            <div>
              <h2 class="section-title" id="gallery-title">Recent observations</h2>
              <p class="section-sub">A live feed from the WildWatch REST API.</p>
            </div>
            <span class="gallery-count" id="gallery-count">Loading…</span>
          </div>
          <div class="stats" id="stats"></div>
          <div class="toolbar">
            <label class="search" for="search-input">
              <span class="sr-only">Search observations</span>
              ${icon('search', 'search-icon')}
              <input class="search-input" id="search-input" type="search" placeholder="Search species, place or field note…" autocomplete="off" />
            </label>
            <div class="toolbar-controls">
              <div class="select-wrap">
                <label class="sr-only" for="sort-select">Sort observations</label>
                <select class="select" id="sort-select">
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                  <option value="title">Title A–Z</option>
                </select>
              </div>
              <button class="btn btn-soft btn-icon" id="refresh-button" type="button" data-action="refresh" aria-label="Refresh observations" title="Refresh observations">
                ${icon('refresh')}
              </button>
            </div>
          </div>
          <div class="gallery" id="gallery" aria-live="polite"></div>
        </section>
      </div>
    </main>
    <footer class="site-footer">
      <div class="footer-inner">
        <div class="footer-brand">${icon('leaf')} WildWatch</div>
        <div class="footer-meta"><strong>Yang Dongye</strong> · B01089343<br />COM682 Cloud Native Development · Coursework 2</div>
        <div class="footer-note">Built on the WildWatch CW1 design: Azure static front end, Logic Apps, Cosmos DB, Blob Storage, Azure Functions and Azure AI Translator. The front end is served from the storage account static website endpoint because the Azure for Students region policy blocks Static Web Apps. This is a demonstration build without an authentication layer; see the CW1 limitations discussion.</div>
      </div>
    </footer>
  `;
}

function bindShell() {
  const searchInput = document.querySelector('#search-input');
  const sortSelect = document.querySelector('#sort-select');

  searchInput?.addEventListener('input', (event) => {
    state.query = event.target.value;
    renderGallery();
  });

  sortSelect?.addEventListener('change', (event) => {
    state.sort = event.target.value;
    renderGallery();
  });

  app.addEventListener('click', handleAppClick);
  document.addEventListener('keydown', handleGlobalKeydown);
  modalRoot.addEventListener('click', handleModalClick);
  modalRoot.addEventListener('change', handleModalChange);
}

function handleGlobalKeydown(event) {
  if (event.key === 'Escape' && state.modal) {
    event.preventDefault();
    closeModal();
    return;
  }

  if (
    (event.key === 'Enter' || event.key === ' ') &&
    event.target instanceof HTMLElement &&
    event.target.matches('.card-media[data-action]')
  ) {
    event.preventDefault();
    event.target.click();
  }
}

async function loadObservations() {
  const sequence = ++state.loadSequence;
  state.loading = true;
  state.error = null;

  const refreshButton = document.querySelector('#refresh-button');
  if (refreshButton) {
    refreshButton.classList.add('is-loading');
    refreshButton.disabled = true;
  }

  if (state.observations.length === 0) renderGallery();

  try {
    const data = await requestJson(observationsUrl, {
      headers: { Accept: 'application/json' }
    });
    if (sequence !== state.loadSequence) return;

    const list = Array.isArray(data)
      ? data
      : data?.Documents || data?.value || data?.items || data?.data || [];
    state.observations = (Array.isArray(list) ? list : [])
      .map(normalizeObservation)
      .filter((observation) => observation.id)
      .sort((left, right) => timestampOf(right) - timestampOf(left));
  } catch (error) {
    if (sequence !== state.loadSequence) return;
    state.error = error.message || String(error);
    if (state.observations.length > 0) showToast(state.error, 'error');
  } finally {
    if (sequence === state.loadSequence) {
      state.loading = false;
      if (refreshButton) {
        refreshButton.classList.remove('is-loading');
        refreshButton.disabled = false;
      }
      renderGallery();
    }
  }
}

function filteredObservations() {
  const terms = state.query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  let list = state.observations.filter((observation) => {
    if (terms.length === 0) return true;
    const haystack = [
      observation.speciesTag,
      observation.observationTitle,
      observation.observationNotes,
      observation.locationName,
      coordinatesText(observation)
    ]
      .join(' ')
      .toLowerCase();
    return terms.every((term) => haystack.includes(term));
  });

  if (state.sort === 'title') {
    list = [...list].sort((left, right) =>
      String(left.observationTitle).localeCompare(String(right.observationTitle))
    );
  } else if (state.sort === 'oldest') {
    list = [...list].sort((left, right) => timestampOf(left) - timestampOf(right));
  } else {
    list = [...list].sort((left, right) => timestampOf(right) - timestampOf(left));
  }

  return list;
}

function renderStats() {
  const stats = document.querySelector('#stats');
  if (!stats) return;

  const total = state.observations.length;
  const species = new Set(state.observations.map((observation) => observation.speciesTag)).size;
  const media = state.observations.filter((observation) => mediaOf(observation)).length;

  stats.innerHTML = [
    { value: total, label: 'Observations' },
    { value: species, label: 'Species recorded' },
    { value: media, label: 'Media files' }
  ]
    .map(
      (item) => `
        <div class="stat">
          <div class="stat-value">${item.value}</div>
          <div class="stat-label">${item.label}</div>
        </div>
      `
    )
    .join('');
}

function skeletonMarkup() {
  return Array.from({ length: 6 })
    .map(
      () => `
        <div class="skeleton" aria-hidden="true">
          <div class="skeleton-media shimmer"></div>
          <div class="skeleton-body">
            <div class="skeleton-line shimmer" style="width: 38%"></div>
            <div class="skeleton-line shimmer" style="width: 78%"></div>
            <div class="skeleton-line shimmer" style="width: 92%"></div>
            <div class="skeleton-line shimmer" style="width: 64%"></div>
          </div>
        </div>
      `
    )
    .join('');
}

function mediaMarkupForCard(observation) {
  const media = mediaOf(observation);
  const original = mediaUrlOf(observation);
  const thumbnail = thumbnailUrlOf(observation);

  if (!media || !original) {
    return `<span class="empty-media">${icon('image')}</span>`;
  }

  if (isVideoObservation(observation)) {
    const poster =
      thumbnail && thumbnail !== original
        ? ` poster="${escapeHtml(thumbnail)}"`
        : '';
    return `<video src="${escapeHtml(original)}"${poster} muted playsinline preload="metadata" aria-label="Wildlife video: ${escapeHtml(observation.observationTitle)}"></video>`;
  }

  return `
    <img
      src="${escapeHtml(thumbnail || original)}"
      data-fallback="${escapeHtml(original)}"
      alt="Wildlife observation: ${escapeHtml(observation.observationTitle)}"
      loading="lazy"
      decoding="async"
    />
  `;
}

function cardMarkup(observation, index) {
  const media = mediaOf(observation);
  const video = isVideoObservation(observation);
  const mediaBadge = media
    ? `<span class="media-type${video ? ' video' : ''}">${icon(video ? 'film' : 'camera')} ${video ? 'Video' : 'Photo'}</span>`
    : '';
  const notes = observation.observationNotes || 'No field note provided.';
  const id = escapeHtml(observation.id);

  return `
    <article class="card" style="animation-delay: ${Math.min(index, 10) * 35}ms" data-id="${id}">
      <div class="card-media" role="button" tabindex="0" data-action="view" data-id="${id}" aria-label="View observation: ${escapeHtml(observation.observationTitle)}">
        ${mediaMarkupForCard(observation)}
        ${mediaBadge}
        <span class="species-pill">${escapeHtml(observation.speciesTag)}</span>
      </div>
      <div class="card-body">
        <div class="card-meta">
          <span class="meta-item">${icon('pin')}<span>${escapeHtml(locationText(observation))}</span></span>
          <span class="meta-item">${icon('calendar')}<span>${escapeHtml(formatDate(observation.observationTimestamp))}</span></span>
        </div>
        <h3 class="card-title">${escapeHtml(observation.observationTitle)}</h3>
        <p class="card-notes">${escapeHtml(notes)}</p>
        <div class="card-actions">
          <button class="btn btn-soft btn-sm" type="button" data-action="view" data-id="${id}">
            ${icon('eye')}<span>View</span>
          </button>
          <button class="action-icon" type="button" data-action="translate" data-id="${id}" aria-label="Translate field note for ${escapeHtml(observation.observationTitle)}" title="Translate field note">
            ${icon('globe')}
          </button>
          <span class="spacer"></span>
          <button class="action-icon" type="button" data-action="edit" data-id="${id}" aria-label="Edit ${escapeHtml(observation.observationTitle)}" title="Edit observation">
            ${icon('pencil')}
          </button>
          <button class="action-icon danger" type="button" data-action="delete" data-id="${id}" aria-label="Delete ${escapeHtml(observation.observationTitle)}" title="Delete observation">
            ${icon('trash')}
          </button>
        </div>
      </div>
    </article>
  `;
}

function renderGallery() {
  const gallery = document.querySelector('#gallery');
  const galleryCount = document.querySelector('#gallery-count');
  if (!gallery) return;

  renderStats();

  const total = state.observations.length;
  const filtered = filteredObservations();

  if (state.loading && total === 0) {
    if (galleryCount) galleryCount.textContent = 'Loading…';
    gallery.innerHTML = skeletonMarkup();
    return;
  }

  if (state.error && total === 0) {
    if (galleryCount) galleryCount.textContent = 'Unavailable';
    gallery.innerHTML = `
      <div class="empty">
        <div class="empty-art">${icon('alert')}</div>
        <h3 class="empty-title">The field feed is unavailable</h3>
        <p class="empty-copy">${escapeHtml(state.error)}</p>
        <button class="btn btn-primary" type="button" data-action="refresh">${icon('refresh')} Try again</button>
      </div>
    `;
    return;
  }

  if (total === 0) {
    if (galleryCount) galleryCount.textContent = '0 sightings';
    gallery.innerHTML = `
      <div class="empty">
        <div class="empty-art">${icon('leaf')}</div>
        <h3 class="empty-title">No sightings yet</h3>
        <p class="empty-copy">The gallery is empty. Share a wildlife photo or a short clip to start the field journal.</p>
        <button class="btn btn-primary" type="button" data-action="open-create">${icon('plus')} Share the first sighting</button>
      </div>
    `;
    return;
  }

  if (filtered.length === 0) {
    if (galleryCount) galleryCount.textContent = `0 of ${total} sightings`;
    gallery.innerHTML = `
      <div class="empty">
        <div class="empty-art">${icon('search')}</div>
        <h3 class="empty-title">No matching sightings</h3>
        <p class="empty-copy">Try a different species, place or phrase. The search looks across species, titles, locations and field notes.</p>
        <button class="btn btn-soft" type="button" data-action="clear-search">${icon('close')} Clear search</button>
      </div>
    `;
    return;
  }

  if (galleryCount) {
    galleryCount.textContent =
      state.query.trim().length > 0
        ? `${filtered.length} of ${total} sightings`
        : `${total} sighting${total === 1 ? '' : 's'}`;
  }

  gallery.innerHTML = filtered.map((observation, index) => cardMarkup(observation, index)).join('');

  gallery.querySelectorAll('img[data-fallback]').forEach((image) => {
    image.addEventListener(
      'error',
      () => {
        const fallback = image.dataset.fallback;
        if (fallback && image.src !== fallback) {
          image.removeAttribute('data-fallback');
          image.src = fallback;
          image.addEventListener(
            'error',
            () => {
              image.style.display = 'none';
            },
            { once: true }
          );
        }
      },
      { once: true }
    );
  });
}

function handleAppClick(event) {
  const target = event.target.closest('[data-action]');
  if (!target) return;

  const action = target.dataset.action;

  if (action === 'open-create') {
    openForm('create');
    return;
  }

  if (action === 'open-developer') {
    openDeveloper();
    return;
  }

  if (action === 'refresh') {
    loadObservations();
    return;
  }

  if (action === 'clear-search') {
    const searchInput = document.querySelector('#search-input');
    if (searchInput) searchInput.value = '';
    state.query = '';
    renderGallery();
    return;
  }

  if (['view', 'translate', 'edit', 'delete'].includes(action)) {
    const id = target.dataset.id;
    const observation = state.observations.find((item) => item.id === id);
    if (!observation) {
      showToast('That observation is no longer in the current feed.', 'error');
      return;
    }

    if (action === 'view') openDetail(id);
    if (action === 'translate') openDetail(id, { translate: true });
    if (action === 'edit') openForm('edit', observation);
    if (action === 'delete') openDelete(observation);
  }
}

function openModal(nextModal) {
  state.modal = nextModal;
  document.body.classList.add('modal-open');
  renderModal();
}

function closeModal(force = false) {
  if (!state.modal) return;
  if (!force && (state.form?.submitting || state.deleting?.submitting)) return;

  const lastFocus = state.lastFocus;
  state.modal = null;
  state.detail = null;
  state.form = null;
  state.deleting = null;
  renderModal();

  if (lastFocus instanceof HTMLElement && document.contains(lastFocus)) {
    lastFocus.focus();
  }
  state.lastFocus = null;
}

function openDetail(id, options = {}) {
  const source = state.observations.find((observation) => observation.id === id);
  if (!source) return;

  state.lastFocus = document.activeElement;
  state.detail = {
    source,
    data: null,
    loading: true,
    error: null,
    translation: null,
    translationError: null,
    translationLoading: false,
    language: 'fr',
    translateAfterLoad: Boolean(options.translate),
    requestId: 0
  };

  openModal({ type: 'detail' });
  focusModalClose();
  fetchDetail();
}

async function fetchDetail() {
  const detail = state.detail;
  if (!detail) return;

  const requestId = ++detail.requestId;
  detail.loading = true;
  detail.error = null;
  detail.data = null;
  detail.translation = null;
  detail.translationError = null;
  renderModal();

  try {
    const url = `${observationsUrl}/${encodeURIComponent(detail.source.id)}?speciesTag=${encodeURIComponent(detail.source.speciesTag)}`;
    const data = await requestJson(url, { headers: { Accept: 'application/json' } });
    if (state.detail !== detail || requestId !== detail.requestId) return;

    const raw = Array.isArray(data)
      ? data[0]
      : data?.document || data?.value?.[0] || data;
    detail.data = normalizeObservation(raw);
    detail.loading = false;
    renderModal();
    focusModalClose();

    if (detail.translateAfterLoad) {
      detail.translateAfterLoad = false;
      translateDetail();
    }
  } catch (error) {
    if (state.detail !== detail || requestId !== detail.requestId) return;
    detail.loading = false;
    detail.error = error.message || String(error);
    renderModal();
    focusModalClose();
  }
}

function openForm(mode, source = null) {
  if (mode === 'edit' && !source) {
    showToast('There is no observation to edit.', 'error');
    return;
  }

  state.lastFocus = document.activeElement;
  state.detail = null;
  state.form = {
    mode,
    source,
    submitting: false,
    error: null
  };

  openModal({ type: 'form' });

  globalThis.setTimeout(() => {
    modalRoot.querySelector('#observation-form input[name="title"]')?.focus();
  }, 60);
}

function openDelete(source) {
  if (!source) return;

  state.lastFocus = document.activeElement;
  state.detail = null;
  state.deleting = {
    source,
    submitting: false,
    error: null
  };

  openModal({ type: 'delete' });
  focusModalClose();
}

function openDeveloper() {
  state.lastFocus = document.activeElement;
  openModal({ type: 'developer' });
  focusModalClose();
}

function focusModalClose() {
  globalThis.setTimeout(() => {
    modalRoot.querySelector('.modal-close')?.focus();
  }, 60);
}

function modalShell(title, subtitle, body, extraClass = '') {
  return `
    <div class="modal-backdrop" data-modal-backdrop="true">
      <div class="modal ${extraClass}" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div class="modal-head">
          <div>
            <h2 id="modal-title" class="modal-title">${title}</h2>
            ${subtitle ? `<p class="modal-sub">${subtitle}</p>` : ''}
          </div>
          <button class="modal-close" type="button" data-action="close" aria-label="Close dialog">${icon('close')}</button>
        </div>
        ${body}
      </div>
    </div>
  `;
}

function renderModal() {
  if (!state.modal) {
    modalRoot.innerHTML = '';
    document.body.classList.remove('modal-open');
    return;
  }

  if (state.modal.type === 'detail' && state.detail) {
    modalRoot.innerHTML = renderDetailModal();
  } else if (state.modal.type === 'form' && state.form) {
    modalRoot.innerHTML = renderFormModal();
    modalRoot.querySelector('#observation-form')?.addEventListener('submit', handleFormSubmit);
  } else if (state.modal.type === 'delete' && state.deleting) {
    modalRoot.innerHTML = renderDeleteModal();
  } else if (state.modal.type === 'developer') {
    modalRoot.innerHTML = renderDeveloperModal();
  } else {
    modalRoot.innerHTML = '';
    document.body.classList.remove('modal-open');
  }
}

function languageOptions(selected) {
  return Object.entries(LANGUAGE_NAMES)
    .map(
      ([value, label]) =>
        `<option value="${value}"${value === selected ? ' selected' : ''}>${label}</option>`
    )
    .join('');
}

function detailMediaMarkup(observation) {
  const media = mediaOf(observation);
  const original = mediaUrlOf(observation);
  const thumbnail = thumbnailUrlOf(observation);

  if (!media || !original) {
    return `<div class="empty-media">${icon('image')}</div>`;
  }

  if (isVideoObservation(observation)) {
    const poster =
      thumbnail && thumbnail !== original
        ? ` poster="${escapeHtml(thumbnail)}"`
        : '';
    return `<video src="${escapeHtml(original)}"${poster} controls playsinline preload="metadata"></video>`;
  }

  return `<img src="${escapeHtml(original)}" alt="Wildlife observation: ${escapeHtml(observation.observationTitle)}" />`;
}

function renderDetailModal() {
  const detail = state.detail;

  if (detail.loading) {
    return modalShell(
      'Observation details',
      'Fetching one record through the individual GET endpoint.',
      `
        <div class="modal-body">
          <div class="modal-loading"><span class="spinner"></span>Loading the individual record from the Logic App…</div>
        </div>
      `,
      'modal-wide'
    );
  }

  if (detail.error) {
    return modalShell(
      'Could not load the observation',
      'The individual retrieval endpoint returned an error.',
      `
        <div class="modal-body">
          <div class="form-error">${escapeHtml(detail.error)}</div>
          <div class="modal-foot">
            <button class="btn btn-soft" type="button" data-action="close">Close</button>
            <button class="btn btn-primary" type="button" data-action="retry-detail">${icon('refresh')} Try again</button>
          </div>
        </div>
      `,
      'modal-wide'
    );
  }

  const observation = detail.data || detail.source;
  const media = mediaOf(observation);
  const mediaOriginal = mediaUrlOf(observation);
  const translationLabel = LANGUAGE_NAMES[detail.language] || detail.language;

  let translationMarkup = '';
  if (detail.translationLoading) {
    translationMarkup = `<div class="form-status"><span class="spinner"></span> Translating the field note with Azure AI Translator…</div>`;
  } else if (detail.translationError) {
    translationMarkup = `<div class="form-error">${escapeHtml(detail.translationError)}</div>`;
  } else if (detail.translation) {
    translationMarkup = `
      <div class="translation-result">
        <span class="translation-label">Translated to ${escapeHtml(translationLabel)}</span>
        ${escapeHtml(detail.translation)}
      </div>
    `;
  }

  const mediaLink = mediaOriginal
    ? `<a class="detail-link" href="${escapeHtml(mediaOriginal)}" target="_blank" rel="noopener">Open original file</a>`
    : '—';

  return modalShell(
    'Observation details',
    'Retrieved individually through the Azure Logic Apps GET endpoint.',
    `
      <div class="modal-body">
        <div class="detail-grid">
          <div class="detail-media">
            ${detailMediaMarkup(observation)}
          </div>
          <div class="detail-side">
            <span class="detail-species">${escapeHtml(observation.speciesTag)}</span>
            <h3 class="detail-title">${escapeHtml(observation.observationTitle)}</h3>
            <p class="detail-notes">${escapeHtml(observation.observationNotes || 'No field note provided.')}</p>

            <dl class="detail-meta-list">
              <div class="detail-meta-row"><dt>Observed</dt><dd>${escapeHtml(formatDateTime(observation.observationTimestamp))}</dd></div>
              <div class="detail-meta-row"><dt>Location</dt><dd>${escapeHtml(locationText(observation))}</dd></div>
              <div class="detail-meta-row"><dt>GPS</dt><dd>${escapeHtml(coordinatesText(observation))}</dd></div>
              <div class="detail-meta-row"><dt>Media</dt><dd>${media ? `${escapeHtml(media.mediaType || 'unknown')} · ${escapeHtml(formatBytes(media.fileSizeBytes))}` : '—'}</dd></div>
              <div class="detail-meta-row"><dt>Partition key</dt><dd>${escapeHtml(observation.speciesTag)}</dd></div>
              <div class="detail-meta-row"><dt>Cosmos DB id</dt><dd>${escapeHtml(observation.id)}</dd></div>
              <div class="detail-meta-row"><dt>Created</dt><dd>${escapeHtml(formatDateTime(observation.createdAt))}</dd></div>
              <div class="detail-meta-row"><dt>Updated</dt><dd>${escapeHtml(formatDateTime(observation.updatedAt))}</dd></div>
              <div class="detail-meta-row"><dt>Original file</dt><dd>${mediaLink}</dd></div>
            </dl>

            <div class="translate-panel">
              <div class="translate-head">${icon('globe')} Azure AI Translator</div>
              <div class="translate-row">
                <select class="select" data-language-select aria-label="Target language">
                  ${languageOptions(detail.language)}
                </select>
                <button class="btn btn-soft btn-sm" type="button" data-action="translate-detail"${detail.translationLoading ? ' disabled' : ''}>
                  ${detail.translationLoading ? '<span class="spinner"></span> Translating…' : `${icon('globe')} Translate`}
                </button>
              </div>
              ${translationMarkup}
              ${
                !translationMarkup
                  ? '<p class="field-hint">Translate the field note to demonstrate the Azure AI Translator advanced feature.</p>'
                  : ''
              }
            </div>

            <div class="detail-actions">
              <button class="btn btn-primary btn-sm" type="button" data-action="edit-detail">
                ${icon('pencil')} Edit
              </button>
              <button class="btn btn-soft btn-sm" type="button" data-action="delete-detail">
                ${icon('trash')} Delete
              </button>
            </div>
          </div>
        </div>
      </div>
    `,
    'modal-wide'
  );
}

function renderFormModal() {
  const form = state.form;
  const isEdit = form.mode === 'edit';
  const source = form.source;
  const title = isEdit ? source?.observationTitle || '' : '';
  const species = isEdit ? source?.speciesTag || '' : '';
  const locationName = isEdit ? source?.locationName || '' : '';
  const notes = isEdit ? source?.observationNotes || '' : '';
  const latitude =
    isEdit && source?.gpsLocation?.lat !== undefined ? source.gpsLocation.lat : '';
  const longitude =
    isEdit && source?.gpsLocation?.lon !== undefined ? source.gpsLocation.lon : '';
  const dateValue = toDatetimeLocal(
    isEdit ? source?.observationTimestamp || new Date() : new Date()
  );
  const currentMedia = isEdit ? mediaOf(source) : null;

  const body = `
    <div class="modal-body">
      <form id="observation-form" autocomplete="off">
        <div class="form-grid">
          <div class="field full">
            <label for="obs-title">Title</label>
            <input id="obs-title" name="title" type="text" maxlength="120" required value="${escapeHtml(title)}" placeholder="e.g. Fox at the woodland edge" />
          </div>

          <div class="field">
            <label for="obs-species">Species</label>
            <input id="obs-species" name="species" type="text" list="species-suggestions" maxlength="120" required${isEdit ? ' disabled' : ''} value="${escapeHtml(species)}" placeholder="Vulpes vulpes" />
            <datalist id="species-suggestions">
              ${SPECIES_SUGGESTIONS.map((item) => `<option value="${escapeHtml(item)}"></option>`).join('')}
            </datalist>
            ${
              isEdit
                ? '<p class="field-hint">Species is the Cosmos DB partition key and stays fixed after creation.</p>'
                : '<p class="field-hint">The species tag is the Cosmos DB partition key.</p>'
            }
          </div>

          <div class="field">
            <label for="obs-date">Observed at</label>
            <input id="obs-date" name="date" type="datetime-local" required value="${escapeHtml(dateValue)}" />
          </div>

          <div class="field full">
            <label for="obs-location">Location name <span class="optional">(optional)</span></label>
            <input id="obs-location" name="locationName" type="text" maxlength="160" value="${escapeHtml(locationName)}" placeholder="e.g. Glenariff Forest Park, Co. Antrim" />
          </div>

          <div class="field full">
            <label>GPS coordinates <span class="optional">(optional)</span></label>
            <div class="field-row">
              <div class="field">
                <label for="obs-lat" class="sr-only">Latitude</label>
                <input id="obs-lat" name="lat" type="number" step="any" min="-90" max="90" value="${escapeHtml(latitude)}" placeholder="Latitude, e.g. 54.5973" />
              </div>
              <div class="field">
                <label for="obs-lon" class="sr-only">Longitude</label>
                <input id="obs-lon" name="lon" type="number" step="any" min="-180" max="180" value="${escapeHtml(longitude)}" placeholder="Longitude, e.g. -5.9301" />
              </div>
            </div>
          </div>

          <div class="field full">
            <label for="obs-notes">Field note <span class="optional">(optional)</span></label>
            <textarea id="obs-notes" name="notes" maxlength="4000" placeholder="What did you see? Behaviour, weather, time of day, habitat…">${escapeHtml(notes)}</textarea>
          </div>

          ${
            isEdit
              ? `<div class="field full"><p class="field-hint">The media file and its Blob URL are preserved. Current media: <strong>${escapeHtml(currentMedia?.fileName || 'not recorded')}</strong></p></div>`
              : `
                <div class="field full">
                  <label for="observation-file">Media file</label>
                  <div class="file-drop">
                    <input id="observation-file" name="file" type="file" accept="image/*,video/*" required />
                    <span class="file-drop-main">${icon('upload')} Choose a photo or short video</span>
                    <span class="file-name" id="file-name">No file selected</span>
                  </div>
                  <p class="field-hint">Max 12 MB. JPG, PNG, WebP or MP4. The file is stored in Azure Blob Storage; the metadata is written to Cosmos DB.</p>
                </div>
              `
          }
        </div>

        <div class="form-error hidden" id="form-error" role="alert"></div>

        <div class="modal-foot">
          <button class="btn btn-soft" type="button" data-action="close">Cancel</button>
          <button class="btn btn-primary" type="submit" id="submit-observation">
            ${isEdit ? 'Save changes' : 'Publish observation'}
          </button>
        </div>
      </form>
    </div>
  `;

  return modalShell(
    isEdit ? 'Edit observation' : 'Share a sighting',
    isEdit
      ? 'Update the metadata. The media file and Blob URL stay unchanged.'
      : 'Add a wildlife photo or short clip with the species, place and notes. The Create Logic App stores the file in Blob Storage and the metadata in Cosmos DB.',
    body
  );
}

function renderDeleteModal() {
  const source = state.deleting.source;
  const body = `
    <div class="modal-body">
      <p class="detail-notes">Delete <strong>${escapeHtml(source.observationTitle)}</strong> (${escapeHtml(source.speciesTag)})?</p>
      <p class="field-hint">The Cosmos DB document is removed and the Delete Logic App also attempts to remove the media blob and generated thumbnail. This cannot be undone.</p>
      <div class="form-error hidden" id="delete-error" role="alert"></div>
      <div class="modal-foot">
        <button class="btn btn-soft" type="button" data-action="close">Cancel</button>
        <button class="btn btn-danger" type="button" data-action="confirm-delete" id="confirm-delete">
          ${icon('trash')} Delete observation
        </button>
      </div>
    </div>
  `;

  return modalShell('Delete observation?', 'DELETE /api/observations/{id}', body);
}

function resourceCard(label, value) {
  return `
    <div class="resource-card">
      <div class="resource-label">${escapeHtml(label)}</div>
      <div class="resource-value">${escapeHtml(value || '—')}</div>
    </div>
  `;
}

function renderDeveloperModal() {
  const subscriptionLink =
    config.subscriptionId && config.resourceGroup
      ? `<a class="btn btn-ghost btn-sm" target="_blank" rel="noopener" href="https://portal.azure.com/#@/resource/subscriptions/${encodeURIComponent(config.subscriptionId)}/resourceGroups/${encodeURIComponent(config.resourceGroup)}/overview">${icon('cloud')} Open resource group in Azure Portal</a>`
      : '';

  const body = `
    <div class="modal-body">
      <p class="detail-notes">WildWatch implements the CW1 architecture with a thin browser gateway, a thumbnail Function and an Azure AI Translator Function. The CRUD logic remains in Logic Apps; Cosmos DB stores the metadata and Blob Storage stores the media.</p>

      <div class="resource-grid">
        ${resourceCard('Resource group', `${config.resourceGroup} · ${config.region}`)}
        ${resourceCard('Front-end host', config.frontendHost || 'Azure Storage static website')}
        ${resourceCard('Function App / gateway', config.functionApp)}
        ${resourceCard('Cosmos DB', config.cosmosAccount)}
        ${resourceCard('Blob Storage', config.storageAccount)}
        ${resourceCard('Azure AI Translator', config.translatorName)}
      </div>

      <h3 class="modal-section-title">Public API routes</h3>
      <div class="api-table">
        <div class="api-row">
          <span class="api-method">GET</span>
          <span class="api-path">/api/observations</span>
          <span class="api-desc">Retrieve all observations — Logic App <code>${escapeHtml(config.logicApps.list)}</code></span>
        </div>
        <div class="api-row">
          <span class="api-method post">POST</span>
          <span class="api-path">/api/observations</span>
          <span class="api-desc">Create an observation and upload its media — Logic App <code>${escapeHtml(config.logicApps.create)}</code></span>
        </div>
        <div class="api-row">
          <span class="api-method">GET</span>
          <span class="api-path">/api/observations/{id}</span>
          <span class="api-desc">Retrieve individual record — Logic App <code>${escapeHtml(config.logicApps.get)}</code></span>
        </div>
        <div class="api-row">
          <span class="api-method put">PUT</span>
          <span class="api-path">/api/observations/{id}</span>
          <span class="api-desc">Update metadata — Logic App <code>${escapeHtml(config.logicApps.update)}</code></span>
        </div>
        <div class="api-row">
          <span class="api-method delete">DELETE</span>
          <span class="api-path">/api/observations/{id}</span>
          <span class="api-desc">Delete document and blob media — Logic App <code>${escapeHtml(config.logicApps.delete)}</code></span>
        </div>
        <div class="api-row">
          <span class="api-method post">POST</span>
          <span class="api-path">/api/translate</span>
          <span class="api-desc">Translate a field note — Function App calling Azure AI Translator</span>
        </div>
      </div>

      <p class="note"><strong>Implementation note.</strong> The browser calls the Function App gateway at <code>${escapeHtml(config.apiBase)}</code>. The gateway forwards each request to the matching Logic App HTTP trigger; the CRUD operations, Cosmos DB reads/writes and Blob Storage operations are performed by Logic Apps. A thin gateway is used because Logic Apps Consumption does not expose configurable browser CORS. The Cosmos DB partition key is <code>/speciesTag</code>, so single-record endpoints require the species as a query parameter. <code>locationName</code> and <code>thumbnailUrl</code> were added to the CW1 schema to support location search and card previews.</p>

      <p class="note"><strong>CW1 design deviation.</strong> The CW1 design specified an Azure Static Web App. The Azure for Students subscription policy only permits France Central, Germany West Central, Norway East, Belgium Central and Italy North, and Static Web Apps is not available in those regions. The compiled front end is therefore served from the storage account's static website endpoint in France Central. The same build can be moved to a Static Web App in a subscription that permits West Europe.</p>

      <p class="note"><strong>Advanced features.</strong> Azure Functions: the HTTP-triggered <code>thumbnail</code> function generates card images and the <code>translate</code> function calls the Translator API. Azure AI Translator: translates field notes to French, Irish, Spanish, German or Italian. The gateway Function App is also used to provide browser CORS.</p>

      ${subscriptionLink ? `<div class="modal-foot" style="padding: 1rem 0 0">${subscriptionLink}</div>` : ''}
    </div>
  `;

  return modalShell(
    'Architecture & API',
    'How this CW2 build maps to the WildWatch CW1 design.',
    body,
    'modal-wide'
  );
}

async function translateDetail() {
  const detail = state.detail;
  if (!detail || !detail.data) return;

  const text = detail.data.observationNotes || detail.data.observationTitle;
  if (!text) {
    showToast('This observation has no text to translate.', 'error');
    return;
  }

  detail.translationLoading = true;
  detail.translationError = null;
  detail.translation = null;
  renderModal();

  try {
    const result = await requestJson(translateUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, to: detail.language })
    });
    if (state.detail !== detail) return;
    const translated = result?.translatedText || result?.translated_text || '';
    if (!translated) throw new Error('The translation service returned an empty result.');
    detail.translation = translated;
  } catch (error) {
    if (state.detail !== detail) return;
    detail.translationError = error.message || String(error);
  } finally {
    if (state.detail === detail) {
      detail.translationLoading = false;
      renderModal();
    }
  }
}

function showFormError(message) {
  const error = modalRoot.querySelector('#form-error');
  if (error) {
    error.textContent = message;
    error.classList.remove('hidden');
    error.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
}

function setModalBusy(busy) {
  modalRoot.querySelectorAll('button, input, select, textarea').forEach((element) => {
    if (busy) {
      element.dataset.wasDisabled = element.disabled ? '1' : '0';
      element.disabled = true;
    } else {
      if (element.dataset.wasDisabled === '0') element.disabled = false;
      delete element.dataset.wasDisabled;
    }
  });
}

function setFormButtonLabel(label, spinner = false) {
  const button = modalRoot.querySelector('#submit-observation');
  if (!button) return;
  button.innerHTML = spinner
    ? `<span class="spinner"></span> ${escapeHtml(label)}`
    : escapeHtml(label);
}

async function handleFormSubmit(event) {
  event.preventDefault();
  const form = state.form;
  if (!form || form.submitting) return;

  const formElement = event.currentTarget;
  const formData = new FormData(formElement);
  const title = String(formData.get('title') || '').trim();
  const species = form.mode === 'edit' ? form.source.speciesTag : String(formData.get('species') || '').trim();
  const notes = String(formData.get('notes') || '').trim();
  const locationName = String(formData.get('locationName') || '').trim();
  const dateRaw = String(formData.get('date') || '').trim();
  const latitudeRaw = String(formData.get('lat') || '').trim();
  const longitudeRaw = String(formData.get('lon') || '').trim();

  const latitude = latitudeRaw === '' ? null : Number(latitudeRaw);
  const longitude = longitudeRaw === '' ? null : Number(longitudeRaw);

  const errors = [];
  if (!title) errors.push('Title is required.');
  if (!species) errors.push('Species is required.');
  if (latitude !== null && !Number.isFinite(latitude)) errors.push('Latitude must be a number.');
  if (longitude !== null && !Number.isFinite(longitude)) errors.push('Longitude must be a number.');

  const dateValue = dateRaw ? new Date(dateRaw) : new Date();
  if (Number.isNaN(dateValue.getTime())) errors.push('The observation date is not valid.');

  let file = null;
  if (form.mode === 'create') {
    file = formData.get('file');
    if (!file || !file.name) errors.push('Choose a media file.');
    else if (file.size > 12 * 1024 * 1024) errors.push('The selected file is larger than 12 MB.');
  }

  if (errors.length > 0) {
    showFormError(errors.join(' '));
    return;
  }

  const errorElement = modalRoot.querySelector('#form-error');
  if (errorElement) errorElement.classList.add('hidden');

  form.submitting = true;
  const originalLabel = form.mode === 'edit' ? 'Save changes' : 'Publish observation';
  setFormButtonLabel(form.mode === 'edit' ? 'Saving…' : 'Uploading…', true);
  setModalBusy(true);
  formElement.setAttribute('aria-busy', 'true');

  try {
    if (form.mode === 'create') {
      const observationId = uid();
      const mediaId = uid();
      const mediaType = inferMime(file.name, file.type);
      const dataUrl = await readFileAsDataURL(file);
      const base64 = dataUrl.split(',')[1] || '';
      const blobName = `${observationId}-${safeFilePart(file.name)}`;

      const payload = {
        observationId,
        mediaId,
        userId: 'wildwatch-demo',
        observationTitle: title,
        speciesTag: species,
        gpsLocation: {
          lat: latitude ?? 0,
          lon: longitude ?? 0
        },
        locationName,
        observationNotes: notes,
        observationTimestamp: dateValue.toISOString(),
        mediaType,
        fileName: file.name,
        blobName,
        fileSizeBytes: file.size,
        fileContentBase64: base64
      };

      await requestJson(observationsUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      form.submitting = false;
      closeModal(true);
      showToast('Observation published. The media blob, Cosmos DB record and thumbnail are now live.');
      await loadObservations();
    } else {
      const source = form.source;
      const updated = {
        ...cleanObservation(source),
        observationTitle: title,
        observationNotes: notes,
        observationTimestamp: dateValue.toISOString(),
        locationName,
        gpsLocation: {
          lat: latitude ?? source.gpsLocation?.lat ?? 0,
          lon: longitude ?? source.gpsLocation?.lon ?? 0
        },
        userId: source.userId || 'wildwatch-demo',
        updatedAt: new Date().toISOString()
      };

      await requestJson(
        `${observationsUrl}/${encodeURIComponent(source.id)}?speciesTag=${encodeURIComponent(source.speciesTag)}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updated)
        }
      );

      form.submitting = false;
      closeModal(true);
      showToast('Observation updated in Cosmos DB.');
      await loadObservations();
    }
  } catch (error) {
    form.submitting = false;
    formElement.removeAttribute('aria-busy');
    setModalBusy(false);
    setFormButtonLabel(originalLabel, false);
    showFormError(error.message || String(error));
  }
}

async function handleDelete() {
  const deleting = state.deleting;
  if (!deleting || deleting.submitting) return;

  const source = deleting.source;
  const errorElement = modalRoot.querySelector('#delete-error');
  if (errorElement) errorElement.classList.add('hidden');

  deleting.submitting = true;
  const button = modalRoot.querySelector('#confirm-delete');
  if (button) {
    button.innerHTML = `<span class="spinner"></span> Deleting…`;
  }
  setModalBusy(true);

  try {
    await requestJson(
      `${observationsUrl}/${encodeURIComponent(source.id)}?speciesTag=${encodeURIComponent(source.speciesTag)}`,
      {
        method: 'DELETE',
        headers: { Accept: 'application/json' }
      }
    );

    deleting.submitting = false;
    closeModal(true);
    showToast('Observation and its media assets were deleted.');
    await loadObservations();
  } catch (error) {
    deleting.submitting = false;
    setModalBusy(false);
    if (errorElement) {
      errorElement.textContent = error.message || String(error);
      errorElement.classList.remove('hidden');
    }
    if (button) {
      button.innerHTML = `${icon('trash')} Delete observation`;
    }
  }
}

function handleModalClick(event) {
  const target = event.target.closest('[data-action]');

  if (target) {
    const action = target.dataset.action;

    if (action === 'close') {
      closeModal();
      return;
    }

    if (action === 'retry-detail') {
      fetchDetail();
      return;
    }

    if (action === 'translate-detail') {
      translateDetail();
      return;
    }

    if (action === 'edit-detail') {
      const source = state.detail?.data;
      if (source) openForm('edit', source);
      return;
    }

    if (action === 'delete-detail') {
      const source = state.detail?.data;
      if (source) openDelete(source);
      return;
    }

    if (action === 'confirm-delete') {
      handleDelete();
      return;
    }
  }

  if (event.target instanceof HTMLElement && event.target.matches('[data-modal-backdrop]')) {
    closeModal();
  }
}

function handleModalChange(event) {
  const target = event.target;

  if (target instanceof HTMLInputElement && target.id === 'observation-file') {
    const nameElement = modalRoot.querySelector('#file-name');
    if (nameElement) {
      nameElement.textContent = target.files?.[0]
        ? `${target.files[0].name} · ${formatBytes(target.files[0].size)}`
        : 'No file selected';
    }
    return;
  }

  if (target instanceof HTMLSelectElement && target.matches('[data-language-select]')) {
    if (state.detail) {
      state.detail.language = target.value;
      state.detail.translation = null;
      state.detail.translationError = null;
      renderModal();
    }
  }
}

renderShell();
bindShell();
renderGallery();
loadObservations();
