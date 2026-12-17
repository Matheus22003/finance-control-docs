# QA2: emissão local e resgate temporário em Production

Este é o contrato de liberação, não uma autorização de execução. Uma versão
que só funciona em `QA` não é elegível. Não mudar `Production`, não usar
apenas `Enabled` e não deixar uma exceção permanente de cadastro ou login.

## Separar emissão de resgate

1. **Fechado por padrão.** O processo Web não pode criar contas de teste.
   Somente o operador local do host pode iniciar a emissão, com autorização
   dedicada, temporária, vinculada à operação, ao alvo QA2 e à origem HTTPS.
   Configuração ausente, vencida, divergente ou reaproveitada deve falhar
   sem escrita ou envio. O início normal não provisiona ninguém.
2. **Emitir uma vez.** Com a trava de concorrência adquirida, o comando local
   cria apenas a identidade dedicada, sem privilégios especiais. Recusar
   colisão com conta existente. Encerrar a permissão de emitir após a operação,
   inclusive em erro; reconciliar efeitos antes de qualquer nova tentativa.
   Envio incerto não autoriza reenvio. Não usar o comando como teste de saúde.
3. **Resgate limitado.** A página pública não provisiona. Somente o clique
   explícito, na origem HTTPS aprovada, pode consumir o convite válido e
   criar a sessão. O segredo vai no fragmento do link, nunca na query. Usar
   verificador não reversível e prazo curto, limitado também pela janela
   operacional. Preservar a transação de confirmação, consumo e sessão.
4. **Fechar e provar.** Após consumo, expiração ou abortamento, retirar a
   permissão de resgate. Confirmar no BFF que não há emissão nem resgate
   possíveis e verificar a autenticação normal. Remover a autorização do
   host; reiniciar não pode reabrir a janela. Não apagar contas ou volumes.

## Verificação externa, sem clique

O [verificador](../scripts/check-qa2-route.mjs) usa Node.js 22 ou posterior.
Exemplos com origem fictícia; informe apenas a origem Web autorizada, nunca
um link recebido por e-mail. A segunda verificação só cabe em janela já aberta.

```sh
node scripts/check-qa2-route.mjs https://web.example.invalid closed
node scripts/check-qa2-route.mjs https://web.example.invalid landing
node scripts/check-qa2-route.mjs https://web.example.invalid closed
```

Cada execução faz um GET de `/api/v1/auth/qa-access?ngsw-bypass=true`, sem
sessão, sem fragmento e sem seguir redirecionamentos. Não executa o script
recebido. `closed` é o padrão: exige 404 não HTML. `landing` exige status 200,
botão de confirmação desabilitado inicialmente, resposta privada e política
de segurança que corresponda ao script após a normalização do navegador.
Qualquer cookie, redirecionamento, erro de leitura ou divergência reprova
a checagem. A saída contém só o resultado e a categoria. Código 0 é PASS
**desta leitura**; qualquer outro código impede avançar.

O BFF pode exigir autenticação mesmo para rotas não registradas. Um 401
não passa em `closed`. Neste caso, `denied` verifica **somente** a recusa
anônima (401 JSON, sem cookie ou redirecionamento). Nem isso nem um 404 da
borda provam desligamento. Não alterar a política de autenticação só para
obter 404. Correlacionar a resposta com o serviço correto e exigir evidência
local do bloqueio das duas rotas, da autorização retirada e da saúde do BFF.
Sem essa comprovação no host, a janela não pode ser declarada fechada. O GET não
prova a passagem da query até o serviço, o comportamento do worker instalado,
a rejeição do POST, o uso único nem o encerramento do processo local.

## Decisão de liberação

- **Antes de aplicar:** associar o mesmo commit a CI geral e PostgreSQL,
  regressões LF/CRLF, execução sintética com `Production` e revisão QA/PQ.
  Testar recusa sem autorização, prazo vencido, duas emissões concorrentes,
  entrega incerta, duas confirmações simultâneas, rollback e fechamento.
  Em navegador com worker anterior e atual, testar o link emitido sem edição
  até o dashboard autenticado, com transporte de e-mail falso. Uma única
  confirmação deve gerar sessão; falha antes do commit não consome o convite.
- **Aplicação:** conferir imagem por digest, plataforma, configuração e digest
  anterior, ausência de migrações ou cargas iniciais pendentes e exclusão de
  atualização concorrente. Limitar a mudança ao BFF. Conferir o proxy real
  sem credencial e sem simular resgate. Se o worker em uso não for compatível,
  não emitir. Atualização Web exige seu próprio CI e revisão.
- **Auditoria:** registrar apenas identificador opaco da operação, horários,
  commit/digest, etapa e resultado. Consumo concluído só após o commit.
  Não registrar e-mail, URL do convite, corpo, cabeçalhos, senha, verificador
  ou cookie. Se algo divergir, fechar a autorização e reverter somente o BFF
  à combinação anterior; isso não desfaz um envio nem uma sessão já criada.
- **Saída:** confirmar fechamento e estado esperado da conta. Executar W06/W07,
  reconciliar os dados de teste, obter revisão Web e só então iniciar Android.
