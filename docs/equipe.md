# Equipe de visitas e aniversários — guia de uma página

Endereço da equipe: **/equipe**. Cadastro de membros: **/membros**.

## Para ligar pela primeira vez (suporte técnico)

1. No Supabase, em **SQL Editor**, rode `migrations/0004_equipe_visitas_aniversarios.sql`. Pode ser repetida sem estrago.
2. Na Vercel, crie as variáveis `CRON_SECRET` e `CHAVE_PRIMEIRO_ACESSO` (como *Sensitive*) e publique de novo.
3. Abra `/equipe/primeiro-acesso`, digite a chave e crie o primeiro responsável.
4. Em **Aniversários**, confira os textos, toque em **Enviar um teste para o meu celular** e só então **Ligar envio automático**.

Por segurança, saem no máximo 40 parabéns automáticos por dia; se passar disso, os demais ficam na tela para enviar à mão.

O envio começa **desligado**: nada de aniversário sai sozinho antes desse último toque. Já os avisos de visita (marcar, mudar, cancelar e o lembrete da véspera) são enviados assim que houver visitas marcadas.

## No dia a dia

| Quero... | Onde |
|---|---|
| Marcar uma visita | **Início → Marcar visita** (quem, quando, quem vai) |
| Ver o que precisa de atenção | **Início → Precisam de você** |
| Dizer se vou | Abra a visita → **Vou** ou **Não posso ir** |
| Contar como foi | No dia da visita ou depois: abra a visita → **Depois da visita, conte como foi** |
| Pedir para mudar um horário (visitador) | Abra a visita → **Pedir mudança** |
| Colocar alguém na equipe ou dar senha nova | **Pessoas → Quem é da equipe** |
| Convidar os membros a se cadastrar | **Pessoas → Enviar o link de cadastro aos membros** |
| Parar de mandar mensagem a alguém | **Aniversários**, ou **Pessoas → ficha → Mudar ficha** |
| Imprimir a semana | **Agenda → Imprimir a semana** |

## Uma vez por semana

Em **Pessoas → Quem é da equipe**, toque em **Baixar cópia dos dados** e guarde o arquivo em lugar seguro. O arquivo tem dados pessoais: não envie por grupo.

## Quando algo der errado

- **A mensagem não saiu:** a tela de Aniversários mostra a falha, com **Tentar de novo** e **Enviar pelo meu WhatsApp**. Se muitas falharem, veja se o WhatsApp da igreja continua conectado (`docs/whatsapp-evolution.md`).
- **Esqueci a senha:** outro responsável cria uma nova em **Quem é da equipe**. Tenha sempre **dois responsáveis**.
- **Senha bloqueada:** depois de 5 erros, espere 15 minutos.
