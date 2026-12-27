'use strict';
// TizenCast bridge: captura a tela do Windows, codifica em H.264, envia fMP4 por WebSocket
// para a TV e injeta teclado/mouse recebidos dela.
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { spawn, spawnSync, execFile } = require('child_process');
// o ws vem em lib/ws porque o instalador descarta pastas node_modules
let WebSocket; try { WebSocket = require('./lib/ws'); } catch (e) { WebSocket = require('ws'); }

const FFMPEG = process.env.FFMPEG || 'ffmpeg';
const DATA_DIR = process.env.TC_DATA_DIR || __dirname; // config.json e pin.txt (precisa ser gravavel)
const TV_DIR = path.resolve(process.env.TC_TV_DIR || path.join(__dirname, '..', 'tv'));
const DEFAULTS = {
  port: 8080,
  width: 1920,
  height: 1080,
  fps: 60,
  bitrateKbps: 12000,
  encoder: 'auto', // auto | h264_nvenc | h264_qsv | h264_amf | libx264
  audioDevice: '', // nome dshow, ex.: "Mixagem estéreo (Realtek Audio)"; vazio = sem áudio
  pin: '' // vazio = gera e guarda em pin.txt
};
let cfg = Object.assign({}, DEFAULTS);
try { Object.assign(cfg, JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'config.json'), 'utf8'))); } catch (e) {}

// Presets de qualidade escolhidos pela TV (menu > Qualidade)
const PRESETS = {
  jogo:   { label: 'Jogo 720p60 5 Mbps (menor latência)', width: 1280, height: 720,  fps: 60, bitrateKbps: 5000, game: true },
  jogohd: { label: 'Jogo HD 1080p60 8 Mbps',              width: 1920, height: 1080, fps: 60, bitrateKbps: 8000, game: true },
  max:   { label: 'Máxima 1080p60 12 Mbps', width: 1920, height: 1080, fps: 60, bitrateKbps: 12000 },
  alta:  { label: 'Alta 1080p30 8 Mbps',    width: 1920, height: 1080, fps: 30, bitrateKbps: 8000 },
  media: { label: 'Média 720p30 4 Mbps',    width: 1280, height: 720,  fps: 30, bitrateKbps: 4000 },
  baixa: { label: 'Baixa 720p30 2 Mbps',    width: 1280, height: 720,  fps: 30, bitrateKbps: 2000 },
  min:   { label: 'Mínima 480p24 1 Mbps',   width: 854,  height: 480,  fps: 24, bitrateKbps: 1000 }
};
function levelFor(q) { return String(cfg.level || (q.height <= 720 ? '4.0' : (q.fps > 30 ? '4.2' : '4.1'))); }
const FRAG_MS = Number(cfg.fragMs) > 0 ? Number(cfg.fragMs) : 0;
// A TV (Tizen 3) so decodifica se cada fragmento comecar num quadro-chave: um fragmento por GOP curto.
const FRAG = cfg.frag === 'every_frame' ? 'frag_every_frame' : 'frag_keyframe';
const DEFAULT_Q = PRESETS[cfg.quality] ? cfg.quality : 'alta';

if (process.argv.indexOf('--list-audio') >= 0) {
  const r = spawnSync(FFMPEG, ['-hide_banner', '-list_devices', 'true', '-f', 'dshow', '-i', 'dummy'], { encoding: 'utf8' });
  console.log(r.stderr || r.stdout);
  process.exit(0);
}

