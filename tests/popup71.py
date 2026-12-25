from pathlib import Path
from playwright.sync_api import sync_playwright
import tempfile
with sync_playwright() as pw,tempfile.TemporaryDirectory() as profile:
    ext=Path('chrome').resolve()
    ctx=pw.chromium.launch_persistent_context(profile,channel='chromium',headless=True,args=[f'--disable-extensions-except={ext}',f'--load-extension={ext}'])
    page=ctx.new_page()
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.add_init_script("""if(location.protocol==="chrome-extension:"){
      const mode=location.hash.slice(1);
      const good='https://www.chess.com/play/computer';
      let calls=0;
      chrome.tabs.query=async()=>{
        calls++;
        if(mode==='missing')return [];
        const url=mode==='good'||mode==='switch'||(mode==='delay'&&calls>1)?good:mode==='invalid'?'bad URL':mode==='restricted'?'chrome://extensions/':undefined;
        return [{id:mode==='switch'&&calls>1?2:1,windowId:1,status:'complete',url}];
      };
      chrome.scripting.executeScript=async({func})=>{
        if(mode==='fallback'&&func.name!=='inspectBot')return [{result:good}];
        if(func.name==='inspectBot')return [{result:[1,0,0,0,1,0,1]}];
        throw Error('Not permitted');
      };
    }""")
    for mode in ['invalid','restricted','missing','hidden','switch','good','fallback','delay']:
        page.goto('about:blank')
        page.goto('chrome-extension://noanfdpkcnebcaiaidnpehfknnkopfpe/popup.html#'+mode)
        if mode in ['good','fallback','delay']:
            page.locator('#autoBot').wait_for(timeout=4000)
            page.locator('#botAction').wait_for(timeout=4000)
        elif mode=='switch': page.get_by_text('Cambió la pestaña',exact=False).wait_for(timeout=4000)
        else: page.get_by_text('Reintentar').wait_for(timeout=4000)
        assert 'Invalid URL' not in page.locator('body').inner_text()
        print(mode,'OK')
    ctx.close()
    assert not errors,errors
