# Estudo: funcionar offline

Conclusão curta: **é viável**, mas por fases. O ganho grande e barato é o operador conseguir abrir a app, ver o catálogo/clientes e **registar pedidos e pagamentos sem internet**, sincronizando depois. Tudo o resto (relatórios, plataforma, subscrições, faturas da subscrição) pode continuar a exigir ligação.

## Ponto de partida (o que existe hoje)

| Área | Estado |
|---|---|
| Frontend | Vite + React 19 + TanStack Query + axios. **Sem service worker / PWA.** Token JWT (7 dias) em `localStorage`. |
| Impressão de talão/fatura | Já é feita **no cliente** (HTML → `print()`), por isso funciona offline sem mudanças. |
| Criação de pedido (`orders.service.ts`) | Só online. Numa transação: procura/cria cliente por telefone, **incrementa `laundry.order_seq`** (→ `PED-<n>`), insere pedido, linhas, evento e pagamento. |
| Fatura de pedido | Numeração sequencial **por lavandaria e ano** (`invoice_seq`/`invoice_year`), atribuída no servidor. |
| Subscrição | Verificada no servidor em cada escrita (`402 SUBSCRIPTION_EXPIRED`). O estado vem na sessão (`expiresAt`, `canWrite`). |
| Histórico | `order_events` (log) e `order_payments` (só acrescenta, anula com `voided_at`) — boa base para sincronizar sem conflitos. |

## Níveis possíveis

1. **App abre offline (PWA shell)** — `vite-plugin-pwa`, cache dos assets, aviso "sem ligação". ~1–2 dias. Sem risco.
2. **Leitura offline** — persistir a cache do TanStack Query em IndexedDB (`persistQueryClient`): catálogo de serviços, clientes, pedidos recentes. ~2–3 dias. Os dados podem estar desatualizados; mostrar "última atualização".
3. **Escrita offline limitada (recomendado como meta)** — fila de operações (outbox) em IndexedDB para: **criar pedido, receber pagamento, mudar estado**. ~2–3 semanas.
4. **Offline-first completo** (BD local replicada, ex. PowerSync/ElectricSQL/CRDT) — não compensa neste momento.

## O que tem de mudar para o nível 3

**Servidor**
- `POST /order/...` e restantes escritas aceitam um **`Idempotency-Key`** (UUID gerado no cliente) → reenvio não duplica pedidos. Guardar a chave numa tabela com o resultado.
- Pedido com `clientCreatedAt` (hora do dispositivo) além de `orderDate` (hora do servidor, que continua a mandar para relatórios e caixa).
- Endpoint de sincronização em lote (`POST /sync`) que processa a fila por ordem e devolve, por operação, `ok | conflito | erro` e o mapeamento `id local → id/número final`.

**Cliente**
- Fila persistente + *replay* ao abrir a app, no evento `online` e a cada X segundos (o Background Sync não existe no Safari/iOS).
- IDs de pedido gerados no cliente (UUID) para poder anexar pagamentos/mudanças antes de sincronizar.
- Indicador visível: "3 pedidos por sincronizar", com erros acionáveis.

## Pontos difíceis e decisão sugerida

| Problema | Decisão sugerida |
|---|---|
| **Nº do pedido `PED-n` é sequencial e atribuído no servidor** | Offline mostrar nº provisório (`PROV-<dispositivo>-<n>`) no talão; ao sincronizar o servidor atribui `PED-n`. Avisar o cliente que o nº definitivo chega por SMS/QR. Alternativa: reservar blocos de números por dispositivo (mais complexo, deixa buracos). |
| **Faturas têm sequência fiscal por lavandaria/ano** | **Não emitir fatura offline.** Só talão provisório; a fatura é emitida ao sincronizar (ou quando houver internet). |
| **Subscrição expira offline** | O cliente só deixa escrever offline se `expiresAt` (da sessão em cache) ainda não passou. No servidor, aceitar na sincronização operações com `clientCreatedAt` anterior à expiração, mesmo que a sincronização ocorra depois. Sem tolerância, esta regra é a única "margem". |
| **Utilizador desativado / palavra-passe mudada** | Offline não se deteta. Aceitável; no servidor rejeitar a sincronização com 401 e mostrar o que ficou pendente. |
| **Conflitos entre dispositivos** | Pagamentos só acrescentam (sem conflito). Mudança de estado: última por `clientCreatedAt` ganha e fica em `order_events`. **Anular pagamento, cancelar pedido entregue, fecho de caixa: só online.** |
| **Fecho de caixa** | Bloquear enquanto a fila não estiver vazia, senão o valor esperado fica errado. |
| **SMS "pedido pronto" / QR de acompanhamento** | Disparados pelo servidor ao sincronizar (atrasados, mas corretos). O QR do talão offline não tem token válido: usar só o nº provisório até sincronizar. |
| **Relógio do dispositivo errado** | Guardar `clientCreatedAt` só para ordenar e mostrar; relatórios usam a hora do servidor à chegada. Rejeitar datas absurdas (ex. futuro > 5 min). |
| **Dados no dispositivo** | IndexedDB não é cifrada; dispositivos partilhados no balcão. Limitar o que se guarda (sem dados de outras lavandarias), limpar no logout. iOS pode apagar dados de sites pouco usados. |

## Recomendação

1. Primeiro níveis 1 e 2 (poucos dias, entregam valor imediato: a app não "morre" com uma falha de rede).
2. Depois nível 3 **só para criar pedido + receber pagamento + mudar estado**, com talão provisório e sem faturas offline.
3. Antes de começar o 3, confirmar com 2–3 lavandarias reais: com que frequência falha a internet e quanto tempo dura? Se for raro e curto, o nível 2 + uma boa mensagem de erro pode chegar.

O que **fica fora** do offline: plataforma (staff), subscrições, cotações e faturas da subscrição, relatórios, caixa, gestão de operadores/serviços.
