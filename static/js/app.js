// Nebula Finance Chatbot - Frontend JavaScript

// State
let chatHistory = [];
let currentView = 'chat';
let authToken = localStorage.getItem('nebula_auth_token');
let currentUser = JSON.parse(localStorage.getItem('nebula_user') || 'null');

// DOM Elements
const chatMessages = document.getElementById('chat-messages');
const chatInput = document.getElementById('chat-input');
const sendBtn = document.getElementById('send-btn');
const navItems = document.querySelectorAll('.nav-item');
const views = document.querySelectorAll('.view');

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    // Check authentication
    if (!authToken) {
        window.location.href = '/login';
        return;
    }
    
    // Verify token is still valid
    verifyAuth();
    
    setupEventListeners();
});

async function verifyAuth() {
    try {
        const response = await fetch('/api/auth/me', {
            headers: {
                'Authorization': `Bearer ${authToken}`
            }
        });
        
        if (!response.ok) {
            // Token invalid or expired
            logout();
            return;
        }
        
        const data = await response.json();
        currentUser = data.user;
        
        // Update UI with user info
        updateUserDisplay();
        
        // Load data
        loadDashboardData();
        loadExpenses();
    } catch (error) {
        console.error('Auth verification failed:', error);
        logout();
    }
}

function updateUserDisplay() {
    // Add user info and logout button to sidebar if not exists
    const sidebarFooter = document.querySelector('.sidebar-footer');
    
    // Check if user section already exists
    let userSection = document.querySelector('.user-section');
    
    if (!userSection && currentUser) {
        userSection = document.createElement('div');
        userSection.className = 'user-section';
        userSection.innerHTML = `
            <div class="user-info">
                <div class="user-avatar">${currentUser.username.charAt(0).toUpperCase()}</div>
                <div class="user-details">
                    <span class="user-name">${currentUser.username}</span>
                    <span class="user-email">${currentUser.email || 'User'}</span>
                </div>
            </div>
            <button class="logout-btn" onclick="logout()" title="Logout">
                <span>🚪</span>
            </button>
        `;
        
        // Add styles for user section
        const style = document.createElement('style');
        style.textContent = `
            .user-section {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 16px;
                background: var(--bg-card);
                border-radius: var(--radius-md);
                margin-top: 16px;
            }
            .user-info {
                display: flex;
                align-items: center;
                gap: 12px;
            }
            .user-avatar {
                width: 40px;
                height: 40px;
                background: var(--gradient-primary);
                border-radius: 50%;
                display: flex;
                align-items: center;
                justify-content: center;
                font-weight: 700;
                font-size: 16px;
            }
            .user-details {
                display: flex;
                flex-direction: column;
            }
            .user-name {
                font-weight: 600;
                font-size: 14px;
            }
            .user-email {
                font-size: 12px;
                color: var(--text-muted);
            }
            .logout-btn {
                background: var(--bg-input);
                border: none;
                color: var(--text-secondary);
                width: 36px;
                height: 36px;
                border-radius: var(--radius);
                cursor: pointer;
                transition: all var(--transition);
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 16px;
            }
            .logout-btn:hover {
                background: var(--accent-red);
                color: white;
            }
        `;
        document.head.appendChild(style);
        sidebarFooter.insertAdjacentElement('beforebegin', userSection);
    }
}

function logout() {
    // Clear local storage
    localStorage.removeItem('nebula_auth_token');
    localStorage.removeItem('nebula_user');
    localStorage.removeItem('is_demo');
    
    // Redirect to login
    window.location.href = '/login';
}

function setupEventListeners() {
    // Send message on button click
    sendBtn.addEventListener('click', sendMessage);
    
    // Send message on Enter key
    chatInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            sendMessage();
        }
    });
    
    // Navigation
    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const viewName = item.dataset.view;
            switchView(viewName);
        });
    });
}

// View Management
function switchView(viewName) {
    // Update nav
    navItems.forEach(item => {
        item.classList.remove('active');
        if (item.dataset.view === viewName) {
            item.classList.add('active');
        }
    });
    
    // Update views
    views.forEach(view => {
        view.classList.remove('active');
    });
    document.getElementById(`${viewName}-view`).classList.add('active');
    
    currentView = viewName;
    
    // Load data for the view
    if (viewName === 'dashboard') {
        loadDashboardData();
    } else if (viewName === 'expenses') {
        loadExpenses();
    }
}

// Chat Functions
function getAuthHeaders() {
    const token = localStorage.getItem('nebula_auth_token');
    return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
    };
}

async function sendMessage() {
    const message = chatInput.value.trim();
    if (!message) return;
    
    // Add user message to chat
    addMessage(message, 'user');
    chatInput.value = '';
    
    // Show loading
    const loadingId = addLoadingMessage();
    
    try {
        const response = await fetch('/api/chat', {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify({ message: message })
        });
        
        const data = await response.json();
        
        // Remove loading message
        removeMessage(loadingId);
        
        // Add bot response
        addMessage(data.response, 'bot');
        
        // Update data if expense was added/modified
        if (data.metadata && data.metadata.type) {
            if (['expense_added', 'expense_deleted', 'expense_updated'].includes(data.metadata.type)) {
                loadDashboardData();
                loadExpenses();
            }
        }
        
    } catch (error) {
        console.error('Error:', error);
        removeMessage(loadingId);
        addMessage('Sorry, something went wrong. Please try again.', 'bot');
    }
}

