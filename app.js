// API Configuration
const API_URL = window.location.origin + '/api';

// Services Data
let services = [];

// State Management
let selectedServices = [];
let queue = [];

// Initialize the application
document.addEventListener('DOMContentLoaded', async function() {
    await loadServices();
    renderServices();
    updateQueue();
    setMinDateTime();
    
    // Set up auto-refresh for queue
    setInterval(updateQueue, 3000);
});

// Load services from backend
async function loadServices() {
    try {
        const response = await fetch(`${API_URL}/services`);
        if (response.ok) {
            services = await response.json();
        }
    } catch (error) {
        console.error('Error loading services:', error);
    }
}

// Render services grid
function renderServices() {
    const servicesGrid = document.getElementById('servicesGrid');
    servicesGrid.innerHTML = services.map(service => `
        <div class="service-card bg-white rounded-xl shadow-lg p-6 cursor-pointer" 
             onclick="toggleService(${service.id})" 
             id="service-${service.id}">
            <div class="flex items-center justify-between mb-4">
                <div class="w-16 h-16 gradient-bg rounded-full flex items-center justify-center">
                    <i class="fas ${service.icon} text-3xl text-white"></i>
                </div>
                <div class="text-right">
                    <p class="text-3xl font-bold text-purple-600">$${service.price}</p>
                    <p class="text-sm text-gray-500">${service.duration}</p>
                </div>
            </div>
            <h3 class="text-xl font-bold text-gray-800 mb-2">${service.name}</h3>
            <p class="text-gray-600 mb-4">${service.description}</p>
            <div class="flex items-center justify-between">
                <span class="text-sm text-gray-500">Click to select</span>
                <i class="fas fa-check-circle text-2xl text-purple-600 opacity-0" id="check-${service.id}"></i>
            </div>
        </div>
    `).join('');
}

// Toggle service selection
function toggleService(serviceId) {
    const service = services.find(s => s.id === serviceId);
    const serviceCard = document.getElementById(`service-${serviceId}`);
    const checkIcon = document.getElementById(`check-${serviceId}`);
    const index = selectedServices.findIndex(s => s.id === serviceId);
    
    if (index > -1) {
        // Deselect
        selectedServices.splice(index, 1);
        serviceCard.classList.remove('selected');
        checkIcon.style.opacity = '0';
    } else {
        // Select
        selectedServices.push(service);
        serviceCard.classList.add('selected');
        checkIcon.style.opacity = '1';
    }
    
    updateBookingSummary();
}

// Update booking summary
function updateBookingSummary() {
    const bookingSummary = document.getElementById('bookingSummary');
    const selectedServicesList = document.getElementById('selectedServicesList');
    const totalAmount = document.getElementById('totalAmount');
    
    if (selectedServices.length === 0) {
        bookingSummary.classList.add('hidden');
        return;
    }
    
    bookingSummary.classList.remove('hidden');
    
    // Display selected services
    selectedServicesList.innerHTML = selectedServices.map(service => `
        <div class="flex justify-between items-center bg-gray-50 p-4 rounded-lg">
            <div class="flex items-center space-x-3">
                <i class="fas ${service.icon} text-purple-600 text-xl"></i>
                <div>
                    <p class="font-semibold text-gray-800">${service.name}</p>
                    <p class="text-sm text-gray-500">${service.duration}</p>
                </div>
            </div>
            <p class="font-bold text-purple-600">$${service.price}</p>
        </div>
    `).join('');
    
    // Calculate total
    const total = selectedServices.reduce((sum, service) => sum + service.price, 0);
    totalAmount.textContent = total;
    
    // Scroll to summary
    bookingSummary.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// Set minimum date/time for appointment
function setMinDateTime() {
    const appointmentInput = document.getElementById('appointmentTime');
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    appointmentInput.min = now.toISOString().slice(0, 16);
}

// Handle booking form submission
document.getElementById('bookingForm')?.addEventListener('submit', async function(e) {
    e.preventDefault();
    
    const customerName = document.getElementById('customerName').value;
    const customerPhone = document.getElementById('customerPhone').value;
    const appointmentTime = document.getElementById('appointmentTime').value;
    
    // Create booking data
    const bookingData = {
        customerName,
        customerPhone,
        appointmentTime,
        services: selectedServices,
        totalAmount: selectedServices.reduce((sum, service) => sum + service.price, 0)
    };
    
    try {
        // Send to backend
        const response = await fetch(`${API_URL}/bookings`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(bookingData)
        });
        
        if (response.ok) {
            const result = await response.json();
            
            // Show success modal
            document.getElementById('queueNumber').textContent = result.booking.queueNumber;
            document.getElementById('successModal').classList.remove('hidden');
            document.getElementById('successModal').classList.add('flex');
            
            // Reset form
            document.getElementById('bookingForm').reset();
            selectedServices = [];
            document.querySelectorAll('.service-card').forEach(card => {
                card.classList.remove('selected');
            });
            document.querySelectorAll('[id^="check-"]').forEach(icon => {
                icon.style.opacity = '0';
            });
            document.getElementById('bookingSummary').classList.add('hidden');
            
            // Update queue display
            updateQueue();
        } else {
            alert('Error creating booking. Please try again.');
        }
    } catch (error) {
        console.error('Error creating booking:', error);
        alert('Error connecting to server. Please try again.');
    }
});

