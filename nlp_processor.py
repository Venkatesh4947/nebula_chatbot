"""
NLP Processor for extracting expense information from natural language.
Uses pattern matching and keyword analysis to extract:
- Amount (money)
- Category
- Date
- Description
"""

import re
from datetime import datetime, timedelta
from typing import Dict, Optional, Tuple, List

# Category keywords mapping
CATEGORY_KEYWORDS = {
    'food': ['food', 'meal', 'lunch', 'dinner', 'breakfast', 'grocery', 'groceries', 'restaurant', 'cafe', 'coffee', 'eat', 'eating', 'pizza', 'burger', 'cook'],
    'transport': ['transport', 'transportation', 'taxi', 'uber', 'lyft', 'bus', 'metro', 'train', 'subway', 'fuel', 'gas', 'petrol', 'parking', 'toll', 'car', 'bike'],
    'shopping': ['shopping', 'clothes', 'clothing', 'amazon', 'store', 'mall', 'buy', 'purchase', 'shoes', 'dress', 'shirt'],
    'bills': ['bill', 'bills', 'utility', 'utilities', 'electricity', 'water', 'internet', 'phone', 'rent', 'mortgage', 'insurance'],
    'entertainment': ['entertainment', 'movie', 'movies', 'netflix', 'spotify', 'game', 'gaming', 'concert', 'show', 'party', 'fun'],
    'health': ['health', 'medical', 'medicine', 'doctor', 'pharmacy', 'hospital', 'gym', 'fitness', 'vitamin'],
    'education': ['education', 'book', 'books', 'course', 'tuition', 'school', 'college', 'university', 'training'],
    'travel': ['travel', 'trip', 'vacation', 'hotel', 'flight', 'airbnb', 'resort', 'tour'],
    'other': ['other', 'miscellaneous', 'misc', 'stuff', 'things']
}

# Amount patterns
AMOUNT_PATTERNS = [
    r'\$\s*(\d+(?:\.\d{2})?)',           # $50 or $50.00
    r'(\d+(?:\.\d{2})?)\s*(?:dollars?|usd)',  # 50 dollars or 50 usd
    r'(?:spent|paid|bought|for|at)\s*\$?\s*(\d+(?:\.\d{2})?)',  # spent $50, paid 50
    r'(\d+(?:\.\d{2})?)\s*(?:rs|inr|₹)',  # 500 rs or 500 INR or ₹500
    r'(?:₹|rs|inr)\s*(\d+(?:\.\d{2})?)',  # ₹500
]

# Date patterns
DATE_PATTERNS = [
    (r'yesterday', lambda: (datetime.now() - timedelta(days=1)).strftime('%Y-%m-%d')),
    (r'today', lambda: datetime.now().strftime('%Y-%m-%d')),
    (r'(\d+)\s*days?\s*ago', lambda m: (datetime.now() - timedelta(days=int(m.group(1)))).strftime('%Y-%m-%d')),
    (r'last\s+(week|month|year)', lambda m: get_relative_date(m.group(1))),
    (r'(\d{4})-(\d{1,2})-(\d{1,2})', lambda m: f"{m.group(1)}-{int(m.group(2)):02d}-{int(m.group(3)):02d}"),
    (r'(\d{1,2})/(\d{1,2})/(\d{4})', lambda m: f"{m.group(3)}-{int(m.group(1)):02d}-{int(m.group(2)):02d}"),
    (r'(\d{1,2})-(\d{1,2})-(\d{4})', lambda m: f"{m.group(3)}-{int(m.group(1)):02d}-{int(m.group(2)):02d}"),
]


def get_relative_date(period: str) -> str:
    """Get relative date based on period."""
    now = datetime.now()
    if period == 'week':
        return (now - timedelta(weeks=1)).strftime('%Y-%m-%d')
    elif period == 'month':
        return (now - timedelta(days=30)).strftime('%Y-%m-%d')
    elif period == 'year':
        return (now - timedelta(days=365)).strftime('%Y-%m-%d')
    return now.strftime('%Y-%m-%d')


