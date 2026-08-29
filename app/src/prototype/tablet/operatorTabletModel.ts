import type { ReplayPlayback, ScanPlayback, StepId } from '../store'

export type OperationalState =
  | 'OFF' | 'BOOTING' | 'READY' | 'CONFIGURING' | 'SCANNING'
  | 'PAUSED' | 'RESULT' | 'REPLAY' | 'REPLAY_PLAYING' | 'REPLAY_PAUSED'
  | 'REPLAY_COMPLETED' | 'EXPORTING'

export type OperatorCommand =
  | 'POWER' | 'MENU' | 'BACK' | 'START' | 'PAUSE' | 'RESUME'
  | 'ABORT' | 'REPLAY' | 'EXPORT' | 'NEW_OPERATION'

export type CommandGuard =
  | { accepted: true }
  | { accepted: false; reason: string }

export function deriveOperationalState(
  powered: boolean,
  step: StepId,
  scanPlayback: ScanPlayback,
  replayPlayback: ReplayPlayback = 'idle',
): OperationalState {
  if (!powered) return 'OFF'
  if (step === 'e4-scan') return scanPlayback === 'paused' ? 'PAUSED' : 'SCANNING'
  if (step === 'e7-replay') return {
    idle: 'REPLAY', playing: 'REPLAY_PLAYING', paused: 'REPLAY_PAUSED', completed: 'REPLAY_COMPLETED',
  }[replayPlayback] as OperationalState
  const states: Record<Exclude<StepId, 'e4-scan' | 'e7-replay'>, OperationalState> = {
    'e1-boot': 'BOOTING',
    'e2-menu': 'READY',
    'e3-setup': 'CONFIGURING',
    'e5-result': 'RESULT',
    'e6-export': 'EXPORTING',
  }
  return states[step]
}

export function guardOperatorCommand(
  command: OperatorCommand,
  state: OperationalState,
  hasScenario: boolean,
): CommandGuard {
  if (command === 'POWER') return { accepted: true }
  if (state === 'OFF') return { accepted: false, reason: 'TABLET OFF · COMANDO INDISPONÍVEL' }

  switch (command) {
    case 'MENU':
      if (['CONFIGURING', 'RESULT', 'REPLAY', 'REPLAY_PLAYING', 'REPLAY_PAUSED', 'REPLAY_COMPLETED', 'EXPORTING'].includes(state)) return { accepted: true }
      return state === 'BOOTING'
        ? { accepted: false, reason: 'MENU INDISPONÍVEL — INICIALIZAÇÃO EM CURSO' }
        : state === 'SCANNING' || state === 'PAUSED'
          ? { accepted: false, reason: 'MENU INDISPONÍVEL — ABORTE OU CONCLUA A VARREDURA' }
          : { accepted: false, reason: 'MENU JÁ ESTÁ ATIVO' }
    case 'BACK':
      return ['CONFIGURING', 'RESULT', 'REPLAY', 'REPLAY_PLAYING', 'REPLAY_PAUSED', 'REPLAY_COMPLETED', 'EXPORTING'].includes(state)
        ? { accepted: true }
        : { accepted: false, reason: 'BACK INDISPONÍVEL NO ESTADO ATUAL' }
    case 'START':
      if (state !== 'CONFIGURING') return { accepted: false, reason: 'START INDISPONÍVEL — CONFIGURE A MISSÃO' }
      return hasScenario
        ? { accepted: true }
        : { accepted: false, reason: 'START INDISPONÍVEL — SELECIONE UM CENÁRIO' }
    case 'PAUSE':
      return state === 'SCANNING' || state === 'REPLAY_PLAYING'
        ? { accepted: true }
        : { accepted: false, reason: 'PAUSE INDISPONÍVEL — NENHUMA VARREDURA ATIVA' }
    case 'RESUME':
      return state === 'PAUSED' || state === 'REPLAY_PAUSED'
        ? { accepted: true }
        : { accepted: false, reason: 'RESUME INDISPONÍVEL — VARREDURA NÃO PAUSADA' }
    case 'ABORT':
      return state === 'SCANNING' || state === 'PAUSED'
        ? { accepted: true }
        : { accepted: false, reason: 'ABORT INDISPONÍVEL — NENHUMA OPERAÇÃO ATIVA' }
    case 'REPLAY':
      return state === 'READY' || (state === 'RESULT' && hasScenario)
        ? { accepted: true }
        : { accepted: false, reason: 'REPLAY INDISPONÍVEL NO ESTADO ATUAL' }
    case 'EXPORT':
      return state === 'RESULT'
        ? { accepted: true }
        : { accepted: false, reason: 'EXPORT INDISPONÍVEL — SEM RESULTADO' }
    case 'NEW_OPERATION':
      return ['READY', 'RESULT', 'REPLAY', 'REPLAY_PLAYING', 'REPLAY_PAUSED', 'REPLAY_COMPLETED', 'EXPORTING'].includes(state)
        ? { accepted: true }
        : { accepted: false, reason: 'NOVA OPERAÇÃO INDISPONÍVEL NO ESTADO ATUAL' }
    default:
      return { accepted: false, reason: 'COMANDO INDISPONÍVEL' }
  }
}
