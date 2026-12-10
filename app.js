// ============================================================
// tudo fica guardado e salvo no localStorage.
// ============================================================
const CHAVE = "meuPlanner";
let dados = JSON.parse(localStorage.getItem(CHAVE)) || {
  eventos: [],   // compromissos: { id, titulo, data, feito }
  dias: {},      // registro de cada dia, usando a data como chave
  pesos: [],     // pesagens: { data, kg }
  metaKcal: 1800
};

// localStorage guarda texto - conversão de objeto com JSON.stringify
function salvar() {
  localStorage.setItem(CHAVE, JSON.stringify(dados));
}

// data de hoje no formato AAAA-MM-DD
function hoje() {
  return new Date().toLocaleDateString("sv-SE");
}
// tranforma a data para formato br
function formatarData(data) {
  const partes = data.split("-");
  return partes[2] + "/" + partes[1] + "/" + partes[0];
}

// ============================================================
// . ABAS
// ============================================================
function mostrarAba(nome) {
  const abas = document.querySelectorAll(".aba");
  for (const aba of abas) {
    aba.classList.remove("ativa");
  }
  document.getElementById(nome).classList.add("ativa");

  // cada aba desenha o conteúdo na hora em que é aberta
  if (nome === "mensal") { desenharCalendario(); desenharEventos(); }
  if (nome === "diario") { desenharDia(); }
  if (nome === "saude") { desenharSaude(); }
  if (nome === "relatorio") { desenharRelatorio(); }
}
// ============================================================
// . ABA MENSAL: calendário e compromissos
// ============================================================
let mesAtual = new Date();

function desenharCalendario() {
  const ano = mesAtual.getFullYear();
  const mes = mesAtual.getMonth(); // 0 = janeiro, 11 = dezembro

  document.getElementById("titulo-mes").textContent =
    mesAtual.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

  let html = "";

  // nomes dos dias da semana
  for (const nome of ["D", "S", "T", "Q", "Q", "S", "S"]) {
    html += `<div class="dia titulo">${nome}</div>`;
  }
  const diaDaSemana = new Date(ano, mes, 1).getDay();
  for (let i = 0; i < diaDaSemana; i++) {
    html += "<div></div>";
  }
  const totalDias = new Date(ano, mes + 1, 0).getDate();

  for (let dia = 1; dia <= totalDias; dia++) {
    // padStart(2, "0") transforma 5 em "05"
    const data = ano + "-" + String(mes + 1).padStart(2, "0") + "-" + String(dia).padStart(2, "0");
    const temEvento = dados.eventos.some(e => e.data === data);
    const classe = data === hoje() ? "dia hoje" : "dia";
    html += `<div class="${classe}" onclick="escolherData('${data}')">${dia}${temEvento ? "<br>•" : ""}</div>`;
  }

  document.getElementById("calendario").innerHTML = html;
}
// ao clicar em um dia, a data já vai para o formulário de compromisso
function escolherData(data) {
  document.getElementById("evento-data").value = data;
}

function mudarMes(n) {
  mesAtual = new Date(mesAtual.getFullYear(), mesAtual.getMonth() + n, 1);
  desenharCalendario();
}

function adicionarEvento(evento) {
  evento.preventDefault();

  dados.eventos.push({
    id: Date.now(), // número único baseado na hora atual
    titulo: document.getElementById("evento-titulo").value,
    data: document.getElementById("evento-data").value,
    feito: false
  });
  salvar();
  evento.target.reset();
  desenharCalendario();
  desenharEventos();
}

function desenharEventos() {
  dados.eventos.sort((a, b) => a.data.localeCompare(b.data));

  let html = "";
  for (const e of dados.eventos) {
    html += `
      <li class="${e.feito ? "feito" : ""}">
        <span>
          <input type="checkbox" ${e.feito ? "checked" : ""} onchange="marcarEvento(${e.id})">
          ${formatarData(e.data)} - ${e.titulo}
        </span>
        <button onclick="apagarEvento(${e.id})">✕</button>
      </li>`;
  }
  document.getElementById("lista-eventos").innerHTML = html || "<li>Nenhum compromisso ainda.</li>";
}

function marcarEvento(id) {
  const e = dados.eventos.find(item => item.id === id);
  e.feito = !e.feito;
  salvar();
  desenharEventos();
}

function apagarEvento(id) {
  dados.eventos = dados.eventos.filter(item => item.id !== id);
  salvar();
  desenharCalendario();
  desenharEventos();
}

// ============================================================
// . ABA DIÁRIO
// ============================================================
let diaAtual = hoje();
const HUMORES = ["😊 Feliz", "💪 Focada", "😌 Calma", "😴 Cansada", "😰 Desconfortável"];