def extract_amount(text: str) -> Optional[float]:
    """Extract monetary amount from text."""
    text = text.lower()
    
    for pattern in AMOUNT_PATTERNS:
        match = re.search(pattern, text, re.IGNORECASE)
        if match:
            try:
                amount = float(match.group(1))
                if amount > 0:
                    return amount
            except (ValueError, IndexError):
                continue
    
    return None


def extract_category(text: str) -> str:
    """Extract category from text based on keywords."""
    text_lower = text.lower()
    
    category_patterns = {
        'food': ['food', 'meal', 'grocery', 'groceries', 'restaurant', 'cafe', 'coffee', 'lunch', 'dinner', 'breakfast'],
        'transport': ['transport', 'taxi', 'uber', 'bus', 'train', 'metro', 'fuel', 'gas', 'petrol', 'car', 'bike'],
        'shopping': ['shopping', 'clothes', 'clothing', 'amazon', 'store', 'mall', 'shoes', 'dress'],
        'bills': ['bill', 'bills', 'utility', 'electricity', 'water', 'internet', 'phone', 'rent'],
        'entertainment': ['movie', 'movies', 'netflix', 'spotify', 'game', 'concert', 'show', 'party'],
        'health': ['health', 'medical', 'medicine', 'doctor', 'pharmacy', 'hospital', 'gym'],
        'education': ['book', 'books', 'course', 'tuition', 'school', 'training'],
        'travel': ['travel', 'trip', 'vacation', 'hotel', 'flight', 'airbnb'],
    }
    
    for category, keywords in category_patterns.items():
        for keyword in keywords:
            if keyword in text_lower:
                return category
    
    return 'other'


def extract_date(text: str) -> str:
    """Extract date from text."""
    text_lower = text.lower()
    
    for pattern, date_func in DATE_PATTERNS:
        match = re.search(pattern, text_lower)
        if match:
            try:
                return date_func(match)
            except:
                continue
    
    return datetime.now().strftime('%Y-%m-%d')


def extract_description(text: str, category: str) -> str:
    """Extract description from text by removing known patterns."""
    text_lower = text.lower()
    
    for pattern in AMOUNT_PATTERNS:
        text_lower = re.sub(pattern, '', text_lower)
    
    for pattern, _ in DATE_PATTERNS:
        text_lower = re.sub(pattern, '', text_lower)
    
    for keywords in CATEGORY_KEYWORDS.values():
        for keyword in keywords:
            text_lower = text_lower.replace(keyword, '')
    
    text_lower = re.sub(r'[^\w\s]', ' ', text_lower)
    text_lower = re.sub(r'\s+', ' ', text_lower).strip()
    
    if not text_lower or len(text_lower) < 2:
        return f"{category} expense"
    
    return text_lower.title()


def parse_expense_input(text: str) -> Dict:
    """Parse natural language input to extract expense details."""
    return {
        'amount': extract_amount(text),
        'category': extract_category(text),
        'date': extract_date(text),
        'description': extract_description(text, extract_category(text))
    }


