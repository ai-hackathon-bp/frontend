import { describe, it, expect, vi, afterEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  cleanup,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { Editor } from "./Review";
import { api } from "../../api/client";
import type { ShoppingList } from "../../types";
vi.mock("../../api/client", () => ({ api: vi.fn() }));
afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.clearAllMocks();
});
const list: ShoppingList = {
  id: 1,
  title: "Shopping",
  version: 2,
  status: "REVIEW",
  items: [
    {
      id: 10,
      rawText: "Cola",
      intent: "cola",
      quantity: 2,
      unit: "PIECE",
      brandHint: null,
      dietaryConstraints: "",
      confirmed: false,
      productId: null,
      alternatives: [],
    },
    {
      id: 11,
      rawText: "Milk",
      intent: "milk",
      quantity: 1,
      unit: "L",
      brandHint: null,
      dietaryConstraints: "",
      confirmed: false,
      productId: null,
      alternatives: [],
    },
  ],
};
function mount() {
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { mutations: { retry: false } } })
      }
    >
      <MemoryRouter>
        <Editor list={list} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
describe("Shopping list review", () => {
  it("retries matching with the saved version after a model outage", async () => {
    let attempts = 0;
    vi.mocked(api).mockImplementation(async (path, method, body) => {
      if (path.startsWith("/products")) return [] as never;
      if (method === "PATCH")
        return {
          ...list,
          version: (body as { version: number }).version + 1,
        } as never;
      if (path.endsWith("/resolve-products") && attempts++ === 0)
        throw new Error("The local AI could not finish");
      return { ...list, version: 5 } as never;
    });
    mount();
    fireEvent.click(screen.getByText("Continue"));
    expect(await screen.findByRole("alert")).toHaveTextContent("local AI");
    fireEvent.click(screen.getByText("Continue"));
    await waitFor(() =>
      expect(
        vi.mocked(api).mock.calls.filter((c) => c[1] === "PATCH"),
      ).toHaveLength(2),
    );
    const patches = vi.mocked(api).mock.calls.filter((c) => c[1] === "PATCH");
    expect((patches[1][2] as { version: number }).version).toBe(3);
  });
  it("persists edited quantities and names with an optimistic version", async () => {
    vi.mocked(api).mockImplementation(
      async (path) =>
        (path.startsWith("/products") ? [] : { ...list, version: 3 }) as never,
    );
    mount();
    fireEvent.change(screen.getByLabelText("Item 1"), {
      target: { value: "Pepsi cola" },
    });
    fireEvent.change(screen.getByLabelText("Quantity 1"), {
      target: { value: "3" },
    });
    fireEvent.click(screen.getByText("Continue"));
    await waitFor(() => expect(api).toHaveBeenCalled());
    const payload = vi
      .mocked(api)
      .mock.calls.find((c) => c[1] === "PATCH")![2] as {
      version: number;
      items: { rawText: string; quantity: number; confirmed: boolean }[];
    };
    expect(payload.version).toBe(2);
    expect(payload.items[0]).toMatchObject({
      rawText: "Pepsi cola",
      quantity: 3,
      confirmed: true,
    });
  });
  it("supports removing and adding intentions", () => {
    mount();
    fireEvent.click(screen.getByLabelText("Remove Milk"));
    expect(screen.queryByDisplayValue("Milk")).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("Add item"));
    expect(screen.getAllByLabelText(/^Item /)).toHaveLength(2);
  });
  it("surfaces server conflicts instead of silently losing edits", async () => {
    vi.mocked(api).mockRejectedValue(
      new Error("This record changed. Reload and try again."),
    );
    mount();
    fireEvent.click(screen.getByText("Continue"));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This record changed",
    );
  });
});
