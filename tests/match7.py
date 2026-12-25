"""Run a synthetic computer board only. Block all network requests."""
import sys,json,subprocess,os,struct
from pathlib import Path
from playwright.sync_api import sync_playwright
from check5 import run
os.environ['ND_TEST_EXE']=str(Path(sys.argv[1] if len(sys.argv)>1 else 'nervodive.exe').resolve())
python=Path(sys.executable)
def plan(op, values, words):
    return run('www.chess.com',op,values,words,'/play/computer')
def session_turn(words):
    raw=json.dumps(dict(host='www.chess.com',path='/play/computer',op='match-session',values=[],words=words)).encode()
    host.stdin.write(struct.pack('<I',len(raw))+raw)
    host.stdin.flush()
    return json.loads(host.stdout.read(struct.unpack('<I',host.stdout.read(4))[0]))
def push(history,move):
    result=subprocess.check_output([str(python),'-c',"""import chess,json,sys
b=chess.Board()
for m in json.loads(sys.argv[1]):b.push_uci(m)
b.push_uci(sys.argv[2])
reply=""
if not b.is_game_over():
    m=next(iter(b.legal_moves))
    reply=m.uci()
    b.push(m)
print(json.dumps([b.board_fen(),reply,b.result()]))""",json.dumps(history),move])
    return json.loads(result)
with sync_playwright() as pw:
    b=pw.chromium.launch()
    for color in ('w','b'):
        host=subprocess.Popen([os.environ['ND_TEST_EXE'],'chrome-extension://noanfdpkcnebcaiaidnpehfknnkopfpe/'],stdin=subprocess.PIPE,stdout=subprocess.PIPE)
        p=b.new_page(viewport=dict(width=1200,height=820))
        p.route('**/*',lambda route:route.fulfill(content_type='text/html',body="""<main>
        <wc-chess-board id=board-play-computer style="display:block;width:480px;height:480px;background:grey"></wc-chess-board>
        <button id=target>Play</button></main><section></section><pre></pre>"""))
        p.goto('https://www.chess.com/play/computer')
        p.expose_function('plan',plan)
        p.expose_function('engineTurn',session_turn)
        p.expose_function('closeEngine',lambda:host.stdin.close())
        p.expose_function('push',push)
        for script in ('observe','match'):p.add_script_tag(content=Path(f'chrome/{script}.js').read_text(encoding='utf8').replace('await wait(300)','await wait(55)').replace('await wait(140)','await wait(35)'))
        p.evaluate("""side=>{
          window.tab={id:1};window.url=new URL(location.href);window.statusBox=document.querySelector('pre');
          window.guard=async()=>{};
          window.request=(op,v=[],w=[])=>plan(op,v,w);
          window.chrome=window.chrome||{};
          window.ports=0;
          chrome.runtime={connectNative(){
            ports++;let receive;
            return {onMessage:{addListener:fn=>receive=fn},onDisconnect:{addListener(){}},
              disconnect:()=>closeEngine(),postMessage:msg=>engineTurn(msg.words).then(receive)}
          }};
          chrome.scripting={executeScript:async({func,args})=>[{result:func(...args)}]};
          chrome.tabs={onActivated:{addListener(){}},onUpdated:{addListener(){}}};
          const board=document.querySelector('wc-chess-board');
          if(side==='b')board.className='flipped';
          const draw=fen=>{
            board.replaceChildren();
            fen.split('/').forEach((row,y)=>{
              let x=0;
              for(const c of row){
                if(+c){x+=Number(c);continue}
                const el=document.createElement('span');
                el.className='piece '+(c===c.toUpperCase()?'w':'b')+c.toLowerCase()+' square-'+(++x)+(8-y);
                board.append(el)
              }
            })
          };
          draw(initialBoard);
          window.moves=[];window.startClicks=0;
          target.onclick=()=>{
            startClicks++;target.innerText=startClicks===1?'Start':'Resign';
            if(side==='b'&&startClicks===2){
              moves.push('e2e4');draw('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR')
            }
          };
          let selection='';
          board.onclick=async e=>{
            const r=board.getBoundingClientRect();
            const x=Math.floor((e.clientX-r.left)/60),y=Math.floor((e.clientY-r.top)/60);
            selection+=String.fromCharCode(97+(side==='w'?x:7-x))+(side==='w'?8-y:y+1);
            if(selection.length===4){
              let move=selection;selection='';
              const pawn=board.querySelector('.piece.'+side+'p.square-'+(move.charCodeAt(0)-96)+move[1]);
              if(pawn&&move[3]===(side==='w'?'8':'1')){
                const pick=await new Promise(resolve=>{
                  for(const type of 'qrbn'){
                    const option=document.createElement('button');
                    option.className='promotion-piece '+side+type;
                    option.textContent=type;
                    option.onclick=event=>{event.stopPropagation();resolve(type)};
                    board.append(option)
                  }
                });
                move+=pick;
              }
              const [fen,reply,outcome]=await push(moves,move);
              moves.push(move);if(reply)moves.push(reply);window.outcome=outcome;
              draw(fen);
              if(outcome!=='*')document.body.insertAdjacentHTML('beforeend','<div data-game-over="true">Done</div>');
            }
          };
          setupBot();enableMatch();
        }""",color)
        p.click('#autoBot')
        p.wait_for_function("!matchSession",timeout=180000)
        print(color,p.evaluate("[moves.length,outcome]"),p.locator('pre').inner_text())
        assert p.evaluate("startClicks===2 && moves.length>=6 && outcome!=='*' && statusBox.textContent.includes('Fin de partida')")
        assert p.evaluate('ports===1') and host.wait(timeout=5)==0
        p.close()
    b.close()