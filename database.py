"""
Database operations for expense tracking application.
Uses SQLite for persistent storage.
"""

import sqlite3
import os
from datetime import datetime
from typing import List, Dict, Optional, Tuple

DATABASE_PATH = os.path.join(os.path.dirname(__file__), 'data', 'expenses.db')


def get_db_connection():
    """Create and return a database connection."""
    os.makedirs(os.path.dirname(DATABASE_PATH), exist_ok=True)
    conn = sqlite3.connect(DATABASE_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    """Initialize the database with required tables."""
    conn = get_db_connection()
    cursor = conn.cursor()
    
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS expenses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            amount REAL NOT NULL,
            category TEXT NOT NULL,
            description TEXT,
            date TEXT NOT NULL,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    
    conn.commit()
    conn.close()


def add_expense(amount: float, category: str, description: str, date: str) -> int:
    """Add a new expense to the database."""
    conn = get_db_connection()
    cursor = conn.cursor()
    
    cursor.execute(
        'INSERT INTO expenses (amount, category, description, date) VALUES (?, ?, ?, ?)',
        (amount, category, description, date)
    )
    
    expense_id = cursor.lastrowid
    conn.commit()
    conn.close()
    
    return expense_id


def get_all_expenses() -> List[Dict]:
    """Get all expenses from the database."""
    conn = get_db_connection()
    cursor = conn.cursor()
    
    cursor.execute('SELECT * FROM expenses ORDER BY date DESC, created_at DESC')
    rows = cursor.fetchall()
    
    expenses = [dict(row) for row in rows]
    conn.close()
    
    return expenses


def get_expense_by_id(expense_id: int) -> Optional[Dict]:
    """Get a specific expense by ID."""
    conn = get_db_connection()
    cursor = conn.cursor()
    
    cursor.execute('SELECT * FROM expenses WHERE id = ?', (expense_id,))
    row = cursor.fetchone()
    
    conn.close()
    
    return dict(row) if row else None


def update_expense(expense_id: int, amount: float, category: str, description: str, date: str) -> bool:
    """Update an existing expense."""
    conn = get_db_connection()
    cursor = conn.cursor()
    
    cursor.execute(
        '''UPDATE expenses 
           SET amount = ?, category = ?, description = ?, date = ?, updated_at = ? 
           WHERE id = ?''',
        (amount, category, description, date, datetime.now().isoformat(), expense_id)
    )
    
    success = cursor.rowcount > 0
    conn.commit()
    conn.close()
    
    return success


def delete_expense(expense_id: int) -> bool:
    """Delete an expense."""
    conn = get_db_connection()
    cursor = conn.cursor()
    
    cursor.execute('DELETE FROM expenses WHERE id = ?', (expense_id,))
    
    success = cursor.rowcount > 0
    conn.commit()
    conn.close()
    
    return success


def get_expenses_by_category(category: str) -> List[Dict]:
    """Get all expenses for a specific category."""
    conn = get_db_connection()
    cursor = conn.cursor()
    
    cursor.execute('SELECT * FROM expenses WHERE category = ? ORDER BY date DESC', (category,))
    rows = cursor.fetchall()
    
    expenses = [dict(row) for row in rows]
    conn.close()
    
    return expenses


def get_expenses_by_date_range(start_date: str, end_date: str) -> List[Dict]:
    """Get expenses within a date range."""
    conn = get_db_connection()
    cursor = conn.cursor()
    
    cursor.execute(
        'SELECT * FROM expenses WHERE date BETWEEN ? AND ? ORDER BY date DESC',
        (start_date, end_date)
    )
    rows = cursor.fetchall()
    
    expenses = [dict(row) for row in rows]
    conn.close()
    
    return expenses


def get_monthly_expenses(year: int, month: int) -> List[Dict]:
    """Get expenses for a specific month."""
    start_date = f"{year}-{month:02d}-01"
    if month == 12:
        end_date = f"{year + 1}-01-01"
    else:
        end_date = f"{year}-{month + 1:02d}-01"
    
    return get_expenses_by_date_range(start_date, end_date)


def get_category_totals(start_date: str = None, end_date: str = None) -> List[Tuple[str, float]]:
    """Get total spending by category."""
    conn = get_db_connection()
    cursor = conn.cursor()
    
    if start_date and end_date:
        cursor.execute(
            '''SELECT category, SUM(amount) as total 
               FROM expenses 
               WHERE date BETWEEN ? AND ? 
               GROUP BY category 
               ORDER BY total DESC''',
            (start_date, end_date)
        )
    else:
        cursor.execute(
            '''SELECT category, SUM(amount) as total 
               FROM expenses 
               GROUP BY category 
               ORDER BY total DESC'''
        )
    
    rows = cursor.fetchall()
    conn.close()
    
    return [(row['category'], row['total']) for row in rows]


def get_total_spending(start_date: str = None, end_date: str = None) -> float:
    """Get total spending within a date range."""
    conn = get_db_connection()
    cursor = conn.cursor()
    
    if start_date and end_date:
        cursor.execute(
            'SELECT SUM(amount) as total FROM expenses WHERE date BETWEEN ? AND ?',
            (start_date, end_date)
        )
    else:
        cursor.execute('SELECT SUM(amount) as total FROM expenses')
    
    result = cursor.fetchone()
    conn.close()
    
    return result['total'] if result['total'] else 0.0


def get_spending_trends(months: int = 6) -> List[Dict]:
    """Get spending trends for the last N months."""
    conn = get_db_connection()
    cursor = conn.cursor()
    
    cursor.execute(
        '''SELECT strftime('%Y-%m', date) as month, SUM(amount) as total 
           FROM expenses 
           GROUP BY strftime('%Y-%m', date) 
           ORDER BY month DESC 
           LIMIT ?''',
        (months,)
    )
    
    rows = cursor.fetchall()
    conn.close()
    
    return [{'month': row['month'], 'total': row['total']} for row in rows]


def search_expenses(query: str) -> List[Dict]:
    """Search expenses by description or category."""
    conn = get_db_connection()
    cursor = conn.cursor()
    
    cursor.execute(
        '''SELECT * FROM expenses 
           WHERE description LIKE ? OR category LIKE ? 
           ORDER BY date DESC''',
        (f'%{query}%', f'%{query}%')
    )
    
    rows = cursor.fetchall()
    conn.close()
    
    return [dict(row) for row in rows]


# Initialize database on module import
init_db()

