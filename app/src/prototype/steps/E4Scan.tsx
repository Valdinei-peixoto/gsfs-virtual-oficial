import { useState, useCallback, useEffect } from 'react'
import { Screen } from '../shell/Screen'
import { EdgeTab, Button } from '../../ui'
import { useSimulator } from '../store'
import { useScan } from '../sim/useScan'
import { useEmbeddedInOperatorTablet } from '../presentation'
import { ScanView } from '../sim/ScanView'
import { getScenario } from '../data/scenarios'
import './E4Scan.css'

export function E4Scan() {
  const embeddedInOperatorTablet = useEmbeddedInOperatorTablet()
  const goTo = useSimulator((s) => s.goTo)
  const abort = useSimulator((s) => s.abort)
  const selectedScenarioId = useSimulator((s) => s.selectedScenarioId)
  const scanCommand = useSimulator((s) => s.scanCommand)
  const clearScanCommand = useSimulator((s) => s.clearScanCommand)
  const setScanPlayback = useSimulator((s) => s.setScanPlayback)
  const setGnssStatus = useSimulator((s) => s.setGnssStatus)
  const setSensorStates = useSimulator((s) => s.setSensorStates)
  const scenarioId = selectedScenarioId ?? 'c1'
  const scenario = getScenario(scenarioId)

  const [sheet, setSheet] = useState(false)
  const [confirm, setConfirm] = useState<null | 'restart' | 'abort'>(null)

  const scan = useScan(scenarioId, { autostart: true })

  useEffect(() => {
    setGnssStatus(scan.gnss)
    setSensorStates(scan.sensorStates)
  }, [scan.gnss, scan.sensorStates, setGnssStatus, setSensorStates])

  // Ponte mínima do console físico para o controlador local já existente.
  // A timeline e o useScan continuam sendo a fonte de verdade da varredura.
  useEffect(() => {
    setScanPlayback('playing')
    return () => setScanPlayback('idle')
  }, [setScanPlayback])

  useEffect(() => {
    if (!scanCommand) return
    if (scanCommand.type === 'pause') {
      scan.pause()
      setScanPlayback('paused')
    } else if (scanCommand.type === 'play') {
      scan.play()
      setScanPlayback('playing')
    } else {
      scan.restart()
      setScanPlayback('playing')
    }
    clearScanCommand()
  }, [clearScanCommand, scanCommand, scan.pause, scan.play, scan.restart, setScanPlayback])

  // Ao fim da F2 (barra em 100%), uma breve consolidação e vai ao resultado —
  // sem esperar os 10s restantes da duração total.
  useEffect(() => {
    if (scan.progress < 100) return
    const id = setTimeout(() => goTo('e5-result'), 800)
    return () => clearTimeout(id)
  }, [scan.progress, goTo])

  const openSheet = useCallback(() => {
    scan.pause()
    setScanPlayback('paused')
    setSheet(true)
    setConfirm(null)
  }, [scan, setScanPlayback])

  const closeSheet = useCallback(() => {
    setSheet(false)
    setConfirm(null)
    scan.play()
    setScanPlayback('playing')
  }, [scan, setScanPlayback])

  const handleRestart = useCallback(() => {
    setSheet(false)
    setConfirm(null)
    scan.restart()
    setScanPlayback('playing')
  }, [scan, setScanPlayback])

  const handleAbort = useCallback(() => {
    abort()
  }, [abort])

  return (
    <Screen
      title="VARREDURA EM EXECUÇÃO"
      subtitle="GROUND SCANNING FUSION SYSTEM"
      meta={[
        `CENÁRIO: ${scenario.id.toUpperCase()} · ${scenario.name}`,
        `MODALIDADE: ${scenario.modality}`,
        `SOLO: ${scenario.soil}`,
      ]}
      edge={
        !embeddedInOperatorTablet && !sheet && !confirm ? (
          <EdgeTab side="right" onClick={openSheet} aria-label="Abrir menu de ações">AÇÕES</EdgeTab>
        ) : undefined
      }
    >
      <ScanView state={scan} />

      {/* Sheet lateral com as ações */}
      {!embeddedInOperatorTablet && sheet && (
        <>
          <div className="e4-overlay" onClick={closeSheet} />
          <div className="e4-sheet">
            <div className="e4-sheet-top">
              <span className="e4-sheet-title">Ações da varredura</span>
              <button className="e4-sheet-close" onClick={closeSheet} aria-label="Fechar">✕</button>
            </div>
            <div className="e4-sheet-actions">
              <button className="e4-sheet-btn" onClick={() => setConfirm('restart')}>
                <span className="e4-sheet-btn-t">↻ Reiniciar varredura</span>
                <small>Recomeça a operação do início (t=0).</small>
              </button>
              <button className="e4-sheet-btn e4-sheet-btn--danger" onClick={() => setConfirm('abort')}>
                <span className="e4-sheet-btn-t">⨯ Abortar varredura</span>
                <small>Encerra sem gerar GSFS_RECORD.</small>
              </button>
            </div>
          </div>
        </>
      )}

      {/* Modal de confirmação — centralizado na tela (sobre o sheet), por cenário */}
      {!embeddedInOperatorTablet && confirm && (
        <div className="e4-modal-overlay" onClick={() => setConfirm(null)}>
          <div className="e4-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            {confirm === 'restart' ? (
              <>
                <div className="e4-modal-h">Reiniciar varredura?</div>
                <p className="e4-modal-body">A varredura recomeçará do início (<strong>t=0</strong>) e o progresso atual será descartado.</p>
                <div className="e4-modal-actions">
                  <Button variant="ghost" onClick={() => setConfirm(null)}>Cancelar</Button>
                  <Button onClick={handleRestart}>Reiniciar varredura</Button>
                </div>
              </>
            ) : (
              <>
                <div className="e4-modal-h">Abortar varredura?</div>
                <p className="e4-modal-body">A varredura será encerrada e <strong>nenhum GSFS_RECORD será gerado</strong>. Esta ação não pode ser desfeita.</p>
                <div className="e4-modal-actions">
                  <Button variant="ghost" onClick={() => setConfirm(null)}>Continuar varredura</Button>
                  <Button variant="danger" onClick={handleAbort}>Abortar varredura</Button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </Screen>
  )
}
