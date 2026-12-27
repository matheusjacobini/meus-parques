'use strict';
const VERSAO='1.0.0',CHAVE='meus-parques',CACHE='meus-parques-filas';
const {parques:PARQUES,atracoes:A,encerradas:ENC}=window.CATALOGO,POR=Object.fromEntries(A.map(a=>[a.id,a]));
const CURTO={epcot:'EPCOT',usf:'Studios',ioa:'Islands',epic:'Epic'};
const API={epcot:'47f90d2c-e191-4239-a466-5892ef59a88b',usf:'eb3f4560-2383-4a36-9152-6b3e5ed6bc57',ioa:'267615cc-8943-4c2a-ae2c-5da728ca591f',epic:'12dbb85b-265f-44e6-bccf-f1faa17211fc'};
const TIPO={montanha_russa:['Montanha-russa','Montanhas-russas'],simulador:['Simulador','Simuladores'],dark_ride:['Dark ride','Dark rides'],queda_livre:['Queda livre','Queda livre'],aquatica:['Aquática','Aquáticas'],giratorio:['Giratório','Giratórios'],show:['Show','Shows'],filme:['Filme','Filmes'],passeio_leve:['Passeio leve','Passeios leves'],personagens:['Personagens','Personagens'],area_interativa:['Área interativa','Áreas interativas']};
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),num=n=>String(n).replace('.',',');
const SVG={est:'<svg viewBox="0 0 24 24"><path d="m12 3 2.7 5.7 6.3.8-4.6 4.3 1.2 6.200L12 17l-5.6 3 1.2-6.200L3 9.500l6.3-.8z"/></svg>',ok:'<svg viewBox="0 0 28 28"><circle cx="14" cy="14" r="11"/><path d="m9 14.5 3.5 3.5 6.5-7.5"/></svg>',x:'<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',alca:'<svg viewBox="0 0 24 24"><path d="M5 8h14M5 12h14M5 16h14"/></svg>',gira:'<svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 1 0-2 6M20 5v6h-6"/></svg>'};

/* ---------- dados salvos ---------- */
const limpo=()=>({v:1,plano:{epcot:[],usf:[],ioa:[],epic:[]},feitas:{},instala:true});
function valida(d){ // aceita só ids conhecidos, para nunca quebrar com backup antigo
  const n=limpo();if(!d||typeof d!=='object'||!d.plano||typeof d.plano!=='object'||!d.feitas||typeof d.feitas!=='object')return null;
  for(const p in n.plano)if(Array.isArray(d.plano[p]))n.plano[p]=[...new Set(d.plano[p])].filter(i=>POR[i]?.p===p);
  for(const i in d.feitas)if(POR[i])n.feitas[i]=Number(d.feitas[i])||Date.now();
  n.instala=d.instala!==false;return n}
const le=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
let E=valida(le(CHAVE))||limpo();
function salva(){try{localStorage.setItem(CHAVE,JSON.stringify(E));return true}catch{aviso('Não consegui salvar. Libere espaço no iPhone.');return false}}
const ehFav=i=>E.plano[POR[i].p].includes(i),ehFeita=i=>!!E.feitas[i];

