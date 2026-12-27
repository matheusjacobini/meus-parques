'use strict';
const VERSAO='1.2.0',CHAVE='meus-parques',CACHE='meus-parques-filas';
const {parques:PARQUES,atracoes:A,encerradas:ENC}=window.CATALOGO,POR=Object.fromEntries(A.map(a=>[a.id,a]));
const CURTO={epcot:'EPCOT',usf:'Studios',ioa:'Islands',epic:'Epic'};
const API={epcot:'47f90d2c-e191-4239-a466-5892ef59a88b',usf:'eb3f4560-2383-4a36-9152-6b3e5ed6bc57',ioa:'267615cc-8943-4c2a-ae2c-5da728ca591f',epic:'12dbb85b-265f-44e6-bccf-f1faa17211fc'};
const TIPO={montanha_russa:['Montanha-russa','Montanhas-russas'],simulador:['Simulador','Simuladores'],dark_ride:['Dark ride','Dark rides'],queda_livre:['Queda livre','Queda livre'],aquatica:['Aquática','Aquáticas'],giratorio:['Giratório','Giratórios'],show:['Show','Shows'],filme:['Filme','Filmes'],passeio_leve:['Passeio leve','Passeios leves'],personagens:['Personagens','Personagens'],area_interativa:['Área interativa','Áreas interativas']};
const CALMO=['show','personagens','filme','area_interativa'];
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),num=n=>String(n).replace('.',',');
const SVG={est:'<svg viewBox="0 0 24 24"><path d="m12 3 2.7 5.7 6.3.8-4.6 4.3 1.2 6.200L12 17l-5.6 3 1.2-6.200L3 9.500l6.3-.8z"/></svg>',ok:'<svg viewBox="0 0 28 28"><circle cx="14" cy="14" r="11"/><path d="m9 14.5 3.5 3.5 6.5-7.5"/></svg>',x:'<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',alca:'<svg viewBox="0 0 24 24"><path d="M5 8h14M5 12h14M5 16h14"/></svg>',mira:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="6"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></svg>',gira:'<svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 1 0-2 6M20 5v6h-6"/></svg>'};

/* ---------- dados salvos ---------- */
const limpo=()=>({v:1,plano:{epcot:[],usf:[],ioa:[],epic:[]},feitas:{},instala:true});
function valida(d){ // aceita só ids conhecidos, para nunca quebrar com backup antigo
  const n=limpo();if(!d||typeof d!=='object'||!d.plano||typeof d.plano!=='object'||!d.feitas||typeof d.feitas!=='object')return null;
  for(const p in n.plano)if(Array.isArray(d.plano[p]))n.plano[p]=[...new Set(d.plano[p])].filter(i=>POR[i]?.p===p);
  for(const i in d.feitas)if(POR[i])n.feitas[i]=Number(d.feitas[i])||Date.now();
  n.instala=d.instala!==false;n.gps=d.gps===true;return n}
const le=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
let E=valida(le(CHAVE))||limpo();
function salva(){try{localStorage.setItem(CHAVE,JSON.stringify(E));return true}catch{aviso('Não consegui salvar. Libere espaço no iPhone.');return false}}
const ehFav=i=>E.plano[POR[i].p].includes(i),ehFeita=i=>!!E.feitas[i];

/* ---------- filas ao vivo ---------- */
let V=le(CACHE)||{t:0,f:{},h:{}},estado='';if(!V.f||!V.h)V={t:0,f:{},h:{}};
const norma=s=>s.replace(/[™®]/g,'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/&/g,'and').replace(/[^a-z0-9]/g,'');
const INDICE=A.map(a=>[a.id,a.p,norma(a.nome)]);
function acha(p,nome){const n=norma(nome);if(n==='missionspace')return['epcot-mission-space-orange','epcot-mission-space-green'];
  if(n==='meetmarioandluigi')return['epic-meet-mario-luigi-peach-toad-and-donkey-kong'];if(n==='meetspidermanandthemarvelsuperheroes')return['ioa-marvel-character-meet-up'];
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
      f[id]={s:x.status,m:Number.isFinite(m)?m:null,sr:Number.isFinite(sr)?sr:null,h:(x.showtimes||[]).filter(s=>s.startTime&&(!s.endTime||new Date(s.endTime)-new Date(s.startTime)<36e5)).map(s=>s.startTime).filter(s=>s&&diaOrl(new Date(s))===hoje)}}}
    for(const i in V.f)if(POR[i]?.p===p)delete V.f[i];const agora=Date.now();for(const i in f)f[i].t=agora;Object.assign(V.f,f);
    if(V.h[p]?.d!==hoje)try{const s=await pega(`https://api.themeparks.wiki/v1/entity/${API[p]}/schedule`);const o=(s.schedule||[]).find(z=>z.date===hoje&&z.type==='OPERATING');V.h[p]={d:hoje,a:o?.openingTime||null,f:o?.closingTime||null}}catch{}
  }));
  const bons=r.filter(x=>x.status==='fulfilled').length;estado=bons?'':'erro';if(bons){V.t=Date.now();try{localStorage.setItem(CACHE,JSON.stringify(V))}catch{}}
  ocupado=false;if(manual)aviso(bons===4?'Filas atualizadas':bons?'Parte dos parques não respondeu. Tente de novo em instantes.':'O serviço de filas não respondeu. Tente de novo em instantes.');
  pintaVivo();document.querySelectorAll('[data-fila]').forEach(e=>e.outerHTML=filaHtml(e.dataset.fila));if(aba==='progresso'&&bons)desenha();if($('#detalhe').open&&$('#detalhe .agora'))eAgora()}
const proxima=i=>{const t=(V.f[i]?.h||[]).map(h=>+new Date(h)).filter(t=>t>Date.now()&&diaOrl(new Date(t))===diaOrl()).sort((a,b)=>a-b)[0];return t?{t,m:Math.round((t-Date.now())/60000)}:null};
const emMin=m=>m<1?'agora':m<60?`em ${m} min`:`em ${Math.floor(m/60)} h${m%60?' '+m%60:''}`;
function sessaoHtml(i){const n=CALMO.includes(POR[i].tipo)?proxima(i):null,acabou=!n&&(V.f[i]?.h||[]).some(h=>diaOrl(new Date(h))===diaOrl());return `<small class="sessao${n&&n.m<=30?' quente':''}" data-sessao="${i}">${n?`Sessão às ${hora(n.t)}, ${emMin(n.m)}`:acabou?'Sem mais sessões hoje':''}</small>`}
const vivo=i=>{const v=V.f[i];return v&&Date.now()-v.t<7200000?v:null}; // passa de 2 h, some
function filaHtml(i){const v=vivo(i);let c='',t='';
  if(v){if(v.s==='OPERATING'&&v.m!=null)t=`<strong>${v.m}</strong>min`;else if(v.s==='DOWN')t='Parada<br>agora';else if((v.s==='CLOSED'||v.s==='REFURBISHMENT')&&!['show','personagens','filme'].includes(POR[i].tipo))t='Fechada<br>agora';if(Date.now()-v.t>1200000)c=' velha'}
  return `<span class="fila${c}" data-fila="${i}">${t}</span>`}
