const $ = id => document.getElementById(id);
const names = { clientes:'Clientes', envios:'Envíos', repartidores:'Repartidores', pagos:'Pagos' };
const states = ['pendiente','en_ruta','entregado','cancelado'];
const methods = ['efectivo','tarjeta','transferencia'];
const paymentStates = ['pendiente','en_revision','aprobado','rechazado'];
// Campo: nombre, etiqueta, tipo, opciones o colección relacionada.
const schemas = {
 clientes:[['nombre','Nombre','text'],['correo','Correo','email'],['telefono','Teléfono','text'],['direccion','Dirección','text']],
 repartidores:[['nombre','Nombre','text'],['telefono','Teléfono','text'],['disponible','Disponible','select',['true','false']],['zonas','Zonas asignadas (separadas por comas)','text']],
 envios:[['cliente','Cliente','ref','clientes'],['repartidor','Repartidor (opcional)','ref','repartidores'],['destinatario','Destinatario','text'],['direccion','Dirección de entrega','text'],['departamento','Departamento','text'],['costo','Costo de envío ($)','number'],['estado','Estado','select',states]],
 pagos:[['envio','Envío','ref','envios'],['monto','Monto ($)','number'],['metodo','Método','select',methods],['estado','Estado','select',paymentStates]]
};
let resource = 'clientes', editing = null, page = 1, total = 0, revision = 0;
const cache = {};
const label = value => String(value).replaceAll('_',' ');
function notice(message, error = false) { $('notice').textContent=message; $('notice').className=error?'error':''; $('notice').hidden=false; }
async function api(path, options) {
 const response = await fetch(`/api/${path}`, options);
 if(response.status===204) return null;
 const data = await response.json();
 if(!response.ok) throw new Error(data.error || 'No se pudo completar la solicitud.');
 return data;
}
function control([key,title,type,options], optional = false) {
 const wrapper=document.createElement('label');wrapper.textContent=title;
 const input=document.createElement(type==='select'||type==='ref'?'select':'input');input.name=key;input.required=!optional&&key!=='repartidor';
 if(type==='select'||type==='ref') {
  if(optional||type==='ref') input.add(new Option(optional?'Todos':'Selecciona…',''));
  if(type==='ref') for(const row of cache[options]||[]) input.add(new Option(row.nombre || `${row.destinatario} · ${row._id}`,row._id));
  else for(const value of options) input.add(new Option(value==='true'?'Sí':value==='false'?'No':label(value),value));
 } else {input.type=type;input.maxLength=200;if(type==='number'){input.min=0;input.max=1000000;input.step='0.01';}}
 wrapper.append(input);return wrapper;
}
async function allRows(key) {
 let rows=[], p=1, result;
 do { result=await api(`${key}?pagina=${p++}&limite=200`);rows.push(...result.datos); } while(rows.length<result.total);
 return rows;
}
async function renderForm() {
 const token=revision;
 const refs=schemas[resource].filter(f=>f[2]==='ref').map(f=>f[3]);
 for(const ref of refs) cache[ref]=await allRows(ref);
 if(token!==revision) return;
 $('fields').replaceChildren(...schemas[resource].map(f=>control(f)));
 reset();
}
function reset(){editing=null;$('editor').reset();$('form-title').textContent='Nuevo registro';}
function valueText(value){if(value===null||value===undefined)return '—';if(typeof value==='boolean')return value?'Sí':'No';if(Array.isArray(value))return value.join(', ');if(typeof value==='object')return value.nombre||value.destinatario||value._id||JSON.stringify(value);return label(value);}
function table(headers, rows) {
 const table=document.createElement('table'), head=table.createTHead(), tr=head.insertRow();
 headers.forEach(h=>{const th=document.createElement('th');th.textContent=h;tr.append(th);});
 const body=table.createTBody();
 for(const row of rows){const tr=body.insertRow();row.forEach(value=>{const td=tr.insertCell();td.textContent=valueText(value);});}
 return table;
}
async function load() {
 const token=revision, currentResource=resource;
 const data=await api(`${currentResource}?pagina=${page}&limite=10`);
 if(token!==revision)return;
 total=data.total;$('count').textContent=`${total} registros en total`;$('page').textContent=`Página ${page} de ${Math.max(1,Math.ceil(total/10))}`;
 $('prev').disabled=page<=1;$('next').disabled=page*10>=total;
 const fields=schemas[resource];
 const rows=data.datos.map(doc=>[doc._id,...fields.map(([key,,type,ref])=>type==='ref'?(cache[ref]||[]).find(x=>x._id===doc[key])||doc[key]:doc[key])]);
 const t=table(['ID',...fields.map(f=>f[1]),'Acciones'],rows);
 [...t.tBodies[0].rows].forEach((tr,index)=>{
  const doc=data.datos[index], cell=tr.insertCell();
  const edit=document.createElement('button');edit.textContent='Editar';edit.className='secondary';edit.onclick=()=>{editing=doc._id;$('form-title').textContent='Editar registro';for(const [key] of fields){const input=$('editor').elements[key];input.value=Array.isArray(doc[key])?doc[key].join(', '):doc[key]??'';} $('editor').scrollIntoView({behavior:'smooth',block:'center'});};
  const del=document.createElement('button');del.textContent='Eliminar';del.className='danger';del.onclick=async()=>{if(!confirm('¿Eliminar este registro?'))return;try{await api(`${currentResource}/${doc._id}`,{method:'DELETE'});if(data.datos.length===1&&page>1)page--;await load();notice('Registro eliminado.');}catch(e){notice(e.message,true);}};
  cell.append(edit,del);
 });
 $('thead').replaceChildren(...t.tHead.childNodes);$('tbody').replaceChildren(...t.tBodies[0].childNodes);
 if(!data.datos.length){const tr=$('tbody').insertRow(),td=tr.insertCell();td.colSpan=fields.length+2;td.textContent='Todavía no hay registros.';td.className='empty';}
}
async function switchTab(tab){revision++;$('notice').hidden=true;document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));$('management').hidden=tab==='busquedas';$('searches').hidden=tab!=='busquedas';if(tab==='busquedas')return;resource=tab;page=1;$('title').textContent=names[resource];try{await renderForm();await load();}catch(e){notice(e.message,true);}}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>switchTab(b.dataset.tab));
$('editor').onsubmit=async event=>{event.preventDefault();const button=event.submitter;button.disabled=true;try{const body=Object.fromEntries(new FormData(event.target));for(const [key,,type] of schemas[resource]){if(type==='number')body[key]=Number(body[key]);if(key==='disponible')body[key]=body[key]==='true';if(key==='zonas')body[key]=body[key].split(',').map(z=>z.trim()).filter(Boolean);if(key==='repartidor'&&!body[key])body[key]=null;}await api(resource+(editing?`/${editing}`:''),{method:editing?'PUT':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});reset();await load();notice('Registro guardado correctamente.');}catch(e){notice(e.message,true);}finally{button.disabled=false;}};
$('cancel').onclick=reset;$('refresh').onclick=()=>switchTab(resource);
$('prev').onclick=()=>{page--;load().catch(e=>notice(e.message,true));};$('next').onclick=()=>{page++;load().catch(e=>notice(e.message,true));};
const filters={
 envios:[['estado','Estado','select',['pendiente','en_ruta']],['departamento','Departamento exacto','text'],['min','Costo mínimo ($)','number'],['max','Costo máximo ($)','number']],
 repartidores:[['disponible','Disponible','select',['true','false']],['zona','Zona exacta','text']],
 pagos:[['estado','Estado','select',paymentStates],['metodo','Método','select',methods],['min','Monto mínimo ($)','number'],['max','Monto máximo ($)','number']],
 clientes:[['minEnvios','Cantidad mínima de envíos','number'],['minCosto','Costo acumulado mínimo ($)','number']],
 entregas:[['minEnvios','Entregas mínimas','number']]
};
function searchFields(){const type=$('search-type').value;$('search-fields').replaceChildren(...filters[type].map(f=>control(f,true)));if(type==='pagos')$('search-form').elements.estado.value='en_revision';if(type==='repartidores')$('search-form').elements.disponible.value='true';$('results').textContent='Selecciona los filtros y pulsa Buscar resultados.';}
$('search-type').onchange=searchFields;
$('search-form').onsubmit=async event=>{event.preventDefault();const button=event.submitter;button.disabled=true;try{const type=$('search-type').value;const params=new URLSearchParams([...new FormData(event.target)].filter(([,v])=>v!==''));const data=await api(`busquedas/${type}?${params}`);$('result-title').textContent=`Resultados · ${data.length}${data.length===200?' (máximo mostrado)':''}`;if(!data.length){$('results').textContent='No hay resultados para estos filtros.';return;}let headers,rows;if(type==='clientes'||type==='entregas'){headers=['Nombre','Cantidad de envíos','Costo acumulado ($)'];rows=data.map(d=>[d.datos.nombre,d.cantidadEnvios,d.costoAcumulado.toFixed(2)]);}else{const fields=schemas[type];headers=['ID',...fields.map(f=>f[1])];rows=data.map(d=>[d._id,...fields.map(([key])=>d[key])]);}const wrap=document.createElement('div');wrap.className='table-wrap';wrap.append(table(headers,rows));$('results').replaceChildren(wrap);}catch(e){notice(e.message,true);}finally{button.disabled=false;}};
searchFields();switchTab('clientes');
api('salud').then(()=>{$('connection').textContent='● MongoDB conectado';}).catch(()=>{$('connection').textContent='● Sin conexión a MongoDB';});
