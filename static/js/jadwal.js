/**
 * Logika Modul Jadwal
 * Integrasi FullCalendar bulanan, Agenda harian, Deteksi bentrok waktu, dan CRUD kegiatan
 */

let calendarInstance = null;
let currentSelectedDate = new Date().toISOString().split('T')[0];

document.addEventListener('DOMContentLoaded', () => {
  initCalendar();
  loadAgenda(currentSelectedDate);
  setupEventForm();

  // Dengarkan perubahan tema
  window.addEventListener('themeChanged', (e) => {
    if (calendarInstance) {
      calendarInstance.render();
    }
  });

  // Selector tanggal agenda
  const agendaDateInput = document.getElementById('agenda-date-picker');
  if (agendaDateInput) {
    agendaDateInput.value = currentSelectedDate;
    agendaDateInput.addEventListener('change', (e) => {
      currentSelectedDate = e.target.value;
      loadAgenda(currentSelectedDate);
      if (calendarInstance) {
        calendarInstance.gotoDate(currentSelectedDate);
      }
    });
  }
});

/**
 * Inisialisasi FullCalendar 6
 */
function initCalendar() {
  const calendarEl = document.getElementById('calendar-container');
  if (!calendarEl) return;

  calendarInstance = new FullCalendar.Calendar(calendarEl, {
    initialView: 'dayGridMonth',
    locale: 'id',
    headerToolbar: {
      left: 'prev,next today',
      center: 'title',
      right: 'dayGridMonth,dayGridWeek'
    },
    buttonText: {
      today: 'Hari Ini',
      month: 'Bulan',
      week: 'Minggu'
    },
    events: '/api/events/calendar',
    selectable: true,
    dayMaxEvents: 3,
    dateClick: function (info) {
      currentSelectedDate = info.dateStr;
      const agendaDateInput = document.getElementById('agenda-date-picker');
      if (agendaDateInput) agendaDateInput.value = currentSelectedDate;
      loadAgenda(currentSelectedDate);
    },
    eventClick: function (info) {
      const props = info.event.extendedProps;
      openEditEventModal(props);
    }
  });

  calendarInstance.render();
}

/**
 * Memuat Agenda Harian untuk tanggal tertentu
 */
async function loadAgenda(dateStr) {
  const container = document.getElementById('agenda-container');
  const dateTitle = document.getElementById('agenda-title-text');
  if (!container) return;

  if (dateTitle) {
    dateTitle.textContent = formatTanggalID(dateStr);
  }

  container.innerHTML = '<div style="padding: 1rem; text-align: center; color: var(--text-muted);">Memuat agenda...</div>';

  try {
    const res = await fetch(`/api/events/agenda?date=${dateStr}`);
    if (!res.ok) throw new Error('Gagal memuat agenda');
    const events = await res.json();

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
          <div class="agenda-item ${ev.status === 'selesai' ? 'completed' : ''}" id="agenda-row-${ev.id}">
            <div class="agenda-left">
              <input type="checkbox" class="agenda-checkbox" ${ev.status === 'selesai' ? 'checked' : ''} 
                     onchange="toggleEventStatusAgenda(${ev.id}, this)">
              <span class="agenda-time">${ev.jam_mulai} - ${ev.jam_selesai}</span>
              <div>
                <div class="agenda-title">
                  ${escapeHtml(ev.judul)}
                  ${ev.aturan_ulang !== 'tidak' ? `<span class="badge badge-secondary" title="Berulang ${ev.aturan_ulang}">🔁 ${ev.aturan_ulang}</span>` : ''}
                </div>
                ${ev.deskripsi ? `<div class="agenda-desc">${escapeHtml(ev.deskripsi)}</div>` : ''}
              </div>
            </div>
            <div class="agenda-actions">
              <button class="btn btn-outline btn-icon" title="Edit Kegiatan" onclick='openEditEventModal(${JSON.stringify(ev)})'>
                ✏️
              </button>
              <button class="btn btn-outline btn-icon" title="Hapus Kegiatan" onclick="deleteEvent(${ev.id})">
                🗑️
              </button>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  } catch (err) {
    console.error(err);
    container.innerHTML = '<div class="empty-state">Gagal memuat agenda harian.</div>';
  }
}

/**
 * Toggle Status dari Agenda
 */
