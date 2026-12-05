import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,cleanup} from '@testing-library/react';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {MemoryRouter} from 'react-router-dom';
import Twin from './Twin';
import {api} from '../../api/client';
vi.mock('../../api/client',()=>({api:vi.fn()}));afterEach(cleanup);
it('renders real observation counts and receipt evidence',async()=>{vi.mocked(api).mockImplementation(async path=>path==='/digital-twin'?{preferences:[{id:3,productId:2,productName:'Pepsi Max 1.5 L',categoryId:'cola',brand:'Pepsi',source:'INFERRED',score:3.1,confidence:.7,observationCount:3,evidenceReceiptIds:[7,8,9]}],summary:{receiptCount:5,averageSpending:637,totalSpending:3185},twin:{version:5},rejections:[],confidenceNote:'Heuristic confidence'}:[]);render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><Twin/></MemoryRouter></QueryClientProvider>);expect((await screen.findAllByText('Pepsi Max 1.5 L')).length).toBeGreaterThan(0);expect(screen.getByText('3 confirmed receipts · 70% heuristic confidence')).toBeVisible();expect(screen.getByRole('link',{name:'Receipt #7',hidden:true})).toHaveAttribute('href','/receipts/7');});
