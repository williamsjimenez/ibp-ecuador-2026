(async function loadAtlas2(){
 const map=document.getElementById('map');
 try{
  const files=['./datos/subzonas_ibp_2026.geojson','./datos/limites_zonas_derivadas.geojson','./datos/ibp_2_0_simulacion.json'];
  const responses=await Promise.all(files.map(f=>fetch(f)));
  if(responses.some(r=>!r.ok))throw Error('No se pudieron cargar los datos');
  const [geo,zones,sim]=await Promise.all(responses.map(r=>r.json()));
  if(sim.status!=='SIMULACIÓN NO OFICIAL'||sim.catalog.length!==116||sim.observations.length!==3068||sim.territories.length!==26||geo.features.length!==26)throw Error('La base no cumple el esquema esperado');
  const choice=document.getElementById('scenario-filter');
  const scenario=new URLSearchParams(location.search).get('escenario')==='expanded'?'expanded':'base';
  choice.value=scenario;
  choice.onchange=()=>{const url=new URL(location.href);url.searchParams.set('escenario',choice.value);location.href=url.href};
  document.getElementById('scenario-count').textContent=scenario==='base'?58:71;
  const byName=new Map(sim.territories.map(t=>[t.sub,t])),names=new Set();
  const features=geo.features.map(f=>{
   const t=byName.get(f.properties.name);if(!t||names.has(t.sub)||Number(f.properties.zone)!==Number(t.zone))throw Error('Geometría sin correspondencia territorial');names.add(t.sub);
   const d=scenario==='base'?t.b:t.e;
   return{type:'Feature',geometry:f.geometry,properties:{name:t.sub,zone:t.zone,IBP:t[scenario],D1:d[0],D2:d[1],D3:d[2],D4:d[3],D5:d[4]}};
  });
  window.IBP_GEOJSON={type:'FeatureCollection',features};
  window.IBP_ZONES_GEOJSON=zones;
  window.IBP2_CUTS=sim.cuts[scenario];
  const catalog=new Map(sim.catalog.map(c=>[c.code,c])), detailCatalog=new Map(), records={}, sums={}, counts={};
  for(const t of sim.territories)records[t.sub]={};
  for(const r of sim.observations){
   const [territory,code,stratum,N,D,raw,score]=r, c=catalog.get(code), key=code+'|'+stratum;
   if(!c||!records[territory]||records[territory][key]||!Number.isFinite(score)||score<0||score>100)throw Error('Registro inválido');
   if(!detailCatalog.has(key))detailCatalog.set(key,{code:key,originalCode:code,name:c.name,dimension:'D'+Number(c.dim.slice(1)),stratum,unit:c.unit,role:c.role,direction:c.direction,weight:c[scenario==='base'?'wb':'we']||0});
   records[territory][key]={raw,score,N,D};
   sums[key]=(sums[key]||0)+score;counts[key]=(counts[key]||0)+1;
  }
  if(detailCatalog.size!==118||Object.values(counts).some(n=>n!==26))throw Error('Cobertura incompleta de indicadores');
  window.IBP_INDICATORS={catalog:[...detailCatalog.values()],data:records,mean:Object.fromEntries(Object.keys(sums).map(k=>[k,sums[k]/counts[k]]))};
  // El CSV se genera directamente de la base sintética, no de la versión histórica.
  document.getElementById('download2').addEventListener('click',e=>{
   e.preventDefault();
   const line=values=>values.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(';');
   const headers=['estado','periodo','subzona','codigo','estrato','N','D','X_original','S_normalizado','unidad','rol','escenario','peso_global'];
   const rows=sim.observations.map(r=>{const c=catalog.get(r[1]);return[sim.status,sim.year,...r.slice(0,7),c.unit,c.role,scenario,c[scenario==='base'?'wb':'we']]});
   const blob=new Blob(['\ufeff'+[line(headers),...rows.map(line)].join('\r\n')],{type:'text/csv;charset=utf-8'});
   const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='IBP_2_0_SIMULACION_'+scenario+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  const script=document.createElement('script');script.src='./app-ibp-2-0.js?v=20261216-visual';script.onerror=()=>map.textContent='No se pudo iniciar el visor';document.body.appendChild(script);
 }catch(e){console.error(e);map.textContent='No se pudo abrir el atlas: '+e.message;}
})();
