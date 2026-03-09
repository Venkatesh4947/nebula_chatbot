require('dotenv').config();

const express = require('express');
const path = require('path');
const initSqlJs = require('sql.js');
const fs = require('fs');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(express.json());

// Serve static files with explicit path
app.use('/static', express.static(path.join(__dirname, 'static')));

// Session storage (in-memory for demo, use Redis in production)
const sessions = {};

// Generate session token
function generateSessionToken() {
  return crypto.randomBytes(32).toString('hex');
}

// Simple hash function (use bcrypt in production)
function hashPassword(password) {
  return crypto.createHash('sha256').update(password).digest('hex');
}

// Database setup
let db;
const dbPath = path.join(__dirname, 'data', 'expenses.db');

async function initDb() {
  const SQL = await initSqlJs();
  
  if (fs.existsSync(dbPath)) {
    const buffer = fs.readFileSync(dbPath);
    db = new SQL.Database(buffer);
  } else {
    db = new SQL.Database();
  }
  
  // Create expenses table (with user_id for multi-user support)
  db.run(`
    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      amount REAL NOT NULL,
      category TEXT NOT NULL,
      description TEXT,
      date TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);
  
  // Check if user_id column exists, if not add it
  try {
    db.exec("SELECT user_id FROM expenses LIMIT 1");
  } catch (e) {
    // Column doesn't exist, try to add it or recreate table
    try {
      db.run("ALTER TABLE expenses ADD COLUMN user_id INTEGER NOT NULL DEFAULT 1");
    } catch (e2) {
      // If ALTER fails, drop and recreate
      db.run("DROP TABLE IF EXISTS expenses");
      db.run(`
        CREATE TABLE expenses (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          amount REAL NOT NULL,
          category TEXT NOT NULL,
          description TEXT,
          date TEXT NOT NULL,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        )
      `);
    }
  }
  
  // Create users table
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);
  
  saveDb();
}

function saveDb() {
  const data = db.export();
  const buffer = Buffer.from(data);
  fs.writeFileSync(dbPath, buffer);
}

// Session middleware
function requireAuth(req, res, next) {
  const token = req.headers.authorization?.replace('Bearer ', '');
  
  if (!token || !sessions[token]) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  
  req.userId = sessions[token].userId;
  req.username = sessions[token].username;
  next();
}

function getToday() {
  return new Date().toISOString().split('T')[0];
}

function getMonthRange() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return {
    start: `${year}-${month}-01`,
    end: getToday()
  };
}

const CATEGORY_KEYWORDS = {
  food: ['food', 'meal', 'lunch', 'dinner', 'breakfast', 'grocery', 'groceries', 'restaurant', 'cafe', 'coffee', 'eat', 'pizza', 'burger'],
  transport: ['transport', 'taxi', 'uber', 'bus', 'metro', 'train', 'fuel', 'gas', 'petrol', 'car', 'bike'],
  shopping: ['shopping', 'clothes', 'clothing', 'amazon', 'store', 'mall', 'shoes', 'dress'],
  bills: ['bill', 'bills', 'utility', 'electricity', 'water', 'internet', 'phone', 'rent'],
  entertainment: ['movie', 'movies', 'netflix', 'spotify', 'game', 'concert', 'show', 'party'],
  health: ['health', 'medical', 'medicine', 'doctor', 'pharmacy', 'hospital', 'gym'],
  education: ['book', 'books', 'course', 'tuition', 'school', 'training'],
  travel: ['travel', 'trip', 'vacation', 'hotel', 'flight', 'airbnb'],
  other: ['other', 'miscellaneous', 'misc', 'stuff']
};

function extractAmount(text) {
  const patterns = [
    /\$\s*(\d+(?:\.\d{2})?)/,
    /(\d+(?:\.\d{2})?)\s*(?:dollars?|usd)/i,
    /(?:spent|paid|bought)\s*\$?\s*(\d+(?:\.\d{2})?)/i,
    /(?:₹|rs|inr)\s*(\d+(?:\.\d{2})?)/i
  ];
  
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      const amount = parseFloat(match[1]);
      if (amount > 0) return amount;
    }
  }
  return null;
}

function extractCategory(text) {
  const textLower = text.toLowerCase();
  
  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    for (const keyword of keywords) {
      if (textLower.includes(keyword)) {
        return category;
      }
    }
  }
  return 'other';
}

function extractDate(text) {
  const textLower = text.toLowerCase();
  const today = getToday();
  
  if (textLower.includes('yesterday')) {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    return yesterday.toISOString().split('T')[0];
  }
  if (textLower.includes('today')) {
    return today;
  }
  
  const dateMatch = text.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (dateMatch) {
    return `${dateMatch[1]}-${dateMatch[2].padStart(2, '0')}-${dateMatch[3].padStart(2, '0')}`;
  }
  
  return today;
}

function extractDescription(text, category) {
  let desc = text.toLowerCase();
  
  desc = desc.replace(/\$\s*\d+(?:\.\d{2})?/g, '');
  desc = desc.replace(/\d+(?:\.\d{2})?\s*(?:dollars?|usd)/gi, '');
  desc = desc.replace(/(?:spent|paid|bought|on|for|at)\s*\$?\s*\d+(?:\.\d{2})?/gi, '');
  
  const allKeywords = Object.values(CATEGORY_KEYWORDS).flat();
  for (const keyword of allKeywords) {
    desc = desc.replace(new RegExp(keyword, 'gi'), '');
  }
  
  desc = desc.replace(/[^\w\s]/g, ' ').replace(/\s+/g, ' ').trim();
  
  if (!desc || desc.length < 2) {
    return `${category} expense`;
  }
  
  return desc.replace(/\w\S*/g, txt => txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase());
}

function detectIntent(text) {
  const textLower = text.toLowerCase();
  
  const addPatterns = /spent|paid|bought|purchased|add.*expense|new expense|log.*expense|cost|price|charged/i;
  const viewPatterns = /show|see|view|list|display|what.*spent|how much.*spent|my expenses/i;
  const updatePatterns = /update|change|modify|edit/i;
  const deletePatterns = /delete|remove|cancel/i;
  const analysisPatterns = /analyze|insight|analysis|pattern|trend|breakdown/i;
  
  if (addPatterns.test(textLower) && !textLower.includes('how much')) {
    return { intent: 'add_expense', params: parseExpenseInput(text) };
  }
  if (viewPatterns.test(textLower)) {
    if (textLower.includes('total') || textLower.includes('sum') || textLower.includes('how much')) {
      return { intent: 'get_total', params: { filter: getDateFilter(text) } };
    }
    return { intent: 'view_expenses', params: { filter: getDateFilter(text) } };
  }
  if (updatePatterns.test(textLower)) {
    return { intent: 'update_expense', params: parseExpenseInput(text) };
  }
  if (deletePatterns.test(textLower)) {
    return { intent: 'delete_expense', params: { description: extractDescription(text, 'other') } };
  }
  if (analysisPatterns.test(textLower)) {
    return { intent: 'get_insights', params: { filter: getDateFilter(text) } };
  }
  if (textLower.includes('help') || textLower.includes('what can you do')) {
    return { intent: 'help', params: {} };
  }
  
  if (extractAmount(text)) {
    return { intent: 'add_expense', params: parseExpenseInput(text) };
  }
  
  return { intent: 'help', params: {} };
}

function parseExpenseInput(text) {
  return {
    amount: extractAmount(text),
    category: extractCategory(text),
    date: extractDate(text),
    description: extractDescription(text, extractCategory(text))
  };
}

function getDateFilter(text) {
  const textLower = text.toLowerCase();
  
  if (textLower.includes('today')) return { type: 'today' };
  if (textLower.includes('yesterday')) return { type: 'yesterday' };
  if (textLower.includes('this week')) return { type: 'this_week' };
  if (textLower.includes('last week')) return { type: 'last_week' };
  if (textLower.includes('this month')) return { type: 'this_month' };
  if (textLower.includes('last month')) return { type: 'last_month' };
  if (textLower.includes('this year')) return { type: 'this_year' };
  
  return { type: 'all' };
}

function getDateRangeFromFilter(filter) {
  const now = new Date();
  let start, end;
  
  switch (filter.type) {
    case 'today':
      start = end = getToday();
      break;
    case 'yesterday':
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      start = end = yesterday.toISOString().split('T')[0];
      break;
    case 'this_week':
      const dayOfWeek = now.getDay();
      start = new Date(now);
      start.setDate(now.getDate() - dayOfWeek);
      start = start.toISOString().split('T')[0];
      end = getToday();
      break;
    case 'this_month':
      start = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
      end = getToday();
      break;
    default:
      start = end = null;
  }
  
  return { start, end };
}

function generateResponse(intent, params, userId) {
  let response = '';
  let metadata = { type: intent };
  
  switch (intent) {
    case 'add_expense': {
      const { amount, category, description, date } = params;
      
      if (!amount) {
        return { response: "I couldn't find an amount in your message. Could you please specify how much you spent?", metadata };
      }
      
      db.run('INSERT INTO expenses (user_id, amount, category, description, date) VALUES (?, ?, ?, ?, ?)', [userId, amount, category, description, date]);
      
      const result = db.exec('SELECT last_insert_rowid() as id');
      const expenseId = result[0]?.values[0][0] || 0;
      saveDb();
      
      response = `✅ I've added your expense:\n\n💰 Amount: $${amount.toFixed(2)}\n📁 Category: ${category.charAt(0).toUpperCase() + category.slice(1)}\n📝 Description: ${description}\n📅 Date: ${date}`;
      metadata.expense_id = expenseId;
      break;
    }
    
    case 'view_expenses': {
      const { start, end } = getDateRangeFromFilter(params.filter);
      let expenses;
      
      if (start && end) {
        const result = db.exec('SELECT * FROM expenses WHERE user_id = ? AND date BETWEEN ? AND ? ORDER BY date DESC', [userId, start, end]);
        expenses = result.length ? result[0].values.map(row => ({
          id: row[0], amount: row[2], category: row[3], description: row[4], date: row[5], created_at: row[6], updated_at: row[7]
        })) : [];
      } else {
        const result = db.exec('SELECT * FROM expenses WHERE user_id = ? ORDER BY date DESC', [userId]);
        expenses = result.length ? result[0].values.map(row => ({
          id: row[0], amount: row[2], category: row[3], description: row[4], date: row[5], created_at: row[6], updated_at: row[7]
        })) : [];
      }
      
      if (!expenses.length) {
        return { response: "You don't have any expenses recorded yet. Start by telling me what you spent!", metadata: { type: 'no_expenses' } };
      }
      
      const total = expenses.reduce((sum, e) => sum + e.amount, 0);
      response = `📊 Here are your expenses (Total: $${total.toFixed(2)}):\n\n`;
      
      expenses.slice(0, 10).forEach((expense, i) => {
        response += `${i + 1}. ${expense.description} - $${expense.amount.toFixed(2)}\n`;
        response += `   📁 ${expense.category.charAt(0).toUpperCase() + expense.category.slice(1)} | 📅 ${expense.date}\n\n`;
      });
      
      if (expenses.length > 10) {
        response += `...and ${expenses.length - 10} more expenses`;
      }
      
      metadata.expenses = expenses;
      break;
    }
    
    case 'get_total': {
      const { start, end } = getDateRangeFromFilter(params.filter);
      let total = 0;
      
      if (start && end) {
        const result = db.exec('SELECT SUM(amount) as total FROM expenses WHERE user_id = ? AND date BETWEEN ? AND ?', [userId, start, end]);
        total = result.length && result[0].values[0][0] ? result[0].values[0][0] : 0;
      } else {
        const result = db.exec('SELECT SUM(amount) as total FROM expenses WHERE user_id = ?', [userId]);
        total = result.length && result[0].values[0][0] ? result[0].values[0][0] : 0;
      }
      
      const periodNames = {
        today: 'today',
        yesterday: 'yesterday',
        this_week: 'this week',
        this_month: 'this month',
        last_month: 'last month',
        this_year: 'this year'
      };
      
      const periodName = periodNames[params.filter.type] || 'all time';
      response = `💵 Your total spending ${periodName}: $${total.toFixed(2)}`;
      metadata.amount = total;
      break;
    }
    
    case 'get_insights': {
      const { start, end } = getDateRangeFromFilter(params.filter);
      let categoryTotals, total = 0, expenses = [];
      
      if (start && end) {
        const catResult = db.exec('SELECT category, SUM(amount) as total FROM expenses WHERE user_id = ? AND date BETWEEN ? AND ? GROUP BY category ORDER BY total DESC', [userId, start, end]);
        categoryTotals = catResult.length ? catResult[0].values.map(row => ({ category: row[0], total: row[1] })) : [];
        
        const totalResult = db.exec('SELECT SUM(amount) as total FROM expenses WHERE user_id = ? AND date BETWEEN ? AND ?', [userId, start, end]);
        total = totalResult.length && totalResult[0].values[0][0] ? totalResult[0].values[0][0] : 0;
        
        const expResult = db.exec('SELECT * FROM expenses WHERE user_id = ? AND date BETWEEN ? AND ?', [userId, start, end]);
        expenses = expResult.length ? expResult[0].values.map(row => ({
          id: row[0], amount: row[2], category: row[3], description: row[4], date: row[5], created_at: row[6], updated_at: row[7]
        })) : [];
      } else {
        const catResult = db.exec('SELECT category, SUM(amount) as total FROM expenses WHERE user_id = ? GROUP BY category ORDER BY total DESC', [userId]);
        categoryTotals = catResult.length ? catResult[0].values.map(row => ({ category: row[0], total: row[1] })) : [];
        
        const totalResult = db.exec('SELECT SUM(amount) as total FROM expenses WHERE user_id = ?', [userId]);
        total = totalResult.length && totalResult[0].values[0][0] ? totalResult[0].values[0][0] : 0;
        
        const expResult = db.exec('SELECT * FROM expenses WHERE user_id = ?', [userId]);
        expenses = expResult.length ? expResult[0].values.map(row => ({
          id: row[0], amount: row[2], category: row[3], description: row[4], date: row[5], created_at: row[6], updated_at: row[7]
        })) : [];
      }
      
      if (!expenses.length) {
        return { response: "I don't have enough data to generate insights yet. Start tracking your expenses!", metadata };
      }
      
      const periodNames = { today: 'today', this_week: 'this week', this_month: 'this month', this_year: 'this year' };
      const period = params.filter.type !== 'all' ? `for ${periodNames[params.filter.type] || 'selected period'}` : 'all time';
      
      response = `📈 Financial Insights ${period}:\n\n💰 Total Spending: $${total.toFixed(2)}\n\n📊 Spending by Category:\n`;
      
      categoryTotals.forEach(cat => {
        const percentage = ((cat.total / total) * 100).toFixed(1);
        response += `  ${cat.category.charAt(0).toUpperCase() + cat.category.slice(1)}: $${cat.total.toFixed(2)} (${percentage}%)\n`;
      });
      
      if (expenses.length > 0) {
        const avgExpense = total / expenses.length;
        response += `\n📊 Average expense: $${avgExpense.toFixed(2)}\n`;
        
        if (categoryTotals.length > 0) {
          response += `💡 You spend the most on ${categoryTotals[0].category.charAt(0).toUpperCase() + categoryTotals[0].category.slice(1)} ($${categoryTotals[0].total.toFixed(2)})\n`;
        }
      }
      
      response += '\n💡 Tips:\n';
      if (categoryTotals.length > 0 && categoryTotals[0].total > total * 0.4) {
        response += `- Your ${categoryTotals[0].category} expenses are quite high. Consider reducing them.\n`;
      }
      if (total > 1000) {
        response += '- Consider setting a monthly budget to control spending.\n';
      }
      response += '- Review your expenses weekly to stay on track!';
      
      metadata.category_totals = categoryTotals;
      metadata.total = total;
      break;
    }
    
    case 'delete_expense': {
      const { description } = params;
      
      const result = db.exec('SELECT * FROM expenses WHERE user_id = ? ORDER BY date DESC', [userId]);
      const expenses = result.length ? result[0].values.map(row => ({
        id: row[0], amount: row[2], category: row[3], description: row[4], date: row[5]
      })) : [];
      
      let targetExpense = null;
      for (const exp of expenses) {
        if (description && exp.description.toLowerCase().includes(description.toLowerCase())) {
          targetExpense = exp;
          break;
        }
      }
      
      if (!targetExpense) {
        return { response: "I couldn't find which expense to delete. Could you be more specific?", metadata };
      }
      
      db.run('DELETE FROM expenses WHERE id = ?', [targetExpense.id]);
      saveDb();
      
      response = `🗑️ I've deleted the expense: ${targetExpense.description} ($${targetExpense.amount.toFixed(2)})`;
      break;
    }
    
    case 'help':
      response = `🤖 I'm your AI Finance Assistant! Here's what I can do:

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

Just chat with me naturally!`;
      break;
    
    default:
      response = `I'm not sure I understood that. Here are some things I can help with:

• Add expenses: "Spent $50 on food"
• View expenses: "Show my expenses"
• Get totals: "How much did I spend?"
• Get insights: "Analyze my spending"

Or type "help" to see all commands!`;
  }
  
  return { response, metadata };
}

