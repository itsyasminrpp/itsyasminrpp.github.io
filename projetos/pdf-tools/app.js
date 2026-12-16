pdfjsLib.GlobalWorkerOptions.workerSrc = "vendor/pdf.worker.min.js";

// quando roda como programa (.exe), usa as janelas do Windows
const ehPrograma = typeof Neutralino !== "undefined" && window.NL_PORT;

if (ehPrograma) {
  Neutralino.init();
  document.querySelector(".subtitulo").textContent =
    "Converta PDF em Word para editar ou deixe seu PDF limpo, direto no seu computador.";
  Neutralino.events.on("windowClose", function () {
    Neutralino.app.exit();
  });

  // links externos abrem no navegador, não dentro do programa
  document.addEventListener("click", function (e) {
    const link = e.target.closest("a[href^='http']");
    if (link) {
      e.preventDefault();
      Neutralino.os.open(link.href);
    }
  });
}

const carregando = document.getElementById("carregando");
const erro = document.getElementById("erro");

function mostrarErro(mensagem) {
  erro.textContent = mensagem;
  erro.hidden = !mensagem;
}

function tamanhoBonito(bytes) {
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(0) + " KB";
  return (bytes / 1024 / 1024).toFixed(1) + " MB";
}

async function baixar(blob, nome) {
  if (ehPrograma) {
    const extensao = nome.split(".").pop();
    const caminho = await Neutralino.os.showSaveDialog("Salvar arquivo", {
      defaultPath: nome,
      filters: [{ name: extensao.toUpperCase(), extensions: [extensao] }]
    });

    if (caminho) {
      await Neutralino.filesystem.writeBinaryFile(caminhoWindows(caminho), await blob.arrayBuffer());
    }
    return;
  }

  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = nome;
  link.click();
  setTimeout(function () { URL.revokeObjectURL(link.href); }, 2000);
}

function nomeSemExtensao(nome) {
  return nome.replace(/\.pdf$/i, "");
}


// ===== abas =====
document.querySelectorAll(".aba").forEach(function (aba) {
  aba.addEventListener("click", function () {
    document.querySelectorAll(".aba").forEach(function (a) { a.classList.remove("ativa"); });
    document.querySelectorAll(".painel").forEach(function (p) { p.classList.remove("ativo"); });

    aba.classList.add("ativa");
    document.getElementById("painel-" + aba.dataset.aba).classList.add("ativo");
    mostrarErro("");
  });
});


// ===== área de arrastar e soltar =====
function prepararArea(idArea, idInput, aoEscolher) {
  const area = document.getElementById(idArea);
  const input = document.getElementById(idInput);

  input.addEventListener("change", function () {
    if (input.files[0]) aoEscolher(input.files[0]);
    input.value = "";
  });

  area.addEventListener("dragover", function (e) {
    e.preventDefault();
    area.classList.add("arrastando");
  });

  area.addEventListener("dragleave", function () {
    area.classList.remove("arrastando");
  });

  area.addEventListener("drop", function (e) {
    e.preventDefault();
    area.classList.remove("arrastando");
    const arquivo = e.dataTransfer.files[0];
    if (arquivo) aoEscolher(arquivo);
  });
}

function ehPdf(arquivo) {
  if (arquivo.type === "application/pdf" || /\.pdf$/i.test(arquivo.name)) return true;
  mostrarErro("Esse arquivo não é um PDF.");
  return false;
}


// ===== PDF para Word =====
let paginasWord = [];
let nomeWord = "";

prepararArea("area-word", "arquivo-word", lerParaWord);

async function lerParaWord(arquivo) {
  if (!ehPdf(arquivo)) return;
  mostrarErro("");
  carregando.hidden = false;

  try {
    const bytes = new Uint8Array(await arquivo.arrayBuffer());
    const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;

    paginasWord = [];
    let totalPalavras = 0;

    for (let n = 1; n <= pdf.numPages; n++) {
      const pagina = await pdf.getPage(n);
      const conteudo = await pagina.getTextContent();
      const paragrafos = montarParagrafos(conteudo.items);
      paginasWord.push(paragrafos);
      paragrafos.forEach(function (p) { totalPalavras += p.split(/\s+/).length; });
    }

    if (totalPalavras < 2) {
      mostrarErro("Não encontrei texto nesse PDF. Ele provavelmente é uma imagem escaneada.");
      carregando.hidden = true;
      return;
    }

    nomeWord = nomeSemExtensao(arquivo.name);
    document.getElementById("nome-word").textContent = arquivo.name;
    document.getElementById("info-word").textContent =
      pdf.numPages + (pdf.numPages === 1 ? " página" : " páginas") + " · " + totalPalavras + " palavras · " + tamanhoBonito(arquivo.size);

    mostrarPrevia();
    document.getElementById("area-word").hidden = true;
    document.getElementById("resultado-word").hidden = false;
  } catch (e) {
    console.error(e);
    mostrarErro("Não consegui abrir esse PDF. Ele pode estar protegido por senha ou corrompido.");
  }

  carregando.hidden = true;
}

