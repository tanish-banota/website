export type EntryState = { ready: boolean; requested: boolean; entered: boolean };
export type EntryAction = 'loading' | 'ready' | 'request' | 'leave' | 'retry';
export const initialEntry: EntryState = { ready: false, requested: false, entered: false };
export function townEntry(state: EntryState, action: EntryAction): EntryState {
  switch (action) {
    case 'loading': return { ...state, ready: false };
    case 'ready': return { ...state, ready: true, entered: state.requested || state.entered };
    case 'request': return { ...state, requested: true, entered: state.ready };
    case 'leave': return { ...state, requested: false, entered: state.ready };
    case 'retry': return initialEntry;
  }
}
export const melody = ['ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowLeft'] as const;
export type NoteKey = typeof melody[number];
export function advanceMelody(progress: number, key: NoteKey) {
  return progress === melody.length ? progress : melody[progress] === key ? progress + 1 : 0;
}
