/**
 * Logika Modul Pengaturan
 * Kelola Kategori Kustom, Aturan Anggaran Bulanan, dan Preferensi Notifikasi Pengingat
 */

let currentBudgetMonth = new Date().toISOString().slice(0, 7);

document.addEventListener('DOMContentLoaded', () => {
  setupCategorySection();
  setupBudgetSection();
  setupReminderSection();
});

// ==========================================
// 1. KELOLA KATEGORI
// ==========================================
function setupCategorySection() {
  loadCategoriesList();

  const form = document.getElementById('form-category');
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = document.getElementById('category-id').value;
      const nama = document.getElementById('category-nama').value.trim();
      const warna = document.getElementById('category-warna').value;

      if (!nama) {
        showToast('Nama kategori wajib diisi', 'danger');
        return;
      }

      const url = id ? `/api/categories/${id}` : '/api/categories';
      const method = id ? 'PUT' : 'POST';

      try {
        const res = await fetch(url, {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ nama, warna })
        });
        const data = await res.json();

        if (!res.ok) {
          showToast(data.error || 'Gagal menyimpan kategori', 'danger');
          return;
        }

        showToast(data.message, 'success');
        closeModal('modal-category');
        loadCategoriesList();
      } catch (err) {
        showToast('Terjadi kesalahan jaringan', 'danger');
      }
    });
  }
}

async function loadCategoriesList() {
  const container = document.getElementById('category-list-container');
  if (!container) return;

  try {
    const res = await fetch('/api/categories');
    if (!res.ok) throw new Error('Gagal memuat kategori');
    const categories = await res.json();

    if (categories.length === 0) {
      container.innerHTML = '<div class="empty-state">Belum ada kategori tersedia.</div>';
      return;
    }

    container.innerHTML = `
      <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 0.85rem;">
        ${categories.map(cat => `
          <div style="display: flex; align-items: center; justify-content: space-between; padding: 0.8rem 1rem; border: 1px solid var(--card-border); border-radius: var(--radius-sm); background: var(--card-bg);">
            <div style="display: flex; align-items: center; gap: 0.6rem;">
              <span style="width: 14px; height: 14px; border-radius: 50%; background-color: ${cat.warna}; display: inline-block;"></span>
              <div>
                <div style="font-weight: 600; font-size: 0.95rem;">${escapeHtml(cat.nama)}</div>
                <div style="font-size: 0.78rem; color: var(--text-muted);">${cat.total_transaksi} transaksi tercatat</div>
              </div>
            </div>
            <div style="display: flex; gap: 0.25rem;">
              <button class="btn btn-outline btn-icon" title="Ubah" onclick='openEditCategoryModal(${JSON.stringify(cat)})'>✏️</button>
              <button class="btn btn-outline btn-icon" title="Hapus" onclick="deleteCategory(${cat.id}, '${escapeHtml(cat.nama)}')">🗑️</button>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  } catch (err) {
    container.innerHTML = '<div class="empty-state">Gagal memuat daftar kategori.</div>';
  }
}

function openAddCategoryModal() {
  const form = document.getElementById('form-category');
  if (form) form.reset();

  document.getElementById('modal-category-title').textContent = 'Tambah Kategori Baru';
  document.getElementById('category-id').value = '';
  document.getElementById('category-warna').value = '#3b82f6';
  openModal('modal-category');
}

function openEditCategoryModal(cat) {
  const form = document.getElementById('form-category');
  if (form) form.reset();

  document.getElementById('modal-category-title').textContent = 'Ubah Kategori';
  document.getElementById('category-id').value = cat.id;
  document.getElementById('category-nama').value = cat.nama;
  document.getElementById('category-warna').value = cat.warna || '#3b82f6';
  openModal('modal-category');
}