function vivoTxt(){if(estado==='busca')return'Atualizando filas';if(!V.t)return estado==='erro'?'Filas indisponíveis':'Buscar filas';const m=Math.round((Date.now()-V.t)/60000);
  return m<2?'Filas de agora':m<60?`Filas de ${m} min atrás`:m<120?'Filas de mais de 1 h atrás':'Atualizar filas'}
function pintaVivo(){document.querySelectorAll('[data-sessao]').forEach(e=>e.outerHTML=sessaoHtml(e.dataset.sessao));avisaSessao();const e=$('.vivo');if(e)e.innerHTML=SVG.gira+`<span>${vivoTxt()}</span>`}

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
const ui=le(CHAVE+'-tela');if(ui){aba=['lista','plano','mapa','progresso'].includes(ui.aba)?ui.aba:aba;Object.assign(F,ui.F||{},{busca:''});if(API[ui.pPlano])pPlano=ui.pPlano;if(F.parque&&!API[F.parque])F.parque='';if(F.tipo&&!TIPO[F.tipo])F.tipo=''}
const lembra=()=>{try{localStorage.setItem(CHAVE+'-tela',JSON.stringify({aba,F,pPlano}))}catch{}};
const alerta=a=>a.status==='fechada'?'Fechada na sua viagem':a.status==='confirmar'?'Confirme antes de ir':'';
function filtra(){const q=norma(F.busca);const l=A.filter(a=>(!F.parque||a.p===F.parque)&&(!F.tipo||a.tipo===F.tipo)&&(!q||norma(a.nome+a.area+TIPO[a.tipo][0]).includes(q))&&(q||F.mostra==='todas'||F.mostra==='voce'&&a.nota>=5.5||F.mostra==='fav'&&ehFav(a.id)||F.mostra==='fazer'&&!ehFeita(a.id)&&a.status!=='fechada'||F.mostra==='feitas'&&ehFeita(a.id)));
  const fila=a=>{const v=vivo(a.id);return v&&v.s==='OPERATING'&&v.m!=null?v.m:9999};
  return l.sort(F.ordem==='nome'?(a,b)=>a.nome.localeCompare(b.nome,'pt'):F.ordem==='fila'?(a,b)=>fila(a)-fila(b)||b.nota-a.nota:F.ordem==='radical'?(a,b)=>b.int-a.int||b.nota-a.nota:(a,b)=>b.nota-a.nota)}
const btFeito=a=>`<button class="ico feito" data-ac="feita" aria-pressed="${ehFeita(a.id)}" aria-label="Feita: ${esc(a.nome)}">${SVG.ok}</button>`;
const btFav=a=>`<button class="ico fav" data-ac="fav" aria-pressed="${ehFav(a.id)}" aria-label="Favorita: ${esc(a.nome)}">${SVG.est}</button>`;
const linha=a=>`<li class="item${ehFeita(a.id)?' ok':''}" data-id="${a.id}" data-p="${a.p}">${btFeito(a)}<button class="abre" data-ac="abre"><b>${esc(a.nome)}</b><small><i>${CURTO[a.p]}</i>, ${TIPO[a.tipo][0].toLowerCase()}</small>${sessaoHtml(a.id)}${alerta(a)?`<em>${alerta(a)}</em>`:''}</button>${filaHtml(a.id)}${btFav(a)}</li>`;
const op=(v,o)=>o.map(([k,t])=>`<option value="${k}"${v===k?' selected':''}>${t}</option>`).join('');
const parquesHtml=(sel,ac)=>`<div class="parques" role="group" aria-label="Parque">${PARQUES.map(p=>`<button data-ac="${ac}" data-v="${p.id}" data-p="${p.id}" aria-pressed="${sel===p.id}" aria-label="${esc(p.nome)}">${CURTO[p.id]}</button>`).join('')}</div>`;
const topo=t=>`<div class="topo"><h1>${t}</h1><button class="vivo" data-ac="vivo">${SVG.gira}<span>${vivoTxt()}</span></button></div>`;
function lista(){const inst=E.instala&&!(navigator.standalone||matchMedia('(display-mode:standalone)').matches);
  $('#tela').innerHTML=(inst?`<div class="instala">Instale antes de marcar qualquer coisa: no Safari, toque em Compartilhar e depois em Adicionar à Tela de Início. O app instalado guarda os dados separados do navegador.<br><button data-ac="instala">Entendi</button></div>`:'')+topo('Atrações')+`<input class="busca" type="search" placeholder="Buscar atração" aria-label="Buscar atração" value="${esc(F.busca)}" autocomplete="off" enterkeyhint="search">
  <div class="filtros">${parquesHtml(F.parque,'parque')}<div class="tipos" role="group" aria-label="Tipo">${[['','Todos os tipos'],...Object.entries(TIPO).map(([k,v])=>[k,v[1]])].map(([k,t])=>`<button data-ac="tipo" data-v="${k}" aria-pressed="${F.tipo===k}">${t}</button>`).join('')}</div></div>
  <div class="ajustes"><label>Mostrar<select id="mostra">${op(F.mostra,[['voce','Para mim'],['todas','Todas'],['fav','Favoritas'],['fazer','Ainda não fiz'],['feitas','Já fiz']])}</select></label><label>Ordenar por<select id="ordem">${op(F.ordem,[['voce','Nota para mim'],['radical','Mais radicais'],['fila','Menor fila agora'],['nome','Nome']])}</select></label></div><div id="res"></div>`;resultado()}