/* ---------- filas ao vivo ---------- */
let V=le(CACHE)||{t:0,f:{},h:{}},estado='';if(!V.f||!V.h)V={t:0,f:{},h:{}};
const norma=s=>s.replace(/[™®]/g,'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/&/g,'and').replace(/[^a-z0-9]/g,'');
const INDICE=A.map(a=>[a.id,a.p,norma(a.nome)]);
function acha(p,nome){const n=norma(nome);if(n==='missionspace')return['epcot-mission-space-orange','epcot-mission-space-green'];
  if(n==='meetspidermanandthemarvelsuperheroes')return['ioa-marvel-character-meet-up'];
  const c=INDICE.filter(x=>x[1]===p);let r=c.filter(x=>x[2]===n);
  if(!r.length)r=c.filter(x=>Math.min(x[2].length,n.length)>=10&&(x[2].startsWith(n)||n.startsWith(x[2])));return r.length===1?[r[0][0]]:[]}
const diaOrl=(d=new Date)=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York'}).format(d);
const hora=t=>new Intl.DateTimeFormat('pt-BR',{timeZone:'America/New_York',hour:'2-digit',minute:'2-digit'}).format(new Date(t));
async function pega(u){const c=new AbortController,t=setTimeout(()=>c.abort(),12000);try{const r=await fetch(u,{signal:c.signal});if(!r.ok)throw Error(r.status);return await r.json()}finally{clearTimeout(t)}}
let ocupado=false;
async function filas(manual){
  if(ocupado||(!manual&&Date.now()-V.t<240000))return;
  if(!navigator.onLine){estado='sem';if(manual)aviso('Sem internet. O resto do app funciona normalmente.');pintaVivo();return}
  ocupado=true;estado='busca';pintaVivo();const hoje=diaOrl();
  const r=await Promise.allSettled(Object.keys(API).map(async p=>{
    const j=await pega(`https://api.themeparks.wiki/v1/entity/${API[p]}/live`),f={};
    for(const x of j.liveData||[]){for(const id of acha(p,x.name||'')){const m=x.queue?.STANDBY?.waitTime,sr=x.queue?.SINGLE_RIDER?.waitTime;
      f[id]={s:x.status,m:Number.isFinite(m)?m:null,sr:Number.isFinite(sr)?sr:null,h:(x.showtimes||[]).map(s=>s.startTime).filter(s=>s&&diaOrl(new Date(s))===hoje)}}}
    for(const i in V.f)if(POR[i]?.p===p)delete V.f[i];const agora=Date.now();for(const i in f)f[i].t=agora;Object.assign(V.f,f);
    if(V.h[p]?.d!==hoje)try{const s=await pega(`https://api.themeparks.wiki/v1/entity/${API[p]}/schedule`);const o=(s.schedule||[]).find(z=>z.date===hoje&&z.type==='OPERATING');V.h[p]={d:hoje,a:o?.openingTime||null,f:o?.closingTime||null}}catch{}
  }));
  const bons=r.filter(x=>x.status==='fulfilled').length;estado=bons?'':'erro';if(bons){V.t=Date.now();try{localStorage.setItem(CACHE,JSON.stringify(V))}catch{}}
  ocupado=false;if(manual)aviso(bons===4?'Filas atualizadas':bons?'Parte dos parques não respondeu. Tente de novo em instantes.':'O serviço de filas não respondeu. Tente de novo em instantes.');
  pintaVivo();document.querySelectorAll('[data-fila]').forEach(e=>e.outerHTML=filaHtml(e.dataset.fila));if(aba==='progresso'&&bons)desenha()}
const vivo=i=>{const v=V.f[i];return v&&Date.now()-v.t<7200000?v:null}; // passa de 2 h, some
function filaHtml(i){const v=vivo(i);let c='',t='';
  if(v){if(v.s==='OPERATING'&&v.m!=null)t=`<strong>${v.m}</strong>min`;else if(v.s==='DOWN')t='Parada<br>agora';else if((v.s==='CLOSED'||v.s==='REFURBISHMENT')&&!['show','personagens','filme'].includes(POR[i].tipo))t='Fechada<br>agora';if(Date.now()-v.t>1200000)c=' velha'}
  return `<span class="fila${c}" data-fila="${i}">${t}</span>`}
function vivoTxt(){if(estado==='busca')return'Atualizando filas';if(!V.t)return estado==='erro'?'Filas indisponíveis':'Buscar filas';const m=Math.round((Date.now()-V.t)/60000);
  return m<2?'Filas de agora':m<60?`Filas de ${m} min atrás`:m<120?'Filas de mais de 1 h atrás':'Atualizar filas'}
function pintaVivo(){const e=$('.vivo');if(e)e.innerHTML=SVG.gira+`<span>${vivoTxt()}</span>`}

/* ---------- céu ---------- */
const semente=(s,k)=>{let h=k;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;h^=h>>>15;h=Math.imul(h,2246822519);h^=h>>>13;h=Math.imul(h,3266489917);h^=h>>>16;return(h>>>0)%1000/1000};
function ceu(){let h='';for(let i=0;i<34;i++)h+=`<i class="est" style="left:${semente('x'+i*7,99)*100}%;top:${semente('y'+i*13,7)*100}%"></i>`;
  for(const a of A){const f=ehFav(a.id),d=ehFeita(a.id);if(!f&&!d)continue;const pos=`left:${4+semente(a.id,31)*92}%;top:${8+semente(a.id,77)*80}%`;
    h+=d?`<svg class="fogo" data-p="${a.p}" style="${pos}" viewBox="0 0 44 44"><path d="M22 15V5M22 39V29M15 22H5M39 22H29M17 17l-7-7M34 34l-7-7M17 27l-7 7M34 10l-7 7M19.3 15.5 15.5 6.300M28.5 37.700l-3.8-9.200M15.5 24.700l-9.2 3.800M37.7 15.500l-9.2 3.8"/></svg>`:`<i class="est fav" data-p="${a.p}" style="${pos}"></i>`}
  $('#estrelas').innerHTML=h}
function estoura(el,p){if(!el||matchMedia('(prefers-reduced-motion:reduce)').matches)return;const r=el.getBoundingClientRect();
  for(let i=0;i<18;i++){const s=document.createElement('i');s.className='faisca';s.dataset.p=p;if(i%3===0)s.style.background='#fff';s.style.left=r.left+r.width/2-3+'px';s.style.top=r.top+r.height/2-3+'px';document.body.append(s);
    const g=i/18*6.283,d=46+i%3*20;s.animate([{transform:'none',opacity:1},{transform:`translate(${Math.cos(g)*d}px,${Math.sin(g)*d+16}px) scale(.2)`,opacity:0}],{duration:750,easing:'cubic-bezier(.1,.7,.3,1)'}).onfinish=()=>s.remove()}}

/* ---------- ações ---------- */
const AV=$('#aviso');let tAviso;function aviso(t,desfaz){const e=AV;clearTimeout(tAviso);e.innerHTML=`<div><span>${esc(t)}</span>${desfaz?'<button>Desfazer</button>':''}</div>`;const pai=$('#detalhe').open?$('#detalhe'):document.body;pai.append(e);
  if(desfaz)e.querySelector('button').onclick=()=>{e.innerHTML='';desfaz()};tAviso=setTimeout(()=>e.innerHTML='',desfaz?6000:3200)}
const foto=()=>JSON.stringify({plano:E.plano,feitas:E.feitas}),volta=s=>{Object.assign(E,JSON.parse(s));salva();desenha()};
function sincroniza(i){document.querySelectorAll(`[data-id="${i}"]`).forEach(e=>{const f=e.querySelector('.fav'),o=e.querySelector('.feito');
  if(f){f.setAttribute('aria-pressed',ehFav(i))}if(o){o.setAttribute('aria-pressed',ehFeita(i))}e.classList.toggle('ok',ehFeita(i))});ceu()}
function favorita(i){const l=E.plano[POR[i].p],k=l.indexOf(i),antes=foto();if(k<0)l.push(i);else l.splice(k,1);salva();sincroniza(i);if(k>=0){if(aba==='plano')desenha();aviso('Tirada do plano',()=>volta(antes))}else{if(aba!=='lista')desenha();aviso(`No plano do ${CURTO[POR[i].p]}`)}}
function feita(i,el){if(ehFeita(i))delete E.feitas[i];else{E.feitas[i]=Date.now();estoura(el,POR[i].p)}salva();sincroniza(i);if(aba!=='lista')setTimeout(desenha,ehFeita(i)?450:0)}

/* ---------- telas ---------- */
let aba='lista',F={parque:'',tipo:'',mostra:'voce',ordem:'voce',busca:''},pPlano='epcot';
const ui=le(CHAVE+'-tela');if(ui){aba=['lista','plano','progresso'].includes(ui.aba)?ui.aba:aba;Object.assign(F,ui.F||{},{busca:''});if(API[ui.pPlano])pPlano=ui.pPlano;if(F.parque&&!API[F.parque])F.parque='';if(F.tipo&&!TIPO[F.tipo])F.tipo=''}
const lembra=()=>{try{localStorage.setItem(CHAVE+'-tela',JSON.stringify({aba,F,pPlano}))}catch{}};
const alerta=a=>a.status==='fechada'?'Fechada na sua viagem':a.status==='confirmar'?'Confirme antes de ir':'';
function filtra(){const q=norma(F.busca);const l=A.filter(a=>(!F.parque||a.p===F.parque)&&(!F.tipo||a.tipo===F.tipo)&&(!q||norma(a.nome+a.area+TIPO[a.tipo][0]).includes(q))&&(q||F.mostra==='todas'||F.mostra==='voce'&&a.nota>=5.5||F.mostra==='fav'&&ehFav(a.id)||F.mostra==='fazer'&&!ehFeita(a.id)&&a.status!=='fechada'||F.mostra==='feitas'&&ehFeita(a.id)));
  const fila=a=>{const v=vivo(a.id);return v&&v.s==='OPERATING'&&v.m!=null?v.m:9999};
  return l.sort(F.ordem==='nome'?(a,b)=>a.nome.localeCompare(b.nome,'pt'):F.ordem==='fila'?(a,b)=>fila(a)-fila(b)||b.nota-a.nota:F.ordem==='radical'?(a,b)=>b.int-a.int||b.nota-a.nota:(a,b)=>b.nota-a.nota)}
const btFeito=a=>`<button class="ico feito" data-ac="feita" aria-pressed="${ehFeita(a.id)}" aria-label="Feita: ${esc(a.nome)}">${SVG.ok}</button>`;
const btFav=a=>`<button class="ico fav" data-ac="fav" aria-pressed="${ehFav(a.id)}" aria-label="Favorita: ${esc(a.nome)}">${SVG.est}</button>`;
const linha=a=>`<li class="item${ehFeita(a.id)?' ok':''}" data-id="${a.id}" data-p="${a.p}">${btFeito(a)}<button class="abre" data-ac="abre"><b>${esc(a.nome)}</b><small><i>${CURTO[a.p]}</i>, ${TIPO[a.tipo][0].toLowerCase()}</small>${alerta(a)?`<em>${alerta(a)}</em>`:''}</button>${filaHtml(a.id)}${btFav(a)}</li>`;
const op=(v,o)=>o.map(([k,t])=>`<option value="${k}"${v===k?' selected':''}>${t}</option>`).join('');
const parquesHtml=(sel,ac)=>`<div class="parques" role="group" aria-label="Parque">${PARQUES.map(p=>`<button data-ac="${ac}" data-v="${p.id}" data-p="${p.id}" aria-pressed="${sel===p.id}" aria-label="${esc(p.nome)}">${CURTO[p.id]}</button>`).join('')}</div>`;
const topo=t=>`<div class="topo"><h1>${t}</h1><button class="vivo" data-ac="vivo">${SVG.gira}<span>${vivoTxt()}</span></button></div>`;
function lista(){const inst=E.instala&&!(navigator.standalone||matchMedia('(display-mode:standalone)').matches);
  $('#tela').innerHTML=(inst?`<div class="instala">Instale antes de marcar qualquer coisa: no Safari, toque em Compartilhar e depois em Adicionar à Tela de Início. O app instalado guarda os dados separados do navegador.<br><button data-ac="instala">Entendi</button></div>`:'')+topo('Atrações')+`<input class="busca" type="search" placeholder="Buscar atração" aria-label="Buscar atração" value="${esc(F.busca)}" autocomplete="off" enterkeyhint="search">
  <div class="filtros">${parquesHtml(F.parque,'parque')}<div class="tipos" role="group" aria-label="Tipo">${[['','Todos os tipos'],...Object.entries(TIPO).map(([k,v])=>[k,v[1]])].map(([k,t])=>`<button data-ac="tipo" data-v="${k}" aria-pressed="${F.tipo===k}">${t}</button>`).join('')}</div></div>
  <div class="ajustes"><label>Mostrar<select id="mostra">${op(F.mostra,[['voce','Para mim'],['todas','Todas'],['fav','Favoritas'],['fazer','Ainda não fiz'],['feitas','Já fiz']])}</select></label><label>Ordenar por<select id="ordem">${op(F.ordem,[['voce','Nota para mim'],['radical','Mais radicais'],['fila','Menor fila agora'],['nome','Nome']])}</select></label></div><div id="res"></div>`;resultado()}
function resultado(){const l=filtra(),n=l.length;$('#res').innerHTML=`<p class="conta" role="status">${n} ${n===1?'atração':'atrações'}${F.mostra==='voce'&&!F.busca?`. <button class="link" data-ac="todas">Ver todas</button>`:''}</p>`+(n?`<ul class="itens">${l.map(linha).join('')}</ul>`:`<div class="vazio"><h2>Nada com esses filtros</h2><p>${F.mostra==='fav'?'Toque na estrela de uma atração para ela aparecer aqui.':'Mude o tipo ou o parque, ou limpe tudo.'}</p><button class="bt" data-ac="limpa">Limpar filtros</button></div>`)}
function plano(){const p=PARQUES.find(x=>x.id===pPlano),ids=E.plano[pPlano],faz=ids.filter(i=>!ehFeita(i)),fez=ids.filter(ehFeita),imp=A.filter(a=>a.p===pPlano&&a.nota>=7.5&&a.status!=='fechada');
  $('#tela').innerHTML=topo('Meu plano')+`<div class="filtros">${parquesHtml(pPlano,'pplano')}</div>`+(ids.length?`<div class="acoes"><button class="bt" data-ac="sugere"${faz.length<2?' disabled':''}>Sugerir ordem</button></div><p class="dica">Segure as três linhas e arraste para mudar a ordem. A sugestão põe as filas mais longas primeiro e os shows no fim.</p>
   <ul class="itens plano" id="ordenavel">${faz.map((i,k)=>{const a=POR[i];return`<li class="item" data-id="${i}" data-p="${a.p}">${btFeito(a)}<button class="abre" data-ac="abre"><b><span class="ordem">${k+1}</span>${esc(a.nome)}</b><small>${esc(a.area.split(' - ').pop())}</small>${alerta(a)?`<em>${alerta(a)}</em>`:''}</button>${filaHtml(i)}<button class="ico alca" aria-label="Mover ${esc(a.nome)}. Use as setas para cima e para baixo.">${SVG.alca}</button></li>`}).join('')}</ul>${faz.length?'':'<div class="vazio"><h2>Plano completo</h2><p>Você fez tudo o que planejou neste parque.</p></div>'}
   ${fez.length?`<h2 class="sec">Já fiz</h2><ul class="itens">${fez.map(i=>linha(POR[i])).join('')}</ul>`:''}`
  :`<div class="vazio"><h2>Nada planejado no ${esc(CURTO[pPlano])}</h2><p>Escolha atrações pela estrela na lista ou comece pelas que mais combinam com você.</p><div class="acoes"><button class="bt pri" data-ac="imperd">Adicionar as ${imp.length} melhores para mim</button><button class="bt" data-ac="irlista">Escolher na lista</button></div></div>`)}
function progresso(){const fs=A.filter(a=>ehFeita(a.id)).length;
  $('#tela').innerHTML=topo('Progresso')+`<p class="dica">${fs?`${fs} ${fs===1?'atração feita':'atrações feitas'}. `:''}No céu, cada favorita é uma estrela. Quando você faz a atração, ela vira um fogo de artifício.</p>`+
  PARQUES.map(p=>{const fav=E.plano[p.id],d=fav.filter(ehFeita).length,ex=A.filter(a=>a.p===p.id&&ehFeita(a.id)&&!fav.includes(a.id)).length,h=V.h[p.id],ho=h&&h.d===diaOrl()&&h.a?`Hoje: ${hora(h.a)} às ${hora(h.f)}`:'';
   return`<section class="par" data-p="${p.id}"><h3>${esc(p.nome)}</h3><strong>${fav.length?`${d} de ${fav.length}`:''}</strong><p>${fav.length?'favoritas feitas':'Nenhuma favorita ainda'}${ex?`, mais ${ex} fora do plano`:''}</p><p>${ho}</p><div class="barra"><i style="width:${fav.length?d/fav.length*100:0}%"></i></div></section>`}).join('')+
  `<h2 class="sec">Backup</h2><p class="dica">Seus dados ficam só neste aparelho. Guarde uma cópia antes da viagem e no fim de cada dia.</p><div class="acoes"><button class="bt pri" data-ac="exporta">Salvar cópia</button><button class="bt" data-ac="importa">Restaurar cópia</button></div>
  <h2 class="sec">Já encerradas</h2><p class="dica">${ENC.map(x=>esc(x.nome)).join(', ')}. Se vir alguma delas em guias antigos, ela não estará funcionando na sua viagem.</p>
  <h2 class="sec">Sobre</h2><p class="dica">Filas e horários: <a href="https://themeparks.wiki" target="_blank" rel="noopener" style="color:var(--ouro)">ThemeParks.wiki</a>. Notas: TouringPlans e estimativa do Claude. Catálogo ${esc(window.CATALOGO.versao)}, de 27/12/2026. App pessoal, sem vínculo com Disney ou Universal. Versão ${VERSAO}.</p>`}
function desenha(){document.body.dataset.aba=aba;document.querySelectorAll('#abas button').forEach(b=>b.dataset.aba===aba?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));({lista,plano,progresso})[aba]();ceu();lembra()}

