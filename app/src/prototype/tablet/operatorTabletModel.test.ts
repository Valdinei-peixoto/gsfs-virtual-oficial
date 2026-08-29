import { describe, expect, it } from 'vitest'
import { deriveOperationalState, guardOperatorCommand, type OperationalState } from './operatorTabletModel'

describe('operatorTabletModel', () => {
  it('deriva OFF, BOOTING, READY e todos os estados E2–E7', () => {
    expect(deriveOperationalState(false, 'e1-boot', 'idle')).toBe('OFF')
    expect(deriveOperationalState(true, 'e1-boot', 'idle')).toBe('BOOTING')
    expect(deriveOperationalState(true, 'e2-menu', 'idle')).toBe('READY')
    expect(deriveOperationalState(true, 'e3-setup', 'idle')).toBe('CONFIGURING')
    expect(deriveOperationalState(true, 'e4-scan', 'playing')).toBe('SCANNING')
    expect(deriveOperationalState(true, 'e4-scan', 'paused')).toBe('PAUSED')
    expect(deriveOperationalState(true, 'e5-result', 'idle')).toBe('RESULT')
    expect(deriveOperationalState(true, 'e6-export', 'idle')).toBe('EXPORTING')
    expect(deriveOperationalState(true, 'e7-replay', 'idle')).toBe('REPLAY')
    expect(deriveOperationalState(true, 'e7-replay', 'idle', 'playing')).toBe('REPLAY_PLAYING')
    expect(deriveOperationalState(true, 'e7-replay', 'idle', 'paused')).toBe('REPLAY_PAUSED')
    expect(deriveOperationalState(true, 'e7-replay', 'idle', 'completed')).toBe('REPLAY_COMPLETED')
  })

  it('aceita START apenas em CONFIGURING com cenário', () => {
    expect(guardOperatorCommand('START', 'CONFIGURING', true).accepted).toBe(true)
    expect(guardOperatorCommand('START', 'CONFIGURING', false).accepted).toBe(false)
    for (const state of ['READY', 'SCANNING', 'PAUSED', 'RESULT'] as OperationalState[]) {
      expect(guardOperatorCommand('START', state, true).accepted).toBe(false)
    }
  })

  it('guarda PAUSE, RESUME e ABORT pelo estado da aquisição', () => {
    expect(guardOperatorCommand('PAUSE', 'SCANNING', true).accepted).toBe(true)
    expect(guardOperatorCommand('PAUSE', 'READY', true).accepted).toBe(false)
    expect(guardOperatorCommand('RESUME', 'PAUSED', true).accepted).toBe(true)
    expect(guardOperatorCommand('RESUME', 'SCANNING', true).accepted).toBe(false)
    expect(guardOperatorCommand('ABORT', 'SCANNING', true).accepted).toBe(true)
    expect(guardOperatorCommand('ABORT', 'PAUSED', true).accepted).toBe(true)
    expect(guardOperatorCommand('ABORT', 'READY', true).accepted).toBe(false)
    expect(guardOperatorCommand('PAUSE', 'REPLAY_PLAYING', true).accepted).toBe(true)
    expect(guardOperatorCommand('RESUME', 'REPLAY_PAUSED', true).accepted).toBe(true)
    expect(guardOperatorCommand('PAUSE', 'REPLAY_COMPLETED', true).accepted).toBe(false)
    expect(guardOperatorCommand('ABORT', 'REPLAY_PLAYING', true).accepted).toBe(false)
  })

  it('guarda REPLAY e EXPORT sem alterar estado', () => {
    expect(guardOperatorCommand('REPLAY', 'READY', false).accepted).toBe(true)
    expect(guardOperatorCommand('REPLAY', 'RESULT', true).accepted).toBe(true)
    expect(guardOperatorCommand('REPLAY', 'RESULT', false).accepted).toBe(false)
    expect(guardOperatorCommand('REPLAY', 'CONFIGURING', true).accepted).toBe(false)
    expect(guardOperatorCommand('EXPORT', 'RESULT', true).accepted).toBe(true)
    expect(guardOperatorCommand('EXPORT', 'READY', true)).toMatchObject({ accepted: false, reason: expect.stringContaining('SEM RESULTADO') })
  })
})
