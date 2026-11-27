"""
Aplikasi Web Pribadi: Jadwal & Keuangan
Backend Flask dengan SQLite, SQLAlchemy, dan RESTful API JSON
"""

import os
from datetime import datetime
from flask import Flask
from models import db
from routes import (
    views_bp,
    api_events_bp,
    api_expenses_bp,
    api_categories_bp,
    api_budgets_bp,
    api_settings_bp
)
from routes.api_categories import seed_default_categories

def create_app():
    """Inisialisasi dan konfigurasi aplikasi Flask"""
    app = Flask(__name__)

    # Konfigurasi Database SQLite lokal
    base_dir = os.path.abspath(os.path.dirname(__file__))
    app.config['SQLALCHEMY_DATABASE_URI'] = f"sqlite:///{os.path.join(base_dir, 'jadwal_keuangan.db')}"
    app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
    app.config['SECRET_KEY'] = 'jadwal-keuangan-secret-key-2026'

    # Inisialisasi Database
    db.init_app(app)

    # Daftarkan Blueprints
    app.register_blueprint(views_bp)
    app.register_blueprint(api_events_bp)
    app.register_blueprint(api_expenses_bp)
    app.register_blueprint(api_categories_bp)
    app.register_blueprint(api_budgets_bp)
    app.register_blueprint(api_settings_bp)

    # Filter Jinja2 untuk Format Rupiah dan Tanggal Indonesia
    @app.template_filter('rupiah')
    def format_rupiah(value):
        try:
            val = float(value)
            if val.is_integer():
                formatted = f"{int(val):,}".replace(',', '.')
            else:
                formatted = f"{val:,.2f}".replace(',', 'X').replace('.', ',').replace('X', '.')
            return f"Rp {formatted}"
        except (ValueError, TypeError):
            return "Rp 0"

    @app.template_filter('format_tanggal_id')
    def format_tanggal_id(date_str):
        if not date_str:
            return ""
        try:
            dt = datetime.strptime(str(date_str)[:10], '%Y-%m-%d')
            hari_list = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu']
            bulan_list = [
                'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
                'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
            ]
            nama_hari = hari_list[dt.weekday()]
            nama_bulan = bulan_list[dt.month - 1]
            return f"{nama_hari}, {dt.day} {nama_bulan} {dt.year}"
        except Exception:
            return date_str

    # Buat tabel dan seed data awal jika belum ada
    with app.app_context():
        db.create_all()
        seed_default_categories()

    return app

app = create_app()

if __name__ == '__main__':
    # Jalankan server pengembangan lokal (port 5000)
    print("==================================================")
    print("  Aplikasi Jadwal & Keuangan Aktif!")
    print("  Buka di browser: http://127.0.0.1:5000")
    print("==================================================")
    app.run(host='0.0.0.0', port=5000, debug=True)