const SR={sim:'Sim',nao:'Não',as_vezes:'Às vezes',nao_confirmado:'Não confirmado'};
function detalhe(i){const a=POR[i],v=vivo(i),d=[];const put=(t,x,s)=>x!=null&&x!==''&&d.push(`<div><dt>${t}</dt><dd>${x}${s?`<small>${s}</small>`:''}</dd></div>`);
  put('Para você',num(a.nota)+' de 10');put('Intensidade',a.int+' de 5');
  put(a.ref.tipo==='publico'?'Nota do público':'Nota dos especialistas',a.ref.valor?num(a.ref.valor)+' de 5':'Sem nota',a.nav?a.nav.toLocaleString('pt-BR')+' avaliações':'');
  put('Altura mínima',a.alt?num((a.alt/100).toFixed(2))+' m':'Livre ou não informada');
  if(v?.s==='OPERATING'&&v.m!=null)put('Fila agora',v.m+' min',v.sr!=null?`Single rider: ${v.sr} min`:'às '+hora(v.t)+' em Orlando');put('Fila média em 2026',a.fila?a.fila+' min':null,a.pico?`Pico médio: ${a.pico} min`:'');
  put('Velocidade máxima',a.kmh?a.kmh+' km/h':null);put('Inversões',a.inv);put('Fura-fila',a.ff?esc(a.ff[0].toUpperCase()+a.ff.slice(1)):null);if(!['show','filme','personagens','area_interativa'].includes(a.tipo))put('Single rider',SR[a.sr]);
  const prox=(v?.h||[]).filter(h=>new Date(h)>Date.now()).map(hora);if(prox.length)put('Próximas sessões hoje',prox.slice(0,6).join(', '));
  $('#detalhe').innerHTML=`<div data-p="${a.p}" data-id="${i}"><div class="dc"><div class="dtopo"><div><h2 id="d-nome">${esc(a.nome)}</h2><p>${esc(PARQUES.find(p=>p.id===a.p).nome)}</p></div><button class="ico" data-ac="fecha" aria-label="Fechar">${SVG.x}</button></div>
  <small style="color:var(--suave)">${TIPO[a.tipo][0]} em ${esc(a.area)}</small><p class="porque">${esc(a.motivo)}</p>${a.fech.length||a.status!=='aberta'?`<div class="alerta">${alerta(a)?`<strong>${alerta(a)}.</strong> `:''}${a.fech.map(f=>(f.i?`De ${data(f.i)} a ${data(f.f)}: `:'')+esc(f.n)).join('<br>')}</div>`:''}${a.obs?`<p class="dica" style="font-size:15px">${esc(a.obs)}</p>`:''}<dl>${d.join('')}</dl></div>
  <div class="dacoes"><button class="bt" data-ac="dfav">${ehFav(i)?'Tirar do plano':'Pôr no plano'}</button><button class="bt pri" data-ac="dfeita">${ehFeita(i)?'Desmarcar feita':'Marcar como feita'}</button></div></div>`;
  if(!$('#detalhe').open)$('#detalhe').showModal();$('#detalhe').append(AV);$('#detalhe').scrollTop=0}
