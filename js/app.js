(function () {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  let viewer, popupEl, activeAnchor = null;

  document.addEventListener('DOMContentLoaded', init);

  async function init() {
    await customElements.whenDefined('model-viewer');
    viewer = $('#viewer');
    popupEl = $('#popup');

    setupViewer();
    setupMenu();
    setupModals();
    setupPopupClose();
    await loadHotspots();
  }

  // ---------- Viewer ----------
  function setupViewer() {
    const cfg = window.CONFIG || {};
    const cam = cfg.camera || {};
    const progressBar = $('#progress-bar');
    const progressFill = $('.progress-bar__fill', progressBar);
    progressBar.hidden = false;

    viewer.addEventListener('progress', (e) => {
      const p = e.detail.totalProgress || 0;
      progressFill.style.width = Math.round(p * 100) + '%';
    });
    viewer.addEventListener('load', () => { progressBar.hidden = true; });
    viewer.addEventListener('error', (e) => {
      console.error('Model load error:', e);
      progressBar.hidden = true;
    });

    if (cfg.model) viewer.src = cfg.model;
    if (cam.initial) viewer.setAttribute('camera-orbit', cam.initial);
    if (cam.minOrbit) viewer.setAttribute('min-camera-orbit', cam.minOrbit);
    if (cam.maxOrbit) viewer.setAttribute('max-camera-orbit', cam.maxOrbit);
    if (cam.decay) viewer.setAttribute('interpolation-decay', cam.decay);
    if (viewer.loaded) progressBar.hidden = true;
  }

  // ---------- Hotspots ----------
  async function loadHotspots() {
    const url = (window.CONFIG && window.CONFIG.hotspots) || './data/hotspots.json';
    let data = [];
    try {
      const res = await fetch(url);
      data = await res.json();
    } catch (e) { console.warn('Hotspots not loaded:', e); return; }
    data.forEach((hs, i) => createHotspot(hs, i));
  }

  function createHotspot(hs, index) {
    const btn = document.createElement('button');
    btn.className = 'hotspot';
    btn.type = 'button';
    btn.slot = 'hotspot-' + (hs.id || index);
    btn.setAttribute('data-position', (hs.position || [0, 0, 0]).join(' '));
    btn.setAttribute('data-normal', (hs.normal || [0, 1, 0]).join(' '));
    btn.setAttribute('aria-label', hs.title || 'Точка интереса');

    const pulse = document.createElement('span');
    pulse.className = 'hotspot__pulse';
    btn.appendChild(pulse);

    btn.addEventListener('click', (e) => { e.stopPropagation(); openPopup(hs, btn); });
    viewer.appendChild(btn);
  }

  // ---------- Popup ----------
  function setupPopupClose() {
    document.addEventListener('click', (e) => {
      if (!popupEl.hidden && !popupEl.contains(e.target) && !e.target.closest('.hotspot')) {
        closePopup();
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !popupEl.hidden) closePopup();
    });
  }

  function openPopup(hs, anchorEl) {
    if (activeAnchor === anchorEl) { closePopup(); return; }
    closePopup(true);

    activeAnchor = anchorEl;
    viewer.classList.add('popup-open');

    popupEl.innerHTML =
      '<div class="popup__content">' +
        '<button class="popup__close" aria-label="Закрыть">×</button>' +
        '<div class="popup__body">' + renderMarkdown(hs.content || '') + '</div>' +
      '</div>';
    popupEl.hidden = false;
    popupEl.classList.remove('closing');

    popupEl.querySelector('.popup__close').addEventListener('click', () => closePopup());

    positionPopup();
    const ro = new ResizeObserver(() => positionPopup());
    ro.observe(popupEl);
    popupEl._ro = ro;
  }

  function positionPopup() {
    if (!activeAnchor || popupEl.hidden) return;
    const rect = activeAnchor.getBoundingClientRect();
    const popupRect = popupEl.getBoundingClientRect();
    const margin = 12;

    let left = rect.left + rect.width / 2 - popupRect.width / 2;
    let top = rect.top - popupRect.height - margin;

    if (top < 8) top = rect.bottom + margin;
    left = Math.max(8, Math.min(left, window.innerWidth - popupRect.width - 8));
    top = Math.max(8, Math.min(top, window.innerHeight - popupRect.height - 8));

    popupEl.style.left = left + 'px';
    popupEl.style.top = top + 'px';
  }

  function closePopup(instant) {
    if (popupEl.hidden) return;
    if (popupEl._ro) { popupEl._ro.disconnect(); popupEl._ro = null; }
    activeAnchor = null;
    viewer.classList.remove('popup-open');

    if (instant) {
      popupEl.hidden = true;
      popupEl.innerHTML = '';
      return;
    }
    popupEl.classList.add('closing');
    setTimeout(() => {
      popupEl.hidden = true;
      popupEl.classList.remove('closing');
      popupEl.innerHTML = '';
    }, 180);
  }

  // ---------- Markdown ----------
  function renderMarkdown(src) {
    if (window.marked && typeof window.marked.parse === 'function') {
      return window.marked.parse(src, { breaks: true, gfm: true });
    }
    // Fallback: если marked не загрузился — простой рендер
    const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    return esc(src)
      .replace(/^### (.*)$/gm, '<h3>$1</h3>')
      .replace(/^## (.*)$/gm, '<h2>$1</h2>')
      .replace(/^# (.*)$/gm, '<h1>$1</h1>')
      .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img alt="$1" src="$2">')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/^- (.*)$/gm, '<li>$1</li>')
      .replace(/\n/g, '<br>');
  }

  // ---------- Menu ----------
  function setupMenu() {
    const btn = $('#menu-btn');
    const menu = $('#menu');

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      menu.hidden = !menu.hidden;
    });

    document.addEventListener('click', (e) => {
      if (!menu.hidden && !menu.contains(e.target) && !btn.contains(e.target)) {
        menu.hidden = true;
      }
    });

    menu.addEventListener('click', (e) => {
      const item = e.target.closest('.menu__item');
      if (!item) return;
      menu.hidden = true;
      const action = item.dataset.action;
      if (action === 'fuel') openFuelModal();
      if (action === 'service') openServiceModal();
    });
  }

  // ---------- Modals ----------
  function setupModals() {
    document.querySelectorAll('.modal').forEach((modal) => {
      modal.querySelector('.modal__backdrop').addEventListener('click', () => closeModal(modal));
      modal.querySelector('.modal__close').addEventListener('click', () => closeModal(modal));
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal:not([hidden])').forEach(closeModal);
      }
    });
  }

  function openModal(modal) { modal.hidden = false; }
  function closeModal(modal) {
    const c = modal.querySelector('.modal__content');
    if (c) {
      c.style.animation = 'slideUp 0.18s reverse';
    }
    setTimeout(() => {
      modal.hidden = true;
      if (c) c.style.animation = '';
    }, 160);
  }

  // ---------- Fuel ----------
  async function openFuelModal() {
    const modal = $('#modal-fuel');
    const container = $('#fuel-table');
    container.innerHTML = '<p>Загрузка…</p>';
    openModal(modal);

    const url = (window.CONFIG && window.CONFIG.fuel) || './data/fuel.csv';
    let text = '';
    try {
      const res = await fetch(url);
      text = await res.text();
    } catch (e) {
      container.innerHTML = '<p>Не удалось загрузить данные.</p>';
      return;
    }

    const rows = parseCSV(text);
    if (!rows.length) { container.innerHTML = '<p>Нет данных.</p>'; return; }

    const headers = ['Дата', 'Пробег', 'Литры', 'Цена', 'Тип бензина', 'АЗС'];
    let html = '<table class="fuel-table"><thead><tr>';
    headers.forEach((h) => { html += '<th>' + h + '</th>'; });
    html += '</tr></thead><tbody>';
    rows.forEach((r) => {
      html += '<tr>';
      for (let i = 0; i < 6; i++) html += '<td>' + escapeHtml(r[i] || '') + '</td>';
      html += '</tr>';
    });
    html += '</tbody></table>';
    container.innerHTML = html;
  }

  function parseCSV(text) {
    text = text.replace(/^\uFEFF/, '');
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    return lines.map((line) => line.split(';'));
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  // ---------- Service ----------
  function openServiceModal() {
    const modal = $('#modal-service');
    const container = $('#service-list');
    const items = (window.CONFIG && window.CONFIG.service) || [];

    container.innerHTML = items.map((item, i) =>
      '<div class="service-item" data-index="' + i + '">' +
        '<button class="service-item__toggle" type="button">' +
          '<span>' + escapeHtml(item.title || '') + '</span>' +
          '<span class="service-item__arrow">▾</span>' +
        '</button>' +
        '<div class="service-item__content"><div class="service-item__body"><div class="service-item__body-inner">' +
          renderMarkdown(item.content || '') +
        '</div></div></div>' +
      '</div>'
    ).join('');

    container.querySelectorAll('.service-item__toggle').forEach((btn) => {
      btn.addEventListener('click', () => {
        btn.parentElement.classList.toggle('open');
      });
    });

    openModal(modal);
  }

  // Позиционирование попапа при скролле/ресайзе
  window.addEventListener('resize', positionPopup);
  window.addEventListener('scroll', positionPopup, true);
})();