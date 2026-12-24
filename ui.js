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
    resetar: pegar("reset-button")
  };

  const nomesTarefas = { mina: "Na Mina", jardim: "No Jardim" };
  const iconesTarefas = { mina: "◈", jardim: "❋" };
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
    if (!retorno || retorno.segundosFora <= 0) return;
    const ganhos = retorno.ganhos;
    const limiteAplicado = retorno.segundosCalculados < retorno.segundosFora
      ? ` (produção limitada a ${formatarDuracao(CONFIG.limiteProducaoOfflineSegundos)})`
      : "";
    elementos.mensagemOffline.textContent = `Você ficou fora por ${formatarDuracao(retorno.segundosFora)}${limiteAplicado}. Ganhou ${inteiro.format(ganhos.pedras)} pedras, ${inteiro.format(ganhos.ervas)} ervas e ${inteiro.format(ganhos.qi)} qi.`;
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
      ["mina", "jardim"].forEach((destino) => {
        const botao = document.createElement("button");
        botao.type = "button";
        botao.className = "task-button";
        botao.textContent = destino === "mina" ? "Mandar à Mina" : "Mandar ao Jardim";
        botao.setAttribute("aria-pressed", String(discipulo.tarefa === destino));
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

  elementos.recrutar.addEventListener("click", () => { Game.recrutar(); atualizar(); });
  elementos.melhorarMina.addEventListener("click", () => { Game.melhorar("mina"); atualizar(); });
  elementos.melhorarJardim.addEventListener("click", () => { Game.melhorar("jardim"); atualizar(); });
  elementos.romper.addEventListener("click", () => { Game.romperReino(); atualizar(); });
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
