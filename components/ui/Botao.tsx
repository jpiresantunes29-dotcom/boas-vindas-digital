import type { ButtonHTMLAttributes } from "react";
import { classeBotao, type VarianteBotao } from "@/components/ui/estilos";

type BotaoProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variante?: VarianteBotao;
};

export function Botao({ variante = "primario", className, ...props }: BotaoProps) {
  return <button className={`${classeBotao(variante)} ${className ?? ""}`} {...props} />;
}
