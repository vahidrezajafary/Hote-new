import { createContext, useContext, useRef, type ReactNode } from 'react';

const ActivePanel = createContext(true);
export function PanelActivity({ active, children }: { active: boolean; children: ReactNode }) {
  const parent = useContext(ActivePanel);
  return <ActivePanel.Provider value={parent && active}><div hidden={!active}>{children}</div></ActivePanel.Provider>;
}
// A stable ref lets an existing timer pause without restarting the editor's
// initialization effects (which could otherwise overwrite an unsaved draft).
export function usePanelActivity() {
  const active = useContext(ActivePanel);
  const ref = useRef(active); ref.current = active;
  return ref;
}
