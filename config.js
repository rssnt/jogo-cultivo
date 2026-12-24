// Números e dados iniciais do jogo ficam reunidos aqui.
const CONFIG = {
  vagas: 3,
  segundosPorProducao: 5,
  segundosPorQi: 1,
  producaoPorCiclo: 1,
  qiPorCiclo: 1,
  custoRecrutamentoInicial: 50,
  aumentoCustoRecrutamento: 1.5,
  custoMelhoriaInicial: 100,
  multiplicadorCustoMelhoria: 1.6,
  aumentoProducaoPorNivel: 0.25,
  custoQiRompimentoInicial: 300,
  custoErvasRompimentoInicial: 30,
  multiplicadorCustoRompimento: 3,
  intervaloSalvamentoSegundos: 5,
  segundosPorHora: 3600,
  segundosPorMinuto: 60,
  milissegundosPorSegundo: 1000,
  limiteProducaoOfflineSegundos: 28800,
  limiteAvisoRetornoSegundos: 60,
  intervaloBolhaQiSegundos: 5,
  duracaoBolhaVisualMs: 1100,
  duracaoCaminhadaMs: 700,
  chaveSalvamento: "vale-da-nuvem-save-v1",
  supabaseUrl: "https://bgbnglbzhkeswytqlvya.supabase.co", // Cole aqui a URL do projeto Supabase.
  supabaseChavePublica: "sb_publishable_lFZzw21XTdzgIZS4U4rSfA_opgPh-72", // Cole aqui a chave sb_publishable pública.
  supabaseTabelaSalvamentos: "cultivation_saves",
  chaveSessaoSupabase: "vale-da-nuvem-supabase-session-v1",
  intervaloSalvamentoNuvemSegundos: 60,
  duracaoSessaoSupabaseSegundos: 3600,
  margemRenovacaoSessaoSupabaseSegundos: 30,
  tamanhoMinimoSenha: 6,
  versaoSalvamento: 3,
  versoesSalvamentoAceitas: [1, 2, 3],
  candidatosPorRecrutamento: 3,
  raridadesDiscipulo: [
    { id: "comum", nome: "Comum", estrelas: "★", peso: 80, bonus: 0.2 },
    { id: "raro", nome: "Raro", estrelas: "★★", peso: 18, bonus: 0.4 },
    { id: "lendario", nome: "Lendário", estrelas: "★★★", peso: 2, bonus: 0.6 }
  ],
  raizesDiscipulo: [
    { id: "terra", nome: "Terra", local: "mina", nomeLocal: "Mina", preposicaoLocal: "na" },
    { id: "madeira", nome: "Madeira", local: "jardim", nomeLocal: "Jardim", preposicaoLocal: "no" },
    { id: "fogo", nome: "Fogo", local: "forno", nomeLocal: "Forno", preposicaoLocal: "no" }
  ],
  nomesCandidatos: [
    "An Rui", "Bai Xue", "Chen Bo", "Duan Li", "Feng Hua", "Guo Lin",
    "Han Wei", "Jin Tao", "Luo Fen", "Mei Lan", "Ning Yu", "Qiao Ren",
    "Su Yan", "Tang Mo", "Wei Jun", "Xia Qing", "Yan Fei", "Zhou Kai"
  ],
  ervasPorPilula: 10,
  segundosPorPilula: 30,
  pilulasPorCiclo: 1,
  qiPorPilula: 50,
  bonusProducaoPilulaVigor: 0.5,
  duracaoPilulaVigorSegundos: 300,
  receitaInicialForno: "qi",
  nomeDiscipuloRecrutado: "Discípulo",
  reinos: ["Refinamento de Qi", "Fundação", "Núcleo Dourado", "Alma Nascente"],
  recursosIniciais: {
    pedras: 0,
    ervas: 0,
    qi: 0
  },
  discipulosIniciais: [
    { id: "lin-mei", nome: "Lin Mei", tarefa: "mina" },
    { id: "shen-yu", nome: "Shen Yu", tarefa: "jardim" }
  ]
};
