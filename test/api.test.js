import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { app } from '../src/app.js';
let mongo;
before(async()=>{mongo=await MongoMemoryServer.create();await mongoose.connect(mongo.getUri());});
after(async()=>{await mongoose.disconnect();await mongo?.stop();});
test('CRUD, relaciones, cinco búsquedas y validaciones sobre MongoDB temporal',async()=>{
 const client=await request(app).post('/api/clientes').send({nombre:'Ana',correo:'ana@example.com',telefono:'70000000',direccion:'Centro'}).expect(201);
 const courier=await request(app).post('/api/repartidores').send({nombre:'Luis',telefono:'71111111',disponible:true,zonas:['San Salvador']}).expect(201);
 const shipment={cliente:client.body._id,repartidor:courier.body._id,destinatario:'Pedro',direccion:'Centro',departamento:'San Salvador',costo:5,estado:'pendiente'};
 const envio=await request(app).post('/api/envios').send(shipment).expect(201);
 const payment=await request(app).post('/api/pagos').send({envio:envio.body._id,monto:5,metodo:'transferencia',estado:'en_revision'}).expect(201);
 for(const [resource,id,update] of [['clientes',client.body._id,{nombre:'Ana María'}],['repartidores',courier.body._id,{telefono:'72222222'}],['envios',envio.body._id,{costo:6}],['pagos',payment.body._id,{monto:6}]]){
  assert.equal((await request(app).get(`/api/${resource}`).expect(200)).body.total,1);
  await request(app).get(`/api/${resource}/${id}`).expect(200);
  const result=await request(app).put(`/api/${resource}/${id}`).send(update).expect(200);
  for(const [key,value] of Object.entries(update))assert.equal(result.body[key],value);
 }
 assert.equal((await request(app).get('/api/busquedas/envios?estado=pendiente&departamento=San%20Salvador&min=5&max=7').expect(200)).body.length,1);
 assert.equal((await request(app).get('/api/busquedas/envios?max=2').expect(200)).body.length,0);
 assert.equal((await request(app).get('/api/busquedas/repartidores?disponible=true&zona=San%20Salvador').expect(200)).body.length,1);
 assert.equal((await request(app).get('/api/busquedas/repartidores?disponible=false').expect(200)).body.length,0);
 assert.equal((await request(app).get('/api/busquedas/pagos?estado=en_revision&metodo=transferencia&min=5&max=7').expect(200)).body.length,1);
 const ranking=(await request(app).get('/api/busquedas/clientes?minEnvios=1&minCosto=6').expect(200)).body;
 assert.equal(ranking[0].cantidadEnvios,1);assert.equal(ranking[0].costoAcumulado,6);
 assert.equal((await request(app).get('/api/busquedas/entregas?minEnvios=1').expect(200)).body.length,0);
 await request(app).put(`/api/envios/${envio.body._id}`).send({estado:'entregado'}).expect(200);
 assert.equal((await request(app).get('/api/busquedas/entregas?minEnvios=1').expect(200)).body[0].datos.nombre,'Luis');
 assert.equal((await request(app).get('/api/busquedas/entregas?minEnvios=2').expect(200)).body.length,0);
 for(const path of ['envios?min=9&max=1','pagos?metodo=bitcoin','repartidores?disponible=quizas','clientes?minEnvios=abc'])await request(app).get(`/api/busquedas/${path}`).expect(400);
 await request(app).post('/api/envios').send({...shipment,cliente:new mongoose.Types.ObjectId().toString()}).expect(400);
 await request(app).put(`/api/envios/${envio.body._id}`).send({costo:-1}).expect(400);
 await request(app).put(`/api/clientes/${client.body._id}`).send({$set:{nombre:'Inyectado'}}).expect(400);
 await request(app).get('/api/clientes/id-invalido').expect(400);
 await request(app).get(`/api/clientes/${new mongoose.Types.ObjectId()}`).expect(404);
 await request(app).get('/api/clientes?limite=201').expect(400);
 await request(app).delete(`/api/clientes/${client.body._id}`).expect(409);
 await request(app).delete(`/api/repartidores/${courier.body._id}`).expect(409);
 await request(app).delete(`/api/envios/${envio.body._id}`).expect(409);
 for(const [resource,id] of [['pagos',payment.body._id],['envios',envio.body._id],['clientes',client.body._id],['repartidores',courier.body._id]]){
  await request(app).delete(`/api/${resource}/${id}`).expect(204);
  await request(app).get(`/api/${resource}/${id}`).expect(404);
 }
 await request(app).get('/').expect('Content-Type',/html/).expect(200);
 await request(app).get('/api/salud').expect(200);
});
