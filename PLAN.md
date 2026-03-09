# Expense Tracking Web Application with AI Chatbot

## Project Overview
A web-based expense tracking application with an integrated AI chatbot that helps users manage finances through natural language conversations. The chatbot can perform CRUD operations, analyze spending patterns, and provide personalized financial insights.

## Technology Stack
- **Frontend**: HTML5, CSS3, JavaScript (Vanilla)
- **Backend**: Python with Flask
- **Database**: SQLite
- **AI/NLP**: Rule-based NLP with pattern matching for expense extraction

## Features

### 1. AI Chatbot Capabilities
- **Natural Language Processing**: Extract amount, category, date, description from user messages
- **CRUD Operations**: Add, view, update, delete expenses through conversation
- **Spending Analysis**: Analyze patterns and generate insights
- **Financial Q&A**: Answer questions about expenses and finances
- **Context Memory**: Remember conversation context for follow-up questions

### 2. Expense Management
- Add expenses via chat (e.g., "Spent $50 on groceries yesterday")
- View expense history
- Update existing expenses
- Delete expenses
- Categorize expenses (Food, Transport, Shopping, Bills, Entertainment, Health, Other)

### 3. Financial Insights
- Total spending by category
- Monthly spending trends
- Average daily spending
- Largest expense categories
- Spending comparisons (this month vs last month)

### 4. User Interface
- Clean, modern chat interface
- Message history display
- Quick action buttons
- Expense summary dashboard
- Responsive design

## Project Structure
```
nebula_chatbot/
├── app.py                 # Flask backend
├── database.py            # Database operations
├── chatbot.py             # AI chatbot logic
├── nlp_processor.py      # NLP processing
├── templates/
│   └── index.html         # Main UI
├── static/
│   ├── css/
│   │   └── style.css      # Styles
│   └── js/
│       └── app.js         # Frontend logic
├── data/
│   └── expenses.db        # SQLite database
└── PLAN.md                # This plan
```

## Implementation Steps

### Step 1: Backend Setup
- Create Flask application
- Set up SQLite database with expenses table
- Create API endpoints for CRUD operations

### Step 2: Chatbot Logic
- Build NLP processor for extracting expense details
- Implement intent recognition
- Create response generation
- Add context management

### Step 3: Frontend Development
- Create chat interface
- Build expense dashboard
- Implement message handling
- Add quick action buttons

### Step 4: Integration
- Connect frontend to backend APIs
- Integrate chatbot responses
- Test full workflow

## API Endpoints
- `POST /api/expenses` - Add expense
- `GET /api/expenses` - Get all expenses
- `GET /api/expenses/<id>` - Get specific expense
- `PUT /api/expenses/<id>` - Update expense
- `DELETE /api/expenses/<id>` - Delete expense
- `POST /api/chat` - Send message to chatbot

## Chatbot Commands/Intents
1. **Add Expense**: "spent $50 on food", "bought groceries for $30"
2. **View Expenses**: "show my expenses", "what did I spend"
3. **Update Expense**: "change my food expense to $60"
4. **Delete Expense**: "delete my grocery expense"
5. **Analysis**: "how much did I spend on food", "total this month"
6. **Insights**: "give me financial insights", "analyze my spending"
7. **Help**: "help", "what can you do"