// Routes
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'templates', 'index.html'));
});

app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, 'templates', 'login.html'));
});

// Auth routes
app.post('/api/auth/register', (req, res) => {
  const { username, email, password } = req.body;
  
  if (!username || !email || !password) {
    return res.status(400).json({ error: 'All fields are required' });
  }
  
  // Check if user exists
  const existingUser = db.exec('SELECT id FROM users WHERE username = ? OR email = ?', [username, email]);
  if (existingUser.length && existingUser[0].values.length > 0) {
    return res.status(400).json({ error: 'Username or email already exists' });
  }
  
  const passwordHash = hashPassword(password);
  
  db.run('INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)', [username, email, passwordHash]);
  
  const result = db.exec('SELECT last_insert_rowid() as id');
  const userId = result[0]?.values[0][0] || 0;
  saveDb();
  
  // Create session
  const token = generateSessionToken();
  sessions[token] = { userId, username };
  
  res.json({ 
    message: 'Registration successful',
    token,
    user: { id: userId, username, email }
  });
});

app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body;
  
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }
  
  const passwordHash = hashPassword(password);
  
  const result = db.exec('SELECT id, username, email FROM users WHERE username = ? AND password_hash = ?', [username, passwordHash]);
  
  if (!result.length || !result[0].values.length) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  
  const user = {
    id: result[0].values[0][0],
    username: result[0].values[0][1],
    email: result[0].values[0][2]
  };
  
  // Create session
  const token = generateSessionToken();
  sessions[token] = { userId: user.id, username: user.username };
  
  res.json({ 
    message: 'Login successful',
    token,
    user
  });
});

