from pathlib import Path
from playwright.sync_api import sync_playwright
import tempfile,subprocess,time

def ids():
    return set(subprocess.check_output(['powershell','-NoProfile','-Command',"""Get-CimInstance Win32_Process -Filter "Name LIKE 'stockfish%'" | Select-Object -ExpandProperty ProcessId"""],text=True).split())

with sync_playwright() as pw,tempfile.TemporaryDirectory() as profile:
    ext=Path('chrome').resolve()
    ctx=pw.chromium.launch_persistent_context(profile,channel='chromium',headless=True,args=[f'--disable-extensions-except={ext}',f'--load-extension={ext}'])
    p=ctx.new_page()
    p.goto('chrome-extension://noanfdpkcnebcaiaidnpehfknnkopfpe/popup.html')
    p.wait_for_timeout(650)
    before=ids()
    p.evaluate("""async()=>{
      url=new URL('https://www.chess.com/play/computer');
      document.querySelector('section').innerHTML='<button id="botAction"></button><button id="stop"></button>';
      enableMatch();
      matchSession={engine:connectEngine()};
      window.one=JSON.parse(await matchSession.engine.turn(['w',initialBoard]));
    }""")
    live=ids()-before
    assert len(live)==1,live
    print(p.evaluate("""async()=>{
      const reply=one.replies[0];
      const two=JSON.parse(await matchSession.engine.turn(['w',reply.layout,one.move_uci,reply.uci]));
      if(!one.depth||!two.depth||one.elapsed_ms<1500||two.elapsed_ms<1500)throw Error('Missing search evidence');
      return [one.move_uci,one.depth,one.elapsed_ms,reply.uci,two.move_uci,two.depth,two.elapsed_ms]
    }"""))
    assert live==ids()-before
    p.click('#stop')
    time.sleep(.5)
    assert not (live & ids())
    print('Chrome: single Stockfish PID and stop cleanup verified')
    ctx.close()
