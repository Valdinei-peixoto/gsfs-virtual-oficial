import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { GSFSOperatorTablet } from './GSFSOperatorTablet'
import { useSimulator } from '../store'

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
    expect(screen.getByText(/START \/ F2/)).toBeTruthy()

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

  it('mostra feedback quando START é rejeitado no estado atual', () => {
    render(<GSFSOperatorTablet />)
    powerOn()
    act(() => useSimulator.getState().goTo('e2-menu'))
    fireEvent.click(screen.getByRole('button', { name: /START/ }))
    expect(screen.getByRole('alert').textContent).toContain('START INDISPONÍVEL')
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

  it('rejeita PAUSE fora da varredura sem alterar o estado', () => {
    render(<GSFSOperatorTablet />)
    powerOn()
    act(() => useSimulator.getState().goTo('e2-menu'))
    fireEvent.click(screen.getByRole('button', { name: 'PAUSE' }))
    expect(screen.getByRole('alert').textContent).toContain('PAUSE INDISPONÍVEL')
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
    act(() => useSimulator.setState({ gnssStatus: 'FIX' }))
    expect(container.querySelector('[data-tone="warning"]')?.classList.contains('is-on')).toBe(false)
  })
})
