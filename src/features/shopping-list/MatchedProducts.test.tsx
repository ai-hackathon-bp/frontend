import { afterEach, beforeAll, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import MatchedProducts from "./MatchedProducts";
import { api } from "../../api/client";
import type { Product, ShoppingList } from "../../types";
vi.mock("../../api/client", () => ({api: vi.fn()}));
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });
const product: Product = {id: 7, name: "Original milk", brand: "Mizo", categoryId: "milk", packageAmount: 1, packageUnit: "L", multipack: 1, dietaryTags: ""};
const alternative = {...product, id: 8, name: "Alternative milk"};
const initial: ShoppingList = {id: 1, title: "Milk", version: 2, status: "REVIEW", items: [{id: 10, rawText: "tej", intent: "tej", quantity: 1, unit: "L", brandHint: null, dietaryConstraints: "", confirmed: true, productId: 7, product, alternatives: [product, alternative]}]};

it("keeps the saved product/version after failed matching and retries without another PATCH", async () => {
  let list = initial, attempts = 0;
  vi.mocked(api).mockImplementation(async (path, method, body) => {
    if (method === "PATCH") {
      const patch = body as ShoppingList;
      expect(patch.version).toBe(list.version);
      const chosen = patch.items[0].productId === 8 ? alternative : product;
      list = {...list, version: list.version + 1, items: [{...list.items[0], productId: chosen.id, product: chosen}]};
    }
    if (path.endsWith("/resolve-products") && attempts++ === 0) throw new Error("AI temporarily unavailable");
    return list as never;
  });
  const qc = new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}});
  render(<QueryClientProvider client={qc}><MemoryRouter initialEntries={["/shopping/1/products"]}><Routes><Route path="/shopping/:id/products" element={<MatchedProducts/>}/></Routes></MemoryRouter></QueryClientProvider>);
  await screen.findByText("Suggested for your list");
  fireEvent.click(screen.getByRole("button", {name: "Edit product for tej"}));
  fireEvent.click(screen.getByRole("button", {name: "Choose this product"}));
  expect(await screen.findByRole("alert")).toHaveTextContent("AI temporarily unavailable");
  expect(qc.getQueryData<ShoppingList>(["list", "1"])?.version).toBe(3);
  expect(screen.getByRole("heading", {name: "Alternative milk"})).toBeVisible();
  fireEvent.click(screen.getByRole("button", {name: /try again/i}));
  await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  expect(vi.mocked(api).mock.calls.filter(c => c[1] === "PATCH")).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", {name: "Edit product for tej"}));
  fireEvent.click(screen.getByRole("button", {name: "Choose this product"}));
  await waitFor(() => expect(qc.getQueryData<ShoppingList>(["list", "1"])?.version).toBe(4));
});

it("retries a failed save with the refreshed version and preserves the requested choice", async () => {
  let list = initial, patches = 0;
  vi.mocked(api).mockImplementation(async (path, method, body) => {
    if (method === "PATCH") {
      if (patches++ === 0) {
        list = {...initial, version: 3};
        throw new Error("This record changed");
      }
      const patch = body as ShoppingList;
      expect(patch.version).toBe(3);
      expect(patch.items[0].productId).toBe(8);
      list = {...list, version: 4, items: [{...list.items[0], productId: 8, product: alternative}]};
    }
    if (path.endsWith("/resolve-products")) expect(list.items[0].productId).toBe(8);
    return list as never;
  });
  const qc = new QueryClient({defaultOptions: {queries: {retry: false}, mutations: {retry: false}}});
  render(<QueryClientProvider client={qc}><MemoryRouter initialEntries={["/shopping/1/products"]}><Routes><Route path="/shopping/:id/products" element={<MatchedProducts/>}/></Routes></MemoryRouter></QueryClientProvider>);
  await screen.findByText("Suggested for your list");
  fireEvent.click(screen.getByRole("button", {name: "Edit product for tej"}));
  fireEvent.click(screen.getByRole("button", {name: "Choose this product"}));
  expect(await screen.findByRole("alert")).toHaveTextContent("This record changed");
  fireEvent.click(screen.getByRole("button", {name: /try again/i}));
  await waitFor(() => expect(qc.getQueryData<ShoppingList>(["list", "1"])?.version).toBe(4));
  expect(screen.getByRole("heading", {name: "Alternative milk"})).toBeVisible();
  expect(patches).toBe(2);
});
