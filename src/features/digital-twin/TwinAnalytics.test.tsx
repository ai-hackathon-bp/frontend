import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import TwinAnalytics, { categorySignals, type AnalyticsProfile } from './TwinAnalytics';
afterEach(cleanup);
const base: AnalyticsProfile = { summary: { receiptCount: 0, averageSpending: 0, totalSpending: 0 }, preferences: [], rejections: [], confidenceNote: '', twin: { version: 1, updatedAt: '' } };
const preference = { id: 1, productId: 7, productName: 'Real milk', categoryId: 'milk', brand: 'Mizo', source: 'INFERRED', score: 2, confidence: .5, observationCount: 3, evidenceReceiptIds: [1, 2, 3], packageAmount: 1, packageUnit: 'L', multipack: 1 };
function show(profile = base) { render(<MemoryRouter><TwinAnalytics profile={profile}/></MemoryRouter>); }
describe('Digital Twin statistics', () => {
  it('labels example data and keeps a fresh user’s actual statistics at zero', () => {
    show();
    const metrics = screen.getByLabelText('Actual profile statistics');
    expect(within(metrics).getAllByText('0')).toHaveLength(3);
    expect(screen.getByText('Illustrative charts · account metrics above are real.')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Account data' }));
    expect(screen.getByText('Awaiting first signal')).toBeVisible();
    expect(screen.queryByText('Mizo UHT 2.8% · 1 L')).not.toBeInTheDocument();
    expect(within(metrics).getAllByText('0')).toHaveLength(3);
  });
  it('deduplicates explicit and inferred records without inventing spending', () => {
    const groups = categorySignals({ ...base, preferences: [preference, { ...preference, id: 2, source: 'EXPLICIT', observationCount: 0 }], observedPatterns: [{ categoryId: 'milk', receipts: 3, spending: 900 }, { categoryId: 'milk', receipts: 2, spending: 450 }] });
    expect(groups).toEqual([{ id: 'milk', label: 'Milk & dairy', signals: 3, spending: 1350, products: ['Real milk'] }]);
  });
  it('renders actual associations and category evidence, then allows a separate example view', () => {
    show({ ...base, summary: { receiptCount: 3, averageSpending: 450, totalSpending: 1350 }, preferences: [preference], observedPatterns: [{ categoryId: 'milk', receipts: 3, spending: 1350 }], associations: [{ intent: 'tej', productId: 7, productName: 'Real milk', observations: 3, source: 'INFERRED' }] });
    expect(screen.getByRole('button', { name: 'Account data' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('img', { name: 'Actual category signals: Milk & dairy 3' })).toBeVisible();
    expect(screen.getByText('“tej”')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Recorded spend' }));
    expect(screen.getByRole('img', { name: /Actual category spending: Milk & dairy 1/ })).toHaveAccessibleName(/350/);
    fireEvent.click(screen.getByRole('button', { name: /Sample dataset/ }));
    expect(screen.getByText('Illustrative')).toBeVisible();
    expect(within(screen.getByLabelText('Actual profile statistics')).getByText('450 Ft')).toBeVisible();
  });
  it('updates the graph evidence using keyboard-accessible category buttons', () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Bakery' }));
    expect(screen.getByRole('button', { name: 'Bakery' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('10 purchase signals · sample data')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Add receipt' })).toHaveAttribute('href', '/receipts/new');
  });
});
