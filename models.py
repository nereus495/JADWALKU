"""
Model Data untuk Aplikasi Jadwal & Keuangan
Menggunakan SQLAlchemy ORM dengan SQLite
"""

from datetime import datetime
from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()

class Category(db.Model):
    """
    Model Kategori Pengeluaran
    Contoh bawaan: Makan, Belanja, Transport, Tagihan, Hiburan, Lainnya
    """
    __tablename__ = 'categories'

    id = db.Column(db.Integer, primary_key=True)
    nama = db.Column(db.String(50), nullable=False, unique=True)
    warna = db.Column(db.String(20), nullable=False, default='#3b82f6')

    # Relasi ke pengeluaran dan anggaran
    expenses = db.relationship('Expense', backref='kategori', lazy=True, cascade='all, delete-orphan')
    budgets = db.relationship('Budget', backref='kategori', lazy=True, cascade='all, delete-orphan')

    def to_dict(self):
        return {
            'id': self.id,
            'nama': self.nama,
            'warna': self.warna,
            'total_transaksi': len(self.expenses)
        }

class Event(db.Model):
    """
    Model Kegiatan / Jadwal
    Mendukung status (belum/selesai) dan aturan pengulangan
    """
    __tablename__ = 'events'

    id = db.Column(db.Integer, primary_key=True)
    judul = db.Column(db.String(150), nullable=False)
    tanggal = db.Column(db.String(10), nullable=False)  # Format: YYYY-MM-DD
    jam_mulai = db.Column(db.String(5), nullable=False)  # Format: HH:MM
    jam_selesai = db.Column(db.String(5), nullable=False)  # Format: HH:MM
    deskripsi = db.Column(db.Text, nullable=True)
    status = db.Column(db.String(20), nullable=False, default='belum')  # 'belum' | 'selesai'
    aturan_ulang = db.Column(db.String(20), nullable=False, default='tidak')  # 'tidak' | 'harian' | 'mingguan' | 'bulanan'
    dibuat_pada = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'judul': self.judul,
            'tanggal': self.tanggal,
            'jam_mulai': self.jam_mulai,
            'jam_selesai': self.jam_selesai,
            'deskripsi': self.deskripsi or '',
            'status': self.status,
            'aturan_ulang': self.aturan_ulang,
            'dibuat_pada': self.dibuat_pada.strftime('%Y-%m-%d %H:%M:%S') if self.dibuat_pada else None
        }

class Expense(db.Model):
    """
    Model Transaksi Pengeluaran
    """
    __tablename__ = 'expenses'

    id = db.Column(db.Integer, primary_key=True)
    nominal = db.Column(db.Float, nullable=False)
    category_id = db.Column(db.Integer, db.ForeignKey('categories.id', ondelete='CASCADE'), nullable=False)
    tanggal = db.Column(db.String(10), nullable=False)  # Format: YYYY-MM-DD
    catatan = db.Column(db.Text, nullable=True)
    dibuat_pada = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'nominal': self.nominal,
            'category_id': self.category_id,
            'category_nama': self.kategori.nama if self.kategori else 'Tanpa Kategori',
            'category_warna': self.kategori.warna if self.kategori else '#94a3b8',
            'tanggal': self.tanggal,
            'catatan': self.catatan or '',
            'dibuat_pada': self.dibuat_pada.strftime('%Y-%m-%d %H:%M:%S') if self.dibuat_pada else None
        }

class Budget(db.Model):
    """
    Model Batas Anggaran Bulanan
    category_id bernilai None jika merupakan total anggaran bulanan umum
    """
    __tablename__ = 'budgets'

    id = db.Column(db.Integer, primary_key=True)
    bulan = db.Column(db.String(7), nullable=False)  # Format: YYYY-MM
    category_id = db.Column(db.Integer, db.ForeignKey('categories.id', ondelete='CASCADE'), nullable=True)
    batas_nominal = db.Column(db.Float, nullable=False)

    def to_dict(self):
        return {
            'id': self.id,
            'bulan': self.bulan,
            'category_id': self.category_id,
            'category_nama': self.kategori.nama if self.kategori else 'Total Anggaran',
            'category_warna': self.kategori.warna if self.kategori else '#2563eb',
            'batas_nominal': self.batas_nominal
        }

class Setting(db.Model):
    """
    Model Pengaturan Aplikasi (opsional untuk persistensi server)
    """
    __tablename__ = 'settings'

    kunci = db.Column(db.String(50), primary_key=True)
    nilai = db.Column(db.String(255), nullable=False)

    def to_dict(self):
        return {
            'kunci': self.kunci,
            'nilai': self.nilai
        }
