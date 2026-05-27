/* ── Prompt categories (must match app/prompt_builder.py) ─────────────── */
const PROMPT_CATEGORIES = [
  { key: 'scene_number', label: 'Scene number', input: 'text' },
  { key: 'duration', label: 'Duration', input: 'number', hint: 'Seconds (1–15). Also sets API duration.' },
  { key: 'scene_goal', label: 'Scene goal', input: 'textarea' },
  { key: 'comedy_beat', label: 'Comedy beat', input: 'textarea' },
  { key: 'location', label: 'Location', input: 'textarea' },
  { key: 'characters_present', label: 'Characters present', input: 'textarea' },
  { key: 'character_design_notes', label: 'Character design notes', input: 'textarea' },
  { key: 'character_actions', label: 'Character actions', input: 'textarea' },
  { key: 'facial_expressions', label: 'Facial expressions', input: 'textarea' },
  { key: 'camera_framing', label: 'Camera framing', input: 'textarea' },
  { key: 'camera_movement', label: 'Camera movement', input: 'textarea' },
  { key: 'visual_style', label: 'Visual style', input: 'textarea' },
  { key: 'animation_style', label: 'Animation style', input: 'textarea' },
  { key: 'background_details', label: 'Background details', input: 'textarea' },
  { key: 'props', label: 'Props', input: 'textarea' },
  { key: 'on_screen_hebrew_text', label: 'On-screen Hebrew text', input: 'textarea' },
  { key: 'fake_graphics_ui', label: 'Fake graphics / UI overlays', input: 'textarea' },
  { key: 'audio_sound_effects', label: 'Audio / sound effects', input: 'textarea' },
  { key: 'pacing', label: 'Pacing', input: 'textarea' },
  { key: 'transition', label: 'Transition', input: 'textarea' },
  { key: 'consistency_anchors', label: 'Consistency anchors', input: 'textarea' },
];

/* ── State ────────────────────────────────────────────────────────────── */
const state = {
  scenes: [],
  nextId: 1,
  generating: false,
};

/* ── Helpers ──────────────────────────────────────────────────────────── */
const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];

function animName() {
  return ($('#anim-name').value || '').trim();
}

function getGlobalSettings() {
  return {
    resolution: $('#s-resolution').value,
    aspect_ratio: $('#s-aspect').value,
    generate_audio: $('#s-audio').checked,
    seed: $('#s-seed').value.trim() ? parseInt($('#s-seed').value, 10) : null,
    base_prompt: $('#s-base-prompt').value || '',
  };
}

function mergePrompts(basePrompt, scenePrompt) {
  const base = (basePrompt || '').trim();
  const scene = (scenePrompt || '').trim();
  if (base && scene) return `${base}\n\n${scene}`;
  return base || scene;
}

function composeFullPrompt(scene) {
  return mergePrompts($('#s-base-prompt').value, composePrompt(scene));
}

function defaultCategories(sceneIndex) {
  const cats = {};
  for (const { key } of PROMPT_CATEGORIES) {
    cats[key] = { enabled: false, content: '' };
  }
  cats.scene_number = { enabled: true, content: String(sceneIndex) };
  cats.duration = { enabled: true, content: '5' };
  return cats;
}

function composePrompt(scene) {
  const parts = [];
  for (const { key } of PROMPT_CATEGORIES) {
    const entry = scene.categories[key];
    if (!entry?.enabled) continue;
    const content = (entry.content || '').trim();
    if (!content) continue;
    parts.push(content);
  }
  return parts.join(', ');
}

function sceneById(id) {
  return state.scenes.find(s => s.id === id);
}

