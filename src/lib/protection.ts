import type { SyntheticEvent } from 'react';
import protectedDesigns from '../data/protected-designs.json';

/** Ajwaa's own designs. See scripts/protect-designs.mjs for how one joins the list. */
export function isProtected(id: string) {
  return id in protectedDesigns;
}

const block = (event: SyntheticEvent) => event.preventDefault();

/** Spread on an element whose artwork must not be saved or dragged out. */
export const artworkGuard = { onContextMenu: block, onDragStart: block, 'data-protected': '' };