// junta os pedaços de texto em linhas e as linhas em parágrafos
function montarParagrafos(itens) {
  const linhas = [];
  let linhaAtual = { texto: "", y: null, altura: 0 };

  itens.forEach(function (item) {
    if (linhaAtual.y === null && item.str.trim() !== "") {
      linhaAtual.y = item.transform[5];
      linhaAtual.altura = item.height || 10;
    }

    linhaAtual.texto += item.str;

    if (item.hasEOL) {
      linhas.push(linhaAtual);
      linhaAtual = { texto: "", y: null, altura: 0 };
    }
  });

  if (linhaAtual.texto.trim() !== "") linhas.push(linhaAtual);

  const paragrafos = [];
  let paragrafo = "";
  let yAnterior = null;
  let alturaAnterior = 0;

  linhas.forEach(function (linha) {
    const texto = linha.texto.replace(/\s+/g, " ").trim();

    if (texto === "") {
      if (paragrafo) paragrafos.push(paragrafo);
      paragrafo = "";
      yAnterior = null;
      return;
    }

    const distancia = yAnterior === null ? 0 : Math.abs(yAnterior - linha.y);
    const novoParagrafo = yAnterior !== null && distancia > Math.max(alturaAnterior, linha.altura) * 1.7;

    if (novoParagrafo && paragrafo) {
      paragrafos.push(paragrafo);
      paragrafo = "";
    }

    if (paragrafo === "") {
      paragrafo = texto;
    } else if (paragrafo.endsWith("-")) {
      paragrafo = paragrafo.slice(0, -1) + texto;
    } else {
      paragrafo += " " + texto;
    }

    yAnterior = linha.y;
    alturaAnterior = linha.altura;
  });

  if (paragrafo) paragrafos.push(paragrafo);
  return paragrafos;
}

function mostrarPrevia() {
  const previa = document.getElementById("previa-word");
  previa.innerHTML = "";

  paginasWord.forEach(function (paragrafos, i) {
    const marca = document.createElement("p");
    marca.className = "pagina-marca";
    marca.textContent = "// página " + (i + 1);
    previa.appendChild(marca);

    paragrafos.forEach(function (texto) {
      const p = document.createElement("p");
      p.textContent = texto;
      previa.appendChild(p);
    });
  });
}

document.getElementById("baixar-word").addEventListener("click", async function () {
  const botao = this;
  botao.disabled = true;

  const filhos = [];

  paginasWord.forEach(function (paragrafos, i) {
    paragrafos.forEach(function (texto, j) {
      filhos.push(new docx.Paragraph({
        pageBreakBefore: i > 0 && j === 0,
        spacing: { after: 160 },
        children: [new docx.TextRun({ text: texto, font: "Calibri", size: 24 })]
      }));
    });
  });

  const documento = new docx.Document({
    sections: [{ children: filhos }]
  });

  const blob = await docx.Packer.toBlob(documento);
  baixar(blob, nomeWord + ".docx");
  botao.disabled = false;
});

// ===== modo igual ao PDF: usa o Microsoft Word instalado =====
if (ehPrograma) {
  document.getElementById("modo-fiel").hidden = false;
  document.getElementById("ou-texto").hidden = false;
}

