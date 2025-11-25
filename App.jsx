import React, { useState, useRef, useEffect } from 'react';
import Tesseract from 'tesseract.js';
import WorkerPool from './workerPool.js';

const workerUrl = new URL('./worker.js', import.meta.url);

function parseCardTextChunk(tok){
  const s = tok.trim().toUpperCase();
  if(!s) return null;
  let rank = s.length===3 && s.startsWith('10') ? 'T' : s[0];
  if(rank==='1') rank='T';
  const suit = s[s.length-1].toLowerCase();
  const validRanks = '23456789TJQKA';
  const validSuits = ['s','h','d','c'];
  if(!validRanks.includes(rank) || !validSuits.includes(suit)) return null;
  return { rank, suit };
}
function parseOCRText(txt){
  const toks = txt.split(/[^A-Za-z0-9]+/).filter(Boolean);
  const cards = [];
  for(const t of toks){ const c = parseCardTextChunk(t); if(c) cards.push(c); }
  return cards;
}

export default function App(){
  const [input, setInput] = useState('');
  const [cards, setCards] = useState([]);
  const [result, setResult] = useState(null);
  const [iterations, setIterations] = useState(2000);
  const [ocrRunning, setOcrRunning] = useState(false);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const poolRef = useRef(null);
  const [workerBusy, setWorkerBusy] = useState(false);
  const [ocrText, setOcrText] = useState('');

  useEffect(()=>{
    poolRef.current = new WorkerPool(workerUrl, Math.max(1, navigator.hardwareConcurrency ? Math.min(4, navigator.hardwareConcurrency - 1) : 2));
    return ()=> poolRef.current && poolRef.current.terminate();
  },[]);

  function handleParse(){
    const parts = input.split(/[,\s]+/).filter(Boolean);
    const parsed = [];
    for(const p of parts){
      const s = p.trim().toUpperCase();
      let rank = s.length===3 && s.startsWith('10') ? 'T' : s[0];
      const suit = s[s.length-1].toLowerCase();
      const validRanks = '23456789TJQKA';
      const validSuits = ['s','h','d','c'];
      if(validRanks.includes(rank) && validSuits.includes(suit)) parsed.push({rank,suit});
    }
    setCards(parsed); setResult(null);
  }

  function handleAuto(){
    if(!poolRef.current) return alert('Workers not ready');
    if(cards.length < 13) alert('Aviso: recomendações com menos de 13 cartas são menos precisas.');
    setWorkerBusy(true);
    poolRef.current.run({ type:'run', cards, iterations }).then(res=>{ setResult(res); setWorkerBusy(false); }).catch(err=>{ console.error(err); setWorkerBusy(false); });
  }

  async function startCamera(){
    try{ const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); if(videoRef.current){ videoRef.current.srcObject = s; videoRef.current.play(); } }catch(e){ alert('Não foi possível acessar a câmera: '+e.message); }
  }
  function stopCamera(){ const stream = videoRef.current && videoRef.current.srcObject; if(stream){ const tracks = stream.getTracks(); tracks.forEach(t=>t.stop()); videoRef.current.srcObject = null; } }

  async function captureAndOCR(){
    if(!videoRef.current) return;
    setOcrRunning(true);
    const v = videoRef.current; const c = canvasRef.current; c.width = v.videoWidth; c.height = v.videoHeight; const ctx = c.getContext('2d'); ctx.drawImage(v,0,0,c.width,c.height);
    const dataUrl = c.toDataURL('image/jpeg', 0.9);
    try{
      const { data: { text } } = await Tesseract.recognize(dataUrl, 'eng', { logger: m => {} });
      setOcrText(text);
      const parsed = parseOCRText(text);
      setCards(parsed);
      setInput(parsed.map(c=>c.rank+c.suit).join(' '));
    }catch(e){ alert('OCR falhou: '+e.message); }
    setOcrRunning(false);
  }

  return (
    <div>
      <h1>OFC-Pro — Analyzer</h1>
      <p>Cole cartas (ex: As Kh Td 7c QS) ou use a câmera para capturar.</p>
      <textarea rows={3} style={{width:'100%'}} value={input} onChange={e=>setInput(e.target.value)} />
      <div style={{marginTop:8}}>
        <button onClick={handleParse} className='card'>Parse</button>
        <button onClick={handleAuto} className='card' disabled={workerBusy}>{workerBusy? 'Rodando...':'Auto Recommend'}</button>
        <input type='number' value={iterations} onChange={e=>setIterations(parseInt(e.target.value||'0'))} style={{width:120, marginLeft:8}} />
      </div>
      <div style={{display:'flex', gap:16, marginTop:16}}>
        <div style={{flex:1}}>
          <h3>Cartas</h3>
          <div>{cards.length? cards.map((c,i)=>(<span key={i} className='card'>{c.rank}{c.suit}</span>)) : <div className='card'>Nenhuma carta</div>}</div>
          <h4 style={{marginTop:12}}>Resultado</h4>
          {result ? (
            <div>
              <div>Método: {result.method}</div>
              <div>Foul? {result.score.foul? 'SIM':'NÃO'}</div>
              <div>Base: {result.score.base}</div>
              <div>Royalties: {result.score.royalties}</div>
              <div>Total estimado: {result.score.total}</div>
              <div style={{marginTop:8}}>
                <div>Back: {result.back.map((c,i)=>(<span key={i} className='card'>{c.rank}{c.suit}</span>))}</div>
                <div>Middle: {result.middle.map((c,i)=>(<span key={i} className='card'>{c.rank}{c.suit}</span>))}</div>
                <div>Front: {result.front.map((c,i)=>(<span key={i} className='card'>{c.rank}{c.suit}</span>))}</div>
              </div>
            </div>
          ) : <div className='card'>Nenhum resultado gerado</div>}
        </div>
        <div style={{width:360}}>
          <h3>Câmera & OCR</h3>
          <video ref={videoRef} style={{width:'100%', border:'1px solid #cbd5e1', borderRadius:8}} playsInline muted></video>
          <div style={{marginTop:8}}>
            <button onClick={startCamera} className='card'>Iniciar câmera</button>
            <button onClick={stopCamera} className='card'>Parar câmera</button>
            <button onClick={captureAndOCR} className='card' disabled={ocrRunning}>{ocrRunning? 'OCR...' : 'Capturar & OCR'}</button>
          </div>
          <canvas ref={canvasRef} style={{display:'none'}} />
          <div style={{marginTop:8}}>
            <strong>Resultado OCR (texto cru)</strong>
            <pre style={{whiteSpace:'pre-wrap', background:'#fff', padding:8, borderRadius:6, border:'1px solid #e2e8f0'}}>{ocrText||'—'}</pre>
          </div>
        </div>
      </div>
    </div>
  );
}