def detect_intent(text: str) -> Tuple[str, Dict]:
    """Detect user intent from text."""
    text_lower = text.lower()
    
    add_patterns = [
        r'spent', r'paid', r'bought', r'purchased', r'spent', 
        r'add.*expense', r'new expense', r'log.*expense',
        r'cost', r'price', r'charged'
    ]
    
    for pattern in add_patterns:
        if re.search(pattern, text_lower):
            if 'how much' in text_lower or 'price of' in text_lower or 'cost of' in text_lower:
                continue
            return ('add_expense', parse_expense_input(text))
    
    view_patterns = [
        r'show', r'see', r'view', r'list', r'display', r'get',
        r'what.*spent', r'how much.*spent', r'my expenses'
    ]
    
    for pattern in view_patterns:
        if re.search(pattern, text_lower):
            if 'total' in text_lower or 'sum' in text_lower or 'how much' in text_lower:
                return ('get_total', {'filter': extract_date_filter(text)})
            return ('view_expenses', {'filter': extract_date_filter(text)})
    
    update_patterns = [r'update', r'change', r'modify', r'edit']
    for pattern in update_patterns:
        if re.search(pattern, text_lower):
            return ('update_expense', parse_expense_input(text))
    
    delete_patterns = [r'delete', r'remove', r'cancel']
    for pattern in delete_patterns:
        if re.search(pattern, text_lower):
            return ('delete_expense', {'description': extract_description(text, 'other')})
    
    analysis_patterns = [
        r'analyze', r'insight', r'analysis', r'pattern', r'trend',
        r'breakdown', r'category.*spending', r'spending.*category'
    ]
    
    for pattern in analysis_patterns:
        if re.search(pattern, text_lower):
            return ('get_insights', {'filter': extract_date_filter(text)})
    
    if 'help' in text_lower or 'what can you do' in text_lower:
        return ('help', {})
    
    if extract_amount(text):
        return ('add_expense', parse_expense_input(text))
    
    return ('help', {})


def extract_date_filter(text: str) -> Dict:
    """Extract date filter from text."""
    text_lower = text.lower()
    
    if 'today' in text_lower:
        return {'type': 'today'}
    elif 'yesterday' in text_lower:
        return {'type': 'yesterday'}
    elif 'this week' in text_lower:
        return {'type': 'this_week'}
    elif 'last week' in text_lower:
        return {'type': 'last_week'}
    elif 'this month' in text_lower:
        return {'type': 'this_month'}
    elif 'last month' in text_lower:
        return {'type': 'last_month'}
    elif 'this year' in text_lower:
        return {'type': 'this_year'}
    else:
        months = ['january', 'february', 'march', 'april', 'may', 'june',
                  'july', 'august', 'september', 'october', 'november', 'december']
        for i, month in enumerate(months, 1):
            if month in text_lower:
                return {'type': 'month', 'year': datetime.now().year, 'month': i}
    
    return {'type': 'all'}


def get_date_range_from_filter(filter_dict: Dict) -> Tuple[str, str]:
    """Convert date filter to start and end dates."""
    now = datetime.now()
    
    filter_type = filter_dict.get('type', 'all')
    
    if filter_type == 'today':
        start = end = now.strftime('%Y-%m-%d')
    elif filter_type == 'yesterday':
        yesterday = now - timedelta(days=1)
        start = end = yesterday.strftime('%Y-%m-%d')
    elif filter_type == 'this_week':
        start = (now - timedelta(days=now.weekday())).strftime('%Y-%m-%d')
        end = now.strftime('%Y-%m-%d')
    elif filter_type == 'last_week':
        start = (now - timedelta(days=now.weekday() + 7)).strftime('%Y-%m-%d')
        end = (now - timedelta(days=now.weekday() + 1)).strftime('%Y-%m-%d')
    elif filter_type == 'this_month':
        start = now.strftime('%Y-%m-01')
        end = now.strftime('%Y-%m-%d')
    elif filter_type == 'last_month':
        first_day_this_month = now.replace(day=1)
        last_day_last_month = first_day_this_month - timedelta(days=1)
        start = last_day_last_month.strftime('%Y-%m-01')
        end = last_day_last_month.strftime('%Y-%m-%d')
    elif filter_type == 'this_year':
        start = now.strftime('%Y-01-01')
        end = now.strftime('%Y-%m-%d')
    elif filter_type == 'month':
        year = filter_dict.get('year', now.year)
        month = filter_dict.get('month', now.month)
        start = datetime(year, month, 1).strftime('%Y-%m-%d')
        if month == 12:
            end = datetime(year, month + 1, 1).strftime('%Y-%m-%d')
        else:
            end = datetime(year, month + 1, 1).strftime('%Y-%m-%d')
    else:
        start = end = None
    
    return start, end

