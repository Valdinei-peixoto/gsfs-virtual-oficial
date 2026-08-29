import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { ArrowLeft, CircleStop, House, Pause, Play, Power } from 'lucide-react'
import { Simulator } from '../Simulator'
import { useSimulator } from '../store'
import { deriveOperationalState, guardOperatorCommand, type OperatorCommand } from './operatorTabletModel'
import { deriveSensorStates, hasSensorWarning } from '../sensors/sensorStateEngine'
import './GSFSOperatorTablet.css'

type CommandId = 'home' | 'back' | 'start' | 'pause' | 'abort' | 'new-operation' | 'replay' | 'export'
type CommandResult = { accepted: true } | { accepted: false; reason: string }
type ConsoleFeedback = { kind: 'accepted' | 'rejected'; message: string }
type TabletControlProps = { id: string; label: string; icon?: ReactNode; disabled?: boolean; active?: boolean; danger?: boolean; onPress: () => void }
type SoftCommand = { kind: 'command'; id: CommandId; label: string; danger?: boolean }
type SoftInfo = { kind: 'info'; label: string; value: string }
type SoftSlot = SoftCommand | SoftInfo
const FEEDBACK_MS = 1800

function formatReplayTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds))
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`
}

function TabletControl({ id, label, icon, disabled = false, active = false, danger = false, onPress }: TabletControlProps) {
  return <button type="button" className={['gsfs-tablet-control', active ? 'is-active' : '', danger ? 'is-danger' : ''].filter(Boolean).join(' ')} disabled={disabled} data-control={id} onClick={onPress} aria-pressed={active || undefined}>
    {icon ? <span className="gsfs-tablet-control-icon" aria-hidden="true">{icon}</span> : null}<span>{label}</span>
  </button>
}

function StatusLamp({ label, state, tone = 'ready', mode }: { label: string; state: boolean; tone?: 'power' | 'ready' | 'record' | 'gnss' | 'warning'; mode?: string }) {
  return <div className={`gsfs-tablet-lamp${state ? ' is-on' : ''}`} data-tone={tone} data-mode={mode}>
    <span className="gsfs-tablet-lamp-light" aria-hidden="true" /><span>{label}</span>
  </div>
}

export function GSFSOperatorTablet() {
  const [powered, setPowered] = useState(false)
  const [feedback, setFeedback] = useState<ConsoleFeedback | null>(null)
  const step = useSimulator((s) => s.step)
  const selectedScenarioId = useSimulator((s) => s.selectedScenarioId)
  const exportSource = useSimulator((s) => s.exportSource)
  const scanPlayback = useSimulator((s) => s.scanPlayback)
  const gnssStatus = useSimulator((s) => s.gnssStatus)
  const timelineSensorStates = useSimulator((s) => s.sensorStates)
  const replayPlayback = useSimulator((s) => s.replayPlayback)
  const replayTelemetry = useSimulator((s) => s.replayTelemetry)
  const reset = useSimulator((s) => s.reset)
  const goTo = useSimulator((s) => s.goTo)
  const startMission = useSimulator((s) => s.startMission)
  const abort = useSimulator((s) => s.abort)
  const newOperation = useSimulator((s) => s.newOperation)
  const replayCurrent = useSimulator((s) => s.replayCurrent)
  const openReplayList = useSimulator((s) => s.openReplayList)
  const exportCurrent = useSimulator((s) => s.exportCurrent)
  const requestScanCommand = useSimulator((s) => s.requestScanCommand)
  const requestReplayCommand = useSimulator((s) => s.requestReplayCommand)
  const operationalState = deriveOperationalState(powered, step, scanPlayback, replayPlayback)

  const showFeedback = useCallback((kind: ConsoleFeedback['kind'], message: string) => {
    const next = { kind, message }
    setFeedback(next)
    window.setTimeout(() => setFeedback((current) => current === next ? null : current), FEEDBACK_MS)
  }, [])
  const reject = useCallback((reason: string): CommandResult => { showFeedback('rejected', reason); return { accepted: false, reason } }, [showFeedback])
  const accept = useCallback((message: string): CommandResult => { showFeedback('accepted', message); return { accepted: true } }, [showFeedback])

  const runCommand = useCallback((command: CommandId): CommandResult => {
    const commandMap: Record<CommandId, OperatorCommand> = {
      home: 'MENU', back: 'BACK', start: 'START', pause: operationalState === 'PAUSED' || operationalState === 'REPLAY_PAUSED' ? 'RESUME' : 'PAUSE', abort: 'ABORT',
      'new-operation': 'NEW_OPERATION', replay: 'REPLAY', export: 'EXPORT',
    }
    const guarded = guardOperatorCommand(commandMap[command], operationalState, Boolean(selectedScenarioId))
    if (!guarded.accepted) return reject(guarded.reason)
    switch (command) {
      case 'home': newOperation(); return accept('MENU CARREGADO')
      case 'back':
        if (step === 'e6-export') goTo(exportSource === 'mission' ? 'e5-result' : 'e7-replay')
        else goTo('e2-menu')
        return accept('TELA ANTERIOR CARREGADA')
      case 'start': startMission(); return accept('VARREDURA INICIADA')
      case 'pause':
        if (operationalState === 'REPLAY_PAUSED') { requestReplayCommand('play'); return accept('REPLAY RETOMADO') }
        if (operationalState === 'REPLAY_PLAYING') { requestReplayCommand('pause'); return accept('REPLAY PAUSADO') }
        if (operationalState === 'PAUSED') { requestScanCommand('play'); return accept('VARREDURA RETOMADA') }
        requestScanCommand('pause'); return accept('VARREDURA PAUSADA')
      case 'abort': abort(); return accept('OPERAÇÃO ABORTADA')
      case 'new-operation':
        if (step === 'e2-menu') goTo('e3-setup'); else newOperation()
        return accept('NOVA OPERAÇÃO CARREGADA')
      case 'replay':
        if (step === 'e2-menu') openReplayList(); else replayCurrent()
        return accept('REPLAY CARREGADO')
      case 'export': exportCurrent(); return accept('EXPORTAÇÃO INICIADA')
    }
  }, [abort, accept, exportCurrent, exportSource, goTo, newOperation, openReplayList, operationalState, reject, replayCurrent, requestReplayCommand, requestScanCommand, selectedScenarioId, startMission, step])

  const togglePower = useCallback(() => { reset(); setFeedback(null); setPowered((current) => !current) }, [reset])
  const softKeys = useMemo<SoftSlot[]>(() => {
    if (!powered) return []
    switch (step) {
      case 'e2-menu': return [{ kind: 'command', id: 'new-operation', label: 'NOVA OP.' }, { kind: 'command', id: 'replay', label: 'REPLAY' }]
      case 'e3-setup': return []
      case 'e4-scan': return []
      case 'e5-result': return [{ kind: 'command', id: 'new-operation', label: 'NOVA OP.' }, { kind: 'command', id: 'replay', label: 'REPLAY' }, { kind: 'command', id: 'export', label: 'EXPORTAR' }]
      case 'e6-export': return []
      case 'e7-replay':
        if (!replayTelemetry || replayPlayback === 'idle') return []
        return [
          { kind: 'info', label: 'REPLAY', value: replayPlayback === 'paused' ? 'PAUSADO' : replayPlayback === 'completed' ? 'CONCLUÍDO' : 'ATIVO' },
          { kind: 'info', label: 'VELOCIDADE', value: '1×' },
          { kind: 'info', label: 'TEMPO', value: `${formatReplayTime(replayTelemetry.elapsedSec)} / ${formatReplayTime(replayTelemetry.durationSec)}` },
          { kind: 'info', label: 'PROGRESSO', value: `${replayTelemetry.progress}%` },
        ]
      default: return []
    }
  }, [powered, replayPlayback, replayTelemetry, step])

  const isReady = ['READY', 'CONFIGURING', 'RESULT'].includes(operationalState)
  const isRecording = operationalState === 'SCANNING' || operationalState === 'PAUSED'
  const persistentGnss = !powered ? 'OFF' : operationalState === 'BOOTING' ? 'ACQUIRING' : gnssStatus
  const isHistoricalReplay = ['REPLAY_PLAYING', 'REPLAY_PAUSED', 'REPLAY_COMPLETED'].includes(operationalState)
  const displaySensorStates = !powered
    ? deriveSensorStates({ phase: 'off' })
    : operationalState === 'BOOTING'
      ? deriveSensorStates({ phase: 'initializing' })
      : (isRecording || isHistoricalReplay) ? timelineSensorStates : deriveSensorStates({ phase: 'ready' })
  const hasWarning = (isRecording || isHistoricalReplay) && hasSensorWarning(displaySensorStates)
  const commandEnabled = (command: OperatorCommand) => guardOperatorCommand(command, operationalState, Boolean(selectedScenarioId)).accepted

  return <main className="gsfs-tablet-stage" data-powered={powered} data-operational-state={operationalState} data-emi-state={displaySensorStates.emi} data-gnss-state={displaySensorStates.gnss}>
    <div className="gsfs-tablet-mount" aria-hidden="true"><span className="gsfs-tablet-mount-arm" /><span className="gsfs-tablet-mount-clamp" /></div>
    <section className="gsfs-tablet" aria-label="GSFS Operator Tablet">
      {['tl', 'tr', 'bl', 'br'].map((corner) => <span key={corner} className={`gsfs-tablet-bumper gsfs-tablet-bumper--${corner}`} aria-hidden="true" />)}
      <header className="gsfs-tablet-header">
        <div className="gsfs-tablet-identity"><img src={import.meta.env.BASE_URL + 'logos/GSFS_Logo_Icon_Mono_White.svg'} alt="" /><div><strong>GSFS OPERATOR TABLET</strong><span>FIELD CONSOLE · DOCKED</span></div></div>
        <div className="gsfs-tablet-indicators" aria-label="Indicadores do tablet">
          <StatusLamp label="POWER" state={powered} tone="power" /><StatusLamp label="READY" state={isReady} />
          <StatusLamp label="RECORD" state={isRecording} tone="record" mode={operationalState === 'PAUSED' ? 'paused' : 'recording'} />
          <StatusLamp label={`GNSS ${persistentGnss}`} state={powered} tone="gnss" mode={persistentGnss.toLowerCase().replace(' ', '-')} />
          <StatusLamp label="WARNING" state={hasWarning} tone="warning" />
        </div><span className="gsfs-tablet-step">{operationalState}</span>
      </header>
      <div className={`gsfs-tablet-display${powered ? ' is-powered' : ''}`}>
        <div className="gsfs-tablet-display-glass" aria-hidden="true" />
        {powered ? <Simulator embeddedInOperatorTablet /> : <div className="gsfs-tablet-off" role="status"><img src={import.meta.env.BASE_URL + 'logos/GSFS_Logo_Icon_Mono_White.svg'} alt="" /><span>CONSOLE DESENERGIZADO</span><small>Pressione POWER para inicializar</small></div>}
        {feedback ? <div className={`gsfs-tablet-feedback is-${feedback.kind}`} role={feedback.kind === 'rejected' ? 'alert' : 'status'}>{feedback.message}</div> : null}
      </div>
      <aside className="gsfs-tablet-hardkeys" aria-label="Controles físicos do tablet">
        <TabletControl id="power" label="POWER" icon={<Power size={18} />} active={powered} onPress={togglePower} /><div className="gsfs-tablet-hardkeys-rule" />
        <TabletControl id="home" label="MENU" icon={<House size={18} />} disabled={!commandEnabled('MENU')} onPress={() => runCommand('home')} />
        <TabletControl id="back" label="BACK" icon={<ArrowLeft size={18} />} disabled={!commandEnabled('BACK')} onPress={() => runCommand('back')} />
        <TabletControl id="start" label="START" icon={<Play size={18} />} disabled={!commandEnabled('START')} active={operationalState === 'CONFIGURING' && Boolean(selectedScenarioId)} onPress={() => runCommand('start')} />
        <TabletControl id="pause" label={operationalState === 'PAUSED' || operationalState === 'REPLAY_PAUSED' ? 'RESUME' : 'PAUSE'} icon={operationalState === 'PAUSED' || operationalState === 'REPLAY_PAUSED' ? <Play size={18} /> : <Pause size={18} />} disabled={!commandEnabled(operationalState === 'PAUSED' || operationalState === 'REPLAY_PAUSED' ? 'RESUME' : 'PAUSE')} active={operationalState === 'PAUSED' || operationalState === 'REPLAY_PAUSED'} onPress={() => runCommand('pause')} />
        <TabletControl id="abort" label="ABORT" icon={<CircleStop size={18} />} disabled={!commandEnabled('ABORT')} danger onPress={() => runCommand('abort')} />
      </aside>
      <footer className="gsfs-tablet-softkeys" aria-label="Softkeys contextuais">
        {[0, 1, 2, 3].map((index) => {
          const key = softKeys[index]
          if (!key) return <span className="gsfs-tablet-softkey-empty" key={index} aria-hidden="true">F{index + 1}</span>
          if (key.kind === 'info') return <div className="gsfs-tablet-softkey-info" key={`${key.label}-${index}`}><span>{key.label}</span><strong>{key.value}</strong></div>
          return <TabletControl key={key.id} id={`soft-${index + 1}`} label={key.label} danger={key.danger} onPress={() => runCommand(key.id)} />
        })}
      </footer>
    </section>
  </main>
}
