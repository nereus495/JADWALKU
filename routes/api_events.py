"""
API Routes untuk Modul Jadwal Kegiatan
Mendukung CRUD, Validasi Waktu & Bentrok, Pengulangan, Kalender, dan Agenda
"""

from datetime import datetime, date, timedelta
import calendar
from flask import request, jsonify
from . import api_events_bp
from models import db, Event

def parse_date(date_str):
    """Konversi string YYYY-MM-DD ke datetime.date"""
    try:
        return datetime.strptime(date_str, '%Y-%m-%d').date()
    except (ValueError, TypeError):
        return None

def check_time_conflict(target_date_str, start_time, end_time, exclude_event_id=None):
    """
    Memeriksa apakah waktu kegiatan bentrok dengan kegiatan lain pada tanggal yang sama.
    Bentrok terjadi jika: start_time < other.jam_selesai dan end_time > other.jam_mulai
    """
    target_date = parse_date(target_date_str)
    if not target_date:
        return []

    # Ambil semua kegiatan
    all_events = Event.query.all()
    conflicts = []

    for ev in all_events:
        if exclude_event_id and ev.id == exclude_event_id:
            continue

        ev_date = parse_date(ev.tanggal)
        if not ev_date:
            continue

        # Cek apakah kegiatan 'ev' terjadi pada target_date
        occurs = False
        if ev.aturan_ulang == 'tidak':
            if ev.tanggal == target_date_str:
                occurs = True
        elif ev.aturan_ulang == 'harian':
            if target_date >= ev_date:
                occurs = True
        elif ev.aturan_ulang == 'mingguan':
            if target_date >= ev_date and target_date.weekday() == ev_date.weekday():
                occurs = True
        elif ev.aturan_ulang == 'bulanan':
            if target_date >= ev_date and target_date.day == ev_date.day:
                occurs = True

        if occurs:
            # Periksa tumpang tindih waktu
            if start_time < ev.jam_selesai and end_time > ev.jam_mulai:
                conflicts.append({
                    'id': ev.id,
                    'judul': ev.judul,
                    'jam_mulai': ev.jam_mulai,
                    'jam_selesai': ev.jam_selesai
                })

    return conflicts

@api_events_bp.route('', methods=['GET'])
def list_events():
    """Mengambil daftar semua kegiatan terdaftar"""
    events = Event.query.order_by(Event.tanggal.desc(), Event.jam_mulai.asc()).all()
    return jsonify([ev.to_dict() for ev in events])

@api_events_bp.route('/<int:event_id>', methods=['GET'])
def get_event(event_id):
    """Mengambil detail satu kegiatan berdasarkan ID"""
    event = Event.query.get_or_404(event_id)
    return jsonify(event.to_dict())

@api_events_bp.route('/agenda', methods=['GET'])
def get_agenda():
    """
    Mengambil agenda harian untuk tanggal tertentu (default: hari ini).
    Memperhitungkan kegiatan berulang (harian, mingguan, bulanan) dan diurutkan berdasarkan jam mulai.
    """
    date_str = request.args.get('date')
    if not date_str:
        date_str = datetime.now().strftime('%Y-%m-%d')

    target_date = parse_date(date_str)
    if not target_date:
        return jsonify({'error': 'Format tanggal tidak valid (harus YYYY-MM-DD)'}), 400

    all_events = Event.query.all()
    agenda_list = []

    for ev in all_events:
        ev_date = parse_date(ev.tanggal)
        if not ev_date:
            continue

        occurs = False
        if ev.aturan_ulang == 'tidak':
            if ev.tanggal == date_str:
                occurs = True
        elif ev.aturan_ulang == 'harian':
            if target_date >= ev_date:
                occurs = True
        elif ev.aturan_ulang == 'mingguan':
            if target_date >= ev_date and target_date.weekday() == ev_date.weekday():
                occurs = True
        elif ev.aturan_ulang == 'bulanan':
            if target_date >= ev_date and target_date.day == ev_date.day:
                occurs = True

        if occurs:
            ev_data = ev.to_dict()
            ev_data['instance_tanggal'] = date_str
            agenda_list.append(ev_data)

    # Urutkan berdasarkan jam mulai
    agenda_list.sort(key=lambda x: x['jam_mulai'])
    return jsonify(agenda_list)

