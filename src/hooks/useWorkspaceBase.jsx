import React, { createContext, useContext } from 'react';

const WorkspaceBaseContext = createContext('');

/** Tells a dashboard which address it is served from, e.g. `/finance/<user-id>`. */
export function WorkspaceBaseProvider({ base, children }) {
  return <WorkspaceBaseContext.Provider value={base}>{children}</WorkspaceBaseContext.Provider>;
}

export function useWorkspaceBase() {
  return useContext(WorkspaceBaseContext);
}
