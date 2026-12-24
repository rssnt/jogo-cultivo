// Estado, regras e salvamento. Este arquivo não acessa elementos da página.
const Game = (() => {
  function estadoNovo() {
    return {
      recursos: { ...CONFIG.recursosIniciais },
      discipulos: CONFIG.discipulosIniciais.map((discipulo) => ({ ...discipulo, segundosTrabalhados: 0 })),
      nivelMina: 0,
      nivelJardim: 0,
      rompimentos: 0
    };
  }

  let estado = estadoNovo();
  let ultimoSalvamento = Date.now();

  function arredondarCusto(valor) {
    return Math.ceil(valor);
  }

  function custoRecrutamento() {
    return arredondarCusto(CONFIG.custoRecrutamentoInicial * CONFIG.aumentoCustoRecrutamento ** (estado.discipulos.length - CONFIG.discipulosIniciais.length));
  }

  function custoMelhoria(local) {
    const nivel = local === "mina" ? estado.nivelMina : estado.nivelJardim;
    return arredondarCusto(CONFIG.custoMelhoriaInicial * CONFIG.multiplicadorCustoMelhoria ** nivel);
  }

  function custoRompimento() {
    return {
      qi: arredondarCusto(CONFIG.custoQiRompimentoInicial * CONFIG.multiplicadorCustoRompimento ** estado.rompimentos),
      ervas: arredondarCusto(CONFIG.custoErvasRompimentoInicial * CONFIG.multiplicadorCustoRompimento ** estado.rompimentos)
    };
  }

  function salvar() {
    ultimoSalvamento = Date.now();
    try {
      const pacote = {
        versao: CONFIG.versaoSalvamento,
        salvoEm: ultimoSalvamento,
        estado
      };
      localStorage.setItem(CONFIG.chaveSalvamento, JSON.stringify(pacote));
      return true;
    } catch (erro) {
      // O jogo continua funcionando mesmo se o navegador bloquear o armazenamento.
      return false;
    }
  }

  function numeroValido(valor) {
    return typeof valor === "number" && Number.isFinite(valor) && valor >= 0 && valor <= Number.MAX_SAFE_INTEGER;
  }

  function pacoteValido(pacote) {
    if (!pacote || pacote.versao !== CONFIG.versaoSalvamento || !numeroValido(pacote.salvoEm)) return false;
    const salvo = pacote.estado;
    if (!salvo || !salvo.recursos || !Array.isArray(salvo.discipulos)) return false;
    if (!numeroValido(salvo.recursos.pedras) || !numeroValido(salvo.recursos.ervas) || !numeroValido(salvo.recursos.qi)) return false;
    if (!Number.isSafeInteger(salvo.nivelMina) || !Number.isSafeInteger(salvo.nivelJardim)) return false;
    if (!Number.isFinite(CONFIG.custoMelhoriaInicial * CONFIG.multiplicadorCustoMelhoria ** salvo.nivelMina) || !Number.isFinite(CONFIG.custoMelhoriaInicial * CONFIG.multiplicadorCustoMelhoria ** salvo.nivelJardim)) return false;
    if (!Number.isInteger(salvo.rompimentos) || salvo.rompimentos < 0 || salvo.rompimentos >= CONFIG.reinos.length) return false;
    if (salvo.discipulos.length < CONFIG.discipulosIniciais.length || salvo.discipulos.length > CONFIG.vagas + salvo.rompimentos) return false;
    return salvo.discipulos.every((discipulo) =>
      discipulo && typeof discipulo.id === "string" && typeof discipulo.nome === "string" &&
      (discipulo.tarefa === "mina" || discipulo.tarefa === "jardim") &&
      numeroValido(discipulo.segundosTrabalhados) && discipulo.segundosTrabalhados < CONFIG.segundosPorProducao
    );
  }

  function aplicarTempo(segundos) {
    const ciclosDeQi = Math.floor(segundos / CONFIG.segundosPorQi);
    const segundosDeTrabalho = ciclosDeQi * CONFIG.segundosPorQi;
    estado.recursos.qi += ciclosDeQi * CONFIG.qiPorCiclo;

    estado.discipulos.forEach((discipulo) => {
      const tempoTotal = discipulo.segundosTrabalhados + segundosDeTrabalho;
      const ciclos = Math.floor(tempoTotal / CONFIG.segundosPorProducao);
      discipulo.segundosTrabalhados = tempoTotal % CONFIG.segundosPorProducao;

      const nivel = discipulo.tarefa === "mina" ? estado.nivelMina : estado.nivelJardim;
      const multiplicador = CONFIG.producaoPorCiclo * (1 + CONFIG.aumentoProducaoPorNivel * nivel);
      const recurso = discipulo.tarefa === "mina" ? "pedras" : "ervas";
      estado.recursos[recurso] += ciclos * multiplicador;
    });
  }

  function iniciar() {
    let pacote;
    try {
      const texto = localStorage.getItem(CONFIG.chaveSalvamento);
      if (texto) pacote = JSON.parse(texto);
    } catch (erro) {
      pacote = null;
    }

    if (!pacoteValido(pacote)) {
      estado = estadoNovo();
      salvar();
      return null;
    }

    estado = {
      recursos: { ...pacote.estado.recursos },
      discipulos: pacote.estado.discipulos.map((discipulo) => ({ ...discipulo })),
      nivelMina: pacote.estado.nivelMina,
      nivelJardim: pacote.estado.nivelJardim,
      rompimentos: pacote.estado.rompimentos
    };

    ultimoSalvamento = pacote.salvoEm;
    return calcularRetorno();
  }

  function calcularRetorno() {
    const segundosFora = Math.max(0, Math.floor((Date.now() - ultimoSalvamento) / 1000));
    const segundosCalculados = Math.min(segundosFora, CONFIG.limiteProducaoOfflineSegundos);
    const antes = { ...estado.recursos };
    aplicarTempo(segundosCalculados);
    const ganhos = {
      pedras: estado.recursos.pedras - antes.pedras,
      ervas: estado.recursos.ervas - antes.ervas,
      qi: estado.recursos.qi - antes.qi
    };

    // Atualiza o horário logo após calcular para não contar este período de novo.
    salvar();
    if (segundosFora === 0) return null;
    return { segundosFora, segundosCalculados, ganhos };
  }

  function retornar() {
    // Usa o último horário salvo também quando o armazenamento estiver bloqueado.
    return calcularRetorno();
  }

  function definirTarefa(id, tarefa) {
    if (tarefa !== "mina" && tarefa !== "jardim") return;
    const discipulo = estado.discipulos.find((item) => item.id === id);
    if (discipulo) {
      discipulo.tarefa = tarefa;
      discipulo.segundosTrabalhados = 0;
      salvar();
    }
  }

  function recrutar() {
    const custo = custoRecrutamento();
    const vagas = CONFIG.vagas + estado.rompimentos;
    if (estado.discipulos.length >= vagas || estado.recursos.pedras < custo) return false;

    const numero = estado.discipulos.length + 1;
    estado.recursos.pedras -= custo;
    estado.discipulos.push({
      id: `discipulo-${numero}`,
      nome: `${CONFIG.nomeDiscipuloRecrutado} ${numero}`,
      tarefa: "mina",
      segundosTrabalhados: 0
    });
    salvar();
    return true;
  }

  function melhorar(local) {
    if (local !== "mina" && local !== "jardim") return false;
    const custo = custoMelhoria(local);
    if (estado.recursos.pedras < custo) return false;

    estado.recursos.pedras -= custo;
    if (local === "mina") estado.nivelMina += 1;
    else estado.nivelJardim += 1;
    salvar();
    return true;
  }

  function romperReino() {
    if (estado.rompimentos >= CONFIG.reinos.length - 1) return false;
    const custo = custoRompimento();
    if (estado.recursos.qi < custo.qi || estado.recursos.ervas < custo.ervas) return false;

    estado.recursos.qi -= custo.qi;
    estado.recursos.ervas -= custo.ervas;
    estado.rompimentos += 1;
    salvar();
    return true;
  }

  function reiniciar() {
    estado = estadoNovo();
    salvar();
  }

  function avancarTempo() {
    aplicarTempo(CONFIG.segundosPorQi);
  }

  function obterEstado() {
    const custoRompimentoAtual = custoRompimento();
    return {
      recursos: { ...estado.recursos },
      discipulos: estado.discipulos.map((discipulo) => ({ ...discipulo })),
      vagas: CONFIG.vagas + estado.rompimentos,
      nivelMina: estado.nivelMina,
      nivelJardim: estado.nivelJardim,
      reino: CONFIG.reinos[estado.rompimentos],
      proximoReino: CONFIG.reinos[estado.rompimentos + 1] || null,
      custos: {
        recrutamento: custoRecrutamento(),
        mina: custoMelhoria("mina"),
        jardim: custoMelhoria("jardim"),
        rompimento: custoRompimentoAtual
      },
      bonusMina: estado.nivelMina * CONFIG.aumentoProducaoPorNivel,
      bonusJardim: estado.nivelJardim * CONFIG.aumentoProducaoPorNivel
    };
  }

  return { iniciar, retornar, salvar, reiniciar, definirTarefa, recrutar, melhorar, romperReino, avancarTempo, obterEstado };
})();
