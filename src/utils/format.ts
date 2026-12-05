export const money=(value:number|null|undefined)=>value==null?'Price unknown':new Intl.NumberFormat('hu-HU',{style:'currency',currency:'HUF',maximumFractionDigits:0}).format(value);
export const date=(value:string|undefined|null)=>value?new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeZone:'Europe/Budapest'}).format(new Date(value)):'Not yet';
export const packageLabel=(p:{packageAmount:number;packageUnit:string;multipack:number})=>`${p.multipack>1?p.multipack+' × ':''}${p.packageAmount} ${p.packageUnit.toLowerCase()}`;
