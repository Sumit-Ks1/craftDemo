import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { config } from './config/index.js';
import routes from './routes/index.js';
import { errorHandler } from './middleware/error.middleware.js';
import { redisService } from './services/redis.service.js';

const app = express();

// Security middleware
app.use(helmet());

// Cookie parser - must be before routes
app.use(cookieParser(config.cookie.secret));

// CORS configuration - updated for cookie-based auth
const corsOptions: cors.CorsOptions = {
  origin: config.isProduction
    ? config.frontendUrl
    : [
        'http://localhost:5173',
        'http://localhost:3000',
        'http://127.0.0.1:5173',
        'http://127.0.0.1:3000',
        config.frontendUrl,
      ],
  credentials: true, // Critical for cookies to work cross-origin
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-CSRF-Token'],
};

app.use(cors(corsOptions));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: config.isProduction ? 100 : 1000, // Limit each IP
  message: { error: 'Too many requests, please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

app.use(limiter);

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// API routes
app.use('/api', routes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Error handler
app.use(errorHandler);

// Start server
const startServer = async () => {
  // Initialize Redis connection (graceful - works without Redis too)
  await redisService.connect();

  const server = app.listen(config.port, () => {
    console.log(`
🚀 VG Logistics Backend Server
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📡 Running on: http://localhost:${config.port}
🌍 Environment: ${config.nodeEnv}
🔗 Frontend URL: ${config.frontendUrl}
🍪 Cookie-based Auth: Enabled
🔐 httpOnly Cookies: Enabled
💾 Redis Token Cache: ${redisService.isAvailable ? 'Connected' : 'Unavailable (fallback mode)'}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
    `);
  });

  // Graceful shutdown
  const gracefulShutdown = async () => {
    console.log('\n👋 Shutting down gracefully...');
    
    // Disconnect Redis
    await redisService.disconnect();
    
    server.close(() => {
      console.log('✅ Server closed');
      process.exit(0);
    });
  };

  process.on('SIGTERM', gracefulShutdown);
  process.on('SIGINT', gracefulShutdown);
};

startServer().catch(console.error);

export default app;