// ---------- PIN ----------
function loadPin() {
  if (cfg.pin) return String(cfg.pin);
  const f = path.join(DATA_DIR, 'pin.txt');
  try { const p = fs.readFileSync(f, 'utf8').trim(); if (/^\d{6}$/.test(p)) return p; } catch (e) {}
  const p = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  fs.writeFileSync(f, p);
  return p;
}
const PIN = loadPin();
function pinOk(given) {
  const a = Buffer.from(String(given || '')), b = Buffer.from(PIN);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
const failures = {}; // ip -> {n, until}

// ---------- Encoder ----------
function probeEncoder() {
  const order = cfg.encoder === 'auto' ? ['h264_nvenc', 'h264_qsv', 'h264_amf', 'libx264'] : [cfg.encoder];
  for (const enc of order) {
    if (enc === 'libx264') return enc;
    const r = spawnSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=black:s=1280x720:r=30',
      '-frames:v', '10', '-pix_fmt', 'nv12', '-c:v', enc, '-f', 'null', '-'], { timeout: 20000 });
    if (r.status === 0) return enc;
  }
  return 'libx264';
}

function videoArgs(enc, q) {
  const br = q.bitrateKbps, fps = q.fps;
  const rate = ['-b:v', br + 'k', '-maxrate', br + 'k', '-bufsize', Math.round(br * 2 / fps * 1.5) + 'k'];
  switch (enc) {
    case 'h264_nvenc':
      if (q.game) // modo jogo: perfil High + AQ comprimem melhor no mesmo bitrate, sem B-frames nem lookahead (latência mínima)
        return ['-c:v', enc, '-preset', 'p3', '-tune', 'ull', '-rc', 'cbr', '-zerolatency', '1', '-bf', '0', '-rc-lookahead', '0', '-spatial-aq', '1', '-aq-strength', '8', '-profile:v', 'high', '-level', levelFor(q)].concat(rate);
      return ['-c:v', enc, '-preset', 'p1', '-tune', 'ull', '-rc', 'cbr', '-zerolatency', '1', '-bf', '0', '-profile:v', 'main', '-level', levelFor(q)].concat(rate);
    case 'h264_qsv':
      return ['-c:v', enc, '-preset', 'veryfast', '-look_ahead', '0', '-bf', '0', '-profile:v', 'main', '-level', levelFor(q)].concat(rate);
    case 'h264_amf':
      return ['-c:v', enc, '-usage', 'ultralowlatency', '-rc', 'cbr', '-bf', '0', '-profile:v', 'main', '-level', levelFor(q)].concat(rate);
    default:
      return ['-c:v', 'libx264', '-preset', 'ultrafast', '-tune', 'zerolatency', '-bf', '0', '-profile:v', 'main', '-level', levelFor(q)].concat(rate);
  }
}

const AUDIO_UDP = process.env.TC_AUDIO_UDP ? Number(process.env.TC_AUDIO_UDP) : 0;
let audioOff = false; // vira true se o áudio travar o vídeo
function hasAudio() { return !audioOff && !!(AUDIO_UDP || cfg.audioDevice); }

// ---------- Monitores ----------
let monitors = [], monitor = Number(cfg.monitor) || 0; // monitor = indice escolhido
// Listar monitores leva alguns segundos (PowerShell): faz uma vez no início e depois atualiza em segundo plano,
// para não atrasar a conexão nem travar o áudio.
function useList(out) {
  try { const l = JSON.parse(String(out).trim()); if (Array.isArray(l) && l.length) monitors = l; }
  catch (e) { console.log('[monitores] falha ao listar: ' + e.message); }
  if (!monitors.length) monitors = [{ i: 0, x: 0, y: 0, w: 0, h: 0, primary: true }];
  if (monitor >= monitors.length) monitor = 0;
}
const MON_ARGS = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'monitors.ps1')];
function refreshMonitors() {
  if (!monitors.length) return useList(spawnSync('powershell.exe', MON_ARGS, { encoding: 'utf8', timeout: 8000, windowsHide: true }).stdout);
  execFile('powershell.exe', MON_ARGS, { timeout: 8000, windowsHide: true }, function (e, out) { if (!e) useList(out); });
}
function monitorInfo() { return monitors.map(function (m) { return { i: m.i, w: m.w, h: m.h, primary: !!m.primary }; }); }
function captureArgs(q) {
  const m = monitors[monitor] || null;
  if (useDda(q)) return ['-f', 'lavfi', '-i', 'ddagrab=output_idx=' + monitor + ':framerate=' + q.fps + ':draw_mouse=1,hwdownload,format=bgra'];
  const a = ['-f', 'gdigrab', '-framerate', String(q.fps), '-draw_mouse', '1'];
  if (m && m.w && monitors.length > 1) a.push('-offset_x', String(m.x), '-offset_y', String(m.y), '-video_size', m.w + 'x' + m.h);
  a.push('-i', 'desktop');
  return a;
}

