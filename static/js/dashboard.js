/**
 * Logika Halaman Beranda / Dashboard
 * Mengambil ringkasan data kegiatan hari ini, pengeluaran, dan status anggaran
 */

document.addEventListener('DOMContentLoaded', () => {
  loadDashboardData();

  // Dengarkan perubahan tema untuk memperbarui gaya jika diperlukan
  window.addEventListener('themeChanged', () => {
    // Refresh visual jika ada
  });
});

async function loadDashboardData() {
  await Promise.all([
    loadUpcomingEvents(),
    loadFinancialStats()
  ]);
}

/**
 * Memuat kegiatan hari ini dan 3 kegiatan terdekat berikutnya
 */
async function loadUpcomingEvents() {
  const todayContainer = document.getElementById('dashboard-today-events');
  const upcomingContainer = document.getElementById('dashboard-upcoming-events');
  if (!todayContainer || !upcomingContainer) return;

  try {
    const res = await fetch('/api/events/upcoming');
    if (!res.ok) throw new Error('Gagal memuat jadwal terdekat');
    const data = await res.json();

    // Render Kegiatan Hari Ini
    if (data.today_events.length === 0) {
      todayContainer.innerHTML = `
        <div class="empty-state" style="padding: 1.5rem 0;">
          <div class="empty-icon">☕</div>
          <div class="empty-text">Tidak ada kegiatan terjadwal hari ini. Santai sejenak!</div>
        </div>
      `;
    } else {
      todayContainer.innerHTML = data.today_events.map(ev => `
        <div class="agenda-item ${ev.status === 'selesai' ? 'completed' : ''}" id="event-row-${ev.id}">
          <div class="agenda-left">
            <input type="checkbox" class="agenda-checkbox" ${ev.status === 'selesai' ? 'checked' : ''} 
                   onchange="toggleEventStatus(${ev.id}, this)">
            <span class="agenda-time">${ev.jam_mulai} - ${ev.jam_selesai}</span>
            <div>
              <div class="agenda-title">${escapeHtml(ev.judul)} ${ev.aturan_ulang !== 'tidak' ? '🔁' : ''}</div>
              ${ev.deskripsi ? `<div class="agenda-desc">${escapeHtml(ev.deskripsi)}</div>` : ''}
            </div>
          </div>
          <div>
            <span class="badge ${ev.status === 'selesai' ? 'badge-success' : 'badge-primary'}">
              ${ev.status === 'selesai' ? 'Selesai' : 'Belum'}
            </span>
          </div>
        </div>
      `).join('');
    }

    // Render 3 Kegiatan Terdekat Berikutnya
    if (data.upcoming_events.length === 0) {
      upcomingContainer.innerHTML = `
        <div class="empty-state" style="padding: 1.25rem 0;">
          <div class="empty-icon">📅</div>
          <div class="empty-text">Belum ada agenda mendatang dalam waktu dekat.</div>
        </div>
      `;
    } else {
      upcomingContainer.innerHTML = data.upcoming_events.map(ev => `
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
  } catch (err) {
    console.error(err);
    todayContainer.innerHTML = '<div class="empty-state">Gagal memuat kegiatan</div>';
  }
}

/**
 * Memuat ringkasan keuangan hari ini, bulan ini, dan sisa anggaran
 */
async function loadFinancialStats() {
  const todayElem = document.getElementById('stat-expense-today');
  const monthElem = document.getElementById('stat-expense-month');
  const budgetElem = document.getElementById('stat-remaining-budget');
  const budgetProgress = document.getElementById('budget-progress-bar');
  const budgetText = document.getElementById('budget-progress-text');

  try {
    const [resSummary, resBudget] = await Promise.all([
      fetch('/api/expenses/summary'),
      fetch('/api/budgets')
    ]);

    if (resSummary.ok) {
      const summary = await resSummary.json();
      if (todayElem) todayElem.textContent = formatRupiah(summary.today_total);
      if (monthElem) monthElem.textContent = formatRupiah(summary.month_total);
    }

    if (resBudget.ok) {
      const budgetData = await resBudget.json();
      const totalBg = budgetData.total_budget;

      if (totalBg && totalBg.batas_nominal > 0) {
        if (budgetElem) {
          budgetElem.textContent = formatRupiah(totalBg.sisa);
          budgetElem.style.color = totalBg.sisa < 0 ? 'var(--danger)' : 'var(--text-main)';
        }
        if (budgetProgress) {
          const capPercent = Math.min(totalBg.persen, 100);
          budgetProgress.style.width = `${capPercent}%`;
          budgetProgress.className = `progress-bar ${totalBg.status}`;
        }
        if (budgetText) {
          budgetText.textContent = `${totalBg.persen}% dari batas ${formatRupiah(totalBg.batas_nominal)}`;
          if (totalBg.status === 'danger') {
            budgetText.innerHTML += ` <span class="badge badge-danger">Melebihi Anggaran!</span>`;
          } else if (totalBg.status === 'warning') {
            budgetText.innerHTML += ` <span class="badge badge-warning">Mendekati Batas (>80%)</span>`;
          }
        }
      } else {
        if (budgetElem) budgetElem.textContent = 'Belum diatur';
        if (budgetProgress) budgetProgress.style.width = '0%';
        if (budgetText) budgetText.textContent = 'Atur anggaran bulanan di menu Pengaturan';
      }
    }
  } catch (err) {
    console.error('Gagal memuat statistik keuangan:', err);
  }
}

/**
 * Mengubah status kegiatan (belum / selesai)
 */
async function toggleEventStatus(eventId, checkboxElem) {
  try {
    const res = await fetch(`/api/events/${eventId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' }
    });
    if (!res.ok) throw new Error('Gagal memperbarui status');
    const data = await res.json();
    showToast(`Kegiatan ditandai ${data.event.status}`, 'success');
    loadUpcomingEvents();
  } catch (err) {
    showToast('Gagal mengubah status kegiatan', 'danger');
    if (checkboxElem) checkboxElem.checked = !checkboxElem.checked;
  }
}

function escapeHtml(text) {
  if (!text) return '';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
