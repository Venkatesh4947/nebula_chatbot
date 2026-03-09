// Nebula Finance Chatbot - Authentication JavaScript

// State
let isLoginMode = true;
let authToken = localStorage.getItem('nebula_auth_token');

// DOM Elements
const authForm = document.getElementById('auth-form');
const authTitle = document.getElementById('auth-title');
const authSubtitle = document.getElementById('auth-subtitle');
const usernameField = document.getElementById('username-field');
const emailField = document.getElementById('email-field');
const emailInput = document.getElementById('email');
const usernameInput = document.getElementById('username');
const passwordInput = document.getElementById('password');
const confirmPasswordLabel = document.getElementById('confirm-password-label');
const confirmPasswordInput = document.getElementById('confirm-password');
const authSubmitBtn = document.getElementById('auth-submit-btn');
const btnText = authSubmitBtn.querySelector('.btn-text');
const btnLoading = authSubmitBtn.querySelector('.btn-loading');
const errorMessage = document.getElementById('error-message');
const authToggleText = document.getElementById('auth-toggle-text');
const authToggleLink = document.getElementById('auth-toggle-link');
const togglePasswordBtn = document.getElementById('toggle-password');
const demoBtn = document.getElementById('demo-btn');

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    // Check if already logged in
    if (authToken) {
        checkAuthAndRedirect();
    }
    
    setupEventListeners();
});

function setupEventListeners() {
    // Form submission
    authForm.addEventListener('submit', handleAuthSubmit);
    
    // Toggle between login and register
    authToggleLink.addEventListener('click', (e) => {
        e.preventDefault();
        toggleAuthMode();
    });
    
    // Toggle password visibility
    togglePasswordBtn.addEventListener('click', () => {
        const type = passwordInput.type === 'password' ? 'text' : 'password';
        passwordInput.type = type;
        togglePasswordBtn.querySelector('.eye-icon').textContent = type === 'password' ? '👁️' : '🙈';
    });
    
    // Demo mode button
    demoBtn.addEventListener('click', handleDemoMode);
}

function toggleAuthMode() {
    isLoginMode = !isLoginMode;
    
    if (isLoginMode) {
        // Switch to login mode
        authTitle.textContent = 'Welcome Back';
        authSubtitle.textContent = 'Sign in to manage your finances';
        usernameField.style.display = 'block';
        emailField.style.display = 'none';
        usernameInput.required = true;
        emailInput.required = false;
        confirmPasswordLabel.style.display = 'none';
        confirmPasswordInput.style.display = 'none';
        confirmPasswordInput.required = false;
        authSubmitBtn.querySelector('.btn-text').textContent = 'Sign In';
        authToggleText.innerHTML = `Don't have an account? <a href="#" id="auth-toggle-link">Sign up</a>`;
    } else {
        // Switch to register mode
        authTitle.textContent = 'Create Account';
        authSubtitle.textContent = 'Start tracking your finances today';
        usernameField.style.display = 'block';
        emailField.style.display = 'block';
        usernameInput.required = true;
        emailInput.required = true;
        confirmPasswordLabel.style.display = 'block';
        confirmPasswordInput.style.display = 'block';
        confirmPasswordInput.required = true;
        authSubmitBtn.querySelector('.btn-text').textContent = 'Create Account';
        authToggleText.innerHTML = `Already have an account? <a href="#" id="auth-toggle-link">Sign in</a>`;
    }
    
    // Re-attach event listener to new link
    document.getElementById('auth-toggle-link').addEventListener('click', (e) => {
        e.preventDefault();
        toggleAuthMode();
    });
    
    // Clear form and errors
    authForm.reset();
    hideError();
}

async function handleAuthSubmit(e) {
    e.preventDefault();
    
    const username = usernameInput.value.trim();
    const password = passwordInput.value;
    
    if (isLoginMode) {
        await handleLogin(username, password);
    } else {
        const email = emailInput.value.trim();
        const confirmPassword = confirmPasswordInput.value;
        
        if (!username || username.length === 0) {
            showError('Username is required');
            return;
        }
        
        if (username.includes(' ')) {
            showError('Username cannot contain spaces');
            return;
        }
        
        if (!email || email.length === 0) {
            showError('Email is required');
            return;
        }
        
        if (email.includes(' ')) {
            showError('Email cannot contain spaces');
            return;
        }
        
        if (password !== confirmPassword) {
            showError('Passwords do not match');
            return;
        }
        
        if (password.length < 6) {
            showError('Password must be at least 6 characters');
            return;
        }
        
        await handleRegister(username, email, password);
    }
}

