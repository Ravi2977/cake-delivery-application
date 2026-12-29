/* Admin panel behaviour: navigation, forms, image picker, live notifications. No build step needed. */
(function () {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const csrf = $('meta[name="csrf-token"]')?.content || '';
  const icons = () => window.lucide && window.lucide.createIcons();
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  async function post(url, body) {
    const isForm = body instanceof FormData;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'x-csrf-token': csrf, Accept: 'application/json', ...(isForm ? {} : { 'Content-Type': 'application/json' }) },
      body: isForm ? body : JSON.stringify(body || {}),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.success === false) throw new Error(data.message || 'Something went wrong');
    return data;
  }

  // ---- Toasts ---------------------------------------------------------------
  const toasts = $('#toasts');
  function dismiss(el) {
    el.classList.add('hide');
    setTimeout(() => el.remove(), 300);
  }
  function toast(message, type = 'ok', { html = false, sticky = false } = {}) {
    if (!toasts) return;
    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.innerHTML = `<i data-lucide="${type === 'err' ? 'circle-alert' : type === 'new' ? 'bell-ring' : 'circle-check'}"></i><span>${html ? message : esc(message)}</span>`;
    toasts.appendChild(el);
    icons();
    el.addEventListener('click', (e) => { if (e.target.tagName !== 'A') dismiss(el); });
    if (!sticky) setTimeout(() => dismiss(el), 5000);
  }
  $$('.toast').forEach((el) => {
    el.addEventListener('click', () => dismiss(el));
    setTimeout(() => dismiss(el), 5000);
  });

  // ---- Sidebar + dropdowns --------------------------------------------------
  $('#menuBtn')?.addEventListener('click', () => document.body.classList.toggle('nav-open'));
  $('#sidebarBackdrop')?.addEventListener('click', () => document.body.classList.remove('nav-open'));

  function bindDropdown(button, panel, onOpen) {
    if (!button || !panel) return;
    button.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = !panel.classList.contains('open');
      $$('.dropdown.open').forEach((d) => d.classList.remove('open'));
      panel.classList.toggle('open', willOpen);
      if (willOpen && onOpen) onOpen();
    });
  }
  bindDropdown($('#userBtn'), $('#userPanel'));
  $$('[data-menu]').forEach((btn) => bindDropdown(btn, btn.nextElementSibling));
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.dropdown')) $$('.dropdown.open').forEach((d) => d.classList.remove('open'));
  });

  // ---- Confirmations --------------------------------------------------------
  document.addEventListener('submit', (e) => {
    const msg = e.target.dataset.confirm || e.submitter?.dataset.confirmBtn;
    if (msg && !window.confirm(msg)) e.preventDefault();
  });

  // ---- Inline toggles (Active / Approved ...) -------------------------------
  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-toggle]');
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    btn.classList.add('busy');
    try {
      const data = await post(btn.dataset.toggle);
      btn.classList.toggle('on', Boolean(data.value));
    } catch (err) {
      toast(err.message, 'err');
    }
    btn.classList.remove('busy');
  });

  // ---- Drag to reorder ------------------------------------------------------
  function initSortables(root = document) {
    if (!window.Sortable) return;
    $$('[data-sortable]', root).forEach((list) => {
      if (list._sortable) return;
      list._sortable = new Sortable(list, {
        handle: '.drag-handle', animation: 200,
        onEnd: async () => {
          try {
            await post(list.dataset.sortable, { ids: $$('[data-id]', list).map((el) => el.dataset.id) });
            toast('Order saved');
          } catch (err) { toast(err.message, 'err'); }
        },
      });
    });
    $$('.image-field[data-multiple] .img-list', root).forEach((list) => { if (!list._sortable) list._sortable = new Sortable(list, { animation: 200 }); });
    $$('.repeater-rows', root).forEach((list) => { if (!list._sortable) list._sortable = new Sortable(list, { handle: '.repeater-handle', animation: 200 }); });
  }

  // ---- Repeaters (variants, slides, slots ...) ------------------------------
  document.addEventListener('click', (e) => {
    const add = e.target.closest('.repeater-add');
    if (add) {
      const repeater = add.closest('.repeater');
      const rows = $('.repeater-rows', repeater);
      repeater._next = Math.max(repeater._next || 0, rows.children.length) + 1;
      rows.insertAdjacentHTML('beforeend', $('template', repeater).innerHTML.replaceAll('__i__', `n${repeater._next}`));
      icons();
      initSortables(repeater);
      rows.lastElementChild.querySelector('.input')?.focus();
      return;
    }
    const remove = e.target.closest('.repeater-remove');
    if (remove) remove.closest('.repeater-row').remove();
  });

  // ---- Media picker ---------------------------------------------------------
  const modal = $('#mediaModal');
  const picker = { multiple: false, selected: new Set(), onSelect: null, page: 1, pages: 1, q: '' };

  function renderPick(item, prepend) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'media-pick';
    btn.dataset.url = item.url;
    btn.innerHTML = `<img src="${esc(item.url)}" alt="${esc(item.alt)}" loading="lazy">`;
    $('#mediaGrid')[prepend ? 'prepend' : 'append'](btn);
    return btn;
  }

  async function loadMedia(reset) {
    const grid = $('#mediaGrid');
    if (reset) {
      picker.page = 1;
      grid.innerHTML = '<div class="skeleton"></div>'.repeat(10);
    }
    try {
      const res = await fetch(`/admin/media/json?page=${picker.page}&q=${encodeURIComponent(picker.q)}`, { headers: { Accept: 'application/json' } });
      const data = await res.json();
      if (reset) grid.innerHTML = '';
      data.items.forEach((item) => renderPick(item));
      picker.pages = data.pages;
      $('#mediaMore').hidden = picker.page >= picker.pages;
      if (!data.total) grid.innerHTML = '<p class="muted">No images yet - upload your first one.</p>';
    } catch {
      grid.innerHTML = '<p class="muted">Could not load images.</p>';
    }
  }

  function updatePickerState() {
    $('#mediaUse').disabled = picker.selected.size === 0;
    $('#mediaHint').textContent = picker.multiple ? `${picker.selected.size} selected` : '';
  }

  function openPicker({ multiple = false, onSelect }) {
    Object.assign(picker, { multiple, onSelect, q: '' });
    picker.selected.clear();
    $('#mediaSearch').value = '';
    updatePickerState();
    modal.classList.add('open');
    loadMedia(true);
  }
  const closePicker = () => modal.classList.remove('open');

  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal || e.target.closest('[data-modal-close]')) return closePicker();
      const pick = e.target.closest('.media-pick');
      if (!pick) return;
      if (!picker.multiple) {
        picker.selected.clear();
        $$('.media-pick.selected', modal).forEach((el) => el.classList.remove('selected'));
      }
      const on = !pick.classList.contains('selected');
      pick.classList.toggle('selected', on);
      if (on) picker.selected.add(pick.dataset.url); else picker.selected.delete(pick.dataset.url);
      updatePickerState();
    });
    modal.addEventListener('dblclick', (e) => { if (e.target.closest('.media-pick') && picker.selected.size) $('#mediaUse').click(); });
    $('#mediaUse').addEventListener('click', () => {
      if (picker.onSelect) picker.onSelect([...picker.selected]);
      closePicker();
    });
    $('#mediaMore').addEventListener('click', () => { picker.page += 1; loadMedia(false); });
    let timer;
    $('#mediaSearch').addEventListener('input', (e) => {
      clearTimeout(timer);
      timer = setTimeout(() => { picker.q = e.target.value.trim(); loadMedia(true); }, 300);
    });
    $('#mediaUpload').addEventListener('change', async (e) => {
      const items = await uploadFiles(e.target.files);
      e.target.value = '';
      items.reverse().forEach((item) => {
        const btn = renderPick(item, true);
        if (picker.multiple || picker.selected.size === 0) { btn.classList.add('selected'); picker.selected.add(item.url); }
      });
      updatePickerState();
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePicker(); });
  }

  async function uploadFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return [];
    const form = new FormData();
    files.forEach((f) => form.append('files', f));
    toast(`Uploading ${files.length} image${files.length > 1 ? 's' : ''}...`);
    try {
      const data = await post('/admin/media/upload', form);
      toast('Upload complete');
      return data.items;
    } catch (err) {
      toast(err.message, 'err');
      return [];
    }
  }

  // Image fields inside forms
  document.addEventListener('click', (e) => {
    const pickBtn = e.target.closest('[data-media-pick]');
    if (pickBtn) {
      const field = pickBtn.closest('.image-field');
      const multiple = field.hasAttribute('data-multiple');
      const list = $('.img-list', field);
      openPicker({
        multiple,
        onSelect: (urls) => {
          if (!multiple) list.innerHTML = '';
          urls.forEach((url) => list.insertAdjacentHTML('beforeend', `<div class="img-tile"><img src="${esc(url)}" alt=""><input type="hidden" name="${esc(field.dataset.name)}" value="${esc(url)}"><button type="button" class="img-remove" title="Remove">&times;</button></div>`));
        },
      });
      return;
    }
    const removeBtn = e.target.closest('.img-remove');
    if (removeBtn) removeBtn.closest('.img-tile').remove();
  });

  // ---- Rich text (Quill) ----------------------------------------------------
  if (window.Quill) {
    $$('.richtext').forEach((box) => {
      const textarea = $('textarea', box);
      const quill = new Quill($('.richtext-editor', box), {
        theme: 'snow',
        modules: { toolbar: { container: [[{ header: [2, 3, false] }], ['bold', 'italic', 'underline'], [{ list: 'ordered' }, { list: 'bullet' }], ['blockquote', 'link', 'image'], ['clean']], handlers: {
          image() { openPicker({ onSelect: ([url]) => { if (url) this.quill.insertEmbed((this.quill.getSelection(true) || { index: 0 }).index, 'image', url); } }); },
        } } },
      });
      const sync = () => { textarea.value = quill.getText().trim() || box.querySelector('.ql-editor img') ? quill.root.innerHTML : ''; };
      quill.on('text-change', sync);
      textarea.form?.addEventListener('submit', sync);
    });
  }

  // ---- Media library page ---------------------------------------------------
  const dropzone = $('#dropzone');
  const afterLibraryUpload = (items) => { if (items.length) setTimeout(() => location.reload(), 600); };
  $('#libraryUpload')?.addEventListener('change', async (e) => afterLibraryUpload(await uploadFiles(e.target.files)));
  if (dropzone) {
    ['dragenter', 'dragover'].forEach((ev) => dropzone.addEventListener(ev, (e) => { e.preventDefault(); dropzone.classList.add('over'); }));
    ['dragleave', 'drop'].forEach((ev) => dropzone.addEventListener(ev, (e) => { e.preventDefault(); dropzone.classList.remove('over'); }));
    dropzone.addEventListener('drop', async (e) => {
      dropzone.classList.add('busy');
      afterLibraryUpload(await uploadFiles(e.dataTransfer.files));
      dropzone.classList.remove('busy');
    });
  }
  document.addEventListener('change', async (e) => {
    if (!e.target.matches('[data-alt]')) return;
    try { await post(e.target.dataset.alt, { alt: e.target.value }); toast('Description saved'); } catch (err) { toast(err.message, 'err'); }
  });
  document.addEventListener('click', async (e) => {
    const del = e.target.closest('[data-media-delete]');
    if (del) {
      if (!window.confirm('Delete this image? Pages using it will show a broken image.')) return;
      try { await post(del.dataset.mediaDelete); del.closest('.media-card').remove(); toast('Image deleted'); } catch (err) { toast(err.message, 'err'); }
      return;
    }
    const copy = e.target.closest('[data-copy]');
    if (copy) {
      const url = copy.dataset.copy.startsWith('/') ? location.origin + copy.dataset.copy : copy.dataset.copy;
      navigator.clipboard?.writeText(url).then(() => toast('Link copied'));
    }
  });

  // ---- Dashboard: count-up numbers + sales chart ----------------------------
  $$('[data-count]').forEach((el) => {
    const target = Number(el.dataset.count) || 0;
    const prefix = el.dataset.prefix || '';
    const start = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - start) / 900);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = prefix + Math.round(target * eased).toLocaleString('en-IN');
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  const chartEl = $('#salesChart');
  if (chartEl && window.Chart) {
    const rows = JSON.parse(chartEl.dataset.chart);
    const ctx = chartEl.getContext('2d');
    const gradient = ctx.createLinearGradient(0, 0, 0, 280);
    gradient.addColorStop(0, 'rgba(214, 51, 108, 0.35)');
    gradient.addColorStop(1, 'rgba(214, 51, 108, 0)');
    new Chart(ctx, {
      type: 'line',
      data: { labels: rows.map((r) => r.label), datasets: [{ data: rows.map((r) => r.total), borderColor: '#d6336c', backgroundColor: gradient, fill: true, tension: 0.4, borderWidth: 2.5, pointRadius: 3, pointBackgroundColor: '#fff', pointBorderColor: '#d6336c', pointBorderWidth: 2 }] },
      options: {
        maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { backgroundColor: '#3b2220', padding: 12, cornerRadius: 10, displayColors: false, callbacks: { label: (c) => `Rs. ${c.parsed.y.toLocaleString('en-IN')} - ${rows[c.dataIndex].count} orders` } } },
        scales: { x: { grid: { display: false }, ticks: { color: '#8a7570', maxRotation: 0, autoSkipPadding: 14 } }, y: { beginAtZero: true, grid: { color: '#f5ebe1' }, ticks: { color: '#8a7570', callback: (v) => `Rs. ${Number(v).toLocaleString('en-IN')}` } } },
      },
    });
  }

  // ---- Notification bell (live via Server-Sent Events) ----------------------
  const bell = $('#bell');
  if (bell) {
    const count = $('#bellCount');
    const list = $('#bellList');
    const setCount = (n) => { count.textContent = n > 99 ? '99+' : n; count.hidden = n <= 0; };
    const ago = (d) => {
      const mins = Math.round((Date.now() - new Date(d)) / 60000);
      if (mins < 1) return 'just now';
      if (mins < 60) return `${mins} min ago`;
      if (mins < 1440) return `${Math.round(mins / 60)} hr ago`;
      return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    };
    async function refresh() {
      try {
        const data = await (await fetch('/admin/notifications/json', { headers: { Accept: 'application/json' } })).json();
        if (!data.success) return;
        setCount(data.unread);
        list.innerHTML = data.items.length
          ? data.items.map((n) => `<a class="${n.isRead ? '' : 'unread'}" href="/admin/notifications/${n._id}/open"><span><strong>${esc(n.title)}</strong><small>${esc(n.message)}</small><small>${ago(n.createdAt)}</small></span></a>`).join('')
          : '<p class="muted pad">No notifications yet.</p>';
      } catch { /* offline - try again on the next event */ }
    }
    bindDropdown($('#bellBtn'), $('#bellPanel'), refresh);
    const readAll = async (e) => { e.preventDefault(); e.stopPropagation(); await post('/admin/notifications/read-all').catch(() => {}); if ($('#pageReadAll')) location.reload(); else refresh(); };
    $('#bellReadAll').addEventListener('click', readAll);
    $('#pageReadAll')?.addEventListener('click', readAll);

    // Short two-tone chime generated in the browser (no audio file needed).
    function chime(urgent) {
      if (document.body.dataset.sound !== '1') return;
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        const ctx = new Ctx();
        (urgent ? [880, 1175, 880, 1175] : [784, 1047]).forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.value = freq;
          const t = ctx.currentTime + i * 0.18;
          gain.gain.setValueAtTime(0.0001, t);
          gain.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
          osc.connect(gain).connect(ctx.destination);
          osc.start(t);
          osc.stop(t + 0.18);
        });
      } catch { /* browsers block sound until the page has been clicked once */ }
    }

    refresh();
    if (window.EventSource) {
      const stream = new EventSource('/admin/notifications/stream');
      stream.addEventListener('notification', (e) => {
        const n = JSON.parse(e.data);
        const urgent = n.priority === 'high';
        refresh();
        bell.classList.remove('ringing');
        void bell.offsetWidth;
        bell.classList.add('ringing');
        chime(urgent);
        toast(`<strong>${esc(n.title)}</strong>${n.link ? ` &nbsp;<a href="/admin/notifications/${n.id}/open">View</a>` : ''}`, 'new', { html: true, sticky: urgent });
      });
    }
  }

  icons();
  initSortables();
})();
