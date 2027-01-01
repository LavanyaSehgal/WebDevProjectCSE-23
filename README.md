# Campus Events

A MERN app for college event registration.

## Features
- Sign up and log in (JWT)
- Admin: add and delete events
- Students: register and cancel
- Seat limits with no duplicate registrations

## Tech stack
MongoDB Atlas, Express, React (Vite), Node.js

## Requirements
- Node.js (current LTS)
- A free MongoDB Atlas cluster

## Setup

1. Clone the repository and open the folder.

2. Create `server/.env`:
```
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=any_long_random_text
ADMIN_EMAIL=your_email@example.com
```

3. Start the backend:
```bash
cd server
npm install
node server.js
```

4. In a second terminal, from the project folder, start the frontend:
```bash
cd client
npm install
npm run dev
```

5. Open http://localhost:5173

## Using the app
Sign up with your `ADMIN_EMAIL` to get admin access. Any other email creates a student account.

## Future improvements
Event editing, search, email confirmations and QR tickets.
