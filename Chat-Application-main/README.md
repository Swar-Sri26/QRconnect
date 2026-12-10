# QRConnect

QRConnect is a QR-based communication app. Users create QR endpoints (permanent chat, temporary chat, or file-drop). Another person scans the QR and can communicate or send documents without exchanging phone numbers.

## Features

- **User Authentication**: Secure JWT-based login and registration.
- **QR Endpoints**: Create different types of endpoints (Permanent, Temporary, File Drop).
- **Temporary Chats**: Set automatic expiration for endpoints and chats.
- **File Drops**: Allow visitors to anonymously upload files.
- **Real-time Chat**: Connect and chat with visitors in real-time via Socket.IO.
- **Access Control**: Password protection and connection approval required options.
- **Analytics**: Track scans, active conversations, unique visitors, and storage usage.

## Setup Instructions

### Prerequisites

- [Node.js](https://nodejs.org/en/) (v18+)
- [MongoDB](https://www.mongodb.com/) (running locally or via MongoDB Atlas)

### 1. Database Configuration

Make sure your MongoDB server is running. The backend by default connects to `mongodb://localhost:27017/qrconnect`. If you use MongoDB Atlas, you will configure this in the `.env` file.

### 2. Backend Setup

1. From the repository root, navigate to the backend server directory:
   ```bash
   cd server
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Set up environment variables:
   Copy the example file in the `server` directory to create your `.env` file:
   ```bash
   cp .env.example .env
   ```
   Set `JWT_SECRET` to a long random value and update `MONGODB_URI` if you use MongoDB Atlas instead of a local MongoDB instance.
4. Start the backend server:
   ```bash
   npm run dev
   ```
   The backend runs on `http://localhost:5000`.

### 3. Frontend Setup

1. From the repository root, open a new terminal and navigate to the frontend directory:
   ```bash
   cd Chat-Application-main
   ```
2. Install frontend dependencies:
   ```bash
   npm install
   ```
3. Start the Vite development server:
   ```bash
   npm run dev
   ```
   The frontend runs on `http://localhost:5173`.

## Usage & Testing the Flow

1. Open `http://localhost:5173` in your browser.
2. Sign up for a new account.
3. In your dashboard, click **Create Endpoint**.
4. Choose **Temporary Chat** (or any type) and finish creating the endpoint.
5. In the Endpoints page, click **Copy Link** on the endpoint you just created.
6. Open an incognito window and paste the link (this simulates a visitor scanning your QR code).
7. The visitor will be prompted to enter their name to connect.
8. Start sending messages or files from the visitor tab.
9. Go back to your main window (Owner view) and open the **Conversations** tab. You will see the incoming chat and can reply in real-time.
10. To test expiration, create an endpoint with a short retention period or manually change the expiry in the DB; cleanup runs in the background.
