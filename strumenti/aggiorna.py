"""Scarica i file gratuiti di Cardmarket (prezzi e catalogo, sealed compresi) e aggiorna l'app.
Uso: python3 aggiorna.py [cartella dati dell'app]
Se un file manca, e' rotto o molto piu' piccolo del solito, si ferma e i dati vecchi restano."""
import json, os, pathlib, subprocess, sys, tempfile, time, urllib.request

BASE = 'https://downloads.s3.cardmarket.com/productCatalog/'
GIOCHI = {'pokemon': 6, 'yugioh': 3}
FILE = {'p.json': ('priceGuide/price_guide_{}.json', 'priceGuides'),
        's.json': ('productList/products_singles_{}.json', 'products'),
        'n.json': ('productList/products_nonsingles_{}.json', 'products')}
qui = pathlib.Path(__file__).resolve().parent
dati = pathlib.Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else qui.parent / 'app' / 'dati'


def scarica(url):
    for prova in range(3):
        try:
            with urllib.request.urlopen(url, timeout=90) as r:
                return r.read()
        except OSError as e:
            errore = e
            if prova < 2: time.sleep(10 * (prova + 1))
    sys.exit(f'Scaricamento non riuscito: {url} ({errore})')


def leggi(f):
    return json.loads(f.read_text().split('=', 1)[1].rstrip().rstrip(';'))


# Cartella di lavoro accanto ai dati, cosi' lo scambio finale dei file e' immediato
with tempfile.TemporaryDirectory(dir=dati.parent, prefix='.aggiorna-') as t:
    t = pathlib.Path(t)
    nuovi = t / 'nuovi'; nuovi.mkdir()
    for gioco, n in GIOCHI.items():
        (t / gioco).mkdir()
        for nome, (percorso, chiave) in FILE.items():
            testo = scarica(BASE + percorso.format(n))
            try:
                assert len(json.loads(testo)[chiave]) > 100
            except Exception:
                sys.exit(f'File non valido: {percorso.format(n)}. Tengo i dati vecchi.')
            (t / gioco / nome).write_bytes(testo)
    subprocess.run([sys.executable, '-I', str(qui / 'prepara_dati.py'), str(t / 'pokemon'), str(nuovi), str(t / 'yugioh')], check=True)

    vecchio, nuovo = dati / 'prezzi.js', leggi(nuovi / 'prezzi.js')
    if vecchio.exists():
        prima = leggi(vecchio)
        if nuovo['data'] < prima['data']:
            sys.exit(f"Il file di Cardmarket e' piu' vecchio ({nuovo['data']}) dei dati che ho ({prima['data']}). Non cambio nulla.")
    for f in nuovi.iterdir():
        v = dati / f.name
        if v.exists() and f.stat().st_size < v.stat().st_size * .8:
            sys.exit(f'{f.name} e\' molto piu\' piccolo del solito. Tengo i dati vecchi.')
    for f in nuovi.iterdir():
        os.replace(f, dati / f.name)
print('Prezzi aggiornati al', nuovo['data'])