/* ── Scene management ─────────────────────────────────────────────────── */
function addScene() {
  const idx = state.scenes.length + 1;
  const id = state.nextId++;
  state.scenes.push({
    id,
    name: '',
    files: [],
    categories: defaultCategories(idx),
  });
  renderScenes();
  $('#scenes-list').lastElementChild?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function removeScene(id) {
  state.scenes = state.scenes.filter(s => s.id !== id);
  renumberSceneCategories();
  renderScenes();
}

function renumberSceneCategories() {
  state.scenes.forEach((scene, i) => {
    if (scene.categories.scene_number?.enabled) {
      scene.categories.scene_number.content = String(i + 1);
    }
  });
}

function addImages(id, newFiles) {
  const scene = sceneById(id);
  if (!scene) return;
  const combined = [...scene.files];
  for (const f of newFiles) {
    if (combined.length >= 9) break;
    if (!['image/jpeg', 'image/png'].includes(f.type)) {
      alert(`Skipped "${f.name}": only JPEG/PNG allowed.`);
      continue;
    }
    if (f.size > 10 * 1024 * 1024) {
      alert(`Skipped "${f.name}": exceeds 10 MB limit.`);
      continue;
    }
    combined.push(f);
  }
  scene.files = combined;
  renderScenes();
}

function removeImage(sceneId, fileIndex) {
  const scene = sceneById(sceneId);
  if (!scene) return;
  scene.files.splice(fileIndex, 1);
  renderScenes();
}

function updatePromptPreview(sceneId) {
  const scene = sceneById(sceneId);
  const pre = $(`.prompt-preview[data-id="${sceneId}"]`);
  if (!scene || !pre) return;
  const scenePart = composePrompt(scene);
  const full = composeFullPrompt(scene);
  pre.textContent = full || '(No base prompt and no scene categories with content yet)';
  pre.classList.toggle('empty', !full);
  const note = $(`.prompt-preview-note[data-id="${sceneId}"]`);
  if (note) {
    note.textContent = scenePart
      ? 'Includes global base prompt + scene categories.'
      : ($('#s-base-prompt').value.trim() ? 'Base prompt only (add scene categories).' : '');
  }
}

function updateAllPromptPreviews() {
  state.scenes.forEach(s => updatePromptPreview(s.id));
}

/* ── Render category row ────────────────────────────────────────────────── */
function categoryRowHtml(scene, cat, idx) {
  const entry = scene.categories[cat.key] || { enabled: false, content: '' };
  const disabled = !entry.enabled;
  const inputId = `cat-${scene.id}-${cat.key}`;

  let inputHtml;
  if (cat.input === 'number') {
    inputHtml = `<input type="number" id="${inputId}" class="cat-content" data-id="${scene.id}" data-key="${cat.key}"
      min="1" max="15" value="${escHtml(entry.content || '5')}" ${disabled ? 'disabled' : ''}>`;
  } else if (cat.input === 'textarea') {
    inputHtml = `<textarea id="${inputId}" class="cat-content" data-id="${scene.id}" data-key="${cat.key}"
      rows="2" placeholder="…" ${disabled ? 'disabled' : ''}>${escHtml(entry.content)}</textarea>`;
  } else {
    inputHtml = `<input type="text" id="${inputId}" class="cat-content" data-id="${scene.id}" data-key="${cat.key}"
      value="${escHtml(entry.content)}" placeholder="…" ${disabled ? 'disabled' : ''}>`;
  }

  const hint = cat.hint ? `<span class="cat-hint">${escHtml(cat.hint)}</span>` : '';

  return `
    <div class="cat-row ${disabled ? 'cat-disabled' : ''}" data-key="${cat.key}">
      <label class="cat-check-label">
        <input type="checkbox" class="cat-enabled" data-id="${scene.id}" data-key="${cat.key}"
               ${entry.enabled ? 'checked' : ''}>
        <span class="cat-label">${escHtml(cat.label)}</span>
      </label>
      <div class="cat-input-wrap">
        ${inputHtml}
        ${hint}
      </div>
    </div>`;
}

/* ── Render scenes ────────────────────────────────────────────────────── */
function renderScenes() {
  const list = $('#scenes-list');
  list.innerHTML = '';

  state.scenes.forEach((scene, idx) => {
    const card = document.createElement('div');
    card.className = 'scene-card';
    card.dataset.id = scene.id;

    const thumbsHtml = scene.files.map((f, fi) =>
      `<div class="thumb-wrap">
        <img src="${URL.createObjectURL(f)}" alt="${f.name}">
        <button type="button" class="thumb-remove" data-sid="${scene.id}" data-fi="${fi}" title="Remove">✕</button>
      </div>`
    ).join('');

    const canAddMore = scene.files.length < 9;
    const categoriesHtml = PROMPT_CATEGORIES.map(c => categoryRowHtml(scene, c, idx)).join('');
    const promptText = composeFullPrompt(scene);

    card.innerHTML = `
      <div class="scene-header">
        <div class="scene-num">${idx + 1}</div>
        <span class="scene-title-text">${escHtml(scene.name || 'Untitled Scene')}</span>
        <button type="button" class="btn btn-sm btn-danger remove-scene-btn" data-id="${scene.id}">Remove</button>
      </div>
      <div class="scene-body">
        <div class="field">
          <label>Scene name</label>
          <input type="text" class="scene-name-input" data-id="${scene.id}"
                 value="${escHtml(scene.name)}" placeholder="e.g. Opening shot">
        </div>

        <div class="prompt-builder">
          <div class="prompt-builder-header">
            <label>Prompt builder</label>
            <span class="prompt-builder-note">Included contents are joined in order as: content one, content two, … (no category headers).</span>
          </div>
          <div class="categories-list">${categoriesHtml}</div>
        </div>

        <div class="composed-prompt">
          <label>Full prompt (base + scene)</label>
          <pre class="prompt-preview ${promptText ? '' : 'empty'}" data-id="${scene.id}">${escHtml(promptText || '(No base prompt and no scene categories with content yet)')}</pre>
          <span class="prompt-preview-note" data-id="${scene.id}"></span>
        </div>

        <div class="field">
          <label>Reference images (optional, max 9)</label>
          <div class="image-drop-zone ${!canAddMore ? 'disabled' : ''}" data-id="${scene.id}">
            <input type="file" class="img-file-input" data-id="${scene.id}"
                   accept="image/jpeg,image/png" multiple ${!canAddMore ? 'disabled' : ''}>
            <span class="drop-label">
              ${canAddMore
                ? '<strong>Click or drag</strong> to add images (JPEG / PNG, max 10 MB each)'
                : '<strong>Maximum 9 images reached</strong>'}
            </span>
          </div>
          ${thumbsHtml ? `<div class="image-thumbs">${thumbsHtml}</div>` : ''}
          <span class="image-count-note">${scene.files.length}/9</span>
        </div>
      </div>`;

    list.appendChild(card);
  });
}

function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* ── Event delegation (scenes list) ───────────────────────────────────── */
function initSceneDelegation() {
  const list = $('#scenes-list');

  list.addEventListener('click', e => {
    if (e.target.closest('.remove-scene-btn')) {
      removeScene(+e.target.closest('.remove-scene-btn').dataset.id);
      return;
    }
    if (e.target.closest('.thumb-remove')) {
      const btn = e.target.closest('.thumb-remove');
      removeImage(+btn.dataset.sid, +btn.dataset.fi);
    }
  });

  list.addEventListener('input', e => {
    const sceneId = +e.target.dataset?.id;
    if (!sceneId) return;
    const scene = sceneById(sceneId);
    if (!scene) return;

    if (e.target.classList.contains('scene-name-input')) {
      scene.name = e.target.value;
      const card = e.target.closest('.scene-card');
      const title = $('.scene-title-text', card);
      if (title) title.textContent = scene.name || 'Untitled Scene';
      return;
    }

    if (e.target.classList.contains('cat-enabled')) {
      const key = e.target.dataset.key;
      scene.categories[key].enabled = e.target.checked;
      const row = e.target.closest('.cat-row');
      const input = $('.cat-content', row);
      if (input) input.disabled = !e.target.checked;
      row?.classList.toggle('cat-disabled', !e.target.checked);
      updatePromptPreview(sceneId);
      return;
    }

    if (e.target.classList.contains('cat-content')) {
      const key = e.target.dataset.key;
      scene.categories[key].content = e.target.value;
      updatePromptPreview(sceneId);
      return;
    }
  });

  list.addEventListener('change', e => {
    if (e.target.classList.contains('img-file-input')) {
      addImages(+e.target.dataset.id, [...e.target.files]);
      e.target.value = '';
    }
  });

  list.addEventListener('dragover', e => {
    const zone = e.target.closest('.image-drop-zone');
    if (zone) { e.preventDefault(); zone.classList.add('dragover'); }
  });
  list.addEventListener('dragleave', e => {
    const zone = e.target.closest('.image-drop-zone');
    if (zone) zone.classList.remove('dragover');
  });
  list.addEventListener('drop', e => {
    const zone = e.target.closest('.image-drop-zone');
    if (!zone) return;
    e.preventDefault();
    zone.classList.remove('dragover');
    const files = [...(e.dataTransfer?.files || [])].filter(f => f.type.startsWith('image/'));
    if (files.length) addImages(+zone.dataset.id, files);
  });
}

/* ── Serialize scene for API ──────────────────────────────────────────── */
function sceneToApi(scene, sceneIndex) {
  return {
    name: scene.name || `Scene ${sceneIndex}`,
    categories: scene.categories,
  };
}

/* ── Payload preview ──────────────────────────────────────────────────── */
async function showPayloadPreview() {
  if (!validateForm(false)) return;

  const settings = getGlobalSettings();

  try {
    const res = await fetch('/api/payload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: animName(),
        settings,
        scenes: state.scenes.map((s, i) => ({
          name: sceneToApi(s, i + 1).name,
          categories: Object.fromEntries(
            Object.entries(s.categories).map(([k, v]) => [k, { enabled: v.enabled, content: v.content }])
          ),
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || `HTTP ${res.status}`);
    state.scenes.forEach((s, i) => { if (data[i]) data[i].image_count = s.files.length; });
    $('#payload-json').textContent = JSON.stringify(data, null, 2);
    $('#payload-modal').classList.remove('hidden');
  } catch (err) {
    alert('Could not build payload: ' + err.message);
  }
}

/* ── Validation ───────────────────────────────────────────────────────── */
function validateForm(alert_ = true) {
  const msg = (() => {
    if (!animName()) return 'Please enter an animation name.';
    if (state.scenes.length === 0) return 'Add at least one scene.';
    for (const [i, s] of state.scenes.entries()) {
      if (!composeFullPrompt(s).trim()) {
        return `Scene ${i + 1}: add a global base prompt and/or enable scene categories with content.`;
      }
    }
    return null;
  })();
  if (msg && alert_) alert(msg);
  return !msg;
}

/* ── Generate all ─────────────────────────────────────────────────────── */
async function generateAll() {
  if (!validateForm()) return;
  if (state.generating) return;

  state.generating = true;
  $('#generate-btn').disabled = true;
  $('#preview-btn').disabled = true;

  const results = $('#results-list');
  results.innerHTML = '';
  $('#results-section').classList.remove('hidden');

  const animN = animName();
  const globalSettings = getGlobalSettings();

  const resultEls = state.scenes.map((scene, idx) => {
    const el = document.createElement('div');
    el.className = 'result-item';
    el.id = `result-${scene.id}`;
    el.innerHTML = `
      <div class="result-header">
        <span class="scene-num">${idx + 1}</span>
        <span class="result-name">${escHtml(scene.name || 'Untitled Scene')}</span>
        <span class="status-badge pending">Pending</span>
      </div>
      <div class="progress-bar-wrap"><div class="progress-bar"></div></div>`;
    results.appendChild(el);
    return el;
  });

  $('#results-section').scrollIntoView({ behavior: 'smooth', block: 'start' });

  for (let i = 0; i < state.scenes.length; i++) {
    const scene = state.scenes[i];
    const el = resultEls[i];
    const badge = $('.status-badge', el);
    const bar = $('.progress-bar', el);

    badge.className = 'status-badge running';
    badge.textContent = 'Generating…';
    bar.classList.add('indeterminate');

    try {
      const apiScene = sceneToApi(scene, i + 1);
      const fd = new FormData();
      fd.append('animation_name', animN);
      fd.append('scene_index', String(i + 1));
      fd.append('scene_name', apiScene.name);
      fd.append('scene_categories', JSON.stringify(apiScene.categories));
      fd.append('base_prompt', $('#s-base-prompt').value);
      fd.append('resolution', globalSettings.resolution);
      fd.append('aspect_ratio', globalSettings.aspect_ratio);
      fd.append('generate_audio', globalSettings.generate_audio ? 'true' : 'false');
      if (globalSettings.seed !== null) fd.append('seed', String(globalSettings.seed));
      scene.files.forEach(f => fd.append('images', f));

      const res = await fetch('/api/generate-scene', { method: 'POST', body: fd });
      const data = await res.json();

      if (!res.ok) throw new Error(
        typeof data.detail === 'string' ? data.detail : JSON.stringify(data.detail)
      );

      bar.classList.remove('indeterminate');
      bar.style.width = '100%';
      badge.className = 'status-badge done';
      badge.textContent = 'Done';

      el.insertAdjacentHTML('beforeend', `
        <video class="result-video" controls preload="metadata">
          <source src="${data.local_url}" type="video/mp4">
        </video>
        <div class="result-links">
          <a href="${data.local_url}" download>Download MP4</a>
          <a href="${data.video_url}" target="_blank" rel="noopener">Replicate URL</a>
        </div>`);
    } catch (err) {
      bar.classList.remove('indeterminate');
      bar.style.width = '100%';
      bar.style.background = 'var(--red)';
      badge.className = 'status-badge error';
      badge.textContent = 'Error';
      el.insertAdjacentHTML('beforeend', `<p class="error-msg">${escHtml(err.message)}</p>`);
    }
  }

  state.generating = false;
  $('#generate-btn').disabled = false;
  $('#preview-btn').disabled = false;
}

function initSettingsToggle() {
  const toggle = $('#settings-toggle');
  const body = $('#settings-body');
  toggle.addEventListener('click', () => {
    const open = !body.classList.contains('hidden');
    body.classList.toggle('hidden', open);
    toggle.classList.toggle('open', !open);
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initSettingsToggle();
  initSceneDelegation();

  $('#s-base-prompt').addEventListener('input', updateAllPromptPreviews);

  $('#add-scene-btn').addEventListener('click', addScene);
  $('#preview-btn').addEventListener('click', showPayloadPreview);
  $('#generate-btn').addEventListener('click', generateAll);

  $('#modal-close-btn').addEventListener('click', () =>
    $('#payload-modal').classList.add('hidden'));
  $('#payload-modal').addEventListener('click', e => {
    if (e.target === $('#payload-modal')) $('#payload-modal').classList.add('hidden');
  });

  addScene();
});