async function deleteCategory(id, name) {
  if (!confirm(`Hapus kategori '${name}'? Perhatian: Semua data pengeluaran dan anggaran dengan kategori ini juga akan terhapus.`)) return;

  try {
    const res = await fetch(`/api/categories/${id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Gagal menghapus kategori');
    showToast(`Kategori '${name}' berhasil dihapus`, 'success');
    loadCategoriesList();
  } catch (err) {
    showToast('Gagal menghapus kategori', 'danger');
  }
}

// ==========================================
// 2. KELOLA ANGGARAN BULANAN
// ==========================================
function setupBudgetSection() {
  const monthInput = document.getElementById('budget-month-selector');
  if (monthInput) {
    monthInput.value = currentBudgetMonth;
    monthInput.addEventListener('change', (e) => {
      currentBudgetMonth = e.target.value;
      loadBudgetsTable();
    });
  }

  loadBudgetsTable();

  const form = document.getElementById('form-budget');
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const bulan = document.getElementById('budget-form-bulan').value;
      const category_id = document.getElementById('budget-form-category').value;
      const batas_nominal = document.getElementById('budget-form-nominal').value;

      if (!batas_nominal || parseFloat(batas_nominal) <= 0) {
        showToast('Nominal batas anggaran harus lebih dari 0', 'danger');
        return;
      }

      try {
        const res = await fetch('/api/budgets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            bulan,
            category_id: category_id === 'total' ? null : parseInt(category_id),
            batas_nominal: parseFloat(batas_nominal)
          })
        });

        const data = await res.json();
        if (!res.ok) {
          showToast(data.error || 'Gagal menyimpan batas anggaran', 'danger');
          return;
        }

        showToast('Batas anggaran berhasil disimpan', 'success');
        closeModal('modal-budget');
        loadBudgetsTable();
      } catch (err) {
        showToast('Terjadi kesalahan jaringan', 'danger');
      }
    });
  }
}

async function loadBudgetsTable() {
  const tableBody = document.getElementById('budget-table-body');
  if (!tableBody) return;

  tableBody.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 1.5rem; color: var(--text-muted);">Memuat anggaran...</td></tr>';

  try {
    const res = await fetch(`/api/budgets?bulan=${currentBudgetMonth}`);
    if (!res.ok) throw new Error('Gagal memuat anggaran');
    const data = await res.json();

    const rows = [];
    if (data.total_budget && data.total_budget.batas_nominal > 0) {
      rows.push({
        id: data.total_budget.id,
        nama: 'Total Pengeluaran Bulanan (Umum)',
        warna: '#2563eb',
        is_total: true,
        ...data.total_budget
      });
    }

    if (data.category_budgets) {
      data.category_budgets.forEach(b => {
        rows.push({
          id: b.id,
          nama: b.category_nama,
          warna: b.category_warna,
          is_total: false,
          ...b
        });
      });
    }

    if (rows.length === 0) {
      tableBody.innerHTML = `
        <tr>
          <td colspan="5">
            <div class="empty-state" style="padding: 1.5rem 0;">
              <div class="empty-icon">🎯</div>
              <div class="empty-text">Belum ada batas anggaran yang diatur untuk bulan ${currentBudgetMonth}.</div>
            </div>
          </td>
        </tr>
      `;
      return;
    }

    tableBody.innerHTML = rows.map(item => `
      <tr>
        <td style="font-weight: 600;">
          <span style="display: flex; align-items: center; gap: 0.4rem;">
            <span class="cat-dot" style="background-color: ${item.warna};"></span>
            ${escapeHtml(item.nama)}
          </span>
        </td>
        <td style="font-weight: 700;">${formatRupiah(item.batas_nominal)}</td>
        <td>${formatRupiah(item.terpakai)}</td>
        <td>
          <div style="display: flex; align-items: center; gap: 0.5rem;">
            <div class="progress-container" style="flex: 1; margin: 0;">
              <div class="progress-bar ${item.status}" style="width: ${Math.min(item.persen, 100)}%;"></div>
            </div>
            <span class="badge badge-${item.status === 'danger' ? 'danger' : (item.status === 'warning' ? 'warning' : 'primary')}">
              ${item.persen}%
            </span>
          </div>
        </td>
        <td style="text-align: right;">
          <button class="btn btn-outline btn-icon" title="Hapus Anggaran" onclick="deleteBudget(${item.id})">
            🗑️
          </button>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    console.error(err);
    tableBody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: var(--danger);">Gagal memuat anggaran.</td></tr>';
  }
}

function openAddBudgetModal() {
  const form = document.getElementById('form-budget');
  if (form) form.reset();

  document.getElementById('budget-form-bulan').value = currentBudgetMonth;
  openModal('modal-budget');
}

async function deleteBudget(id) {
  if (!confirm('Hapus batas anggaran ini?')) return;

  try {
    const res = await fetch(`/api/budgets/${id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Gagal menghapus anggaran');
    showToast('Anggaran berhasil dihapus', 'success');
    loadBudgetsTable();
  } catch (err) {
    showToast('Gagal menghapus anggaran', 'danger');
  }
}

// ==========================================
// 3. PENGATURAN NOTIFIKASI PENGINGAT
// ==========================================
async function setupReminderSection() {
  const toggleCheckbox = document.getElementById('setting-reminder-enabled');
  const minutesSelect = document.getElementById('setting-reminder-minutes');
  const btnRequestPerm = document.getElementById('btn-request-permission');
  const statusBadge = document.getElementById('notification-permission-badge');

  function updatePermBadge() {
    if (!('Notification' in window)) {
      statusBadge.textContent = 'Tidak Didukung';
      statusBadge.className = 'badge badge-danger';
    } else if (Notification.permission === 'granted') {
      statusBadge.textContent = 'Izin Diberikan';
      statusBadge.className = 'badge badge-success';
      if (btnRequestPerm) btnRequestPerm.style.display = 'none';
    } else if (Notification.permission === 'denied') {
      statusBadge.textContent = 'Diblokir oleh Browser';
      statusBadge.className = 'badge badge-danger';
    } else {
      statusBadge.textContent = 'Belum Diberikan';
      statusBadge.className = 'badge badge-warning';
    }
  }

  updatePermBadge();

  if (btnRequestPerm) {
    btnRequestPerm.addEventListener('click', async () => {
      await ReminderManager.requestPermission();
      updatePermBadge();
    });
  }

  // Muat preferensi awal
  try {
    const res = await fetch('/api/settings');
    if (res.ok) {
      const data = await res.json();
      if (toggleCheckbox) toggleCheckbox.checked = data.reminder_enabled === 'true';
      if (minutesSelect) minutesSelect.value = data.reminder_minutes || '15';
    }
  } catch (e) {
    console.error(e);
  }

  // Tombol Simpan Pengaturan Pengingat
  const btnSave = document.getElementById('btn-save-reminder-settings');
  if (btnSave) {
    btnSave.addEventListener('click', async () => {
      const enabled = toggleCheckbox.checked ? 'true' : 'false';
      const minutes = minutesSelect.value;

      localStorage.setItem('reminder_enabled', enabled);
      localStorage.setItem('reminder_minutes', minutes);

      try {
        const res = await fetch('/api/settings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            reminder_enabled: enabled,
            reminder_minutes: minutes
          })
        });

        if (res.ok) {
          ReminderManager.enabled = (enabled === 'true');
          ReminderManager.leadMinutes = parseInt(minutes, 10);
          showToast('Pengaturan pengingat berhasil disimpan', 'success');
        } else {
          showToast('Gagal menyimpan ke server', 'danger');
        }
      } catch (err) {
        showToast('Gagal menyimpan pengaturan', 'danger');
      }
    });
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
