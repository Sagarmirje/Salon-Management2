// API Configuration
const API_URL = window.location.origin + '/api';

// Admin credentials (in production, this should be handled server-side)
const ADMIN_CREDENTIALS = {
    id: 'admin',
    password: 'admin123',
    name: 'Administrator'
};

// State
let isLoggedIn = false;
let authToken = null;
let queue = [];
let completedToday = [];
let refreshInterval = null;

// Initialize
document.addEventListener('DOMContentLoaded', function() {
    checkLoginStatus();
    setupLoginForm();
});

// Check if admin is already logged in
function checkLoginStatus() {
    const adminSession = sessionStorage.getItem('adminSession');
    if (adminSession) {
        const session = JSON.parse(adminSession);
        if (session.expiry > Date.now()) {
            isLoggedIn = true;
            authToken = session.token;
            showDashboard();
        } else {
            sessionStorage.removeItem('adminSession');
        }
    }
}

// Setup login form
function setupLoginForm() {
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }
}

// Handle login
async function handleLogin(e) {
    e.preventDefault();
    
    const adminId = document.getElementById('adminId').value;
    const adminPassword = document.getElementById('adminPassword').value;
    const loginError = document.getElementById('loginError');
    
    try {
        // Send login request to backend
        const response = await fetch(`${API_URL}/admin/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                username: adminId,
                password: adminPassword
            })
        });
        
        if (response.ok) {
            const data = await response.json();
            
            // Successful login
            isLoggedIn = true;
            authToken = data.token;
            
            // Create session
            const session = {
                adminName: data.admin.name,
                token: data.token,
                expiry: Date.now() + (8 * 60 * 60 * 1000)
            };
            sessionStorage.setItem('adminSession', JSON.stringify(session));
            
            loginError.classList.add('hidden');
            showDashboard();
        } else {
            // Failed login
            loginError.classList.remove('hidden');
            document.getElementById('adminPassword').value = '';
        }
    } catch (error) {
        console.error('Login error:', error);
        loginError.textContent = 'Error connecting to server. Please try again.';
        loginError.classList.remove('hidden');
    }
}

// Show dashboard
function showDashboard() {
    document.getElementById('loginScreen').classList.add('hidden');
    document.getElementById('adminDashboard').classList.remove('hidden');
    
    const session = JSON.parse(sessionStorage.getItem('adminSession'));
    document.getElementById('adminName').textContent = `Welcome, ${session.adminName}`;
    
    loadDashboard();
}

// Load dashboard data
function loadDashboard() {
    // Clear any existing interval to prevent duplicates
    if (refreshInterval) {
        clearInterval(refreshInterval);
    }
    
    // Initial load
    updateAdminQueue();
    
    // Auto-refresh every 3 seconds
    refreshInterval = setInterval(updateAdminQueue, 3000);
}

// Update admin queue display
async function updateAdminQueue() {
    try {
        // Load queue from backend
        const queueResponse = await fetch(`${API_URL}/admin/queue`, {
            headers: {
                'Authorization': `Bearer ${authToken}`
            }
        });
        
        if (queueResponse.ok) {
            queue = await queueResponse.json();
        }
        
        // Load statistics
        const statsResponse = await fetch(`${API_URL}/admin/statistics`, {
            headers: {
                'Authorization': `Bearer ${authToken}`
            }
        });
        
        if (statsResponse.ok) {
            const stats = await statsResponse.json();
            document.getElementById('totalQueue').textContent = stats.totalQueue;
            document.getElementById('inProgressCount').textContent = stats.inProgress;
            document.getElementById('completedCount').textContent = stats.completedToday;
        }
    } catch (error) {
        console.error('Error loading admin queue:', error);
    }
    
    // Display queue items
    const adminQueueDisplay = document.getElementById('adminQueueDisplay');
    const emptyAdminQueue = document.getElementById('emptyAdminQueue');
    
    const activeQueue = queue.filter(item => item.status !== 'completed');
    
    if (activeQueue.length === 0) {
        adminQueueDisplay.innerHTML = '';
        emptyAdminQueue.classList.remove('hidden');
        return;
    }
    
    emptyAdminQueue.classList.add('hidden');
    
    adminQueueDisplay.innerHTML = activeQueue.map((booking, index) => {
        const statusClass = booking.status === 'waiting' ? 'status-waiting' : 
                          booking.status === 'in-progress' ? 'status-in-progress' : 'status-completed';
        const statusText = booking.status === 'waiting' ? 'Waiting' : 
                          booking.status === 'in-progress' ? 'In Progress' : 'Completed';
        
        return `
            <div class="border border-gray-200 rounded-xl p-6 fade-in bg-gray-50">
                <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between space-y-4 lg:space-y-0">
                    <!-- Customer Info -->
                    <div class="flex items-start space-x-4 flex-1">
                        <div class="w-12 h-12 gradient-bg rounded-full flex items-center justify-center flex-shrink-0">
                            <span class="text-xl font-bold text-white">${index + 1}</span>
                        </div>
                        <div class="flex-1">
                            <div class="flex items-center space-x-3 mb-2">
                                <h4 class="text-lg font-bold text-gray-800">${booking.customerName}</h4>
                                <span class="px-3 py-1 rounded-full text-xs font-semibold ${statusClass}">
                                    ${statusText}
                                </span>
                            </div>
                            <p class="text-gray-600 text-sm mb-1">
                                <i class="fas fa-phone mr-2"></i>${booking.customerPhone}
                            </p>
                            <p class="text-gray-600 text-sm mb-2">
                                <i class="fas fa-clock mr-2"></i>
                                ${new Date(booking.appointmentTime).toLocaleString()}
                            </p>
                            <div class="flex flex-wrap gap-2">
                                ${booking.services.map(s => `
                                    <span class="inline-block bg-purple-100 text-purple-700 px-3 py-1 rounded-full text-xs">
                                        <i class="fas ${s.icon} mr-1"></i>${s.name}
                                    </span>
                                `).join('')}
                            </div>
                        </div>
                    </div>
                    
                    <!-- Amount and Actions -->
                    <div class="flex flex-col items-start lg:items-end space-y-3 lg:ml-4">
                        <div class="text-left lg:text-right">
                            <p class="text-sm text-gray-600">Total Amount</p>
                            <p class="text-3xl font-bold text-purple-600">$${booking.totalAmount}</p>
                        </div>
                        
                        <div class="flex space-x-2">
                            ${booking.status === 'waiting' ? `
                                <button onclick="startService(${booking.id})" 
                                    class="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg font-semibold transition flex items-center">
                                    <i class="fas fa-play mr-2"></i>Start
                                </button>
                            ` : ''}
                            
                            ${booking.status === 'in-progress' ? `
                                <button onclick="completeService(${booking.id})" 
                                    class="bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded-lg font-semibold transition flex items-center">
                                    <i class="fas fa-check mr-2"></i>Complete
                                </button>
                            ` : ''}
                            
                            <button onclick="cancelService(${booking.id})" 
                                class="bg-red-600 hover:bg-red-700 text-white px-6 py-2 rounded-lg font-semibold transition flex items-center">
                                <i class="fas fa-times mr-2"></i>Cancel
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

// Start service
async function startService(bookingId) {
    try {
        const response = await fetch(`${API_URL}/admin/bookings/${bookingId}/status`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authToken}`
            },
            body: JSON.stringify({ status: 'in-progress' })
        });
        
        if (response.ok) {
            await updateAdminQueue();
            showNotification('Service started successfully!', 'success');
        } else {
            showNotification('Error starting service', 'error');
        }
    } catch (error) {
        console.error('Error starting service:', error);
        showNotification('Error connecting to server', 'error');
    }
}

// Complete service
async function completeService(bookingId) {
    try {
        const response = await fetch(`${API_URL}/admin/bookings/${bookingId}/status`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authToken}`
            },
            body: JSON.stringify({ status: 'completed' })
        });
        
        if (response.ok) {
            await updateAdminQueue();
            showNotification('Service completed and customer removed from queue!', 'success');
        } else {
            showNotification('Error completing service', 'error');
        }
    } catch (error) {
        console.error('Error completing service:', error);
        showNotification('Error connecting to server', 'error');
    }
}

