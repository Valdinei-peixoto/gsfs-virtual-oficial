import type { ScenarioId } from '../data/types'

export type SensorId = 'gpr' | 'emi' | 'imu' | 'gnss'
export type SensorOperationalState = 'OFF' | 'INITIALIZING' | 'READY' | 'ACQUIRING' | 'DEGRADED' | 'FAULT'
export type SensorStates = Record<SensorId, SensorOperationalState>
export type SensorEnginePhase = 'off' | 'initializing' | 'ready' | 'acquiring'

export const READY_SENSOR_STATES: SensorStates = {
  gpr: 'READY', emi: 'READY', imu: 'READY', gnss: 'READY',
}

export const EMI_DEGRADED_WINDOWS = [
  { startSec: 20, endSec: 36, zone: 'NW' },
  { startSec: 50, endSec: 66, zone: 'SE' },
] as const

export function isEmiDegraded(scenarioId: ScenarioId, elapsedSec: number): boolean {
  return scenarioId === 'c4' && EMI_DEGRADED_WINDOWS.some(({ startSec, endSec }) => elapsedSec >= startSec && elapsedSec < endSec)
}

export function deriveSensorStates({
  phase,
  scenarioId,
  elapsedSec,
  gnssFix,
}: {
  phase: SensorEnginePhase
  scenarioId?: ScenarioId
  elapsedSec?: number
  gnssFix?: boolean
}): SensorStates {
  if (phase === 'off') return { gpr: 'OFF', emi: 'OFF', imu: 'OFF', gnss: 'OFF' }
  if (phase === 'initializing') return { gpr: 'INITIALIZING', emi: 'INITIALIZING', imu: 'INITIALIZING', gnss: 'INITIALIZING' }
  if (phase === 'ready') return READY_SENSOR_STATES

  return {
    gpr: 'ACQUIRING',
    emi: scenarioId && isEmiDegraded(scenarioId, elapsedSec ?? 0) ? 'DEGRADED' : 'ACQUIRING',
    imu: 'ACQUIRING',
    gnss: gnssFix ? 'ACQUIRING' : 'INITIALIZING',
  }
}

export function hasSensorWarning(states: SensorStates): boolean {
  return states.gnss === 'INITIALIZING' || states.gnss === 'FAULT' || states.emi === 'DEGRADED' || states.emi === 'FAULT'
}

export function getSensorStateLogBeats(scenarioId: ScenarioId, gnssFixSec: number) {
  const beats = [{ t: gnssFixSec, kind: 'sensor-state' as const, label: 'GNSS · FIX adquirido', sensors: { gnss: 'FIX adquirido' } }]
  if (scenarioId !== 'c4') return beats
  return [
    ...beats,
    ...EMI_DEGRADED_WINDOWS.map(({ endSec, zone }) => ({
      t: endSec,
      kind: 'recovery' as const,
      label: `EMI · operação normalizada após zona ${zone}`,
      sensors: { emi: 'aquisição normalizada' },
    })),
  ]
}
