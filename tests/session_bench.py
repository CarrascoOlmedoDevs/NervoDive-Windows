"""Run with the python-chess environment. No network or browser."""
import json,struct,subprocess as sp,statistics as st,sys,time,random,ctypes as ct
from pathlib import Path
import chess
exe=str(Path(sys.argv[1] if len(sys.argv)>1 else 'nervodive.exe').resolve())
cmd=[exe,'chrome-extension://noanfdpkcnebcaiaidnpehfknnkopfpe/']
def packet(board,op):
    payload=dict(host='www.chess.com',path='/play/computer',op=op,values=[],words=['w',board.board_fen(),*[m.uci() for m in board.move_stack]])
    raw=json.dumps(payload).encode()
    return struct.pack('<I',len(raw))+raw
def read(stream):
    n=struct.unpack('<I',stream.read(4))[0]
    return json.loads(stream.read(n))
def validate(board,plan):
    trial=board.copy()
    trial.push_uci(plan['move_uci'])
    assert trial.board_fen()==plan['after']
    replies={}
    for m in list(trial.legal_moves):
        trial.push(m)
        replies[m.uci()]=trial.board_fen()
        trial.pop()
    assert replies=={r['uci']:r['layout'] for r in plan['replies']}
    return trial
def engine_pid(pid):
    script=f"Get-CimInstance Win32_Process -Filter 'ParentProcessId={pid}' | Where-Object Name -Like 'stockfish*' | Select-Object -ExpandProperty ProcessId"
    return int(sp.check_output(['powershell','-NoProfile','-Command',script],text=True).strip())
def check_gone(pid):
    kernel=ct.WinDLL('kernel32')
    kernel.OpenProcess.restype=ct.c_void_p
    h=kernel.OpenProcess(0x100000,False,pid)
    if h:
        try:assert kernel.WaitForSingleObject(ct.c_void_p(h),2000)==0
        finally:kernel.CloseHandle(ct.c_void_p(h))
rng=random.Random(741)
now=time.perf_counter_ns
results=[]
for game in range(3):
    board=chess.Board()
    host=None
    for turn in range(11):
        modes=['single','session']
        rng.shuffle(modes)
        row={'game':game,'turn':turn,'fen':board.fen()}
        for mode in modes:
            data=packet(board,'play-bot' if mode=='single' else 'match-session')
            start=now()
            if mode=='single':
                raw=sp.run(cmd,input=data,capture_output=True,timeout=12,check=True).stdout
                response=json.loads(raw[4:])
            else:
                if not host:host=sp.Popen(cmd,stdin=sp.PIPE,stdout=sp.PIPE)
                host.stdin.write(data);host.stdin.flush()
                response=read(host.stdout)
            row[mode]=(now()-start)/1e6
            assert response.startswith('{'),response
            plan=json.loads(response)
            row[mode+'_move']=plan['move_uci']
            trial=validate(board,plan)
            if mode=='session':next_board=trial
        if turn==0:pid=engine_pid(host.pid)
        if turn==9:assert engine_pid(host.pid)==pid
        results.append(row)
        board=next_board
        if board.is_game_over():break
        board.push(rng.choice(list(board.legal_moves)))
        if board.is_game_over():break
    host.stdin.close()
    assert host.wait(timeout=5)==0
    check_gone(pid)
    print('game',game,'moves',turn+1,'engine reuse and cleanup verified',flush=True)
Path('.blood/session-bench.json').write_text(json.dumps(results,indent=2))
for mode in ['single','session']:
    v=[r[mode] for r in results if r['turn']]
    print(mode,'warm n',len(v),'median',st.median(v),'p95',st.quantiles(v,n=100,method='inclusive')[94],'cold',st.median(r[mode] for r in results if not r['turn']),'total',sum(r[mode] for r in results))
print('same moves',sum(r['single_move']==r['session_move'] for r in results),'of',len(results))
