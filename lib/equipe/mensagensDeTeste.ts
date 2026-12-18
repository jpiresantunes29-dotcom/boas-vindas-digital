import "server-only";
import { comLink, textoDoAviso, TEXTOS_RESPONSAVEIS, textoRespostaDoPedido } from "@/lib/equipe/avisos";
import { lerConfiguracoes } from "@/lib/equipe/aniversarios";
import { hojeNaIgreja, somarDias } from "@/lib/equipe/datas";
import { montarParabens } from "@/lib/equipe/mensagensAniversario";
import type { VisitaCompleta } from "@/lib/equipe/tipos";
import { montarMensagemResponsavel, montarMensagemVisitante } from "@/lib/notificacao/enviarWhatsApp";
import { visitanteSchema } from "@/lib/validacao/visitanteSchema";

// ---------------------------------------------------------------------------
// Um exemplo de cada mensagem automática, com dados de mentira
// ---------------------------------------------------------------------------

const VISITANTE_EXEMPLO = visitanteSchema.parse({
  nome: "Maria Exemplo da Silva",
  celular: "(41) 99999-0000",
  email: "maria.exemplo@email.com",
  sexo: "feminino",
  estadoCivil: "casado",
  dataNascimento: "1960-05-20",
  cep: "81000-000",
  endereco: "Rua Exemplo",
  numero: "100",
  complemento: "Casa 2",
  tipoMoradia: "casa",
  bairro: "Centro",
  cidade: "Curitiba",
  comoConheceu: "convite",
  convidadoPor: "Irmã Ana",
  outraIgreja: "",
  desejaSeUnir: true,
  desejaReceberVisita: true,
  pedidoOracao: "Pela saúde da família.",
  aceitaPrivacidade: true,
  empresa: "",
});

function visitaExemplo(eu: { id: string; nome: string }): VisitaCompleta {
  const pessoa = { id: "exemplo", nome: "Maria Exemplo da Silva", tipo: "visitante" } as VisitaCompleta["pessoa"];
  return {
    id: "exemplo",
    pessoa_id: pessoa.id,
    data: somarDias(hojeNaIgreja(), 1),
    hora: "19:30:00",
    endereco: "Rua Exemplo, 100, Centro, Curitiba",
    observacao: null,
    situacao: "marcada",
    lembrete_enviado_em: null,
    created_at: new Date().toISOString(),
    pessoa,
    equipe: [
      { equipe_id: eu.id, nome: eu.nome, celular: "", resposta: "pendente", foto_em: null },
      { equipe_id: "colega", nome: "Irmão Exemplo", celular: "", resposta: "vou", foto_em: null },
    ],
  };
}

export async function montarMensagensDeTeste(eu: { id: string; nome: string }) {
  const visita = visitaExemplo(eu);
  const caminho = `/equipe/visitas/${visita.id}`;
  const { textos } = await lerConfiguracoes();

  return [
    { titulo: "Confirmação para o visitante (formulário)", texto: montarMensagemVisitante(VISITANTE_EXEMPLO.nome) },
    { titulo: "Ficha do novo visitante para a igreja", texto: montarMensagemResponsavel(VISITANTE_EXEMPLO, false) },
    { titulo: "Ficha de visitante que voltou", texto: montarMensagemResponsavel(VISITANTE_EXEMPLO, true) },
    { titulo: "Visita marcada (para quem vai)", texto: textoDoAviso("marcada", visita, visita.equipe[0]) },
    { titulo: "Visita mudou (para quem vai)", texto: textoDoAviso("mudou", visita, visita.equipe[0]) },
    { titulo: "Lembrete na véspera (para quem vai)", texto: textoDoAviso("lembrete", visita, visita.equipe[0]) },
    { titulo: "Tirado da visita", texto: textoDoAviso("retirado", visita, visita.equipe[0]) },
    { titulo: "Visita cancelada (para quem vai)", texto: textoDoAviso("cancelada", visita, visita.equipe[0]) },
    {
      titulo: "Visitador marcou visita (para responsáveis)",
      texto: comLink(TEXTOS_RESPONSAVEIS.visitadorMarcou("Irmão Exemplo", visita), caminho, eu.nome),
    },
    {
      titulo: "Alguém não pode ir (para responsáveis)",
      texto: comLink(TEXTOS_RESPONSAVEIS.naoPodeIr("Irmão Exemplo", visita), caminho, eu.nome),
    },
    {
      titulo: "Visita para remarcar (para responsáveis)",
      texto: comLink(TEXTOS_RESPONSAVEIS.remarcar(visita), caminho, eu.nome),
    },
    {
      titulo: "Pedido de mudança (para responsáveis)",
      texto: comLink(TEXTOS_RESPONSAVEIS.pedidoDeMudanca("Irmão Exemplo", visita, "Posso só depois das 20h."), caminho, eu.nome),
    },
    { titulo: "Pedido aprovado (para quem pediu)", texto: textoRespostaDoPedido("aprovado", visita, eu.nome) },
    { titulo: "Pedido recusado (para quem pediu)", texto: textoRespostaDoPedido("recusado", visita, eu.nome) },
    { titulo: "Aniversário de visitante", texto: montarParabens(textos, { nome: "Maria Exemplo", tipo: "visitante" }) },
    { titulo: "Aniversário de membro", texto: montarParabens(textos, { nome: "Maria Exemplo", tipo: "membro" }) },
  ];
}
