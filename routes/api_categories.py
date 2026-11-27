"""
API Routes untuk Modul Kategori Pengeluaran
Mendukung CRUD Kategori (Nama dan Warna)
"""

from flask import request, jsonify
from . import api_categories_bp
from models import db, Category, Expense

DEFAULT_CATEGORIES = [
    {'nama': 'Makan', 'warna': '#ef4444'},
    {'nama': 'Belanja', 'warna': '#f59e0b'},
    {'nama': 'Transport', 'warna': '#3b82f6'},
    {'nama': 'Tagihan', 'warna': '#8b5cf6'},
    {'nama': 'Hiburan', 'warna': '#ec4899'},
    {'nama': 'Lainnya', 'warna': '#6b7280'}
]

def seed_default_categories():
    """Mengisi kategori bawaan jika database masih kosong"""
    if Category.query.count() == 0:
        for cat_data in DEFAULT_CATEGORIES:
            cat = Category(nama=cat_data['nama'], warna=cat_data['warna'])
            db.session.add(cat)
        db.session.commit()

@api_categories_bp.route('', methods=['GET'])
def list_categories():
    """Mengambil daftar semua kategori beserta jumlah transaksi"""
    categories = Category.query.order_by(Category.nama).all()
    return jsonify([c.to_dict() for c in categories])

@api_categories_bp.route('', methods=['POST'])
def create_category():
    """Membuat kategori baru"""
    data = request.get_json() or {}
    nama = (data.get('nama') or '').strip()
    warna = (data.get('warna') or '#3b82f6').strip()

    if not nama:
        return jsonify({'error': 'Nama kategori wajib diisi'}), 400

    existing = Category.query.filter(db.func.lower(Category.nama) == nama.lower()).first()
    if existing:
        return jsonify({'error': f"Kategori '{nama}' sudah ada"}), 400

    category = Category(nama=nama, warna=warna)
    db.session.add(category)
    db.session.commit()

    return jsonify({
        'success': True,
        'message': f"Kategori '{nama}' berhasil dibuat",
        'category': category.to_dict()
    }), 201

@api_categories_bp.route('/<int:category_id>', methods=['PUT'])
def update_category(category_id):
    """Memperbarui nama atau warna kategori"""
    category = Category.query.get_or_404(category_id)
    data = request.get_json() or {}
    nama = (data.get('nama') or '').strip()
    warna = (data.get('warna') or category.warna).strip()

    if not nama:
        return jsonify({'error': 'Nama kategori wajib diisi'}), 400

    existing = Category.query.filter(
        db.func.lower(Category.nama) == nama.lower(),
        Category.id != category_id
    ).first()
    if existing:
        return jsonify({'error': f"Kategori '{nama}' sudah digunakan"}), 400

    category.nama = nama
    category.warna = warna
    db.session.commit()

    return jsonify({
        'success': True,
        'message': 'Kategori berhasil diperbarui',
        'category': category.to_dict()
    })

@api_categories_bp.route('/<int:category_id>', methods=['DELETE'])
def delete_category(category_id):
    """Menghapus kategori beserta pengeluaran terkait"""
    category = Category.query.get_or_404(category_id)
    nama = category.nama

    # Hapus kategori (cascade menghapus expense dan budget terkait)
    db.session.delete(category)
    db.session.commit()

    return jsonify({
        'success': True,
        'message': f"Kategori '{nama}' berhasil dihapus"
    })
