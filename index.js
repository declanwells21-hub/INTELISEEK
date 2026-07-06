import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import discoveryRoutes from './routes/discovery.js';

const app = express();

const allowedOrigins = (process.env.FRONTEND_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins.length ? allowedOrigins : true
  })
);
app.use(express.json());

app.get('/health', (_req, res) => res.json({ status: 'ok' }));

app.use('/api/discovery', discoveryRoutes);

const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`Discovery backend listening on port ${port}`);
});
