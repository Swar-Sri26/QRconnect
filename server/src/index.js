require('dotenv').config({
  path: require('path').resolve(__dirname, './.env')
});

if (!process.env.JWT_SECRET) {
  console.error('FATAL: JWT_SECRET is not set. Check server/.env');
  process.exit(1);
}
console.log('JWT_SECRET loaded:', Boolean(process.env.JWT_SECRET));
console.log('JWT_SECRET length:', process.env.JWT_SECRET?.length || 0);
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const path = require('path');

const authRoutes = require('./routes/auth');
const endpointRoutes = require('./routes/endpoints');
const visitorRoutes = require('./routes/visitor');
const conversationRoutes = require('./routes/conversations');
const fileRoutes = require('./routes/files');
const analyticsRoutes = require('./routes/analytics');
const { errorHandler } = require('./middleware/errorHandler');
const { setupSocketIO } = require('./utils/socket');
const { startCleanupCron } = require('./utils/cleanup');

const app = express();
const server = http.createServer(app);

// ------- Socket.IO Setup -------
const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    methods: ['GET', 'POST'],
    credentials: true,
  },
});
setupSocketIO(io);

// ------- Security Middleware -------
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }, // allow file downloads
  })
);

app.use(
  cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true,
  })
);

// ------- Logging -------
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

// ------- Body Parsing -------
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ------- Rate Limiting (global) -------
const globalLimiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'),
  max: parseInt(process.env.RATE_LIMIT_MAX || '100'),
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many requests, please slow down.' },
});
app.use('/api/', globalLimiter);

// ------- Static Files (uploads) -------
app.use(
  '/uploads',
  express.static(path.join(__dirname, '../uploads'), {
    maxAge: '1d',
    setHeaders: (res, filePath) => {
      res.set('Content-Disposition', 'attachment');
    },
  })
);

// ------- Inject io into req -------
app.use((req, res, next) => {
  req.io = io;
  next();
});

// ------- API Routes -------
app.use('/api/auth', authRoutes);
app.use('/api/endpoints', endpointRoutes);
app.use('/api/visitor', visitorRoutes);
app.use('/api/conversations', conversationRoutes);
app.use('/api/files', fileRoutes);
app.use('/api/analytics', analyticsRoutes);

// ------- Health Check -------
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ------- 404 Handler -------
app.use((req, res) => {
  res.status(404).json({ message: `Route ${req.originalUrl} not found` });
});

// ------- Error Handler -------
app.use(errorHandler);

// ------- Database Connection -------
async function startServer() {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/qrconnect', {
      serverSelectionTimeoutMS: 5000,
    });
    console.log('✅ MongoDB connected');

    // Start background cleanup cron
    startCleanupCron();

    const PORT = parseInt(process.env.PORT || '5000', 10);
    server.listen(PORT, () => {
      console.log(`🚀 QRConnect server running on http://localhost:${PORT}`);
      console.log(`   Frontend URL: ${process.env.FRONTEND_URL || 'http://localhost:5173'}`);
      console.log(`   Environment: ${process.env.NODE_ENV}`);
    });
  } catch (err) {
    console.error('❌ Failed to start server:', err.message);
    process.exit(1);
  }
}

startServer();

// Handle graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down...');
  await mongoose.connection.close();
  server.close(() => process.exit(0));
});
