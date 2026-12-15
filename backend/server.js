import connectDB from './src/config/db.js';
import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import apiRoutes from './src/routes/apiRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(
  cors({
    origin: [
      'http://localhost:5173',
      'http://localhost:5000',
      'https://societyai.netlify.app',
      'https://society-management-2-0.onrender.com',
      ...(process.env.CLIENT_URL ? [process.env.CLIENT_URL] : []),
    ],
    credentials: true,
  })
);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

app.use('/api', apiRoutes);
app.get('/api/health', (req, res) => res.json({ status: 'OK', app: 'SocietyOS 2.0' }));

const distPath = path.join(__dirname, '../frontend/dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('/{*splat}', (req, res, next) => (req.path.startsWith('/api') ? next() : res.sendFile(path.join(distPath, 'index.html'))));
}

app.use((err, req, res, next) => {
  console.error('[API Error]:', err.message);
  const code = err.code === 11000 ? 400 : err.name === 'ValidationError' || err.name === 'CastError' ? 400 : 500;
  res.status(code).json({ success: false, message: err.code === 11000 ? 'Duplicate record already exists' : err.message });
});

const PORT = process.env.PORT || 5000;
if (process.env.NODE_ENV !== 'test') {
  connectDB().then(() => {
    app.listen(PORT, () => console.log(`SocietyOS API running on http://localhost:${PORT}`));
  });
}

export default app;
