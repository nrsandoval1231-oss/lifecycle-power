// DOM side: configurator controls, URL state, live totals, timeline, status,
// spec card, overlay labels and the bottom sheet on phones.
import { UNITS, DEFAULT_UNIT, getUnit } from './units.js';
import { LOOK } from './look.js';
import { SITE_TYPES, formatDuration } from './plan.js';

const $ = (id) => document.getElementById(id);
const fmt = (v, d = 1) => {
  const r = Math.round(v * 10 ** d) / 10 ** d;
  return r.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: d });
};

export const DEFAULT_CFG = { mw: 40, unit: DEFAULT_UNIT, n1: true, site: 'dc', derate: false, customer: '', sitename: '', brand: 'Life Cycle Power' };

export function readConfig() {
  const q = new URLSearchParams(location.search);
  const cfg = { ...DEFAULT_CFG };
  const mw = parseFloat(q.get('mw'));
  if (isFinite(mw)) cfg.mw = Math.max(5, Math.min(150, Math.round(mw)));
  if (q.get('unit')) cfg.unit = getUnit(q.get('unit')).id;
  if (q.has('n1')) cfg.n1 = q.get('n1') === '1' || q.get('n1') === 'true';
  const alias = { dc: 'dc', datacenter: 'dc', data: 'dc', frac: 'frac', well: 'frac', wellpad: 'frac', mid: 'mid', midstream: 'mid', compressor: 'mid', sub: 'sub', substation: 'sub', utility: 'sub' };
  const type = (q.get('type') || '').toLowerCase().replace(/[^a-z]/g, '');
  if (alias[type]) cfg.site = alias[type];
  // ?site= is the site name; a bare site-type keyword there is accepted too.
  const siteRaw = q.get('site');
  if (siteRaw) {
    const k = siteRaw.toLowerCase().trim();
    if (alias[k] && !q.get('type')) cfg.site = alias[k];
    else cfg.sitename = siteRaw.slice(0, 80);
  }
  if (q.has('derate')) cfg.derate = q.get('derate') === '1' || q.get('derate') === 'true';
  if (q.has('customer')) cfg.customer = q.get('customer').slice(0, 80);
  if (q.has('sitename')) cfg.sitename = q.get('sitename').slice(0, 80);
  if (q.has('brand')) cfg.brand = q.get('brand').slice(0, 60);
  return cfg;
}

export function writeConfig(cfg) {
  const q = new URLSearchParams();
  if (cfg.customer) q.set('customer', cfg.customer);
  if (cfg.sitename) q.set('site', cfg.sitename);
  if (cfg.brand && cfg.brand !== DEFAULT_CFG.brand) q.set('brand', cfg.brand);
  q.set('mw', String(cfg.mw));
  q.set('unit', cfg.unit);
  q.set('n1', cfg.n1 ? '1' : '0');
  q.set('type', cfg.site);
  if (cfg.derate) q.set('derate', '1');
  if (LOOK !== 'studio') q.set('look', LOOK);
  const url = location.pathname + '?' + q.toString().replace(/%20/g, '+') + location.hash;
  history.replaceState(null, '', url);
}

export class UI {
  constructor(cfg, handlers) {
    this.cfg = cfg;
    this.h = handlers;
    this.labelEls = new Map();
    this._build();
    this._bind();
    this.syncControls();
  }

  _build() {
    const units = $('units');
    units.innerHTML = '';
    for (const u of UNITS) {
      const b = document.createElement('button');
      b.className = 'unit-btn';
      b.setAttribute('role', 'radio');
      b.dataset.id = u.id;
      b.innerHTML = `<b>${u.name}</b><span>${fmt(u.mw)} MW</span>`;
      b.title = `${u.name}: ${u.mw} MW, ${u.lengthFt} × ${u.widthFt} ft, ${u.installLabel} install`;
      units.appendChild(b);
    }
    const seg = $('seg-site');
    seg.innerHTML = '';
    for (const s of SITE_TYPES) {
      const b = document.createElement('button');
      b.dataset.v = s.id;
      b.setAttribute('role', 'radio');
      b.textContent = s.label;
      seg.appendChild(b);
    }
  }