function sendQuickMessage(message) {
    chatInput.value = message;
    sendMessage();
}

function addMessage(content, sender) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${sender}-message`;
    
    const avatar = sender === 'bot' ? '🤖' : '👤';
    const formattedContent = formatMessageContent(content);
    
    messageDiv.innerHTML = `
        <div class="message-avatar">${avatar}</div>
        <div class="message-content">${formattedContent}</div>
    `;
    
    chatMessages.appendChild(messageDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function formatMessageContent(content) {
    // Convert newlines to <br>
    let formatted = content.replace(/\n/g, '<br>');
    
    // Format bullet points
    formatted = formatted.replace(/•/g, '&#8226;');
    
    // Bold text
    formatted = formatted.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    
    return formatted;
}

function addLoadingMessage() {
    const messageDiv = document.createElement('div');
    messageDiv.className = 'message bot-message';
    messageDiv.id = 'loading-message';
    
    messageDiv.innerHTML = `
        <div class="message-avatar">🤖</div>
        <div class="message-content">
            <div class="loading">
                <span></span>
                <span></span>
                <span></span>
            </div>
        </div>
    `;
    
    chatMessages.appendChild(messageDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    
    return 'loading-message';
}

function removeMessage(messageId) {
    const message = document.getElementById(messageId);
    if (message) {
        message.remove();
    }
}

// Dashboard Functions
async function loadDashboardData() {
    try {
        const response = await fetch('/api/summary', {
            headers: getAuthHeaders()
        });
        
        if (response.status === 401) {
            logout();
            return;
        }
        
        const data = await response.json();
        
        // Update totals - use today_total from server
        document.getElementById('total-spending').textContent = formatCurrency(data.total);
        document.getElementById('month-spending').textContent = formatCurrency(data.month_total);
        document.getElementById('today-spending').textContent = formatCurrency(data.today_total);
        
        // Update sidebar
        document.getElementById('today-total').textContent = formatCurrency(data.today_total);
        document.getElementById('month-total').textContent = formatCurrency(data.month_total);
        
        // Render category chart
        renderCategoryChart(data.by_category);
        
        // Render trends chart
        renderTrendsChart(data.trends);
        
        // Get expense count
        const expensesRes = await fetch('/api/expenses', {
            headers: getAuthHeaders()
        });
        const expenses = await expensesRes.json();
        document.getElementById('expense-count').textContent = expenses.length;
        
    } catch (error) {
        console.error('Error loading dashboard:', error);
    }
}

function getMonthlyTotal(data) {
    const now = new Date();
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    
    if (data.trends) {
        const monthData = data.trends.find(t => t.month === currentMonth);
        return monthData ? monthData.total : 0;
    }
    return 0;
}

function getTodayTotal(trends) {
    const now = new Date();
    // For simplicity, we'll show a portion of monthly as today's estimate
    // In a real app, you'd have daily breakdown
    return 0;
}

function formatCurrency(amount) {
    return '$' + (amount || 0).toFixed(2);
}

function renderCategoryChart(categoryData) {
    const container = document.getElementById('category-chart');
    
    if (!categoryData || Object.keys(categoryData).length === 0) {
        container.innerHTML = '<p class="no-data">Add some expenses to see your spending breakdown</p>';
        return;
    }
    
    const total = Object.values(categoryData).reduce((a, b) => a + b, 0);
    const categories = Object.entries(categoryData).sort((a, b) => b[1] - a[1]);
    
    const colors = {
        'food': '#f59e0b',
        'transport': '#3b82f6',
        'shopping': '#ec4899',
        'bills': '#ef4444',
        'entertainment': '#8b5cf6',
        'health': '#10b981',
        'education': '#06b6d4',
        'travel': '#f97316',
        'other': '#64748b'
    };
    
    let html = '';
    categories.forEach(([category, amount]) => {
        const percentage = ((amount / total) * 100).toFixed(1);
        const color = colors[category] || '#64748b';
        
        html += `
            <div class="category-item">
                <div class="category-header">
                    <span class="category-name">${category.charAt(0).toUpperCase() + category.slice(1)}</span>
                    <span class="category-amount">${formatCurrency(amount)} (${percentage}%)</span>
                </div>
                <div class="category-bar">
                    <div class="category-bar-fill" style="width: ${percentage}%; background: ${color};"></div>
                </div>
            </div>
        `;
    });
    
    container.innerHTML = html;
}

function renderTrendsChart(trendsData) {
    const container = document.getElementById('trends-chart');
    
    if (!trendsData || trendsData.length === 0) {
        container.innerHTML = '<p class="no-data">Add expenses to see your spending trends</p>';
        return;
    }
    
    // Sort by month (oldest first)
    const trends = [...trendsData].sort((a, b) => a.month.localeCompare(b.month));
    const maxTotal = Math.max(...trends.map(t => t.total));
    
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    
    let html = '<div class="trends-graph">';
    
    trends.forEach((trend, index) => {
        const height = maxTotal > 0 ? (trend.total / maxTotal) * 100 : 0;
        const month = trend.month.split('-')[1];
        const year = trend.month.split('-')[0];
        const monthName = monthNames[parseInt(month) - 1];
        
        html += `
            <div class="trend-bar-container">
                <div class="trend-bar-wrapper" style="height: 200px;">
                    <div class="trend-bar" style="height: ${height}%;" title="${formatCurrency(trend.total)}">
                        <span class="trend-value">${formatCurrency(trend.total)}</span>
                    </div>
                <div class="trend-label">
                    <span class="trend-month">${monthName}</span>
                    <span class="trend-year">${year}</span>
                </div>
        `;
    });
    
    html += '</div>';
    
    // Add styles dynamically
    let styleEl = document.getElementById('trends-graph-styles');
    if (!styleEl) {
        styleEl = document.createElement('style');
        styleEl.id = 'trends-graph-styles';
        styleEl.textContent = `
            .trends-graph {
                display: flex;
                align-items: flex-end;
                gap: 12px;
                height: 280px;
                padding: 20px 10px 10px 10px;
            }
            .trend-bar-container {
                flex: 1;
                display: flex;
                flex-direction: column;
                align-items: center;
                gap: 8px;
                min-width: 0;
            }
            .trend-bar-wrapper {
                width: 100%;
                display: flex;
                align-items: flex-end;
                justify-content: center;
            }
            .trend-bar {
                width: 70%;
                max-width: 50px;
                background: linear-gradient(180deg, var(--primary) 0%, var(--accent-purple) 100%);
                border-radius: 6px 6px 0 0;
                position: relative;
                min-height: 4px;
                transition: height 0.5s ease;
                cursor: pointer;
            }
            .trend-bar:hover {
                background: linear-gradient(180deg, var(--primary-hover) 0%, var(--primary) 100%);
            }
            .trend-value {
                position: absolute;
                top: -25px;
                left: 50%;
                transform: translateX(-50%);
                font-size: 11px;
                font-weight: 600;
                color: var(--text-primary);
                white-space: nowrap;
                opacity: 0;
                transition: opacity 0.2s;
            }
            .trend-bar:hover .trend-value {
                opacity: 1;
            }
            .trend-label {
                display: flex;
                flex-direction: column;
                align-items: center;
                gap: 2px;
            }
            .trend-month {
                font-size: 12px;
                font-weight: 600;
                color: var(--text-primary);
            }
            .trend-year {
                font-size: 10px;
                color: var(--text-muted);
            }
        `;
        document.head.appendChild(styleEl);
    }
    
    container.innerHTML = html;
}

// Expenses List Functions
async function loadExpenses() {
    try {
        const response = await fetch('/api/expenses', {
            headers: getAuthHeaders()
        });
        
        if (response.status === 401) {
            logout();
            return;
        }
        
        const expenses = await response.json();
        
        const container = document.getElementById('expenses-list');
        
        if (!expenses || expenses.length === 0) {
            container.innerHTML = '<p class="no-data">No expenses recorded yet. Start by adding some expenses through the chat!</p>';
            return;
        }
        
        let html = '';
        
        expenses.forEach(expense => {
            const categoryIcon = getCategoryIcon(expense.category);
            const dateFormatted = formatDate(expense.date);
            
            html += `
                <div class="expense-item">
                    <div class="expense-item-icon">${categoryIcon}</div>
                    <div class="expense-item-details">
                        <div class="expense-item-description">${expense.description}</div>
                        <div class="expense-item-meta">${expense.category.charAt(0).toUpperCase() + expense.category.slice(1)} &bull; ${dateFormatted}</div>
                    </div>
                    <div class="expense-item-amount">${formatCurrency(expense.amount)}</div>
                    <div class="expense-item-actions">
                        <button class="expense-action-btn" onclick="deleteExpense(${expense.id})" title="Delete">🗑️</button>
                    </div>
                </div>
            `;
        });
        
        container.innerHTML = html;
        
    } catch (error) {
        console.error('Error loading expenses:', error);
    }
}

function getCategoryIcon(category) {
    const icons = {
        'food': '🍔',
        'transport': '🚗',
        'shopping': '🛍️',
        'bills': '📄',
        'entertainment': '🎬',
        'health': '💊',
        'education': '📚',
        'travel': '✈️',
        'other': '📦'
    };
    return icons[category] || '📦';
}

function formatDate(dateStr) {
    const date = new Date(dateStr);
    const options = { month: 'short', day: 'numeric', year: 'numeric' };
    return date.toLocaleDateString('en-US', options);
}

async function deleteExpense(id) {
    if (!confirm('Are you sure you want to delete this expense?')) {
        return;
    }
    
    try {
        const response = await fetch(`/api/expenses/${id}`, {
            method: 'DELETE'
        });
        
        if (response.ok) {
            loadExpenses();
            loadDashboardData();
        }
    } catch (error) {
        console.error('Error deleting expense:', error);
    }
}

