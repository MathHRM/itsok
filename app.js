/* Simple 4-7-8 breathing timer (no dependencies). */

const els = {
  startStop: document.getElementById("startStop"),
  reset: document.getElementById("reset"),
  seconds: document.getElementById("seconds"),
  phaseLabel: document.getElementById("phaseLabel"),
  phaseShort: document.getElementById("phaseShort"),
  phaseHint: document.getElementById("phaseHint"),
  cycles: document.getElementById("cycles"),
  tip: document.getElementById("tip"),
  ringProgress: document.querySelector(".ring__progress"),
};

const PHASES = [
  {
    key: "INHALE",
    label: "Inspire",
    short: "4",
    seconds: 4,
    accentVar: "--cool-1",
    hint: "Encha os pulmoes devagar, sem pressa.",
  },
  {
    key: "HOLD",
    label: "Segure",
    short: "7",
    seconds: 7,
    accentVar: "--cool-2",
    hint: "Sustente com suavidade. Voce esta seguro(a).",
  },
  {
    key: "EXHALE",
    label: "Expire",
    short: "8",
    seconds: 8,
    accentVar: "--cool-3",
    hint: "Solte o ar como se apagasse uma vela.",
  },
];

const TIPS = [
  "Voce nao precisa resolver tudo agora. So respire.",
  "Ansiedade e uma onda: ela sobe, quebra e passa.",
  "Seu corpo aprende com repeticao. Um ciclo de cada vez.",
  "Volte para o presente: sinta o ar entrando e saindo.",
  "Pense menor: o proximo segundo e suficiente.",
  "Voce esta fazendo o seu melhor. Isso ja conta.",
  "Inspire calma, segure firmeza, expire tensao.",
  "Gentileza consigo: voce merece um ritmo mais lento.",
  "Nao lute contra o pensamento. Deixe-o passar.",
  "Seu peito pode relaxar. Sua mandibula pode soltar.",
  "Cada exalacao e um pequeno 'soltar'.",
  "Seu sistema nervoso entende sinais simples: ar e tempo.",
  "Se vier um pensamento, diga: 'eu vejo voce' e volte ao ar.",
  "A tranquilidade nao e ausencia de medo; e presenca de cuidado.",
  "O agora nao exige perfeicao. So presenca.",
  "O corpo gosta de previsibilidade. Este ritmo e um abraco.",
  "Seus ombros podem cair um pouco. Deixe o peso ir.",
  "O coracao pode bater rapido e ainda assim voce pode ficar bem.",
  "Respirar devagar e uma forma de dizer: 'esta tudo bem'.",
  "Se a mente correr, voce fica com o ar. Ele te traz de volta.",
  "Voce nao esta atrasado(a). Voce esta aqui.",
  "O desconforto nao e perigo. Ele passa.",
  "Uma exalacao longa ajuda o corpo a desacelerar.",
  "Diminua o volume do mundo por alguns segundos.",
  "Voce pode ser gentil e firme ao mesmo tempo.",
  "Sinta os pes no chao. Apoio e agora.",
  "Se a cabeca ficar cheia, volte para a contagem.",
  "Solte a lingua do ceu da boca. Relaxe o rosto.",
  "O ar entra sozinho. Voce so precisa permitir.",
  "Menos forca, mais constancia.",
  "Um pensamento e so um pensamento. Voce escolhe o foco.",
  "Voce pode observar sem reagir.",
  "O corpo entende quando voce alonga a saida do ar.",
  "Nao existe 'perfeito'. Existe presente.",
  "Se vier a pressa, responda com lentidao.",
  "Respire como quem abre uma janela.",
  "Deixe o ar sair ate o fim, sem apertar.",
  "Voce nao precisa ganhar da ansiedade. So atravesse.",
  "Este momento ja esta passando. Continue respirando.",
  "Se sentir tensao, relaxe a barriga na exalacao.",
  "A calma chega em gotas. Cada ciclo conta.",
  "Voce e maior do que esta sensacao.",
  "Fique com o simples: inspire, segure, expire.",
  "Tudo o que voce precisa agora cabe em um sopro.",
  "Seu ritmo interno pode desacelerar com voce.",
  "Uma pausa nao e perda de tempo. E cuidado.",
  "Voce esta treinando o corpo a confiar.",
  "O ar frio entrando. O ar morno saindo.",
  "Se o pensamento insistir, agradeca e volte para o ar.",
  "Voce pode recomecar a qualquer segundo.",
];

// "Loading tips" pacing (slower = calmer).
const TIP_FIRST_SWAP_MS = 5200;
const TIP_MIN_INTERVAL_MS = 6200;
const TIP_JITTER_MS = 2600;

const prefersReducedMotion = window.matchMedia(
  "(prefers-reduced-motion: reduce)"
).matches;

const ring = {
  r: 52,
  circumference: 2 * Math.PI * 52,
};

els.ringProgress.style.strokeDasharray = String(ring.circumference);
els.ringProgress.style.strokeDashoffset = "0";

let rafId = null;
let running = false;
let phaseIndex = 0;
let phaseStartMs = 0;
let phaseDurationMs = PHASES[0].seconds * 1000;
let cycles = 0;
let lastWholeSecond = null;
let nextTipSwapMs = 0;
let lastTip = "";

function nowMs() {
  return performance.now();
}

function clamp(n, a, b) {
  return Math.min(b, Math.max(a, n));
}

