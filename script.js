// ===== código sendo digitado no início =====
// cada parte tem o texto e a cor (classe do CSS)
const partes = [
  { texto: "const", classe: "palavra" },
  { texto: " yasmin = {\n  role: " },
  { texto: "\"Front-end Dev & UI Designer\"", classe: "texto" },
  { texto: ",\n  github: " },
  { texto: "\"@itsyasminrpp\"", classe: "texto" },
  { texto: ",\n  status: " },
  { texto: "\"aberta a projetos ✦\"", classe: "texto" },
  { texto: "\n};" }
];

const codigo = document.getElementById("codigo-digitando");
let parteAtual = 0;
let letraAtual = 0;
let spanAtual = null;

function digitar() {
  if (parteAtual >= partes.length) return;

  const parte = partes[parteAtual];

  if (letraAtual === 0) {
    spanAtual = document.createElement("span");
    if (parte.classe) spanAtual.className = parte.classe;
    codigo.appendChild(spanAtual);
  }

  spanAtual.textContent += parte.texto[letraAtual];
  letraAtual++;

  if (letraAtual >= parte.texto.length) {
    parteAtual++;
    letraAtual = 0;
  }

  setTimeout(digitar, 35);
}

setTimeout(digitar, 600);


// ===== elementos aparecem ao rolar a página =====
const elementos = document.querySelectorAll(".revelar");

const observador = new IntersectionObserver(function (itens) {
  itens.forEach(function (item) {
    if (item.isIntersecting) {
      item.target.classList.add("visivel");
      observador.unobserve(item.target);
    }
  });
}, { threshold: 0.15 });

elementos.forEach(function (elemento) {
  observador.observe(elemento);
});


// ===== marca no menu a seção que está na tela =====
const secoes = document.querySelectorAll("main section[id]");
const linksMenu = document.querySelectorAll(".menu a");

window.addEventListener("scroll", function () {
  let atual = "";

  secoes.forEach(function (secao) {
    if (window.scrollY >= secao.offsetTop - 200) {
      atual = secao.id;
    }
  });

  linksMenu.forEach(function (link) {
    link.classList.toggle("ativo", link.getAttribute("href") === "#" + atual);
  });
});


// ===== ano no rodapé =====
document.getElementById("ano").textContent = new Date().getFullYear();