const data=s=>s.split('-').reverse().join('/');

/* ---------- plano: ordem ---------- */
function gravaOrdem(ids){E.plano[pPlano]=[...ids,...E.plano[pPlano].filter(ehFeita)];salva()}
function numera(){document.querySelectorAll('#ordenavel .ordem').forEach((e,k)=>e.textContent=k+1)}
const idsTela=()=>[...document.querySelectorAll('#ordenavel>.item')].map(e=>e.dataset.id);
function sugere(){const antes=foto(),calmo=t=>['show','personagens','filme','area_interativa'].includes(t);
  const peso=i=>{const a=POR[i];return a.status==='fechada'?-999:(calmo(a.tipo)?-100:0)+(a.fila??Math.min(a.nota*5,V.f[i]?.m??99))};
  gravaOrdem(E.plano[pPlano].filter(i=>!ehFeita(i)).sort((x,y)=>peso(y)-peso(x)));desenha();aviso('Ordem sugerida aplicada',()=>volta(antes))}
document.addEventListener('pointerdown',ev=>{const al=ev.target.closest('.alca');if(!al||ev.button)return;ev.preventDefault();const el=al.closest('.item'),ul=el.parentElement;let y0=ev.clientY+scrollY,y=ev.clientY,vivo=true;el.classList.add('arrasta');al.setPointerCapture(ev.pointerId);
  const poe=()=>{const pos=y+scrollY;let d=pos-y0;const pr=el.previousElementSibling,nx=el.nextElementSibling;
    if(nx&&d>nx.offsetHeight/2){y0+=nx.offsetHeight;el.before(nx);numera()}else if(pr&&d<-pr.offsetHeight/2){y0-=pr.offsetHeight;el.after(pr);numera()}el.style.transform=`translateY(${pos-y0}px)`};
  const passo=()=>{if(!vivo)return;const v=y<120?-7:y>innerHeight-150?7:0;if(v){scrollBy(0,v);poe()}requestAnimationFrame(passo)};
  const mv=e=>{y=e.clientY;poe()},fim=()=>{vivo=false;el.classList.remove('arrasta');el.style.transform='';al.removeEventListener('pointermove',mv);gravaOrdem(idsTela())};
  al.addEventListener('pointermove',mv);al.addEventListener('lostpointercapture',fim,{once:true});requestAnimationFrame(passo)});