function resultado(){const l=filtra(),n=l.length;$('#res').innerHTML=`<p class="conta" role="status">${n} ${n===1?'atração':'atrações'}${F.mostra==='voce'&&!F.busca?`. <button class="link" data-ac="todas">Ver todas</button>`:''}</p>`+(n?`<ul class="itens">${l.map(linha).join('')}</ul>`:`<div class="vazio"><h2>Nada com esses filtros</h2><p>${F.mostra==='fav'?'Toque na estrela de uma atração para ela aparecer aqui.':'Mude o tipo ou o parque, ou limpe tudo.'}</p><button class="bt" data-ac="limpa">Limpar filtros</button></div>`)}
function plano(){const p=PARQUES.find(x=>x.id===pPlano),ids=E.plano[pPlano],faz=ids.filter(i=>!ehFeita(i)),fez=ids.filter(ehFeita),imp=A.filter(a=>a.p===pPlano&&a.nota>=7.5&&a.status!=='fechada');
  const la=faz.map((i,k)=>k?minutos(POR[faz[k-1]].loc,POR[i].loc,pPlano):null);
  $('#tela').innerHTML=topo('Meu plano')+`<div class="filtros">${parquesHtml(pPlano,'pplano')}</div><button class="bt pri largo" data-ac="agora">E agora?</button>`+(ids.length?`<div class="ajustes"><label>Reordenar por<select id="reordena"${faz.length<2?' disabled':''}><option value="">Minha ordem atual</option>${ORDENS.map(([k,t])=>`<option value="${k}">${t}</option>`).join('')}</select></label></div><p class="dica">Ou segure as três linhas e arraste.</p>
   <ul class="itens plano" id="ordenavel">${faz.map((i,k)=>{const a=POR[i];return`<li class="item" data-id="${i}" data-p="${a.p}">${btFeito(a)}<button class="abre" data-ac="abre"><b><span class="ordem">${k+1}</span>${esc(a.nome)}</b><small>${esc(a.area.split(' - ').pop())}</small>${la[k]!=null?`<small class="anda">${la[k]<1?'Ao lado da anterior':`${la[k]} min a pé da anterior`}</small>`:''}${sessaoHtml(i)}${alerta(a)?`<em>${alerta(a)}</em>`:''}</button>${filaHtml(i)}<button class="ico tira" data-ac="fav" aria-label="Tirar do plano: ${esc(a.nome)}">${SVG.x}</button><button class="ico alca" aria-label="Mover ${esc(a.nome)}. Use as setas para cima e para baixo.">${SVG.alca}</button></li>`}).join('')}</ul>${faz.length?'':'<div class="vazio"><h2>Plano completo</h2><p>Você fez tudo o que planejou neste parque.</p></div>'}
   ${fez.length?`<h2 class="sec">Já fiz</h2><ul class="itens">${fez.map(i=>linha(POR[i])).join('')}</ul>`:''}`
  :`<div class="vazio"><h2>Nada planejado no ${esc(CURTO[pPlano])}</h2><p>Escolha atrações pela estrela na lista ou comece pelas que mais combinam com você.</p><div class="acoes"><button class="bt pri" data-ac="imperd">Adicionar as ${imp.length} melhores para mim</button><button class="bt" data-ac="irlista">Escolher na lista</button></div></div>`)}
function progresso(){const fs=A.filter(a=>ehFeita(a.id)).length;
  $('#tela').innerHTML=topo('Progresso')+`<p class="dica">${fs?`${fs} ${fs===1?'atração feita':'atrações feitas'}. `:''}No céu, cada favorita é uma estrela. Quando você faz a atração, ela vira um fogo de artifício.</p>`+
  PARQUES.map(p=>{const fav=E.plano[p.id],d=fav.filter(ehFeita).length,ex=A.filter(a=>a.p===p.id&&ehFeita(a.id)&&!fav.includes(a.id)).length,h=V.h[p.id],ho=h&&h.d===diaOrl()&&h.a?`Hoje: ${hora(h.a)} às ${hora(h.f)}`:'';
   return`<section class="par" data-p="${p.id}"><h3>${esc(p.nome)}</h3><strong>${fav.length?`${d} de ${fav.length}`:''}</strong><p>${fav.length?'favoritas feitas':'Nenhuma favorita ainda'}${ex?`, mais ${ex} fora do plano`:''}</p><p>${ho}</p><div class="barra"><i style="width:${fav.length?d/fav.length*100:0}%"></i></div></section>`}).join('')+
  diario()+`<h2 class="sec">Backup</h2><p class="dica">Seus dados ficam só neste aparelho. Guarde uma cópia antes da viagem e no fim de cada dia.</p><div class="acoes"><button class="bt pri" data-ac="exporta">Salvar cópia</button><button class="bt" data-ac="importa">Restaurar cópia</button></div>
  <h2 class="sec">Já encerradas</h2><p class="dica">${ENC.map(x=>esc(x.nome)).join(', ')}. Se vir alguma delas em guias antigos, ela não estará funcionando na sua viagem.</p>
  <h2 class="sec">Sobre</h2><p class="dica">Filas, horários e posições: <a href="https://themeparks.wiki" target="_blank" rel="noopener" style="color:var(--ouro)">ThemeParks.wiki</a>. Mapa: OpenStreetMap. Filas médias: Queue-Times. Notas: TouringPlans e estimativa do Claude. Catálogo ${esc(window.CATALOGO.versao)}, de 27/12/2026. App pessoal, sem vínculo com Disney ou Universal. Versão ${VERSAO}.</p>`}
function desenha(){document.body.dataset.aba=aba;document.querySelectorAll('#abas button').forEach(b=>b.dataset.aba===aba?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));({lista,plano,mapa,progresso})[aba]();if(aba!=='mapa')paraGps();ceu();lembra()}

