import { describe, expect, it } from 'vitest'
import { deriveSensorStates, getSensorStateLogBeats, hasSensorWarning, isEmiDegraded } from './sensorStateEngine'

const acquiring = (scenarioId: 'c1' | 'c4', elapsedSec: number, gnssFix = true) =>
  deriveSensorStates({ phase: 'acquiring', scenarioId, elapsedSec, gnssFix })

describe('Sensor State Engine', () => {
  it('desliga os quatro sensores com o equipamento OFF', () => expect(deriveSensorStates({ phase: 'off' })).toEqual({ gpr: 'OFF', emi: 'OFF', imu: 'OFF', gnss: 'OFF' }))
  it('inicializa os quatro sensores durante boot', () => expect(Object.values(deriveSensorStates({ phase: 'initializing' }))).toEqual(['INITIALIZING', 'INITIALIZING', 'INITIALIZING', 'INITIALIZING']))
  it('declara os quatro sensores READY fora da aquisição', () => expect(Object.values(deriveSensorStates({ phase: 'ready' }))).toEqual(['READY', 'READY', 'READY', 'READY']))
  it('coloca GPR, EMI e IMU em ACQUIRING numa operação normal', () => expect(acquiring('c1', 20)).toMatchObject({ gpr: 'ACQUIRING', emi: 'ACQUIRING', imu: 'ACQUIRING' }))
  it('mantém GNSS INITIALIZING antes do FIX', () => expect(acquiring('c1', 5, false).gnss).toBe('INITIALIZING'))
  it('coloca GNSS em ACQUIRING após o FIX', () => expect(acquiring('c1', 10, true).gnss).toBe('ACQUIRING'))
  it('não degrada EMI fora do C4', () => expect(isEmiDegraded('c1', 25)).toBe(false))
  it('degrada EMI no início da zona NW do C4', () => expect(acquiring('c4', 20).emi).toBe('DEGRADED'))
  it('mantém EMI degradado dentro da zona NW', () => expect(acquiring('c4', 35.9).emi).toBe('DEGRADED'))
  it('normaliza EMI no fim da zona NW', () => expect(acquiring('c4', 36).emi).toBe('ACQUIRING'))
  it('degrada EMI no início da zona SE do C4', () => expect(acquiring('c4', 50).emi).toBe('DEGRADED'))
  it('normaliza EMI no fim da zona SE', () => expect(acquiring('c4', 66).emi).toBe('ACQUIRING'))
  it('acende WARNING para GNSS sem fix', () => expect(hasSensorWarning(acquiring('c1', 5, false))).toBe(true))
  it('acende WARNING para EMI degradado mesmo com GNSS fix', () => expect(hasSensorWarning(acquiring('c4', 25, true))).toBe(true))
  it('não acende WARNING sem causa', () => expect(hasSensorWarning(acquiring('c1', 25, true))).toBe(false))
  it('gera beats técnicos determinísticos sem duplicar instantes', () => {
    const beats = getSensorStateLogBeats('c4', 9)
    expect(beats.map((beat) => beat.t)).toEqual([9, 36, 66])
    expect(new Set(beats.map((beat) => `${beat.t}:${beat.kind}`)).size).toBe(beats.length)
  })
})
