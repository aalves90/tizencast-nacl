'use strict';
const $ = (id) => document.getElementById(id);
const tr = window.i18n.tr;
let S = null, sel = null, pollTimer = null;

const pcIp = () => (S && S.ips.length ? S.ips[0].address : '');

/* ---------- Painel ---------- */
function render(s) {
  S = s;
  if (s.lang && s.lang !== window.i18n.get()) useLang(s.lang);
  $('ver').textContent = tr('versão {0}', s.version);
  const view = {
    running: ['Pronto para a TV', 'Abra o app TizenCast na TV.', 'ok'],
    conflict: ['Outro programa está usando as portas de vídeo', 'Se o Sunshine estiver instalado neste PC, feche-o e desinstale: o TizenCast já faz o trabalho dele.', 'err'],
    error: ['O motor de vídeo parou', 'Feche o TizenCast pelo ícone perto do relógio e abra de novo.', 'err']
  }[s.sun] || ['Iniciando...', 'Leva alguns segundos na primeira vez.', 'wait'];
  $('statusTitle').textContent = tr(view[0]); $('statusSub').textContent = tr(view[1]); $('dot').className = 'dot ' + view[2];
  $('pcIp').textContent = pcIp() || tr('não encontrado');
  $('sunState').textContent = tr({ running: 'Ligado', conflict: 'Portas ocupadas', error: 'Parado' }[s.sun] || 'iniciando...');
  $('sunState').className = 'pill ' + (s.sun === 'running' ? 'ok' : (s.sun === 'conflict' || s.sun === 'error' ? 'bad' : ''));
  const p = s.pair[0];
  $('pairCard').classList.toggle('hidden', !p);
  if (p) $('pairText').textContent = tr('{0} ({1}) quer se conectar a este PC.', p.name, p.address);
  const m = $('monitor');
  const key = JSON.stringify([s.monitors, s.monitor]);
  if (m.dataset.key !== key) {
    m.dataset.key = key; m.innerHTML = '';
    s.monitors.forEach((d, i) => {
      const o = document.createElement('option'); o.value = d.id;
      o.textContent = (i + 1) + ' - ' + d.name + (d.primary ? ' ' + tr('(principal)') : '') + (d.width ? ' ' + d.width + 'x' + d.height : '');
      o.selected = s.monitor ? d.id === s.monitor : d.primary; m.appendChild(o);
    });
  }
  m.disabled = s.sun !== 'running' || s.monitors.length < 2;
  $('autostart').checked = !!s.settings.autostart;
  $('keepawake').checked = s.settings.keepAwake !== false;
  $('hostIp').textContent = pcIp() || tr('(não encontrado)');
  $('otherIps').textContent = s.ips.length > 1 ? tr('Outros IPs deste PC, se o primeiro não funcionar: {0}', s.ips.slice(1).map((i) => i.address).join(', ')) : '';
  $('fIp').textContent = pcIp();
  $('logBox').textContent = s.log.join('\n');
  const ckb = $('ck-bridge').firstElementChild;
  ckb.className = 'ic ' + ((s.sun === 'conflict' || s.sun === 'error') ? 'bad' : 'ok'); ckb.textContent = (s.sun === 'conflict' || s.sun === 'error') ? '✗' : '✓';
}

let fw = { ok: null, net: [] }, pubAlias = '';
async function refreshFw() {
  fw = await window.api.firewallStatus();
  const pill = $('fwState');
  pill.textContent = tr(fw.ok ? 'Liberado' : 'Bloqueado'); pill.className = 'pill ' + (fw.ok ? 'ok' : 'bad');
  $('btnFw').classList.toggle('hidden', !!fw.ok);
  const mine = S && S.ips.length ? S.ips[0].name : '';
  const prof = fw.net.find((n) => n.InterfaceAlias === mine);
  const pub = prof && prof.NetworkCategory === 0;
  pubAlias = pub ? mine : '';
  $('btnNet').classList.toggle('hidden', !pub);
  const w = $('netWarn');
  w.classList.toggle('hidden', !pub);
  if (pub) w.textContent = tr('Sua rede ({0}) está como "Pública", e o Windows bloqueia a TV nesse caso. Em Configurações › Rede e Internet, mude para "Privada".', mine);
  return { fwOk: !!fw.ok, pub: !!pub };
}
async function doFirewall(btn) {
  btn.disabled = true; btn.textContent = tr('Aguardando permissão...');
  await window.api.openFirewall();
  btn.disabled = false; btn.textContent = tr('Liberar');
  await refreshFw(); if (!$('s1').classList.contains('hidden')) runChecks();
}