app.post('/api/auth/logout', (req, res) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  
  if (token && sessions[token]) {
    delete sessions[token];
  }
  
  res.json({ message: 'Logged out successfully' });
});

app.get('/api/auth/me', (req, res) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  
  if (!token || !sessions[token]) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  
  res.json({
    user: {
      username: sessions[token].username
    }
  });
});

// Protected routes
app.get('/api/expenses', requireAuth, (req, res) => {
  const result = db.exec('SELECT * FROM expenses WHERE user_id = ? ORDER BY date DESC', [req.userId]);
  const expenses = result.length ? result[0].values.map(row => ({
    id: row[0], amount: row[2], category: row[3], description: row[4], date: row[5], created_at: row[6], updated_at: row[7]
  })) : [];
  res.json(expenses);
});

app.post('/api/expenses', requireAuth, (req, res) => {
  const { amount, category, description, date } = req.body;
  db.run('INSERT INTO expenses (user_id, amount, category, description, date) VALUES (?, ?, ?, ?, ?)', [req.userId, amount, category || 'other', description || '', date || getToday()]);
  const result = db.exec('SELECT last_insert_rowid() as id');
  const id = result[0]?.values[0][0] || 0;
  saveDb();
  res.json({ id, message: 'Expense added successfully' });
});

app.get('/api/expenses/:id', requireAuth, (req, res) => {
  const result = db.exec('SELECT * FROM expenses WHERE id = ? AND user_id = ?', [parseInt(req.params.id), req.userId]);
  if (result.length && result[0].values.length) {
    const row = result[0].values[0];
    res.json({ id: row[0], amount: row[2], category: row[3], description: row[4], date: row[5], created_at: row[6], updated_at: row[7] });
  } else {
    res.status(404).json({ error: 'Expense not found' });
  }
});

