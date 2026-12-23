require('dotenv').config();
const app = require('./app');
const prisma = require('./config/prisma');
const { bootstrapSystemData } = require('./utils/bootstrap');

const PORT = process.env.PORT || 4000;

async function start() {
  try {
    await prisma.$connect();
    await bootstrapSystemData();
    app.listen(PORT, () => {
      console.log(`DNU Admissions CRM Backend đang chạy tại http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Không thể kết nối CSDL PostgreSQL:', err);
    process.exit(1);
  }
}

start();