// Cancel service
async function cancelService(bookingId) {
    if (confirm('Are you sure you want to cancel this booking?')) {
        try {
            const response = await fetch(`${API_URL}/admin/bookings/${bookingId}`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${authToken}`
                }
            });
            
            if (response.ok) {
                await updateAdminQueue();
                showNotification('Booking cancelled successfully!', 'info');
            } else {
                showNotification('Error cancelling booking', 'error');
            }
        } catch (error) {
            console.error('Error cancelling booking:', error);
            showNotification('Error connecting to server', 'error');
        }
    }
}

// Show notification
function showNotification(message, type = 'success') {
    const notification = document.createElement('div');
    const bgColor = type === 'success' ? 'bg-green-500' : 
                    type === 'error' ? 'bg-red-500' : 'bg-blue-500';
    
    notification.className = `fixed top-4 right-4 ${bgColor} text-white px-6 py-4 rounded-lg shadow-lg z-50 fade-in`;
    notification.innerHTML = `
        <div class="flex items-center space-x-3">
            <i class="fas fa-${type === 'success' ? 'check-circle' : 'info-circle'} text-xl"></i>
            <span class="font-semibold">${message}</span>
        </div>
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.remove();
    }, 3000);
}

// Logout
function logout() {
    if (confirm('Are you sure you want to logout?')) {
        // Clear the refresh interval
        if (refreshInterval) {
            clearInterval(refreshInterval);
            refreshInterval = null;
        }
        
        // Clear session and state
        sessionStorage.removeItem('adminSession');
        isLoggedIn = false;
        authToken = null;
        
        // Hide dashboard and show login screen
        document.getElementById('adminDashboard').classList.add('hidden');
        document.getElementById('loginScreen').classList.remove('hidden');
        
        // Clear form
        document.getElementById('adminId').value = '';
        document.getElementById('adminPassword').value = '';
        document.getElementById('loginError').classList.add('hidden');
    }
}