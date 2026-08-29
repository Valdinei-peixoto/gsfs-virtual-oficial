import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { GSFSOperatorTablet } from './GSFSOperatorTablet'
import { useSimulator } from '../store'
import { READY_SENSOR_STATES } from '../sensors/sensorStateEngine'

beforeEach(() => useSimulator.getState().reset())
afterEach(() => cleanup())

function powerOn() {
  fireEvent.click(screen.getByRole('button', { name: /POWER/ }))
}

describe('GSFSOperatorTablet', () => {
  it('renderiza a moldura do tablet e inicia desligado', () => {
    render(<GSFSOperatorTablet />)
    expect(screen.getByLabelText('GSFS Operator Tablet')).toBeTruthy()
    expect(screen.getByText('CONSOLE DESENERGIZADO')).toBeTruthy()
  })

  it('POWER energiza o MainDisplay com a E1', () => {
    render(<GSFSOperatorTablet />)
    powerOn()
    expect(screen.getByText('INICIALIZANDO NÚCLEO GSFS')).toBeTruthy()
  })

  it('acompanha a transição E1 → E2 dentro do MainDisplay', () => {
    render(<GSFSOperatorTablet />)
    powerOn()
    act(() => useSimulator.getState().goTo('e2-menu'))
    expect(screen.getByText('MENU PRINCIPAL')).toBeTruthy()
  })

  it('START inicia missão configurada', () => {
    render(<GSFSOperatorTablet />)
    powerOn()
    act(() => useSimulator.setState({ step: 'e3-setup', selectedScenarioId: 'c1' }))
    fireEvent.click(screen.getByRole('button', { name: /START/ }))
    expect(useSimulator.getState().step).toBe('e4-scan')
  })

  it('ABORT encerra uma varredura ativa', () => {
    render(<GSFSOperatorTablet />)
    powerOn()
    act(() => useSimulator.setState({ step: 'e4-scan', selectedScenarioId: 'c1' }))
    fireEvent.click(screen.getByRole('button', { name: 'ABORT' }))
    expect(useSimulator.getState().step).toBe('e2-menu')
  })

  it('REPLAY usa a ação existente do menu', () => {
    render(<GSFSOperatorTablet />)
    powerOn()
    act(() => useSimulator.getState().goTo('e2-menu'))
    fireEvent.click(screen.getByRole('button', { name: 'REPLAY' }))
    expect(useSimulator.getState().step).toBe('e7-replay')
  })

  it('F1 NOVA OP. conecta o menu embedded à configuração', () => {
    render(<GSFSOperatorTablet />)
    powerOn()
    act(() => useSimulator.getState().goTo('e2-menu'))
    fireEvent.click(screen.getByRole('button', { name: 'NOVA OP.' }))
    expect(useSimulator.getState().step).toBe('e3-setup')
  })

  it('remove CTAs internos concorrentes no modo embedded', () => {
    render(<GSFSOperatorTablet />)
    powerOn()

    act(() => useSimulator.setState({ step: 'e3-setup' }))
    expect(screen.queryByRole('button', { name: /Iniciar varredura/i })).toBeNull()
    expect(screen.queryByText(/BACK.*VOLTAR/)).toBeNull()
    expect(screen.queryByText(/SELECIONE UM CENÁRIO/)).toBeNull()

    act(() => useSimulator.setState({ step: 'e4-scan', selectedScenarioId: 'c1' }))
    expect(screen.queryByText('AÇÕES')).toBeNull()

    act(() => useSimulator.setState({ step: 'e5-result', selectedScenarioId: 'c1' }))
    expect(screen.queryByText('Exportar →')).toBeNull()
    expect(screen.queryByText('Nova operação')).toBeNull()
    expect(screen.getByText('F3')).toBeTruthy()
  })

  it('EXPORT usa a ação existente no resultado', () => {
    render(<GSFSOperatorTablet />)
    powerOn()
    act(() => useSimulator.setState({ step: 'e5-result', selectedScenarioId: 'c1' }))
    fireEvent.click(screen.getByRole('button', { name: 'EXPORTAR' }))
    expect(useSimulator.getState().step).toBe('e6-export')
  })

  it('mantém controles operacionais disabled quando o tablet está desligado', () => {
    render(<GSFSOperatorTablet />)
    expect(screen.getByRole('button', { name: /START/ }).hasAttribute('disabled')).toBe(true)
  })

  it('envia PAUSE para a aquisição existente', () => {
    render(<GSFSOperatorTablet />)
    powerOn()
    act(() => useSimulator.setState({ step: 'e4-scan', selectedScenarioId: 'c1', scanPlayback: 'playing' }))
    fireEvent.click(screen.getByRole('button', { name: 'PAUSE' }))
    expect(useSimulator.getState().scanPlayback).toBe('paused')
  })

  it('mostra START disabled quando o estado é inválido', () => {
    render(<GSFSOperatorTablet />)
    powerOn()
    act(() => useSimulator.getState().goTo('e2-menu'))
    expect(screen.getByRole('button', { name: /START/ }).hasAttribute('disabled')).toBe(true)
    expect(useSimulator.getState().step).toBe('e2-menu')
  })

  it('deriva POWER, READY e RECORD do estado real', () => {
    const { container } = render(<GSFSOperatorTablet />)
    powerOn()
    expect(container.querySelector('[data-tone="power"]')?.classList.contains('is-on')).toBe(true)
    act(() => useSimulator.setState({ step: 'e4-scan', selectedScenarioId: 'c1' }))
    expect(container.querySelector('[data-tone="record"]')?.classList.contains('is-on')).toBe(true)
  })

  it('mostra feedback aceito ao iniciar e muda para SCANNING', () => {
    const { container } = render(<GSFSOperatorTablet />)
    powerOn()
    act(() => useSimulator.setState({ step: 'e3-setup', selectedScenarioId: 'c1' }))
    fireEvent.click(screen.getByRole('button', { name: /START/ }))
    expect(screen.getByRole('status').textContent).toContain('VARREDURA INICIADA')
    expect(container.querySelector('[data-operational-state="SCANNING"]')).toBeTruthy()
    expect(screen.getByRole('button', { name: /START/ }).hasAttribute('disabled')).toBe(true)
  })

  it('mostra PAUSE disabled fora da varredura', () => {
    render(<GSFSOperatorTablet />)
    powerOn()
    act(() => useSimulator.getState().goTo('e2-menu'))
    expect(screen.getByRole('button', { name: 'PAUSE' }).hasAttribute('disabled')).toBe(true)
    expect(useSimulator.getState().step).toBe('e2-menu')
  })

  it('troca PAUSE por RESUME e mantém RECORD em modo pausado', () => {
    const { container } = render(<GSFSOperatorTablet />)
    powerOn()
    act(() => useSimulator.setState({ step: 'e4-scan', selectedScenarioId: 'c1', scanPlayback: 'playing' }))
    fireEvent.click(screen.getByRole('button', { name: 'PAUSE' }))
    expect(screen.getByRole('button', { name: 'RESUME' })).toBeTruthy()
    expect(container.querySelector('[data-tone="record"]')?.getAttribute('data-mode')).toBe('paused')
    fireEvent.click(screen.getByRole('button', { name: 'RESUME' }))
    expect(useSimulator.getState().scanPlayback).toBe('playing')
    expect(screen.getByRole('status').textContent).toContain('VARREDURA RETOMADA')
  })

  it('deriva GNSS e WARNING da leitura publicada pela varredura', () => {
    const { container } = render(<GSFSOperatorTablet />)
    powerOn()
    act(() => useSimulator.setState({ step: 'e4-scan', selectedScenarioId: 'c1', scanPlayback: 'playing', gnssStatus: 'NO FIX' }))
    expect(container.querySelector('[data-tone="gnss"]')?.getAttribute('data-mode')).toBe('no-fix')
    expect(container.querySelector('[data-tone="warning"]')?.classList.contains('is-on')).toBe(true)
    act(() => useSimulator.setState({ gnssStatus: 'FIX', sensorStates: { ...READY_SENSOR_STATES, gpr: 'ACQUIRING', emi: 'ACQUIRING', imu: 'ACQUIRING', gnss: 'ACQUIRING' } }))
    expect(container.querySelector('[data-tone="warning"]')?.classList.contains('is-on')).toBe(false)
  })

  it('mostra ABORT disabled sem operação ativa', () => {
    render(<GSFSOperatorTablet />)
    powerOn()
    act(() => useSimulator.getState().goTo('e2-menu'))
    expect(screen.getByRole('button', { name: 'ABORT' }).hasAttribute('disabled')).toBe(true)
    expect(screen.getByRole('button', { name: 'MENU' }).hasAttribute('disabled')).toBe(true)
  })

  it('não duplica hardkeys nas softkeys de CONFIGURING, SCANNING, EXPORTING e REPLAY', () => {
    const { container } = render(<GSFSOperatorTablet />)
    powerOn()
    act(() => useSimulator.setState({ step: 'e3-setup', selectedScenarioId: 'c1' }))
    expect(container.querySelector('.gsfs-tablet-softkeys')?.querySelectorAll('button')).toHaveLength(0)
    act(() => useSimulator.setState({ step: 'e4-scan', scanPlayback: 'playing' }))
    expect(container.querySelector('.gsfs-tablet-softkeys')?.querySelectorAll('button')).toHaveLength(0)
    act(() => useSimulator.setState({ step: 'e6-export', scanPlayback: 'idle' }))
    expect(container.querySelector('.gsfs-tablet-softkeys')?.querySelectorAll('button')).toHaveLength(0)
    act(() => useSimulator.setState({ step: 'e7-replay', replayTarget: null }))
    expect(container.querySelector('.gsfs-tablet-softkeys')?.querySelectorAll('button')).toHaveLength(0)
  })

  it('mantém somente comandos contextuais nas softkeys de RESULT', () => {
    const { container } = render(<GSFSOperatorTablet />)
    powerOn()
    act(() => useSimulator.setState({ step: 'e5-result', selectedScenarioId: 'c1' }))
    const labels = Array.from(container.querySelectorAll('.gsfs-tablet-softkeys button')).map((button) => button.textContent)
    expect(labels).toEqual(['NOVA OP.', 'REPLAY', 'EXPORTAR'])
  })

  it('define RECORD pulsante em SCANNING, estático em PAUSED e apagado em RESULT', () => {
    const { container } = render(<GSFSOperatorTablet />)
    powerOn()
    act(() => useSimulator.setState({ step: 'e4-scan', selectedScenarioId: 'c1', scanPlayback: 'playing' }))
    const record = container.querySelector('[data-tone="record"]')
    expect(record?.classList.contains('is-on')).toBe(true)
    expect(record?.getAttribute('data-mode')).toBe('recording')
    act(() => useSimulator.setState({ scanPlayback: 'paused' }))
    expect(record?.classList.contains('is-on')).toBe(true)
    expect(record?.getAttribute('data-mode')).toBe('paused')
    act(() => useSimulator.setState({ step: 'e5-result', scanPlayback: 'idle' }))
    expect(record?.classList.contains('is-on')).toBe(false)
  })

  it('reflete visualmente os guards nos hardkeys por estado operacional', () => {
    render(<GSFSOperatorTablet />)
    powerOn()
    const disabled = (name: string) => screen.getByRole('button', { name }).hasAttribute('disabled')

    act(() => useSimulator.setState({ step: 'e3-setup', selectedScenarioId: 'c1' }))
    expect([disabled('MENU'), disabled('BACK'), disabled('START'), disabled('PAUSE'), disabled('ABORT')]).toEqual([false, false, false, true, true])

    act(() => useSimulator.setState({ step: 'e4-scan', scanPlayback: 'playing' }))
    fireEvent.click(screen.getByRole('button', { name: 'PAUSE' }))
    expect([disabled('MENU'), disabled('BACK'), disabled('START'), disabled('RESUME'), disabled('ABORT')]).toEqual([true, true, true, false, false])

    act(() => useSimulator.setState({ step: 'e5-result', scanPlayback: 'idle' }))
    expect([disabled('MENU'), disabled('BACK'), disabled('START'), disabled('PAUSE'), disabled('ABORT')]).toEqual([false, false, true, true, true])

    act(() => useSimulator.setState({ step: 'e7-replay', replayTarget: null }))
    expect([disabled('MENU'), disabled('BACK'), disabled('START'), disabled('PAUSE'), disabled('ABORT')]).toEqual([false, false, true, true, true])
  })

  it('Replay publica GNSS e WARNING a partir da telemetria histórica', async () => {
    const { container } = render(<GSFSOperatorTablet />)
    powerOn()
    act(() => useSimulator.setState({ step: 'e7-replay', selectedScenarioId: 'c1', replayTarget: 'c1', gnssStatus: 'FIX' }))
    await waitFor(() => expect(useSimulator.getState().gnssStatus).toBe('NO FIX'))
    expect(container.querySelector('[data-tone="gnss"]')?.getAttribute('data-mode')).toBe('no-fix')
    expect(container.querySelector('[data-tone="warning"]')?.classList.contains('is-on')).toBe(true)
  })

  it('remove VOLTAR interno do Replay embedded e preserva BACK como retorno', async () => {
    render(<GSFSOperatorTablet />)
    powerOn()
    act(() => useSimulator.setState({ step: 'e7-replay', selectedScenarioId: 'c1', replayTarget: 'c1' }))
    await waitFor(() => expect(useSimulator.getState().replayPlayback).toBe('playing'))
    expect(screen.queryByLabelText('Voltar às gravações')).toBeNull()
    expect(screen.getByRole('button', { name: 'BACK' }).hasAttribute('disabled')).toBe(false)
  })

  it('habilita PAUSE no Replay, congela a telemetria e muda para RESUME', async () => {
    const { container } = render(<GSFSOperatorTablet />)
    powerOn()
    act(() => useSimulator.setState({ step: 'e7-replay', selectedScenarioId: 'c1', replayTarget: 'c1' }))
    await waitFor(() => expect(useSimulator.getState().replayPlayback).toBe('playing'))
    const pause = screen.getByRole('button', { name: 'PAUSE' })
    expect(pause.hasAttribute('disabled')).toBe(false)
    fireEvent.click(pause)
    await waitFor(() => expect(useSimulator.getState().replayPlayback).toBe('paused'))
    expect(screen.getByRole('button', { name: 'RESUME' })).toBeTruthy()
    expect(screen.getByRole('status').textContent).toContain('REPLAY PAUSADO')
    expect(container.querySelector('[data-tone="record"]')?.classList.contains('is-on')).toBe(false)

    const frozen = useSimulator.getState().replayTelemetry
    const frozenGnss = useSimulator.getState().gnssStatus
    const frozenWarning = container.querySelector('[data-tone="warning"]')?.classList.contains('is-on')
    await new Promise((resolve) => window.setTimeout(resolve, 120))
    expect(useSimulator.getState().replayTelemetry).toEqual(frozen)
    expect(useSimulator.getState().gnssStatus).toBe(frozenGnss)
    expect(container.querySelector('[data-tone="warning"]')?.classList.contains('is-on')).toBe(frozenWarning)
  })

  it('RESUME continua o Replay do mesmo ponto sem reiniciar', async () => {
    render(<GSFSOperatorTablet />)
    powerOn()
    act(() => useSimulator.setState({ step: 'e7-replay', selectedScenarioId: 'c1', replayTarget: 'c1' }))
    await waitFor(() => expect(useSimulator.getState().replayTelemetry).not.toBeNull())
    fireEvent.click(screen.getByRole('button', { name: 'PAUSE' }))
    await waitFor(() => expect(useSimulator.getState().replayPlayback).toBe('paused'))
    const pausedAt = useSimulator.getState().replayTelemetry?.elapsedSec ?? 0
    fireEvent.click(screen.getByRole('button', { name: 'RESUME' }))
    await waitFor(() => expect(useSimulator.getState().replayPlayback).toBe('playing'))
    expect(screen.getByRole('status').textContent).toContain('REPLAY RETOMADO')
    await waitFor(() => expect(useSimulator.getState().replayTelemetry!.elapsedSec).toBeGreaterThan(pausedAt))
  })

  it('desabilita PAUSE em Replay concluído', () => {
    render(<GSFSOperatorTablet />)
    powerOn()
    act(() => useSimulator.setState({
      step: 'e7-replay', replayTarget: null, replayPlayback: 'completed',
      replayTelemetry: { elapsedSec: 95, durationSec: 95, progress: 100, detections: 2, logEntries: 6, sensorStates: READY_SENSOR_STATES },
    }))
    expect(screen.getByRole('button', { name: 'PAUSE' }).hasAttribute('disabled')).toBe(true)
    expect(screen.getByText('CONCLUÍDO')).toBeTruthy()
  })

  it('faixa contextual do Replay usa dados reais e não duplica hardkeys', () => {
    const { container } = render(<GSFSOperatorTablet />)
    powerOn()
    act(() => useSimulator.setState({
      step: 'e7-replay', replayTarget: null, replayPlayback: 'paused',
      replayTelemetry: { elapsedSec: 42, durationSec: 95, progress: 44, detections: 1, logEntries: 3, sensorStates: READY_SENSOR_STATES },
    }))
    expect(screen.getByText('PAUSADO')).toBeTruthy()
    expect(screen.getByText('1×')).toBeTruthy()
    expect(screen.getByText('00:42 / 01:35')).toBeTruthy()
    expect(screen.getByText('44%')).toBeTruthy()
    expect(container.querySelector('.gsfs-tablet-softkeys')?.querySelectorAll('button')).toHaveLength(0)
  })
})
