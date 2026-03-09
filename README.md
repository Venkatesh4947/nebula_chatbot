# Nebula Finance Chatbot

An AI-powered expense tracking web application with an integrated chatbot that helps users manage their finances through natural language conversations.

## Features

- **🤖 AI Chatbot**: Manage expenses through natural language conversations
- **💰 Add Expenses**: Just say "Spent $50 on groceries yesterday"
- **📊 View Expenses**: Ask "Show my expenses" or "What did I spend this month?"
- **📈 Financial Insights**: Get spending analysis and patterns
- **💵 Totals**: Check spending for today, this week, month, or all time
- **✏️ Update/Delete**: Modify or remove expenses through chat

## Installation

1. Navigate to the project directory:
```bash
cd nebula_chatbot
```

2. Create a virtual environment (optional but recommended):
```bash
python -m venv venv
```

3. Activate the virtual environment:
- Windows: `venv\Scripts\activate`
- Mac/Linux: `source venv/bin/activate`

4. Install dependencies:
```bash
pip install -r requirements.txt
```

## Running the Application

Start the Flask development server:
```bash
python app.py
```

The application will be available at: `http://localhost:5000`

## Chatbot Commands

Here are some examples of how to interact with the chatbot:

### Adding Expenses
- "Spent $50 on groceries yesterday"
- "Bought lunch for $15"
- "Paid $30 for gas"
- "Spent $200 on shopping last week"

### Viewing Expenses
- "Show my expenses"
- "What did I spend this month?"
- "List my recent expenses"

### Getting Totals
- "How much did I spend?"
- "Total this month"
- "What's my spending for today?"

### Financial Insights
- "Analyze my spending"
- "Give me financial insights"
- "Show my spending breakdown"

### Update/Delete
- "Change my grocery expense to $60"
- "Delete my food expense"

### Help
- "Help" or "What can you do?"

## Project Structure

```
nebula_chatbot/
├── app.py                 # Flask web application
├── database.py            # SQLite database operations
├── chatbot.py             # AI chatbot logic
├── nlp_processor.py       # Natural language processing
├── requirements.txt       # Python dependencies
├── templates/
│   └── index.html         # Main HTML template
├── static/
│   ├── css/
│   │   └── style.css      # Styles
│   └── js/
│       └── app.js         # Frontend JavaScript
└── data/
    └── expenses.db        # SQLite database (created on first run)
```

## Technology Stack

- **Frontend**: HTML5, CSS3, Vanilla JavaScript
- **Backend**: Python with Flask
- **Database**: SQLite
- **AI/NLP**: Rule-based pattern matching

## Screenshots

The application features:
- Clean, modern dark theme interface
- Chat-based interaction with quick action buttons
- Dashboard with spending statistics
- Category breakdown and monthly trends charts

## License

MIT License