@api_events_bp.route('/calendar', methods=['GET'])
def get_calendar_events():
    """
    Mengambil data kegiatan dalam rentang tanggal untuk FullCalendar.
    Menghasilkan kejadian berulang secara dinamis.
    """
    start_str = request.args.get('start', '').split('T')[0]
    end_str = request.args.get('end', '').split('T')[0]

    if not start_str or not end_str:
        today = date.today()
        start_date = today.replace(day=1)
        end_date = (start_date + timedelta(days=32)).replace(day=1) - timedelta(days=1)
    else:
        start_date = parse_date(start_str) or date.today()
        end_date = parse_date(end_str) or (date.today() + timedelta(days=30))

    all_events = Event.query.all()
    calendar_events = []

    for ev in all_events:
        ev_date = parse_date(ev.tanggal)
        if not ev_date:
            continue

        color = '#10b981' if ev.status == 'selesai' else '#2563eb'

        if ev.aturan_ulang == 'tidak':
            if start_date <= ev_date <= end_date:
                calendar_events.append({
                    'id': str(ev.id),
                    'title': ev.judul,
                    'start': f"{ev.tanggal}T{ev.jam_mulai}:00",
                    'end': f"{ev.tanggal}T{ev.jam_selesai}:00",
                    'backgroundColor': color,
                    'borderColor': color,
                    'extendedProps': ev.to_dict()
                })
        else:
            # Ekspansi pengulangan
            curr = max(start_date, ev_date)
            while curr <= end_date:
                match = False
                if ev.aturan_ulang == 'harian':
                    match = True
                elif ev.aturan_ulang == 'mingguan':
                    match = (curr.weekday() == ev_date.weekday())
                elif ev.aturan_ulang == 'bulanan':
                    match = (curr.day == ev_date.day)

                if match:
                    occ_date_str = curr.strftime('%Y-%m-%d')
                    calendar_events.append({
                        'id': f"{ev.id}_{occ_date_str}",
                        'title': ev.judul + (' 🔁' if ev.aturan_ulang != 'tidak' else ''),
                        'start': f"{occ_date_str}T{ev.jam_mulai}:00",
                        'end': f"{occ_date_str}T{ev.jam_selesai}:00",
                        'backgroundColor': color,
                        'borderColor': color,
                        'extendedProps': {
                            **ev.to_dict(),
                            'instance_tanggal': occ_date_str
                        }
                    })
                curr += timedelta(days=1)

    return jsonify(calendar_events)

@api_events_bp.route('/upcoming', methods=['GET'])
def get_upcoming_events():
    """
    Mengambil kegiatan hari ini dan maksimal 3 kegiatan terdekat berikutnya
    untuk ditampilkan di Dashboard.
    """
    today = date.today()
    today_str = today.strftime('%Y-%m-%d')

    # Cari kegiatan untuk 30 hari ke depan
    all_events = Event.query.all()
    upcoming_occurrences = []

    for day_offset in range(30):
        curr_date = today + timedelta(days=day_offset)
        curr_date_str = curr_date.strftime('%Y-%m-%d')

        for ev in all_events:
            ev_date = parse_date(ev.tanggal)
            if not ev_date or curr_date < ev_date:
                continue

            match = False
            if ev.aturan_ulang == 'tidak':
                match = (ev.tanggal == curr_date_str)
            elif ev.aturan_ulang == 'harian':
                match = True
            elif ev.aturan_ulang == 'mingguan':
                match = (curr_date.weekday() == ev_date.weekday())
            elif ev.aturan_ulang == 'bulanan':
                match = (curr_date.day == ev_date.day)

            if match:
                ev_data = ev.to_dict()
                ev_data['instance_tanggal'] = curr_date_str
                upcoming_occurrences.append(ev_data)

    # Urutkan berdasarkan tanggal lalu jam mulai
    upcoming_occurrences.sort(key=lambda x: (x['instance_tanggal'], x['jam_mulai']))

    today_events = [x for x in upcoming_occurrences if x['instance_tanggal'] == today_str]
    future_events = [x for x in upcoming_occurrences if x['instance_tanggal'] > today_str][:3]

    return jsonify({
        'today_events': today_events,
        'upcoming_events': future_events
    })

