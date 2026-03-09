"""
AI Chatbot for expense tracking.
Handles conversation, intent detection, and response generation.
"""

import database
import nlp_processor
from datetime import datetime, timedelta
from typing import Dict, List, Tuple


class ExpenseChatbot:
    def __init__(self):
        self.context = {}
        self.last_expense_id = None
    
    def process_message(self, user_message: str) -> Tuple[str, Dict]:
        """Process user message and return response."""
        intent, params = nlp_processor.detect_intent(user_message)
        
        if intent == 'add_expense':
            return self._handle_add_expense(params)
        elif intent == 'view_expenses':
            return self._handle_view_expenses(params)
        elif intent == 'get_total':
            return self._handle_get_total(params)
        elif intent == 'update_expense':
            return self._handle_update_expense(params)
        elif intent == 'delete_expense':
            return self._handle_delete_expense(params)
        elif intent == 'get_insights':
            return self._handle_get_insights(params)
        elif intent == 'help':
            return self._handle_help()
        else:
            return self._handle_unknown()
    
    def _handle_add_expense(self, params: Dict) -> Tuple[str, Dict]:
        """Handle adding a new expense."""
        amount = params.get('amount')
        
        if not amount:
            return "I couldn't find an amount in your message. Could you please specify how much you spent?", {}
        
        category = params.get('category', 'other')
        description = params.get('description', f'{category} expense')
        date = params.get('date', datetime.now().strftime('%Y-%m-%d'))
        
        expense_id = database.add_expense(amount, category, description, date)
        self.last_expense_id = expense_id
        
        response = f"✅ I've added your expense:\n\n"
        response += f"💰 Amount: ${amount:.2f}\n"
        response += f"📁 Category: {category.title()}\n"
        response += f"📝 Description: {description}\n"
        response += f"📅 Date: {date}"
        
        return response, {'type': 'expense_added', 'expense_id': expense_id}
    
    def _handle_view_expenses(self, params: Dict) -> Tuple[str, Dict]:
        """Handle viewing expenses."""
        filter_type = params.get('filter', {'type': 'all'})
        start_date, end_date = nlp_processor.get_date_range_from_filter(filter_type)
        
        if start_date and end_date:
            expenses = database.get_expenses_by_date_range(start_date, end_date)
        else:
            expenses = database.get_all_expenses()
        
        if not expenses:
            return "You don't have any expenses recorded yet. Start by telling me what you spent!", {'type': 'no_expenses'}
        
        response = self._format_expenses_list(expenses)
        return response, {'type': 'expenses_list', 'expenses': expenses}
    
    def _format_expenses_list(self, expenses: List[Dict]) -> str:
        """Format expenses into a readable list."""
        total = sum(e['amount'] for e in expenses)
        
        response = f"📊 Here are your expenses (Total: ${total:.2f}):\n\n"
        
        for i, expense in enumerate(expenses[:10], 1):
            response += f"{i}. {expense['description']} - ${expense['amount']:.2f}\n"
            response += f"   📁 {expense['category'].title()} | 📅 {expense['date']}\n\n"
        
        if len(expenses) > 10:
            response += f"...and {len(expenses) - 10} more expenses"
        
        return response
    
    def _handle_get_total(self, params: Dict) -> Tuple[str, Dict]:
        """Handle getting total spending."""
        filter_type = params.get('filter', {'type': 'all'})
        start_date, end_date = nlp_processor.get_date_range_from_filter(filter_type)
        
        if start_date and end_date:
            total = database.get_total_spending(start_date, end_date)
            period_name = self._get_period_name(filter_type)
            response = f"💵 Your total spending {period_name}: ${total:.2f}"
        else:
            total = database.get_total_spending()
            response = f"💵 Your total spending (all time): ${total:.2f}"
        
        return response, {'type': 'total', 'amount': total}
    
    def _get_period_name(self, filter_dict: Dict) -> str:
        """Get human-readable period name."""
        period_type = filter_dict.get('type', 'all')
        period_names = {
            'today': 'today',
            'yesterday': 'yesterday',
            'this_week': 'this week',
            'last_week': 'last week',
            'this_month': 'this month',
            'last_month': 'last month',
            'this_year': 'this year'
        }
        return period_names.get(period_type, 'for the selected period')
    
    def _handle_update_expense(self, params: Dict) -> Tuple[str, Dict]:
        """Handle updating an expense."""
        amount = params.get('amount')
        
        if not amount:
            return "I need an amount to update. How much should it be?", {}
        
        description = params.get('description', '')
        expenses = database.get_all_expenses()
        
        target_expense = None
        for exp in expenses:
            if description and description.lower() in exp['description'].lower():
                target_expense = exp
                break
            elif self.last_expense_id == exp['id']:
                target_expense = exp
                break
        
        if not target_expense:
            return "I couldn't find which expense to update. Could you be more specific?", {}
        
        category = params.get('category', target_expense['category'])
        date = params.get('date', target_expense['date'])
        
        database.update_expense(
            target_expense['id'],
            amount,
            category,
            description or target_expense['description'],
            date
        )
        
        response = f"✅ I've updated the expense:\n\n"
        response += f"💰 Amount: ${amount:.2f}\n"
        response += f"📁 Category: {category.title()}\n"
        response += f"📅 Date: {date}"
        
        return response, {'type': 'expense_updated'}
    
    def _handle_delete_expense(self, params: Dict) -> Tuple[str, Dict]:
        """Handle deleting an expense."""
        description = params.get('description', '')
        
        expenses = database.get_all_expenses()
        
        target_expense = None
        for exp in expenses:
            if description and description.lower() in exp['description'].lower():
                target_expense = exp
                break
            elif self.last_expense_id == exp['id']:
                target_expense = exp
                break
        
        if not target_expense:
            return "I couldn't find which expense to delete. Could you be more specific?", {}
        
        database.delete_expense(target_expense['id'])
        
        response = f"🗑️ I've deleted the expense: {target_expense['description']} (${target_expense['amount']:.2f})"
        
        return response, {'type': 'expense_deleted'}
    
    def _handle_get_insights(self, params: Dict) -> Tuple[str, Dict]:
        """Handle generating financial insights."""
        filter_type = params.get('filter', {'type': 'this_month'})
        start_date, end_date = nlp_processor.get_date_range_from_filter(filter_type)
        
        if start_date and end_date:
            category_totals = database.get_category_totals(start_date, end_date)
            total = database.get_total_spending(start_date, end_date)
            expenses = database.get_expenses_by_date_range(start_date, end_date)
            period_name = f"for {self._get_period_name(filter_type)}"
        else:
            category_totals = database.get_category_totals()
            total = database.get_total_spending()
            expenses = database.get_all_expenses()
            period_name = "all time"
        
        if not expenses:
            return "I don't have enough data to generate insights yet. Start tracking your expenses!", {}
        
        response = self._generate_insights(category_totals, total, expenses, period_name)
        
        return response, {'type': 'insights', 'category_totals': category_totals, 'total': total}
    
    def _generate_insights(self, category_totals: List, total: float, expenses: List[Dict], period: str) -> str:
        """Generate detailed financial insights."""
        response = f"📈 Financial Insights {period}:\n\n"
        response += f"💰 Total Spending: ${total:.2f}\n\n"
        
        response += "📊 Spending by Category:\n"
        for category, cat_total in category_totals:
            percentage = (cat_total / total * 100) if total > 0 else 0
            bar = "█" * int(percentage / 5) + "░" * (20 - int(percentage / 5))
            response += f"  {category.title()}: ${cat_total:.2f} ({percentage:.1f}%)\n"
            response += f"  [{bar}]\n\n"
        
        if len(expenses) > 0:
            avg_expense = total / len(expenses)
            response += f"📊 Average expense: ${avg_expense:.2f}\n"
            
            if category_totals:
                largest_cat = category_totals[0]
                response += f"💡 You spend the most on {largest_cat[0].title()} (${largest_cat[1]:.2f})\n"
            
            dates = set(e['date'] for e in expenses)
            if dates:
                days = len(dates)
                daily_avg = total / days
                response += f"📅 Daily average: ${daily_avg:.2f}\n"
        
        response += "\n💡 Tips:\n"
        if category_totals and category_totals[0][1] > total * 0.4:
            response += f"- Your {category_totals[0][0]} expenses are quite high. Consider reducing them.\n"
        if total > 1000:
            response += "- Consider setting a monthly budget to control spending.\n"
        response += "- Review your expenses weekly to stay on track!"
        
        return response
    
    def _handle_help(self) -> Tuple[str, Dict]:
        """Handle help request."""
        response = """🤖 I'm your AI Finance Assistant! Here's what I can do:

💰 **Add Expenses:**
• "Spent $50 on groceries yesterday"
• "Bought lunch for $15"
• "Paid $30 for gas"

📊 **View Expenses:**
• "Show my expenses"
• "What did I spend this month?"
• "List my recent expenses"

💵 **Get Totals:**
• "How much did I spend?"
• "Total this month"
• "What's my spending for today?"

📈 **Get Insights:**
• "Analyze my spending"
• "Give me financial insights"
• "Show my spending breakdown"

✏️ **Update/Delete:**
• "Change my grocery expense to $60"
• "Delete my food expense"

Just chat with me naturally and I'll help you manage your finances!"""
        return response, {'type': 'help'}
    
    def _handle_unknown(self) -> Tuple[str, Dict]:
        """Handle unknown commands."""
        response = """I'm not sure I understood that. Here are some things I can help with:

• Add expenses: "Spent $50 on food"
• View expenses: "Show my expenses"
• Get totals: "How much did I spend?"
• Get insights: "Analyze my spending"

Or type "help" to see all available commands!"""
        return response, {'type': 'unknown'}


chatbot = ExpenseChatbot()


def process_message(message: str) -> Tuple[str, Dict]:
    """Process a message through the chatbot."""
    return chatbot.process_message(message)