function pegarDia() {
  if (!dados.dias[diaAtual]) {
    dados.dias[diaAtual] = { tarefas: [], copos: 0, kcal: "", humores: [], diario: "" };
  }
  return dados.dias[diaAtual];
}

function trocarDia() {
  diaAtual = document.getElementById("dia-escolhido").value;
  desenharDia();
}
function desenharDia() {
  const dia = pegarDia();
  document.getElementById("dia-escolhido").value = diaAtual;

  // Tarefas
  let html = "";
  dia.tarefas.forEach((t, i) => {
    html += `
      <li class="${t.feito ? "feito" : ""}">
        <span>
          <input type="checkbox" ${t.feito ? "checked" : ""} onchange="marcarTarefa(${i})">
          ${t.texto}
        </span>
        <button onclick="apagarTarefa(${i})">✕</button>
      </li>`;
  });
  document.getElementById("lista-tarefas").innerHTML = html || "<li>Nenhuma tarefa.</li>";

  // Água
  document.getElementById("texto-agua").textContent =
    "🥤".repeat(dia.copos) + " " + dia.copos + " copos (" + dia.copos * 250 + " ml)";

  // Calorias, humor e diário
  document.getElementById("kcal").value = dia.kcal;
  document.getElementById("texto-diario").value = dia.diario;
  mostrarStatusKcal();
  desenharHumores();
}
function adicionarTarefa(evento) {
  evento.preventDefault();
  const campo = document.getElementById("tarefa-texto");
  pegarDia().tarefas.push({ texto: campo.value, feito: false });
  salvar();
  campo.value = "";
  desenharDia();
}

function marcarTarefa(i) {
  const tarefa = pegarDia().tarefas[i];
  tarefa.feito = !tarefa.feito;
  salvar();
  desenharDia();
}

function apagarTarefa(i) {
  pegarDia().tarefas.splice(i, 1); // splice remove 1 item na posição i
  salvar();
  desenharDia();
}

function mudarCopos(n) {
  const dia = pegarDia();
  dia.copos = Math.max(0, dia.copos + n); // Math.max impede número negativo
  salvar();
  desenharDia();
}

function salvarKcal() {
  const valor = document.getElementById("kcal").value;
  pegarDia().kcal = valor === "" ? "" : Number(valor);
  salvar();
  mostrarStatusKcal();
}

function mostrarStatusKcal() {
  const kcal = pegarDia().kcal;
  const texto = document.getElementById("texto-kcal");

  if (kcal === "") {
    texto.textContent = "Meta: " + dados.metaKcal + " kcal";
  } else if (kcal <= dados.metaKcal) {
    texto.textContent = "Dentro da meta! Restam " + (dados.metaKcal - kcal) + " kcal.";
  } else {
    texto.textContent = "Passou da meta em " + (kcal - dados.metaKcal) + " kcal.";
  }
}

function desenharHumores() {
  let html = "";
  for (const h of HUMORES) {
    const marcado = pegarDia().humores.includes(h) ? "marcado" : "";
    html += `<button class="humor ${marcado}" onclick="alternarHumor('${h}')">${h}</button>`;
  }
  document.getElementById("humores").innerHTML = html;
}
function alternarHumor(h) {
  const dia = pegarDia();
  if (dia.humores.includes(h)) {
    dia.humores = dia.humores.filter(item => item !== h);
  } else {
    dia.humores.push(h);
  }
  salvar();
  desenharHumores();
}

function salvarDiario() {
  pegarDia().diario = document.getElementById("texto-diario").value;
  salvar();
}

// ============================================================
// . ABA SAÚDE: meta e gráfico de peso
// ============================================================
let grafico;

function salvarMeta() {
  dados.metaKcal = Number(document.getElementById("meta-kcal").value);
  salvar();
}
function adicionarPeso(evento) {
  evento.preventDefault();
  dados.pesos.push({
    data: document.getElementById("peso-data").value,
    kg: Number(document.getElementById("peso-kg").value)
  });
  salvar();
  evento.target.reset();
  desenharSaude();
}
function apagarPeso(i) {
  dados.pesos.splice(i, 1);
  salvar();
  desenharSaude();
}

function desenharSaude() {
  document.getElementById("meta-kcal").value = dados.metaKcal;

  document.getElementById("chave-gemini").value = localStorage.getItem("chaveGemini") || "";
  document.getElementById("dia-kcal-ia").textContent = formatarData(diaAtual);
  dados.pesos.sort((a, b) => a.data.localeCompare(b.data));

  let html = "";
  dados.pesos.forEach((p, i) => {
    html += `<li><span>${formatarData(p.data)} - ${p.kg.toFixed(1)} kg</span>
             <button onclick="apagarPeso(${i})">✕</button></li>`;
  });
  document.getElementById("lista-pesos").innerHTML = html;

  if (grafico) grafico.destroy();
  grafico = new Chart(document.getElementById("grafico-peso"), {
    type: "line",
    data: {
      labels: dados.pesos.map(p => formatarData(p.data)),
      datasets: [{ label: "Peso (kg)", data: dados.pesos.map(p => p.kg), borderColor: "#e63950" }]
    }
  });
}