@api_events_bp.route('', methods=['POST'])
def create_event():
    """
    Membuat kegiatan baru dengan validasi jam dan deteksi bentrok waktu.
    """
    data = request.get_json() or {}

    judul = (data.get('judul') or '').strip()
    tanggal = (data.get('tanggal') or '').strip()
    jam_mulai = (data.get('jam_mulai') or '').strip()
    jam_selesai = (data.get('jam_selesai') or '').strip()
    deskripsi = (data.get('deskripsi') or '').strip()
    aturan_ulang = data.get('aturan_ulang', 'tidak')
    status = data.get('status', 'belum')
    force = data.get('force', False)

    # Validasi input wajib
    if not judul:
        return jsonify({'error': 'Judul kegiatan wajib diisi'}), 400
    if not tanggal or not parse_date(tanggal):
        return jsonify({'error': 'Format tanggal tidak valid (harus YYYY-MM-DD)'}), 400
    if not jam_mulai or not jam_selesai:
        return jsonify({'error': 'Jam mulai dan jam selesai wajib diisi'}), 400

    # Validasi urutan jam
    if jam_selesai < jam_mulai:
        return jsonify({'error': 'Jam selesai tidak boleh lebih awal dari jam mulai'}), 400

    # Validasi bentrok waktu
    conflicts = check_time_conflict(tanggal, jam_mulai, jam_selesai)
    if conflicts and not force:
        conflict_titles = ", ".join([f"'{c['judul']}' ({c['jam_mulai']}-{c['jam_selesai']})" for c in conflicts])
        return jsonify({
            'warning': True,
            'message': f'Waktu bentrok dengan kegiatan: {conflict_titles}. Tetap simpan kegiatan ini?',
            'conflicts': conflicts
        }), 409

    new_event = Event(
        judul=judul,
        tanggal=tanggal,
        jam_mulai=jam_mulai,
        jam_selesai=jam_selesai,
        deskripsi=deskripsi,
        aturan_ulang=aturan_ulang,
        status=status
    )
    db.session.add(new_event)
    db.session.commit()

    return jsonify({
        'success': True,
        'message': 'Kegiatan berhasil ditambahkan',
        'event': new_event.to_dict()
    }), 201

@api_events_bp.route('/<int:event_id>', methods=['PUT'])
def update_event(event_id):
    """
    Memperbarui kegiatan yang sudah ada dengan validasi jam dan bentrok waktu.
    """
    event = Event.query.get_or_404(event_id)
    data = request.get_json() or {}

    judul = (data.get('judul') or '').strip()
    tanggal = (data.get('tanggal') or '').strip()
    jam_mulai = (data.get('jam_mulai') or '').strip()
    jam_selesai = (data.get('jam_selesai') or '').strip()
    deskripsi = (data.get('deskripsi') or '').strip()
    aturan_ulang = data.get('aturan_ulang', event.aturan_ulang)
    status = data.get('status', event.status)
    force = data.get('force', False)

    if not judul:
        return jsonify({'error': 'Judul kegiatan wajib diisi'}), 400
    if not tanggal or not parse_date(tanggal):
        return jsonify({'error': 'Format tanggal tidak valid (harus YYYY-MM-DD)'}), 400
    if not jam_mulai or not jam_selesai:
        return jsonify({'error': 'Jam mulai dan jam selesai wajib diisi'}), 400
    if jam_selesai < jam_mulai:
        return jsonify({'error': 'Jam selesai tidak boleh lebih awal dari jam mulai'}), 400

    conflicts = check_time_conflict(tanggal, jam_mulai, jam_selesai, exclude_event_id=event.id)
    if conflicts and not force:
        conflict_titles = ", ".join([f"'{c['judul']}' ({c['jam_mulai']}-{c['jam_selesai']})" for c in conflicts])
        return jsonify({
            'warning': True,
            'message': f'Waktu bentrok dengan kegiatan: {conflict_titles}. Tetap simpan perubahan ini?',
            'conflicts': conflicts
        }), 409

    event.judul = judul
    event.tanggal = tanggal
    event.jam_mulai = jam_mulai
    event.jam_selesai = jam_selesai
    event.deskripsi = deskripsi
    event.aturan_ulang = aturan_ulang
    event.status = status

    db.session.commit()

    return jsonify({
        'success': True,
        'message': 'Kegiatan berhasil diperbarui',
        'event': event.to_dict()
    })

@api_events_bp.route('/<int:event_id>/status', methods=['PATCH'])
def toggle_event_status(event_id):
    """Mengubah status kegiatan menjadi 'selesai' atau 'belum'"""
    event = Event.query.get_or_404(event_id)
    data = request.get_json() or {}

    new_status = data.get('status')
    if not new_status:
        # Toggle otomatis jika tidak disebutkan
        new_status = 'selesai' if event.status == 'belum' else 'belum'

    if new_status not in ['belum', 'selesai']:
        return jsonify({'error': "Status harus 'belum' atau 'selesai'"}), 400

    event.status = new_status
    db.session.commit()

    return jsonify({
        'success': True,
        'message': f'Status kegiatan diubah menjadi {new_status}',
        'event': event.to_dict()
    })

@api_events_bp.route('/<int:event_id>', methods=['DELETE'])
def delete_event(event_id):
    """Menghapus kegiatan"""
    event = Event.query.get_or_404(event_id)
    db.session.delete(event)
    db.session.commit()
    return jsonify({
        'success': True,
        'message': 'Kegiatan berhasil dihapus'
    })
