"""
Paket Routes untuk Aplikasi Jadwal & Keuangan
"""
from flask import Blueprint

# Inisialisasi Blueprints
views_bp = Blueprint('views', __name__)
api_events_bp = Blueprint('api_events', __name__, url_prefix='/api/events')
api_expenses_bp = Blueprint('api_expenses', __name__, url_prefix='/api/expenses')
api_categories_bp = Blueprint('api_categories', __name__, url_prefix='/api/categories')
api_budgets_bp = Blueprint('api_budgets', __name__, url_prefix='/api/budgets')
api_settings_bp = Blueprint('api_settings', __name__, url_prefix='/api/settings')

from . import views, api_events, api_expenses, api_categories, api_budgets
