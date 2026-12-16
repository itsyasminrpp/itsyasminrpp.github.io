const tempoTela = document.getElementById("tempo");
const anel = document.getElementById("anel");
const botaoIniciar = document.getElementById("iniciar");
const voltaCompleta = 628.3;

let minutosModo = 25;
let restante = minutosModo * 60;
let intervalo = null;
let ciclos = 0;

function formatar(segundos) {
  const m = String(Math.floor(segundos / 60)).padStart(2, "0");
  const s = String(segundos % 60).padStart(2, "0");
  return m + ":" + s;
}

function atualizarTela() {
  tempoTela.textContent = formatar(restante);
  const total = minutosModo * 60;
  anel.style.strokeDashoffset = voltaCompleta * (1 - restante / total);
  document.title = formatar(restante) + " · foco";
}

function desenharCiclos() {
  const bolinhas = document.getElementById("bolinhas");
  bolinhas.innerHTML = "";
  for (let i = 0; i < 4; i++) {
    const bolinha = document.createElement("span");
    if (i < ciclos % 4 || (ciclos > 0 && ciclos % 4 === 0)) bolinha.className = "cheia";
    bolinhas.appendChild(bolinha);
  }
}

function parar() {
  clearInterval(intervalo);
  intervalo = null;
  botaoIniciar.textContent = "continuar";
}

function bip() {
  try {
    const som = new AudioContext();
    const oscilador = som.createOscillator();
    oscilador.frequency.value = 880;
    oscilador.connect(som.destination);
    oscilador.start();
    oscilador.stop(som.currentTime + 0.3);
  } catch (e) {}
}

botaoIniciar.addEventListener("click", function () {
  if (intervalo) {
    parar();
    return;
  }

  botaoIniciar.textContent = "pausar";
  intervalo = setInterval(function () {
    restante--;
    atualizarTela();

    if (restante <= 0) {
      parar();
      bip();
      if (minutosModo === 25) {
        ciclos++;
        desenharCiclos();
      }
      restante = minutosModo * 60;
      botaoIniciar.textContent = "começar";
      atualizarTela();
    }
  }, 1000);
});

document.getElementById("zerar").addEventListener("click", function () {
  parar();
  restante = minutosModo * 60;
  botaoIniciar.textContent = "começar";
  atualizarTela();
});

document.getElementById("modos").addEventListener("click", function (evento) {
  if (evento.target.tagName !== "BUTTON") return;
  parar();
  document.querySelectorAll(".modos button").forEach(function (b) {
    b.classList.toggle("ativo", b === evento.target);
  });
  minutosModo = Number(evento.target.dataset.minutos);
  restante = minutosModo * 60;
  document.getElementById("modo-nome").textContent = evento.target.dataset.nome;
  document.body.classList.toggle("pausa", minutosModo !== 25);
  botaoIniciar.textContent = "começar";
  atualizarTela();
});

atualizarTela();
desenharCiclos();
