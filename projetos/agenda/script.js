const dias = ["segunda", "terça", "quarta", "quinta", "sexta"];
const nomesSemana = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

const exemplo = [
  { texto: "Revisar layout da landing page", tag: "trabalho", dia: "segunda", feita: true },
  { texto: "Entregar trabalho de Banco de Dados", tag: "faculdade", dia: "segunda", feita: false },
  { texto: "Responder cliente no WhatsApp", tag: "trabalho", dia: "terça", feita: false },
  { texto: "Academia", tag: "pessoal", dia: "terça", feita: true },
  { texto: "Estudar Flutter", tag: "faculdade", dia: "quarta", feita: false },
  { texto: "Publicar post no LinkedIn", tag: "trabalho", dia: "quinta", feita: false },
  { texto: "Mercado", tag: "pessoal", dia: "sexta", feita: false }
];

let tarefas = carregar();
let filtro = "todas";

function carregar() {
  try {
    const salvo = localStorage.getItem("agenda-yasmin");
    if (salvo) return JSON.parse(salvo);
  } catch (e) {}
  return exemplo;
}

function salvar() {
  try {
    localStorage.setItem("agenda-yasmin", JSON.stringify(tarefas));
  } catch (e) {}
}

// dia de hoje (no fim de semana, mostra segunda)
const hojeNumero = new Date().getDay();
const hoje = hojeNumero >= 1 && hojeNumero <= 5 ? nomesSemana[hojeNumero] : "segunda";

document.getElementById("hoje").textContent = new Date().toLocaleDateString("pt-BR", {
  weekday: "long", day: "numeric", month: "long"
});

const selectDia = document.getElementById("dia");
dias.forEach(function (dia) {
  const opcao = document.createElement("option");
  opcao.value = dia;
  opcao.textContent = dia;
  if (dia === hoje) opcao.selected = true;
  selectDia.appendChild(opcao);
});

function desenhar() {
  const semana = document.getElementById("semana");
  semana.innerHTML = "";

  dias.forEach(function (dia) {
    const coluna = document.createElement("div");
    coluna.className = "dia" + (dia === hoje ? " hoje" : "");

    const doDia = tarefas.filter(function (t) {
      return t.dia === dia && (filtro === "todas" || t.tag === filtro);
    });

    const titulo = document.createElement("p");
    titulo.className = "dia-nome";
    titulo.innerHTML = "<span>" + dia + "</span><span>" + doDia.length + "</span>";
    coluna.appendChild(titulo);

    if (doDia.length === 0) {
      const vazio = document.createElement("p");
      vazio.className = "vazio";
      vazio.textContent = "nada por aqui ✦";
      coluna.appendChild(vazio);
    }

    doDia.forEach(function (tarefa) {
      const item = document.createElement("div");
      item.className = "tarefa" + (tarefa.feita ? " feita" : "");
      item.style.setProperty("--cor", "var(--" + tarefa.tag + ")");

      const check = document.createElement("input");
      check.type = "checkbox";
      check.checked = tarefa.feita;
      check.addEventListener("change", function () {
        tarefa.feita = check.checked;
        salvar();
        desenhar();
      });

      const texto = document.createElement("div");
      texto.className = "tarefa-texto";
      const nome = document.createElement("span");
      nome.textContent = tarefa.texto;
      const tag = document.createElement("span");
      tag.className = "tarefa-tag";
      tag.textContent = "#" + tarefa.tag;
      texto.append(nome, tag);

      const apagar = document.createElement("button");
      apagar.className = "apagar";
      apagar.title = "apagar";
      apagar.textContent = "×";
      apagar.addEventListener("click", function () {
        tarefas = tarefas.filter(function (t) { return t !== tarefa; });
        salvar();
        desenhar();
      });

      item.append(check, texto, apagar);
      coluna.appendChild(item);
    });

    semana.appendChild(coluna);
  });

  atualizarProgresso();
}

function atualizarProgresso() {
  const total = tarefas.length;
  const feitas = tarefas.filter(function (t) { return t.feita; }).length;
  const porcentagem = total === 0 ? 0 : Math.round((feitas / total) * 100);
  document.getElementById("porcentagem").textContent = porcentagem + "%";
  document.getElementById("anel").style.strokeDashoffset = 100 - porcentagem;
}

document.getElementById("form").addEventListener("submit", function (evento) {
  evento.preventDefault();
  const campo = document.getElementById("texto");
  tarefas.push({
    texto: campo.value.trim(),
    tag: document.getElementById("tag").value,
    dia: selectDia.value,
    feita: false
  });
  campo.value = "";
  salvar();
  desenhar();
});

document.getElementById("filtros").addEventListener("click", function (evento) {
  if (evento.target.tagName !== "BUTTON") return;
  filtro = evento.target.dataset.filtro;
  document.querySelectorAll(".filtros button").forEach(function (b) {
    b.classList.toggle("ativo", b === evento.target);
  });
  desenhar();
});

desenhar();
