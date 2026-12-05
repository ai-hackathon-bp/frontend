import {X} from 'lucide-react';
import type {ReactNode} from 'react';
export function MapBottomSheet({title,children,onClose}:{title:string;children:ReactNode;onClose:()=>void}){return <div className="sheet-backdrop" onClick={onClose}><section className="basket-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={e=>e.stopPropagation()}><div className="sheet-heading"><div><p className="eyebrow">A CLOSER LOOK</p><h2>{title}</h2></div><button autoFocus className="icon-button" aria-label="Close store details" onClick={onClose}><X/></button></div>{children}</section></div>}
