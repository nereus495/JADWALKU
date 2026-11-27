/**
 * Pengelola Pengingat Jadwal (Browser Notification API)
 * Memeriksa jadwal hari ini dan memberikan notifikasi X menit sebelum kegiatan dimulai
 */

const ReminderManager = {
  enabled: true,
  leadMinutes: 15,
  notifiedIds: new Set(),

  init() {
    this.loadSettings();
    this.startScheduler();
  },

  async loadSettings() {
    // Muat pengaturan dari localStorage atau server
    const localEnabled = localStorage.getItem('reminder_enabled');
    const localMinutes = localStorage.getItem('reminder_minutes');

    if (localEnabled !== null) {
      this.enabled = localEnabled === 'true';
    }
    if (localMinutes !== null) {
      this.leadMinutes = parseInt(localMinutes, 10) || 15;
    }

    try {
      const res = await fetch('/api/settings');
      if (res.ok) {
        const data = await res.json();
        if (data.reminder_enabled !== undefined) this.enabled = data.reminder_enabled === 'true';
        if (data.reminder_minutes !== undefined) this.leadMinutes = parseInt(data.reminder_minutes, 10) || 15;
      }
    } catch (e) {
      // Abaikan jika offline
    }
  },

  async requestPermission() {
    if (!('Notification' in window)) {
      showToast('Browser Anda tidak mendukung notifikasi web.', 'warning');
      return false;
    }

    if (Notification.permission === 'granted') {
      return true;
    }

    if (Notification.permission !== 'denied') {
      const permission = await Notification.requestPermission();
      if (permission === 'granted') {
        showToast('Izin notifikasi pengingat berhasil diaktifkan!', 'success');
        return true;
      }
    }

    showToast('Izin notifikasi belum diberikan.', 'warning');
    return false;
  },

  startScheduler() {
    // Jalankan pemeriksaan awal, lalu setiap 30 detik
    this.checkUpcomingEvents();
    setInterval(() => {
      this.checkUpcomingEvents();
    }, 30000);
  },

  async checkUpcomingEvents() {
    if (!this.enabled) return;
    if (!('Notification' in window) || Notification.permission !== 'granted') return;

    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    try {
      const res = await fetch(`/api/events/agenda?date=${todayStr}`);
      if (!res.ok) return;

      const events = await res.json();
      const currentHours = now.getHours();
      const currentMinutes = now.getMinutes();
      const currentTimeInMinutes = currentHours * 60 + currentMinutes;

      events.forEach(ev => {
        if (ev.status === 'selesai') return;

        const [h, m] = ev.jam_mulai.split(':').map(Number);
        const eventTimeInMinutes = h * 60 + m;
        const minutesDiff = eventTimeInMinutes - currentTimeInMinutes;

        // Picu notifikasi jika waktu tersisa berada di antara 0 dan leadMinutes
        const key = `${todayStr}_${ev.id}_${ev.jam_mulai}`;
        if (minutesDiff >= 0 && minutesDiff <= this.leadMinutes && !this.notifiedIds.has(key)) {
          this.notifiedIds.add(key);
          this.fireNotification(ev, minutesDiff);
        }
      });
    } catch (err) {
      console.error('Gagal memeriksa jadwal pengingat:', err);
    }
  },

  fireNotification(event, minutesLeft) {
    const title = `⏰ Pengingat: ${event.judul}`;
    const timeText = minutesLeft === 0 ? 'sekarang' : `dalam ${minutesLeft} menit (${event.jam_mulai} WIB)`;
    const body = `Kegiatan dimulai ${timeText}.\n${event.deskripsi ? 'Catatan: ' + event.deskripsi : ''}`;

    try {
      new Notification(title, {
        body: body,
        icon: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="%232563eb"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>'
      });
    } catch (e) {
      showToast(title + ' - ' + body, 'info');
    }
  }
};

document.addEventListener('DOMContentLoaded', () => {
  ReminderManager.init();
});
