# GSFS Operator Tablet — mapeamento operacional

Milestone 1 envolve o `Simulator` existente; E1–E7, timeline, sensores, `GSFS_RECORD`, Replay e bloco 3D permanecem preservados.

| Controle tablet | Ação GSFS existente | Estado aplicável | Implementado |
|---|---|---|---|
| POWER | `reset()` + liga/desliga o display local | Sempre | Sim |
| HOME / MENU | `newOperation()` | E2, E3, E5, E6, E7; rejeitado em E1/E4 | Sim |
| BACK | `goTo()` para etapa anterior coerente | E3, E5, E6, E7 | Sim |
| START | `startMission()` | E3 com cenário selecionado | Sim |
| PAUSE / RESUME | `useScan.pause()` / `useScan.play()` via ponte de comando | E4 | Sim |
| ABORT | `abort()` | E4 | Sim |
| REPLAY | `openReplayList()` ou `replayCurrent()` | E2 ou E5 | Sim |
| EXPORT | `exportCurrent()` | E5 | Sim |
| Softkeys F1–F4 | Ações contextuais acima | Derivadas de E1–E7 | Sim |
| ENTER | Sem ação global correspondente | Futuro | Não |
| NAV UP/DOWN/LEFT/RIGHT | Navegação atual vive nos controles de cada tela | Futuro | Não |
| GNSS LED | Estado GNSS existe apenas dentro de `useScan`/telas | Futuro | Não |
| WARNING LED | Não existe warning global confiável no store | Futuro | Não |

## Guards iniciais

- START exige E3 e cenário selecionado.
- PAUSE e ABORT exigem E4.
- REPLAY exige E2 ou E5 com cenário quando aplicável.
- EXPORT exige E5.
- HOME não desvia uma varredura ativa; o operador deve concluir ou abortar.
- Comandos rejeitados não alteram o estado e exibem mensagem breve no MainDisplay.

## LEDs implementados

- POWER: estado local real do tablet.
- READY: tablet ligado e boot E1 concluído.
- RECORD: etapa E4 ativa.

GNSS e WARNING não foram inventados; permanecem explicitamente fora do Milestone 1.
