"""Junta index.html e assets/ em um único arquivo: python3 gerar-arquivo-unico.py"""
import base64, pathlib, re
aqui = pathlib.Path(__file__).parent
tipo = {'.webp': 'image/webp', '.woff2': 'font/woff2'}
def embute(m):
    f = aqui / m[0]
    return f"data:{tipo[f.suffix]};base64,{base64.b64encode(f.read_bytes()).decode()}"
html = (aqui / 'index.html').read_text(encoding='utf-8')
(aqui / 'matchclub-arquivo-unico.html').write_text(re.sub(r'assets/[\w-]+\.\w+', embute, html), encoding='utf-8')
