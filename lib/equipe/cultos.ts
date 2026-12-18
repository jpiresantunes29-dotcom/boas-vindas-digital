import "server-only";
import { IGREJA } from "@/lib/config/igreja";
import { banco, dados, emBlocos } from "@/lib/equipe/banco";
import { hojeNaIgreja, somarDias } from "@/lib/equipe/datas";
import { impedimento } from "@/lib/equipe/mensagensAniversario";
import { listarPessoas } from "@/lib/equipe/pessoas";
import {
  DIAS_DE_VISITANTE,
  momentosDevidos,
  montarConvite,
  montarConviteEmail,
  proximoDiaDoCulto,
  type Culto,
  type MomentoConvite,
} from "@/lib/equipe/textosCultos";
import type { Pessoa } from "@/lib/equipe/tipos";
import { enviarImagemWhatsApp, enviarMensagemWhatsApp } from "@/lib/notificacao/enviarWhatsApp";
import { processarFila } from "@/lib/notificacao/filaWhatsApp";
import { emailValido, enviarEmail, type Anexo } from "@/lib/notificacao/enviarEmail";
import { blocosDoWhatsApp, ENDERECO_MAPA, montarEmail } from "@/lib/notificacao/modeloEmail";

// ---------------------------------------------------------------------------
// Cultos e imagens
// ---------------------------------------------------------------------------

export async function listarCultos(): Promise<Culto[]> {
  const { data, error } = await banco().from("cultos").select("*").order("dia_semana", { ascending: false });
  // Banco sem a migração 0012: sem cultos, nada quebra.
  if (error) return [];
  return data as Culto[];
}

export async function obterCulto(id: string): Promise<Culto | null> {
  return (await listarCultos()).find((c) => c.id === id) ?? null;
}

export type InfoImagem = { id: string; para_dia: string | null; atualizada_em: string };

/** Imagens guardadas de um culto (sem o conteúdo): a padrão e as de dias específicos. */
export async function listarImagens(cultoId: string): Promise<InfoImagem[]> {
  return dados(
    await banco()
      .from("imagens_culto")
      .select("id, para_dia, atualizada_em")
      .eq("culto_id", cultoId)
      .order("para_dia", { nullsFirst: true })
  ) as InfoImagem[];
}

/** A imagem de um dia: a da semana, se alguém anexou; senão, a padrão. */
export async function imagemDoDia(cultoId: string, dia: string): Promise<InfoImagem | null> {
  const imagens = await listarImagens(cultoId);
  return imagens.find((i) => i.para_dia === dia) ?? imagens.find((i) => i.para_dia === null) ?? null;
}

export async function lerImagemCulto(id: string): Promise<string | null> {
  const linha = dados(
    await banco().from("imagens_culto").select("imagem").eq("id", id).maybeSingle()
  ) as { imagem: string } | null;
  return linha?.imagem ?? null;
}

export async function guardarImagemCulto(cultoId: string, paraDia: string | null, base64: string) {
  let apagar = banco().from("imagens_culto").delete().eq("culto_id", cultoId);
  apagar = paraDia ? apagar.eq("para_dia", paraDia) : apagar.is("para_dia", null);
  dados(await apagar);
  dados(await banco().from("imagens_culto").insert({ culto_id: cultoId, para_dia: paraDia, imagem: base64 }));
}

export async function apagarImagemCulto(id: string) {
  dados(await banco().from("imagens_culto").delete().eq("id", id));
}

// ---------------------------------------------------------------------------
// Quem recebe
// ---------------------------------------------------------------------------

/** Membros e visitantes que passaram pela igreja nos últimos 3 meses, que podem receber mensagem. */
export async function destinatarios(culto: Culto, hoje: string): Promise<Pessoa[]> {
  const desde = somarDias(hoje, -DIAS_DE_VISITANTE);
  const [pessoas, recentes] = await Promise.all([
    listarPessoas(),
    banco().from("visitantes").select("celular").gte("created_at", `${desde}T00:00:00-03:00`),
  ]);
  const celularesRecentes = new Set(((recentes.data ?? []) as { celular: string }[]).map((v) => v.celular));
  const vistos = new Set<string>();

  return pessoas.filter((p) => {
    if (impedimento(p) !== null) return false;
    const entra =
      (culto.para_membros && p.tipo === "membro") ||
      (culto.para_visitantes &&
        p.tipo === "visitante" &&
        (p.created_at.slice(0, 10) >= desde || celularesRecentes.has(p.celular)));
    // Mesmo celular em duas fichas: uma mensagem só.
    if (!entra || vistos.has(p.celular)) return false;
    vistos.add(p.celular);
    return true;
  });
}

