"""
Flask web application for expense tracking with AI chatbot.
"""

from flask import Flask, render_template, request, jsonify
import database
import chatbot as chatbot_module
from datetime import datetime

app = Flask(__name__)
app.config['SECRET_KEY'] = 'nebula-chatbot-secret-key-2024'


@app.route('/')
def index():
    """Render the main page."""
    return render_template('index.html')


@app.route('/api/expenses', methods=['GET', 'POST'])
def handle_expenses():
    """Handle expense CRUD operations."""
    if request.method == 'GET':
        expenses = database.get_all_expenses()
        return jsonify(expenses)
    
    elif request.method == 'POST':
        data = request.get_json()
        expense_id = database.add_expense(
            amount=data.get('amount'),
            category=data.get('category', 'other'),
            description=data.get('description', ''),
            date=data.get('date', datetime.now().strftime('%Y-%m-%d'))
        )
        return jsonify({'id': expense_id, 'message': 'Expense added successfully'}), 201


@app.route('/api/expenses/<int:expense_id>', methods=['GET', 'PUT', 'DELETE'])
def handle_single_expense(expense_id):
    """Handle single expense operations."""
    if request.method == 'GET':
        expense = database.get_expense_by_id(expense_id)
        if expense:
            return jsonify(expense)
        return jsonify({'error': 'Expense not found'}), 404
    
    elif request.method == 'PUT':
        data = request.get_json()
        success = database.update_expense(
            expense_id=expense_id,
            amount=data.get('amount'),
            category=data.get('category'),
            description=data.get('description'),
            date=data.get('date')
        )
        if success:
            return jsonify({'message': 'Expense updated successfully'})
        return jsonify({'error': 'Expense not found'}), 404
    
    elif request.method == 'DELETE':
        success = database.delete_expense(expense_id)
        if success:
            return jsonify({'message': 'Expense deleted successfully'})
        return jsonify({'error': 'Expense not found'}), 404


@app.route('/api/chat', methods=['POST'])
def chat():
    """Handle chatbot messages."""
    data = request.get_json()
    user_message = data.get('message', '')
    
    if not user_message:
        return jsonify({'error': 'No message provided'}), 400
    
    response, metadata = chatbot_module.process_message(user_message)
    
    return jsonify({
        'response': response,
        'metadata': metadata,
        'timestamp': datetime.now().isoformat()
    })


@app.route('/api/summary', methods=['GET'])
def get_summary():
    """Get expense summary for dashboard."""
    total = database.get_total_spending()
    category_totals = database.get_category_totals()
    trends = database.get_spending_trends(6)
    
    return jsonify({
        'total': total,
        'by_category': dict(category_totals),
        'trends': trends
    })


if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)