document.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', () => {
  const id = b.getAttribute('data-copy');
  window.api.copy($(id).textContent);
  const o = b.textContent; b.textContent = tr('Copiado'); setTimeout(() => { b.textContent = o; }, 1200);
}));
$('btnAllow').onclick = async () => {
  const b = $('btnAllow'); b.disabled = true;
  const ok = await window.api.pairApprove(S.pair[0].id);
  b.disabled = false; if (!ok) alert(tr('Não consegui parear. Confira o motor de vídeo e tente de novo na TV.'));
};
$('btnDeny').onclick = () => window.api.pairDeny(S.pair[0].id);
$('monitor').onchange = (e) => window.api.setMonitor(e.target.value);
async function doNet(b) {
  b.disabled = true; const o = b.textContent; b.textContent = tr('Aguardando permissão...');
  await window.api.netPrivate(pubAlias);
  b.disabled = false; b.textContent = o;
  await refreshFw(); if (!$('s1').classList.contains('hidden')) runChecks();
}
$('btnNet').onclick = () => doNet($('btnNet'));
$('btnNet2').onclick = () => doNet($('btnNet2'));
$('btnFw').onclick = () => doFirewall($('btnFw'));
$('btnFw2').onclick = () => doFirewall($('btnFw2'));
$('autostart').onchange = (e) => window.api.setAutostart(e.target.checked);
$('keepawake').onchange = (e) => window.api.setKeepAwake(e.target.checked);
$('btnLogs').onclick = () => $('logBox').classList.toggle('hidden');
$('btnHide').onclick = () => window.api.hide();

/* ---------- Assistente ---------- */
function showView(w) { $('view-dash').classList.toggle('hidden', w); $('view-wizard').classList.toggle('hidden', !w); }
function goStep(n) {
  [1, 2, 3, 4, 5].forEach((i) => $('s' + i).classList.toggle('hidden', i !== n));
  [].forEach.call($('stepper').children, (li, i) => { li.className = i + 1 === n ? 'cur' : (i + 1 < n ? 'done' : ''); });
  stopPoll();
  if (n === 1) runChecks();
  if (n === 3) startDetect();
  if (n === 4) { $('barFill').style.width = '0'; $('instText').textContent = tr('Pronto para instalar em {0}.', sel.name || sel.ip); $('instErr').classList.add('hidden'); $('btnInstall').disabled = false; $('btnInstall').textContent = tr('Instalar na TV'); }
  if (n === 5) { $('launchMsg').textContent = ''; }
}
function ck(id, state, extra) { const li = $(id), ic = li.firstElementChild; ic.className = 'ic ' + state; ic.textContent = { ok: '✓', bad: '✗', warn: '!' }[state] || '…'; }
async function runChecks() {
  ck('ck-bridge', S.sun === 'running' ? 'ok' : 'bad');
  const r = await refreshFw();
  ck('ck-fw', r.fwOk ? 'ok' : 'bad'); $('btnFw2').classList.toggle('hidden', r.fwOk);
  ck('ck-net', r.pub ? 'warn' : 'ok');
  $('ck-net').querySelector('.t').textContent = tr(r.pub ? 'Sua rede está como Pública: o Windows bloquearia a TV' : 'Rede configurada como Privada');
  $('btnNet2').classList.toggle('hidden', !r.pub);
}
$('btnWizard').onclick = () => { sel = null; showView(true); goStep(1); };
$('w-cancel1').onclick = () => showView(false);
$('w-next1').onclick = () => goStep(2);
$('w-back2').onclick = () => goStep(1);
$('w-back3').onclick = () => goStep(2);
$('w-back4').onclick = () => goStep(3);