// ---------------------------------------------------------------------------
// Envio
// ---------------------------------------------------------------------------

/**
 * Coloca o convite de cada pessoa na fila do WhatsApp, que envia com pausa
 * entre uma e outra. A chave (culto, dia, momento) impede envio repetido.
 */
export async function enviarConvites(culto: Culto, dia: string, momento: MomentoConvite) {
  const { data: envio, error } = await banco()
    .from("envios_culto")
    .insert({ culto_id: culto.id, dia, momento })
    .select("id")
    .single();
  if (error) {
    if (error.code === "23505") return 0;
    throw new Error(`Banco de dados: ${error.message}`);
  }

  const pessoas = await destinatarios(culto, dia);
  if (pessoas.length === 0) return 0;
  const imagem = momento === "convite" ? await imagemDoDia(culto.id, dia) : null;

  dados(
    await banco()
      .from("envios_culto_pessoas")
      .insert(pessoas.map((p) => ({ envio_id: envio.id, pessoa_id: p.id })))
  );
  dados(
    await banco()
      .from("fila_whatsapp")
      .insert(
        pessoas.map((p) => ({
          destino: p.celular,
          texto: montarConvite(culto, momento, p.nome),
          origem: `culto:${envio.id}:${p.id}`,
          midia: imagem ? `imagem_culto:${imagem.id}` : null,
          tentativas: 0,
          proxima_em: new Date().toISOString(),
        }))
      )
  );
  if (momento === "convite") {
    await enviarConvitesPorEmail(culto, pessoas, imagem?.id ?? null).catch((erro) =>
      console.error("[E-mail] Convites:", erro)
    );
  }
  return pessoas.length;
}

// ---------------------------------------------------------------------------
// Convite por e-mail (com a mesma imagem do WhatsApp)
// ---------------------------------------------------------------------------

const CID_CONVITE = "convite-culto";

export function montarEmailConvite(culto: Culto, nome: string, imagemBase64: string | null) {
  const { assunto, texto } = montarConviteEmail(culto, nome);
  const anexos: Anexo[] = imagemBase64
    ? [{ filename: "convite.jpg", content: Buffer.from(imagemBase64, "base64"), contentType: "image/jpeg", cid: CID_CONVITE }]
    : [];
  const corpo = montarEmail({
    selo: culto.nome,
    titulo: assunto,
    publico: true,
    blocos: [
      ...(imagemBase64 ? [{ tipo: "imagem" as const, cid: CID_CONVITE, alt: `Convite: ${culto.nome}` }] : []),
      ...blocosDoWhatsApp(texto),
      { tipo: "botoes", botoes: [{ rotulo: "Como chegar", url: ENDERECO_MAPA }] },
    ],
  });
  return { assunto, ...corpo, anexos };
}

export async function enviarConvitePorEmail(
  para: string,
  culto: Culto,
  nome: string,
  imagemBase64: string | null
): Promise<boolean> {
  return enviarEmail({ para, ...montarEmailConvite(culto, nome, imagemBase64) });
}

/** Um e-mail por endereço (famílias às vezes usam o mesmo), com uma pausa curta entre eles. */
async function enviarConvitesPorEmail(culto: Culto, pessoas: Pessoa[], imagemId: string | null) {
  const imagem = imagemId ? await lerImagemCulto(imagemId) : null;
  const vistos = new Set<string>();
  let enviados = 0;
  for (const p of pessoas) {
    const email = p.email?.trim().toLowerCase();
    if (!emailValido(email) || vistos.has(email)) continue;
    vistos.add(email);
    if (await enviarConvitePorEmail(email, culto, p.nome, imagem)) enviados++;
    await new Promise((ok) => setTimeout(ok, 800));
  }
  if (enviados > 0) console.info(`[E-mail] Convite do ${culto.nome}: ${enviados} e-mail(s).`);
}

