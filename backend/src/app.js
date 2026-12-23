const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const prisma = require('./config/prisma');

const authRoutes = require('./routes/auth.routes');
const usersRoutes = require('./routes/users.routes');
const majorsRoutes = require('./routes/majors.routes');
const applicantsRoutes = require('./routes/applicants.routes');
const statsRoutes = require('./routes/stats.routes');
const aiRoutes = require('./routes/ai.routes');
const publicRoutes = require('./routes/public.routes');

const app = express();

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin) || origin.endsWith('.vercel.app')) {
        return cb(null, true);
      }
      return cb(new Error(`Origin ${origin} không được phép bởi CORS.`));
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '2mb' }));
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// Trang gốc API để kiểm tra nhanh trên trình duyệt
app.get('/', (req, res) => {
  res.json({
    service: 'DNU Admissions CRM API',
    status: 'running',
    health: '/api/health',
  });
});

// Health check cho Render / giám sát triển khai
app.get('/api/health', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok', database: 'connected', service: 'dnu-crm-backend', timestamp: new Date().toISOString() });
  } catch (err) {
    res.status(503).json({ status: 'error', database: 'disconnected', message: err.message });
  }
});

app.use('/api/public', publicRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/majors', majorsRoutes);
app.use('/api/applicants', applicantsRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/ai', aiRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ message: `Không tìm thấy đường dẫn ${req.method} ${req.originalUrl}` });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('[API ERROR]', err);
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ message: 'Tệp tải lên vượt quá dung lượng cho phép (tối đa 3MB/tệp).' });
  }
  if (err.code === 'LIMIT_FILE_COUNT') {
    return res.status(400).json({ message: 'Chỉ được tải tối đa 10 tệp trong một lượt.' });
  }
  res.status(err.status || 500).json({
    message: err.message || 'Đã xảy ra lỗi hệ thống nội bộ.',
  });
});

module.exports = app;
