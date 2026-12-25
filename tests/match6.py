"""Independent offline replay. Run with the existing python-chess environment."""
import chess,re,subprocess,sys
from pathlib import Path
if len(sys.argv)>1:
    text=Path(sys.argv[1]).read_text(encoding="utf-16")
else:
    text=subprocess.run(['nervodive.exe'],input=b"1\n/chess\n/exit\n",capture_output=True,check=True,timeout=140).stderr.decode()
board=chess.Board()
for num,color,move in re.findall(r'(?m)^(\d+) ([wb]) . ([a-h][1-8][a-h][1-8][qrbn]?)',text):
    assert board.fullmove_number==int(num) and board.turn==(color=='w')
    assert not board.is_game_over()
    board.push_uci(move)
assert board.ply()>0
if "Jaque mate." in text:
    assert board.is_checkmate()
    assert ("Ganan blancas" in text)==(board.turn==chess.BLACK)
elif 'material insuficiente' in text: assert board.is_insufficient_material()
elif 'ahogado' in text: assert board.is_stalemate()
elif 'repetición' in text: assert board.is_repetition(3)
elif '50 movimientos' in text: assert board.is_fifty_moves()
else: raise AssertionError(text[-240:])
print('Validated',board.ply(),'plies',board.result(claim_draw=True))