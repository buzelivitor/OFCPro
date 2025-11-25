# OFC-Pro

OFC-Pro é um analisador de Open-Face Chinese Poker (OFC) com OCR e motor Monte Carlo.

## Como usar localmente

1. Instale Node.js (LTS)
2. `npm install`
3. Em desenvolvimento:
   - `npm run dev` (abre o site)
   - em outro terminal: `ELECTRON_START_URL=http://localhost:5173 npm run electron:dev`
4. Para gerar instalador Windows:
   - `npm run build`
   - `npm run build:electron:pack`

## GitHub Actions
Este repositório inclui workflows para gerar automaticamente o instalador Windows quando você publicar uma Release.

Enjoy!
