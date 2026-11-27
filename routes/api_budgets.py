"""
API Routes untuk Modul Anggaran (Budget) dan Pengaturan Aplikasi
Mendukung Anggaran Total & Per Kategori, Indikator Progress (>80% kuning, >100% merah)
"""

from datetime import date
from flask import request, jsonify
from . import api_budgets_bp, api_settings_bp
from models import db, Budget, Category, Expense, Setting

@api_budgets_bp.route('', methods=['GET'])
def get_budgets():
    """
    Mengambil data anggaran untuk bulan tertentu (default: bulan ini).
    Menghitung nominal terpakai, sisa anggaran, dan persentase penggunaan.
    Menentukan status: 'normal' (<80%), 'warning' (80%-100%), 'danger' (>100%).
    """
    bulan = request.args.get('bulan')
    if not bulan:
        today = date.today()
        bulan = f"{today.year:04d}-{today.month:02d}"

    # 1. Total Anggaran Umum (category_id is None)
    total_budget_obj = Budget.query.filter_by(bulan=bulan, category_id=None).first()
    total_spent = db.session.query(db.func.coalesce(db.func.sum(Expense.nominal), 0.0))\
        .filter(Expense.tanggal.startswith(bulan)).scalar() or 0.0

    total_budget_info = None
    if total_budget_obj:
        batas = total_budget_obj.batas_nominal
        sisa = batas - total_spent
        persen = round((total_spent / batas * 100), 1) if batas > 0 else 0
        status = 'danger' if persen >= 100 else ('warning' if persen >= 80 else 'normal')
        total_budget_info = {
            'id': total_budget_obj.id,
            'bulan': bulan,
            'batas_nominal': batas,
            'terpakai': total_spent,
            'sisa': sisa,
            'persen': persen,
            'status': status
        }
    else:
        # Jika belum diatur batasnya, tampilkan pengeluaran total tanpa persentase batas
        total_budget_info = {
            'id': None,
            'bulan': bulan,
            'batas_nominal': 0,
            'terpakai': total_spent,
            'sisa': 0,
            'persen': 0,
            'status': 'normal'
        }

    # 2. Anggaran Per Kategori
    category_budgets = Budget.query.filter(Budget.bulan == bulan, Budget.category_id != None).all()
    cat_budget_list = []

    for bg in category_budgets:
        cat_spent = db.session.query(db.func.coalesce(db.func.sum(Expense.nominal), 0.0))\
            .filter(Expense.tanggal.startswith(bulan), Expense.category_id == bg.category_id).scalar() or 0.0
        
        batas = bg.batas_nominal
        sisa = batas - cat_spent
        persen = round((cat_spent / batas * 100), 1) if batas > 0 else 0
        status = 'danger' if persen >= 100 else ('warning' if persen >= 80 else 'normal')

        cat_budget_list.append({
            'id': bg.id,
            'bulan': bulan,
            'category_id': bg.category_id,
            'category_nama': bg.kategori.nama if bg.kategori else 'Kategori Terhapus',
            'category_warna': bg.kategori.warna if bg.kategori else '#94a3b8',
            'batas_nominal': batas,
            'terpakai': cat_spent,
            'sisa': sisa,
            'persen': persen,
            'status': status
        })

    return jsonify({
        'bulan': bulan,
        'total_budget': total_budget_info,
        'category_budgets': cat_budget_list
    })

@api_budgets_bp.route('', methods=['POST'])
def save_budget():
    """
    Menyimpan atau memperbarui batas anggaran untuk bulan dan kategori tertentu.
    Jika category_id bernilai None atau 0, disimpan sebagai anggaran total.
    """
    data = request.get_json() or {}
    bulan = (data.get('bulan') or '').strip()
    category_id_raw = data.get('category_id')
    batas_raw = data.get('batas_nominal')

    if not bulan or len(bulan) != 7:
        return jsonify({'error': 'Format bulan tidak valid (harus YYYY-MM)'}), 400

    try:
        batas_nominal = float(batas_raw)
        if batas_nominal <= 0:
            return jsonify({'error': 'Batas anggaran harus lebih dari 0'}), 400
    except (ValueError, TypeError):
        return jsonify({'error': 'Nominal batas anggaran tidak valid'}), 400

    category_id = int(category_id_raw) if category_id_raw and str(category_id_raw).isdigit() else None

    if category_id:
        kategori = Category.query.get(category_id)
        if not kategori:
            return jsonify({'error': 'Kategori tidak ditemukan'}), 404

    # Cari apakah sudah ada anggaran untuk bulan & kategori ini
    budget = Budget.query.filter_by(bulan=bulan, category_id=category_id).first()
    if budget:
        budget.batas_nominal = batas_nominal
    else:
        budget = Budget(bulan=bulan, category_id=category_id, batas_nominal=batas_nominal)
        db.session.add(budget)

    db.session.commit()

    return jsonify({
        'success': True,
        'message': 'Anggaran berhasil disimpan',
        'budget': budget.to_dict()
    })

@api_budgets_bp.route('/<int:budget_id>', methods=['DELETE'])
def delete_budget(budget_id):
    """Menghapus aturan anggaran"""
    budget = Budget.query.get_or_404(budget_id)
    db.session.delete(budget)
    db.session.commit()
    return jsonify({
        'success': True,
        'message': 'Anggaran berhasil dihapus'
    })

# --- Routes Pengaturan ---

@api_settings_bp.route('', methods=['GET'])
def get_settings():
    """Mengambil semua preferensi pengaturan aplikasi"""
    settings = Setting.query.all()
    data = {s.kunci: s.nilai for s in settings}
    # Nilai default jika belum tersimpan
    data.setdefault('reminder_minutes', '15')
    data.setdefault('reminder_enabled', 'true')
    return jsonify(data)

@api_settings_bp.route('', methods=['POST'])
def save_settings():
    """Menyimpan atau memperbarui preferensi pengaturan aplikasi"""
    data = request.get_json() or {}

    for key, val in data.items():
        setting = Setting.query.filter_by(kunci=key).first()
        if setting:
            setting.nilai = str(val)
        else:
            setting = Setting(kunci=key, nilai=str(val))
            db.session.add(setting)

    db.session.commit()
    return jsonify({
        'success': True,
        'message': 'Pengaturan berhasil disimpan'
    })
