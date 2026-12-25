// Isolated-world board adapter. Input is restricted to the visible computer board.
function computerBoard(expected, action=null){
  if(location.href!==expected||document.hidden||location.protocol!=='https:'||
    !['www.chess.com','chess.com'].includes(location.host)||!/^\/play\/computer\/?$/.test(location.pathname))return null;
  const visible=e=>!!e?.getClientRects().length&&getComputedStyle(e).visibility==='visible';
  const any=s=>[...document.querySelectorAll(s)].some(visible);
  if(any('iframe[src*="captcha"],iframe[src*="challenges.cloudflare"],input[type=password],input[autocomplete="one-time-code"]'))return null;
  if(any('.game-over-modal,[data-cy="game-over-modal"],[data-game-over="true"],.game-over-component'))return {finished:true};
  const boards=document.querySelectorAll('wc-chess-board#board-play-computer');
  if(boards.length!==1||!visible(boards[0]))return null;
  const board=boards[0],rect=board.getBoundingClientRect();
  if(rect.width<100||Math.abs(rect.width-rect.height)>4)return null;
  const side=board.classList.contains('flipped')?'b':'w';
  const grid=Array(64).fill('.');
  for(const p of board.querySelectorAll('.piece')){
    const t=p.className.match(/\b([wb])([rnbkqp])\b/),s=p.className.match(/\bsquare-([1-8])([1-8])\b/);
    if(!t||!s)return null;
    const i=(8-Number(s[2]))*8+Number(s[1])-1;
    if(grid[i]!=='.')return null;
    grid[i]=t[1]==='w'?t[2].toUpperCase():t[2];
  }
  if(!grid.includes('K')||!grid.includes('k'))return null;
  const layout=Array.from({length:8},(_,i)=>grid.slice(i*8,i*8+8).join('').replace(/\.+/g,v=>v.length)).join('/');
  if(!action)return {layout,side};
  const {before,uci,stage}=action;
  if(side!==action.side||!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci))return null;
  let x,y;
  if(stage===2){
    const option=board.querySelector('.promotion-piece.'+side+uci[4]);
    if(!visible(option))return null;
    const r=option.getBoundingClientRect();
    x=r.left+r.width/2;y=r.top+r.height/2;
    if(!option.contains(document.elementFromPoint(x,y)))return null;
  }else{
    if(layout!==before||![0,1].includes(stage))return null;
    const file=uci.charCodeAt(stage*2)-97,rank=Number(uci[stage*2+1])-1;
    x=rect.left+((side==='w'?file:7-file)+.5)*rect.width/8;
    y=rect.top+((side==='w'?7-rank:rank)+.5)*rect.height/8;
  }
  const target=document.elementFromPoint(x,y);
  if(!target||!board.contains(target))return null;
  for(const type of ['pointermove','mousemove','pointerdown','mousedown','pointerup','mouseup','click']){
    const E=type.startsWith('pointer')?PointerEvent:MouseEvent;
    target.dispatchEvent(new E(type,{bubbles:true,composed:true,cancelable:true,view:window,clientX:x,clientY:y,
      button:0,buttons:type.endsWith('down')?1:0,detail:type.endsWith('move')?0:1,pointerId:1,isPrimary:true,pointerType:'mouse'}));
  }
  return true;
}
const initialBoard='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';
let matchSession=null;
// One native port per match. Never retry a disconnected turn automatically.
function connectEngine(){
  const port=chrome.runtime.connectNative('live.codevs.nervodive');
  let pending=null,closed=false;
  function finish(error,value){
    const task=pending;
    if(!task)return;
    pending=null;
    clearTimeout(task.timer);
    if(error)task.reject(error);else task.resolve(value);
  }
  function close(){
    if(!closed){closed=true;port.disconnect()}
    finish(Error('Partida detenida.'));
  }
  port.onMessage.addListener(value=>finish(null,value));
  port.onDisconnect.addListener(()=>{
    closed=true;
    const message=chrome.runtime.lastError?.message;
    finish(Error(message||'Se cerró la conexión con Stockfish.'));
  });
  return {close,turn(words){
    if(closed||pending)throw Error('Sesión de Stockfish no disponible.');
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{finish(Error('Stockfish no respondió a tiempo.'));close()},12000);
      pending={resolve,reject,timer};
      try{port.postMessage({host:url.hostname,path:url.pathname,op:'match-session',values:[],words})}
      catch(e){finish(e);close()}
    });
  }};
}
function haltMatch(reason){
  if(!matchSession)return;
  matchSession.engine?.close();
  matchSession=null;
  botEpoch++;
  document.querySelectorAll('section button').forEach(b=>b.disabled=false);
  document.querySelector('#botAction').hidden=true;
  statusBox.textContent=reason;
}
async function runBot(){
  if(matchSession)return;
  const session={};matchSession=session;
  const epoch=++botEpoch,start=Date.now();
  const live=()=>{if(matchSession!==session||epoch!==botEpoch||document.hidden)throw Error('Sesión detenida.');
    if(Date.now()-start>1200000)throw Error('Límite de 20 minutos.')};
  const wait=async ms=>{await new Promise(r=>setTimeout(r,ms));live()};
  const view=async(action=null)=>{
    await guard();live();
    const [out]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:computerBoard,args:[url.href,action]});
    await guard();live();
    if(out?.result?.finished)throw Error('Fin de partida detectado.');
    if(action&&out?.result!==true)throw Error('Tablero cambiado o cubierto. No se repite el clic.');
    return out?.result;
  };
  document.querySelectorAll('section button').forEach(b=>b.disabled=b.id!=='stop');
  document.querySelector('#botAction').hidden=true;
  try{
    statusBox.textContent='Comprobando el bot seleccionado…';
    const used=new Set();
    let active=false,stable=0,previous='';
    for(let i=0;i<32;i++){
      const phase=await request('phase',await botView('',epoch));live();
      stable=phase===previous?stable+1:1;previous=phase;
      if(['blocked','ambiguous','finished'].includes(phase))throw Error(botHints[phase]);
      if(stable>=2&&phase==='active'){active=true;break}
      if(stable>=2&&['play','start'].includes(phase)&&!used.has(phase)){
        if(phase==='play'&&used.has('start'))throw Error('El inicio no se confirmó.');
        used.add(phase);
        statusBox.textContent='Confirmando '+phase+'…';
        await botView(phase,epoch);live();
      }
      await wait(370);
    }
    if(!active)throw Error('No se confirmó la partida. Selecciona un bot y comprueba el tablero.');
    const first=await view();
    if(!first)throw Error('No se ve un tablero de ordenador estable.');
    const side=first.side, moves=[];
    let before=initialBoard;
    if(side==='w'&&first.layout!==before)throw Error('Empieza una partida nueva. No conozco el historial.');
    session.engine=connectEngine();
    while(moves.length<240){
      live();
      statusBox.textContent='Stockfish · 2 s de análisis · jugada '+(Math.floor(moves.length/2)+1)+'…';
      await guard();live();
      const raw=await session.engine.turn([side,before,...moves]);live();
      await guard();live();
      if(!raw.startsWith('{'))throw Error(raw);
      const plan=JSON.parse(raw),uci=plan.move_uci;
      if(!uci&&plan.end){haltMatch(plan.end);return}
      if(uci){
        const report=document.querySelector('#searchStats');
        if(report)report.textContent='Última jugada · '+uci+' · '+plan.elapsed_ms+' ms'+(plan.depth?' · profundidad '+plan.depth:'');
        const phase=await request('phase',await botView('',epoch));live();
        if(phase!=='active')throw Error('Partida no activa. Detenido.');
        statusBox.textContent='Jugada '+(Math.floor(moves.length/2)+1)+' · '+uci;
        await view({before,side,uci,stage:0});await wait(140);
        await view({before,side,uci,stage:1});
        if(uci.length===5){
          await wait(260);
          const promoted=await view();
          if(promoted?.layout!==plan.after&&!plan.replies.some(r=>r.layout===promoted?.layout))await view({before,side,uci,stage:2});
        }
        moves.push(uci);
      }
      const sent=Date.now();
      let matched=null,seen=0,settled=false,verified=false;
      while(Date.now()-sent<60000){
        await wait(300);
        const snapshot=await view();
        if(!snapshot){if(++seen>12)throw Error('No se reconoce el tablero.');continue}
        if(snapshot.side!==side)throw Error('El tablero ha girado.');
        if(snapshot.layout===plan.after){
          if(plan.end){haltMatch(plan.end);return}
          statusBox.textContent=(uci?'Jugada verificada · '+uci+'. ':'')+'Esperando al bot…';
          settled=true;matched=null;continue;
        }
        const reply=plan.replies.find(r=>r.layout===snapshot.layout);
        if(reply){
          if(matched===reply.uci){moves.push(reply.uci);before=reply.layout;verified=true;break}
          matched=reply.uci;continue;
        }
        matched=null;
        if(Date.now()-sent>3800)throw Error(snapshot.layout===before?'La web no aceptó la jugada. No repito el clic.':'La posición no coincide con una respuesta legal.');
      }
      if(!verified)throw Error(settled?'Sin respuesta del bot.':'No se confirmó la jugada.');
    }
    haltMatch('Límite de 240 medias jugadas.');
  }catch(e){if(matchSession===session)haltMatch(e.message)}
}
function enableMatch(){
  const report=document.createElement('p');
  report.id='searchStats';
  report.textContent='Stockfish · 2 segundos por jugada';
  statusBox.after(report);
  const play=document.createElement('button');
  play.id='autoBot';play.textContent='Jugar partida contra el bot';
  play.onclick=runBot;
  document.querySelector('section').prepend(play);
  document.querySelector('#stop').addEventListener('click',()=>haltMatch('Partida detenida.'));
  document.addEventListener('visibilitychange',()=>{if(document.hidden)haltMatch('Panel oculto. Detenido.')});
  window.addEventListener('pagehide',()=>haltMatch('Panel cerrado.'));
  chrome.tabs.onActivated.addListener(()=>haltMatch('Pestaña cambiada.'));
  chrome.tabs.onUpdated.addListener((id,change)=>{if(id===tab.id&&(change.status==='loading'||change.url))haltMatch('Página cambiada.')});
}