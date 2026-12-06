import { LOOK_SCHEMA, LOOK_TABS, PALETTES, DEFAULT_LOOK, sanitizeLook, randomLook } from '../shared/config.js';

// Tam ekran karakter editörü. Şema tablosundan otomatik üretilir.
export class Creator {
  constructor({ screen, canvas, tabs, fields, onDone, onCancel }) {
    Object.assign(this, { screen, canvas, tabsEl: tabs, fieldsEl: fields, onDone, onCancel });
    this.tab = 'body';
    this.look = { ...DEFAULT_LOOK };
    this.preview = null;
    this.renderTabs();

    this.tabsEl.addEventListener('click', (e) => {
      const b = e.target.closest('[data-tab]');
      if (!b) return;
      this.tab = b.dataset.tab;
      this.renderTabs(); this.renderFields();
      this.preview?.focus(['face', 'hair', 'extra'].includes(this.tab) ? 'face' : 'full');
    });

    this.fieldsEl.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-v]');
      if (!b) return;
      const key = b.closest('[data-key]').dataset.key;
      const d = LOOK_SCHEMA[key];
      this.set({ [key]: d.type === 'bool' ? b.dataset.v === '1' : b.dataset.v });
    });
    this.fieldsEl.addEventListener('input', (e) => {
      const el = e.target;
      const key = el.closest('[data-key]')?.dataset.key;
      if (!key) return;
      if (el.type === 'range') { this.set({ [key]: +el.value }, { soft: true }); el.closest('.cf').querySelector('output').textContent = this.fmt(key); }
      if (el.type === 'color') this.set({ [key]: el.value }, { soft: true });
    });
    this.fieldsEl.addEventListener('change', () => this.renderFields());

    document.querySelectorAll('[data-focus]').forEach((b) => b.addEventListener('click', () => this.preview?.focus(b.dataset.focus)));
  }

  async open(look) {
    this.look = sanitizeLook(look);
    this.initial = { ...this.look };
    if (!this.preview) {
      const { Preview } = await import('../scene/world.js');
      this.preview = new Preview(this.canvas);
    }
    this.preview.setLook(this.look);
    this.preview.focus('full');
    this.tab = 'body';
    this.renderTabs(); this.renderFields();
  }

  set(patch, { soft = false } = {}) {
    this.look = sanitizeLook({ ...this.look, ...patch });
    // cinsiyet değişince uyumsuz seçimleri düzelt
    if (patch.gender === 'f' && this.look.facialHair !== 'none') this.look.facialHair = 'none';
    clearTimeout(this.t);
    this.t = setTimeout(() => this.preview?.setLook(this.look, { wave: false }), soft ? 60 : 0);
    if (!soft) this.renderFields();
  }

  random() { this.look = randomLook(this.look.gender); this.preview?.setLook(this.look); this.renderFields(); }
  reset() { this.look = { ...DEFAULT_LOOK, gender: this.look.gender }; this.preview?.setLook(this.look); this.renderFields(); }

  fmt(key) {
    const v = this.look[key];
    if (key === 'height') return `${Math.round(v * 172)} cm`;
    return `%${Math.round(v * 100)}`;
  }

  renderTabs() {
    this.tabsEl.innerHTML = Object.entries(LOOK_TABS)
      .map(([id, label]) => `<button type="button" role="tab" data-tab="${id}" aria-selected="${id === this.tab}">${label}</button>`).join('');
  }

  renderFields() {
    const L = this.look;
    const rows = Object.entries(LOOK_SCHEMA).filter(([, d]) => d.tab === this.tab).filter(([k]) => {
      if (k === 'facialHair' && L.gender === 'f') return false;
      if (k === 'hatColor' && L.hat === 'none') return false;
      if (k === 'hairColor' && L.hair === 'bald') return false;
      return true;
    });
    this.fieldsEl.innerHTML = rows.map(([k, d]) => {
      let ctrl = '';
      if (d.type === 'enum') {
        ctrl = `<div class="seg wrap" data-key="${k}">${Object.entries(d.options).map(([v, lab]) => `<button type="button" data-v="${v}" aria-pressed="${L[k] === v}">${lab}</button>`).join('')}</div>`;
      } else if (d.type === 'bool') {
        ctrl = `<div class="seg" data-key="${k}"><button type="button" data-v="0" aria-pressed="${!L[k]}">Yok</button><button type="button" data-v="1" aria-pressed="${L[k]}">Var</button></div>`;
      } else if (d.type === 'range') {
        ctrl = `<div data-key="${k}"><input type="range" min="${d.min}" max="${d.max}" step="${d.step}" value="${L[k]}" /></div>`;
      } else if (d.type === 'color') {
        const list = [...new Set([...(PALETTES[d.palette] || []), ...(d.extra || [])])];
        ctrl = `<div class="swatches" data-key="${k}">${list.map((c) => `<button type="button" style="background:${c}" data-v="${c}" aria-label="${c}" aria-pressed="${L[k] === c}"></button>`).join('')}
          <label class="custom" title="Özel renk" style="${list.includes(L[k]) ? '' : `background:${L[k]}`}">+<input type="color" value="${L[k]}" /></label></div>`;
      }
      const out = d.type === 'range' ? `<output>${this.fmt(k)}</output>` : '';
      return `<div class="cf"><span>${d.label}${out}</span>${ctrl}</div>`;
    }).join('');
  }
}

export function describeLook(l) {
  const g = l.gender === 'f' ? 'Kadın' : 'Erkek';
  const hair = LOOK_SCHEMA.hair.options[l.hair].toLocaleLowerCase('tr');
  const top = LOOK_SCHEMA.top.options[l.top].toLocaleLowerCase('tr');
  return `${g}, ${Math.round(l.height * 172)} cm · ${hair} saç · ${top}`;
}
