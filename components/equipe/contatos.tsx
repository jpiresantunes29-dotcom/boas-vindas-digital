import { classeBotao } from "@/components/ui/estilos";
import { linkWhatsApp } from "@/lib/config/igreja";

// Botões de falar com a pessoa e abrir o endereço no mapa.

export function Contatos({ celular, nome }: { celular: string; nome: string }) {
  if (!celular) return null;
  return (
    <div className="acoes flex flex-col gap-3 sm:flex-row">
      <a
        href={linkWhatsApp(`55${celular}`)}
        target="_blank"
        rel="noopener noreferrer"
        className={`${classeBotao("secundario")} flex-1`}
      >
        WhatsApp de {nome}
      </a>
      <a href={`tel:+55${celular}`} className={`${classeBotao("secundario")} flex-1`}>
        Ligar para {nome}
      </a>
    </div>
  );
}

export function LinkMapa({ endereco }: { endereco: string }) {
  if (!endereco) return null;
  return (
    <a
      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(endereco)}`}
      target="_blank"
      rel="noopener noreferrer"
      className={`${classeBotao("secundario")} nao-imprimir`}
    >
      Abrir no mapa
    </a>
  );
}
