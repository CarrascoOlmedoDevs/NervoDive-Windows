"""Intercept every navigation. Never reach the real site or an account."""
import json, struct, subprocess, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
binary=str(Path(sys.argv[1] if len(sys.argv)>1 else 'nervodive.exe').resolve())
def phase(values):
    msg=json.dumps(dict(host='www.chess.com',path='/play/computer',op='phase',words=[],values=values)).encode()
    reply=subprocess.run([binary,'chrome-extension://noanfdpkcnebcaiaidnpehfknnkopfpe/'],input=struct.pack('<I',len(msg))+msg,capture_output=True,check=True)
    return json.loads(reply.stdout[4:])
with sync_playwright() as pw:
    b=pw.chromium.launch()
    p=b.new_page()
    p.route('**/*',lambda route:route.fulfill(content_type='text/html',body="""<main>
    <wc-chess-board id=board-play-computer style="display:block;width:300px;height:100px"><i class=piece></i><i class=piece></i></wc-chess-board>
    <button id=target>Play</button></main><section></section><pre></pre>"""))
    p.goto('https://www.chess.com/play/computer')
    p.expose_function('phase',phase)
    p.add_script_tag(path='chrome/observe.js')
    p.evaluate("""()=>{
      window.tab={id:1};window.url=new URL(location.href);window.statusBox=document.querySelector('pre');
      window.guard=async()=>{};
      window.request=(_,values)=>phase(values);
      window.chrome=window.chrome||{};window.chrome.scripting={executeScript:async({func,args})=>[{result:func(...args)}]};
      window.clicks=0;
      target.onclick=()=>{clicks++;setTimeout(()=>target.innerText=clicks===1?'Start':'Resign',120)};
      setupBot()
    }""")
    p.get_by_text('Pulsar Play',exact=True).click(timeout=4000)
    p.get_by_text('Pulsar Start',exact=True).click(timeout=4000)
    p.wait_for_function("statusBox.textContent.includes('Partida iniciada')",timeout=4000)
    assert p.evaluate("clicks")==2
    assert p.locator('#botAction').is_hidden()
    p.evaluate("target.innerText='Start';target.onclick=()=>clicks++;void 0")
    p.locator('#observe').click()
    p.get_by_text('Pulsar Start',exact=True).click(timeout=4000)
    p.wait_for_function("statusBox.textContent.includes('No se confirmó')",timeout=12000)
    assert p.evaluate("clicks")==3,p.evaluate("clicks")
    p.locator('#observe').click()
    p.locator('#stop').click()
    p.wait_for_timeout(650)
    assert p.locator('#botAction').is_hidden() and p.locator('pre').inner_text()=='Detenido.'
    assert p.evaluate("()=>{target.disabled=true;return inspectBot(location.href,'start')}") is None
    assert p.evaluate("()=>{target.disabled=false;target.after(target.cloneNode(true));return inspectBot(location.href,'start')}") is None
    assert p.evaluate("()=>{history.pushState({},'', '/play/online');return inspectBot(location.href)}") is None
    assert p.evaluate("clicks")==3,p.evaluate("clicks")
    print('PASS: Play, delayed Start, verified start, timeout without retry, stop, disabled, ambiguous, wrong route')
    b.close()
