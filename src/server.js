import mongoose from 'mongoose';
import { app } from './app.js';
if (!process.env.MONGODB_URI) { console.error('Configure MONGODB_URI en .env.'); process.exit(1); }
try {
  await mongoose.connect(process.env.MONGODB_URI, { dbName: process.env.MONGODB_DB || 'RapidExpress', serverSelectionTimeoutMS: 10000, autoIndex: false });
  const server = app.listen(Number(process.env.PORT || 3000), process.env.HOST || '0.0.0.0', () => console.log(`RapidExpress listo en puerto ${process.env.PORT || 3000}`));
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close(async () => { await mongoose.disconnect(); process.exit(0); }));
} catch { console.error('No se pudo conectar a MongoDB. Revise URI, credenciales, permisos e IP autorizada en Atlas.'); process.exit(1); }