function selectTv(t) {
  sel = t; $('w-next2').disabled = false;
  [].forEach.call($('tvList').children, (el) => el.classList.toggle('sel', el.dataset.ip === t.ip));
}
function renderTvs(list) {
  const box = $('tvList'); box.innerHTML = '';
  list.forEach((t) => {
    const d = document.createElement('div'); d.className = 'tv'; d.dataset.ip = t.ip;
    d.innerHTML = '<div style="flex:1"><b></b><div class="muted small"></div></div><span class="pill"></span>';
    d.querySelector('b').textContent = t.name + (t.model ? ' (' + t.model + ')' : '');
    d.querySelector('.muted').textContent = t.ip;
    const p = d.querySelector('.pill'); p.textContent = tr(t.devMode ? 'Modo Desenvolvedor: ligado' : 'Modo Desenvolvedor: desligado'); if (t.devMode) p.classList.add('ok');
    d.onclick = () => selectTv(t); box.appendChild(d);
  });
  if (list.length === 1) selectTv(list[0]);
}
$('btnScan').onclick = async () => {
  const b = $('btnScan'); b.disabled = true; $('w-next2').disabled = true; sel = null;
  $('scanMsg').textContent = tr('Procurando TVs Samsung na rede (uns 10 segundos)...'); $('tvList').innerHTML = '';
  const tvs = await window.api.scanTv();
  b.disabled = false; b.textContent = tr('Procurar de novo');
  if (tvs.length) { $('scanMsg').textContent = tr('{0} TV(s) encontrada(s). Escolha a sua:', tvs.length); renderTvs(tvs); }
  else $('scanMsg').textContent = tr('Nenhuma TV encontrada. Confira se a TV está ligada e na mesma rede deste PC, e tente de novo, ou digite o IP abaixo.');
};
$('btnManual').onclick = async () => {
  const ip = $('manualIp').value.trim();
  if (!/^\d+\.\d+\.\d+\.\d+$/.test(ip)) { $('scanMsg').textContent = tr('Digite um IP no formato 192.168.0.132.'); return; }
  $('scanMsg').textContent = tr('Testando {0}...', ip);
  const t = (await window.api.inspectTv(ip));
  if (t) { $('scanMsg').textContent = tr('TV encontrada.'); renderTvs([t]); return; }
  const c = await window.api.checkTv(ip);
  if (c.online || c.devMode) { $('scanMsg').textContent = tr('Dispositivo respondeu. Usando este IP.'); renderTvs([{ ip, name: tr('TV Samsung'), model: '', devMode: c.devMode }]); }
  else $('scanMsg').textContent = tr('Não consegui falar com {0}. Confira o IP e se a TV está ligada.', ip);
};
$('w-next2').onclick = () => goStep(3);

function stopPoll() { if (pollTimer) { clearInterval(pollTimer); pollTimer = null; } }
function setDetected(ok) {
  $('detect').classList.toggle('ok', ok);
  $('detect').querySelector('.dot').className = 'dot ' + (ok ? 'ok' : 'wait');
  $('detectText').textContent = tr(ok ? 'Modo Desenvolvedor detectado na TV. Pode continuar.' : 'Aguardando o Modo Desenvolvedor da TV...');
  $('w-next3').disabled = !ok;
}
async function checkNow() { const r = await window.api.checkTv(sel.ip); setDetected(r.devMode); if (r.devMode) stopPoll(); return r.devMode; }
function startDetect() {
  $('tvName').textContent = (sel.name || 'TV') + ' (' + sel.ip + ')';
  setDetected(false); checkNow(); pollTimer = setInterval(checkNow, 3000);
}
$('btnCheckNow').onclick = checkNow;
$('w-next3').onclick = () => goStep(4);

window.api.onInstall((p) => {
  if (p.pct !== undefined) $('barFill').style.width = p.pct + '%';
  if (p.text) $('instText').textContent = p.text;
});
$('btnInstall').onclick = async () => {
  const b = $('btnInstall'); b.disabled = true; $('instErr').classList.add('hidden'); $('barFill').style.width = '3%';
  const r = await window.api.installTv(sel.ip);
  if (r.ok) { goStep(5); return; }
  $('instErr').textContent = r.message || tr('A instalação falhou.'); $('instErr').classList.remove('hidden');
  b.disabled = false; b.textContent = tr('Tentar de novo'); $('barFill').style.width = '0';
};
$('btnLaunch').onclick = async () => {
  $('launchMsg').textContent = tr('Abrindo o app na TV...');
  const ok = await window.api.launchTv(sel.ip);
  $('launchMsg').textContent = tr(ok ? 'Comando enviado. Olhe a tela da TV.' : 'Não consegui abrir. Abra manualmente: Apps › TizenCast.');
};
$('w-finish').onclick = async () => { await window.api.setupDone(); showView(false); };

/* ---------- Idioma ---------- */
function useLang(lang) {
  window.i18n.set(lang); window.i18n.apply(document);
  $('lang').value = window.i18n.get();
  $('monitor').dataset.key = ''; // redesenha a lista de monitores
}
$('lang').onchange = async (e) => {
  useLang(await window.api.setLang(e.target.value));
  render(S); refreshFw();
};

/* ---------- Início ---------- */
window.api.onState(render);
(async () => {
  S = await window.api.state(); render(S); refreshFw();
  setInterval(refreshFw, 30000);
  if (!S.settings.setupDone) { showView(true); goStep(1); }
})();