const SR={sim:'Sim',nao:'Não',as_vezes:'Às vezes',nao_confirmado:'Não confirmado'};
function detalhe(i){const a=POR[i],v=vivo(i),d=[];const put=(t,x,s)=>x!=null&&x!==''&&d.push(`<div><dt>${t}</dt><dd>${x}${s?`<small>${s}</small>`:''}</dd></div>`);
  put('Para você',num(a.nota)+' de 10');put('Intensidade',a.int+' de 5');
  put(a.ref.tipo==='publico'?'Nota do público':'Nota dos especialistas',a.ref.valor?num(a.ref.valor)+' de 5':'Sem nota',a.nav?a.nav.toLocaleString('pt-BR')+' avaliações':'');
  put('Altura mínima',a.alt?num((a.alt/100).toFixed(2))+' m':'Livre ou não informada');
  if(v?.s==='OPERATING'&&v.m!=null)put('Fila agora',v.m+' min',v.sr!=null?`Single rider: ${v.sr} min`:'às '+hora(v.t)+' em Orlando');put('Fila média em 2026',a.fila?a.fila+' min':null,a.pico?`Pico médio: ${a.pico} min`:'');
  put('Velocidade máxima',a.kmh?a.kmh+' km/h':null);put('Inversões',a.inv);put('Fura-fila',a.ff?esc(a.ff[0].toUpperCase()+a.ff.slice(1)):null);if(!['show','filme','personagens','area_interativa'].includes(a.tipo))put('Single rider',SR[a.sr]);
  const prox=(V.f[i]?.h||[]).filter(h=>new Date(h)>Date.now()&&diaOrl(new Date(h))===diaOrl()).map(hora);if(prox.length)put('Próximas sessões hoje',prox.slice(0,6).join(', '));
  $('#detalhe').innerHTML=`<div data-p="${a.p}" data-id="${i}"><div class="dc"><div class="dtopo"><div><h2 id="d-nome">${esc(a.nome)}</h2><p>${esc(PARQUES.find(p=>p.id===a.p).nome)}</p></div><button class="ico" data-ac="fecha" aria-label="Fechar">${SVG.x}</button></div>
  <small style="color:var(--suave)">${TIPO[a.tipo][0]} em ${esc(a.area)}</small><p class="porque">${esc(a.desc)}</p><p class="paravoce"><strong>Para você:</strong> ${esc(a.motivo)}</p>${a.fech.length||a.status!=='aberta'?`<div class="alerta">${alerta(a)?`<strong>${alerta(a)}.</strong> `:''}${a.fech.map(f=>(f.i?`De ${data(f.i)} a ${data(f.f)}: `:'')+esc(f.n)).join('<br>')}</div>`:''}${a.obs?`<p class="dica" style="font-size:15px">${esc(a.obs)}</p>`:''}<dl>${d.join('')}</dl>${a.loc?'<button class="bt mp" data-ac="nomapa">Ver no mapa</button>':''}</div>
  <div class="dacoes"><button class="bt" data-ac="dfav">${ehFav(i)?'Tirar do plano':'Pôr no plano'}</button><button class="bt pri" data-ac="dfeita">${ehFeita(i)?'Desmarcar feita':'Marcar como feita'}</button></div></div>`;
  if(!$('#detalhe').open)$('#detalhe').showModal();$('#detalhe').append(AV);$('#detalhe').scrollTop=0}
const data=s=>s.split('-').reverse().join('/');

/* ---------- plano: ordem ---------- */
function gravaOrdem(ids){E.plano[pPlano]=[...ids,...E.plano[pPlano].filter(ehFeita)];salva()}
function numera(){document.querySelectorAll('#ordenavel .ordem').forEach((e,k)=>e.textContent=k+1)}
const idsTela=()=>[...document.querySelectorAll('#ordenavel>.item')].map(e=>e.dataset.id);
const ORDENS=[['equilibrio','Roteiro equilibrado'],['perto','Menor caminhada'],['agora','Menor fila agora'],['cheias','Filas mais longas primeiro'],['radical','Mais radicais primeiro'],['nota','Nota para mim']];
/* distância: linha reta com folga para as curvas; se cruza o lago, conta a volta por fora */
const TR=window.TRACADO,MAPA={};
for(const p in TR){const [la,lo,w,h]=TR[p].t.split(' ').map(Number);const pts=t=>{const n=t.match(/-?\d+/g).map(Number),o=[[n[0],n[1]]];for(let i=2;i<n.length;i+=2){const u=o[o.length-1];o.push([u[0]+n[i],u[1]+n[i+1]])}return o};
  const ar=q=>Math.abs(q.reduce((s,a,i)=>{const b=q[(i+1)%q.length];return s+a[0]*b[1]-b[0]*a[1]},0)/2);MAPA[p]={la,lo,w,h,lago:TR[p].w.split('/').map(pts).sort((a,b)=>ar(b)-ar(a)).slice(0,3)}}
const xy=(p,[la,lo])=>{const m=MAPA[p];return[(lo-m.lo)*97900/3,(m.la-la)*110900/3]};
const dentro=([x,y],q)=>{let c=false;for(let i=0,j=q.length-1;i<q.length;j=i++){const a=q[i],b=q[j];if(a[1]>y!==b[1]>y&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c}return c};
const metros=(a,b,p)=>{if(!a||!b)return null;const A=xy(p,a),B=xy(p,b),d=Math.hypot(A[0]-B[0],A[1]-B[1])*3;let ag=0;if(d>60)for(let i=1;i<20;i++)if(MAPA[p].lago.some(q=>dentro([A[0]+(B[0]-A[0])*i/20,A[1]+(B[1]-A[1])*i/20],q)))ag++;return d*1.3+ag/19*d*.75};
const minutos=(a,b,p)=>{const m=metros(a,b,p);return m==null?null:Math.round(m/70)};
let POS=null;const noParque=p=>{if(!POS||Date.now()-POS.t>600000)return false;const [x,y]=xy(p,POS.loc),m=MAPA[p];return x>-25&&y>-25&&x<m.w+25&&y<m.h+25};
const ultima=p=>{const u=A.filter(a=>a.p===p&&a.loc&&Date.now()-(E.feitas[a.id]||0)<72e5).sort((a,b)=>E.feitas[b.id]-E.feitas[a.id])[0];return u||null};
const partida=p=>noParque(p)?POS.loc:ultima(p)?.loc||PARQUES.find(x=>x.id===p).entrada;
const deOnde=p=>noParque(p)?'de onde você está':ultima(p)?'da última que você fez':'da entrada';
function ordena(ids,modo,p){const fim=ids.filter(i=>POR[i].status==='fechada'),l=ids.filter(i=>POR[i].status!=='fechada'),calmo=i=>CALMO.includes(POR[i].tipo)?1:0,ini=partida(p),D=(a,b)=>(metros(a,b,p)??250)/70;
  const ao=i=>{const v=vivo(i);return v?v.s==='OPERATING'&&v.m!=null?v.m:['CLOSED','DOWN','REFURBISHMENT'].includes(v.s)&&!calmo(i)?999:null:null};
  if(modo==='agora')l.sort((a,b)=>(ao(a)??500)-(ao(b)??500));
  else if(modo==='cheias')l.sort((a,b)=>calmo(a)-calmo(b)||(POR[b].fila??0)-(POR[a].fila??0)||POR[b].nota-POR[a].nota);
  else if(modo==='radical')l.sort((a,b)=>POR[b].int-POR[a].int||POR[b].nota-POR[a].nota);
  else if(modo==='nota')l.sort((a,b)=>POR[b].nota-POR[a].nota);
  else{const h=+new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hour:'numeric',hourCycle:'h23'}).format(new Date),cedo=h<11||h>=20||!noParque(p);
    const custo=(de,i)=>{const d=D(de,POR[i].loc);if(modo==='perto')return d;const med=POR[i].fila??0,f=ao(i);
      return cedo?d*2-med*.5+calmo(i)*40:d*2+(f===999?80:f==null?0:Math.max(-40,Math.min(40,f-med)))+calmo(i)*4};
    const o=[];let de=ini;while(l.length){let k=0;for(let j=1;j<l.length;j++)if(custo(de,l[j])<custo(de,l[k]))k=j;const [i]=l.splice(k,1);o.push(i);de=POR[i].loc||de}
    if(modo==='perto'){const tot=q=>q.reduce((s,i,k)=>s+D(k?POR[q[k-1]].loc:ini,POR[i].loc),0);let m=tot(o),ch=true;while(ch){ch=false;for(let a=0;a<o.length-1;a++)for(let b=a+1;b<o.length;b++){const q=[...o.slice(0,a),...o.slice(a,b+1).reverse(),...o.slice(b+1)],t=tot(q);if(t<m-.01){o.splice(0,o.length,...q);m=t;ch=true}}}}
    return[...o,...fim]}
  return[...l,...fim]}
