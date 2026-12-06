import {describe,it,expect,vi} from 'vitest';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import {afterEach} from 'vitest';
import {CoverageBadge,Loading,ErrorState} from './ui';
import {StoreResultCard} from '../features/store-comparison/StoreResultsList';
import type {Basket} from '../types';
afterEach(cleanup);
const basket:Basket={store:{id:4,name:'Demo D',chain:'Tesco',address:'Synthetic address',latitude:47.5,longitude:19,distanceKm:1.2,synthetic:true},lines:[],coverage:'PARTIAL_OR_UNKNOWN',total:null,knownSubtotal:1990,confirmedSubtotal:1990,depositTotal:100,matchedItems:4,unmatchedItems:0,pricedItems:2,uncertainItems:2,preferenceMatches:1,itemCount:4,coveragePercent:50,stockCertainty:'Stock not verified.',priceFreshness:'Some prices unknown',savings:null};
describe('Honest basket presentation',()=>{
 it('labels every coverage state in text',()=>{render(<><CoverageBadge coverage="FULL_MATCH"/><CoverageBadge coverage="PARTIAL_OR_UNKNOWN"/><CoverageBadge coverage="CONFIRMED_MISSING"/></>);expect(screen.getByText('Complete verified basket')).toBeVisible();expect(screen.getByText('Partial · prices unknown')).toBeVisible();expect(screen.getByText('Confirmed missing item')).toBeVisible();});
 it('shows a partial subtotal without a savings claim',()=>{render(<StoreResultCard basket={basket} selected={false} best={false} onSelect={()=>{}} onDetails={()=>{}}/>);expect(screen.getByText('Known subtotal')).toBeVisible();expect(screen.getByRole('button',{name:'Select Demo D'})).toHaveAccessibleDescription(/Known subtotal.*2 of 4 items priced.*1.2 km away/);expect(screen.getByLabelText('2/4 items priced')).toBeVisible();expect(screen.queryByText(/Save/)).not.toBeInTheDocument();});
 it('synchronizes card selection and details action',()=>{const select=vi.fn(),details=vi.fn();render(<StoreResultCard basket={basket} selected best={false} onSelect={select} onDetails={details}/>);fireEvent.click(screen.getByRole('button',{name:/^View basket at /}));expect(select).toHaveBeenCalledOnce();expect(details).toHaveBeenCalledOnce();expect(screen.getByTestId('store-4')).toHaveClass('selected');});
 it('renders loading and a usable retry action',()=>{const retry=vi.fn();render(<><Loading label="Finding products…"/><ErrorState error={new Error('Offline')} retry={retry}/></>);expect(screen.getByText('Finding products…')).toBeVisible();expect(screen.getByRole('alert')).toHaveTextContent('Offline');fireEvent.click(screen.getByText('Try again'));expect(retry).toHaveBeenCalledOnce();});
});
