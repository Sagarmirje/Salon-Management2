# Salon Management System

A comprehensive salon management application with booking system and admin panel.

## Features

- Service selection with visual cards
- Booking system with queue management
- Real-time queue updates
- Admin panel for managing appointments
- Authentication system

## Deployment Options

### Option 1: Deploy to Render.com

1. Create a GitHub repository for your project
2. Push this code to your GitHub repository
3. Go to [Render.com](https://render.com) and create an account
4. Click "New +" and select "Web Service"
5. Connect your GitHub account and select your repository
6. Set the environment variables:
   - `JWT_SECRET`: your-super-secret-jwt-key-change-this-in-production
   - `NODE_ENV`: production
7. Leave the build command as default and set start command to: `npm start`
8. Click "Create Web Service"

### Option 2: Deploy to Railway

1. Create a GitHub repository for your project
2. Push this code to your GitHub repository
3. Go to [Railway.app](https://railway.app) and create an account
4. Click "New Project" and select "Deploy from GitHub"
5. Choose your repository
6. Railway will automatically detect it's a Node.js application
7. Add a PostgreSQL database from the "Database" option
8. Set environment variables in the "Variables" section:
   - `JWT_SECRET`: your-super-secret-jwt-key-change-this-in-production
   - `NODE_ENV`: production
9. Deploy your project

### Option 3: Local Development

1. Make sure you have Node.js installed
2. Clone or download this repository
3. Navigate to the project directory
4. Install dependencies: `npm install`
5. Start the server: `npm start`
6. Visit `http://localhost:3000` in your browser

## Admin Credentials

- Username: admin
- Password: admin123

## Important Notes

- This application uses JSON files for data storage, which may not persist on all free hosting platforms
- For production deployment, consider using a proper database system
- The application will automatically initialize database files if they don't exist