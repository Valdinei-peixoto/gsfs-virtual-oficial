import { ActionCard, Chip } from '../../ui'
import { Screen } from '../shell/Screen'
import { useSimulator } from '../store'
import { useEmbeddedInOperatorTablet } from '../presentation'
import './E2Menu.css'

const actions = [
  {
    k: '01',
    name: 'NOVA OPERAÇÃO',
    desc: 'Configurar solo, área, modalidade e cenário, e iniciar a varredura.',
    step: 'e3-setup' as const,
  },
  {
    k: '02',
    name: 'REPLAY',
    desc: 'Reproduzir uma sessão de varredura já gravada (GSFS_RECORD).',
    step: 'e7-replay' as const,
  },
]

export function E2Menu() {
  const embeddedInOperatorTablet = useEmbeddedInOperatorTablet()
  const goTo = useSimulator((s) => s.goTo)
  const openReplayList = useSimulator((s) => s.openReplayList)
  const gnssStatus = useSimulator((s) => s.gnssStatus)
  const statusItems: [string, string][] = [
    ['SISTEMA', 'PRONTO'], ['BATERIA', '98%'], ['SENSORES', '4 / 4 OK'], ['GNSS', gnssStatus],
  ]

  return (
    <Screen
      title="MENU PRINCIPAL"
      subtitle="GROUND SCANNING FUSION SYSTEM"
      meta={['MODO: PRONTO', `GNSS: ${gnssStatus}`]}
    >
      <div className="e2-body">
        {/* Logo (símbolo, sem tipografia) */}
        <img className="e2-logo" src={import.meta.env.BASE_URL + 'logos/GSFS_Logo_Icon_RGB.svg'} alt="GSFS" />

        {/* Boas-vindas */}
        <div className="e2-welcome">
          <div className="e2-welcome-title">GSFS VIRTUAL</div>
          <div className="e2-welcome-sub">Selecione uma ação para começar</div>
        </div>

        {/* Cards de ação */}
        {embeddedInOperatorTablet ? (
          <div className="e2-tablet-guide" aria-label="Comandos disponíveis no console do tablet">
            <div><span>F1</span><strong>NOVA OPERAÇÃO</strong><small>Configurar missão e cenário</small></div>
            <div><span>F2</span><strong>REPLAY</strong><small>Abrir registros gravados</small></div>
          </div>
        ) : (
          <div className="e2-actions">
            {actions.map((a) => (
              <ActionCard
                key={a.k}
                index={a.k}
                title={a.name}
                description={a.desc}
                onClick={() => (a.step === 'e7-replay' ? openReplayList() : goTo(a.step))}
              />
            ))}
          </div>
        )}

        {/* Status inferior */}
        <div className="e2-status">
          {statusItems.map(([label, value]) => (
            <Chip key={label}>
              <span className="e2-status-dot" aria-hidden="true" />
              {label}: <strong>{value}</strong>
            </Chip>
          ))}
        </div>
      </div>
    </Screen>
  )
}