function reordena(modo){const l=E.plano[pPlano].filter(i=>!ehFeita(i));if(modo==='agora'&&!l.some(i=>vivo(i)?.m!=null)){aviso('Sem filas ao vivo agora. Tente quando o parque estiver aberto.');$('#reordena').value='';return}
  const antes=foto();gravaOrdem(ordena(l,modo,pPlano));desenha();aviso({equilibrio:'Roteiro montado a partir '+deOnde(pPlano),perto:'Caminhada a partir '+deOnde(pPlano)}[modo]||'Ordem atualizada',()=>volta(antes))}

/* ---------- e agora? ---------- */
const parqueAtual=()=>PARQUES.find(p=>noParque(p.id))?.id||(aba==='mapa'?pMapa:pPlano);
function escolhas(p){const plano=E.plano[p].filter(i=>!ehFeita(i)&&POR[i].status!=='fechada'),fora=!plano.length,ids=fora?A.filter(a=>a.p===p&&a.nota>=7&&!ehFeita(a.id)&&a.status!=='fechada').map(a=>a.id):plano,de=partida(p),o=[];
  ids.forEach((i,k)=>{const a=POR[i],v=vivo(i),an=minutos(de,a.loc,p)??4,gosto=(a.nota-7)*5,pe=an<1?'Bem perto':`${an} min a pé`;
    if(CALMO.includes(a.tipo)){const n=proxima(i);if((V.f[i]?.h||[]).length&&!n)return;if(n&&n.m<an)return;const e=n?n.m:an+25;o.push({i,s:an*1.2+(e-an)*.7-gosto+(n?-8:12)+k*.5,m:`${pe}. ${n?`Próxima sessão às ${hora(n.t)}, ${emMin(n.m)}.`:'Horário não informado agora.'}`});return}
    if(v&&['CLOSED','DOWN','REFURBISHMENT'].includes(v.s))return;const f=v?.s==='OPERATING'?v.m:null,med=a.fila,e=f??med??20,g=f!=null&&med!=null?med-f:0;
    const t=f==null?(med!=null?`Fila não informada agora; a média é ${med} min.`:'Fila não informada agora.'):`Fila de ${f} min${med==null?'':g>=5?`, ${g} a menos que o normal`:g<=-5?`, ${-g} a mais que o normal`:', dentro do normal'}.`;
    o.push({i,s:an*1.2+e*.8-Math.max(-30,Math.min(40,g))*.6-gosto+k*.5,m:`${pe}. ${t}`})});
  return{fora,l:o.sort((a,b)=>a.s-b.s).slice(0,3)}}
function eAgora(){const p=parqueAtual(),h=V.h[p],n=Date.now(),hj=h&&h.d===diaOrl()&&h.a,fechado=hj&&(n<+new Date(h.a)||n>+new Date(h.f)),nome=PARQUES.find(x=>x.id===p).nome;let {fora,l}=escolhas(p),txt;
  if(fechado){const b=E.plano[p].filter(i=>!ehFeita(i)&&POR[i].status!=='fechada'),o=ordena(b.length?b:l.map(x=>x.i),'equilibrio',p).slice(0,3);l=o.map(i=>({i,m:POR[i].fila!=null?`Fila média de ${POR[i].fila} min.`:'Sem fila média.'}));txt=n<+new Date(h.a)?`O parque abre às ${hora(h.a)}. Comece por estas:`:'O parque já fechou. Para a próxima visita, comece por estas:'}
  else txt=(fora?'Seu plano aqui acabou ou está vazio. Estas combinam com você:':'Considera fila, distância e o quanto combina com você.')+` Distância a partir ${deOnde(p)}.`;
  $('#detalhe').innerHTML=`<div class="dc agora" data-p="${p}"><div class="dtopo"><div><h2 id="d-nome">E agora?</h2><p>${esc(nome)}</p></div><button class="ico" data-ac="fecha" aria-label="Fechar">${SVG.x}</button></div><p class="dica">${txt}</p>
   ${l.length?l.map((x,k)=>`<section class="op${k?'':' melhor'}" data-id="${x.i}"><h3>${esc(POR[x.i].nome)}</h3><p>${x.m}</p><div class="acoes"><button class="bt${k?'':' pri'}" data-ac="nomapa">Ver no mapa</button><button class="bt" data-ac="abre">Detalhes</button>${k?'':'<button class="bt" data-ac="dfeita">Já fiz</button>'}</div></section>`).join(''):'<p class="porque">Nada disponível agora: as atrações restantes estão fechadas ou sem sessão. Tente de novo em alguns minutos.</p>'}
   ${noParque(p)?'':'<button class="link" data-ac="usagps">Usar minha localização</button>'}</div>`;
  if(!$('#detalhe').open)$('#detalhe').showModal();$('#detalhe').append(AV)}
function achaJa(avisar){if(!navigator.geolocation)return;navigator.geolocation.getCurrentPosition(g=>{POS={loc:[g.coords.latitude,g.coords.longitude],acc:g.coords.accuracy,t:Date.now()};if($('#detalhe .agora')&&$('#detalhe').open)eAgora();if(avisar&&!PARQUES.some(p=>noParque(p.id)))aviso('Você está longe dos parques. No dia da visita, uso a sua posição.')},()=>{if(avisar)aviso('Não consegui achar sua posição. Confira a permissão em Ajustes.')},{enableHighAccuracy:true,maximumAge:60000,timeout:12000})}
const avisadas=new Set;function avisaSessao(){const p=PARQUES.find(p=>noParque(p.id))?.id;if(!p||$('#detalhe').open)return;for(const i of E.plano[p]){if(ehFeita(i)||!CALMO.includes(POR[i].tipo))continue;const n=proxima(i);if(n&&n.m>=5&&n.m<=20&&!avisadas.has(i+n.t)){avisadas.add(i+n.t);aviso(`${POR[i].nome} começa às ${hora(n.t)}, ${emMin(n.m)}`);return}}}

