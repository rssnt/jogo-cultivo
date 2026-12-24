// Atualiza a tela e liga os botões às ações do jogo.
(() => {
  const pegar = (id) => document.getElementById(id);
  const elementos = {
    pedras: pegar("stones"), ervas: pegar("herbs"), qi: pegar("qi"),
    lista: pegar("disciples"), quantidade: pegar("disciple-count"), vagas: pegar("capacity"),
    recrutar: pegar("recruit-button"), custoRecrutar: pegar("recruit-cost"), dicaRecrutar: pegar("recruit-hint"),
    melhorarMina: pegar("mine-upgrade"), melhorarJardim: pegar("garden-upgrade"),
    nivelMina: pegar("mine-level"), nivelJardim: pegar("garden-level"),
    bonusMina: pegar("mine-bonus"), bonusJardim: pegar("garden-bonus"),
    reino: pegar("realm-title"), descricaoReino: pegar("realm-description"),
    custoRompimento: pegar("breakthrough-cost"), romper: pegar("breakthrough-button"),
    taxaMeditacao: pegar("meditation-rate"),
    mensagemOffline: pegar("offline-message"),
    dialogoOffline: pegar("offline-dialog"), continuar: pegar("continue-button"),
    resetar: pegar("reset-button"),
    statusForno: pegar("alchemy-status"), receitaQi: pegar("recipe-qi"), receitaVigor: pegar("recipe-vigor"), detalhesReceita: pegar("alchemy-recipe-info"),
    efeitoReceitaQi: pegar("recipe-qi-effect"), efeitoReceitaVigor: pegar("recipe-vigor-effect"),
    qtdPilulasQi: pegar("qi-pill-count"), qtdPilulasVigor: pegar("vigor-pill-count"),
    infoPilulaQi: pegar("qi-pill-info"), infoPilulaVigor: pegar("vigor-pill-info"),
    usarPilulaQi: pegar("use-qi-pill"), usarPilulaVigor: pegar("use-vigor-pill"),
    alvoVigor: pegar("vigor-target"), statusVigor: pegar("vigor-status")
  };

  const nomesTarefas = { mina: "Na Mina", jardim: "No Jardim", forno: "No Forno" };
  const iconesTarefas = { mina: "◈", jardim: "❋", forno: "♨" };
  const inteiro = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });
  const porcentagem = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 0 });

  function formatarDuracao(segundos) {
    const horas = Math.floor(segundos / CONFIG.segundosPorHora);
    const minutos = Math.floor((segundos % CONFIG.segundosPorHora) / CONFIG.segundosPorMinuto);
    const segundosRestantes = segundos % CONFIG.segundosPorMinuto;
    const partes = [];
    if (horas) partes.push(`${horas} h`);
    if (minutos) partes.push(`${minutos} min`);
    if (!partes.length || segundosRestantes) partes.push(`${segundosRestantes} s`);
    return partes.join(" ");
  }

  function mostrarRetorno(retorno) {
    if (!retorno || retorno.segundosFora < CONFIG.limiteAvisoRetornoSegundos) return;
    const ganhos = retorno.ganhos;
    const limiteAplicado = retorno.segundosCalculados < retorno.segundosFora
      ? ` (produção limitada a ${formatarDuracao(CONFIG.limiteProducaoOfflineSegundos)})`
      : "";
    let resumo = `Você ficou fora por ${formatarDuracao(retorno.segundosFora)}${limiteAplicado}. Ganhou ${inteiro.format(ganhos.pedras)} pedras, ${inteiro.format(ganhos.ervas)} ervas e ${inteiro.format(ganhos.qi)} qi.`;
    if (ganhos.pilulasQi || ganhos.pilulasVigor) resumo += ` Também produziu ${inteiro.format(ganhos.pilulasQi)} pílulas de Qi e ${inteiro.format(ganhos.pilulasVigor)} de Vigor.`;
    elementos.mensagemOffline.textContent = resumo;
    if (!elementos.dialogoOffline.open) elementos.dialogoOffline.showModal();
  }

  function desenharDiscipulos(discipulos) {
    elementos.lista.replaceChildren();
    discipulos.forEach((discipulo) => {
      const cartao = document.createElement("article");
      cartao.className = "disciple-card";

      const retrato = document.createElement("div");
      retrato.className = `disciple-avatar avatar-${discipulo.tarefa}`;
      retrato.textContent = discipulo.nome.slice(0, 1);
      retrato.setAttribute("aria-hidden", "true");

      const detalhes = document.createElement("div");
      detalhes.className = "disciple-details";
      const nome = document.createElement("h3");
      nome.textContent = discipulo.nome;
      const tarefa = document.createElement("p");
      tarefa.className = "task-status";
      tarefa.innerHTML = `<span aria-hidden="true">${iconesTarefas[discipulo.tarefa]}</span> ${nomesTarefas[discipulo.tarefa]}`;
      detalhes.append(nome, tarefa);

      const acoes = document.createElement("div");
      acoes.className = "task-actions";
      ["mina", "jardim", "forno"].forEach((destino) => {
        const botao = document.createElement("button");
        botao.type = "button";
        botao.className = "task-button";
        botao.textContent = destino === "mina" ? "Mandar à Mina" : destino === "jardim" ? "Mandar ao Jardim" : "Mandar ao Forno";
        botao.setAttribute("aria-pressed", String(discipulo.tarefa === destino));
        botao.disabled = destino === "forno" && discipulos.some((item) => item.tarefa === "forno" && item.id !== discipulo.id);
        botao.addEventListener("click", () => {
          Game.definirTarefa(discipulo.id, destino);
          atualizar();
        });
        acoes.append(botao);
      });
      cartao.append(retrato, detalhes, acoes);
      elementos.lista.append(cartao);
    });
  }

  function atualizar() {
    const estado = Game.obterEstado();
    elementos.pedras.textContent = inteiro.format(estado.recursos.pedras);
    elementos.ervas.textContent = inteiro.format(estado.recursos.ervas);
    elementos.qi.textContent = inteiro.format(estado.recursos.qi);
    elementos.taxaMeditacao.innerHTML = `+${inteiro.format(CONFIG.qiPorCiclo)} <small>qi / s</small>`;
    elementos.quantidade.textContent = estado.discipulos.length;
    elementos.vagas.textContent = estado.vagas;
    desenharDiscipulos(estado.discipulos);
    atualizarAlquimia(estado);

    elementos.custoRecrutar.textContent = `· ${inteiro.format(estado.custos.recrutamento)} pedras`;
    const vagasCheias = estado.discipulos.length >= estado.vagas;
    elementos.recrutar.disabled = vagasCheias || estado.recursos.pedras < estado.custos.recrutamento;
    elementos.dicaRecrutar.textContent = vagasCheias ? "Todas as vagas estão ocupadas." : "O custo aumenta a cada recrutamento.";

    elementos.nivelMina.textContent = `Nv. ${estado.nivelMina}`;
    elementos.nivelJardim.textContent = `Nv. ${estado.nivelJardim}`;
    elementos.bonusMina.textContent = `Produção +${porcentagem.format(estado.bonusMina)}`;
    elementos.bonusJardim.textContent = `Produção +${porcentagem.format(estado.bonusJardim)}`;
    elementos.melhorarMina.textContent = `Melhorar · ${inteiro.format(estado.custos.mina)} pedras`;
    elementos.melhorarJardim.textContent = `Melhorar · ${inteiro.format(estado.custos.jardim)} pedras`;
    elementos.melhorarMina.disabled = estado.recursos.pedras < estado.custos.mina;
    elementos.melhorarJardim.disabled = estado.recursos.pedras < estado.custos.jardim;

    elementos.reino.textContent = estado.reino;
    if (estado.proximoReino) {
      elementos.descricaoReino.textContent = `Próximo reino: ${estado.proximoReino}. O rompimento libera mais uma vaga.`;
      elementos.custoRompimento.textContent = `${inteiro.format(estado.custos.rompimento.qi)} qi · ${inteiro.format(estado.custos.rompimento.ervas)} ervas`;
      elementos.romper.textContent = `Romper para ${estado.proximoReino}`;
      elementos.romper.disabled = estado.recursos.qi < estado.custos.rompimento.qi || estado.recursos.ervas < estado.custos.rompimento.ervas;
    } else {
      elementos.descricaoReino.textContent = "Você alcançou o reino mais elevado disponível.";
      elementos.custoRompimento.textContent = "Reino máximo";
      elementos.romper.textContent = "Caminho completo";
      elementos.romper.disabled = true;
    }
  }

  function atualizarAlquimia(estado) {
    elementos.receitaQi.checked = estado.receitaForno === "qi";
    elementos.receitaVigor.checked = estado.receitaForno === "vigor";
    elementos.receitaQi.closest(".recipe-option").classList.toggle("selected", elementos.receitaQi.checked);
    elementos.receitaVigor.closest(".recipe-option").classList.toggle("selected", elementos.receitaVigor.checked);
    elementos.detalhesReceita.textContent = `Custa ${inteiro.format(CONFIG.ervasPorPilula)} ervas por pílula · ${formatarDuracao(CONFIG.segundosPorPilula)} por ciclo.`;
    elementos.efeitoReceitaQi.textContent = `Concede +${inteiro.format(CONFIG.qiPorPilula)} qi ao líder.`;
    elementos.efeitoReceitaVigor.textContent = `Dá +${porcentagem.format(CONFIG.bonusProducaoPilulaVigor)} por ${formatarDuracao(CONFIG.duracaoPilulaVigorSegundos)} a um discípulo.`;
    if (!estado.fornoOcupado) {
      elementos.statusForno.textContent = "Envie um discípulo ao forno para começar a produção.";
    } else if (estado.fornoAguardandoErvas) {
      elementos.statusForno.textContent = "Sem ervas suficientes: o forno está pausado até poder concluir a próxima pílula.";
    } else {
      const nomePilula = estado.receitaForno === "qi" ? "Pílula de Qi" : "Pílula de Vigor";
      elementos.statusForno.textContent = `Produzindo ${nomePilula}. O forno consome ervas a cada ciclo.`;
    }

    const alvoAnterior = elementos.alvoVigor.value;
    const mesmosAlvos = elementos.alvoVigor.options.length === estado.discipulos.length &&
      estado.discipulos.every((discipulo, indice) => elementos.alvoVigor.options[indice]?.value === discipulo.id);
    if (!mesmosAlvos) {
      elementos.alvoVigor.replaceChildren();
      estado.discipulos.forEach((discipulo) => {
        const opcao = document.createElement("option");
        opcao.value = discipulo.id;
        opcao.textContent = discipulo.nome;
        elementos.alvoVigor.append(opcao);
      });
      elementos.alvoVigor.value = estado.discipulos.some((discipulo) => discipulo.id === alvoAnterior) ? alvoAnterior : estado.discipulos[0].id;
    }

    elementos.qtdPilulasQi.textContent = inteiro.format(estado.pilulas.qi);
    elementos.qtdPilulasVigor.textContent = inteiro.format(estado.pilulas.vigor);
    elementos.infoPilulaQi.textContent = `Ao usar: +${inteiro.format(CONFIG.qiPorPilula)} qi.`;
    elementos.infoPilulaVigor.textContent = `Ao usar: +${porcentagem.format(CONFIG.bonusProducaoPilulaVigor)} de produção por ${formatarDuracao(CONFIG.duracaoPilulaVigorSegundos)}.`;
    elementos.usarPilulaQi.textContent = `Usar · +${inteiro.format(CONFIG.qiPorPilula)} qi`;
    elementos.usarPilulaQi.disabled = estado.pilulas.qi < CONFIG.pilulasPorCiclo;
    elementos.usarPilulaVigor.textContent = `Usar · ${formatarDuracao(CONFIG.duracaoPilulaVigorSegundos)}`;
    elementos.usarPilulaVigor.disabled = estado.pilulas.vigor < CONFIG.pilulasPorCiclo;

    if (estado.vigorAtivo) {
      const alvo = estado.discipulos.find((discipulo) => discipulo.id === estado.vigorAtivo.discipuloId);
      elementos.statusVigor.textContent = `Vigor ativo em ${alvo.nome} · ${formatarDuracao(estado.vigorAtivo.segundosRestantes)} restantes.`;
    } else {
      elementos.statusVigor.textContent = "Nenhum efeito de Vigor ativo.";
    }
  }

  elementos.recrutar.addEventListener("click", () => { Game.recrutar(); atualizar(); });
  elementos.melhorarMina.addEventListener("click", () => { Game.melhorar("mina"); atualizar(); });
  elementos.melhorarJardim.addEventListener("click", () => { Game.melhorar("jardim"); atualizar(); });
  elementos.romper.addEventListener("click", () => { Game.romperReino(); atualizar(); });
  [elementos.receitaQi, elementos.receitaVigor].forEach((opcao) => {
    opcao.addEventListener("change", () => { Game.definirReceitaForno(opcao.value); atualizar(); });
  });
  elementos.usarPilulaQi.addEventListener("click", () => { Game.usarPilula("qi"); atualizar(); });
  elementos.usarPilulaVigor.addEventListener("click", () => { Game.usarPilula("vigor", elementos.alvoVigor.value); atualizar(); });
  elementos.continuar.addEventListener("click", () => elementos.dialogoOffline.close());
  elementos.dialogoOffline.addEventListener("cancel", (evento) => evento.preventDefault());

  mostrarRetorno(Game.iniciar());
  atualizar();

  let intervaloJogo = null;
  function iniciarRelogio() {
    if (intervaloJogo !== null) return;
    intervaloJogo = window.setInterval(() => {
      Game.avancarTempo();
      atualizar();
    }, CONFIG.segundosPorQi * CONFIG.milissegundosPorSegundo);
  }

  function pararRelogio() {
    if (intervaloJogo !== null) {
      window.clearInterval(intervaloJogo);
      intervaloJogo = null;
    }
  }

  iniciarRelogio();
  window.setInterval(() => Game.salvar(), CONFIG.intervaloSalvamentoSegundos * CONFIG.milissegundosPorSegundo);

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      pararRelogio();
      Game.salvar();
    } else {
      mostrarRetorno(Game.retornar());
      atualizar();
      iniciarRelogio();
    }
  });

  window.addEventListener("pagehide", () => {
    pararRelogio();
    Game.salvar();
  });

  window.addEventListener("pageshow", () => {
    if (!document.hidden) {
      mostrarRetorno(Game.retornar());
      atualizar();
      iniciarRelogio();
    }
  });

  elementos.resetar.addEventListener("click", () => {
    if (window.confirm("Reiniciar o jogo e apagar todo o progresso salvo?")) {
      Game.reiniciar();
      atualizar();
    }
  });
})();
