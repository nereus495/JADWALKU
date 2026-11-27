"""
Routes Tampilan Halaman (Jinja2 Templates)
"""

from flask import render_template
from datetime import datetime, date
import pytz
from . import views_bp
from models import Category

WIB = pytz.timezone('Asia/Jakarta')

def get_current_wib():
    """Mendapatkan datetime saat ini dalam zona waktu WIB"""
    return datetime.now(WIB)

@views_bp.route('/')
def dashboard():
    """Halaman Utama / Beranda"""
    today_str = get_current_wib().strftime('%Y-%m-%d')
    current_month_str = get_current_wib().strftime('%Y-%m')
    categories = Category.query.order_by(Category.nama).all()
    return render_template(
        'dashboard.html',
        active_page='dashboard',
        today=today_str,
        current_month=current_month_str,
        categories=categories
    )

@views_bp.route('/jadwal')
def jadwal():
    """Halaman Jadwal Kegiatan (Kalender & Agenda Harian)"""
    today_str = get_current_wib().strftime('%Y-%m-%d')
    return render_template(
        'jadwal.html',
        active_page='jadwal',
        today=today_str
    )

@views_bp.route('/keuangan')
def keuangan():
    """Halaman Catatan Keuangan (Transaksi, Grafik & Anggaran)"""
    today_str = get_current_wib().strftime('%Y-%m-%d')
    current_month_str = get_current_wib().strftime('%Y-%m')
    categories = Category.query.order_by(Category.nama).all()
    return render_template(
        'keuangan.html',
        active_page='keuangan',
        today=today_str,
        current_month=current_month_str,
        categories=categories
    )

@views_bp.route('/pengaturan')
def pengaturan():
    """Halaman Pengaturan (Kategori, Anggaran & Notifikasi Pengingat)"""
    current_month_str = get_current_wib().strftime('%Y-%m')
    categories = Category.query.order_by(Category.nama).all()
    return render_template(
        'pengaturan.html',
        active_page='pengaturan',
        current_month=current_month_str,
        categories=categories
    )
