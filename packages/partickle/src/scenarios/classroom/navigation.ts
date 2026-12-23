import { createContext, useContext } from 'react';

import type { ClassroomDocumentId } from './types';

export interface ClassroomNavigation {
    readonly openDocument: (id: ClassroomDocumentId, hash?: string) => void;
}

const ClassroomNavigationContext = createContext<ClassroomNavigation>({
    openDocument: () => {},
});

export const ClassroomNavigationProvider = ClassroomNavigationContext.Provider;

export function useClassroomNavigation(): ClassroomNavigation {
    return useContext(ClassroomNavigationContext);
}
