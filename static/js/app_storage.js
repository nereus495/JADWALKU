/**
 * app_storage.js
 * Penyimpanan Data Lokal (LocalStorage) & Logika Klien Lengkap untuk SPA Netlify
 */

const DEFAULT_CATEGORIES = [
  { id: 1, nama: 'Makan', warna: '#ef4444' },
  { id: 2, nama: 'Belanja', warna: '#f59e0b' },
  { id: 3, nama: 'Transport', warna: '#3b82f6' },
  { id: 4, nama: 'Tagihan', warna: '#8b5cf6' },
  { id: 5, nama: 'Hiburan', warna: '#ec4899' },
  { id: 6, nama: 'Lainnya', warna: '#6b7280' }
];

const Storage = {
  get(key, defaultValue) {
    const data = localStorage.getItem('jk_' + key);
    if (!data) return defaultValue;
    try { return JSON.parse(data); } catch (e) { return defaultValue; }
  },
  set(key, value) {
    localStorage.setItem('jk_' + key, JSON.stringify(value));
  },
  init() {
    if (!this.get('categories', null)) {
      this.set('categories', DEFAULT_CATEGORIES);
    }
    if (!this.get('events', null)) {
      this.set('events', []);
    }
    if (!this.get('expenses', null)) {
      this.set('expenses', []);
    }
    if (!this.get('budgets', null)) {
      this.set('budgets', []);
    }
    if (!this.get('settings', null)) {
      this.set('settings', { reminder_minutes: '15', reminder_enabled: true });
    }
  }
};

let calendarInstance = null;
let currentSelectedDate = new Date().toISOString().split('T')[0];
let currentMonthFilter = new Date().toISOString().slice(0, 7);
let pieChartInstance = null;
let trendChartInstance = null;

// ================= ROUTING SPA =================
function navigateTo(pageId) {
  document.querySelectorAll('.page-section').forEach(sec => sec.style.display = 'none');
  const target = document.getElementById('page-' + pageId);
  if (target) target.style.display = 'block';

  document.querySelectorAll('.nav-link').forEach(link => {
    link.classList.toggle('active', link.dataset.page === pageId);
  });

  const navLinks = document.querySelector('.nav-links');
  if (navLinks) navLinks.classList.remove('show');

  if (pageId === 'dashboard') {
    loadDashboard();
  } else if (pageId === 'jadwal') {
    setTimeout(() => {
      if (!calendarInstance) initCalendar();
      else calendarInstance.render();
      loadAgenda(currentSelectedDate);
    }, 50);
  } else if (pageId === 'keuangan') {
    loadKeuangan();
  } else if (pageId === 'pengaturan') {
    loadPengaturan();
  }
}

// ================= NOTIFIKASI PENGINGAT =================
const Reminder = {
  notifiedIds: new Set(),
  check() {
    const settings = Storage.get('settings', { reminder_minutes: '15', reminder_enabled: true });
    if (!settings.reminder_enabled) return;
    if (!('Notification' in window) || Notification.permission !== 'granted') return;

    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    const events = getEventsForDate(todayStr);
    const currMin = now.getHours() * 60 + now.getMinutes();
    const lead = parseInt(settings.reminder_minutes, 10) || 15;

    events.forEach(ev => {
      if (ev.status === 'selesai') return;
      const [h, m] = ev.jam_mulai.split(':').map(Number);
      const evMin = h * 60 + m;
      const diff = evMin - currMin;
      const key = `${todayStr}_${ev.id}_${ev.jam_mulai}`;

      if (diff >= 0 && diff <= lead && !this.notifiedIds.has(key)) {
        this.notifiedIds.add(key);
        new Notification(`⏰ Pengingat: ${ev.judul}`, {
          body: `Kegiatan dimulai ${diff === 0 ? 'sekarang' : `dalam ${diff} menit`} (${ev.jam_mulai} WIB)\n${ev.deskripsi || ''}`,
          icon: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="%232563eb"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>'
        });
      }
    });
  }
};

// ================= LOGIKA JADWAL & AGENDA =================
function getEventsForDate(dateStr) {
  const all = Storage.get('events', []);
  const targetDate = new Date(dateStr + 'T00:00:00');
  const result = [];

  all.forEach(ev => {
    const evDate = new Date(ev.tanggal + 'T00:00:00');
    let match = false;

    if (ev.aturan_ulang === 'tidak') {
      match = (ev.tanggal === dateStr);
    } else if (targetDate >= evDate) {
      if (ev.aturan_ulang === 'harian') match = true;
      else if (ev.aturan_ulang === 'mingguan') match = (targetDate.getDay() === evDate.getDay());
      else if (ev.aturan_ulang === 'bulanan') match = (targetDate.getDate() === evDate.getDate());
    }

    if (match) {
      result.push({ ...ev, instance_tanggal: dateStr });
    }
  });

  result.sort((a, b) => a.jam_mulai.localeCompare(b.jam_mulai));
  return result;
}

function checkClash(targetDate, start, end, excludeId = null) {
  const existing = getEventsForDate(targetDate);
  const clashes = [];
  existing.forEach(ev => {
    if (excludeId && String(ev.id) === String(excludeId)) return;
    if (start < ev.jam_selesai && end > ev.jam_mulai) {
      clashes.push(ev);
    }
  });
  return clashes;
}

