# Chunks de frances

Juego estatico de flashcards para practicar chunks de frances.

## Uso local

Abre `index.html` en un navegador moderno, o sirve esta carpeta con un servidor local:

```bash
python -m http.server 8788
```

## Publicacion en Cloudflare Pages

Esta carpeta no requiere build.

- Build command: dejar vacio o usar `exit 0`
- Build output directory: `/` si el repositorio contiene solo esta carpeta
- Production branch: `main`

## Actualizar chunks

Los datos principales estan en:

- `data/chunks.json`
- `data/chunks.js`

La app carga `data/chunks.js`. Si editas `chunks.json`, recuerda regenerar o actualizar tambien `chunks.js`.