document.addEventListener('keydown',ev=>{const al=ev.target.closest?.('.alca');if(!al||!/^Arrow(Up|Down)$/.test(ev.key))return;ev.preventDefault();const el=al.closest('.item'),o=ev.key==='ArrowUp'?el.previousElementSibling:el.nextElementSibling;if(!o)return;ev.key==='ArrowUp'?o.before(el):o.after(el);numera();gravaOrdem(idsTela());al.focus()});

/* ---------- backup ---------- */
async function exporta(){const nome=`meus-parques-backup-${diaOrl()}.json`,txt=JSON.stringify({app:'meus-parques',versao:VERSAO,...E},null,1),f=new File([txt],nome,{type:'application/json'});
  if(navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f]})}catch(e){if(e.name!=='AbortError')aviso('Não consegui abrir o compartilhamento. Tente de novo.')}return}
  const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=nome;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);aviso('Cópia salva')}
$('#arquivo').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;let d=null;try{d=JSON.parse(await f.text())}catch{}const n=d?.app==='meus-parques'?valida(d):null;if(!n)return aviso('Este arquivo não é uma cópia do Meus Parques.');const antes=foto();E={...n,instala:E.instala};salva();desenha();aviso('Cópia restaurada',()=>volta(antes))};

/* ---------- eventos ---------- */
document.addEventListener('click',ev=>{const n=ev.target.closest('#abas button');if(n){aba=n.dataset.aba;desenha();scrollTo(0,0);$('#tela').focus({preventScroll:true});filas();return}
  const b=ev.target.closest('[data-ac]');if(!b){if(ev.target===$('#detalhe'))$('#detalhe').close();return}const i=b.closest('[data-id]')?.dataset.id,v=b.dataset.v;
  const filtro=()=>{b.parentElement.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x.dataset.v===(b.dataset.ac==='tipo'?F.tipo:F.parque)));resultado();lembra();const y=$('.filtros').offsetTop;if(scrollY>y)scrollTo(0,y)};
  ({abre:()=>detalhe(i),fecha:()=>$('#detalhe').close(),fav:()=>favorita(i),feita:()=>feita(i,b),dfav:()=>{favorita(i);if($('#detalhe').open)detalhe(i)},dfeita:()=>{const f=!ehFeita(i);feita(i,null);$('#detalhe').close();if(f){estoura($('#ceu'),POR[i].p);aviso('Marcada como feita')}},
    parque:()=>{F.parque=F.parque===v?'':v;filtro()},tipo:()=>{F.tipo=v;filtro()},todas:()=>{F.mostra='todas';$('#mostra').value='todas';resultado();lembra()},limpa:()=>{F={...F,parque:'',tipo:'',mostra:'todas',busca:''};desenha()},
    pplano:()=>{pPlano=v;desenha()},sugere,imperd:()=>{const a0=foto();E.plano[pPlano]=A.filter(a=>a.p===pPlano&&a.nota>=7.5&&a.status!=='fechada').map(a=>a.id);salva();desenha();aviso('Adicionadas ao plano',()=>volta(a0))},irlista:()=>{F={...F,parque:pPlano,tipo:'',busca:''};aba='lista';desenha();scrollTo(0,0)},
    vivo:()=>filas(true),exporta,importa:()=>$('#arquivo').click(),instala:()=>{E.instala=false;salva();desenha()}})[b.dataset.ac]?.()});
$('#detalhe').addEventListener('close',()=>{document.body.append(AV)});
document.addEventListener('input',e=>{if(e.target.matches('.busca')){F.busca=e.target.value;resultado()}});
document.addEventListener('change',e=>{if(e.target.id==='mostra'||e.target.id==='ordem'){F[e.target.id]=e.target.value;resultado();lembra()}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){pintaVivo();filas()}});addEventListener('online',()=>filas());
setInterval(()=>{if(!document.hidden){pintaVivo();filas()}},60000);
desenha();filas();navigator.storage?.persist?.();
if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js').catch(()=>{});
