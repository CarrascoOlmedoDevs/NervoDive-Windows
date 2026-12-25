import subprocess as sp,json,struct
def run(host,op,v=[],w=[],path='/'):
 b=json.dumps(dict(host=host,path=path,op=op,values=v,words=w)).encode()
 r=sp.run([__import__('os').getenv('ND_TEST_EXE','nervodive.exe'),'chrome-extension://noanfdpkcnebcaiaidnpehfknnkopfpe/'],input=struct.pack('<I',len(b))+b,capture_output=True,timeout=10)
 assert r.returncode==0,(r.returncode,r.stderr[:150])
 assert len(r.stdout)==struct.unpack('<I',r.stdout[:4])[0]+4
 return json.loads(r.stdout[4:])
if __name__=='__main__':
 print(run('www.chess.com','board',[],['rnbqkbnrpppppppp................................PPPPPPPPRNBQKBNR','w'],'/play/computer'))
 print(run('youtube.com','video',[0,65,123]))
 print(run('google.com','results',[],['A','B','A']))
