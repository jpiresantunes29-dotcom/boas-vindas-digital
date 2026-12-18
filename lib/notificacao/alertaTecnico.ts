import "server-only";
import { banco } from "@/lib/equipe/banco";
import { emailDoCriador } from "@/lib/equipe/emailsEquipe";
import { obterUrlSite } from "@/lib/seo/siteUrl";
import { enviarEmail, lerEmails } from "@/lib/notificacao/enviarEmail";
import { emailAlertaTecnico, type MotivoAlerta } from "@/lib/notificacao/resumoEAlerta";

/** Um alerta do mesmo tipo a cada 6 horas, no máximo: o problema não vira uma enxurrada de e-mails. */
const INTERVALO_MS = 6 * 3_600_000;

async function podeAlertar(motivo: MotivoAlerta): Promise<boolean> {
  const chave = `alerta_${motivo}_em`;
  const { data } = await banco().from("configuracoes").select("valor").eq("chave", chave).maybeSingle();
  const ultimo = data?.valor ? Date.parse(data.valor) : 0;
  if (Date.now() - ultimo < INTERVALO_MS) return false;
  const { error } = await banco()
    .from("configuracoes")
    .upsert({ chave, valor: new Date().toISOString() }, { onConflict: "chave" });
  return !error;
}

/** Avisa o criador do sistema por e-mail. Nunca lança. */
export async function alertarCriador(motivo: MotivoAlerta, detalhes: { pendentes: number; erro?: string | null }) {
  try {
    if (!(await podeAlertar(motivo))) return;
    const para = (await emailDoCriador()) ?? lerEmails("NOTIFICACAO_EMAIL_ADMIN")[0];
    if (!para) {
      console.error("[Alerta] Sem e-mail do criador do sistema nem NOTIFICACAO_EMAIL_ADMIN.");
      return;
    }
    const { html, texto } = emailAlertaTecnico(motivo, { ...detalhes, url: `${obterUrlSite()}/equipe` });
    await enviarEmail({
      para,
      assunto: motivo === "fora_do_ar" ? "⚠️ WhatsApp do sistema fora do ar" : "⚠️ Mensagens de WhatsApp não saíram",
      html,
      texto,
    });
  } catch (erro) {
    console.error("[Alerta] Falha ao avisar o criador:", erro);
  }
}
