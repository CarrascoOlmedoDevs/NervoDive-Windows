// Isolated-world reader for a manually opened computer board. Never pass page text to the provider.
function inspectBot(expected, press = '') {
  if (location.href !== expected || document.hidden || location.protocol !== 'https:' ||
      !['www.chess.com','chess.com'].includes(location.host) ||
      !/^\/play\/computer\/?$/.test(location.pathname)) return null;
  function visible(el) {
    if (!el || el.closest('[hidden],[inert],[aria-hidden=true]')) return false;
    const r=el.getBoundingClientRect(), s=getComputedStyle(el);
    return r.width>0 && r.height>0 && s.visibility==='visible' && Number(s.opacity)>0 &&
      r.bottom>0 && r.right>0 && r.top<innerHeight && r.left<innerWidth;
  }
  const exact=(text)=>text.normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
  const board=document.querySelector('wc-chess-board#board-play-computer');
  const ready=visible(board) && board.querySelectorAll('.piece').length>=2;
  const root=document.querySelector('main')||document.body;
  const buttons=[...root.querySelectorAll('button,[role="button"]')].filter(visible);
  const label=b=>exact(b.innerText.trim()||b.getAttribute('aria-label')||b.title||'');
  const start=buttons.filter(b=>['start','start game','iniciar','empezar','comenzar','iniciar partida','empezar partida'].includes(label(b)));
  const play=buttons.filter(b=>['play','jugar','play bot','jugar contra el bot'].includes(label(b))&&!b.closest('header,nav,footer'));
  const active=ready && ([...root.querySelectorAll('[data-cy="resign"],[data-cy="resign-button"],[data-test="resign"]')].some(visible) || buttons.some(b=>['resign','abandonar','rendirse','rendirse en la partida','abandonar partida','resign game'].includes(label(b))) ||
    [...root.querySelectorAll('.move-list .node,.move-list-row .node,[data-ply].node')].some(visible));
  const finished=[...document.querySelectorAll('.game-over-modal,[data-cy="game-over-modal"],[data-game-over="true"]')].some(visible);
  const blocked=[...document.querySelectorAll('iframe[src*="captcha"],iframe[src*="challenges.cloudflare"],input[type=password],input[autocomplete="one-time-code"]')].some(visible);
  const picks=start.length?start:play;
  const target=picks[0];
  const available=!!target && !target.matches(':disabled,[aria-disabled=true]') && !target.closest('a,form,nav,header,footer') &&
    !target.hasAttribute('formaction');
  const state=[+ready,+active,+finished,+blocked,start.length,play.length,+available];
  if (!press) return state;
  if (active||finished||blocked||!available||picks.length!==1||press!==(start.length?'start':'play')) return null;
  const rect=target.getBoundingClientRect();
  if (!target.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2))) return null;
  target.click();
  return true;
}
async function botView(press='',epoch=botEpoch){
  await guard();
  if(epoch!==botEpoch)throw Error('Detenido.');
  const [out]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:inspectBot,args:[url.href,press]});
  await guard();
  if(!out?.result)throw Error('Control oculto, cambiado o no disponible. No se repite el clic.');
  return out.result;
}
const botHints={
  wait:'Esperando al tablero o al selector de bots.',
  start:'Se detectó Start. Comprueba el bot y confirma el inicio.',
  play:'Se detectó Play. Comprueba el bot seleccionado antes de continuar.',
  active:'Partida iniciada. Puedes consultar el turno con Stockfish.',
  finished:'La partida ha terminado.',
  blocked:'Se requiere intervención manual en la página.',
  ambiguous:'Hay varios controles posibles. Selecciona el bot en la página.',
  idle:'Tablero visible. No hay evidencia suficiente para confirmar el inicio.'
};
let botBusy=false, botEpoch=0;
async function followBot(press=''){
  if(botBusy)return;
  botBusy=true;
  const epoch=++botEpoch;
  const action=document.querySelector('#botAction');
  action.hidden=true;
  let previous='', repeats=0;
  try {
    if(press){
      const current=await request('phase',await botView());
      if(current!==press||epoch!==botEpoch)throw Error('El estado ha cambiado. Vuelve a observar.');
      await botView(press,epoch);
    }
    const deadline=Date.now()+8500;
    for(let i=0;i<14 && Date.now()<deadline && epoch===botEpoch;i++){
      const phase=await request('phase',await botView());
      if(epoch!==botEpoch)return;
      repeats=phase===previous?repeats+1:1;
      previous=phase;
      if(!Object.hasOwn(botHints,phase))throw Error('Actualiza el ejecutable de NervoDive.');
      if(['blocked','ambiguous','finished'].includes(phase)){statusBox.textContent=botHints[phase];return}
      if(repeats>=2 && phase!==press && ['active','start','play'].includes(phase)){
        statusBox.textContent=botHints[phase];
        if(phase!=='active'){
          action.textContent=phase==='start'?'Pulsar Start':'Pulsar Play';
          action.onclick=()=>followBot(phase);
          action.hidden=false;
        }
        return;
      }
      statusBox.textContent=press?'Verificando el cambio…':'Observando el tablero…';
      await new Promise(resolve=>setTimeout(resolve,450));
    }
    if(epoch===botEpoch)statusBox.textContent=press?'No se confirmó el inicio. No se ha repetido el clic.':botHints[previous]||botHints.wait;
  }catch(e){if(epoch===botEpoch)statusBox.textContent=e.message}
  finally{botBusy=false}
}
function setupBot(){
  const controls=document.createElement('div');
  for(const [text,fn,id] of [['Observar partida',()=>followBot(),'observe'],['',null,'botAction'],['Detener',()=>{botEpoch++;document.querySelector('#botAction').hidden=true;statusBox.textContent='Detenido.'},'stop']]){
    const b=document.createElement('button');b.textContent=text;b.id=id;b.hidden=!text;b.onclick=fn;controls.append(b);
  }
  document.querySelector('section').prepend(controls);
  document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelector('#stop').click()});
  followBot();
}