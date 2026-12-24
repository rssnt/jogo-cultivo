// Atualiza a tela e liga os botões às ações do jogo.
(() => {
  const pegar = (id) => document.getElementById(id);
  const elementos = {
    pedras: pegar("stones"), ervas: pegar("herbs"), qi: pegar("qi"),
    recrutar: pegar("recruit-button"), custoRecrutar: pegar("recruit-cost"), dicaRecrutar: pegar("recruit-hint"),
    dialogoRecrutar: pegar("recruit-dialog"), custoDialogoRecrutar: pegar("recruit-dialog-cost"),
    listaCandidatos: pegar("candidate-list"), statusRecrutamento: pegar("recruit-dialog-status"), cancelarRecrutamento: pegar("recruit-cancel"),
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
    alvoVigor: pegar("vigor-target"), statusVigor: pegar("vigor-status"),
    dialogoPersonagem: pegar("character-dialog"), fecharPersonagem: pegar("character-close"),
    nomePersonagem: pegar("character-dialog-name"), raizPersonagem: pegar("character-dialog-root"),
    raridadePersonagem: pegar("character-dialog-rarity"), bonusPersonagem: pegar("character-dialog-bonus"),
    tarefasPersonagem: pegar("character-task-actions"), statusTarefaPersonagem: pegar("character-task-status"),
    statusNuvem: pegar("cloud-status"), formularioNuvem: pegar("cloud-auth-form"), emailNuvem: pegar("cloud-email"), senhaNuvem: pegar("cloud-password"), entrarNuvem: pegar("cloud-sign-in"), criarContaNuvem: pegar("cloud-sign-up"), sairNuvem: pegar("cloud-sign-out"), sincronizarNuvem: pegar("cloud-sync-now"),
    dialogoConflitoNuvem: pegar("cloud-conflict-dialog"), infoConflitoNuvem: pegar("cloud-conflict-info"), usarSaveLocal: pegar("cloud-use-local"), usarSaveNuvem: pegar("cloud-use-cloud")
  };
  elementos.senhaNuvem.minLength = CONFIG.tamanhoMinimoSenha;

  const areasTerritorio = {
    mina: pegar("occupants-mina"),
    jardim: pegar("occupants-jardim"),
    forno: pegar("occupants-forno"),
    lider: pegar("occupants-lider")
  };
  const taxasTerritorio = {
    mina: pegar("site-rate-mina"),
    jardim: pegar("site-rate-jardim"),
    forno: pegar("site-rate-forno"),
    lider: pegar("site-rate-lider")
  };
  const personagensTerritorio = new Map();
  let personagemSelecionado = null;
  let segundosBolhaQi = 0;
  let qiVisualAcumulado = 0;
  let saveNuvemPendente = null;
  let checagemNuvemAtiva = false;

  const nomesTarefas = { mina: "Mina", jardim: "Jardim", forno: "Forno" };
  const inteiro = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });
  const taxaFormatada = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 });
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

  function fraseBonusRaiz(raiz, raridade, tarefa) {
    const texto = `${raiz.nome}: +${porcentagem.format(raridade.bonus)} só ${raiz.preposicaoLocal} ${raiz.nomeLocal}`;
    return tarefa === raiz.local ? `${texto} · bônus ativo` : `${texto} · bônus inativo`;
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

  function criarBoneco(id, nome, raizId, ehLider = false) {
    const boneco = document.createElement("button");
    boneco.type = "button";
    boneco.className = `character-token root-${raizId}`;
    boneco.dataset.personagemId = id;
    boneco.style.setProperty("--duracao-caminhada", `${CONFIG.duracaoCaminhadaMs}ms`);
    boneco.setAttribute("aria-label", ehLider ? `${nome}, abrir detalhes do líder` : `${nome}, abrir detalhes do discípulo`);

    const figura = document.createElement("span");
    figura.className = "doll";
    figura.setAttribute("aria-hidden", "true");
    figura.innerHTML = '<span class="doll-head"></span><span class="doll-body"></span><span class="doll-legs"></span>';

    const nomeElemento = document.createElement("span");
    nomeElemento.className = "character-name";
    nomeElemento.textContent = nome;
    boneco.append(figura, nomeElemento);
    personagensTerritorio.set(id, boneco);
    boneco.addEventListener("click", () => abrirPainelPersonagem(id));
    return boneco;
  }

  function posicionarBoneco(boneco, destino) {
    if (boneco.parentElement === destino) return;
    const areaAnterior = boneco.parentElement;
    const nomeAreaAnterior = Object.keys(areasTerritorio).find((nome) => areasTerritorio[nome] === areaAnterior);
    const nomeAreaDestino = Object.keys(areasTerritorio).find((nome) => areasTerritorio[nome] === destino);
    const posicaoAnterior = boneco.isConnected ? boneco.getBoundingClientRect() : null;
    destino.append(boneco);
    if (!posicaoAnterior) return;

    const posicaoNova = boneco.getBoundingClientRect();
    const centroSala = areasTerritorio.lider.getBoundingClientRect();
    const passarPeloSala = nomeAreaAnterior && nomeAreaAnterior !== "lider" && nomeAreaDestino !== "lider";
    const deslocamentoInicial = {
      x: posicaoAnterior.left + posicaoAnterior.width / 2 - posicaoNova.left - posicaoNova.width / 2,
      y: posicaoAnterior.top + posicaoAnterior.height / 2 - posicaoNova.top - posicaoNova.height / 2
    };
    const deslocamentoSala = {
      x: centroSala.left + centroSala.width / 2 - posicaoNova.left - posicaoNova.width / 2,
      y: centroSala.top + centroSala.height / 2 - posicaoNova.top - posicaoNova.height / 2
    };

    boneco.classList.add("walking");
    boneco.style.transition = "none";
    boneco.style.transform = `translate(${deslocamentoInicial.x}px, ${deslocamentoInicial.y}px)`;
    boneco.getBoundingClientRect();

    function animarTrecho(deslocamento, aoTerminar) {
      let terminou = false;
      const encerrar = () => {
        if (terminou) return;
        terminou = true;
        boneco.removeEventListener("transitionend", ouvirFim);
        window.clearTimeout(limite);
        aoTerminar();
      };
      const ouvirFim = (evento) => {
        if (evento.propertyName === "transform") encerrar();
      };
      const limite = window.setTimeout(encerrar, CONFIG.duracaoCaminhadaMs);
      boneco.addEventListener("transitionend", ouvirFim);
      boneco.style.transform = `translate(${deslocamento.x}px, ${deslocamento.y}px)`;
    }

    window.requestAnimationFrame(() => {
      boneco.style.transition = "";
      if (passarPeloSala) {
        animarTrecho(deslocamentoSala, () => {
          boneco.style.transition = "none";
          boneco.getBoundingClientRect();
          window.requestAnimationFrame(() => {
            boneco.style.transition = "";
            animarTrecho({ x: 0, y: 0 }, () => {
              boneco.style.transform = "";
              boneco.classList.remove("walking");
            });
          });
        });
      } else {
        animarTrecho({ x: 0, y: 0 }, () => {
          boneco.style.transform = "";
          boneco.classList.remove("walking");
        });
      }
    });
  }

  function desenharTerritorio(estado) {
    const idsAtuais = new Set(["lider", ...estado.discipulos.map((discipulo) => discipulo.id)]);
    personagensTerritorio.forEach((boneco, id) => {
      if (!idsAtuais.has(id)) {
        boneco.remove();
        personagensTerritorio.delete(id);
      }
    });

    let lider = personagensTerritorio.get("lider");
    if (!lider) lider = criarBoneco("lider", "Líder", "lider", true);
    lider.classList.add("is-leader");
    lider.classList.remove("is-working");
    posicionarBoneco(lider, areasTerritorio.lider);

    estado.discipulos.forEach((discipulo) => {
      let boneco = personagensTerritorio.get(discipulo.id);
      if (!boneco) boneco = criarBoneco(discipulo.id, discipulo.nome, discipulo.raiz);
      ["root-terra", "root-madeira", "root-fogo"].forEach((classe) => boneco.classList.remove(classe));
      boneco.classList.add(`root-${discipulo.raiz}`);
      const raiz = CONFIG.raizesDiscipulo.find((item) => item.id === discipulo.raiz);
      boneco.querySelector(".character-name").textContent = discipulo.nome;
      boneco.setAttribute("aria-label", `${discipulo.nome}, abrir detalhes do discípulo`);
      boneco.classList.toggle("is-working", !(discipulo.tarefa === "forno" && estado.fornoAguardandoErvas));
      posicionarBoneco(boneco, areasTerritorio[discipulo.tarefa]);
    });
    atualizarTaxasTerritorio(estado);
    if (elementos.dialogoPersonagem.open) atualizarPainelPersonagem(estado);
  }

  function abrirPainelPersonagem(id) {
    personagemSelecionado = id;
    atualizarPainelPersonagem(Game.obterEstado());
    elementos.dialogoPersonagem.showModal();
  }

  function atualizarPainelPersonagem(estado) {
    if (personagemSelecionado === "lider") {
      elementos.nomePersonagem.textContent = "Líder";
      elementos.raizPersonagem.textContent = "Qi · Salão do líder";
      elementos.raridadePersonagem.textContent = "Líder da seita";
      elementos.bonusPersonagem.textContent = `Meditação contínua: +${taxaFormatada.format(CONFIG.qiPorCiclo / CONFIG.segundosPorQi)} qi/s.`;
      elementos.tarefasPersonagem.hidden = true;
      elementos.statusTarefaPersonagem.textContent = "O líder permanece no salão, sempre meditando.";
      return;
    }

    const discipulo = estado.discipulos.find((item) => item.id === personagemSelecionado);
    if (!discipulo) {
      elementos.dialogoPersonagem.close();
      return;
    }

    const raiz = CONFIG.raizesDiscipulo.find((item) => item.id === discipulo.raiz);
    const raridade = CONFIG.raridadesDiscipulo.find((item) => item.id === discipulo.raridade);
    elementos.nomePersonagem.textContent = discipulo.nome;
    elementos.raizPersonagem.textContent = `Raiz ${raiz.nome} · túnica na cor da raiz`;
    elementos.raridadePersonagem.textContent = `${raridade.nome} ${raridade.estrelas}`;
    elementos.bonusPersonagem.textContent = fraseBonusRaiz(raiz, raridade, discipulo.tarefa);
    elementos.tarefasPersonagem.hidden = false;
    elementos.statusTarefaPersonagem.textContent = `Tarefa atual: ${nomesTarefas[discipulo.tarefa]}`;

    elementos.tarefasPersonagem.querySelectorAll("[data-task]").forEach((botao) => {
      botao.setAttribute("aria-pressed", String(discipulo.tarefa === botao.dataset.task));
      botao.disabled = botao.dataset.task === "forno" && estado.discipulos.some((item) => item.tarefa === "forno" && item.id !== discipulo.id);
    });
  }

  function atualizarTaxasTerritorio(estado) {
    ["mina", "jardim"].forEach((local) => {
      const nivel = local === "mina" ? estado.nivelMina : estado.nivelJardim;
      let total = 0;
      estado.discipulos.filter((discipulo) => discipulo.tarefa === local).forEach((discipulo) => {
        const raiz = CONFIG.raizesDiscipulo.find((item) => item.id === discipulo.raiz);
        const raridade = CONFIG.raridadesDiscipulo.find((item) => item.id === discipulo.raridade);
        const vigor = estado.vigorAtivo?.discipuloId === discipulo.id ? CONFIG.bonusProducaoPilulaVigor : 0;
        const base = CONFIG.producaoPorCiclo * (1 + CONFIG.aumentoProducaoPorNivel * nivel) * (1 + vigor) / CONFIG.segundosPorProducao;
        const bonus = raiz.local === local ? raridade.bonus : 0;
        total += base * (1 + bonus);
      });
      const recurso = local === "mina" ? "pedras" : "ervas";
      taxasTerritorio[local].textContent = `${taxaFormatada.format(total)} ${recurso}/s`;
    });

    let pilulasPorSegundo = 0;
    if (!estado.fornoAguardandoErvas) {
      estado.discipulos.filter((discipulo) => discipulo.tarefa === "forno").forEach((discipulo) => {
        const raiz = CONFIG.raizesDiscipulo.find((item) => item.id === discipulo.raiz);
        const raridade = CONFIG.raridadesDiscipulo.find((item) => item.id === discipulo.raridade);
        const vigor = estado.vigorAtivo?.discipuloId === discipulo.id ? CONFIG.bonusProducaoPilulaVigor : 0;
        const base = CONFIG.pilulasPorCiclo * (1 + vigor) / CONFIG.segundosPorPilula;
        const bonus = raiz.local === "forno" ? raridade.bonus : 0;
        pilulasPorSegundo += base * (1 + bonus);
      });
    }
    taxasTerritorio.forno.textContent = `${taxaFormatada.format(pilulasPorSegundo)} pílulas/s`;

    const qiPorSegundo = CONFIG.qiPorCiclo / CONFIG.segundosPorQi;
    taxasTerritorio.lider.textContent = `${taxaFormatada.format(qiPorSegundo)} qi/s`;
  }

  function mostrarGanho(personagemId, quantidade, simbolo) {
    const boneco = personagensTerritorio.get(personagemId);
    if (!boneco) return;
    const posicao = boneco.getBoundingClientRect();
    const bolha = document.createElement("span");
    bolha.className = "floating-gain";
    bolha.textContent = `+${inteiro.format(quantidade)} ${simbolo}`;
    bolha.style.setProperty("--duracao-bolha", `${CONFIG.duracaoBolhaVisualMs}ms`);
    bolha.style.position = "fixed";
    bolha.style.left = `${posicao.left + posicao.width / 2}px`;
    bolha.style.top = `${posicao.top}px`;
    document.body.append(bolha);
    window.setTimeout(() => bolha.remove(), CONFIG.duracaoBolhaVisualMs);
  }

  function mostrarProducoes(antes, depois) {
    qiVisualAcumulado += depois.recursos.qi - antes.recursos.qi;
    segundosBolhaQi += CONFIG.segundosPorQi;
    if (segundosBolhaQi >= CONFIG.intervaloBolhaQiSegundos) {
      mostrarGanho("lider", qiVisualAcumulado, "✧");
      segundosBolhaQi = 0;
      qiVisualAcumulado = 0;
    }

    antes.discipulos.forEach((discipulo) => {
      const raiz = CONFIG.raizesDiscipulo.find((item) => item.id === discipulo.raiz);
      const raridade = CONFIG.raridadesDiscipulo.find((item) => item.id === discipulo.raridade);
      const bonusRaiz = raiz.local === discipulo.tarefa ? raridade.bonus : 0;
      const bonusVigor = antes.vigorAtivo?.discipuloId === discipulo.id ? CONFIG.bonusProducaoPilulaVigor : 0;

      if (discipulo.tarefa === "forno") {
        const tipo = antes.receitaForno;
        const produzido = depois.pilulas[tipo] - antes.pilulas[tipo];
        if (produzido > 0) mostrarGanho(discipulo.id, produzido, tipo === "qi" ? "✧" : "✦");
        return;
      }

      if (discipulo.segundosTrabalhados + CONFIG.segundosPorQi < CONFIG.segundosPorProducao) return;
      const nivel = discipulo.tarefa === "mina" ? antes.nivelMina : antes.nivelJardim;
      const quantidade = CONFIG.producaoPorCiclo *
        (1 + CONFIG.aumentoProducaoPorNivel * nivel) *
        (1 + bonusVigor) *
        (1 + bonusRaiz);
      mostrarGanho(discipulo.id, quantidade, discipulo.tarefa === "mina" ? "◈" : "❋");
    });
  }

  function atualizar(estadoAtual = Game.obterEstado()) {
    const estado = estadoAtual;
    elementos.pedras.textContent = inteiro.format(estado.recursos.pedras);
    elementos.ervas.textContent = inteiro.format(estado.recursos.ervas);
    elementos.qi.textContent = inteiro.format(estado.recursos.qi);
    elementos.taxaMeditacao.innerHTML = `+${inteiro.format(CONFIG.qiPorCiclo)} <small>qi / s</small>`;
    desenharTerritorio(estado);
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

  function atualizarControlesNuvem(mensagem) {
    const logado = CloudSave.configurado() && CloudSave.logado();
    elementos.formularioNuvem.hidden = logado;
    elementos.sairNuvem.hidden = !logado;
    elementos.sincronizarNuvem.hidden = !logado;
    if (mensagem) elementos.statusNuvem.textContent = mensagem;
    else if (!CloudSave.configurado()) elementos.statusNuvem.textContent = "Preencha a URL e a chave pública em config.js. Enquanto isso, o save local continua funcionando.";
    else if (logado) elementos.statusNuvem.textContent = `Conectado como ${CloudSave.usuario().email}. O jogo salva localmente e sincroniza na nuvem.`;
    else elementos.statusNuvem.textContent = "Sem login, seu jogo usa o save local.";
  }

  function lerMarcadorNuvem() {
    return Game.obterVersaoNuvem();
  }

  function guardarMarcadorNuvem(registro) {
    if (!registro?.saved_at || !CloudSave.usuario()?.id) return;
    Game.definirVersaoNuvem(CloudSave.usuario().id, registro.saved_at);
  }

  async function abrirConflitoNuvem(mensagem = "Outro aparelho gravou um save mais recente. O seu save local não foi enviado.") {
    try {
      const registroNuvem = await CloudSave.obterSave();
      if (!registroNuvem?.save_data) {
        atualizarControlesNuvem("A versão da nuvem mudou. Nenhum save foi enviado; tente sincronizar novamente.");
        return;
      }
      Game.salvar();
      saveNuvemPendente = {
        local: CloudSave.lerSaveLocal(),
        nuvem: registroNuvem.save_data,
        savedAt: registroNuvem.saved_at
      };
      elementos.infoConflitoNuvem.textContent = `${mensagem} Versão da nuvem: ${registroNuvem.saved_at}. Escolha qual progresso manter.`;
      if (!elementos.dialogoConflitoNuvem.open) elementos.dialogoConflitoNuvem.showModal();
      atualizarControlesNuvem("Conflito detectado: escolha o save local ou o mais novo da nuvem.");
    } catch (erro) {
      atualizarControlesNuvem(`Seu save local está seguro, mas não consegui ler a versão atual da nuvem: ${erro.message}`);
    }
  }

  async function sincronizarSaveNuvem(mensagem = "Salvando na nuvem…", forcar = false) {
    if (!CloudSave.configurado() || !CloudSave.logado() || saveNuvemPendente || (checagemNuvemAtiva && !forcar)) return;
    Game.salvar();
    atualizarControlesNuvem(mensagem);
    try {
      const resultado = await CloudSave.sincronizarSaveLocal(() => {
        const marcador = lerMarcadorNuvem();
        return marcador?.userId === CloudSave.usuario()?.id ? marcador.savedAt : null;
      });
      guardarMarcadorNuvem(resultado.registro);
      Game.salvar();
      atualizarControlesNuvem(`Save na nuvem atualizado às ${new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}.`);
    } catch (erro) {
      if (erro.code === "SAVE_VERSION_CONFLICT") await abrirConflitoNuvem();
      else atualizarControlesNuvem(`O save local está seguro. Falha na nuvem: ${erro.message}`);
    }
  }

  async function conferirSaveNuvem() {
    if (!CloudSave.configurado() || !CloudSave.logado() || checagemNuvemAtiva) return;
    checagemNuvemAtiva = true;
    atualizarControlesNuvem("Conferindo se esta conta já tem um save na nuvem…");
    Game.salvar();
    try {
      const saveLocal = CloudSave.lerSaveLocal();
      const registroNuvem = await CloudSave.obterSave();
      if (!registroNuvem?.save_data) {
        Game.salvar();
        const novoRegistro = await CloudSave.gravarSave(CloudSave.lerSaveLocal() || saveLocal, null);
        guardarMarcadorNuvem(novoRegistro);
        Game.salvar();
        atualizarControlesNuvem("Primeiro login: o save local foi enviado para a nuvem.");
        return;
      }

      const marcador = lerMarcadorNuvem();
      if (marcador?.userId === CloudSave.usuario().id && marcador.savedAt === registroNuvem.saved_at) {
        await sincronizarSaveNuvem("Atualizando o save desta conta…", true);
        return;
      }

      saveNuvemPendente = { local: saveLocal, nuvem: registroNuvem.save_data, savedAt: registroNuvem.saved_at };
      elementos.infoConflitoNuvem.textContent = `Esta conta já tem um save na nuvem (saved_at: ${registroNuvem.saved_at}). Você pode enviar seu save local ou carregar o da nuvem.`;
      elementos.dialogoConflitoNuvem.showModal();
      atualizarControlesNuvem("Escolha qual progresso usar para esta conta.");
    } catch (erro) {
      if (erro.code === "SAVE_VERSION_CONFLICT") await abrirConflitoNuvem("A nuvem recebeu outro save durante a conexão. Seu save local foi preservado.");
      else atualizarControlesNuvem(`O save local continua ativo. Não foi possível consultar a nuvem: ${erro.message}`);
    } finally {
      checagemNuvemAtiva = false;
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
        elementos.alvoVigor.append(opcao);
      });
      elementos.alvoVigor.value = estado.discipulos.some((discipulo) => discipulo.id === alvoAnterior) ? alvoAnterior : estado.discipulos[0].id;
    }
    estado.discipulos.forEach((discipulo, indice) => {
      const raiz = CONFIG.raizesDiscipulo.find((item) => item.id === discipulo.raiz);
      const raridade = CONFIG.raridadesDiscipulo.find((item) => item.id === discipulo.raridade);
      elementos.alvoVigor.options[indice].textContent = `${discipulo.nome} · ${raridade.estrelas} · ${fraseBonusRaiz(raiz, raridade, discipulo.tarefa)}`;
    });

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

  function mostrarCandidatos(candidatos) {
    const estado = Game.obterEstado();
    elementos.listaCandidatos.replaceChildren();
    elementos.custoDialogoRecrutar.textContent = `${inteiro.format(estado.custos.recrutamento)} pedras espirituais`;
    elementos.statusRecrutamento.textContent = "";

    candidatos.forEach((candidato) => {
      const raiz = CONFIG.raizesDiscipulo.find((item) => item.id === candidato.raiz);
      const raridade = CONFIG.raridadesDiscipulo.find((item) => item.id === candidato.raridade);
      const cartao = document.createElement("article");
      cartao.className = `candidate-card rarity-${raridade.id}`;

      const topo = document.createElement("div");
      topo.className = "candidate-top";
      const nome = document.createElement("h3");
      nome.textContent = candidato.nome;
      const nivel = document.createElement("span");
      nivel.className = "candidate-rarity";
      nivel.textContent = `${raridade.nome} ${raridade.estrelas}`;
      topo.append(nome, nivel);

      const raizTexto = document.createElement("p");
      raizTexto.className = "candidate-detail";
      raizTexto.textContent = `Raiz ${raiz.nome} · local ideal: ${raiz.nomeLocal}`;
      const bonusTexto = document.createElement("p");
      bonusTexto.className = "candidate-bonus";
      bonusTexto.textContent = `${raiz.nome}: +${porcentagem.format(raridade.bonus)} só ${raiz.preposicaoLocal} ${raiz.nomeLocal}.`;

      const escolher = document.createElement("button");
      escolher.type = "button";
      escolher.className = "action-button candidate-choose";
      escolher.textContent = `Escolher · ${inteiro.format(estado.custos.recrutamento)} pedras`;
      escolher.disabled = estado.recursos.pedras < estado.custos.recrutamento;
      escolher.addEventListener("click", () => {
        if (Game.recrutar(candidato.id)) {
          elementos.dialogoRecrutar.close();
          atualizar();
          sincronizarSaveNuvem();
        } else {
          elementos.statusRecrutamento.textContent = "Não foi possível recrutar: confira as pedras e as vagas disponíveis.";
          atualizar();
        }
      });

      cartao.append(topo, raizTexto, bonusTexto, escolher);
      elementos.listaCandidatos.append(cartao);
    });
  }

  elementos.recrutar.addEventListener("click", () => {
    const precisaSortear = Game.obterEstado().candidatosRecrutamento.length === 0;
    mostrarCandidatos(Game.prepararCandidatos());
    elementos.dialogoRecrutar.showModal();
    if (precisaSortear) sincronizarSaveNuvem();
  });
  elementos.cancelarRecrutamento.addEventListener("click", () => elementos.dialogoRecrutar.close());
  elementos.fecharPersonagem.addEventListener("click", () => elementos.dialogoPersonagem.close());
  elementos.dialogoPersonagem.addEventListener("close", () => { personagemSelecionado = null; });
  elementos.tarefasPersonagem.addEventListener("click", (evento) => {
    const botao = evento.target.closest("[data-task]");
    if (!botao || botao.disabled || personagemSelecionado === "lider") return;
    Game.definirTarefa(personagemSelecionado, botao.dataset.task);
    elementos.dialogoPersonagem.close();
    atualizar();
    sincronizarSaveNuvem();
  });
  elementos.melhorarMina.addEventListener("click", () => { if (Game.melhorar("mina")) sincronizarSaveNuvem(); atualizar(); });
  elementos.melhorarJardim.addEventListener("click", () => { if (Game.melhorar("jardim")) sincronizarSaveNuvem(); atualizar(); });
  elementos.romper.addEventListener("click", () => { if (Game.romperReino()) sincronizarSaveNuvem(); atualizar(); });
  [elementos.receitaQi, elementos.receitaVigor].forEach((opcao) => {
    opcao.addEventListener("change", () => { Game.definirReceitaForno(opcao.value); atualizar(); sincronizarSaveNuvem(); });
  });
  elementos.usarPilulaQi.addEventListener("click", () => { if (Game.usarPilula("qi")) sincronizarSaveNuvem(); atualizar(); });
  elementos.usarPilulaVigor.addEventListener("click", () => { if (Game.usarPilula("vigor", elementos.alvoVigor.value)) sincronizarSaveNuvem(); atualizar(); });
  elementos.continuar.addEventListener("click", () => elementos.dialogoOffline.close());
  elementos.dialogoOffline.addEventListener("cancel", (evento) => evento.preventDefault());

  async function autenticarNaNuvem(criarConta) {
    if (!CloudSave.configurado()) {
      atualizarControlesNuvem("Preencha a URL e a chave pública do Supabase em config.js.");
      return;
    }
    if (criarConta && !elementos.formularioNuvem.reportValidity()) return;
    const email = elementos.emailNuvem.value.trim();
    const senha = elementos.senhaNuvem.value;
    elementos.entrarNuvem.disabled = true;
    elementos.criarContaNuvem.disabled = true;
    atualizarControlesNuvem(criarConta ? "Criando sua conta…" : "Entrando…");
    try {
      if (criarConta) {
        const resultado = await CloudSave.criarConta(email, senha);
        if (resultado.precisaConfirmarEmail) {
          atualizarControlesNuvem("Conta criada. Confirme o e-mail enviado pelo Supabase e depois entre.");
          return;
        }
      } else {
        await CloudSave.entrar(email, senha);
      }
      atualizarControlesNuvem();
      await conferirSaveNuvem();
    } catch (erro) {
      atualizarControlesNuvem(`Não foi possível conectar: ${erro.message}`);
    } finally {
      elementos.entrarNuvem.disabled = false;
      elementos.criarContaNuvem.disabled = false;
    }
  }

  elementos.formularioNuvem.addEventListener("submit", (evento) => {
    evento.preventDefault();
    autenticarNaNuvem(false);
  });
  elementos.criarContaNuvem.addEventListener("click", () => autenticarNaNuvem(true));
  elementos.sincronizarNuvem.addEventListener("click", () => sincronizarSaveNuvem("Sincronizando agora…"));
  elementos.sairNuvem.addEventListener("click", async () => {
    elementos.sairNuvem.disabled = true;
    try {
      await CloudSave.sair();
    } catch (erro) {
      // A sessão local é removida mesmo se o pedido de saída falhar.
    }
    saveNuvemPendente = null;
    if (elementos.dialogoConflitoNuvem.open) elementos.dialogoConflitoNuvem.close();
    atualizarControlesNuvem("Você saiu. O jogo continua usando o save local.");
    elementos.sairNuvem.disabled = false;
  });
  elementos.usarSaveLocal.addEventListener("click", async () => {
    const versaoMostrada = saveNuvemPendente?.savedAt;
    elementos.usarSaveLocal.disabled = true;
    try {
      const registroAntesDoEnvio = await CloudSave.obterSave();
      if (!registroAntesDoEnvio?.save_data) throw new Error("O save na nuvem não foi encontrado.");
      if (registroAntesDoEnvio.saved_at !== versaoMostrada) {
        saveNuvemPendente = {
          local: CloudSave.lerSaveLocal(),
          nuvem: registroAntesDoEnvio.save_data,
          savedAt: registroAntesDoEnvio.saved_at
        };
        elementos.infoConflitoNuvem.textContent = `A nuvem mudou enquanto você escolhia. Versão atual: ${registroAntesDoEnvio.saved_at}. Confira e escolha novamente.`;
        atualizarControlesNuvem("A nuvem mudou; nenhum save local foi enviado.");
        return;
      }
      Game.salvar();
      const pacote = CloudSave.lerSaveLocal() || saveNuvemPendente?.local;
      elementos.dialogoConflitoNuvem.close();
      atualizarControlesNuvem("Enviando o save local para a nuvem…");
      const registro = await CloudSave.gravarSave(pacote, registroAntesDoEnvio.saved_at);
      saveNuvemPendente = null;
      guardarMarcadorNuvem(registro);
      Game.salvar();
      atualizarControlesNuvem("Save local escolhido e enviado para a nuvem.");
    } catch (erro) {
      saveNuvemPendente = null;
      if (erro.code === "SAVE_VERSION_CONFLICT") await abrirConflitoNuvem();
      else atualizarControlesNuvem(`O save local está seguro. Falha na nuvem: ${erro.message}`);
    } finally {
      elementos.usarSaveLocal.disabled = false;
    }
  });
  elementos.usarSaveNuvem.addEventListener("click", async () => {
    if (!saveNuvemPendente?.nuvem) return;
    elementos.usarSaveNuvem.disabled = true;
    try {
      const registroNuvem = await CloudSave.obterSave();
      if (!registroNuvem?.save_data) throw new Error("O save na nuvem não foi encontrado.");
      const pacoteNuvem = {
        ...registroNuvem.save_data,
        versaoNuvem: registroNuvem.saved_at,
        usuarioNuvemId: CloudSave.usuario().id
      };
      localStorage.setItem(CONFIG.chaveSalvamento, JSON.stringify(pacoteNuvem));
      Game.definirVersaoNuvem(CloudSave.usuario().id, registroNuvem.saved_at);
      const retorno = Game.iniciar();
      saveNuvemPendente = null;
      elementos.dialogoConflitoNuvem.close();
      mostrarRetorno(retorno);
      atualizar();
      await sincronizarSaveNuvem("Save mais recente carregado; confirmando a versão na nuvem…");
    } catch (erro) {
      atualizarControlesNuvem(`Não consegui carregar o save da nuvem: ${erro.message}`);
    } finally {
      elementos.usarSaveNuvem.disabled = false;
    }
  });
  elementos.dialogoConflitoNuvem.addEventListener("cancel", (evento) => evento.preventDefault());

  mostrarRetorno(Game.iniciar());
  atualizar();
  atualizarControlesNuvem();
  if (CloudSave.logado()) conferirSaveNuvem();

  let intervaloJogo = null;
  function iniciarRelogio() {
    if (intervaloJogo !== null) return;
    intervaloJogo = window.setInterval(() => {
      const estadoAnterior = Game.obterEstado();
      Game.avancarTempo();
      const estadoAtual = Game.obterEstado();
      mostrarProducoes(estadoAnterior, estadoAtual);
      atualizar(estadoAtual);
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
  window.setInterval(() => sincronizarSaveNuvem(), CONFIG.intervaloSalvamentoNuvemSegundos * CONFIG.milissegundosPorSegundo);

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      pararRelogio();
      Game.salvar();
      sincronizarSaveNuvem("Salvando antes de sair da página…");
    } else {
      mostrarRetorno(Game.retornar());
      atualizar();
      iniciarRelogio();
    }
  });

  window.addEventListener("pagehide", () => {
    pararRelogio();
    Game.salvar();
    sincronizarSaveNuvem("Salvando antes de fechar…");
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
      sincronizarSaveNuvem("Enviando o jogo reiniciado para a nuvem…");
    }
  });
})();
