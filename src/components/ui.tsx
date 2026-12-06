import { LoadingSkeleton, type LoadingLayout } from "./LoadingSkeleton";
import { AlertCircle, LoaderCircle, Milk, Egg, Wheat, Wine, ShoppingBasket, Check, X } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Coverage } from '../types';
export function Loading({label='Getting things ready…',layout='list'}:{label?:string;layout?:LoadingLayout}){return <LoadingSkeleton label={label} layout={layout}/>;}
export function ErrorState({error,retry}:{error:unknown;retry?:()=>void}){return <div role="alert" className="error"><AlertCircle size={20}/><span>{error instanceof Error?error.message:'Something went wrong.'}</span>{retry&&<button className="button secondary small" onClick={retry}>Try again</button>}</div>}
export function Notice({children}:{children:ReactNode}){return <div className="notice"><AlertCircle size={18}/><span>{children}</span></div>}
export const coverageLabels:Record<Coverage,string>={FULL_MATCH:'Complete verified basket',ESTIMATED_COMPLETE:'Complete · includes estimates',PARTIAL_OR_UNKNOWN:'Partial · prices unknown',CONFIRMED_MISSING:'Confirmed missing item'};
export function CoverageBadge({coverage}:{coverage:Coverage}){return <span className={'badge '+coverage.toLowerCase()}>{coverage==='FULL_MATCH'?<Check size={14}/>:coverage==='CONFIRMED_MISSING'?<X size={14}/>:<AlertCircle size={14}/>} {coverageLabels[coverage]}</span>}
export function ProductIcon({category='other'}:{category?:string}){const Icon=({cola:Wine,milk:Milk,eggs:Egg,bread:Wheat} as Record<string,typeof Milk>)[category]||ShoppingBasket;return <span className={'product-icon '+category}><Icon size={28} strokeWidth={1.4}/></span>}
export function Empty({title,children}:{title:string;children?:ReactNode}){return <div className="empty"><ShoppingBasket size={38}/><h3>{title}</h3>{children}</div>}
export function PageTitle({eyebrow,title,children,action}:{eyebrow?:string;title:string;children?:ReactNode;action?:ReactNode}){return <div className="page-title"><div>{eyebrow&&<p className="eyebrow">{eyebrow}</p>}<h1>{title}</h1>{children&&<p className="muted">{children}</p>}</div>{action}</div>}
export function Stepper({step}:{step:number}){return <div className="stepper">{['Your list','Your products','Best basket'].map((s,i)=><span key={s} className={i<=step?'active':''}><b>{i<step?<Check size={13}/>:i+1}</b>{s}</span>)}</div>}
