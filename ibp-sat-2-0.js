(async()=>{
'use strict';
const $=id=>document.getElementById(id),mode=document.body.dataset.mode;
const fmt=(n,d=2)=>typeof n==='number'&&Number.isFinite(n)?n.toLocaleString('es-EC',{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
const esc=s=>String(s??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const names=['Física y salud','Psicológica, mental y emocional','Socioeconómica y habitabilidad','Profesional y desarrollo de carrera','Cognitiva, espiritual y ética institucional'];
const riskColors={R4:'#a13f4e',R3:'#c38a3b',R2:'#477ba4',R1:'#195877'};
const palette=['#e7f0f8','#cbdfef','#a5c8e2','#75a9cd','#4384b3','#1c527d'];
const chip=c=>'<span class="chip" style="background:'+riskColors[c]+'">'+c+'</span>';
const option=(sel,v,label)=>sel.add(new Option(label,v));
const fetchJSON=async u=>{const r=await fetch(u);if(!r.ok)throw Error('No se pudo cargar '+u);return r.json()};
function csv(name,cols,rows){const line=r=>r.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(';');const url=URL.createObjectURL(new Blob(['\ufeff'+[line(cols),...rows.map(line)].join('\r\n')],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function kpis(items){$('kpis').innerHTML=items.map(([n,l])=>'<div class="kpi"><strong>'+esc(n)+'</strong><span>'+esc(l)+'</span></div>').join('')}
function dims(sel){names.forEach((n,i)=>option(sel,'D0'+(i+1),'D0'+(i+1)+' · '+n))}
try{
const data=await fetchJSON('./datos/ibp_2_0_simulacion.json'),cat=data.catalog,ts=data.territories,rows=data.observations, byCode=new Map(cat.map(c=>[c.code,c])),byName=new Map(ts.map(t=>[t.sub,t]));
if(cat.length!==116||ts.length!==26||rows.length!==3068||data.status!=='SIMULACIÓN NO OFICIAL')throw Error('La base simulada no pasa la validación de estructura.');
const obsBySub=new Map(ts.map(t=>[t.sub,rows.filter(r=>r[0]===t.sub)]));
if(mode==='catalog'){
 kpis([[116,'Indicadores de la batería'],[58,'Índice compuesto base'],[13,'Candidatos de encuesta'],[5,'Dimensiones']]);
 dims($('dim-filter'));[...new Set(cat.map(c=>c.role))].forEach(r=>option($('role-filter'),r,r));
 function render(){const q=norm($('catalog-query').value),d=$('dim-filter').value,r=$('role-filter').value;const list=cat.filter(c=>(d==='all'||d===c.dim)&&(r==='all'||r===c.role)&&norm([c.code,c.name,c.source].join(' ')).includes(q));$('table-count').textContent=list.length+' de 116 indicadores';$('catalog-rows').innerHTML=list.map(c=>'<tr>'+[c.code,c.name,c.role+' · '+c.state,c.source+' · '+c.universe,c.unit+' · '+c.domain,c.direction,c.fx,c.fs,c.wb?fmt(100*c.wb,4)+' %':'Sin peso'].map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')}
 ['catalog-query','dim-filter','role-filter'].forEach(id=>$(id).addEventListener('input',render));
 $('csv').onclick=()=>csv('catalogo_ibp_2_0.csv',Object.keys(cat[0]),cat.map(c=>Object.values(c)));render();return;
}
let scenario='base',metric=mode==='sat'?'risk':'global',selected='Azuay',riskFilter='all',map,layer,borderLayer,features=[];
const scenarioDims=t=>scenario==='base'?t.b:t.e,cls=t=>t[scenario+'_class'],score=t=>t[scenario];
const val=t=>metric==='global'?score(t):metric==='risk'?score(t):metric.startsWith('dim')?scenarioDims(t)[Number(metric.slice(3))]:obsBySub.get(t.sub).find(r=>r[1]+'|'+r[2]===metric)?.[6];
const desc=()=>metric==='risk'?'Clase relativa SAT 2.0':metric==='global'?'IBP global':metric.startsWith('dim')?names[Number(metric.slice(3))]:byCode.get(metric.split('|')[0]).name+' · '+metric.split('|')[1];
const flags=rows.filter(r=>r[9].startsWith('PRUEBA CENTINELA'));
const filter=t=>($('zone').value==='all'||String(t.zone)===$('zone').value)&&norm(t.sub+' '+(t.sub==='DMQ'?'Distrito Metropolitano Quito':t.sub==='DMG'?'Distrito Metropolitano Guayaquil':'')).includes(norm($('search').value))&&(riskFilter==='all'||cls(t)===riskFilter);
const label=n=>n==='DMQ'?'DM Quito':n==='DMG'?'DM Guayaquil':n;
const colors=t=>metric==='risk'?riskColors[cls(t)]:typeof val(t)==='number'?palette[Math.max(0,Math.min(5,Math.floor(val(t)*6/100)))]: '#b5bfc7';
const style=f=>{const t=byName.get(f.properties.name);return{fillColor:colors(t),color:t.sub===selected?'#163b58':'#fff',weight:t.sub===selected?3:1.1,fillOpacity:filter(t)?.93:.14,opacity:filter(t)?1:.25}};
const cuts=()=>data.cuts[scenario];
function renderRanges(){if(mode!=='sat')return;const [a,b,c]=cuts(),bounds=['≤ '+fmt(a,4),'> '+fmt(a,4)+' a ≤ '+fmt(b,4),'> '+fmt(b,4)+' a ≤ '+fmt(c,4),'> '+fmt(c,4)];$('ranges').innerHTML=['R4','R3','R2','R1'].map((k,i)=>'<button data-risk="'+k+'" class="'+(riskFilter===k?'active':'')+'" aria-pressed="'+(riskFilter===k)+'">'+chip(k)+' '+ts.filter(t=>cls(t)===k).length+' subzonas<br><small>'+bounds[i]+'</small></button>').join('');$('ranges').querySelectorAll('button').forEach(b=>b.onclick=()=>{riskFilter=riskFilter===b.dataset.risk?'all':b.dataset.risk;render()})}
function choose(n,zoom=false){selected=n;render();if(zoom&&layer)layer.eachLayer(l=>{if(l.feature.properties.name===n)map.fitBounds(l.getBounds(),{padding:[26,26],maxZoom:9})})}
function render(){
 const t=byName.get(selected),mean=ts.reduce((a,t)=>a+score(t),0)/ts.length;
 kpis([[26,'Subzonas'],[scenario==='base'?58:71,'Indicadores puntuables'],[fmt(mean),'Media simple de 26 subzonas'],[mode==='sat'?flags.length:116,mode==='sat'?'Pruebas centinela positivas':'Indicadores en la batería']]);
 renderRanges();$('territory').textContent=label(selected)+' · Zona '+t.zone;
 const value=val(t),r=obsBySub.get(t.sub).find(r=>r[1]+'|'+r[2]===metric);
 $('detail').innerHTML='<div class="small">'+esc(desc())+'</div><div class="score">'+fmt(value)+' <small style="font-size:.85rem">/ 100</small></div>'+chip(cls(t))+' <span class="small">Clase relativa del índice global</span>'+(r?'<p class="small">X original: '+fmt(r[5])+' '+esc(byCode.get(r[1]).unit)+' · N: '+fmt(r[3])+' · D: '+fmt(r[4])+'</p>':'')+'<p class="small">IBP global: '+fmt(score(t))+' · '+(mode==='sat'?'Pruebas centinela positivas: '+flags.filter(r=>r[0]===selected).length:'Media subzonal del índice: '+fmt(mean))+'</p>';
 $('profile').innerHTML=scenarioDims(t).map((v,i)=>'<div class="dim"><div><span>D0'+(i+1)+' · '+esc(names[i])+'</span><strong>'+fmt(v)+'</strong></div><div class="track"><i style="width:'+v+'%"></i></div></div>').join('');
 const list=ts.filter(filter).sort((a,b)=>mode==='sat'?score(a)-score(b):(val(b)??-Infinity)-(val(a)??-Infinity));
 $('list-title').textContent='Subzonas · '+list.length+' de 26';
 $('rank').innerHTML=list.map(t=>'<button data-sub="'+esc(t.sub)+'" class="'+(t.sub===selected?'active':'')+'"><span>'+esc(label(t.sub))+'</span><span>'+fmt(val(t))+' '+chip(cls(t))+'</span></button>').join('')||'<p class="small">Ninguna coincidencia.</p>';
 $('rank').querySelectorAll('button').forEach(b=>b.onclick=()=>choose(b.dataset.sub,true));
 $('legend').innerHTML=metric==='risk'?['R4','R3','R2','R1'].map(chip).join(' ')+' <span>R4: menor bienestar relativo · R1: mayor bienestar relativo</span>':'<span>0</span><div class="legend-scale"></div><span>100</span><span>Escala fija normalizada; gris = sin puntuación</span>';
 if(layer){layer.setStyle(style);layer.eachLayer(l=>{let t=byName.get(l.feature.properties.name);l.setTooltipContent(esc(label(t.sub))+' · '+fmt(val(t))+' · '+cls(t)+' · SIMULACIÓN')})}
 $('territory-rows').innerHTML=ts.slice().sort((a,b)=>score(a)-score(b)).map(t=>'<tr><td>'+esc(label(t.sub))+'</td><td>'+t.zone+'</td>'+scenarioDims(t).map(v=>'<td class="num">'+fmt(v)+'</td>').join('')+'<td class="num"><b>'+fmt(score(t))+'</b></td><td>'+chip(cls(t))+'</td></tr>').join('');
 if(mode==='ibp')renderIndicators();else renderSignals();
}
function renderIndicators(){const q=norm($('indicator-query').value),d=$('dim-filter').value,list=obsBySub.get(selected).filter(r=>{const c=byCode.get(r[1]);return(d==='all'||c.dim===d)&&norm(c.code+' '+c.name+' '+r[2]).includes(q)});$('table-count').textContent=list.length+' registros de '+label(selected)+' · simulación no oficial';$('indicator-rows').innerHTML=list.map(r=>{const c=byCode.get(r[1]);return '<tr><td><b>'+esc(c.code)+'</b> · '+esc(c.name)+'<br><small>'+esc(r[2])+'</small></td><td>'+esc(c.role)+'</td><td>'+esc(c.unit)+'</td>'+[r[3],r[4],r[5],r[6]].map(v=>'<td class="num">'+fmt(v)+'</td>').join('')+'<td class="num">'+(c[scenario==='base'?'wb':'we']?fmt(100*c[scenario==='base'?'wb':'we'],4)+' %':'—')+'</td></tr>'}).join('')}
function renderSignals(){const list=flags.filter(r=>!$('sentinel-only').checked||r[0]===selected);$('table-count').textContent=list.length+' pruebas positivas de 35 combinaciones simuladas';$('signal-rows').innerHTML=list.map(r=>'<tr><td>'+esc(label(r[0]))+'</td><td>'+esc(r[1]+' · '+byCode.get(r[1]).name)+'</td><td class="num">'+fmt(r[3])+'</td><td class="num">'+fmt(r[5])+' '+esc(byCode.get(r[1]).unit)+'</td><td>Prueba · no alerta real</td></tr>').join('')}
option($('metric'),'global','Índice global IBP 2.0');option($('metric'),'risk','Clasificación relativa R4–R1');names.forEach((n,i)=>option($('metric'),'dim'+i,'D0'+(i+1)+' · '+n));
if(mode==='ibp'){const keys=[...new Set(rows.map(r=>r[1]+'|'+r[2]))];for(const k of keys){const [c,s]=k.split('|');option($('metric'),k,c+' · '+byCode.get(c).name+(s==='General'?'':' · '+s))}dims($('dim-filter'));['indicator-query','dim-filter'].forEach(id=>$(id).addEventListener('input',renderIndicators));$('csv').onclick=()=>csv('IBP_2_0_SIMULACION_NO_OFICIAL.csv',['estado','periodo',...data.columns,'indicador','unidad','rol','peso_base','peso_ampliado'],rows.map(r=>[data.status,data.year,...r,byCode.get(r[1]).name,byCode.get(r[1]).unit,byCode.get(r[1]).role,byCode.get(r[1]).wb,byCode.get(r[1]).we]));}
else{$('sentinel-only').onchange=renderSignals;$('csv').onclick=()=>csv('SAT_2_0_SIMULACION_NO_OFICIAL.csv',['estado','periodo','escenario','subzona','zona','D01','D02','D03','D04','D05','IBP','clase relativa','pruebas centinela','P25','P50','P75'],ts.map(t=>[data.status,data.year,scenario,t.sub,t.zone,...scenarioDims(t),score(t),cls(t),flags.filter(r=>r[0]===t.sub).length,...cuts()]));}
$('metric').value=metric;$('metric').onchange=()=>{metric=$('metric').value;render()};$('scenario').onchange=()=>{scenario=$('scenario').value;render()};[...new Set(ts.map(t=>t.zone))].sort((a,b)=>a-b).forEach(z=>option($('zone'),z,'Zona '+z));$('zone').onchange=render;$('search').oninput=render;render();
try{
 const geo=await fetchJSON('./datos/subzonas_ibp_2026.geojson');const zones=await fetchJSON('./datos/limites_zonas_derivadas.geojson');
 if(!window.L)throw Error('No está disponible Leaflet');
 const lookup=new Map(ts.map(t=>[norm(t.sub),t.sub]));features=geo.features.map(f=>({type:'Feature',geometry:f.geometry,properties:{name:lookup.get(norm(f.properties.name))}}));
 if(features.length!==26||new Set(features.map(f=>f.properties.name)).size!==26||features.some(f=>!byName.has(f.properties.name)))throw Error('No coinciden las 26 geometrías con los nombres del catálogo simulado');
 const bounds={mainland:[[-5.2,-81.3],[1.7,-75.1]],islands:[[-1.5,-92.2],[1.9,-89.1]],all:[[-5.3,-92.3],[1.9,-75.1]]};
 map=L.map('map',{scrollWheelZoom:false,preferCanvas:true,minZoom:3,maxZoom:12});map.fitBounds(bounds.mainland,{padding:[20,20]});
 layer=L.geoJSON({type:'FeatureCollection',features},{style,onEachFeature(f,l){l.bindTooltip(esc(f.properties.name),{sticky:true});l.on('click',()=>choose(f.properties.name))}}).addTo(map);
 borderLayer=L.geoJSON(zones,{interactive:false,style:{color:'#325b79',weight:2,dashArray:'5,4',fill:false}});
 Object.keys(bounds).forEach(k=>$(k).onclick=()=>map.fitBounds(bounds[k],{padding:[20,20]}));
 $('outlines').onchange=e=>e.target.checked?borderLayer.addTo(map):map.removeLayer(borderLayer);
 render();
}catch(e){$('map').textContent='Mapa no disponible: '+e.message+'. Los resultados tabulares permanecen disponibles.'}
}catch(e){$('error').hidden=false;$('error').textContent=e.message;}
})();
