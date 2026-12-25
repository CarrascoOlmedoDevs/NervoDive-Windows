// Chrome boundary. No background service, remote code or page-controlled commands.
const statusBox=document.querySelector('pre'), title=document.querySelector('h2');
let tab,url,site;
const active=async()=> (await chrome.tabs.query({active:true,currentWindow:true}))[0];
const chessOrigins=['https://www.chess.com/*','https://chess.com/*'];
async function currentPage(current){
  if(!Number.isInteger(current?.id)||current.id<0)return null;
  let href=current.url;
  if(!href){
    // activeTab may allow injection before tabs.query exposes the URL.
    try{
      const [frame]=await chrome.scripting.executeScript({target:{tabId:current.id},func:()=>location.href});
      href=frame?.result;
    }catch{return null}
  }
  if(typeof href!=='string'||!/^https?:\/\//i.test(href))return null;
  try{return new URL(href)}catch{return null}
}
async function guard(){
  const current=await active();
  if(!tab||!url||current?.id!==tab.id||current.windowId!==tab.windowId||(await currentPage(current))?.href!==url.href)
    throw Error('Cambió la pestaña o se perdió el acceso. Abre otra vez el panel.');
}
function recovery(){
  title.textContent='Pestaña no disponible';
  statusBox.textContent='Abre la partida en una pestaña normal, espera a que cargue y pulsa el icono de NervoDive. Si Chrome bloquea el acceso, puedes autorizar solo Chess.com.';
  const add=(label,fn)=>{
    const b=document.createElement('button');b.textContent=label;
    b.onclick=async()=>{b.disabled=true;try{await fn()}catch{statusBox.textContent='No se pudo completar la acción. Revisa el acceso a la página en Chrome.'}finally{b.disabled=false}};
    document.querySelector('section').append(b);
  };
  add('Reintentar',()=>location.reload());
  add('Abrir bots',()=>chrome.tabs.create({url:'https://www.chess.com/play/computer'}));
  add('Permitir Chess.com',async()=>{
    if(await chrome.permissions.request({origins:chessOrigins}))location.reload();
    else statusBox.textContent='Permiso no concedido. Pulsa el icono de la extensión sobre el tablero.';
  });
}
async function request(op,values=[],words=[]){
  await guard();
  return chrome.runtime.sendNativeMessage('live.codevs.nervodive',{
    host:url.hostname,path:['chess.com','www.chess.com'].includes(url.hostname)?url.pathname.slice(0,128):'/',op,values,words
  });
}
function button(label,fn){
  const el=document.createElement('button'); el.textContent=label;
  el.onclick=async()=>{
    el.disabled=true;
    try{await guard();statusBox.textContent=await fn()||'Sin resultados visibles.'}
    catch(e){statusBox.textContent=e.message}
    finally{el.disabled=false}
  };
  document.querySelector('section').append(el);
}
async function read(op,side){
  const [r]=await chrome.scripting.executeScript({target:{tabId:tab.id},args:[op,url.href],func:async(kind,expected)=>{
    if(location.href!==expected||document.hidden)throw Error('Página inactiva');
    const words=(sel,n)=>[...document.querySelectorAll(sel)].filter(x=>x.getClientRects().length).slice(0,n).map(x=>x.innerText.trim().slice(0,160));
    if(kind==='summary')return {words:[document.title.slice(0,160),...words('h1,h2',5)],values:['a[href]','button,[role=button]','canvas'].map(s=>document.querySelectorAll(s).length)};
    if(kind==='results')return {words:words('a h3',40)};
    if(kind==='board'){
      const board=document.querySelector('wc-chess-board#board-play-computer');
      if(!board?.getBoundingClientRect().width)return;
      const grid=Array(64).fill('.');
      for(const p of board.querySelectorAll('.piece')){
        const t=p.className.match(/\b([wb])([rnbkqp])\b/),s=p.className.match(/\bsquare-([1-8])([1-8])\b/);
        if(!t||!s)return;
        const i=(8-Number(s[2]))*8+Number(s[1])-1;
        if(grid[i]!=='.')return;
        grid[i]=t[1]==='w'?t[2].toUpperCase():t[2];
      }
      return {words:[grid.join('')]};
    }
    const v=document.querySelector('video');
    if(!v)return;
    if(kind==='toggle'){if(v.paused)await v.play();else v.pause()}
    return {values:[+v.paused,...[v.currentTime,v.duration].map(x=>Number.isFinite(x)?Math.max(0,Math.floor(x)):4294967295)]};
  }});
  if(!r?.result)throw Error('No se detectó el contenido. Comprueba la página.');
  if(side)r.result.words.push(side);
  return request(op==='toggle'?'video':op,r.result.values,r.result.words);
}
async function init(){
  tab=await active();
  for(let i=0;i<3;i++){
    url=await currentPage(tab);
    if(url&&tab.status!=='loading')break;
    if(i===2)return recovery();
    await new Promise(resolve=>setTimeout(resolve,200));
    const next=await active();
    if(!next||next.id!==tab?.id||next.windowId!==tab.windowId)return recovery();
    tab=next;
  }
  site=await request('route');
  title.textContent=({bot:'Chess.com · bots',chess:'Chess.com',google:'Google',youtube:'YouTube',general:'Página activa'})[site];
  if(site==='chess')button('Abrir bots',async()=>{await chrome.tabs.create({url:'https://www.chess.com/play/computer'})});
  if(site==='bot' && url.protocol==='https:' && /^\/play\/computer\/?$/.test(url.pathname)){setupBot();enableMatch()}
  if(site==='bot')for(const [label,side] of [['Turno blanco','w'],['Turno negro','b']])button(label,()=>read('board',side));
  if(site==='youtube'){button('Progreso',()=>read('video'));button('Pausa / reproducir',()=>read('toggle'))}
  if(site==='google')button('Leer resultados',()=>read('results'));
  button('Resumen',()=>read('summary'));
}
init().catch(e=>{title.textContent='NervoDive';statusBox.textContent=e.message});
