import express from 'express';
import mongoose from 'mongoose';
import { fileURLToPath } from 'node:url';
import { models, Cliente, Repartidor, Envio, Pago } from './models.js';
export const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));
const fail = (message, status = 400) => Object.assign(new Error(message), { status });
function num(q, key, fallback = 0) {
  if (q[key] === undefined || q[key] === '') return fallback;
  if (typeof q[key] !== 'string' || !Number.isFinite(Number(q[key])) || Number(q[key]) < 0) throw fail(`${key} debe ser un nÃºmero positivo o cero.`);
  return Number(q[key]);
}
function str(q, key, fallback) {
  if (q[key] === undefined || q[key] === '') return fallback;
  if (typeof q[key] !== 'string' || q[key].length > 200) throw fail(`${key} no es vÃ¡lido.`);
  return q[key];
}
function choice(q, key, allowed, fallback) {
  const value = str(q, key, fallback);
  if (value !== undefined && !allowed.includes(value)) throw fail(`${key}: valores permitidos: ${allowed.join(', ')}.`);
  return value;
}
function range(q, field) {
  const min = num(q, 'min'), max = num(q, 'max', 1000000);
  if (min > max) throw fail('El mÃ­nimo no puede superar al mÃ¡ximo.');
  return { [field]: { $gte: min, $lte: max } };
}
app.get('/api/salud', (req, res) => res.status(mongoose.connection.readyState === 1 ? 200 : 503).json({ conectado: mongoose.connection.readyState === 1 }));
app.get('/api/busquedas/envios', async (req, res) => {
  const estado = choice(req.query, 'estado', ['pendiente', 'en_ruta']);
  const filter = { ...range(req.query, 'costo'), estado: estado || { $in: ['pendiente', 'en_ruta'] } };
  const departamento = str(req.query, 'departamento');
  if (departamento) filter.departamento = departamento;
  res.json(await Envio.find(filter).populate('cliente repartidor').limit(200));
});
app.get('/api/busquedas/repartidores', async (req, res) => {
  const disponible = choice(req.query, 'disponible', ['true', 'false'], 'true');
  const filter = { disponible: disponible === 'true' };
  const zona = str(req.query, 'zona');
  if (zona) filter.zonas = zona;
  res.json(await Repartidor.find(filter).limit(200));
});
app.get('/api/busquedas/pagos', async (req, res) => {
  const filter = { ...range(req.query, 'monto'), estado: choice(req.query, 'estado', ['pendiente', 'en_revision', 'aprobado', 'rechazado'], 'en_revision') };
  const metodo = choice(req.query, 'metodo', ['efectivo', 'tarjeta', 'transferencia']);
  if (metodo) filter.metodo = metodo;
  res.json(await Pago.find(filter).populate('envio').limit(200));
});
function ranking(model, field, collection, match, query) {
  return model.aggregate([{ $match: match }, { $group: { _id: `$${field}`, cantidadEnvios: { $sum: 1 }, costoAcumulado: { $sum: '$costo' } } }, { $match: { cantidadEnvios: { $gte: num(query, 'minEnvios', 1) }, costoAcumulado: { $gte: num(query, 'minCosto') } } }, { $lookup: { from: collection, localField: '_id', foreignField: '_id', as: 'datos' } }, { $unwind: '$datos' }, { $sort: { cantidadEnvios: -1, costoAcumulado: -1, _id: 1 } }, { $limit: 200 }]);
}
app.get('/api/busquedas/clientes', async (req, res) => res.json(await ranking(Envio, 'cliente', 'clientes', {}, req.query)));
app.get('/api/busquedas/entregas', async (req, res) => res.json(await ranking(Envio, 'repartidor', 'repartidores', { estado: 'entregado' }, req.query)));
async function validateBody(resource, body) {
  if (!body || Array.isArray(body) || typeof body !== 'object' || !Object.keys(body).length) throw fail('Debe enviar un objeto con campos.');
  const allowed = Object.keys(models[resource].schema.paths).filter(k => !['_id', '__v', 'createdAt', 'updatedAt'].includes(k));
  if (Object.keys(body).some(k => !allowed.includes(k))) throw fail('El documento contiene campos no permitidos.');
  const refs = resource === 'envios' ? { cliente: Cliente, repartidor: Repartidor } : resource === 'pagos' ? { envio: Envio } : {};
  for (const [key, model] of Object.entries(refs)) {
    if (body[key] === undefined || (key === 'repartidor' && body[key] === null)) continue;
    if (!mongoose.isObjectIdOrHexString(body[key]) || !await model.exists({ _id: body[key] })) throw fail(`${key} no existe o su ID no es vÃ¡lido.`);
  }
}
for (const [resource, Model] of Object.entries(models)) {
  const router = express.Router();
  router.get('/', async (req, res) => {
    const page = num(req.query, 'pagina', 1), limit = num(req.query, 'limite', 50);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 200) throw fail('PaginaciÃ³n no vÃ¡lida (lÃ­mite: 1 a 200).');
    res.json({ datos: await Model.find().sort({ _id: -1 }).skip((page - 1) * limit).limit(limit), total: await Model.countDocuments(), pagina: page, limite: limit });
  });
  router.post('/', async (req, res) => { await validateBody(resource, req.body); res.status(201).json(await Model.create(req.body)); });
  router.param('id', (req, res, next, id) => next(mongoose.isObjectIdOrHexString(id) ? undefined : fail('ID no vÃ¡lido.')));
  router.get('/:id', async (req, res) => { const doc = await Model.findById(req.params.id); if (!doc) throw fail('Registro no encontrado.', 404); res.json(doc); });
  router.put('/:id', async (req, res) => { await validateBody(resource, req.body); const doc = await Model.findByIdAndUpdate(req.params.id, { $set: req.body }, { returnDocument: 'after', runValidators: true }); if (!doc) throw fail('Registro no encontrado.', 404); res.json(doc); });
  router.delete('/:id', async (req, res) => {
    const id = req.params.id;
    const used = resource === 'clientes' ? await Envio.exists({ cliente: id }) : resource === 'repartidores' ? await Envio.exists({ repartidor: id }) : resource === 'envios' ? await Pago.exists({ envio: id }) : false;
    if (used) throw fail('El registro tiene referencias. Elimine o reasigne los registros relacionados primero.', 409);
    if (!await Model.findByIdAndDelete(id)) throw fail('Registro no encontrado.', 404);
    res.status(204).end();
  });
  app.use(`/api/${resource}`, router);
}
app.use(express.static(fileURLToPath(new URL('../public', import.meta.url))));
app.use((req, res) => res.status(404).json({ error: 'Ruta no encontrada.' }));
app.use((err, req, res, next) => {
  const status = err.status || (['ValidationError', 'CastError', 'StrictModeError'].includes(err.name) ? 400 : err.code === 11000 ? 409 : 500);
  if (status === 500) console.error(err.name);
  res.status(status).json({ error: status === 500 ? 'Error interno del servidor.' : err.message });
});

