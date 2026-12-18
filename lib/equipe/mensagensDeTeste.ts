import "server-only";
import { comLink, textoDoAviso, TEXTOS_RESPONSAVEIS, textoRespostaDoPedido } from "@/lib/equipe/avisos";
import { listarCultos } from "@/lib/equipe/cultos";
import { montarConvite } from "@/lib/equipe/textosCultos";
import {
  TEXTOS_PEDIDOS_RESPONSAVEIS,
  textoCasalFicou,
  textoDiaMarcado,
  textoJaTemCasal,
  textoLembreteMarcarDia,
  textoLembretePedido,
  textoNovoPedido,
} from "@/lib/equipe/textosPedidos";
import { obterUrlSite } from "@/lib/seo/siteUrl";
import { lerConfiguracoes } from "@/lib/equipe/aniversarios";
import { hojeNaIgreja, somarDias } from "@/lib/equipe/datas";
import { montarParabens } from "@/lib/equipe/mensagensAniversario";
import type { VisitaCompleta } from "@/lib/equipe/tipos";
import {
  montarMensagemMembro,
  montarMensagemResponsavel,
  montarMensagemResponsavelMembro,
  montarMensagemVisitante,
} from "@/lib/notificacao/enviarWhatsApp";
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

const MEMBRO_EXEMPLO = {
  nome: "Maria Exemplo da Silva",
  celular: "41999990000",
  data_nascimento: "1960-05-20",
  sexo: "feminino" as const,
  cep: "81000000",
  endereco: "Rua Exemplo",
  numero: "100",
  complemento: "Casa 2",
  bairro: "Centro",
  cidade: "Curitiba",
  email: "maria@exemplo.com",
  estado_civil: "casado" as const,
  tipo_moradia: "casa" as const,
  como_conheceu: "convite" as const,
  convidado_por: "Ana Exemplo — (41) 99999-1111",
  quer_visita: true,
  pedido_oracao: "Pela saúde da minha família.",
};

function visitaExemplo(eu: { id: string; nome: string }): VisitaCompleta {
  const pessoa = {
    id: "exemplo",
    nome: "Maria Exemplo da Silva",
    tipo: "visitante",
    celular: "41999990000",
    data_nascimento: "1960-05-20",
    pedido_oracao: "Pela saúde da família.",
  } as VisitaCompleta["pessoa"];
  return {
    id: "exemplo",
    pessoa_id: pessoa.id,
    data: somarDias(hojeNaIgreja(), 1),
    hora: "19:30:00",
    endereco: "Rua Exemplo, 100, Centro, Curitiba",
    observacao: "Prefere visitas à tarde.",
    situacao: "marcada",
    lembrete_enviado_em: null,
    created_at: new Date().toISOString(),
    pessoa,
    casal: null,
    equipe: [
      { equipe_id: eu.id, nome: eu.nome, celular: "", resposta: "pendente", foto_em: null },
      { equipe_id: "colega", nome: "Irmão Exemplo", celular: "", resposta: "vou", foto_em: null },
    ],
  };
}

export async function montarMensagensDeTeste(eu: { id: string; nome: string }) {
  const visita = visitaExemplo(eu);
  const semDia = { ...visita, data: null, hora: null, situacao: "aguardando" as const };
  const caminho = `/equipe/visitas/${visita.id}`;
  const link = `${obterUrlSite()}/visita/exemplo`;
  const hoje = hojeNaIgreja();
  const [{ textos }, cultos] = await Promise.all([lerConfiguracoes(), listarCultos()]);

  return [
    { titulo: "Confirmação para o visitante (formulário)", texto: montarMensagemVisitante(VISITANTE_EXEMPLO.nome) },
    { titulo: "Ficha do novo visitante para a igreja", texto: montarMensagemResponsavel(VISITANTE_EXEMPLO, false) },
    { titulo: "Ficha de visitante que voltou", texto: montarMensagemResponsavel(VISITANTE_EXEMPLO, true) },
    { titulo: "Confirmação para o membro (formulário)", texto: montarMensagemMembro(MEMBRO_EXEMPLO.nome) },
    { titulo: "Ficha do novo membro para a igreja", texto: montarMensagemResponsavelMembro(MEMBRO_EXEMPLO, "nova") },
    { titulo: "Visitante que virou membro (para a igreja)", texto: montarMensagemResponsavelMembro(MEMBRO_EXEMPLO, "visitante") },
    { titulo: "Novo pedido de visita (para os casais)", texto: textoNovoPedido(semDia, eu.nome, link, hoje) },
    { titulo: "Pedido sem casal há 2 dias (para os casais)", texto: textoLembretePedido(semDia, eu.nome, link) },
    { titulo: "Visita já tem casal (para os outros casais)", texto: textoJaTemCasal(semDia, eu.nome) },
    { titulo: "Vocês ficaram com a visita (para o casal)", texto: textoCasalFicou(semDia, eu.nome, link, hoje) },
    { titulo: "Responsável escolheu o casal (para o casal)", texto: textoCasalFicou(semDia, eu.nome, link, hoje, true) },
    { titulo: "Falta marcar o dia, 5 dias depois (para o casal)", texto: textoLembreteMarcarDia(semDia, eu.nome, link) },
    { titulo: "Dia marcado (para o casal)", texto: textoDiaMarcado(visita, eu.nome, link) },
    { titulo: "Lembrete na véspera (para o casal)", texto: textoDoAviso("lembrete", visita, visita.equipe[0], link) },
    { titulo: "Visita mudou (para o casal)", texto: textoDoAviso("mudou", visita, visita.equipe[0], link) },
    { titulo: "Visita cancelada (para o casal)", texto: textoDoAviso("cancelada", visita, visita.equipe[0]) },
    {
      titulo: "Pedido há 3 dias sem casal (para responsáveis)",
      texto: comLink(TEXTOS_PEDIDOS_RESPONSAVEIS.semCasal(semDia), caminho, eu.nome),
    },
    {
      titulo: "Casal desistiu (para responsáveis)",
      texto: comLink(TEXTOS_PEDIDOS_RESPONSAVEIS.desistiu("João & Ana", semDia), caminho, eu.nome),
    },
    {
      titulo: "Visita precisa de outro dia (para responsáveis)",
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
    ...cultos.flatMap((culto) => [
      { titulo: `Convite: ${culto.nome} (a imagem vai junto)`, texto: montarConvite(culto, "convite", eu.nome) },
      { titulo: `Lembrete: ${culto.nome}, ${culto.horas_antes}h antes`, texto: montarConvite(culto, "lembrete", eu.nome) },
    ]),
  ];
}
