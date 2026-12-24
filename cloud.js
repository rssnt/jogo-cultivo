// Acesso simples à autenticação e à tabela do Supabase, sem biblioteca externa.
const CloudSave = (() => {
  function configurado() {
    return Boolean(CONFIG.supabaseUrl.trim() && CONFIG.supabaseChavePublica.trim());
  }

  function lerSessao() {
    try {
      const texto = localStorage.getItem(CONFIG.chaveSessaoSupabase);
      return texto ? JSON.parse(texto) : null;
    } catch (erro) {
      return null;
    }
  }

  let sessao = lerSessao();
  let filaDeEnvios = Promise.resolve();

  function guardarSessao(novaSessao) {
    sessao = novaSessao;
    try {
      if (sessao) localStorage.setItem(CONFIG.chaveSessaoSupabase, JSON.stringify(sessao));
      else localStorage.removeItem(CONFIG.chaveSessaoSupabase);
    } catch (erro) {
      // Se o navegador bloquear o armazenamento, a conta ainda funciona nesta aba.
    }
  }

  function prepararSessao(resposta) {
    if (!resposta || !resposta.access_token || !resposta.user) return null;
    const duracao = Number(resposta.expires_in) || CONFIG.duracaoSessaoSupabaseSegundos;
    return {
      access_token: resposta.access_token,
      refresh_token: resposta.refresh_token || sessao?.refresh_token || "",
      expires_at: resposta.expires_at || Math.floor(Date.now() / CONFIG.milissegundosPorSegundo) + duracao,
      user: resposta.user
    };
  }

  async function lerResposta(resposta) {
    const texto = await resposta.text();
    let dados = null;
    try {
      dados = texto ? JSON.parse(texto) : null;
    } catch (erro) {
      dados = null;
    }
    if (!resposta.ok) {
      const mensagem = dados?.msg || dados?.message || dados?.error_description || dados?.error || `Erro HTTP ${resposta.status}`;
      throw new Error(mensagem);
    }
    return dados;
  }

  async function atualizarSessao() {
    if (!configurado() || !sessao?.refresh_token) throw new Error("A sessão expirou. Entre novamente.");
    const resposta = await fetch(`${CONFIG.supabaseUrl.replace(/\/$/, "")}/auth/v1/token?grant_type=refresh_token`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: CONFIG.supabaseChavePublica },
      body: JSON.stringify({ refresh_token: sessao.refresh_token })
    });
    const dados = await lerResposta(resposta);
    const novaSessao = prepararSessao(dados);
    if (!novaSessao) throw new Error("Não foi possível renovar a sessão.");
    guardarSessao(novaSessao);
    return novaSessao;
  }

  async function pedir(url, opcoes = {}, tentarRenovar = true) {
    if (!configurado()) throw new Error("Preencha a URL e a chave pública do Supabase em config.js.");
    if (sessao?.refresh_token && sessao.expires_at && sessao.expires_at <= Math.floor(Date.now() / CONFIG.milissegundosPorSegundo) + CONFIG.margemRenovacaoSessaoSupabaseSegundos) {
      await atualizarSessao();
    }

    const token = sessao?.access_token || CONFIG.supabaseChavePublica;
    const resposta = await fetch(`${CONFIG.supabaseUrl.replace(/\/$/, "")}${url}`, {
      ...opcoes,
      headers: {
        apikey: CONFIG.supabaseChavePublica,
        Authorization: `Bearer ${token}`,
        ...(opcoes.headers || {})
      }
    });
    if (resposta.status === 401 && tentarRenovar && sessao?.refresh_token) {
      await atualizarSessao();
      return pedir(url, opcoes, false);
    }
    return lerResposta(resposta);
  }

  async function entrar(email, senha) {
    const dados = await pedir("/auth/v1/token?grant_type=password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password: senha })
    }, false);
    const novaSessao = prepararSessao(dados);
    if (!novaSessao) throw new Error("A resposta de login não trouxe uma sessão.");
    guardarSessao(novaSessao);
    return novaSessao.user;
  }

  async function criarConta(email, senha) {
    const dados = await pedir("/auth/v1/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password: senha })
    }, false);
    const novaSessao = prepararSessao(dados);
    if (novaSessao) guardarSessao(novaSessao);
    return { user: dados?.user || dados, precisaConfirmarEmail: !novaSessao };
  }

  async function sair() {
    try {
      if (sessao?.access_token && configurado()) {
        await pedir("/auth/v1/logout", { method: "POST" });
      }
    } finally {
      guardarSessao(null);
    }
  }

  function usuario() {
    return sessao?.user || null;
  }

  function logado() {
    return Boolean(sessao?.access_token && sessao?.user?.id);
  }

  function jsonCanonico(valor) {
    if (Array.isArray(valor)) return valor.map(jsonCanonico);
    if (valor && typeof valor === "object") {
      return Object.keys(valor).sort().reduce((resultado, chave) => {
        resultado[chave] = jsonCanonico(valor[chave]);
        return resultado;
      }, {});
    }
    return valor;
  }

  async function obterSave() {
    if (!logado()) throw new Error("Entre na conta antes de buscar o save.");
    const filtro = encodeURIComponent(`eq.${sessao.user.id}`);
    const dados = await pedir(`/rest/v1/${CONFIG.supabaseTabelaSalvamentos}?select=save_data,saved_at&user_id=${filtro}&limit=1`);
    return Array.isArray(dados) ? dados[0] || null : null;
  }

  async function gravarSave(pacote, versaoEsperada) {
    if (!logado()) throw new Error("Entre na conta antes de salvar na nuvem.");
    const { versaoNuvem, usuarioNuvemId, ...dadosDoJogo } = pacote;
    const resposta = await fetch(`${CONFIG.supabaseUrl.replace(/\/$/, "")}/rest/v1/rpc/save_cultivation_save`, {
      method: "POST",
      headers: {
        apikey: CONFIG.supabaseChavePublica,
        Authorization: `Bearer ${sessao.access_token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ p_save_data: dadosDoJogo, p_expected_saved_at: versaoEsperada || null }),
      keepalive: true
    });
    if (resposta.status === 401 && sessao.refresh_token) {
      await atualizarSessao();
      return gravarSave(pacote, versaoEsperada);
    }
    const dados = await lerResposta(resposta);
    if (!dados?.saved_at) {
      const erro = new Error("Outro aparelho salvou depois da última leitura. Seu save local não foi enviado.");
      erro.code = "SAVE_VERSION_CONFLICT";
      throw erro;
    }
    // Usa exatamente o texto devolvido pelo GET do banco como próxima versão-base.
    const registroAtual = await obterSave();
    if (!registroAtual?.save_data || JSON.stringify(jsonCanonico(registroAtual.save_data)) !== JSON.stringify(jsonCanonico(dadosDoJogo))) {
      const erro = new Error("Outro aparelho mudou o save durante a confirmação. Seu save local não foi enviado.");
      erro.code = "SAVE_VERSION_CONFLICT";
      throw erro;
    }
    return registroAtual;
  }

  function lerSaveLocal() {
    try {
      const texto = localStorage.getItem(CONFIG.chaveSalvamento);
      return texto ? JSON.parse(texto) : null;
    } catch (erro) {
      return null;
    }
  }

  function sincronizarSaveLocal(obterVersaoEsperada) {
    const envio = filaDeEnvios.catch(() => {}).then(async () => {
      const pacote = lerSaveLocal();
      if (!pacote) throw new Error("Não encontrei o save local para enviar.");
      const versaoEsperada = typeof obterVersaoEsperada === "function" ? obterVersaoEsperada() : obterVersaoEsperada;
      const registro = await gravarSave(pacote, versaoEsperada);
      return { pacote, registro };
    });
    filaDeEnvios = envio;
    return envio;
  }

  return {
    configurado,
    usuario,
    logado,
    entrar,
    criarConta,
    sair,
    obterSave,
    gravarSave,
    lerSaveLocal,
    sincronizarSaveLocal
  };
})();