/* ---------- diário ---------- */
const dataLonga=d=>{const t=new Intl.DateTimeFormat('pt-BR',{timeZone:'UTC',weekday:'long',day:'numeric',month:'long'}).format(new Date(d+'T12:00:00Z'));return t[0].toUpperCase()+t.slice(1)};
function dias(){const o={};for(const i in E.feitas)(o[diaOrl(new Date(E.feitas[i]))]??=[]).push(i);for(const d in o)o[d].sort((a,b)=>E.feitas[a]-E.feitas[b]);return Object.entries(o).sort((a,b)=>b[0].localeCompare(a[0]))}
function resumo(l){const m=l.filter(i=>POR[i].tipo==='montanha_russa').length,ps=[...new Set(l.map(i=>CURTO[POR[i].p]))].join(' e ');return`${l.length} ${l.length===1?'atração':'atrações'} no ${ps}${m?`, ${m} ${m===1?'montanha-russa':'montanhas-russas'}`:''}${l.length>1?`, das ${hora(E.feitas[l[0]])} às ${hora(E.feitas[l[l.length-1]])}`:''}`}
const diario=()=>{const ds=dias();return`<h2 class="sec">Diário</h2>${ds.length?`<p class="dica">Vale o horário em que você marcou cada atração, na hora de Orlando.</p>${ds.map(([d,l],k)=>`<details class="dia"${k?'':' open'}><summary><b>${dataLonga(d)}</b><small>${resumo(l)}</small></summary><ol>${l.map(i=>`<li data-p="${POR[i].p}"><time>${hora(E.feitas[i])}</time><span>${esc(POR[i].nome)}</span></li>`).join('')}</ol><button class="bt" data-ac="conta" data-v="${d}">Compartilhar o dia</button></details>`).join('')}`:'<p class="dica">Marque as atrações como feitas e o resumo de cada dia aparece aqui.</p>'}`};
async function conta(d){const l=dias().find(x=>x[0]===d)?.[1];if(!l)return;const t=`${dataLonga(d)}\n${resumo(l)}\n\n${l.map(i=>`${hora(E.feitas[i])}  ${POR[i].nome}`).join('\n')}`;
  if(navigator.share){try{await navigator.share({text:t})}catch(e){if(e.name!=='AbortError')aviso('Não consegui abrir o compartilhamento.')}}else{try{await navigator.clipboard.writeText(t);aviso('Resumo copiado')}catch{aviso('Não consegui copiar o resumo.')}}}

/* ---------- mapa ---------- */
const LUG={wc:['Banheiros','<text x="12" y="17.5" text-anchor="middle" font-size="15" font-weight="800" fill="currentColor" stroke="none">WC</text>'],agua:['Água','<path d="M12 4s6 6.5 6 10.500a6 6 0 0 1-12 0C6 10.500 12 4 12 4z"/>'],comida:['Comida','<path d="M7 4v7a2 2 0 0 0 4 0V4M9 13v7M16 4c-2 2-2 7 0 8v8"/>']};LUG.agua[1]=LUG.agua[1].replaceAll('.500','.5');let camadas={},lugar=null;
let pMapa=pPlano,soPlano=false,sel=null,gps=null,seguir=false;const VISTA={};
const traco=t=>t?t.split('/').map(q=>{const m=q.match(/^(-?\d+) ?(-?\d+)(.*)$/);return`M${m[1]} ${m[2]}l${m[3].trim()}`}).join(''):'';
function mapa(){const m=MAPA[pMapa],t=TR[pMapa],faz=E.plano[pMapa].filter(i=>!ehFeita(i));if(sel&&POR[sel].p!==pMapa)sel=null;
  $('#tela').innerHTML=`<h1 class="so-leitor">Mapa</h1><div id="mapa" data-p="${pMapa}"><svg id="base" aria-hidden="true"><g><path class="m-p" d="${traco(t.a)?traco(t.a).replace(/M/g,'zM').slice(1)+'z':''}"/><path class="m-c" d="${traco(t.p)}"/><path class="m-w" d="${traco(t.w).replace(/M/g,'zM').slice(1)}z"/><path class="m-b" d="${traco(t.b).replace(/M/g,'zM').slice(1)}z"/><path class="m-r" d="${traco(t.r)}"/></g></svg>
   <div id="pinos"><span class="pino ent" data-loc="${PARQUES.find(p=>p.id===pMapa).entrada}">Entrada</span>${A.filter(a=>a.p===pMapa&&a.loc).sort((a,b)=>ehFav(a.id)-ehFav(b.id)).map(a=>{const k=faz.indexOf(a.id),f=ehFeita(a.id),c=f?'fez':k>=0?'pl':'ou';if(soPlano&&c==='ou')return'';
     return`<button class="pino ${c}${sel===a.id?' sel':''}" data-ac="pino" data-v="${a.id}" data-loc="${a.loc}" aria-label="${esc(a.nome)}${k>=0?`, número ${k+1} do plano`:f?', já fiz':''}"><i>${f?'<svg viewBox="0 0 28 28"><path d="m8 14.5 4 4 8-9"/></svg>':k>=0?k+1:''}</i><span>${esc(a.nome)}</span></button>`}).join('')}${Object.keys(LUG).filter(k=>camadas[k]).flatMap(k=>window.LUGARES[pMapa][k].map((l,n)=>`<button class="pino lug ${k}${lugar===k+n?' sel':''}" data-ac="lugar" data-v="${k+n}" data-loc="${l[1]},${l[2]}" aria-label="${esc(l[0])}"><i><svg viewBox="0 0 24 24">${LUG[k][1]}</svg></i>${k==='comida'?`<span>${esc(l[0])}</span>`:''}</button>`)).join('')}<span id="eu" hidden></span></div></div>
   <div class="m-topo">${parquesHtml(pMapa,'pmapa')}<div class="chips"><button class="chip agr" data-ac="agora">E agora?</button><button class="chip" data-ac="soplano" aria-pressed="${soPlano}">Só o plano</button>${Object.keys(LUG).filter(k=>window.LUGARES[pMapa][k].length).map(k=>`<button class="chip" data-ac="camada" data-v="${k}" aria-pressed="${!!camadas[k]}">${LUG[k][0]}</button>`).join('')}</div></div>
   <div class="m-lado"><button class="ico" data-ac="zoom" data-v="1.6" aria-label="Aproximar"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button><button class="ico" data-ac="zoom" data-v=".625" aria-label="Afastar"><svg viewBox="0 0 24 24"><path d="M5 12h14"/></svg></button><button class="ico" data-ac="ondeestou" aria-label="Onde estou">${SVG.mira}</button></div>
   <div id="cartao"></div><p class="m-cred">© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a></p>`;
  if(!VISTA[pMapa])enquadra();cartao();pinta();if(E.gps)ligaGps()}
