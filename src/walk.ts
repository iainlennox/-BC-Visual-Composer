import { createContext, useContext } from 'react';

/**
 * Start a walkthrough from one procedure of a loaded extension (file as in ExtObjectInfo.file, and a
 * line in the procedure). Returns a reason when it can't. Provided by App.
 */
export type WalkFrom = (slug: string, file: string, line: number) => string | null;

export const WalkContext = createContext<WalkFrom | null>(null);
export const useWalkFrom = () => useContext(WalkContext);
