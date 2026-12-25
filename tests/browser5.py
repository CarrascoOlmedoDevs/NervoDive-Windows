from playwright.sync_api import sync_playwright
from pathlib import Path
import tempfile
with sync_playwright() as pw,tempfile.TemporaryDirectory() as profile:
 ext=Path('chrome').resolve()
 ctx=pw.chromium.launch_persistent_context(profile,channel='chromium',headless=True,args=[f'--disable-extensions-except={ext}',f'--load-extension={ext}'])
 p=ctx.new_page()
 p.on('pageerror',lambda e: print('ERROR',e))
 p.goto("chrome-extension://noanfdpkcnebcaiaidnpehfknnkopfpe/popup.html")
 print(p.evaluate("""async()=>await chrome.runtime.sendNativeMessage('live.codevs.nervodive',{host:'www.google.com',op:'results',path:'/',values:[],words:['NervoDive','NervoDive','Blood']})"""))
 print(p.evaluate("""async()=>{
  const send=(host,path,op,values=[],words=[])=>chrome.runtime.sendNativeMessage('live.codevs.nervodive',{host,path,op,values,words});
  const initial='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';
  const plan=JSON.parse(await send('www.chess.com','/play/computer','play-bot',[],['w',initial]));
  if(!plan.move_uci||plan.replies.length!==20)throw Error('Missing chess plan');
  if(await send('www.chess.com','/play/online','play-bot',[],['w',initial])!=='Unsupported input')throw Error('Wrong board');
  const results=await Promise.all([
    send('www.youtube.com','/','video',[1,123,246]),
    send('example.org','/','summary',[2,3,4],['Test','Notes']),
    send('www.chess.com','/play/online','board',[],['bad','w']),
    send('www.chess.com','/play/computer','board',[],['rnbqkbnrpppppppp................................PPPPPPPPRNBQKBNR','w'])
  ]);
  if(!results[0].includes('2:03')||!results[1].includes('3 botones')||results[2]!=='Unsupported input'||!results[3].includes('bestmove'))throw Error(JSON.stringify(results));
  return 'Browser host QA passed'
 }"""))
 ctx.close()
