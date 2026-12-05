import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ReceiptReview from './ReceiptReview';
import { api } from '../../api/client';
import type { Receipt } from '../../types';
vi.mock('../../api/client', () => ({ api: vi.fn() }));
afterEach(() => { cleanup(); vi.resetAllMocks(); });
const receipt: Receipt = {
  id: 8, version: 16, sessionId: null, storeId: null, storeName: 'Receipt test store',
  purchasedAt: '2026-12-01T12:00:00Z', total: 1000, status: 'REVIEW', mocked: false,
  provider: 'test', warning: '', fileId: null, notPurchased: [],
  items: [{ id: 9, rawDescription: 'Reviewed item', productId: null, quantity: 1,
    unitPrice: 1000, lineTotal: 1000, barcode: null, sessionItemId: null, matchStatus: 'UNKNOWN' }],
};
function open() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false }, mutations: { retry: false } } });
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={['/receipts/8']}><Routes><Route path="/receipts/:id" element={<ReceiptReview />} /></Routes></MemoryRouter></QueryClientProvider>);
}
describe('Receipt confirmation', () => {
  it('keeps a confirmation error visible after saving a new revision and retries with that revision', async () => {
    let saved = structuredClone(receipt), confirmations = 0;
    let finishFirst!: () => void;
    const patches: number[] = [], confirmedVersions: number[] = [];
    vi.mocked(api).mockImplementation(async (path, method = 'GET', body) => {
      if (path.startsWith('/products/search')) return [] as never;
      if (method === 'PATCH') {
        const review = body as Receipt;
        patches.push(review.version);
        saved = { ...saved, ...review, version: saved.version + 1 };
        return saved as never;
      }
      if (path.endsWith('/confirm')) {
        confirmedVersions.push((body as { version: number }).version);
        // Force confirmation to finish after the saved receipt has remounted its editor.
        if (++confirmations === 1) {
          await new Promise<void>(resolve => { finishFirst = resolve; });
          throw new Error('Receipt total must equal reviewed line totals (within 1 HUF rounding)');
        }
        return { ...saved, status: 'CONFIRMED', version: saved.version + 1 } as never;
      }
      return saved as never;
    });
    open();
    const check = await screen.findByRole('checkbox', { name: /I reviewed/ });
    fireEvent.click(check);
    fireEvent.click(screen.getByRole('button', { name: 'Confirm receipt' }));
    await waitFor(() => expect(confirmations).toBe(1));
    expect(screen.getByRole('button', { name: 'Confirm receipt' })).toBeDisabled();
    finishFirst();
    expect(await screen.findByRole('alert')).toHaveTextContent('Receipt total must equal reviewed line totals');
    fireEvent.click(screen.getByRole('checkbox', { name: /I reviewed/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm receipt' }));
    expect(await screen.findByRole('heading', { name: 'Your shopping preferences have been updated.' })).toBeVisible();
    expect(patches).toEqual([16, 17]);
    expect(confirmedVersions).toEqual([17, 18]);
  });
  it('explains mismatched totals, permits draft saves and respects the 1 HUF rounding boundary', async () => {
    let saved = { ...structuredClone(receipt), total: 1100.01 };
    vi.mocked(api).mockImplementation(async (path, method = 'GET', body) => {
      if (path.startsWith('/products/search')) return [] as never;
      if (method === 'PATCH') saved = { ...saved, ...(body as Receipt), version: saved.version + 1 };
      return saved as never;
    });
    open();
    fireEvent.click(await screen.findByRole('checkbox', { name: /I reviewed/ }));
    expect(screen.getByRole('alert')).toHaveTextContent(/Difference: 100,01/);
    expect(screen.getByRole('button', { name: 'Confirm receipt' })).toBeDisabled();
    fireEvent.submit(screen.getByLabelText('Receipt total (HUF)').closest('form')!);
    expect(vi.mocked(api).mock.calls.filter(([, method]) => method === 'PATCH')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Save review' }));
    await waitFor(() => expect(saved.version).toBe(17));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save review' })).toBeEnabled());
    expect(saved.total).toBe(1100.01);
    expect(vi.mocked(api).mock.calls.some(([path]) => path.endsWith('/confirm'))).toBe(false);
    fireEvent.click(screen.getByRole('checkbox', { name: /I reviewed/ }));
    fireEvent.change(screen.getByLabelText('Receipt total (HUF)'), { target: { value: '1001' } });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Confirm receipt' })).toBeEnabled();
    fireEvent.change(screen.getByLabelText('Receipt total (HUF)'), { target: { value: '1001.01' } });
    expect(screen.getByRole('alert')).toHaveTextContent(/Difference: 1,01/);
    expect(screen.getByRole('button', { name: 'Confirm receipt' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Line total (HUF)'), { target: { value: '1000.01' } });
    expect(screen.getByRole('button', { name: 'Confirm receipt' })).toBeEnabled();
  });
});