// Close success modal
function closeSuccessModal() {
    document.getElementById('successModal').classList.add('hidden');
    document.getElementById('successModal').classList.remove('flex');
    document.getElementById('queue').scrollIntoView({ behavior: 'smooth' });
}

// Update queue display
async function updateQueue() {
    try {
        // Load queue from backend
        const response = await fetch(`${API_URL}/queue`);
        if (response.ok) {
            queue = await response.json();
        }
    } catch (error) {
        console.error('Error loading queue:', error);
    }
    
    const queueDisplay = document.getElementById('queueDisplay');
    const emptyQueue = document.getElementById('emptyQueue');
    
    // Filter only waiting customers
    const waitingCustomers = queue.filter(booking => booking.status === 'waiting');
    
    if (waitingCustomers.length === 0) {
        queueDisplay.innerHTML = '';
        emptyQueue.classList.remove('hidden');
        return;
    }
    
    emptyQueue.classList.add('hidden');
    
    queueDisplay.innerHTML = waitingCustomers.map((booking, index) => `
        <div class="bg-white rounded-xl shadow-lg p-6 fade-in">
            <div class="flex flex-col md:flex-row md:items-center md:justify-between">
                <div class="flex items-center space-x-4 mb-4 md:mb-0">
                    <div class="w-16 h-16 gradient-bg rounded-full flex items-center justify-center">
                        <span class="text-3xl font-bold text-white">${index + 1}</span>
                    </div>
                    <div>
                        <h4 class="text-xl font-bold text-gray-800">${booking.customerName}</h4>
                        <p class="text-gray-600"><i class="fas fa-phone mr-2"></i>${booking.customerPhone}</p>
                        <p class="text-sm text-gray-500">
                            <i class="fas fa-clock mr-2"></i>
                            ${new Date(booking.appointmentTime).toLocaleString()}
                        </p>
                    </div>
                </div>
                
                <div class="text-left md:text-right">
                    <p class="text-sm text-gray-600 mb-2">Services:</p>
                    ${booking.services.map(s => `
                        <span class="inline-block bg-purple-100 text-purple-700 px-3 py-1 rounded-full text-xs mr-1 mb-1">
                            ${s.name}
                        </span>
                    `).join('')}
                    <p class="text-2xl font-bold text-purple-600 mt-2">$${booking.totalAmount}</p>
                </div>
            </div>
        </div>
    `).join('');
}

// Export for admin page
if (typeof window !== 'undefined') {
    window.salonApp = {
        queue,
        updateQueue,
        services
    };
}