function enquadra(){const e=$('#mapa').getBoundingClientRect(),ls=[...A.filter(a=>a.p===pMapa&&a.loc).map(a=>a.loc),PARQUES.find(p=>p.id===pMapa).entrada].map(l=>xy(pMapa,l)),x=ls.map(l=>l[0]),y=ls.map(l=>l[1]),x0=Math.min(...x),x1=Math.max(...x),y0=Math.min(...y),y1=Math.max(...y),c=124;
  const s=Math.min((e.width-60)/(x1-x0),(e.height-c-76)/(y1-y0));VISTA[pMapa]={s,x:e.width/2-(x0+x1)/2*s,y:c+(e.height-c)/2-(y0+y1)/2*s}}
let quadro=0;function pinta(){if(quadro)return;quadro=requestAnimationFrame(()=>{quadro=0;const v=VISTA[pMapa],g=$('#base g');if(!g||!v)return;g.setAttribute('transform',`translate(${v.x} ${v.y}) scale(${v.s})`);$('#mapa').classList.toggle('perto',v.s>4);
  document.querySelectorAll('#pinos [data-loc]').forEach(e=>{const [x,y]=xy(pMapa,e.dataset.loc.split(',').map(Number));e.style.transform=`translate(${x*v.s+v.x}px,${y*v.s+v.y}px)`});
  const eu=$('#eu'),ok=noParque(pMapa);eu.hidden=!ok;if(ok){const [x,y]=xy(pMapa,POS.loc);eu.style.transform=`translate(${x*v.s+v.x}px,${y*v.s+v.y}px)`;eu.style.setProperty('--r',Math.max(26,POS.acc/3*v.s*2)+'px')}})}
function zoom(k,cx,cy){const v=VISTA[pMapa],e=$('#mapa').getBoundingClientRect();cx??=e.width/2;cy??=e.height/2;const s=Math.max(.7,Math.min(12,v.s*k)),q=s/v.s;v.x=cx-(cx-v.x)*q;v.y=cy-(cy-v.y)*q;v.s=s;pinta()}
function centra(loc,min){const v=VISTA[pMapa],e=$('#mapa').getBoundingClientRect();if(min&&v.s<min)v.s=min;const [x,y]=xy(pMapa,loc);v.x=e.width/2-x*v.s;v.y=e.height*.45-y*v.s;pinta()}
function cartao(){const c=$('#cartao');if(!c)return;if(lugar){const l=doLugar(lugar),m=noParque(pMapa)?minutos(POS.loc,[l[1],l[2]],pMapa):null;c.innerHTML=`<div class="cart"><div class="dtopo"><div><b>${esc(l[0])}</b><small>${m==null?'Ative a mira para ver a distância':m<1?'Bem perto de você':`Cerca de ${m} min a pé`}</small></div><a class="bt" href="https://maps.apple.com/?daddr=${l[1]},${l[2]}&dirflg=w" target="_blank" rel="noopener">Rota</a><button class="ico" data-ac="fechapino" aria-label="Fechar">${SVG.x}</button></div></div>`;return}if(!sel){c.innerHTML='';return}const a=POR[sel],m=noParque(pMapa)?minutos(POS.loc,a.loc,pMapa):null;
  c.innerHTML=`<div class="cart" data-id="${sel}" data-p="${a.p}"><div class="dtopo"><div><b>${esc(a.nome)}</b><small>${TIPO[a.tipo][0]}${m!=null?`, ${m<1?'bem perto de você':`cerca de ${m} min a pé`}`:''}</small></div>${filaHtml(sel)}<button class="ico" data-ac="fechapino" aria-label="Fechar">${SVG.x}</button></div><div class="acoes"><button class="bt pri" data-ac="abre">Detalhes</button><button class="bt" data-ac="fav">${ehFav(sel)?'Tirar do plano':'Pôr no plano'}</button><a class="bt" href="https://maps.apple.com/?daddr=${a.loc}&dirflg=w" target="_blank" rel="noopener">Rota</a></div></div>`}
const doLugar=v=>{const [,k,n]=v.match(/^([a-z]+)(\d+)$/);return window.LUGARES[pMapa][k][+n]};
function camada(k){camadas[k]=!camadas[k];lugar=null;let perto=null;if(camadas[k]&&noParque(pMapa)){sel=null;const l=window.LUGARES[pMapa][k];perto=l.map((x,n)=>[metros(POS.loc,[x[1],x[2]],pMapa),n]).sort((a,b)=>a[0]-b[0])[0][1];lugar=k+perto}const y=$('.chips').scrollLeft;mapa();$('.chips').scrollLeft=y;if(perto!=null)centra(window.LUGARES[pMapa][k][perto].slice(1),4)}
function ligaGps(){if(gps!=null)return;if(!navigator.geolocation){aviso('Este aparelho não informa a localização.');return}
  gps=navigator.geolocation.watchPosition(g=>{const novo=!POS;POS={loc:[g.coords.latitude,g.coords.longitude],acc:g.coords.accuracy,t:Date.now()};if(aba!=='mapa')return;
    if(seguir){seguir=false;const o=PARQUES.find(p=>noParque(p.id)&&p.id===pMapa)||PARQUES.find(p=>noParque(p.id));if(!o)aviso('Você está longe dos parques. No dia da visita, sua posição aparece aqui.');else{if(o.id!==pMapa){pMapa=o.id;sel=lugar=null;mapa()}centra(POS.loc,3.2)}}
    pinta();if(sel||lugar)cartao()},e=>{paraGps();seguir=false;if(e.code===1){E.gps=false;salva();aviso('Localização bloqueada. Libere em Ajustes, Privacidade, Serviços de Localização.')}else aviso('Não consegui achar sua posição. Tente a céu aberto.')},{enableHighAccuracy:true,maximumAge:5000,timeout:20000})}
