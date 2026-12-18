import type { Metadata } from "next";
import Link from "next/link";
import { BotaoImprimir } from "@/components/equipe/BotaoImprimir";
import { CartaoVisita, Secao, Titulo, Vazio } from "@/components/equipe/layout";
import { classeBotao } from "@/components/ui/estilos";
import { hojeNaIgreja, somarDias } from "@/lib/equipe/datas";
import { exigirUsuario } from "@/lib/equipe/sessao";
import { temDia } from "@/lib/equipe/tipos";
import { listarVisitas } from "@/lib/equipe/visitas";

export const metadata: Metadata = { title: "Agenda" };

export default async function PaginaAgenda() {
  const usuario = await exigirUsuario();
  const hoje = hojeNaIgreja();
  const fimDaSemana = somarDias(hoje, 6);
  const visitas = (
    await listarVisitas({ de: hoje, situacoes: ["marcada", "confirmada", "realizada"] })
  ).filter(temDia);

  const grupos = [
    { titulo: "Hoje", visitas: visitas.filter((v) => v.data === hoje) },
    { titulo: "Esta semana", visitas: visitas.filter((v) => v.data > hoje && v.data <= fimDaSemana) },
    // Na impressão sai só a semana, para caber numa folha.
    { titulo: "Próximas", visitas: visitas.filter((v) => v.data > fimDaSemana), soNaTela: true },
  ];

  return (
    <>
      <Titulo>Agenda</Titulo>
      {usuario.papel === "responsavel" && (
        <Link href="/equipe/visitas/nova" className={`${classeBotao()} nao-imprimir`}>
          Pedir visita
        </Link>
      )}
      <BotaoImprimir />
      {visitas.length === 0 && <Vazio>Nenhuma visita marcada.</Vazio>}
      {grupos
        .filter((g) => g.visitas.length > 0)
        .map((g) => (
          <div key={g.titulo} className={g.soNaTela ? "nao-imprimir" : undefined}>
            <Secao titulo={g.titulo}>
              {g.visitas.map((v) => (
                <CartaoVisita key={v.id} visita={v} hoje={hoje} />
              ))}
            </Secao>
          </div>
        ))}
    </>
  );
}
