import { create } from 'zustand'
import type { MissionConfig, MissionRecord, ScenarioId } from './data/types'
import { READY_SENSOR_STATES, type SensorStates } from './sensors/sensorStateEngine'

export type StepId =
  | 'e1-boot' | 'e2-menu' | 'e3-setup'
  | 'e4-scan' | 'e5-result' | 'e6-export' | 'e7-replay'

export type ScanCommand = 'play' | 'pause' | 'restart'
export type ScanPlayback = 'idle' | 'playing' | 'paused'
export type GnssStatus = 'ACQUIRING' | 'FIX' | 'NO FIX'
export type ReplayCommand = 'play' | 'pause'
export type ReplayPlayback = 'idle' | 'playing' | 'paused' | 'completed'
export type ReplayTelemetry = {
  elapsedSec: number
  durationSec: number
  progress: number
  detections: number
  logEntries: number
  sensorStates: SensorStates
}

const DEFAULT_CONFIG: MissionConfig = {
  soil: 'rochoso',
  modality: 'manual',
  area: { x: 10, y: 10 },
}

export interface SimulatorState {
  step: StepId
  selectedScenarioId: ScenarioId | null
  config: MissionConfig
  record: MissionRecord | null
  /** cenário a reproduzir direto ao entrar na E7 (null = abrir a lista) */
  replayTarget: ScenarioId | null
  /** origem da exportação: missão recém-concluída (E5, data/ID reais) ou
      gravação do arquivo (E7, data/ID do GSFS_RECORD) */
  exportSource: 'mission' | 'archive'
  scanCommand: { id: number; type: ScanCommand } | null
  scanPlayback: ScanPlayback
  gnssStatus: GnssStatus
  sensorStates: SensorStates
  replayCommand: { id: number; type: ReplayCommand } | null
  replayPlayback: ReplayPlayback
  replayTelemetry: ReplayTelemetry | null
  goTo: (step: StepId) => void
  selectScenario: (id: ScenarioId) => void
  startMission: () => void
  abort: () => void
  newOperation: () => void
  /** E5 → reproduz direto o cenário atual no Replay */
  replayCurrent: () => void
  /** Menu → abre a lista de gravações no Replay */
  openReplayList: () => void
  /** E5 → exporta a missão recém-concluída */
  exportCurrent: () => void
  /** E7 → exporta uma gravação do arquivo */
  exportRecord: (id: ScenarioId) => void
  requestScanCommand: (type: ScanCommand) => void
  clearScanCommand: () => void
  setScanPlayback: (state: ScanPlayback) => void
  setGnssStatus: (status: GnssStatus) => void
  setSensorStates: (states: SensorStates) => void
  requestReplayCommand: (type: ReplayCommand) => void
  clearReplayCommand: () => void
  setReplayPlayback: (state: ReplayPlayback) => void
  setReplayTelemetry: (telemetry: ReplayTelemetry | null) => void
  reset: () => void
}

export const useSimulator = create<SimulatorState>((set) => ({
  step: 'e1-boot',
  selectedScenarioId: null,
  config: DEFAULT_CONFIG,
  record: null,
  replayTarget: null,
  exportSource: 'mission',
  scanCommand: null,
  scanPlayback: 'idle',
  gnssStatus: 'FIX',
  sensorStates: READY_SENSOR_STATES,
  replayCommand: null,
  replayPlayback: 'idle',
  replayTelemetry: null,
  goTo: (step) => set({ step }),
  selectScenario: (id) => set({ selectedScenarioId: id }),
  startMission: () => set({ step: 'e4-scan' }),
  abort: () => set({ step: 'e2-menu', record: null, scanCommand: null, scanPlayback: 'idle', gnssStatus: 'FIX', sensorStates: READY_SENSOR_STATES }), // D-015
  newOperation: () => set({ step: 'e2-menu', selectedScenarioId: null, record: null, replayTarget: null, exportSource: 'mission', scanCommand: null, scanPlayback: 'idle', gnssStatus: 'FIX', sensorStates: READY_SENSOR_STATES, replayCommand: null, replayPlayback: 'idle', replayTelemetry: null }),
  replayCurrent: () => set((s) => ({ step: 'e7-replay', replayTarget: s.selectedScenarioId })),
  openReplayList: () => set({ step: 'e7-replay', replayTarget: null }),
  exportCurrent: () => set({ step: 'e6-export', exportSource: 'mission' }),
  exportRecord: (id) => set({ step: 'e6-export', selectedScenarioId: id, exportSource: 'archive' }),
  requestScanCommand: (type) => set((s) => ({ scanCommand: { id: (s.scanCommand?.id ?? 0) + 1, type } })),
  clearScanCommand: () => set({ scanCommand: null }),
  setScanPlayback: (scanPlayback) => set({ scanPlayback }),
  setGnssStatus: (gnssStatus) => set({ gnssStatus }),
  setSensorStates: (sensorStates) => set({ sensorStates }),
  requestReplayCommand: (type) => set((s) => ({ replayCommand: { id: (s.replayCommand?.id ?? 0) + 1, type } })),
  clearReplayCommand: () => set({ replayCommand: null }),
  setReplayPlayback: (replayPlayback) => set({ replayPlayback }),
  setReplayTelemetry: (replayTelemetry) => set({ replayTelemetry }),
  reset: () => set({
    step: 'e1-boot', selectedScenarioId: null, record: null, config: DEFAULT_CONFIG,
    replayTarget: null, exportSource: 'mission', scanCommand: null, scanPlayback: 'idle', gnssStatus: 'FIX',
    replayCommand: null, replayPlayback: 'idle', replayTelemetry: null,
    sensorStates: READY_SENSOR_STATES,
  }),
}))