// ============================================================
// NOVO: CALCULAR CALORIAS COM O GEMINI
// ============================================================

// modelo do gemini. se parar de funcionar, veja no Google AI Studio o nome atual e troque aqui.
const MODELO = "gemini-3.5-flash-lite";

// chave fica guardada só no navegador.
function salvarChave() {
  localStorage.setItem("chaveGemini", document.getElementById("chave-gemini").value.trim());
}
async function calcularCalorias() {
  const comida = document.getElementById("comida").value.trim();
  const chave = localStorage.getItem("chaveGemini");
  const resultado = document.getElementById("resultado-ia");

  // confere se está tudo preenchido antes de chamar o gemini
  if (comida === "") {
    resultado.textContent = "Escreva o que você comeu.";
    return; // return para a função aqui
  }
  if (!chave) {
    resultado.textContent = "Cole sua chave do Gemini primeiro.";
    return;
  }

  resultado.textContent = "Calculando...";

  const pergunta = "Estime o total de calorias (kcal) destas refeições. " +
                   "Responda apenas com um número inteiro, sem texto: " + comida;

  try {
    const url = "https://generativelanguage.googleapis.com/v1beta/models/" +
                MODELO + ":generateContent?key=" + chave;

    const resposta = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contents: [{ parts: [{ text: pergunta }] }] })
    });

    const respostaIA = await resposta.json(); 

    if (!resposta.ok) {
      resultado.textContent = "Erro: " + respostaIA.error.message;
      return;
    }

    const texto = respostaIA.candidates[0].content.parts[0].text;
    const numero = texto.replace(/[.,]/g, "").match(/\d+/);

    if (!numero) {
      resultado.textContent = "Não entendi a resposta: " + texto;
      return;
    }

    document.getElementById("kcal-ia").value = numero[0];
    resultado.textContent = "Estimativa do Gemini: " + numero[0] + " kcal. Confira e clique em Salvar.";

  } catch (erro) {
    resultado.textContent = "Não consegui conectar. Verifique a internet e a chave.";
  }
}
// guarda o valor no dia escolhido
function salvarKcalIA() {
  const valor = document.getElementById("kcal-ia").value;
  if (valor === "") return;

  pegarDia().kcal = Number(valor);
  salvar();
  document.getElementById("resultado-ia").textContent =
    "Salvo no dia " + formatarData(diaAtual) + "! ✅";
}

// ============================================================
// . ABA RELATÓRIO: soma os dados do mês escolhido
// ============================================================
function desenharRelatorio() {
  const campoMes = document.getElementById("mes-relatorio");
  if (campoMes.value === "") campoMes.value = hoje().slice(0, 7); // "2026-11"
  const mes = campoMes.value;

  let somaKcal = 0, diasComKcal = 0, copos = 0, tarefasFeitas = 0, tarefasTotal = 0;

  for (const data in dados.dias) {
    if (!data.startsWith(mes)) continue; // ignora dias de outros meses

    const dia = dados.dias[data];
    if (dia.kcal !== "") { somaKcal += dia.kcal; diasComKcal++; }
    copos += dia.copos;
    for (const t of dia.tarefas) {
      tarefasTotal++;
      if (t.feito) tarefasFeitas++;
    }
  }

  const media = diasComKcal > 0 ? Math.round(somaKcal / diasComKcal) : 0;

  const pesosDoMes = dados.pesos.filter(p => p.data.startsWith(mes));
  let variacao = "sem pesagens suficientes";
  if (pesosDoMes.length >= 2) {
    const diferenca = pesosDoMes[pesosDoMes.length - 1].kg - pesosDoMes[0].kg;
    variacao = diferenca.toFixed(1) + " kg";
  }

  document.getElementById("resumo").innerHTML = `
    <p>Média de calorias: <strong>${media} kcal</strong> (${diasComKcal} dias registrados)</p>
    <p>Tarefas concluídas: <strong>${tarefasFeitas} de ${tarefasTotal}</strong></p>
    <p>Água total: <strong>${copos * 250} ml</strong></p>
    <p>Variação de peso: <strong>${variacao}</strong></p>`;
}
// ============================================================
// . INÍCIO: o que roda assim que a página abre
// ============================================================
document.getElementById("evento-data").value = hoje();
document.getElementById("peso-data").value = hoje();
mostrarAba("mensal");