app.put('/api/expenses/:id', requireAuth, (req, res) => {
  const { amount, category, description, date } = req.body;
  db.run('UPDATE expenses SET amount = ?, category = ?, description = ?, date = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?', [amount, category, description, date, parseInt(req.params.id), req.userId]);
  saveDb();
  res.json({ message: 'Expense updated successfully' });
});

app.delete('/api/expenses/:id', requireAuth, (req, res) => {
  db.run('DELETE FROM expenses WHERE id = ? AND user_id = ?', [parseInt(req.params.id), req.userId]);
  saveDb();
  res.json({ message: 'Expense deleted successfully' });
});

app.post('/api/chat', requireAuth, (req, res) => {
  const { message } = req.body;
  
  if (!message) {
    return res.status(400).json({ error: 'No message provided' });
  }
  
  const { intent, params } = detectIntent(message);
  const { response, metadata } = generateResponse(intent, params, req.userId);
  
  res.json({
    response,
    metadata,
    timestamp: new Date().toISOString()
  });
});

app.get('/api/summary', requireAuth, (req, res) => {
  // Get total spending
  const totalResult = db.exec('SELECT SUM(amount) as total FROM expenses WHERE user_id = ?', [req.userId]);
  const total = totalResult.length && totalResult[0].values[0][0] ? totalResult[0].values[0][0] : 0;
  
  // Get spending by category
  const catResult = db.exec('SELECT category, SUM(amount) as total FROM expenses WHERE user_id = ? GROUP BY category ORDER BY total DESC', [req.userId]);
  const categoryTotals = catResult.length ? catResult[0].values.map(row => ({ category: row[0], total: row[1] })) : [];
  
  // Get monthly trends
  const trendsResult = db.exec("SELECT strftime('%Y-%m', date) as month, SUM(amount) as total FROM expenses WHERE user_id = ? GROUP BY strftime('%Y-%m', date) ORDER BY month DESC LIMIT 6", [req.userId]);
  const trends = trendsResult.length ? trendsResult[0].values.map(row => ({ month: row[0], total: row[1] })).reverse() : [];
  
  // Get this month's total
  const { start, end } = getMonthRange();
  const monthResult = db.exec('SELECT SUM(amount) as total FROM expenses WHERE user_id = ? AND date BETWEEN ? AND ?', [req.userId, start, end]);
  const monthTotal = monthResult.length && monthResult[0].values[0][0] ? monthResult[0].values[0][0] : 0;
  
  // Get today's total
  const today = getToday();
  const todayResult = db.exec('SELECT SUM(amount) as total FROM expenses WHERE user_id = ? AND date = ?', [req.userId, today]);
  const todayTotal = todayResult.length && todayResult[0].values[0][0] ? todayResult[0].values[0][0] : 0;
  
  res.json({
    total,
    by_category: categoryTotals.reduce((acc, cat) => { acc[cat.category] = cat.total; return acc; }, {}),
    trends,
    month_total: monthTotal,
    today_total: todayTotal
  });
});

// Start server
initDb().then(() => {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}).catch(err => {
  console.error('Failed to initialize database:', err);
});