function setAccentFromPhase(phase) {
  const root = document.documentElement;
  const accent = getComputedStyle(root).getPropertyValue(phase.accentVar).trim();
  root.style.setProperty("--accent", accent);
}

function setTip(text) {
  if (!text || text === els.tip.textContent) return;
  els.tip.classList.remove("is-changing");
  // Trigger reflow so animation restarts.
  void els.tip.offsetWidth; // eslint-disable-line no-unused-expressions
  els.tip.textContent = text;
  els.tip.classList.add("is-changing");
}

function pickTip() {
  if (TIPS.length === 0) return "";
  let candidate = TIPS[Math.floor(Math.random() * TIPS.length)];
  if (TIPS.length > 1) {
    let tries = 0;
    while (candidate === lastTip && tries < 6) {
      candidate = TIPS[Math.floor(Math.random() * TIPS.length)];
      tries += 1;
    }
  }
  lastTip = candidate;
  return candidate;
}

function phaseSpecificTip(phase) {
  if (phase.key === "INHALE") return "Inspire pelo nariz, como se abrisse espaco por dentro.";
  if (phase.key === "HOLD") return "Segure com gentileza. Nada de forcar.";
  return "Expire mais longo: a calma gosta de saida lenta.";
}

function setPhase(i) {
  phaseIndex = ((i % PHASES.length) + PHASES.length) % PHASES.length;
  const phase = PHASES[phaseIndex];

  phaseDurationMs = phase.seconds * 1000;
  phaseStartMs = nowMs();
  lastWholeSecond = null;

  setAccentFromPhase(phase);
  els.phaseLabel.textContent = phase.label;
  els.phaseShort.textContent = phase.short;
  els.phaseHint.textContent = phase.hint;

  setTip(phaseSpecificTip(phase));
  nextTipSwapMs = phaseStartMs + TIP_FIRST_SWAP_MS;

  // Reset ring to full at phase start.
  els.ringProgress.style.strokeDashoffset = "0";
}

function setIdleUI() {
  document.documentElement.style.removeProperty("--accent");
  els.phaseLabel.textContent = "Pronto";
  els.phaseShort.textContent = "-";
  els.phaseHint.textContent = "Toque em iniciar e siga o ritmo.";
  els.seconds.textContent = String(PHASES.reduce((s, p) => s + p.seconds, 0));
  els.ringProgress.style.strokeDashoffset = "0";
  els.startStop.querySelector(".btn__text").textContent = "Iniciar";
  els.startStop.classList.remove("is-running");
  setTip(pickTip());
}

function setRunningUI() {
  els.startStop.querySelector(".btn__text").textContent = "Parar";
  els.startStop.classList.add("is-running");
}

function addRipple(evt) {
  const btn = evt.currentTarget;
  const rect = btn.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height) * 1.2;
  const x = evt.clientX - rect.left - size / 2;
  const y = evt.clientY - rect.top - size / 2;

  const ripple = document.createElement("span");
  ripple.className = "ripple";
  ripple.style.width = `${size}px`;
  ripple.style.height = `${size}px`;
  ripple.style.left = `${x}px`;
  ripple.style.top = `${y}px`;

  btn.appendChild(ripple);
  window.setTimeout(() => ripple.remove(), 650);
}

function stop() {
  running = false;
  if (rafId) cancelAnimationFrame(rafId);
  rafId = null;
  setIdleUI();
}

function start() {
  running = true;
  setRunningUI();
  setPhase(0);
  rafId = requestAnimationFrame(tick);
}

function resetAll() {
  cycles = 0;
  els.cycles.textContent = String(cycles);
  stop();
}

function onPhaseEnd() {
  const phase = PHASES[phaseIndex];
  if (phase.key === "EXHALE") {
    cycles += 1;
    els.cycles.textContent = String(cycles);
    setTip("Bom trabalho. Um ciclo completo e um passo a mais.");
  }
  setPhase(phaseIndex + 1);
}

function tick() {
  if (!running) return;

  const t = nowMs();
  const elapsed = t - phaseStartMs;
  const remainingMs = clamp(phaseDurationMs - elapsed, 0, phaseDurationMs);

  const phase = PHASES[phaseIndex];
  const remaining = Math.ceil(remainingMs / 1000);

  if (lastWholeSecond !== remaining) {
    lastWholeSecond = remaining;
    els.seconds.textContent = String(remaining);
    if (!prefersReducedMotion) {
      els.seconds.style.transform = "translateZ(0) scale(1.02)";
      window.setTimeout(() => {
        els.seconds.style.transform = "translateZ(0) scale(1)";
      }, 110);
    }
  }

  const progressRemaining = remainingMs / phaseDurationMs; // 1 -> 0
  const dashoffset = ring.circumference * (1 - progressRemaining);
  els.ringProgress.style.strokeDashoffset = String(dashoffset);

  if (t >= nextTipSwapMs) {
    setTip(pickTip());
    nextTipSwapMs = t + TIP_MIN_INTERVAL_MS + Math.random() * TIP_JITTER_MS;
  }

  if (elapsed >= phaseDurationMs) {
    onPhaseEnd();
  }

  rafId = requestAnimationFrame(tick);
}

els.startStop.addEventListener("click", (evt) => {
  addRipple(evt);
  if (running) stop();
  else start();
});

els.reset.addEventListener("click", (evt) => {
  addRipple(evt);
  resetAll();
});

// Initial state.
setIdleUI();
