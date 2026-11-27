/**
 * Logika Modul Keuangan
 * CRUD Transaksi, Chart.js (Pie & Tren Harian), Filter/Pencarian, Kartu Anggaran, dan Ekspor CSV
 */

let pieChartInstance = null;
let trendChartInstance = null;
let currentMonthFilter = new Date().toISOString().slice(0, 7); // YYYY-MM

document.addEventListener('DOMContentLoaded', () => {
  setupFilterControls();
  setupExpenseForm();
  loadSummaryAndCharts();
  loadExpenses();
  loadBudgets();

  // Dengarkan perubahan tema untuk menyesuaikan warna teks & grid Chart.js
  window.addEventListener('themeChanged', () => {
    updateChartTheme();
  });
});

/**
 * Mendapatkan konfigurasi warna Chart.js berdasarkan tema aktif
 */
function getChartThemeColors() {
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  return {
    textColor: isDark ? '#cbd5e1' : '#475569',
    gridColor: isDark ? '#334155' : '#e2e8f0'
  };
}

/**
 * Memuat Ringkasan Angka dan Data Grafik
 */
async function loadSummaryAndCharts() {
  try {
    const res = await fetch(`/api/expenses/summary?bulan=${currentMonthFilter}`);
    if (!res.ok) throw new Error('Gagal memuat ringkasan keuangan');
    const data = await res.json();

    // Perbarui nilai ringkasan
    const todayEl = document.getElementById('sum-today');
    const weekEl = document.getElementById('sum-week');
    const monthEl = document.getElementById('sum-month');

    if (todayEl) todayEl.textContent = formatRupiah(data.today_total);
    if (weekEl) weekEl.textContent = formatRupiah(data.week_total);
    if (monthEl) monthEl.textContent = formatRupiah(data.month_total);

    // Render atau Perbarui Chart.js
    renderPieChart(data.pie_chart);
    renderTrendChart(data.trend_chart);
  } catch (err) {
    console.error(err);
  }
}

/**
 * Render Pie Chart (Distribusi Pengeluaran Per Kategori)
 */
function renderPieChart(pieData) {
  const ctx = document.getElementById('chart-pie-category');
  if (!ctx) return;

  const colors = getChartThemeColors();

  if (pieChartInstance) {
    pieChartInstance.destroy();
  }

  if (!pieData || pieData.labels.length === 0) {
    const parent = ctx.parentElement;
    parent.innerHTML = `
      <canvas id="chart-pie-category"></canvas>
      <div id="pie-empty-msg" class="empty-state" style="padding: 1.5rem 0;">
        <div class="empty-icon">📊</div>
        <div class="empty-text">Belum ada pengeluaran pada bulan ini.</div>
      </div>
    `;
    return;
  } else {
    const emptyMsg = document.getElementById('pie-empty-msg');
    if (emptyMsg) emptyMsg.remove();
  }

  pieChartInstance = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: pieData.labels,
      datasets: [{
        data: pieData.data,
        backgroundColor: pieData.colors,
        borderWidth: 2,
        borderColor: document.documentElement.getAttribute('data-theme') === 'dark' ? '#1e293b' : '#ffffff'
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            color: colors.textColor,
            boxWidth: 12,
            font: { size: 12 }
          }
        },
        tooltip: {
          callbacks: {
            label: function (ctx) {
              const label = ctx.label || '';
              const val = ctx.parsed || 0;
              return ` ${label}: ${formatRupiah(val)}`;
            }
          }
        }
      }
    }
  });
}

/**
 * Render Tren Pengeluaran Harian (Line / Bar Chart)
 */
function renderTrendChart(trendData) {
  const ctx = document.getElementById('chart-daily-trend');
  if (!ctx) return;

  const colors = getChartThemeColors();

  if (trendChartInstance) {
    trendChartInstance.destroy();
  }

  trendChartInstance = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: trendData.labels,
      datasets: [{
        label: 'Pengeluaran (Rp)',
        data: trendData.data,
        backgroundColor: '#3b82f6',
        borderRadius: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: {
          grid: { color: colors.gridColor },
          ticks: { color: colors.textColor, font: { size: 10 } }
        },
        y: {
          beginAtZero: true,
          grid: { color: colors.gridColor },
          ticks: {
            color: colors.textColor,
            callback: function (val) {
              if (val >= 1000000) return (val / 1000000) + 'jt';
              if (val >= 1000) return (val / 1000) + 'rb';
              return val;
            }
          }
        }
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: function (ctx) {
              return ` Total: ${formatRupiah(ctx.parsed.y)}`;
            }
          }
        }
      }
    }
  });
}

/**
 * Memperbarui Warna Chart saat Dark Mode diubah
 */
function updateChartTheme() {
  const colors = getChartThemeColors();
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';

  if (pieChartInstance) {
    pieChartInstance.options.plugins.legend.labels.color = colors.textColor;
    pieChartInstance.data.datasets[0].borderColor = isDark ? '#1e293b' : '#ffffff';
    pieChartInstance.update();
  }

  if (trendChartInstance) {
    trendChartInstance.options.scales.x.grid.color = colors.gridColor;
    trendChartInstance.options.scales.x.ticks.color = colors.textColor;
    trendChartInstance.options.scales.y.grid.color = colors.gridColor;
    trendChartInstance.options.scales.y.ticks.color = colors.textColor;
    trendChartInstance.update();
  }
}