let ddaBroken = false; // ddagrab nunca entregou um quadro nesta execução: não tentar de novo
let gdiOnly = false; // vira true se o ddagrab falhar nesta máquina
function useDda(q) { return !!q.game && !gdiOnly && !ddaBroken && cfg.capture !== 'gdi'; }

function ffmpegArgs(enc, q) {
  const w = q.width, h = q.height;
  const pix = enc === 'libx264' ? 'yuv420p' : 'nv12';
  const a = ['-hide_banner', '-loglevel', 'error', '-fflags', 'nobuffer', '-flags', 'low_delay',
    ].concat(captureArgs(q)); // modo jogo = ddagrab (DXGI), bem mais rápido; senão gdigrab
  if (!audioOff && AUDIO_UDP) {
    // relógio de parede + sem buffering: sem isso o muxer só fecha fragmentos a cada ~1 s (aumenta muito a latência)
    a.push('-fflags', 'nobuffer', '-use_wallclock_as_timestamps', '1', '-probesize', '32', '-analyzeduration', '0', '-thread_queue_size', '512', '-f', 's16le', '-ar', '48000', '-ac', '2', '-i', 'udp://127.0.0.1:' + AUDIO_UDP + '?fifo_size=500000&overrun_nonfatal=1');
  } else if (!audioOff && cfg.audioDevice) {
    a.push('-f', 'dshow', '-audio_buffer_size', '40', '-thread_queue_size', '512', '-i', 'audio=' + cfg.audioDevice);
  }
  a.push('-map', '0:v');
  if (hasAudio()) a.push('-map', '1:a');
  // DXGI entrega a imagem sem a rotação do monitor (ex.: monitor em pé): desfaz aqui. (gdigrab já vem girado)
  const mm = monitors[monitor], rotF = useDda(q) && mm ? ({ 1: 'transpose=1,', 3: 'transpose=2,', 2: 'hflip,vflip,' })[mm.rot] || '' : '';
  a.push('-vf', rotF + 'scale=' + w + ':' + h + ':force_original_aspect_ratio=decrease,pad=' + w + ':' + h + ':(ow-iw)/2:(oh-ih)/2,format=' + pix);
  a.push.apply(a, videoArgs(enc, q));
  const gop = Number(cfg.gopFrames) > 0 ? Number(cfg.gopFrames) : Math.max(2, Math.round(q.fps / (!q.game ? 10 : useDda(q) ? 15 : 30))); // ~100 ms (jogo: ~67 ms; o gdigrab só chega a ~30 fps)
  a.push('-g', String(gop), '-keyint_min', String(gop));
  if (hasAudio()) a.push('-af', 'asetpts=PTS-STARTPTS', '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-ac', '2');
  a.push('-muxdelay', '0', '-muxpreload', '0', '-max_interleave_delta', '200000');
  if (cfg.timescale) a.push('-video_track_timescale', String(cfg.timescale));
  if (FRAG_MS) a.push('-frag_duration', String(FRAG_MS * 1000));
  a.push('-f', 'mp4', '-movflags', 'empty_moov+default_base_moof' + (FRAG_MS ? '' : '+' + FRAG), '-flush_packets', '1', 'pipe:1');
  return a;
}

