import {useQuery} from '@tanstack/react-query';
import {Link} from 'react-router-dom';
import {ReceiptText,Plus,Check} from 'lucide-react';
import {api} from '../../api/client';
import type {Receipt} from '../../types';
import {money,date} from '../../utils/format';
import {PageTitle,Loading,ErrorState,Empty} from '../../components/ui';
export default function Receipts(){const q=useQuery({queryKey:['receipts'],queryFn:()=>api<Receipt[]>('/receipts')});return <div className="narrow"><PageTitle eyebrow="EVERY SHOP TELLS A STORY" title="Your receipts." action={<Link className="button" to="/receipts/new"><Plus size={18}/>Add receipt</Link>}></PageTitle>{q.error?<ErrorState error={q.error} retry={()=>q.refetch()}/>:!q.data?<Loading/>:q.data.length?<div className="receipt-list">{q.data.map(r=><Link className="panel receipt-card" key={r.id} to={`/receipts/${r.id}`}><span className="product-icon"><ReceiptText size={26}/></span><div className="grow"><h3>{r.storeName||'Receipt'}</h3><span className="fine">{date(r.purchasedAt)}{r.mocked?' · Mock extraction':''}</span></div><div className="align-right"><strong>{money(r.total)}</strong><span className={'badge '+(r.status==='CONFIRMED'?'full_match':'partial_or_unknown')}>{r.status==='CONFIRMED'?<Check size={13}/>:null}{r.status==='CONFIRMED'?'Saved':'Draft'}</span></div></Link>)}</div>:<Empty title="Your next shop can teach your twin"><p>Upload a receipt. It saves automatically.</p><Link className="button" to="/receipts/new">Add your first receipt</Link></Empty>}</div>}
