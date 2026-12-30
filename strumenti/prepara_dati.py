"""Trasforma i file scaricati da Cardmarket nei tre file leggeri usati dall'app.
Uso: python3 -I prepara_dati.py <cartella con p.json s.json n.json> <cartella dati dell'app> [cartella Yu-Gi-Oh!]"""
import json, sys, pathlib, statistics
src, out = map(pathlib.Path, sys.argv[1:3])
leggi = lambda f: json.loads((src / f).read_text())
guida, carte, sealed = leggi('p.json'), leggi('s.json')['products'], leggi('n.json')['products']

def prezzo(r, suf=''):
    # Tendenza Cardmarket. Se manca, o se dista piu' di 5 volte dalle medie
    # (a volte e' sbagliata: 0,02 contro 398), uso la media centrale.
    # Il solo prezzo minimo non basta: resta "senza prezzo".
    t = r.get('trend' + suf)
    medie = [v for k in ('avg30', 'avg7', 'avg') if (v := r.get(k + suf))]
    m = round(statistics.median(medie), 2) if medie else None
    if t and (not m or m / 5 <= t <= m * 5): return t
    return m

def scrivi(nome, var, dati):
    (out / nome).write_text(f'window.{var}=' + json.dumps(dati, ensure_ascii=False, separators=(',', ':')) + ';\n')

prezzi = {r['idProduct']: [prezzo(r), prezzo(r, '-holo')] for r in guida['priceGuides']}
scrivi('prezzi.js', 'PREZZI', {'data': guida['createdAt'][:10], 'p': prezzi})
scrivi('sealed.js', 'SEALED', [[p['idProduct'], p['name'], p['categoryName'].replace('Pokémon ', '')] for p in sealed if p['categoryName'] != 'Pokémon Coins'])

def listino(carte, sealed):
    # Il listino non dice il nome del set: lo ricavo dalla bustina con lo stesso codice espansione.
    sets = {}
    for p in sealed:
        if p['categoryName'].endswith(' Booster') and p['name'].endswith(' Booster'):
            n = p['name'][:-8]
            if len(n) < len(sets.get(p['idExpansion'], 'x' * 99)): sets[p['idExpansion']] = n
    # Se non esiste la bustina uso il nome del prodotto piu' corto dello stesso set (mazzi, tin, cofanetti)
    altri = {}
    for p in sealed:
        e = p['idExpansion']
        if e not in sets and len(p['name']) < len(altri.get(e, 'x' * 999)): altri[e] = p['name']
    sets = {**altri, **sets}
    return [[p['idProduct'], p['name'].replace('""', '"'), sets.get(p['idExpansion'], '')] for p in carte]
scrivi('listino.js', 'LISTINO', listino(carte, sealed))
# Yu-Gi-Oh! (facoltativo): terza cartella con gli stessi tre file
if len(sys.argv) > 3:
    src = pathlib.Path(sys.argv[3])
    scrivi('prezzi-yugioh.js', 'PREZZI_YGO', {r['idProduct']: [v] for r in leggi('p.json')['priceGuides'] if (v := prezzo(r))})
    scrivi('listino-yugioh.js', 'LISTINO_YGO', listino(leggi('s.json')['products'], leggi('n.json')['products']))
print(guida['createdAt'], len(prezzi), 'prezzi,', len(sealed), 'sealed,', len(carte), 'carte')