function initCalendar() {
  const el = document.getElementById('calendar-container');
  if (!el) return;

  calendarInstance = new FullCalendar.Calendar(el, {
    initialView: 'dayGridMonth',
    locale: 'id',
    headerToolbar: {
      left: 'prev,next today',
      center: 'title',
      right: 'dayGridMonth,dayGridWeek'
    },
    buttonText: { today: 'Hari Ini', month: 'Bulan', week: 'Minggu' },
    selectable: true,
    dayMaxEvents: 3,
    events: function (info, successCallback) {
      const all = Storage.get('events', []);
      const start = new Date(info.startStr);
      const end = new Date(info.endStr);
      const fcEvents = [];

      all.forEach(ev => {
        const evDate = new Date(ev.tanggal + 'T00:00:00');
        const color = ev.status === 'selesai' ? '#10b981' : '#2563eb';

        if (ev.aturan_ulang === 'tidak') {
          if (evDate >= start && evDate <= end) {
            fcEvents.push({
              id: String(ev.id),
              title: ev.judul,
              start: `${ev.tanggal}T${ev.jam_mulai}:00`,
              end: `${ev.tanggal}T${ev.jam_selesai}:00`,
              backgroundColor: color,
              borderColor: color,
              extendedProps: ev
            });
          }
        } else {
          let curr = new Date(Math.max(start.getTime(), evDate.getTime()));
          while (curr <= end) {
            let m = false;
            if (ev.aturan_ulang === 'harian') m = true;
            else if (ev.aturan_ulang === 'mingguan') m = (curr.getDay() === evDate.getDay());
            else if (ev.aturan_ulang === 'bulanan') m = (curr.getDate() === evDate.getDate());

            if (m) {
              const dStr = curr.toISOString().split('T')[0];
              fcEvents.push({
                id: `${ev.id}_${dStr}`,
                title: ev.judul + ' 🔁',
                start: `${dStr}T${ev.jam_mulai}:00`,
                end: `${dStr}T${ev.jam_selesai}:00`,
                backgroundColor: color,
                borderColor: color,
                extendedProps: { ...ev, instance_tanggal: dStr }
              });
            }
            curr.setDate(curr.getDate() + 1);
          }
        }
      });
      successCallback(fcEvents);
    },
    dateClick(info) {
      currentSelectedDate = info.dateStr;
      const picker = document.getElementById('agenda-date-picker');
      if (picker) picker.value = currentSelectedDate;
      loadAgenda(currentSelectedDate);
    },
    eventClick(info) {
      openEditEventModal(info.event.extendedProps);
    }
  });

  calendarInstance.render();
}

