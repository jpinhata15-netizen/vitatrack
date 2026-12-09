import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { runSeed } from './seed.js';
import authRoutes from './routes/auth.js';
import onboardingRoutes from './routes/onboarding.js';
import motivationRoutes from './routes/motivation.js';
import weightsRoutes from './routes/weights.js';
import measurementsRoutes from './routes/measurements.js';
import foodsRoutes from './routes/foods.js';
import proteinsRoutes from './routes/proteins.js';
import recipesRoutes from './routes/recipes.js';
import historyRoutes from './routes/history.js';
import photosRoutes from './routes/photos.js';
import profileRoutes from './routes/profile.js';
import waterRoutes from './routes/water.js';
import notificationsRoutes from './routes/notifications.js';
import insightsRoutes from './routes/insights.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '50mb' }));

// Inicialização preguiçosa e única por instância serverless (rápida em cold starts)
let initPromise = null;
function ensureInitialized() {
  if (!initPromise) {
    initPromise = runSeed().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

// Health check instantâneo
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    app: 'VitaTrack API',
    time: new Date().toISOString()
  });
});

app.use('/api', async (_req, res, next) => {
  try {
    await ensureInitialized();
    return next();
  } catch (err) {
    console.error('Erro na inicialização do banco de dados:', err);
    return res.status(500).json({ error: 'Erro temporário ao conectar ao banco de dados. Tente novamente.' });
  }
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/onboarding', onboardingRoutes);
app.use('/api/motivation', motivationRoutes);
app.use('/api/weights', weightsRoutes);
app.use('/api/measurements', measurementsRoutes);
app.use('/api/foods', foodsRoutes);
app.use('/api/proteins', proteinsRoutes);
app.use('/api/recipes', recipesRoutes);
app.use('/api/history', historyRoutes);
app.use('/api/photos', photosRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/water', waterRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/insights', insightsRoutes);

// Serve frontend in production build if dist exists
const distPath = path.join(__dirname, '..', 'dist');
app.use(express.static(distPath));

app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) {
    return next();
  }
  const indexPath = path.join(distPath, 'index.html');
  res.sendFile(indexPath, err => {
    if (err) {
      next();
    }
  });
});

if (!process.env.VERCEL) {
  ensureInitialized()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`VitaTrack API rodando com sucesso em http://localhost:${PORT}`);
      });
    })
    .catch((err) => {
      console.error('Erro ao iniciar VitaTrack API:', err);
      process.exit(1);
    });
}

export default app;