async function handleLogin(username, password) {
    setLoading(true);
    hideError();
    
    try {
        const response = await fetch('/api/auth/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ username, password })
        });
        
        const data = await response.json();
        
        if (!response.ok) {
            throw new Error(data.error || 'Login failed');
        }
        
        // Store token and user info
        localStorage.setItem('nebula_auth_token', data.token);
        localStorage.setItem('nebula_user', JSON.stringify(data.user));
        
        // Redirect to main app
        window.location.href = '/';
        
    } catch (error) {
        showError(error.message);
    } finally {
        setLoading(false);
    }
}

async function handleRegister(username, email, password) {
    setLoading(true);
    hideError();
    
    try {
        const response = await fetch('/api/auth/register', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ username, email, password })
        });
        
        const data = await response.json();
        
        if (!response.ok) {
            throw new Error(data.error || 'Registration failed');
        }
        
        // Store token and user info
        localStorage.setItem('nebula_auth_token', data.token);
        localStorage.setItem('nebula_user', JSON.stringify(data.user));
        
        // Redirect to main app
        window.location.href = '/';
        
    } catch (error) {
        showError(error.message);
    } finally {
        setLoading(false);
    }
}

async function handleDemoMode() {
    setLoading(true, demoBtn);
    hideError();
    
    try {
        // Create a demo account
        const demoUsername = 'demo_' + Math.random().toString(36).substr(2, 8);
        const demoEmail = demoUsername + '@demo.com';
        const demoPassword = 'demo123';
        
        const response = await fetch('/api/auth/register', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ 
                username: demoUsername, 
                email: demoEmail, 
                password: demoPassword 
            })
        });
        
        const data = await response.json();
        
        if (!response.ok) {
            // If demo user already exists, try to login
            if (data.error && data.error.includes('exists')) {
                await handleLogin(demoUsername, demoPassword);
                return;
            }
            throw new Error(data.error || 'Demo mode failed');
        }
        
        // Store token and user info
        localStorage.setItem('nebula_auth_token', data.token);
        localStorage.setItem('nebula_user', JSON.stringify(data.user));
        localStorage.setItem('is_demo', 'true');
        
        // Redirect to main app
        window.location.href = '/';
        
    } catch (error) {
        showError(error.message);
    } finally {
        setLoading(false, demoBtn);
    }
}

async function checkAuthAndRedirect() {
    try {
        const response = await fetch('/api/auth/me', {
            headers: {
                'Authorization': `Bearer ${authToken}`
            }
        });
        
        if (response.ok) {
            // Already logged in, redirect to main app
            window.location.href = '/';
        } else {
            // Token expired or invalid
            localStorage.removeItem('nebula_auth_token');
            localStorage.removeItem('nebula_user');
        }
    } catch (error) {
        console.error('Auth check failed:', error);
        localStorage.removeItem('nebula_auth_token');
        localStorage.removeItem('nebula_user');
    }
}

function showError(message) {
    errorMessage.textContent = message;
    errorMessage.style.display = 'block';
    
    // Add shake animation
    authForm.classList.add('shake');
    setTimeout(() => authForm.classList.remove('shake'), 500);
}

function hideError() {
    errorMessage.style.display = 'none';
}

function setLoading(isLoading, button = authSubmitBtn) {
    const text = button.querySelector('.btn-text');
    const loading = button.querySelector('.btn-loading');
    
    if (isLoading) {
        text.style.display = 'none';
        loading.style.display = 'inline-flex';
        button.disabled = true;
        button.classList.add('loading');
    } else {
        text.style.display = 'inline';
        loading.style.display = 'none';
        button.disabled = false;
        button.classList.remove('loading');
    }
}