// deixa o caminho no formato do Windows: C:\Users\Nome\arquivo.pdf
function caminhoWindows(caminho) {
  let limpo = caminho;
  try { limpo = decodeURIComponent(limpo); } catch (e) {}
  limpo = limpo.replace(/^file:\/*/i, "");
  limpo = limpo.replace(/\//g, "\\").replace(/\\{2,}/g, "\\");
  return limpo;
}

function aspasPowerShell(texto) {
  return "'" + texto.replace(/'/g, "''") + "'";
}

function mostrarStatusFiel(mensagem, tipo) {
  const status = document.getElementById("status-fiel");
  status.textContent = mensagem;
  status.className = "modo-status " + (tipo || "");
  status.hidden = false;
}

document.getElementById("converter-fiel").addEventListener("click", async function () {
  const botao = this;

  const escolhidos = await Neutralino.os.showOpenDialog("Escolha o PDF", {
    filters: [{ name: "PDF", extensions: ["pdf"] }]
  });
  if (!escolhidos || escolhidos.length === 0) return;

  const entrada = caminhoWindows(escolhidos[0]);
  const nome = entrada.split("\\").pop().replace(/\.pdf$/i, "");

  let saida = await Neutralino.os.showSaveDialog("Salvar o Word", {
    defaultPath: nome + ".docx",
    filters: [{ name: "Word", extensions: ["docx"] }]
  });
  if (!saida) return;
  saida = caminhoWindows(saida);
  if (!/\.docx$/i.test(saida)) saida += ".docx";

  botao.disabled = true;
  mostrarStatusFiel("convertendo com o Word... isso pode levar alguns segundos");

  const script = [
    "try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch {}",
    "$entrada = " + aspasPowerShell(entrada),
    "$saida = " + aspasPowerShell(saida),
    "$word = $null",
    "try {",
    "  if (-not (Test-Path -LiteralPath $entrada)) { throw ('arquivo não encontrado: ' + $entrada) }",
    "  $word = New-Object -ComObject Word.Application",
    "  $word.Visible = $false",
    "  $word.DisplayAlerts = 0",
    "  $doc = $word.Documents.Open($entrada, $false, $true, $false)",
    "  $doc.SaveAs2($saida, 16)",
    "  $doc.Close($false)",
    "  Write-Output 'OK'",
    "} catch {",
    "  Write-Output ('ERRO: ' + $_.Exception.Message)",
    "} finally {",
    "  if ($word) { $word.Quit() }",
    "}"
  ].join("\r\n");

  try {
    const pastaTemp = await Neutralino.os.getPath("temp");
    const arquivoScript = caminhoWindows(pastaTemp + "\\pdf-tools-converter.ps1");
    await Neutralino.filesystem.writeFile(arquivoScript, "﻿" + script);

    const resposta = await Neutralino.os.execCommand(
      'powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + arquivoScript + '"'
    );
    const texto = (resposta.stdOut + resposta.stdErr).trim();

    const linhas = texto.split(/\r?\n/).map(function (l) { return l.trim(); });
    if (linhas.includes("OK") && !texto.includes("ERRO:")) {
      mostrarStatusFiel("✓ pronto! salvo em " + saida, "ok");
      Neutralino.os.open(saida);
    } else if (/ComObject|80040154|class not registered|classe não registrada/i.test(texto)) {
      mostrarStatusFiel("Não encontrei o Microsoft Word neste computador. Use a conversão só de texto abaixo.", "falhou");
    } else {
      mostrarStatusFiel("O Word não conseguiu converter esse PDF. " + texto.replace("ERRO: ", ""), "falhou");
    }
  } catch (e) {
    console.error(e);
    mostrarStatusFiel("Algo deu errado ao chamar o Word. Use a conversão só de texto abaixo.", "falhou");
  }

  botao.disabled = false;
});

document.getElementById("trocar-word").addEventListener("click", function () {
  document.getElementById("resultado-word").hidden = true;
  document.getElementById("area-word").hidden = false;
  mostrarErro("");
});


// ===== Limpar PDF =====
let bytesLimpar = null;
let nomeLimpar = "";
let paginasRemovidas = new Set();

prepararArea("area-limpar", "arquivo-limpar", lerParaLimpar);

async function lerParaLimpar(arquivo) {
  if (!ehPdf(arquivo)) return;
  mostrarErro("");
  carregando.hidden = false;

  try {
    bytesLimpar = new Uint8Array(await arquivo.arrayBuffer());
    nomeLimpar = nomeSemExtensao(arquivo.name);
    paginasRemovidas = new Set();

    const original = await PDFLib.PDFDocument.load(bytesLimpar, { updateMetadata: false });
    mostrarMetadados(original);

    const pdf = await pdfjsLib.getDocument({ data: bytesLimpar.slice() }).promise;

    document.getElementById("nome-limpar").textContent = arquivo.name;
    document.getElementById("info-limpar").textContent =
      pdf.numPages + (pdf.numPages === 1 ? " página" : " páginas") + " · " + tamanhoBonito(arquivo.size);

    await desenharMiniaturas(pdf);

    document.getElementById("area-limpar").hidden = true;
    document.getElementById("resultado-limpar").hidden = false;
  } catch (e) {
    console.error(e);
    mostrarErro("Não consegui abrir esse PDF. Ele pode estar protegido por senha ou corrompido.");
  }

  carregando.hidden = true;
}

function mostrarMetadados(pdf) {
  const caixa = document.getElementById("metadados");
  caixa.innerHTML = "";

  const dados = [
    ["título", pdf.getTitle()],
    ["autor", pdf.getAuthor()],
    ["assunto", pdf.getSubject()],
    ["criado com", pdf.getCreator()],
    ["programa", pdf.getProducer()],
    ["criado em", pdf.getCreationDate() ? pdf.getCreationDate().toLocaleDateString("pt-BR") : ""]
  ];

  const encontrados = dados.filter(function (d) { return d[1]; });

  if (encontrados.length === 0) {
    caixa.textContent = "Esse PDF não tem informações escondidas.";
    return;
  }

  caixa.append("Encontrado: ");
  encontrados.forEach(function (d) {
    const etiqueta = document.createElement("span");
    etiqueta.textContent = d[0] + ": " + d[1];
    caixa.appendChild(etiqueta);
  });
}

async function desenharMiniaturas(pdf) {
  const grade = document.getElementById("paginas");
  grade.innerHTML = "";

  for (let n = 1; n <= pdf.numPages; n++) {
    const pagina = await pdf.getPage(n);
    const tamanhoReal = pagina.getViewport({ scale: 1 });
    const viewport = pagina.getViewport({ scale: 240 / tamanhoReal.width });

    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    await pagina.render({ canvasContext: canvas.getContext("2d"), viewport: viewport }).promise;

    const cartao = document.createElement("div");
    cartao.className = "pagina";
    cartao.title = "Clique para remover ou manter esta página";
    cartao.appendChild(canvas);

    const numero = document.createElement("span");
    numero.className = "pagina-numero";
    numero.textContent = n;
    cartao.appendChild(numero);

    const indice = n - 1;
    cartao.addEventListener("click", function () {
      if (paginasRemovidas.has(indice)) {
        paginasRemovidas.delete(indice);
      } else {
        paginasRemovidas.add(indice);
      }
      cartao.classList.toggle("removida");
    });

    grade.appendChild(cartao);
  }
}

document.getElementById("baixar-limpar").addEventListener("click", async function () {
  const botao = this;
  const tirarMetadados = document.getElementById("tirar-metadados").checked;

  const original = await PDFLib.PDFDocument.load(bytesLimpar, { updateMetadata: false });
  const total = original.getPageCount();

  const manter = [];
  for (let i = 0; i < total; i++) {
    if (!paginasRemovidas.has(i)) manter.push(i);
  }

  if (manter.length === 0) {
    mostrarErro("Você marcou todas as páginas para remover. Deixe pelo menos uma.");
    return;
  }

  mostrarErro("");
  botao.disabled = true;

  const novo = await PDFLib.PDFDocument.create({ updateMetadata: false });
  const copiadas = await novo.copyPages(original, manter);
  copiadas.forEach(function (pagina) { novo.addPage(pagina); });

  if (!tirarMetadados) {
    if (original.getTitle()) novo.setTitle(original.getTitle());
    if (original.getAuthor()) novo.setAuthor(original.getAuthor());
    if (original.getSubject()) novo.setSubject(original.getSubject());
    if (original.getCreator()) novo.setCreator(original.getCreator());
    if (original.getProducer()) novo.setProducer(original.getProducer());
  }

  const bytesNovos = await novo.save({ useObjectStreams: true });
  baixar(new Blob([bytesNovos], { type: "application/pdf" }), nomeLimpar + "-limpo.pdf");

  document.getElementById("info-limpar").textContent =
    manter.length + " de " + total + " páginas · " + tamanhoBonito(bytesLimpar.length) + " → " + tamanhoBonito(bytesNovos.length);

  botao.disabled = false;
});

document.getElementById("trocar-limpar").addEventListener("click", function () {
  document.getElementById("resultado-limpar").hidden = true;
  document.getElementById("area-limpar").hidden = false;
  mostrarErro("");
});