function loadAgenda(dateStr) {
  const container = document.getElementById('agenda-container');
  const title = document.getElementById('agenda-title-text');
  if (title) title.textContent = formatTanggalID(dateStr);
  if (!container) return;

  const events = getEventsForDate(dateStr);

  if (events.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📝</div>
        <div class="empty-text">Tidak ada kegiatan pada tanggal ini.</div>
        <button class="btn btn-outline btn-sm" style="margin-top: 0.75rem;" onclick="openAddEventModal('${dateStr}')">
          + Tambah Kegiatan
        </button>
      </div>
    `;
    return;
  }

  container.innerHTML = `
    <div class="agenda-list">
      ${events.map(ev => `
        <div class="agenda-item ${ev.status === 'selesai' ? 'completed' : ''}">
          <div class="agenda-left">
            <input type="checkbox" class="agenda-checkbox" ${ev.status === 'selesai' ? 'checked' : ''} onchange="toggleEventStatus(${ev.id})">
            <span class="agenda-time">${ev.jam_mulai} - ${ev.jam_selesai}</span>
            <div>
              <div class="agenda-title">
                ${escapeHtml(ev.judul)}
                ${ev.aturan_ulang !== 'tidak' ? `<span class="badge badge-secondary">🔁 ${ev.aturan_ulang}</span>` : ''}
              </div>
              ${ev.deskripsi ? `<div class="agenda-desc">${escapeHtml(ev.deskripsi)}</div>` : ''}
            </div>
          </div>
          <div class="agenda-actions">
            <button class="btn btn-outline btn-icon" title="Edit" onclick='openEditEventModal(${JSON.stringify(ev)})'>✏️</button>
            <button class="btn btn-outline btn-icon" title="Hapus" onclick="deleteEvent(${ev.id})">🗑️</button>
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

function toggleEventStatus(id) {
  const events = Storage.get('events', []);
  const ev = events.find(e => e.id === id);
  if (ev) {
    ev.status = ev.status === 'selesai' ? 'belum' : 'selesai';
    Storage.set('events', events);
    showToast(`Status diubah menjadi ${ev.status}`, 'success');
    if (calendarInstance) calendarInstance.refetchEvents();
    loadAgenda(currentSelectedDate);
    loadDashboard();
  }
}

function deleteEvent(id) {
  if (!confirm('Hapus kegiatan ini?')) return;
  let events = Storage.get('events', []);
  events = events.filter(e => e.id !== id);
  Storage.set('events', events);
  showToast('Kegiatan berhasil dihapus', 'success');
  closeModal('modal-event');
  if (calendarInstance) calendarInstance.refetchEvents();
  loadAgenda(currentSelectedDate);
  loadDashboard();
}

// ================= MODAL & CRUD KEGIATAN =================
function openAddEventModal(prefillDate = null) {
  const form = document.getElementById('form-event');
  form.reset();
  document.getElementById('modal-event-title').textContent = 'Tambah Kegiatan Baru';
  document.getElementById('event-id').value = '';
  document.getElementById('event-force').value = 'false';
  document.getElementById('event-tanggal').value = prefillDate || currentSelectedDate || new Date().toISOString().split('T')[0];
  document.getElementById('event-btn-delete').style.display = 'none';

  const now = new Date();
  const nextHour = new Date(now.getTime() + 3600000);
  document.getElementById('event-jam-mulai').value = `${String(now.getHours()).padStart(2, '0')}:00`;
  document.getElementById('event-jam-selesai').value = `${String(nextHour.getHours()).padStart(2, '0')}:00`;

  openModal('modal-event');
}

function openEditEventModal(ev) {
  const form = document.getElementById('form-event');
  form.reset();
  document.getElementById('modal-event-title').textContent = 'Ubah Kegiatan';
  document.getElementById('event-id').value = ev.id;
  document.getElementById('event-force').value = 'false';
  document.getElementById('event-judul').value = ev.judul;
  document.getElementById('event-tanggal').value = ev.tanggal;
  document.getElementById('event-jam-mulai').value = ev.jam_mulai;
  document.getElementById('event-jam-selesai').value = ev.jam_selesai;
  document.getElementById('event-deskripsi').value = ev.deskripsi || '';
  document.getElementById('event-aturan-ulang').value = ev.aturan_ulang || 'tidak';
  document.getElementById('event-status').value = ev.status || 'belum';

  const btnDel = document.getElementById('event-btn-delete');
  btnDel.style.display = 'inline-flex';
  btnDel.onclick = () => deleteEvent(ev.id);

  openModal('modal-event');
}

// ================= KEUANGAN & ANGGARAN =================
function populateCategorySelects() {
  const cats = Storage.get('categories', []);
  const selectExp = document.getElementById('expense-category');
  const selectFilter = document.getElementById('filter-category');
  const selectBudget = document.getElementById('budget-form-category');

  if (selectExp) {
    selectExp.innerHTML = '<option value="">-- Pilih Kategori --</option>' +
      cats.map(c => `<option value="${c.id}">${escapeHtml(c.nama)}</option>`).join('');
  }
  if (selectFilter) {
    selectFilter.innerHTML = '<option value="">Semua Kategori</option>' +
      cats.map(c => `<option value="${c.id}">${escapeHtml(c.nama)}</option>`).join('');
  }
  if (selectBudget) {
    selectBudget.innerHTML = '<option value="total">⭐ Total Pengeluaran Bulanan</option>' +
      '<optgroup label="Berdasarkan Kategori">' +
      cats.map(c => `<option value="${c.id}">${escapeHtml(c.nama)}</option>`).join('') +
      '</optgroup>';
  }
}

function loadKeuangan() {
  populateCategorySelects();
  loadFinancialSummaries();
  loadExpenseTable();
  loadBudgetCards();
}

function loadFinancialSummaries() {
  const expenses = Storage.get('expenses', []);
  const todayStr = new Date().toISOString().split('T')[0];

  const now = new Date();
  const startOfWeek = new Date(now);
  startOfWeek.setDate(now.getDate() - (now.getDay() === 0 ? 6 : now.getDay() - 1));
  const startOfWeekStr = startOfWeek.toISOString().split('T')[0];

  let todayTotal = 0;
  let weekTotal = 0;
  let monthTotal = 0;

  const categoryTotals = {};
  const dailyTotals = {};

  const numDays = new Date(parseInt(currentMonthFilter.split('-')[0]), parseInt(currentMonthFilter.split('-')[1]), 0).getDate();
  for (let i = 1; i <= numDays; i++) {
    const dStr = `${currentMonthFilter}-${String(i).padStart(2, '0')}`;
    dailyTotals[dStr] = 0;
  }

  expenses.forEach(e => {
    if (e.tanggal === todayStr) todayTotal += e.nominal;
    if (e.tanggal >= startOfWeekStr && e.tanggal <= todayStr) weekTotal += e.nominal;

    if (e.tanggal.startsWith(currentMonthFilter)) {
      monthTotal += e.nominal;
      categoryTotals[e.category_id] = (categoryTotals[e.category_id] || 0) + e.nominal;
      if (dailyTotals[e.tanggal] !== undefined) {
        dailyTotals[e.tanggal] += e.nominal;
      }
    }
  });

  const sumToday = document.getElementById('sum-today');
  const sumWeek = document.getElementById('sum-week');
  const sumMonth = document.getElementById('sum-month');
  if (sumToday) sumToday.textContent = formatRupiah(todayTotal);
  if (sumWeek) sumWeek.textContent = formatRupiah(weekTotal);
  if (sumMonth) sumMonth.textContent = formatRupiah(monthTotal);

  renderCharts(categoryTotals, dailyTotals, numDays);
}

function renderCharts(catTotals, dailyTotals, numDays) {
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const textColor = isDark ? '#cbd5e1' : '#475569';
  const gridColor = isDark ? '#334155' : '#e2e8f0';

  const cats = Storage.get('categories', []);
  const labelsPie = [];
  const dataPie = [];
  const colorsPie = [];

  cats.forEach(c => {
    if (catTotals[c.id]) {
      labelsPie.push(c.nama);
      dataPie.push(catTotals[c.id]);
      colorsPie.push(c.warna);
    }
  });

  const ctxPie = document.getElementById('chart-pie-category');
  if (ctxPie) {
    if (pieChartInstance) pieChartInstance.destroy();
    pieChartInstance = new Chart(ctxPie, {
      type: 'doughnut',
      data: {
        labels: labelsPie,
        datasets: [{ data: dataPie, backgroundColor: colorsPie, borderWidth: 2, borderColor: isDark ? '#1e293b' : '#ffffff' }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom', labels: { color: textColor, boxWidth: 12 } },
          tooltip: {
            callbacks: {
              label: (ctx) => ` ${ctx.label}: ${formatRupiah(ctx.parsed)}`
            }
          }
        }
      }
    });
  }

  const labelsTrend = [];
  const dataTrend = [];
  for (let i = 1; i <= numDays; i++) {
    const dStr = `${currentMonthFilter}-${String(i).padStart(2, '0')}`;
    labelsTrend.push(String(i).padStart(2, '0'));
    dataTrend.push(dailyTotals[dStr] || 0);
  }

  const ctxTrend = document.getElementById('chart-daily-trend');
  if (ctxTrend) {
    if (trendChartInstance) trendChartInstance.destroy();
    trendChartInstance = new Chart(ctxTrend, {
      type: 'bar',
      data: {
        labels: labelsTrend,
        datasets: [{ label: 'Pengeluaran', data: dataTrend, backgroundColor: '#3b82f6', borderRadius: 4 }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { grid: { color: gridColor }, ticks: { color: textColor } },
          y: {
            beginAtZero: true,
            grid: { color: gridColor },
            ticks: {
              color: textColor,
              callback: (v) => v >= 1000000 ? (v / 1000000) + 'jt' : (v >= 1000 ? (v / 1000) + 'rb' : v)
            }
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: (ctx) => ` Total: ${formatRupiah(ctx.parsed.y)}` } }
        }
      }
    });
  }
}

function loadExpenseTable() {
  const tbody = document.getElementById('expense-table-body');
  if (!tbody) return;

  const start = document.getElementById('filter-start-date').value;
  const end = document.getElementById('filter-end-date').value;
  const catId = document.getElementById('filter-category').value;
  const search = document.getElementById('filter-search').value.toLowerCase().trim();

  let expenses = Storage.get('expenses', []);
  const cats = Storage.get('categories', []);
  const catMap = Object.fromEntries(cats.map(c => [c.id, c]));

  if (start) expenses = expenses.filter(e => e.tanggal >= start);
  if (end) expenses = expenses.filter(e => e.tanggal <= end);
  if (catId) expenses = expenses.filter(e => String(e.category_id) === String(catId));
  if (search) {
    expenses = expenses.filter(e => {
      const cName = catMap[e.category_id]?.nama.toLowerCase() || '';
      return (e.catatan && e.catatan.toLowerCase().includes(search)) || cName.includes(search);
    });
  }

  expenses.sort((a, b) => b.tanggal.localeCompare(a.tanggal) || b.id - a.id);

  const total = expenses.reduce((s, e) => s + e.nominal, 0);
  document.getElementById('expense-filter-count').textContent = `${expenses.length} transaksi`;
  document.getElementById('expense-filter-total').textContent = `Total: ${formatRupiah(total)}`;

  if (expenses.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5"><div class="empty-state">Tidak ada transaksi ditemukan.</div></td></tr>';
    return;
  }

  tbody.innerHTML = expenses.map(e => {
    const c = catMap[e.category_id] || { nama: 'Lainnya', warna: '#6b7280' };
    return `
      <tr>
        <td style="white-space: nowrap; font-weight: 500;">${e.tanggal}</td>
        <td><span class="cat-pill" style="background-color: ${c.warna};">${escapeHtml(c.nama)}</span></td>
        <td style="font-weight: 700;">${formatRupiah(e.nominal)}</td>
        <td style="color: var(--text-muted);">${escapeHtml(e.catatan || '-')}</td>
        <td style="white-space: nowrap; text-align: right;">
          <button class="btn btn-outline btn-icon" title="Edit" onclick='openEditExpenseModal(${JSON.stringify(e)})'>✏️</button>
          <button class="btn btn-outline btn-icon" title="Hapus" onclick="deleteExpense(${e.id})">🗑️</button>
        </td>
      </tr>
    `;
  }).join('');
}

function loadBudgetCards() {
  const container = document.getElementById('budget-cards-container');
  if (!container) return;

  const budgets = Storage.get('budgets', []).filter(b => b.bulan === currentMonthFilter);
  const expenses = Storage.get('expenses', []).filter(e => e.tanggal.startsWith(currentMonthFilter));
  const cats = Storage.get('categories', []);
  const catMap = Object.fromEntries(cats.map(c => [c.id, c]));

  if (budgets.length === 0) {
    container.innerHTML = `
      <div class="empty-state" style="padding: 1.5rem 0;">
        <div class="empty-icon">🎯</div>
        <div class="empty-text">Belum ada anggaran untuk bulan ini.</div>
        <button class="btn btn-outline btn-sm" style="margin-top: 0.5rem;" onclick="navigateTo('pengaturan')">Atur Anggaran</button>
      </div>
    `;
    return;
  }

  container.innerHTML = budgets.map(b => {
    let spent = 0;
    let title = 'Total Anggaran Bulanan';
    let color = '#2563eb';

    if (b.category_id) {
      const c = catMap[b.category_id];
      title = `Kategori: ${c?.nama || 'Terhapus'}`;
      color = c?.warna || '#64748b';
      spent = expenses.filter(e => e.category_id === b.category_id).reduce((s, e) => s + e.nominal, 0);
    } else {
      spent = expenses.reduce((s, e) => s + e.nominal, 0);
    }

    const pct = b.batas_nominal > 0 ? Math.round((spent / b.batas_nominal) * 100) : 0;
    const status = pct >= 100 ? 'danger' : (pct >= 80 ? 'warning' : 'normal');

    return `
      <div style="margin-bottom: 1.1rem; padding-bottom: 0.8rem; border-bottom: 1px solid var(--card-border);">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.3rem;">
          <span style="font-weight: 600; font-size: 0.92rem; display: flex; align-items: center; gap: 0.4rem;">
            <span class="cat-dot" style="background-color: ${color};"></span>
            ${escapeHtml(title)}
          </span>
          <span class="badge badge-${status}">${pct}%</span>
        </div>
        <div class="progress-container">
          <div class="progress-bar ${status}" style="width: ${Math.min(pct, 100)}%;"></div>
        </div>
        <div style="display: flex; justify-content: space-between; font-size: 0.8rem; color: var(--text-muted);">
          <span>Terpakai: <b>${formatRupiah(spent)}</b></span>
          <span>Batas: ${formatRupiah(b.batas_nominal)}</span>
        </div>
        ${status === 'danger' ? '<div style="font-size: 0.78rem; color: var(--danger); font-weight: 600; margin-top: 2px;">⚠️ Melebihi anggaran!</div>' : ''}
        ${status === 'warning' ? '<div style="font-size: 0.78rem; color: var(--warning); font-weight: 600; margin-top: 2px;">⚠️ Pengeluaran mencapai lebih dari 80%!</div>' : ''}
      </div>
    `;
  }).join('');
}

// ================= MODAL & CRUD PENGELUARAN =================
function openAddExpenseModal() {
  populateCategorySelects();
  const form = document.getElementById('form-expense');
  form.reset();
  document.getElementById('modal-expense-title').textContent = 'Catat Pengeluaran Baru';
  document.getElementById('expense-id').value = '';
  document.getElementById('expense-tanggal').value = new Date().toISOString().split('T')[0];
  openModal('modal-expense');
}

function openEditExpenseModal(e) {
  populateCategorySelects();
  const form = document.getElementById('form-expense');
  form.reset();
  document.getElementById('modal-expense-title').textContent = 'Ubah Catatan Pengeluaran';
  document.getElementById('expense-id').value = e.id;
  document.getElementById('expense-nominal').value = e.nominal;
  document.getElementById('expense-category').value = e.category_id;
  document.getElementById('expense-tanggal').value = e.tanggal;
  document.getElementById('expense-catatan').value = e.catatan || '';
  openModal('modal-expense');
}

function deleteExpense(id) {
  if (!confirm('Hapus transaksi pengeluaran ini?')) return;
  let expenses = Storage.get('expenses', []);
  expenses = expenses.filter(e => e.id !== id);
  Storage.set('expenses', expenses);
  showToast('Transaksi berhasil dihapus', 'success');
  loadKeuangan();
  loadDashboard();
}

// ================= PENGATURAN (KATEGORI, ANGGARAN, NOTIF) =================
function loadPengaturan() {
  loadCategoryList();
  loadBudgetTable();
  loadReminderSettings();
}

function loadCategoryList() {
  const container = document.getElementById('category-list-container');
  if (!container) return;
  const cats = Storage.get('categories', []);
  const expenses = Storage.get('expenses', []);

  container.innerHTML = `
    <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 0.85rem;">
      ${cats.map(c => {
        const count = expenses.filter(e => e.category_id === c.id).length;
        return `
          <div style="display: flex; align-items: center; justify-content: space-between; padding: 0.8rem 1rem; border: 1px solid var(--card-border); border-radius: var(--radius-sm); background: var(--card-bg);">
            <div style="display: flex; align-items: center; gap: 0.6rem;">
              <span style="width: 14px; height: 14px; border-radius: 50%; background-color: ${c.warna}; display: inline-block;"></span>
              <div>
                <div style="font-weight: 600;">${escapeHtml(c.nama)}</div>
                <div style="font-size: 0.78rem; color: var(--text-muted);">${count} transaksi</div>
              </div>
            </div>
            <div style="display: flex; gap: 0.25rem;">
              <button class="btn btn-outline btn-icon" title="Edit" onclick='openEditCategoryModal(${JSON.stringify(c)})'>✏️</button>
              <button class="btn btn-outline btn-icon" title="Hapus" onclick="deleteCategory(${c.id})">🗑️</button>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function openAddCategoryModal() {
  const form = document.getElementById('form-category');
  form.reset();
  document.getElementById('modal-category-title').textContent = 'Tambah Kategori Baru';
  document.getElementById('category-id').value = '';
  document.getElementById('category-warna').value = '#3b82f6';
  openModal('modal-category');
}

function openEditCategoryModal(c) {
  const form = document.getElementById('form-category');
  form.reset();
  document.getElementById('modal-category-title').textContent = 'Ubah Kategori';
  document.getElementById('category-id').value = c.id;
  document.getElementById('category-nama').value = c.nama;
  document.getElementById('category-warna').value = c.warna;
  openModal('modal-category');
}

function deleteCategory(id) {
  if (!confirm('Hapus kategori ini beserta seluruh pengeluarannya?')) return;
  let cats = Storage.get('categories', []);
  cats = cats.filter(c => c.id !== id);
  Storage.set('categories', cats);

  let expenses = Storage.get('expenses', []);
  expenses = expenses.filter(e => e.category_id !== id);
  Storage.set('expenses', expenses);

  let budgets = Storage.get('budgets', []);
  budgets = budgets.filter(b => b.category_id !== id);
  Storage.set('budgets', budgets);

  showToast('Kategori berhasil dihapus', 'success');
  loadPengaturan();
}

function loadBudgetTable() {
  const tbody = document.getElementById('budget-table-body');
  if (!tbody) return;

  const m = document.getElementById('budget-month-selector').value || currentMonthFilter;
  const budgets = Storage.get('budgets', []).filter(b => b.bulan === m);
  const expenses = Storage.get('expenses', []).filter(e => e.tanggal.startsWith(m));
  const cats = Storage.get('categories', []);
  const catMap = Object.fromEntries(cats.map(c => [c.id, c]));

  if (budgets.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5"><div class="empty-state">Belum ada anggaran untuk bulan ini.</div></td></tr>';
    return;
  }

  tbody.innerHTML = budgets.map(b => {
    let spent = 0;
    let title = 'Total Anggaran Bulanan';
    let color = '#2563eb';

    if (b.category_id) {
      const c = catMap[b.category_id];
      title = c?.nama || 'Terhapus';
      color = c?.warna || '#64748b';
      spent = expenses.filter(e => e.category_id === b.category_id).reduce((s, e) => s + e.nominal, 0);
    } else {
      spent = expenses.reduce((s, e) => s + e.nominal, 0);
    }

    const pct = b.batas_nominal > 0 ? Math.round((spent / b.batas_nominal) * 100) : 0;
    const status = pct >= 100 ? 'danger' : (pct >= 80 ? 'warning' : 'normal');

    return `
      <tr>
        <td style="font-weight: 600;">
          <span style="display: flex; align-items: center; gap: 0.4rem;">
            <span class="cat-dot" style="background-color: ${color};"></span>
            ${escapeHtml(title)}
          </span>
        </td>
        <td style="font-weight: 700;">${formatRupiah(b.batas_nominal)}</td>
        <td>${formatRupiah(spent)}</td>
        <td>
          <div style="display: flex; align-items: center; gap: 0.5rem;">
            <div class="progress-container" style="flex: 1; margin: 0;">
              <div class="progress-bar ${status}" style="width: ${Math.min(pct, 100)}%;"></div>
            </div>
            <span class="badge badge-${status}">${pct}%</span>
          </div>
        </td>
        <td style="text-align: right;">
          <button class="btn btn-outline btn-icon" title="Hapus" onclick="deleteBudget(${b.id})">🗑️</button>
        </td>
      </tr>
    `;
  }).join('');
}

function openAddBudgetModal() {
  populateCategorySelects();
  const form = document.getElementById('form-budget');
  form.reset();
  document.getElementById('budget-form-bulan').value = currentMonthFilter;
  openModal('modal-budget');
}

function deleteBudget(id) {
  if (!confirm('Hapus aturan batas anggaran ini?')) return;
  let budgets = Storage.get('budgets', []);
  budgets = budgets.filter(b => b.id !== id);
  Storage.set('budgets', budgets);
  showToast('Batas anggaran dihapus', 'success');
  loadBudgetTable();
}

function loadReminderSettings() {
  const settings = Storage.get('settings', { reminder_minutes: '15', reminder_enabled: true });
  const chk = document.getElementById('setting-reminder-enabled');
  const sel = document.getElementById('setting-reminder-minutes');
  if (chk) chk.checked = settings.reminder_enabled;
  if (sel) sel.value = settings.reminder_minutes || '15';

  const badge = document.getElementById('notification-permission-badge');
  const btn = document.getElementById('btn-request-permission');
  if (badge) {
    if (!('Notification' in window)) {
      badge.textContent = 'Tidak Didukung';
      badge.className = 'badge badge-danger';
    } else if (Notification.permission === 'granted') {
      badge.textContent = 'Izin Aktif';
      badge.className = 'badge badge-success';
      if (btn) btn.style.display = 'none';
    } else {
      badge.textContent = 'Belum Ada Izin';
      badge.className = 'badge badge-warning';
    }
  }
}

// ================= DASHBOARD =================
function loadDashboard() {
  const todayStr = new Date().toISOString().split('T')[0];
  const dateSub = document.getElementById('dashboard-date-today');
  if (dateSub) dateSub.textContent = formatTanggalID(todayStr) + ' (WIB)';

  const expenses = Storage.get('expenses', []);
  const todayExp = expenses.filter(e => e.tanggal === todayStr).reduce((s, e) => s + e.nominal, 0);
  const monthExp = expenses.filter(e => e.tanggal.startsWith(currentMonthFilter)).reduce((s, e) => s + e.nominal, 0);

  const budgets = Storage.get('budgets', []);
  const totalB = budgets.find(b => b.bulan === currentMonthFilter && b.category_id === null);

  const statToday = document.getElementById('stat-expense-today');
  const statMonth = document.getElementById('stat-expense-month');
  const statBudget = document.getElementById('stat-remaining-budget');
  const bar = document.getElementById('budget-progress-bar');
  const barText = document.getElementById('budget-progress-text');

  if (statToday) statToday.textContent = formatRupiah(todayExp);
  if (statMonth) statMonth.textContent = formatRupiah(monthExp);

  if (totalB && totalB.batas_nominal > 0) {
    const sisa = totalB.batas_nominal - monthExp;
    const pct = Math.round((monthExp / totalB.batas_nominal) * 100);
    const status = pct >= 100 ? 'danger' : (pct >= 80 ? 'warning' : 'normal');

    if (statBudget) {
      statBudget.textContent = formatRupiah(sisa);
      statBudget.style.color = sisa < 0 ? 'var(--danger)' : 'var(--text-main)';
    }
    if (bar) {
      bar.style.width = Math.min(pct, 100) + '%';
      bar.className = 'progress-bar ' + status;
    }
    if (barText) {
      barText.innerHTML = `${pct}% dari batas ${formatRupiah(totalB.batas_nominal)} ` +
        (status === 'danger' ? '<span class="badge badge-danger">Melebihi Anggaran!</span>' :
        (status === 'warning' ? '<span class="badge badge-warning">Mendekati Batas (>80%)</span>' : ''));
    }
  } else {
    if (statBudget) statBudget.textContent = 'Belum diatur';
    if (bar) bar.style.width = '0%';
    if (barText) barText.textContent = 'Atur anggaran bulanan di Pengaturan';
  }

  // Agenda Hari Ini
  const todayContainer = document.getElementById('dashboard-today-events');
  const todayEvents = getEventsForDate(todayStr);
  if (todayContainer) {
    if (todayEvents.length === 0) {
      todayContainer.innerHTML = '<div class="empty-state"><div class="empty-icon">☕</div><div class="empty-text">Tidak ada kegiatan hari ini. Santai sejenak!</div></div>';
    } else {
      todayContainer.innerHTML = todayEvents.map(ev => `
        <div class="agenda-item ${ev.status === 'selesai' ? 'completed' : ''}">
          <div class="agenda-left">
            <input type="checkbox" class="agenda-checkbox" ${ev.status === 'selesai' ? 'checked' : ''} onchange="toggleEventStatus(${ev.id})">
            <span class="agenda-time">${ev.jam_mulai} - ${ev.jam_selesai}</span>
            <div>
              <div class="agenda-title">${escapeHtml(ev.judul)} ${ev.aturan_ulang !== 'tidak' ? '🔁' : ''}</div>
              ${ev.deskripsi ? `<div class="agenda-desc">${escapeHtml(ev.deskripsi)}</div>` : ''}
            </div>
          </div>
          <div><span class="badge ${ev.status === 'selesai' ? 'badge-success' : 'badge-primary'}">${ev.status === 'selesai' ? 'Selesai' : 'Belum'}</span></div>
        </div>
      `).join('');
    }
  }

  // 3 Kegiatan Terdekat Mendatang
  const upContainer = document.getElementById('dashboard-upcoming-events');
  if (upContainer) {
    const upcoming = [];
    const now = new Date();
    for (let i = 1; i <= 30 && upcoming.length < 3; i++) {
      const d = new Date(now);
      d.setDate(now.getDate() + i);
      const dStr = d.toISOString().split('T')[0];
      const evs = getEventsForDate(dStr);
      evs.forEach(e => {
        if (upcoming.length < 3) upcoming.push(e);
      });
    }

    if (upcoming.length === 0) {
      upContainer.innerHTML = '<div class="empty-state"><div class="empty-icon">📅</div><div class="empty-text">Belum ada agenda mendatang dalam waktu dekat.</div></div>';
    } else {
      upContainer.innerHTML = upcoming.map(ev => `
        <div class="agenda-item">
          <div class="agenda-left">
            <span class="badge badge-secondary" style="font-size: 0.75rem;">${formatTanggalID(ev.instance_tanggal)}</span>
            <span class="agenda-time">${ev.jam_mulai}</span>
            <div>
              <div class="agenda-title">${escapeHtml(ev.judul)} ${ev.aturan_ulang !== 'tidak' ? '🔁' : ''}</div>
              ${ev.deskripsi ? `<div class="agenda-desc">${escapeHtml(ev.deskripsi)}</div>` : ''}
            </div>
          </div>
        </div>
      `).join('');
    }
  }
}

// ================= MODAL HELPERS =================
function openModal(id) {
  const m = document.getElementById(id);
  if (m) m.classList.add('active');
}
function closeModal(id) {
  const m = document.getElementById(id);
  if (m) m.classList.remove('active');
}
function escapeHtml(text) {
  if (!text) return '';
  const d = document.createElement('div');
  d.textContent = text;
  return d.innerHTML;
}

// ================= INITIALIZATION & LISTENERS =================
document.addEventListener('DOMContentLoaded', () => {
  Storage.init();

  // Setup Month Selectors
  const kMonth = document.getElementById('keuangan-month-selector');
  if (kMonth) {
    kMonth.value = currentMonthFilter;
    kMonth.addEventListener('change', (e) => {
      currentMonthFilter = e.target.value;
      loadFinancialSummaries();
      loadBudgetCards();
    });
  }

  const bMonth = document.getElementById('budget-month-selector');
  if (bMonth) {
    bMonth.value = currentMonthFilter;
    bMonth.addEventListener('change', () => loadBudgetTable());
  }

  const aPicker = document.getElementById('agenda-date-picker');
  if (aPicker) {
    aPicker.value = currentSelectedDate;
    aPicker.addEventListener('change', (e) => {
      currentSelectedDate = e.target.value;
      loadAgenda(currentSelectedDate);
      if (calendarInstance) calendarInstance.gotoDate(currentSelectedDate);
    });
  }

  // Event Form Submit
  const formEvent = document.getElementById('form-event');
  if (formEvent) {
    formEvent.addEventListener('submit', (e) => {
      e.preventDefault();
      const id = document.getElementById('event-id').value;
      const judul = document.getElementById('event-judul').value.trim();
      const tanggal = document.getElementById('event-tanggal').value;
      const jam_mulai = document.getElementById('event-jam-mulai').value;
      const jam_selesai = document.getElementById('event-jam-selesai').value;
      const deskripsi = document.getElementById('event-deskripsi').value.trim();
      const aturan_ulang = document.getElementById('event-aturan-ulang').value;
      const status = document.getElementById('event-status').value;
      const force = document.getElementById('event-force').value === 'true';

      if (jam_selesai < jam_mulai) {
        showToast('Jam selesai tidak boleh lebih awal dari jam mulai!', 'danger');
        return;
      }

      if (!force) {
        const clashes = checkClash(tanggal, jam_mulai, jam_selesai, id);
        if (clashes.length > 0) {
          const names = clashes.map(c => `'${c.judul}' (${c.jam_mulai}-${c.jam_selesai})`).join(', ');
          if (confirm(`Waktu bentrok dengan: ${names}. Tetap simpan kegiatan ini?`)) {
            document.getElementById('event-force').value = 'true';
          } else {
            return;
          }
        }
      }

      let events = Storage.get('events', []);
      if (id) {
        const idx = events.findIndex(ev => ev.id === parseInt(id));
        if (idx !== -1) {
          events[idx] = { ...events[idx], judul, tanggal, jam_mulai, jam_selesai, deskripsi, aturan_ulang, status };
        }
      } else {
        const newId = events.length > 0 ? Math.max(...events.map(ev => ev.id)) + 1 : 1;
        events.push({ id: newId, judul, tanggal, jam_mulai, jam_selesai, deskripsi, aturan_ulang, status });
      }

      Storage.set('events', events);
      showToast('Kegiatan berhasil disimpan!', 'success');
      closeModal('modal-event');
      if (calendarInstance) calendarInstance.refetchEvents();
      loadAgenda(tanggal);
      loadDashboard();
    });
  }

  // Expense Form Submit
  const formExpense = document.getElementById('form-expense');
  if (formExpense) {
    formExpense.addEventListener('submit', (e) => {
      e.preventDefault();
      const id = document.getElementById('expense-id').value;
      const nominal = parseFloat(document.getElementById('expense-nominal').value);
      const category_id = parseInt(document.getElementById('expense-category').value);
      const tanggal = document.getElementById('expense-tanggal').value;
      const catatan = document.getElementById('expense-catatan').value.trim();

      if (!nominal || nominal <= 0) return showToast('Nominal harus lebih dari 0', 'danger');
      if (!category_id) return showToast('Pilih kategori pengeluaran', 'danger');

      let expenses = Storage.get('expenses', []);
      if (id) {
        const idx = expenses.findIndex(exp => exp.id === parseInt(id));
        if (idx !== -1) {
          expenses[idx] = { ...expenses[idx], nominal, category_id, tanggal, catatan };
        }
      } else {
        const newId = expenses.length > 0 ? Math.max(...expenses.map(exp => exp.id)) + 1 : 1;
        expenses.push({ id: newId, nominal, category_id, tanggal, catatan });
      }

      Storage.set('expenses', expenses);
      showToast('Pengeluaran berhasil dicatat!', 'success');
      closeModal('modal-expense');
      loadKeuangan();
      loadDashboard();
    });
  }

  // Category Form Submit
  const formCat = document.getElementById('form-category');
  if (formCat) {
    formCat.addEventListener('submit', (e) => {
      e.preventDefault();
      const id = document.getElementById('category-id').value;
      const nama = document.getElementById('category-nama').value.trim();
      const warna = document.getElementById('category-warna').value;

      if (!nama) return showToast('Nama kategori wajib diisi', 'danger');

      let cats = Storage.get('categories', []);
      if (id) {
        const idx = cats.findIndex(c => c.id === parseInt(id));
        if (idx !== -1) cats[idx] = { ...cats[idx], nama, warna };
      } else {
        const newId = cats.length > 0 ? Math.max(...cats.map(c => c.id)) + 1 : 1;
        cats.push({ id: newId, nama, warna });
      }

      Storage.set('categories', cats);
      showToast('Kategori berhasil disimpan!', 'success');
      closeModal('modal-category');
      loadPengaturan();
    });
  }

  // Budget Form Submit
  const formBudget = document.getElementById('form-budget');
  if (formBudget) {
    formBudget.addEventListener('submit', (e) => {
      e.preventDefault();
      const bulan = document.getElementById('budget-form-bulan').value;
      const catVal = document.getElementById('budget-form-category').value;
      const nominal = parseFloat(document.getElementById('budget-form-nominal').value);

      if (!nominal || nominal <= 0) return showToast('Nominal harus lebih dari 0', 'danger');

      const category_id = catVal === 'total' ? null : parseInt(catVal);
      let budgets = Storage.get('budgets', []);

      const idx = budgets.findIndex(b => b.bulan === bulan && b.category_id === category_id);
      if (idx !== -1) {
        budgets[idx].batas_nominal = nominal;
      } else {
        const newId = budgets.length > 0 ? Math.max(...budgets.map(b => b.id)) + 1 : 1;
        budgets.push({ id: newId, bulan, category_id, batas_nominal: nominal });
      }

      Storage.set('budgets', budgets);
      showToast('Batas anggaran berhasil disimpan!', 'success');
      closeModal('modal-budget');
      loadBudgetTable();
      loadBudgetCards();
      loadDashboard();
    });
  }

  // Filter & CSV Export Listeners
  const btnApplyFilter = document.getElementById('btn-apply-filter');
  if (btnApplyFilter) btnApplyFilter.addEventListener('click', loadExpenseTable);

  const btnResetFilter = document.getElementById('btn-reset-filter');
  if (btnResetFilter) {
    btnResetFilter.addEventListener('click', () => {
      document.getElementById('filter-start-date').value = '';
      document.getElementById('filter-end-date').value = '';
      document.getElementById('filter-category').value = '';
      document.getElementById('filter-search').value = '';
      loadExpenseTable();
    });
  }

  const btnExport = document.getElementById('btn-export-csv');
  if (btnExport) {
    btnExport.addEventListener('click', () => {
      let expenses = Storage.get('expenses', []);
      const cats = Storage.get('categories', []);
      const catMap = Object.fromEntries(cats.map(c => [c.id, c]));

      let csv = '\ufeffTanggal;Kategori;Nominal (Rp);Catatan\r\n';
      expenses.forEach(e => {
        const cName = catMap[e.category_id]?.nama || '-';
        csv += `${e.tanggal};${cName};${e.nominal};"${(e.catatan || '').replace(/"/g, '""')}"\r\n`;
      });

      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `transaksi_pengeluaran_${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  // Reminder Permission & Save
  const btnReq = document.getElementById('btn-request-permission');
  if (btnReq) {
    btnReq.addEventListener('click', async () => {
      if ('Notification' in window) {
        const p = await Notification.requestPermission();
        loadReminderSettings();
        if (p === 'granted') showToast('Izin notifikasi aktif!', 'success');
      }
    });
  }

  const btnSaveRem = document.getElementById('btn-save-reminder-settings');
  if (btnSaveRem) {
    btnSaveRem.addEventListener('click', () => {
      const enabled = document.getElementById('setting-reminder-enabled').checked;
      const minutes = document.getElementById('setting-reminder-minutes').value;
      Storage.set('settings', { reminder_minutes: minutes, reminder_enabled: enabled });
      showToast('Pengaturan pengingat berhasil disimpan!', 'success');
    });
  }

  // Theme Changed Event (Chart.js & FullCalendar Update)
  window.addEventListener('themeChanged', () => {
    if (calendarInstance) calendarInstance.render();
    if (document.getElementById('page-keuangan').style.display !== 'none') {
      loadFinancialSummaries();
    }
  });

  // Start Reminder Polling & Init Dashboard
  navigateTo('dashboard');
  Reminder.check();
  setInterval(() => Reminder.check(), 30000);
});