function paraGps(){if(gps!=null){navigator.geolocation.clearWatch(gps);gps=null}}
{let P=new Map,mexeu=0,ult=0;const pos=e=>[e.clientX,e.clientY];
 document.addEventListener('pointerdown',e=>{if(!e.target.closest('#mapa'))return;if(!P.size)mexeu=0;P.set(e.pointerId,pos(e))});
 document.addEventListener('pointermove',e=>{const a=P.get(e.pointerId);if(!a||aba!=='mapa')return;const n=pos(e),v=VISTA[pMapa],r=$('#mapa').getBoundingClientRect();
   if(P.size===1){const dx=n[0]-a[0],dy=n[1]-a[1];mexeu+=Math.hypot(dx,dy);v.x+=dx;v.y+=dy;pinta()}
   else{const o=[...P].find(([k])=>k!==e.pointerId)[1],d0=Math.hypot(a[0]-o[0],a[1]-o[1]),d1=Math.hypot(n[0]-o[0],n[1]-o[1]);mexeu+=9;v.x+=(n[0]-a[0])/2;v.y+=(n[1]-a[1])/2;if(d0>4)zoom(d1/d0,(n[0]+o[0])/2-r.left,(n[1]+o[1])/2-r.top)}P.set(e.pointerId,n)});
 const sai=e=>{if(!P.delete(e.pointerId)||P.size||e.type==='pointercancel')return;if(mexeu<8&&!e.target.closest('.pino')){const t=Date.now(),r=$('#mapa').getBoundingClientRect();if(t-ult<300){zoom(2,e.clientX-r.left,e.clientY-r.top);ult=0}else ult=t}};
 document.addEventListener('pointerup',sai);document.addEventListener('pointercancel',sai);
 document.addEventListener('click',e=>{if(mexeu>=8&&e.target.closest('#mapa')){e.stopImmediatePropagation();e.preventDefault()}mexeu=0},true);
 document.addEventListener('wheel',e=>{if(!e.target.closest('#mapa'))return;e.preventDefault();const r=$('#mapa').getBoundingClientRect();zoom(Math.exp(-e.deltaY*.003),e.clientX-r.left,e.clientY-r.top)},{passive:false});
 addEventListener('resize',()=>{if(aba==='mapa')pinta()})}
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
$('#arquivo').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;let d=null;try{d=JSON.parse(await f.text())}catch{}const n=d?.app==='meus-parques'?valida(d):null;if(!n)return aviso('Este arquivo não é uma cópia do Meus Parques.');const antes=foto();E={...n,instala:E.instala,gps:E.gps};salva();desenha();aviso('Cópia restaurada',()=>volta(antes))};

/* ---------- eventos ---------- */
document.addEventListener('click',ev=>{const n=ev.target.closest('#abas button');if(n){if(n.dataset.aba==='mapa'){lugar=null;if(aba==='plano')pMapa=pPlano;else if(aba==='lista'&&F.parque)pMapa=F.parque}aba=n.dataset.aba;desenha();scrollTo(0,0);$('#tela').focus({preventScroll:true});filas();return}
  const b=ev.target.closest('[data-ac]');if(!b){if(ev.target===$('#detalhe'))$('#detalhe').close();return}const i=b.closest('[data-id]')?.dataset.id,v=b.dataset.v;
  const filtro=()=>{b.parentElement.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x.dataset.v===(b.dataset.ac==='tipo'?F.tipo:F.parque)));resultado();lembra();const y=$('.filtros').offsetTop;if(scrollY>y)scrollTo(0,y)};
  ({abre:()=>detalhe(i),fecha:()=>$('#detalhe').close(),fav:()=>favorita(i),feita:()=>feita(i,b),dfav:()=>{favorita(i);if($('#detalhe').open)detalhe(i)},dfeita:()=>{const f=!ehFeita(i);feita(i,null);$('#detalhe').close();if(f){estoura($('#ceu'),POR[i].p);aviso('Marcada como feita')}},
    parque:()=>{F.parque=F.parque===v?'':v;filtro()},tipo:()=>{F.tipo=v;filtro()},todas:()=>{F.mostra='todas';$('#mostra').value='todas';resultado();lembra()},limpa:()=>{F={...F,parque:'',tipo:'',mostra:'todas',busca:''};desenha()},
    pplano:()=>{pPlano=v;desenha()},imperd:()=>{const a0=foto();E.plano[pPlano]=A.filter(a=>a.p===pPlano&&a.nota>=7.5&&a.status!=='fechada').map(a=>a.id);salva();desenha();aviso('Adicionadas ao plano',()=>volta(a0))},irlista:()=>{F={...F,parque:pPlano,tipo:'',busca:''};aba='lista';desenha();scrollTo(0,0)},
    vivo:()=>filas(true),agora:()=>{eAgora();filas();if(E.gps&&!noParque(parqueAtual()))achaJa(false)},usagps:()=>{E.gps=true;salva();aviso('Procurando você');achaJa(true)},conta:()=>conta(v),camada:()=>camada(v),lugar:()=>{sel=null;lugar=v;document.querySelectorAll('.pino.sel').forEach(x=>x.classList.remove('sel'));b.classList.add('sel');cartao()},
    pmapa:()=>{pMapa=v;sel=lugar=null;mapa()},soplano:()=>{soPlano=!soPlano;mapa()},zoom:()=>zoom(+v),pino:()=>{sel=v;lugar=null;document.querySelectorAll('.pino.sel').forEach(x=>x.classList.remove('sel'));b.classList.add('sel');cartao()},fechapino:()=>{sel=lugar=null;document.querySelectorAll('.pino.sel').forEach(x=>x.classList.remove('sel'));cartao()},
    ondeestou:()=>{E.gps=true;salva();seguir=true;if(POS&&Date.now()-POS.t<15000&&noParque(pMapa)){seguir=false;centra(POS.loc,3.2)}else{paraGps();ligaGps();aviso('Procurando você')}},nomapa:()=>{const a=POR[i];$('#detalhe').close();pMapa=a.p;sel=i;lugar=null;aba='mapa';desenha();centra(a.loc,4.2)},exporta,importa:()=>$('#arquivo').click(),instala:()=>{E.instala=false;salva();desenha()}})[b.dataset.ac]?.()});
$('#detalhe').addEventListener('close',()=>{document.body.append(AV)});
document.addEventListener('input',e=>{if(e.target.matches('.busca')){F.busca=e.target.value;resultado()}});
document.addEventListener('change',e=>{if(e.target.id==='reordena'&&e.target.value)reordena(e.target.value);if(e.target.id==='mostra'||e.target.id==='ordem'){F[e.target.id]=e.target.value;resultado();lembra()}});
document.addEventListener('visibilitychange',()=>{if(document.hidden)paraGps();else{pintaVivo();filas();if(aba==='mapa'&&E.gps)ligaGps()}});addEventListener('online',()=>filas());
setInterval(()=>{if(!document.hidden){pintaVivo();filas()}},60000);
desenha();filas();navigator.storage?.persist?.();
if('serviceWorker'in navigator&&location.protocol.startsWith('http')){const tinha=!!navigator.serviceWorker.controller;navigator.serviceWorker.register('sw.js').catch(()=>{});navigator.serviceWorker.addEventListener('controllerchange',()=>{if(tinha)aviso('Versão nova instalada. Feche e abra o app para usar.')})}