/**
 * Memuat Daftar Transaksi dengan Filter & Pencarian
 */
async function loadExpenses() {
  const tableBody = document.getElementById('expense-table-body');
  const countEl = document.getElementById('expense-filter-count');
  const totalEl = document.getElementById('expense-filter-total');
  if (!tableBody) return;

  const startDate = document.getElementById('filter-start-date').value;
  const endDate = document.getElementById('filter-end-date').value;
  const categoryId = document.getElementById('filter-category').value;
  const search = document.getElementById('filter-search').value.trim();

  let params = new URLSearchParams();
  if (startDate) params.append('start_date', startDate);
  if (endDate) params.append('end_date', endDate);
  if (categoryId) params.append('category_id', categoryId);
  if (search) params.append('q', search);

  tableBody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: var(--text-muted); padding: 1.5rem;">Memuat transaksi...</td></tr>';

  try {
    const res = await fetch(`/api/expenses?${params.toString()}`);
    if (!res.ok) throw new Error('Gagal memuat transaksi');
    const data = await res.json();

    if (countEl) countEl.textContent = `${data.count} transaksi`;
    if (totalEl) totalEl.textContent = `Total: ${formatRupiah(data.total)}`;

    if (data.expenses.length === 0) {
      tableBody.innerHTML = `
        <tr>
          <td colspan="5">
            <div class="empty-state" style="padding: 2rem 0;">
              <div class="empty-icon">💸</div>
              <div class="empty-text">Tidak ada transaksi yang cocok dengan kriteria filter.</div>
            </div>
          </td>
        </tr>
      `;
      return;
    }

    tableBody.innerHTML = data.expenses.map(exp => `
      <tr>
        <td style="white-space: nowrap; font-weight: 500;">${exp.tanggal}</td>
        <td>
          <span class="cat-pill" style="background-color: ${exp.category_warna};">
            ${escapeHtml(exp.category_nama)}
          </span>
        </td>
        <td style="font-weight: 700; color: var(--text-main);">${formatRupiah(exp.nominal)}</td>
        <td style="color: var(--text-muted); max-width: 280px;">${escapeHtml(exp.catatan || '-')}</td>
        <td style="white-space: nowrap; text-align: right;">
          <button class="btn btn-outline btn-icon" title="Ubah Transaksi" onclick='openEditExpenseModal(${JSON.stringify(exp)})'>
            ✏️
          </button>
          <button class="btn btn-outline btn-icon" title="Hapus Transaksi" onclick="deleteExpense(${exp.id})">
            🗑️
          </button>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    console.error(err);
    tableBody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: var(--danger);">Gagal memuat data.</td></tr>';
  }
}

/**
 * Memuat Kartu Progres Anggaran
 */
async function loadBudgets() {
  const container = document.getElementById('budget-cards-container');
  if (!container) return;

  try {
    const res = await fetch(`/api/budgets?bulan=${currentMonthFilter}`);
    if (!res.ok) throw new Error('Gagal memuat data anggaran');
    const data = await res.json();

    const items = [];
    if (data.total_budget && data.total_budget.batas_nominal > 0) {
      items.push({
        nama: 'Total Anggaran Bulanan',
        warna: '#2563eb',
        ...data.total_budget
      });
    }

    if (data.category_budgets) {
      data.category_budgets.forEach(b => {
        items.push({
          nama: `Kategori: ${b.category_nama}`,
          warna: b.category_warna,
          ...b
        });
      });
    }

    if (items.length === 0) {
      container.innerHTML = `
        <div class="empty-state" style="padding: 1.25rem 0;">
          <div class="empty-icon">🎯</div>
          <div class="empty-text">Belum ada anggaran yang ditentukan untuk bulan ini.</div>
          <a href="/pengaturan" class="btn btn-outline btn-sm" style="margin-top: 0.5rem;">Atur Anggaran</a>
        </div>
      `;
      return;
    }

    container.innerHTML = items.map(item => `
      <div style="margin-bottom: 1.1rem; padding-bottom: 0.8rem; border-bottom: 1px solid var(--card-border);">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.3rem;">
          <span style="font-weight: 600; font-size: 0.92rem; display: flex; align-items: center; gap: 0.4rem;">
            <span class="cat-dot" style="background-color: ${item.warna};"></span>
            ${escapeHtml(item.nama)}
          </span>
          <span class="badge badge-${item.status === 'danger' ? 'danger' : (item.status === 'warning' ? 'warning' : 'primary')}">
            ${item.persen}%
          </span>
        </div>
        <div class="progress-container">
          <div class="progress-bar ${item.status}" style="width: ${Math.min(item.persen, 100)}%;"></div>
        </div>
        <div style="display: flex; justify-content: space-between; font-size: 0.8rem; color: var(--text-muted);">
          <span>Terpakai: <b>${formatRupiah(item.terpakai)}</b></span>
          <span>Batas: ${formatRupiah(item.batas_nominal)}</span>
        </div>
        ${item.status === 'danger' ? '<div style="font-size: 0.78rem; color: var(--danger); font-weight: 600; margin-top: 2px;">⚠️ Melebihi anggaran!</div>' : ''}
        ${item.status === 'warning' ? '<div style="font-size: 0.78rem; color: var(--warning); font-weight: 600; margin-top: 2px;">⚠️ Pengeluaran mencapai lebih dari 80%!</div>' : ''}
      </div>
    `).join('');
  } catch (err) {
    console.error('Gagal memuat anggaran:', err);
  }
}

/**
 * Filter & Pencarian Controls Setup
 */
function setupFilterControls() {
  const btnFilter = document.getElementById('btn-apply-filter');
  const btnReset = document.getElementById('btn-reset-filter');
  const btnExport = document.getElementById('btn-export-csv');
  const monthSelector = document.getElementById('keuangan-month-selector');

  if (monthSelector) {
    monthSelector.value = currentMonthFilter;
    monthSelector.addEventListener('change', (e) => {
      currentMonthFilter = e.target.value;
      loadSummaryAndCharts();
      loadBudgets();
    });
  }

  if (btnFilter) {
    btnFilter.addEventListener('click', () => loadExpenses());
  }

  if (btnReset) {
    btnReset.addEventListener('click', () => {
      document.getElementById('filter-start-date').value = '';
      document.getElementById('filter-end-date').value = '';
      document.getElementById('filter-category').value = '';
      document.getElementById('filter-search').value = '';
      loadExpenses();
    });
  }

  if (btnExport) {
    btnExport.addEventListener('click', () => {
      const startDate = document.getElementById('filter-start-date').value;
      const endDate = document.getElementById('filter-end-date').value;
      const categoryId = document.getElementById('filter-category').value;
      const search = document.getElementById('filter-search').value.trim();

      let params = new URLSearchParams();
      if (startDate) params.append('start_date', startDate);
      if (endDate) params.append('end_date', endDate);
      if (categoryId) params.append('category_id', categoryId);
      if (search) params.append('q', search);

      window.location.href = `/api/expenses/export?${params.toString()}`;
    });
  }
}

/**
 * Modal & Form Pengeluaran
 */
function setupExpenseForm() {
  const form = document.getElementById('form-expense');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const id = document.getElementById('expense-id').value;
    const nominal = document.getElementById('expense-nominal').value;
    const category_id = document.getElementById('expense-category').value;
    const tanggal = document.getElementById('expense-tanggal').value;
    const catatan = document.getElementById('expense-catatan').value.trim();

    if (!nominal || parseFloat(nominal) <= 0) {
      showToast('Nominal harus lebih dari 0', 'danger');
      return;
    }
    if (!category_id) {
      showToast('Pilih kategori pengeluaran', 'danger');
      return;
    }

    const payload = { nominal: parseFloat(nominal), category_id: parseInt(category_id), tanggal, catatan };
    const url = id ? `/api/expenses/${id}` : '/api/expenses';
    const method = id ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method: method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (!res.ok) {
        showToast(data.error || 'Gagal menyimpan transaksi', 'danger');
        return;
      }

      showToast(data.message, 'success');
      closeModal('modal-expense');
      loadExpenses();
      loadSummaryAndCharts();
      loadBudgets();
    } catch (err) {
      showToast('Terjadi kesalahan jaringan', 'danger');
    }
  });
}

function openAddExpenseModal() {
  const form = document.getElementById('form-expense');
  if (form) form.reset();

  document.getElementById('modal-expense-title').textContent = 'Catat Pengeluaran Baru';
  document.getElementById('expense-id').value = '';
  document.getElementById('expense-tanggal').value = new Date().toISOString().split('T')[0];

  openModal('modal-expense');
}

function openEditExpenseModal(expense) {
  const form = document.getElementById('form-expense');
  if (form) form.reset();

  document.getElementById('modal-expense-title').textContent = 'Ubah Catatan Pengeluaran';
  document.getElementById('expense-id').value = expense.id;
  document.getElementById('expense-nominal').value = expense.nominal;
  document.getElementById('expense-category').value = expense.category_id;
  document.getElementById('expense-tanggal').value = expense.tanggal;
  document.getElementById('expense-catatan').value = expense.catatan || '';

  openModal('modal-expense');
}

async function deleteExpense(id) {
  if (!confirm('Hapus transaksi pengeluaran ini?')) return;

  try {
    const res = await fetch(`/api/expenses/${id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Gagal menghapus');
    showToast('Transaksi berhasil dihapus', 'success');
    loadExpenses();
    loadSummaryAndCharts();
    loadBudgets();
  } catch (err) {
    showToast('Gagal menghapus transaksi', 'danger');
  }
}

function openModal(id) {
  const modal = document.getElementById(id);
  if (modal) modal.classList.add('active');
}

function closeModal(id) {
  const modal = document.getElementById(id);
  if (modal) modal.classList.remove('active');
}

function escapeHtml(text) {
  if (!text) return '';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
