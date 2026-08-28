import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { ArrowLeft, CircleStop, House, Pause, Play, Power } from 'lucide-react'
import { Simulator } from '../Simulator'
import { useSimulator, type StepId } from '../store'
import './GSFSOperatorTablet.css'

type CommandId =
  | 'home' | 'back' | 'start' | 'pause' | 'abort'
  | 'new-operation' | 'replay' | 'export'

type CommandResult = { accepted: true } | { accepted: false; reason: string }

type TabletControlProps = {
  id: string
  label: string
  icon?: ReactNode
  disabled?: boolean
  active?: boolean
  danger?: boolean
  onPress: () => void
}

const REJECTION_MS = 1800

function TabletControl({
  id, label, icon, disabled = false, active = false, danger = false, onPress,
}: TabletControlProps) {
  return (
    <button
      type="button"
      className={[
        'gsfs-tablet-control', active ? 'is-active' : '', danger ? 'is-danger' : '',
      ].filter(Boolean).join(' ')}
      disabled={disabled}
      data-control={id}
      onClick={onPress}
      aria-pressed={active || undefined}
    >
      {icon ? <span className="gsfs-tablet-control-icon" aria-hidden="true">{icon}</span> : null}
      <span>{label}</span>
    </button>
  )
}

function StatusLamp({ label, state, tone = 'ready' }: {
  label: string
  state: boolean
  tone?: 'power' | 'ready' | 'record'
}) {
  return (
    <div className={`gsfs-tablet-lamp${state ? ' is-on' : ''}`} data-tone={tone}>
      <span className="gsfs-tablet-lamp-light" aria-hidden="true" />
      <span>{label}</span>
    </div>
  )
}

function stepLabel(step: StepId): string {
  const labels: Record<StepId, string> = {
    'e1-boot': 'BOOT', 'e2-menu': 'MENU', 'e3-setup': 'SETUP',
    'e4-scan': 'SCAN', 'e5-result': 'RESULT', 'e6-export': 'EXPORT',
    'e7-replay': 'REPLAY',
  }
  return labels[step]
}

