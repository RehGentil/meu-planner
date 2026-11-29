// ============================================================
// 1. DADOS
// Tudo fica guardado em um único objeto, salvo no localStorage
// (a "memória" do navegador). Ao recarregar a página, os dados continuam.
// ============================================================
const CHAVE = "meuPlanner";

// Se já existir algo salvo, usa. Senão, começa com o objeto vazio.
let dados = JSON.parse(localStorage.getItem(CHAVE)) || {
  eventos: [],   // compromissos: { id, titulo, data, feito }
  dias: {},      // registro de cada dia, usando a data como chave
  pesos: [],     // pesagens: { data, kg }
  metaKcal: 1800
};

// localStorage só guarda texto, então convertemos o objeto com JSON.stringify
function salvar() {
  localStorage.setItem(CHAVE, JSON.stringify(dados));
}

// Data de hoje no formato AAAA-MM-DD (o mesmo do <input type="date">).
// "sv-SE" é um truque: a Suécia usa esse formato e respeita o fuso do Brasil.
function hoje() {
  return new Date().toLocaleDateString("sv-SE");
}

// Transforma 2026-11-29 em 29/11/2026
function formatarData(data) {
  const partes = data.split("-");
  return partes[2] + "/" + partes[1] + "/" + partes[0];
}

// ============================================================
// 2. ABAS
// Esconde todas as seções e mostra só a escolhida.
// ============================================================
function mostrarAba(nome) {
  const abas = document.querySelectorAll(".aba");
  for (const aba of abas) {
    aba.classList.remove("ativa");
  }
  document.getElementById(nome).classList.add("ativa");

  // Cada aba desenha seu conteúdo na hora em que é aberta
  if (nome === "mensal") { desenharCalendario(); desenharEventos(); }
  if (nome === "diario") { desenharDia(); }
  if (nome === "saude") { desenharSaude(); }
  if (nome === "relatorio") { desenharRelatorio(); }
}

// ============================================================
// 3. ABA MENSAL: calendário e compromissos
// ============================================================
let mesAtual = new Date();

function desenharCalendario() {
  const ano = mesAtual.getFullYear();
  const mes = mesAtual.getMonth(); // 0 = janeiro, 11 = dezembro

  document.getElementById("titulo-mes").textContent =
    mesAtual.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

  let html = "";

  // Nomes dos dias da semana
  for (const nome of ["D", "S", "T", "Q", "Q", "S", "S"]) {
    html += `<div class="dia titulo">${nome}</div>`;
  }

  // Espaços vazios até o dia da semana em que o mês começa
  const diaDaSemana = new Date(ano, mes, 1).getDay();
  for (let i = 0; i < diaDaSemana; i++) {
    html += "<div></div>";
  }

  // new Date(ano, mes + 1, 0) é o último dia do mês, ou seja, quantos dias ele tem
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

// Ao clicar em um dia, a data já vai para o formulário de compromisso
function escolherData(data) {
  document.getElementById("evento-data").value = data;
}

function mudarMes(n) {
  mesAtual = new Date(mesAtual.getFullYear(), mesAtual.getMonth() + n, 1);
  desenharCalendario();
}

function adicionarEvento(evento) {
  evento.preventDefault(); // impede a página de recarregar ao enviar o formulário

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
  // Ordena por data (texto AAAA-MM-DD ordena certo com localeCompare)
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
  // filter mantém só os eventos com id diferente do que queremos apagar
  dados.eventos = dados.eventos.filter(item => item.id !== id);
  salvar();
  desenharCalendario();
  desenharEventos();
}

// ============================================================
// 4. ABA DIÁRIO
// ============================================================
let diaAtual = hoje();
const HUMORES = ["😊 Feliz", "💪 Focada", "😌 Calma", "😴 Cansada", "😰 Ansiosa"];

// Devolve o registro do dia atual. Se não existir ainda, cria um vazio.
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

// Redesenha tudo que aparece na aba Diário
function desenharDia() {
  const dia = pegarDia();
  document.getElementById("dia-escolhido").value = diaAtual;

  // Tarefas (o índice i identifica cada tarefa na lista)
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

  // Água: cada copo tem 250 ml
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

// Se o humor já está marcado, desmarca. Se não está, marca.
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
// 5. ABA SAÚDE: meta e gráfico de peso
// ============================================================
let grafico; // guarda o gráfico para podermos apagá-lo antes de desenhar de novo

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
  dados.pesos.sort((a, b) => a.data.localeCompare(b.data));

  let html = "";
  dados.pesos.forEach((p, i) => {
    html += `<li><span>${formatarData(p.data)} - ${p.kg.toFixed(1)} kg</span>
             <button onclick="apagarPeso(${i})">✕</button></li>`;
  });
  document.getElementById("lista-pesos").innerHTML = html;

  // Gráfico de linha com o Chart.js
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
// 6. ABA RELATÓRIO: soma os dados do mês escolhido
// ============================================================
function desenharRelatorio() {
  const campoMes = document.getElementById("mes-relatorio");
  if (campoMes.value === "") campoMes.value = hoje().slice(0, 7); // "2026-11"
  const mes = campoMes.value;

  let somaKcal = 0, diasComKcal = 0, copos = 0, tarefasFeitas = 0, tarefasTotal = 0;

  // for...in percorre as chaves do objeto (as datas)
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

  // Variação de peso: último peso do mês menos o primeiro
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
// 7. INÍCIO: o que roda assim que a página abre
// ============================================================
document.getElementById("evento-data").value = hoje();
document.getElementById("peso-data").value = hoje();
mostrarAba("mensal");
