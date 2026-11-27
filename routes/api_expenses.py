"""
API Routes untuk Modul Keuangan (Pengeluaran)
Mendukung CRUD, Ringkasan Statistik, Grafik Pie & Tren Harian, Filter Pencarian, dan Ekspor CSV
"""

from datetime import datetime, date, timedelta
import csv
import io
import calendar
from flask import request, jsonify, Response
from . import api_expenses_bp
from models import db, Expense, Category

def parse_date(date_str):
    """Konversi string YYYY-MM-DD ke datetime.date"""
    try:
        return datetime.strptime(date_str, '%Y-%m-%d').date()
    except (ValueError, TypeError):
        return None

@api_expenses_bp.route('', methods=['GET'])
def list_expenses():
    """
    Mengambil daftar transaksi pengeluaran dengan filter:
    - start_date (YYYY-MM-DD)
    - end_date (YYYY-MM-DD)
    - category_id (integer)
    - q (kata kunci catatan atau nama kategori)
    - bulan (YYYY-MM, opsional jika ingin filter per bulan langsung)
    """
    query = Expense.query.join(Category)

    start_date = request.args.get('start_date')
    end_date = request.args.get('end_date')
    category_id = request.args.get('category_id')
    keyword = request.args.get('q')
    bulan = request.args.get('bulan')

    if bulan:
        query = query.filter(Expense.tanggal.startswith(bulan))
    if start_date:
        query = query.filter(Expense.tanggal >= start_date)
    if end_date:
        query = query.filter(Expense.tanggal <= end_date)
    if category_id and category_id.isdigit():
        query = query.filter(Expense.category_id == int(category_id))
    if keyword:
        search = f"%{keyword.strip()}%"
        query = query.filter(
            db.or_(
                Expense.catatan.ilike(search),
                Category.nama.ilike(search)
            )
        )

    expenses = query.order_by(Expense.tanggal.desc(), Expense.id.desc()).all()
    total_nominal = sum(e.nominal for e in expenses)

    return jsonify({
        'total': total_nominal,
        'count': len(expenses),
        'expenses': [e.to_dict() for e in expenses]
    })

@api_expenses_bp.route('/<int:expense_id>', methods=['GET'])
def get_expense(expense_id):
    """Mengambil detail satu transaksi pengeluaran"""
    expense = Expense.query.get_or_404(expense_id)
    return jsonify(expense.to_dict())

@api_expenses_bp.route('/summary', methods=['GET'])
def get_summary():
    """
    Menghitung ringkasan pengeluaran:
    - Hari ini
    - Minggu ini (Senin - Minggu)
    - Bulan ini
    Serta data agregasi untuk Grafik Pie (per kategori) dan Grafik Tren Harian (sebulan).
    """
    bulan_param = request.args.get('bulan')
    today = date.today()
    today_str = today.strftime('%Y-%m-%d')

    if bulan_param and len(bulan_param) == 7:
        try:
            year, month = map(int, bulan_param.split('-'))
            target_year, target_month = year, month
        except ValueError:
            target_year, target_month = today.year, today.month
    else:
        target_year, target_month = today.year, today.month

    selected_month_prefix = f"{target_year:04d}-{target_month:02d}"

    # 1. Total Hari Ini
    total_today = db.session.query(db.func.coalesce(db.func.sum(Expense.nominal), 0.0))\
        .filter(Expense.tanggal == today_str).scalar()

    # 2. Total Minggu Ini (Mulai Senin)
    start_of_week = today - timedelta(days=today.weekday())
    end_of_week = start_of_week + timedelta(days=6)
    start_week_str = start_of_week.strftime('%Y-%m-%d')
    end_week_str = end_of_week.strftime('%Y-%m-%d')

    total_week = db.session.query(db.func.coalesce(db.func.sum(Expense.nominal), 0.0))\
        .filter(Expense.tanggal >= start_week_str, Expense.tanggal <= end_week_str).scalar()

    # 3. Total Bulan Ini
    total_month = db.session.query(db.func.coalesce(db.func.sum(Expense.nominal), 0.0))\
        .filter(Expense.tanggal.startswith(selected_month_prefix)).scalar()

    # 4. Distribusi Kategori (untuk Pie Chart)
    category_rows = db.session.query(
        Category.id,
        Category.nama,
        Category.warna,
        db.func.coalesce(db.func.sum(Expense.nominal), 0.0).label('total')
    ).outerjoin(
        Expense,
        db.and_(Expense.category_id == Category.id, Expense.tanggal.startswith(selected_month_prefix))
    ).group_by(Category.id).order_by(db.desc('total')).all()

    pie_labels = []
    pie_data = []
    pie_colors = []

    for cat_id, cat_nama, cat_warna, cat_total in category_rows:
        if cat_total > 0:
            pie_labels.append(cat_nama)
            pie_data.append(float(cat_total))
            pie_colors.append(cat_warna or '#3b82f6')

    # 5. Tren Harian dalam Bulan Terpilih (untuk Line/Bar Chart)
    num_days = calendar.monthrange(target_year, target_month)[1]
    trend_labels = [f"{day:02d}" for day in range(1, num_days + 1)]
    daily_map = {f"{target_year:04d}-{target_month:02d}-{day:02d}": 0.0 for day in range(1, num_days + 1)}

    month_expenses = Expense.query.filter(Expense.tanggal.startswith(selected_month_prefix)).all()
    for exp in month_expenses:
        if exp.tanggal in daily_map:
            daily_map[exp.tanggal] += exp.nominal

    trend_data = [daily_map[f"{target_year:04d}-{target_month:02d}-{day:02d}"] for day in range(1, num_days + 1)]

    return jsonify({
        'bulan': selected_month_prefix,
        'today_total': float(total_today),
        'week_total': float(total_week),
        'month_total': float(total_month),
        'pie_chart': {
            'labels': pie_labels,
            'data': pie_data,
            'colors': pie_colors
        },
        'trend_chart': {
            'labels': trend_labels,
            'data': trend_data
        }
    })