// ---------- fMP4 box parsing ----------
function BoxParser(onBox) {
  let buf = Buffer.alloc(0);
  this.push = function (chunk) {
    buf = buf.length ? Buffer.concat([buf, chunk]) : chunk;
    while (buf.length >= 8) {
      const size = buf.readUInt32BE(0);
      if (size < 8) { buf = Buffer.alloc(0); return; }
      if (buf.length < size) break;
      onBox(buf.slice(0, size), buf.toString('latin1', 4, 8));
      buf = buf.slice(size);
    }
  };
}
function codecFromInit(init, hasAudio) {
  const i = init.indexOf('avcC');
  let v = 'avc1.4d002a';
  if (i > 0) v = 'avc1.' + [init[i + 5], init[i + 6], init[i + 7]].map(function (b) { return (b < 16 ? '0' : '') + b.toString(16); }).join('');
  return 'video/mp4; codecs="' + v + (hasAudio ? ',mp4a.40.2' : '') + '"';
}
function isVideoKeyFrame(moof, mdat) {
  if (moof.length < 48 || moof.readUInt32BE(44) !== 1) return false; // track 1 = vídeo
  for (let p = 8; p + 5 <= mdat.length;) {
    const len = mdat.readUInt32BE(p);
    if ((mdat[p + 4] & 0x1f) === 5) return true;
    if (len <= 0) break;
    p += 4 + len;
  }
  return false;
}

// ---------- Input (PowerShell helper) ----------
let inputProc = null;
function sendInput(line) {
  if (!inputProc) {
    inputProc = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'input.ps1')],
      { stdio: ['pipe', 'ignore', 'inherit'], windowsHide: true });
    inputProc.on('exit', function () { inputProc = null; });
    inputProc.stdin.on('error', function () {});
  }
  inputProc.stdin.write(line + '\n');
}
const EXT_KEYS = { 33: 1, 34: 1, 35: 1, 36: 1, 37: 1, 38: 1, 39: 1, 40: 1, 45: 1, 46: 1, 91: 1, 92: 1 };
function int(v, lo, hi) { v = Math.round(Number(v)); if (!isFinite(v)) return 0; return Math.max(lo, Math.min(hi, v)); }
function handleInput(m) {
  switch (m.t) {
    case 'mm': sendInput('M ' + int(m.dx, -400, 400) + ' ' + int(m.dy, -400, 400)); break;
    case 'mb': sendInput('B ' + int(m.b, 0, 2) + ' ' + (m.d ? 1 : 0)); break;
    case 'wh': sendInput('W ' + int(m.d, -1200, 1200)); break;
    case 'k': { const vk = int(m.vk, 1, 254); sendInput('K ' + vk + ' ' + (m.d ? 1 : 0) + ' ' + (EXT_KEYS[vk] ? 1 : 0)); break; }
    case 'text': sendInput('T ' + Buffer.from(String(m.s || '').slice(0, 500), 'utf8').toString('base64')); break;
  }
}

// ---------- HTTP (serve o app da TV para testes no navegador) ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.xml': 'text/xml' };
const server = http.createServer(function (req, res) {
  let p = decodeURIComponent((req.url || '/').split('?')[0]);
  if (p === '/') p = '/index.html';
  const f = path.join(TV_DIR, path.normalize(p));
  if (f.indexOf(TV_DIR) !== 0) { res.writeHead(403); return res.end(); }
  fs.readFile(f, function (err, data) {
    if (err) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  });
});

// ---------- WebSocket ----------
const wss = new WebSocket.Server({ server: server, maxPayload: 64 * 1024 });
let active = null; // { ws, ff }
let encoder = null;

function stopStream() {
  if (!active) return;
  const a = active; active = null;
  try { a.ff && a.ff.kill('SIGKILL'); } catch (e) {}
  try { a.ws.close(); } catch (e) {}
}

function restartStream(ws, qkey) {
  if (!active || active.ws !== ws) return;
  const a = active; active = null;
  try { a.ff && a.ff.kill('SIGKILL'); } catch (e) {}
  console.log('Qualidade:', PRESETS[qkey].label);
  startStream(ws, qkey);
}