export function GSFSOperatorTablet() {
  const [powered, setPowered] = useState(false)
  const [rejection, setRejection] = useState<string | null>(null)
  const step = useSimulator((s) => s.step)
  const selectedScenarioId = useSimulator((s) => s.selectedScenarioId)
  const exportSource = useSimulator((s) => s.exportSource)
  const scanPlayback = useSimulator((s) => s.scanPlayback)
  const reset = useSimulator((s) => s.reset)
  const goTo = useSimulator((s) => s.goTo)
  const startMission = useSimulator((s) => s.startMission)
  const abort = useSimulator((s) => s.abort)
  const newOperation = useSimulator((s) => s.newOperation)
  const replayCurrent = useSimulator((s) => s.replayCurrent)
  const openReplayList = useSimulator((s) => s.openReplayList)
  const exportCurrent = useSimulator((s) => s.exportCurrent)
  const requestScanCommand = useSimulator((s) => s.requestScanCommand)

  const reject = useCallback((reason: string): CommandResult => {
    setRejection(reason)
    window.setTimeout(() => setRejection((current) => current === reason ? null : current), REJECTION_MS)
    return { accepted: false, reason }
  }, [])

  const runCommand = useCallback((command: CommandId): CommandResult => {
    if (!powered) return reject('TABLET OFF · COMANDO INDISPONÍVEL')

    switch (command) {
      case 'home':
        if (step === 'e1-boot') return reject('MENU INDISPONÍVEL DURANTE BOOT')
        if (step === 'e4-scan') return reject('ABORTE OU CONCLUA A VARREDURA')
        newOperation()
        return { accepted: true }
      case 'back':
        if (step === 'e3-setup' || step === 'e5-result' || step === 'e7-replay') {
          goTo('e2-menu')
          return { accepted: true }
        }
        if (step === 'e6-export') {
          goTo(exportSource === 'mission' ? 'e5-result' : 'e7-replay')
          return { accepted: true }
        }
        return reject('VOLTAR INVÁLIDO NO ESTADO ATUAL')
      case 'start':
        if (step !== 'e3-setup') return reject('START INVÁLIDO NO ESTADO ATUAL')
        if (!selectedScenarioId) return reject('SELECIONE UM CENÁRIO PARA INICIAR')
        startMission()
        return { accepted: true }
      case 'pause':
        if (step !== 'e4-scan') return reject('PAUSE INVÁLIDO NO ESTADO ATUAL')
        requestScanCommand(scanPlayback === 'paused' ? 'play' : 'pause')
        return { accepted: true }
      case 'abort':
        if (step !== 'e4-scan') return reject('ABORT INVÁLIDO NO ESTADO ATUAL')
        abort()
        return { accepted: true }
      case 'new-operation':
        if (step === 'e2-menu') goTo('e3-setup')
        else newOperation()
        return { accepted: true }
      case 'replay':
        if (step === 'e2-menu') {
          openReplayList()
          return { accepted: true }
        }
        if (step === 'e5-result' && selectedScenarioId) {
          replayCurrent()
          return { accepted: true }
        }
        return reject('REPLAY INDISPONÍVEL NO ESTADO ATUAL')
      case 'export':
        if (step !== 'e5-result') return reject('EXPORT INDISPONÍVEL NO ESTADO ATUAL')
        exportCurrent()
        return { accepted: true }
    }
  }, [
    abort, exportCurrent, exportSource, goTo, newOperation, openReplayList, powered,
    reject, replayCurrent, requestScanCommand, scanPlayback, selectedScenarioId,
    startMission, step,
  ])

  const togglePower = useCallback(() => {
    reset()
    setRejection(null)
    setPowered((current) => !current)
  }, [reset])

  const softKeys = useMemo(() => {
    if (!powered) return []
    switch (step) {
      case 'e2-menu':
        return [
          { id: 'new-operation' as const, label: 'NOVA OP.' },
          { id: 'replay' as const, label: 'REPLAY' },
        ]
      case 'e3-setup':
        return [
          { id: 'back' as const, label: 'VOLTAR' },
          { id: 'start' as const, label: 'INICIAR' },
        ]
      case 'e4-scan':
        return [
          { id: 'pause' as const, label: scanPlayback === 'paused' ? 'RETOMAR' : 'PAUSAR' },
          { id: 'abort' as const, label: 'ABORTAR', danger: true },
        ]
      case 'e5-result':
        return [
          { id: 'new-operation' as const, label: 'NOVA OP.' },
          { id: 'replay' as const, label: 'REPLAY' },
          { id: 'export' as const, label: 'EXPORTAR' },
        ]
      case 'e6-export':
        return [{ id: 'back' as const, label: 'VOLTAR' }]
      case 'e7-replay':
        return [{ id: 'home' as const, label: 'MENU' }]
      default:
        return []
    }
  }, [powered, scanPlayback, step])

  const isReady = powered && step !== 'e1-boot'
  const isRecording = powered && step === 'e4-scan'

  return (
    <main className="gsfs-tablet-stage" data-powered={powered}>
      <div className="gsfs-tablet-mount" aria-hidden="true">
        <span className="gsfs-tablet-mount-arm" />
        <span className="gsfs-tablet-mount-clamp" />
      </div>

      <section className="gsfs-tablet" aria-label="GSFS Operator Tablet">
        <span className="gsfs-tablet-bumper gsfs-tablet-bumper--tl" aria-hidden="true" />
        <span className="gsfs-tablet-bumper gsfs-tablet-bumper--tr" aria-hidden="true" />
        <span className="gsfs-tablet-bumper gsfs-tablet-bumper--bl" aria-hidden="true" />
        <span className="gsfs-tablet-bumper gsfs-tablet-bumper--br" aria-hidden="true" />

        <header className="gsfs-tablet-header">
          <div className="gsfs-tablet-identity">
            <img src={import.meta.env.BASE_URL + 'logos/GSFS_Logo_Icon_Mono_White.svg'} alt="" />
            <div>
              <strong>GSFS OPERATOR TABLET</strong>
              <span>FIELD CONSOLE · DOCKED</span>
            </div>
          </div>
          <div className="gsfs-tablet-indicators" aria-label="Indicadores do tablet">
            <StatusLamp label="POWER" state={powered} tone="power" />
            <StatusLamp label="READY" state={isReady} />
            <StatusLamp label="RECORD" state={isRecording} tone="record" />
          </div>
          <span className="gsfs-tablet-step">{powered ? stepLabel(step) : 'OFF'}</span>
        </header>

        <div className={`gsfs-tablet-display${powered ? ' is-powered' : ''}`}>
          <div className="gsfs-tablet-display-glass" aria-hidden="true" />
          {powered ? (
            <Simulator embeddedInOperatorTablet />
          ) : (
            <div className="gsfs-tablet-off" role="status">
              <img src={import.meta.env.BASE_URL + 'logos/GSFS_Logo_Icon_Mono_White.svg'} alt="" />
              <span>CONSOLE DESENERGIZADO</span>
              <small>Pressione POWER para inicializar</small>
            </div>
          )}
          {rejection ? <div className="gsfs-tablet-rejection" role="alert">{rejection}</div> : null}
        </div>

        <aside className="gsfs-tablet-hardkeys" aria-label="Controles físicos do tablet">
          <TabletControl id="power" label="POWER" icon={<Power size={18} />} active={powered} onPress={togglePower} />
          <div className="gsfs-tablet-hardkeys-rule" />
          <TabletControl id="home" label="MENU" icon={<House size={18} />} disabled={!powered} onPress={() => runCommand('home')} />
          <TabletControl id="back" label="BACK" icon={<ArrowLeft size={18} />} disabled={!powered} onPress={() => runCommand('back')} />
          <TabletControl id="start" label="START" icon={<Play size={18} />} disabled={!powered} active={step === 'e4-scan' && scanPlayback === 'playing'} onPress={() => runCommand('start')} />
          <TabletControl id="pause" label="PAUSE" icon={<Pause size={18} />} disabled={!powered || step !== 'e4-scan'} active={scanPlayback === 'paused'} onPress={() => runCommand('pause')} />
          <TabletControl id="abort" label="ABORT" icon={<CircleStop size={18} />} disabled={!powered || step !== 'e4-scan'} danger onPress={() => runCommand('abort')} />
        </aside>

        <footer className="gsfs-tablet-softkeys" aria-label="Softkeys contextuais">
          {[0, 1, 2, 3].map((index) => {
            const key = softKeys[index]
            return key ? (
              <TabletControl
                key={key.id}
                id={`soft-${index + 1}`}
                label={key.label}
                danger={'danger' in key && key.danger}
                active={key.id === 'pause' && scanPlayback === 'paused'}
                onPress={() => runCommand(key.id)}
              />
            ) : (
              <span className="gsfs-tablet-softkey-empty" key={index} aria-hidden="true">F{index + 1}</span>
            )
          })}
        </footer>
      </section>
    </main>
  )
}