  _bind() {
    const cfg = this.cfg;
    const change = () => this.h.onConfig({ ...cfg });

    const mw = $('in-mw');
    mw.addEventListener('input', () => {
      cfg.mw = parseInt(mw.value, 10);
      this._fill(mw);
      $('out-mw').innerHTML = `<b>${cfg.mw}</b> MW`;
      change();
    });
    $('units').addEventListener('click', (e) => {
      const b = e.target.closest('.unit-btn');
      if (!b) return;
      cfg.unit = b.dataset.id;
      this.syncControls();
      change();
    });
    $('seg-n1').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      cfg.n1 = b.dataset.v === '1';
      this.syncControls();
      change();
    });
    $('seg-site').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      cfg.site = b.dataset.v;
      this.syncControls();
      change();
    });
    $('in-derate').addEventListener('change', (e) => {
      cfg.derate = e.target.checked;
      change();
    });

    // editable header text
    document.querySelectorAll('[contenteditable]').forEach((el) => {
      const field = el.dataset.field;
      el.textContent = cfg[field] || '';
      if (field === 'brand' && !cfg.brand) el.textContent = '';
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === 'Escape') {
          e.preventDefault();
          el.blur();
        }
        e.stopPropagation();
      });
      el.addEventListener('paste', (e) => {
        e.preventDefault();
        const text = (e.clipboardData || window.clipboardData).getData('text').replace(/\s+/g, ' ').trim();
        document.execCommand('insertText', false, text);
      });
      el.addEventListener('input', () => {
        cfg[field] = el.textContent.replace(/\s+/g, ' ').trim().slice(0, 80);
        if (!el.textContent.trim()) el.innerHTML = '';
        this.h.onText({ ...cfg });
      });
      el.addEventListener('blur', () => {
        el.textContent = cfg[field] || '';
        window.getSelection()?.removeAllRanges();
      });
    });

    $('btn-deploy').addEventListener('click', () => {
      document.body.classList.remove('sheet-open');
      this.h.onDeploy();
    });
    $('btn-play').addEventListener('click', () => this.h.onPlayPause());
    $('btn-replay').addEventListener('click', () => this.h.onDeploy());
    $('btn-skip').addEventListener('click', () => this.h.onSkip());
    const scrub = $('scrub');
    scrub.addEventListener('input', () => {
      this._fill(scrub);
      this.h.onScrub(parseInt(scrub.value, 10) / 1000);
    });
    scrub.addEventListener('pointerdown', () => this.h.onScrubStart && this.h.onScrubStart());

    $('btn-flow').addEventListener('click', () => this.h.onFlow());
    $('btn-top').addEventListener('click', () => this.h.onTop());
    $('btn-labels').addEventListener('click', () => this.h.onLabels());
    $('btn-shot').addEventListener('click', () => this.h.onShot());
    $('btn-panel').addEventListener('click', () => this.togglePanel());
    $('card-close').addEventListener('click', () => this.h.onDeselect());
    const full = $('btn-full');
    const root = document.documentElement;
    if (!(root.requestFullscreen || root.webkitRequestFullscreen)) full.style.display = 'none';
    full.addEventListener('click', () => {
      const d = document;
      if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
      else (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
    });

    // bottom sheet (phones)
    const handle = $('sheet-handle');
    let y0 = null;
    handle.addEventListener('click', () => {
      if (document.body.classList.contains('panel-hidden')) {
        this.togglePanel(true);
        return;
      }
      document.body.classList.toggle('sheet-open');
      this.h.onLayout();
    });
    handle.addEventListener('touchstart', (e) => (y0 = e.touches[0].clientY), { passive: true });
    handle.addEventListener('touchmove', (e) => {
      if (y0 === null) return;
      const dy = e.touches[0].clientY - y0;
      if (dy < -24) {
        document.body.classList.add('sheet-open');
        document.body.classList.remove('panel-hidden');
        y0 = null;
        this.h.onLayout();
      } else if (dy > 24) {
        if (document.body.classList.contains('sheet-open')) document.body.classList.remove('sheet-open');
        else this.togglePanel(false);
        y0 = null;
        this.h.onLayout();
      }
    }, { passive: true });
    document.querySelector('.kpis').addEventListener('click', () => {
      if (window.innerWidth <= 760 && !document.body.classList.contains('sheet-open')) {
        document.body.classList.add('sheet-open');
        this.h.onLayout();
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.target.closest && e.target.closest('input, [contenteditable]') && e.target.type !== 'range') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === ' ') {
        e.preventDefault();
        this.h.onPlayPause();
      } else if (k === 'f') this.h.onFlow();
      else if (k === 't') this.h.onTop();
      else if (k === 'l') this.h.onLabels();
      else if (k === 'h') this.togglePanel();
      else if (k === 'escape') this.h.onDeselect();
    });
  }

  togglePanel(force) {
    const hidden = force === undefined ? !document.body.classList.contains('panel-hidden') : !force;
    document.body.classList.toggle('panel-hidden', hidden);
    if (hidden) document.body.classList.remove('sheet-open');
    $('btn-panel').setAttribute('aria-pressed', String(!hidden));
    this.h.onLayout();
  }

  _fill(input) {
    const min = parseFloat(input.min);
    const max = parseFloat(input.max);
    const v = ((parseFloat(input.value) - min) / (max - min)) * 100;
    input.style.setProperty('--fill', v + '%');
  }

  syncControls() {
    const cfg = this.cfg;
    const mw = $('in-mw');
    mw.value = cfg.mw;
    this._fill(mw);
    $('out-mw').innerHTML = `<b>${cfg.mw}</b> MW`;
    document.querySelectorAll('.unit-btn').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.id === cfg.unit)));
    document.querySelectorAll('#seg-n1 button').forEach((b) => b.setAttribute('aria-checked', String((b.dataset.v === '1') === cfg.n1)));
    document.querySelectorAll('#seg-site button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.v === cfg.site)));
    $('in-derate').checked = cfg.derate;
    const u = getUnit(cfg.unit);
    $('unit-hint').textContent = `${u.lengthFt} × ${u.widthFt} ft · ${u.installLabel}`;
  }

  setTotals(plan) {
    const d = formatDuration(plan.hours);
    $('k-ttp').textContent = d.value;
    $('k-ttp-u').textContent = d.unit;
    $('k-units').textContent = plan.count;
    $('k-units-u').innerHTML = plan.cfg.n1 ? '<span class="tag">N+1</span>' : '<span class="tag">N</span>';
    $('k-inst').textContent = fmt(plan.installedMW);
    $('k-firm').textContent = fmt(plan.firmMW);
    $('kpi-firm').classList.toggle('warn', plan.firmShort);
    $('kpi-firm').title = plan.firmShort ? 'Firm capacity is below the target load. N+1 covers an outage of one unit.' : 'Capacity with the largest unit out of service';
    $('k-acres').textContent = fmt(plan.acres, plan.acres < 10 ? 1 : 0);
  }

  setTimeline(t, total, playing, phase, hours) {
    const scrub = $('scrub');
    if (document.activeElement !== scrub || playing) {
      scrub.value = Math.round((t / total) * 1000);
      this._fill(scrub);
    }
    document.body.classList.toggle('playing', playing);
    $('btn-play').setAttribute('aria-label', playing ? 'Pause' : 'Play');
    if (this._phase !== phase) {
      $('phase').textContent = phase;
      this._phase = phase;
    }
    let v;
    let u;
    if (hours < 48) {
      v = String(Math.floor(hours));
      u = Math.floor(hours) === 1 ? 'hr' : 'hrs';
    } else {
      v = (hours / 24).toFixed(1);
      u = 'days';
    }
    if (this._clock !== v + u) {
      $('clock').textContent = v;
      $('clock-u').textContent = u;
      this._clock = v + u;
    }
  }

  setStatus(state, text) {
    if (this._status === state + text) return;
    this._status = state + text;
    $('status').dataset.state = state;
    $('status-text').textContent = text;
  }

  setPressed(id, on) {
    $(id).setAttribute('aria-pressed', String(!!on));
  }

  showCard(plan, u) {
    const card = $('card');
    if (u < 0) {
      card.hidden = true;
      document.body.classList.remove('card-open');
      return;
    }
    const unit = plan.unit;
    const site = unit.mw * plan.derateK;
    const fuel = (unit.mw * unit.heatRate) / 1000; // MMBtu/h at full load
    $('card-kicker').textContent = `Unit ${u + 1} of ${plan.count}`;
    $('card-title').textContent = unit.name;
    const rows = [
      ['Output (ISO)', `${fmt(unit.mw)} MW`],
      plan.derateK < 1 ? ['Summer output', `${fmt(site, 2)} MW`] : null,
      ['Footprint', `${unit.lengthFt} × ${unit.widthFt} ft${unit.footprintAssumed ? '*' : ''}`],
      ['Install time', unit.installLabel],
      ['Heat rate', `${unit.heatRate.toLocaleString()} Btu/kWh`],
      ['Fuel at full load', `${fmt(fuel, 0)} MMBtu/h`],
      ['Trailers', String(1 + (unit.auxTrailers || []).length)],
    ].filter(Boolean);
    $('card-specs').innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
    $('card-note').textContent = unit.footprintAssumed ? '* Footprint assumed equal to FT8; confirm before quoting.' : '';
    card.hidden = false;
    document.body.classList.add('card-open');
  }

  // Overlay labels: list of {id, text, x, y, cls, visible}
  setLabels(list) {
    const root = $('labels');
    const seen = new Set();
    for (const l of list) {
      seen.add(l.id);
      let el = this.labelEls.get(l.id);
      if (!el) {
        el = document.createElement('div');
        root.appendChild(el);
        this.labelEls.set(l.id, el);
      }
      const cls = 'lbl ' + (l.cls || '');
      if (el.className !== cls) el.className = cls;
      if (el.textContent !== l.text) el.textContent = l.text;
      el.style.opacity = l.visible ? String(l.alpha ?? 1) : '0';
      el.style.left = l.x.toFixed(1) + 'px';
      el.style.top = l.y.toFixed(1) + 'px';
      el.style.setProperty('--lead', (l.lead || 0).toFixed(1) + 'px');
    }
    for (const [id, el] of this.labelEls) {
      if (!seen.has(id)) {
        el.remove();
        this.labelEls.delete(id);
      }
    }
  }

  toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(this._tt);
    this._tt = setTimeout(() => t.classList.remove('show'), 2200);
  }

  insets() {
    const w = window.innerWidth;
    const hidden = document.body.classList.contains('panel-hidden');
    if (w <= 760) {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      const peek = hidden ? 1.9 * rem : 12.4 * rem;
      return { left: 0, bottom: peek + 4.2 * rem };
    }
    if (hidden) return { left: 0, bottom: 0 };
    const p = $('panel').getBoundingClientRect();
    return { left: p.right, bottom: 0 };
  }
}
