import "server-only";
import { comLink, eventoDaVisita, textoDoAviso, TEXTOS_RESPONSAVEIS, textoRespostaDoPedido } from "@/lib/equipe/avisos";
import { imagemDoDia, lerImagemCulto, listarCultos, montarEmailConvite } from "@/lib/equipe/cultos";
import { montarEmailParabens } from "@/lib/equipe/aniversarios";
import { proximoDiaDoCulto } from "@/lib/equipe/textosCultos";
import type { Anexo } from "@/lib/notificacao/enviarEmail";
import {
  dadosBoasVindas,
  emailFichaMembro,
  emailFichaVisitante,
  montarAvisoEquipe,
  type AvisoEquipe,
} from "@/lib/notificacao/emailsDoSistema";
import { montarEmail } from "@/lib/notificacao/modeloEmail";
import { emailAlertaTecnico, emailResumoSemanal } from "@/lib/notificacao/resumoEAlerta";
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

// ---------------------------------------------------------------------------
// Um exemplo de cada e-mail automático
// ---------------------------------------------------------------------------

export type EmailDeTeste = { assunto: string; html: string; texto: string; anexos?: Anexo[] };

export async function montarEmailsDeTeste(eu: { id: string; nome: string }): Promise<EmailDeTeste[]> {
  const visita = visitaExemplo(eu);
  const semDia = { ...visita, data: null, hora: null, situacao: "aguardando" as const };
  const link = `${obterUrlSite()}/visita/exemplo`;
  const hoje = hojeNaIgreja();
  const evento = eventoDaVisita(visita, link)!;
  const [{ textos, email }, cultos] = await Promise.all([lerConfiguracoes(), listarCultos()]);

  const boasVindas = (tipo: "visitante" | "membro") => {
    const { assunto, email: dados } = dadosBoasVindas(VISITANTE_EXEMPLO.nome, tipo);
    return { assunto, ...montarEmail(dados) };
  };
  const aviso = (a: AvisoEquipe) => ({ assunto: a.assunto, ...montarAvisoEquipe(a) });

  const convites = await Promise.all(
    cultos.map(async (culto) => {
      const imagem = await imagemDoDia(culto.id, proximoDiaDoCulto(culto, hoje));
      return montarEmailConvite(culto, eu.nome, imagem ? await lerImagemCulto(imagem.id) : null);
    })
  );

  return [
    boasVindas("visitante"),
    boasVindas("membro"),
    { assunto: `Novo visitante: ${VISITANTE_EXEMPLO.nome}`, ...emailFichaVisitante(VISITANTE_EXEMPLO, false) },
    { assunto: `Novo membro cadastrado: ${MEMBRO_EXEMPLO.nome}`, ...emailFichaMembro(MEMBRO_EXEMPLO, "visitante") },
    aviso({
      assunto: `Pedido de visita: ${visita.pessoa.nome}`,
      selo: "Pedido de visita",
      titulo: "Vocês podem visitar Maria?",
      mensagem: textoNovoPedido(semDia, eu.nome, link, hoje),
    }),
    aviso({
      assunto: `A visita a ${visita.pessoa.nome} ficou com vocês`,
      selo: "Visita",
      titulo: "A visita ficou com vocês",
      mensagem: textoCasalFicou(semDia, eu.nome, link, hoje),
    }),
    aviso({
      assunto: `Visita a ${visita.pessoa.nome} marcada`,
      selo: "Visita marcada",
      titulo: "Visita a Maria marcada",
      mensagem: textoDiaMarcado(visita, eu.nome, link),
      agenda: { evento },
    }),
    aviso({
      assunto: `A visita a ${visita.pessoa.nome} mudou`,
      selo: "Visita alterada",
      titulo: "A visita mudou",
      mensagem: textoDoAviso("mudou", visita, visita.equipe[0], link),
      agenda: { evento },
    }),
    aviso({
      assunto: `Visita a ${visita.pessoa.nome} cancelada`,
      selo: "Visita cancelada",
      titulo: "A visita foi cancelada",
      mensagem: textoDoAviso("cancelada", visita, visita.equipe[0]),
      agenda: { evento, cancelada: true },
    }),
    montarEmailParabens({ nome: "Maria Exemplo", tipo: "visitante" }, textos, email),
    montarEmailParabens({ nome: "Maria Exemplo", tipo: "membro" }, textos, email),
    ...convites,
    {
      assunto: "Resumo da semana",
      ...emailResumoSemanal({
        hoje,
        urlSistema: `${obterUrlSite()}/equipe`,
        visitantesNovos: ["Maria Exemplo da Silva", "João Exemplo"],
        visitantesQueVoltaram: 1,
        membrosNovos: ["Ana Exemplo"],
        visitasFeitas: ["Família Exemplo"],
        proximasVisitas: [{ nome: "Maria Exemplo da Silva", data: somarDias(hoje, 2), hora: "19:30:00" }],
        esperandoCasal: ["Pedro Exemplo"],
        aniversariantes: [{ nome: "Carlos Exemplo", dia: somarDias(hoje, 3) }],
        mensagensQueFalharam: 0,
      }),
    },
    { assunto: "⚠️ WhatsApp do sistema fora do ar", ...emailAlertaTecnico("fora_do_ar", { pendentes: 3, url: `${obterUrlSite()}/equipe` }) },
  ];
}