function startStream(ws, qkey) {
  if (cfg.forceQ && PRESETS[cfg.forceQ]) qkey = cfg.forceQ;
  const q = PRESETS[qkey] || PRESETS[DEFAULT_Q];
  qkey = PRESETS[qkey] ? qkey : DEFAULT_Q;
  if (!encoder) { console.log('Escolhendo encoder...'); encoder = probeEncoder(); console.log('Encoder:', encoder); }
  const ff = spawn(FFMPEG, ffmpegArgs(encoder, q), { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
  active = { ws: ws, ff: ff, q: qkey };
  ff.stderr.on('data', function (d) { process.stderr.write('[ffmpeg] ' + d); });
  ff.on('error', function (e) { send(ws, { t: 'err', msg: 'ffmpeg não encontrado: ' + e.message }); stopStream(); });
  const t0 = Date.now();
  ff.on('exit', function (code) {
    if (active && active.ff === ff && useDda(q)) { console.log('[captura] ddagrab falhou após ' + (Date.now() - t0) + ' ms (código ' + code + '); usando gdigrab'); gdiOnly = true; restartStream(ws, qkey); return; }
    if (active && active.ff === ff) { send(ws, { t: 'err', msg: 'ffmpeg encerrou (' + code + ')' }); stopStream(); } });

  let init = [], haveInit = false, pendingMoof = null, waitKey = false;
  const parser = new BoxParser(function (box, type) {
    if (ws.readyState !== WebSocket.OPEN) return;
    if (!active || active.ff !== ff) return; // ffmpeg antigo (troca de qualidade)
    if (!haveInit) {
      init.push(box);
      if (type === 'moov') {
        haveInit = true;
        const buf = Buffer.concat(init);
        send(ws, { t: 'init', mime: codecFromInit(buf, hasAudio()), w: q.width, h: q.height, fps: q.fps, q: qkey, fragMs: FRAG_MS, mon: monitor, mons: monitorInfo() });
        ws.send(buf);
      }
      return;
    }
    if (type === 'moof') { pendingMoof = box; return; }
    if (type !== 'mdat' || !pendingMoof) return;
    const moof = pendingMoof; pendingMoof = null;
    if (ws.bufferedAmount > 1.5 * 1024 * 1024) waitKey = true; // rede lenta: descarta até o próximo keyframe
    if (waitKey) { if (isVideoKeyFrame(moof, box)) waitKey = false; else { if (ws._stat) ws._stat.drop(); return; } }
    if (ws._stat) ws._stat.add(moof.length + box.length);
    ws.send(Buffer.concat([moof, box]));
  });
  // estatísticas + vigia: se o ffmpeg parar de entregar dados, reinicia o vídeo (e tira o áudio se ele for o culpado)
  let gotData = false;
  let lastOut = Date.now(), sent = 0, dropped = 0, maxBuf = 0, stalls = 0;
  const origSend = ws.send.bind(ws);
  ff.stdout.on('data', function (d) { lastOut = Date.now(); gotData = true; parser.push(d); });
  const timer = setInterval(function () {
    if (!active || active.ff !== ff) { clearInterval(timer); return; }
    maxBuf = Math.max(maxBuf, ws.bufferedAmount);
    const gap = Date.now() - lastOut;
    // ddagrab parado (sem nenhum quadro): troca para gdigrab, sem culpar o áudio
    if (useDda(q) && gap > 3000) {
      console.log('[captura] ddagrab sem dados há ' + gap + ' ms; usando gdigrab');
      gdiOnly = true; if (!gotData) ddaBroken = true; clearInterval(timer); restartStream(ws, qkey); return;
    }
    if (gap > 4000) {
      console.log('[vigia] ffmpeg sem dados há ' + gap + ' ms; reiniciando' + (hasAudio() && ++stalls >= 1 ? ' sem áudio' : ''));
      if (hasAudio()) audioOff = true;
      clearInterval(timer); restartStream(ws, qkey); return;
    }
  }, 1000);
  const stat = setInterval(function () {
    if (!active || active.ff !== ff) { clearInterval(stat); return; }
    console.log('[stat] enviado=' + (sent >> 10) + 'KB descartados=' + dropped + ' fila_max=' + (maxBuf >> 10) + 'KB fila_agora=' + (ws.bufferedAmount >> 10) + 'KB');
    sent = 0; dropped = 0; maxBuf = 0;
  }, 5000);
  ff.on('exit', function () { clearInterval(timer); clearInterval(stat); });
  ws._stat = { add: function (n) { sent += n; }, drop: function () { dropped++; } };
}

function send(ws, o) { try { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(o)); } catch (e) {} }

wss.on('connection', function (ws, req) {
  const ip = req.socket.remoteAddress;
  try { req.socket.setNoDelay(true); } catch (e) {}
  audioOff = false; // tenta o áudio de novo a cada conexão
  let authed = false;
  const timer = setTimeout(function () { if (!authed) ws.close(); }, 5000);
  ws.on('message', function (data, isBinary) {
    let m;
    try { m = JSON.parse(data.toString()); } catch (e) { return; }
    if (!authed) {
      const f = failures[ip] || (failures[ip] = { n: 0, until: 0 });
      if (Date.now() < f.until) { send(ws, { t: 'err', msg: 'Muitas tentativas, aguarde 1 min' }); return ws.close(); }
      if (m.t !== 'auth' || !pinOk(m.pin)) {
        if (++f.n >= 5) { f.until = Date.now() + 60000; f.n = 0; }
        send(ws, { t: 'err', msg: 'PIN incorreto' });
        return ws.close();
      }
      f.n = 0; authed = true; clearTimeout(timer);
      console.log('TV conectada:', ip);
      if (active && active.ws !== ws) { // outro aparelho estava assistindo: avisa antes de derrubar (evita briga de reconexão)
        console.log('[aviso] ' + ip + ' tomou a transmissão de outro cliente');
        send(active.ws, { t: 'err', msg: 'Outro aparelho assumiu a transmissão (' + String(ip).replace('::ffff:', '') + ').' });
      }
      stopStream();
      gdiOnly = false;
      refreshMonitors();
      if (Number.isInteger(m.mon) && m.mon >= 0 && m.mon < monitors.length) monitor = m.mon;
      startStream(ws, m.q);
      return;
    }
    if (m.t === 'cfg') {
      gdiOnly = false; // o usuário trocou algo: tenta o ddagrab de novo no modo jogo
      if (Number.isInteger(m.mon) && m.mon >= 0 && m.mon < monitors.length) monitor = m.mon;
      if (PRESETS[m.q] || m.mon !== undefined) if (active) restartStream(ws, PRESETS[m.q] ? m.q : active.q);
      return;
    }
    if (m.t === 'log') { console.log('[TV] ' + String(m.s).slice(0, 400)); return; }
    handleInput(m);
  });
  ws.on('close', function () { clearTimeout(timer); if (active && active.ws === ws) { console.log('TV desconectada'); stopStream(); } });
  ws.on('error', function () {});
});

sendInput('M 0 0'); // aquece o helper de entrada (compilação do Add-Type leva alguns segundos)
console.log('Escolhendo encoder (pode levar alguns segundos)...');
encoder = probeEncoder();
console.log('Encoder:', encoder);
refreshMonitors(); // primeira listagem já pronta antes da TV conectar
server.listen(cfg.port, '0.0.0.0', function () {
  console.log('\n=== TizenCast ===');
  const ips = [];
  const ifs = os.networkInterfaces();
  Object.keys(ifs).forEach(function (n) { ifs[n].forEach(function (a) { if (a.family === 'IPv4' && !a.internal) ips.push(a.address); }); });
  ips.forEach(function (ip) { console.log('Endereço para a TV: ' + ip + ':' + cfg.port); });
  console.log('PIN: ' + PIN);
  console.log('Teste no navegador: http://localhost:' + cfg.port + '\n');
});
process.on('SIGINT', function () { stopStream(); process.exit(0); });
