import { createContext, useContext, type ReactNode } from 'react'

const EmbeddedInOperatorTabletContext = createContext(false)

export function SimulatorPresentationProvider({
  embeddedInOperatorTablet,
  children,
}: {
  embeddedInOperatorTablet: boolean
  children: ReactNode
}) {
  return (
    <EmbeddedInOperatorTabletContext.Provider value={embeddedInOperatorTablet}>
      {children}
    </EmbeddedInOperatorTabletContext.Provider>
  )
}

export function useEmbeddedInOperatorTablet() {
  return useContext(EmbeddedInOperatorTabletContext)
}
