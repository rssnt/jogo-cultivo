// Estado, regras e salvamento. Este arquivo não acessa elementos da página.
const Game = (() => {
  function sortearRaiz() {
    const indice = Math.floor(Math.random() * CONFIG.raizesDiscipulo.length);
    return CONFIG.raizesDiscipulo[indice];
  }

  function sortearRaridade() {
    const pesoTotal = CONFIG.raridadesDiscipulo.reduce((total, raridade) => total + raridade.peso, 0);
    const sorteio = Math.random() * pesoTotal;
    let pesoAcumulado = 0;
    return CONFIG.raridadesDiscipulo.find((raridade) => {
      pesoAcumulado += raridade.peso;
      return sorteio < pesoAcumulado;
    }) || CONFIG.raridadesDiscipulo[CONFIG.raridadesDiscipulo.length - 1];
  }

  function sortearCandidatos(discipulos) {
    const nomesUsados = discipulos.map((discipulo) => discipulo.nome);
    const nomesDisponiveis = CONFIG.nomesCandidatos.filter((nome) => !nomesUsados.includes(nome));
    const candidatos = [];

    for (let indice = 0; indice < CONFIG.candidatosPorRecrutamento; indice += 1) {
      const indiceNome = nomesDisponiveis.length ? Math.floor(Math.random() * nomesDisponiveis.length) : -1;
      const nome = indiceNome >= 0
        ? nomesDisponiveis.splice(indiceNome, 1)[0]
        : `${CONFIG.nomeDiscipuloRecrutado} ${discipulos.length + indice + 1}`;
      candidatos.push({
        id: `candidato-${Date.now()}-${indice}`,
        nome,
        raiz: sortearRaiz().id,
        raridade: sortearRaridade().id
      });
    }
    return candidatos;
  }

  function estadoNovo() {
    const discipulos = CONFIG.discipulosIniciais.map((discipulo) => ({
      ...discipulo,
      segundosTrabalhados: 0,
      raiz: sortearRaiz().id,
      raridade: "comum"
    }));
    return {
      recursos: { ...CONFIG.recursosIniciais },
      discipulos,
      nivelMina: 0,
      nivelJardim: 0,
      rompimentos: 0,
      receitaForno: CONFIG.receitaInicialForno,
      pilulas: { qi: 0, vigor: 0 },
      vigorAtivo: null,
      candidatosRecrutamento: sortearCandidatos(discipulos)
    };
  }

  let estado = estadoNovo();
  let ultimoSalvamento = Date.now();
  let versaoNuvem = null;
  let usuarioNuvemId = null;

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
        versaoNuvem,
        usuarioNuvemId,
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
    if (!pacote || !CONFIG.versoesSalvamentoAceitas.includes(pacote.versao) || !numeroValido(pacote.salvoEm)) return false;
    const salvo = pacote.estado;
    if (!salvo || !salvo.recursos || !Array.isArray(salvo.discipulos)) return false;
    if (!numeroValido(salvo.recursos.pedras) || !numeroValido(salvo.recursos.ervas) || !numeroValido(salvo.recursos.qi)) return false;
    if (!Number.isSafeInteger(salvo.nivelMina) || salvo.nivelMina < 0 || !Number.isSafeInteger(salvo.nivelJardim) || salvo.nivelJardim < 0) return false;
    if (!Number.isFinite(CONFIG.custoMelhoriaInicial * CONFIG.multiplicadorCustoMelhoria ** salvo.nivelMina) || !Number.isFinite(CONFIG.custoMelhoriaInicial * CONFIG.multiplicadorCustoMelhoria ** salvo.nivelJardim)) return false;
    if (!Number.isInteger(salvo.rompimentos) || salvo.rompimentos < 0 || salvo.rompimentos >= CONFIG.reinos.length) return false;
    if (salvo.discipulos.length < CONFIG.discipulosIniciais.length || salvo.discipulos.length > CONFIG.vagas + salvo.rompimentos) return false;
    const tarefasValidas = pacote.versao === 1 ? ["mina", "jardim"] : ["mina", "jardim", "forno"];
    const discipulosValidos = salvo.discipulos.every((discipulo) => {
      if (!discipulo || typeof discipulo.id !== "string" || typeof discipulo.nome !== "string") return false;
      if (!tarefasValidas.includes(discipulo.tarefa) || !numeroValido(discipulo.segundosTrabalhados)) return false;
      const limite = discipulo.tarefa === "forno" ? CONFIG.segundosPorPilula : CONFIG.segundosPorProducao;
      return discipulo.segundosTrabalhados <= limite;
    });
    if (!discipulosValidos || salvo.discipulos.filter((discipulo) => discipulo.tarefa === "forno").length > 1) return false;
    if (pacote.versao === 1) return true;
    if (salvo.receitaForno !== "qi" && salvo.receitaForno !== "vigor") return false;
    if (!salvo.pilulas || !numeroValido(salvo.pilulas.qi) || !numeroValido(salvo.pilulas.vigor)) return false;
    if (!("vigorAtivo" in salvo)) return false;
    if (salvo.vigorAtivo !== null) {
      if (!salvo.vigorAtivo || typeof salvo.vigorAtivo.discipuloId !== "string") return false;
      const alvo = salvo.discipulos.find((discipulo) => discipulo.id === salvo.vigorAtivo.discipuloId);
      if (!alvo || !numeroValido(salvo.vigorAtivo.segundosRestantes) || salvo.vigorAtivo.segundosRestantes <= 0 || salvo.vigorAtivo.segundosRestantes > CONFIG.duracaoPilulaVigorSegundos) return false;
    }
    if (pacote.versao === 2) return true;

    const raizValida = (id) => CONFIG.raizesDiscipulo.some((raiz) => raiz.id === id);
    const raridadeValida = (id) => CONFIG.raridadesDiscipulo.some((raridade) => raridade.id === id);
    if (!salvo.discipulos.every((discipulo) => raizValida(discipulo.raiz) && raridadeValida(discipulo.raridade))) return false;
    if (new Set(salvo.discipulos.map((discipulo) => discipulo.id)).size !== salvo.discipulos.length) return false;
    if (new Set(salvo.discipulos.map((discipulo) => discipulo.nome)).size !== salvo.discipulos.length) return false;
    if (!Array.isArray(salvo.candidatosRecrutamento)) return false;
    if (salvo.candidatosRecrutamento.length !== 0 && salvo.candidatosRecrutamento.length !== CONFIG.candidatosPorRecrutamento) return false;
    if (!salvo.candidatosRecrutamento.every((candidato) =>
      candidato && typeof candidato.id === "string" && typeof candidato.nome === "string" &&
      raizValida(candidato.raiz) && raridadeValida(candidato.raridade)
    )) return false;
    if (new Set(salvo.candidatosRecrutamento.map((candidato) => candidato.id)).size !== salvo.candidatosRecrutamento.length) return false;
    if (new Set(salvo.candidatosRecrutamento.map((candidato) => candidato.nome)).size !== salvo.candidatosRecrutamento.length) return false;
    if (salvo.candidatosRecrutamento.some((candidato) =>
      salvo.discipulos.some((discipulo) => candidato.id === discipulo.id || candidato.nome === discipulo.nome)
    )) return false;
    return true;
  }

  function aplicarTempo(segundos) {
    const totalCiclosQi = Math.floor(segundos / CONFIG.segundosPorQi);
    for (let cicloAtual = 0; cicloAtual < totalCiclosQi; cicloAtual += 1) avancarCiclo();
  }

  function avancarCiclo() {
    estado.recursos.qi += CONFIG.qiPorCiclo;

    estado.discipulos.forEach((discipulo) => {
      const temVigor = estado.vigorAtivo && estado.vigorAtivo.discipuloId === discipulo.id;
      const bonusVigor = temVigor ? CONFIG.bonusProducaoPilulaVigor : 0;
      const raiz = CONFIG.raizesDiscipulo.find((item) => item.id === discipulo.raiz);
      const raridade = CONFIG.raridadesDiscipulo.find((item) => item.id === discipulo.raridade);
      const bonusRaiz = raiz && raridade && raiz.local === discipulo.tarefa ? raridade.bonus : 0;

      if (discipulo.tarefa === "forno") {
        const velocidade = CONFIG.segundosPorQi * (1 + bonusVigor) * (1 + bonusRaiz);
        discipulo.segundosTrabalhados += velocidade;
        while (discipulo.segundosTrabalhados >= CONFIG.segundosPorPilula) {
          if (estado.recursos.ervas < CONFIG.ervasPorPilula) {
            discipulo.segundosTrabalhados = CONFIG.segundosPorPilula;
            break;
          }
          estado.recursos.ervas -= CONFIG.ervasPorPilula;
          estado.pilulas[estado.receitaForno] += CONFIG.pilulasPorCiclo;
          discipulo.segundosTrabalhados -= CONFIG.segundosPorPilula;
        }
        return;
      }

      discipulo.segundosTrabalhados += CONFIG.segundosPorQi;
      if (discipulo.segundosTrabalhados >= CONFIG.segundosPorProducao) {
        const nivel = discipulo.tarefa === "mina" ? estado.nivelMina : estado.nivelJardim;
        const multiplicador = CONFIG.producaoPorCiclo * (1 + CONFIG.aumentoProducaoPorNivel * nivel) * (1 + bonusVigor) * (1 + bonusRaiz);
        const recurso = discipulo.tarefa === "mina" ? "pedras" : "ervas";
        estado.recursos[recurso] += multiplicador;
        discipulo.segundosTrabalhados -= CONFIG.segundosPorProducao;
      }
    });

    if (estado.vigorAtivo) {
      estado.vigorAtivo.segundosRestantes -= CONFIG.segundosPorQi;
      if (estado.vigorAtivo.segundosRestantes <= 0) estado.vigorAtivo = null;
    }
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
      versaoNuvem = null;
      usuarioNuvemId = null;
      salvar();
      return null;
    }

    versaoNuvem = typeof pacote.versaoNuvem === "string" ? pacote.versaoNuvem : null;
    usuarioNuvemId = typeof pacote.usuarioNuvemId === "string" ? pacote.usuarioNuvemId : null;

    const discipulosCarregados = pacote.estado.discipulos.map((discipulo) => ({
      ...discipulo,
      raiz: pacote.versao < 3 ? sortearRaiz().id : discipulo.raiz,
      raridade: pacote.versao < 3 ? "comum" : discipulo.raridade
    }));

    estado = {
      recursos: { ...pacote.estado.recursos },
      discipulos: discipulosCarregados,
      nivelMina: pacote.estado.nivelMina,
      nivelJardim: pacote.estado.nivelJardim,
      rompimentos: pacote.estado.rompimentos,
      receitaForno: pacote.versao === 1 ? CONFIG.receitaInicialForno : pacote.estado.receitaForno,
      pilulas: pacote.versao === 1 ? { qi: 0, vigor: 0 } : { ...pacote.estado.pilulas },
      vigorAtivo: pacote.versao === 1 ? null : pacote.estado.vigorAtivo,
      candidatosRecrutamento: pacote.versao < 3
        ? sortearCandidatos(discipulosCarregados)
        : pacote.estado.candidatosRecrutamento.map((candidato) => ({ ...candidato }))
    };

    ultimoSalvamento = pacote.salvoEm;
    return calcularRetorno();
  }

  function calcularRetorno() {
    const segundosFora = Math.max(0, Math.floor((Date.now() - ultimoSalvamento) / 1000));
    const segundosCalculados = Math.min(segundosFora, CONFIG.limiteProducaoOfflineSegundos);
    const antes = { ...estado.recursos };
    const pilulasAntes = { ...estado.pilulas };
    aplicarTempo(segundosCalculados);
    const ganhos = {
      pedras: estado.recursos.pedras - antes.pedras,
      ervas: estado.recursos.ervas - antes.ervas,
      qi: estado.recursos.qi - antes.qi,
      pilulasQi: estado.pilulas.qi - pilulasAntes.qi,
      pilulasVigor: estado.pilulas.vigor - pilulasAntes.vigor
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
    if (tarefa !== "mina" && tarefa !== "jardim" && tarefa !== "forno") return;
    if (tarefa === "forno" && estado.discipulos.some((item) => item.tarefa === "forno" && item.id !== id)) return;
    const discipulo = estado.discipulos.find((item) => item.id === id);
    if (discipulo) {
      discipulo.tarefa = tarefa;
      discipulo.segundosTrabalhados = 0;
      salvar();
    }
  }

  function definirReceitaForno(receita) {
    if (receita !== "qi" && receita !== "vigor") return;
    estado.receitaForno = receita;
    estado.discipulos.filter((item) => item.tarefa === "forno").forEach((item) => {
      item.segundosTrabalhados = 0;
    });
    salvar();
  }

  function usarPilula(tipo, discipuloId) {
    if (tipo !== "qi" && tipo !== "vigor") return false;
    if (estado.pilulas[tipo] < CONFIG.pilulasPorCiclo) return false;

    if (tipo === "qi") {
      estado.pilulas.qi -= CONFIG.pilulasPorCiclo;
      estado.recursos.qi += CONFIG.qiPorPilula;
    } else {
      const alvo = estado.discipulos.find((item) => item.id === discipuloId);
      if (!alvo) return false;
      estado.pilulas.vigor -= CONFIG.pilulasPorCiclo;
      estado.vigorAtivo = {
        discipuloId: alvo.id,
        segundosRestantes: CONFIG.duracaoPilulaVigorSegundos
      };
    }
    salvar();
    return true;
  }

  function prepararCandidatos() {
    if (estado.candidatosRecrutamento.length === 0) {
      estado.candidatosRecrutamento = sortearCandidatos(estado.discipulos);
      salvar();
    }
    return estado.candidatosRecrutamento.map((candidato) => ({ ...candidato }));
  }

  function recrutar(candidatoId) {
    const custo = custoRecrutamento();
    const vagas = CONFIG.vagas + estado.rompimentos;
    if (estado.discipulos.length >= vagas || estado.recursos.pedras < custo) return false;
    const candidato = estado.candidatosRecrutamento.find((item) => item.id === candidatoId);
    if (!candidato) return false;

    const raiz = CONFIG.raizesDiscipulo.find((item) => item.id === candidato.raiz);
    const tarefa = raiz.local === "forno" && estado.discipulos.some((item) => item.tarefa === "forno")
      ? "mina"
      : raiz.local;
    estado.recursos.pedras -= custo;
    estado.discipulos.push({
      id: candidato.id,
      nome: candidato.nome,
      tarefa,
      segundosTrabalhados: 0,
      raiz: candidato.raiz,
      raridade: candidato.raridade
    });
    estado.candidatosRecrutamento = [];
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
      candidatosRecrutamento: estado.candidatosRecrutamento.map((candidato) => ({ ...candidato })),
      vagas: CONFIG.vagas + estado.rompimentos,
      nivelMina: estado.nivelMina,
      nivelJardim: estado.nivelJardim,
      receitaForno: estado.receitaForno,
      pilulas: { ...estado.pilulas },
      vigorAtivo: estado.vigorAtivo ? { ...estado.vigorAtivo } : null,
      fornoOcupado: estado.discipulos.some((item) => item.tarefa === "forno"),
      fornoAguardandoErvas: estado.discipulos.some((item) => item.tarefa === "forno" && item.segundosTrabalhados >= CONFIG.segundosPorPilula && estado.recursos.ervas < CONFIG.ervasPorPilula),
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

  function definirVersaoNuvem(userId, savedAt) {
    usuarioNuvemId = typeof userId === "string" ? userId : null;
    versaoNuvem = typeof savedAt === "string" ? savedAt : null;
  }

  function obterVersaoNuvem() {
    return { userId: usuarioNuvemId, savedAt: versaoNuvem };
  }

  return { iniciar, retornar, salvar, reiniciar, definirTarefa, definirReceitaForno, usarPilula, prepararCandidatos, recrutar, melhorar, romperReino, avancarTempo, obterEstado, definirVersaoNuvem, obterVersaoNuvem };
})();