@api_expenses_bp.route('', methods=['POST'])
def create_expense():
    """Mencatat transaksi pengeluaran baru"""
    data = request.get_json() or {}

    nominal_raw = data.get('nominal')
    category_id = data.get('category_id')
    tanggal = (data.get('tanggal') or '').strip()
    catatan = (data.get('catatan') or '').strip()

    # Validasi nominal
    try:
        nominal = float(nominal_raw)
        if nominal <= 0:
            return jsonify({'error': 'Nominal harus lebih dari 0'}), 400
    except (ValueError, TypeError):
        return jsonify({'error': 'Nominal tidak valid'}), 400

    # Validasi kategori
    if not category_id:
        return jsonify({'error': 'Kategori wajib dipilih'}), 400
    kategori = Category.query.get(category_id)
    if not kategori:
        return jsonify({'error': 'Kategori yang dipilih tidak ditemukan'}), 404

    # Validasi tanggal
    if not tanggal or not parse_date(tanggal):
        return jsonify({'error': 'Format tanggal tidak valid (harus YYYY-MM-DD)'}), 400

    new_expense = Expense(
        nominal=nominal,
        category_id=category_id,
        tanggal=tanggal,
        catatan=catatan
    )
    db.session.add(new_expense)
    db.session.commit()

    return jsonify({
        'success': True,
        'message': 'Pengeluaran berhasil dicatat',
        'expense': new_expense.to_dict()
    }), 201

@api_expenses_bp.route('/<int:expense_id>', methods=['PUT'])
def update_expense(expense_id):
    """Memperbarui transaksi pengeluaran"""
    expense = Expense.query.get_or_404(expense_id)
    data = request.get_json() or {}

    nominal_raw = data.get('nominal')
    category_id = data.get('category_id')
    tanggal = (data.get('tanggal') or '').strip()
    catatan = (data.get('catatan') or '').strip()

    try:
        nominal = float(nominal_raw)
        if nominal <= 0:
            return jsonify({'error': 'Nominal harus lebih dari 0'}), 400
    except (ValueError, TypeError):
        return jsonify({'error': 'Nominal tidak valid'}), 400

    if not category_id:
        return jsonify({'error': 'Kategori wajib dipilih'}), 400
    kategori = Category.query.get(category_id)
    if not kategori:
        return jsonify({'error': 'Kategori tidak ditemukan'}), 404

    if not tanggal or not parse_date(tanggal):
        return jsonify({'error': 'Format tanggal tidak valid (harus YYYY-MM-DD)'}), 400

    expense.nominal = nominal
    expense.category_id = category_id
    expense.tanggal = tanggal
    expense.catatan = catatan

    db.session.commit()

    return jsonify({
        'success': True,
        'message': 'Pengeluaran berhasil diperbarui',
        'expense': expense.to_dict()
    })

@api_expenses_bp.route('/<int:expense_id>', methods=['DELETE'])
def delete_expense(expense_id):
    """Menghapus transaksi pengeluaran"""
    expense = Expense.query.get_or_404(expense_id)
    db.session.delete(expense)
    db.session.commit()
    return jsonify({
        'success': True,
        'message': 'Pengeluaran berhasil dihapus'
    })

@api_expenses_bp.route('/export', methods=['GET'])
def export_csv():
    """
    Mengekspor daftar transaksi ke file CSV.
    Menerapkan filter tanggal, kategori, dan kata kunci yang sama jika diberikan.
    Menyertakan UTF-8 BOM untuk kompatibilitas penuh dengan Microsoft Excel.
    """
    query = Expense.query.join(Category)

    start_date = request.args.get('start_date')
    end_date = request.args.get('end_date')
    category_id = request.args.get('category_id')
    keyword = request.args.get('q')
    bulan = request.args.get('bulan')

    if bulan:
        query = query.filter(Expense.tanggal.startswith(bulan))
    if start_date:
        query = query.filter(Expense.tanggal >= start_date)
    if end_date:
        query = query.filter(Expense.tanggal <= end_date)
    if category_id and category_id.isdigit():
        query = query.filter(Expense.category_id == int(category_id))
    if keyword:
        search = f"%{keyword.strip()}%"
        query = query.filter(
            db.or_(
                Expense.catatan.ilike(search),
                Category.nama.ilike(search)
            )
        )

    expenses = query.order_by(Expense.tanggal.desc(), Expense.id.desc()).all()

    output = io.StringIO()
    writer = csv.writer(output, delimiter=';')

    # Tulis header kolom
    writer.writerow(['Tanggal', 'Kategori', 'Nominal (Rp)', 'Catatan'])

    for exp in expenses:
        cat_nama = exp.kategori.nama if exp.kategori else '-'
        # Format nominal integer tanpa desimal jika bulat
        nominal_formatted = f"{int(exp.nominal):,}".replace(',', '.') if exp.nominal.is_integer() else f"{exp.nominal:,.2f}".replace(',', 'X').replace('.', ',').replace('X', '.')
        writer.writerow([exp.tanggal, cat_nama, nominal_formatted, exp.catatan or ''])

    csv_data = output.getvalue()
    output.close()

    # Tambahkan UTF-8 BOM (\ufeff)
    bom_csv = '\ufeff' + csv_data
    filename = f"transaksi_pengeluaran_{date.today().strftime('%Y%m%d')}.csv"

    return Response(
        bom_csv,
        mimetype='text/csv; charset=utf-8',
        headers={'Content-Disposition': f'attachment; filename="{filename}"'}
    )