async function toggleEventStatusAgenda(eventId, checkboxElem) {
  try {
    const res = await fetch(`/api/events/${eventId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' }
    });
    if (!res.ok) throw new Error('Gagal memperbarui status');
    const data = await res.json();
    showToast(`Status kegiatan diubah ke '${data.event.status}'`, 'success');
    
    // Refresh calendar & agenda
    if (calendarInstance) calendarInstance.refetchEvents();
    loadAgenda(currentSelectedDate);
  } catch (err) {
    showToast('Gagal mengubah status kegiatan', 'danger');
    if (checkboxElem) checkboxElem.checked = !checkboxElem.checked;
  }
}

/**
 * Hapus Kegiatan
 */
async function deleteEvent(eventId) {
  if (!confirm('Apakah Anda yakin ingin menghapus kegiatan ini?')) return;

  try {
    const res = await fetch(`/api/events/${eventId}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Gagal menghapus kegiatan');
    showToast('Kegiatan berhasil dihapus', 'success');
    
    closeModal('modal-event');
    if (calendarInstance) calendarInstance.refetchEvents();
    loadAgenda(currentSelectedDate);
  } catch (err) {
    showToast('Gagal menghapus kegiatan', 'danger');
  }
}

/**
 * Buka Modal Tambah Kegiatan
 */
function openAddEventModal(prefillDate = null) {
  const form = document.getElementById('form-event');
  if (form) form.reset();

  document.getElementById('modal-event-title').textContent = 'Tambah Kegiatan Baru';
  document.getElementById('event-id').value = '';
  document.getElementById('event-force').value = 'false';

  const dateField = document.getElementById('event-tanggal');
  if (dateField) {
    dateField.value = prefillDate || currentSelectedDate || new Date().toISOString().split('T')[0];
  }

  // Set default jam
  const now = new Date();
  const nextHour = new Date(now.getTime() + 60 * 60 * 1000);
  const startStr = `${String(now.getHours()).padStart(2, '0')}:00`;
  const endStr = `${String(nextHour.getHours()).padStart(2, '0')}:00`;

  document.getElementById('event-jam-mulai').value = startStr;
  document.getElementById('event-jam-selesai').value = endStr;
  document.getElementById('event-btn-delete').style.display = 'none';

  openModal('modal-event');
}

/**
 * Buka Modal Edit Kegiatan
 */
function openEditEventModal(eventData) {
  const form = document.getElementById('form-event');
  if (form) form.reset();

  document.getElementById('modal-event-title').textContent = 'Ubah Kegiatan';
  document.getElementById('event-id').value = eventData.id;
  document.getElementById('event-force').value = 'false';
  document.getElementById('event-judul').value = eventData.judul || '';
  document.getElementById('event-tanggal').value = eventData.tanggal || currentSelectedDate;
  document.getElementById('event-jam-mulai').value = eventData.jam_mulai || '';
  document.getElementById('event-jam-selesai').value = eventData.jam_selesai || '';
  document.getElementById('event-deskripsi').value = eventData.deskripsi || '';
  document.getElementById('event-aturan-ulang').value = eventData.aturan_ulang || 'tidak';
  document.getElementById('event-status').value = eventData.status || 'belum';

  const btnDelete = document.getElementById('event-btn-delete');
  if (btnDelete) {
    btnDelete.style.display = 'inline-flex';
    btnDelete.onclick = () => deleteEvent(eventData.id);
  }

  openModal('modal-event');
}

/**
 * Pengaturan Form Submit Kegiatan (Validasi & Bentrok)
 */
function setupEventForm() {
  const form = document.getElementById('form-event');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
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

    // Validasi Frontend: jam selesai tidak boleh lebih awal dari jam mulai
    if (jam_selesai < jam_mulai) {
      showToast('Jam selesai tidak boleh lebih awal dari jam mulai!', 'danger');
      return;
    }

    const payload = {
      judul,
      tanggal,
      jam_mulai,
      jam_selesai,
      deskripsi,
      aturan_ulang,
      status,
      force
    };

    const url = id ? `/api/events/${id}` : '/api/events';
    const method = id ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method: method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();

      if (res.status === 409 && data.warning) {
        // Peringatan bentrok waktu
        const konfirmasi = confirm(`${data.message}`);
        if (konfirmasi) {
          // Kirim ulang dengan force: true
          document.getElementById('event-force').value = 'true';
          payload.force = true;
          const retryRes = await fetch(url, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          const retryData = await retryRes.json();
          if (retryRes.ok) {
            showToast(retryData.message, 'success');
            closeModal('modal-event');
            if (calendarInstance) calendarInstance.refetchEvents();
            loadAgenda(tanggal);
          } else {
            showToast(retryData.error || 'Gagal menyimpan kegiatan', 'danger');
          }
        }
        return;
      }

      if (!res.ok) {
        showToast(data.error || 'Gagal menyimpan kegiatan', 'danger');
        return;
      }

      showToast(data.message, 'success');
      closeModal('modal-event');
      if (calendarInstance) calendarInstance.refetchEvents();
      loadAgenda(tanggal);
    } catch (err) {
      console.error(err);
      showToast('Terjadi kesalahan jaringan', 'danger');
    }
  });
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