/** Hora do dia em minutos e o dia da semana, no fuso da igreja. */
function agoraNaIgreja(agora: Date) {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: IGREJA.fusoHorario,
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hour12: false,
  }).formatToParts(agora);
  const valor = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? "0";
  const dias = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return {
    minutos: (Number(valor("hour")) % 24) * 60 + Number(valor("minute")),
    diaDaSemana: dias.indexOf(valor("weekday")),
  };
}

/** Chamado pelo agendador a cada 15 minutos. */
export async function cuidarDosConvites(agora = new Date()) {
  const hoje = hojeNaIgreja(agora);
  const { minutos, diaDaSemana } = agoraNaIgreja(agora);
  let colocados = 0;
  for (const culto of await listarCultos()) {
    for (const momento of momentosDevidos(culto, diaDaSemana, minutos)) {
      colocados += await enviarConvites(culto, hoje, momento);
    }
  }
  // Imagem de um dia que já passou não serve mais.
  dados(await banco().from("imagens_culto").delete().lt("para_dia", hoje));
  if (colocados > 0) await processarFila();
  return colocados;
}

/** O convite por e-mail, para quem está configurando conferir como chega. */
export async function enviarTesteDoCultoPorEmail(culto: Culto, para: string, nome: string) {
  const dia = proximoDiaDoCulto(culto, hojeNaIgreja());
  const imagem = await imagemDoDia(culto.id, dia);
  return enviarConvitePorEmail(para, culto, nome, imagem ? await lerImagemCulto(imagem.id) : null);
}

/** Convite e lembrete na hora, para quem está configurando conferir como chegam. */
export async function enviarTesteDoCulto(culto: Culto, celular: string, nome: string) {
  const dia = proximoDiaDoCulto(culto, hojeNaIgreja());
  const imagem = await imagemDoDia(culto.id, dia);
  const base64 = imagem ? await lerImagemCulto(imagem.id) : null;
  const convite = montarConvite(culto, "convite", nome);
  const primeiro = base64
    ? await enviarImagemWhatsApp(celular, base64, convite)
    : await enviarMensagemWhatsApp(celular, convite);
  if (!primeiro.sucesso) return primeiro;
  await new Promise((ok) => setTimeout(ok, 3_000));
  return enviarMensagemWhatsApp(celular, montarConvite(culto, "lembrete", nome));
}

// ---------------------------------------------------------------------------
// Resumo dos últimos envios
// ---------------------------------------------------------------------------

export type ResumoEnvio = {
  id: string;
  dia: string;
  momento: MomentoConvite;
  enviadas: number;
  esperando: number;
  falharam: string[];
};

export async function ultimosEnvios(cultoId: string): Promise<ResumoEnvio[]> {
  const envios = dados(
    await banco()
      .from("envios_culto")
      .select("id, dia, momento")
      .eq("culto_id", cultoId)
      .order("dia", { ascending: false })
      .order("momento")
      .limit(4)
  ) as { id: string; dia: string; momento: MomentoConvite }[];
  if (envios.length === 0) return [];

  const itens = await emBlocos(
    envios.map((e) => e.id),
    async (bloco) =>
      dados(
        await banco().from("envios_culto_pessoas").select("envio_id, pessoa_id, situacao").in("envio_id", bloco)
      ) as { envio_id: string; pessoa_id: string; situacao: "na_fila" | "enviada" | "falhou" }[]
  );
  const falhas = itens.filter((i) => i.situacao === "falhou");
  const nomes = new Map(
    (
      await emBlocos(
        [...new Set(falhas.map((f) => f.pessoa_id))],
        async (bloco) => dados(await banco().from("pessoas").select("id, nome").in("id", bloco)) as { id: string; nome: string }[]
      )
    ).map((p) => [p.id, p.nome])
  );

  return envios.map((e) => {
    const deste = itens.filter((i) => i.envio_id === e.id);
    return {
      ...e,
      enviadas: deste.filter((i) => i.situacao === "enviada").length,
      esperando: deste.filter((i) => i.situacao === "na_fila").length,
      falharam: deste.filter((i) => i.situacao === "falhou").map((i) => nomes.get(i.pessoa_id) ?? "Ficha removida"),
    };
  });
}
