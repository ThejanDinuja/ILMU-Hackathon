import { mockApi } from "./mockApi";
import type {
  EstimateRequest,
  EstimateResponse,
  Item,
  Recipe,
  ShoppingListItem,
  Stats,
} from "@/shared/types";

export type ExpiringItem = Item & { isExpired: boolean };

export type CreateItemInput = Omit<
  Item,
  "id" | "createdAt" | "status" | "outcomeAt" | "tier" | "purchaseDate"
> & {
  purchaseDate?: string;
};

export type UpdateItemInput = Partial<
  Omit<Item, "id" | "createdAt" | "status" | "tier">
>;

const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK === "true";
const REQUEST_TIMEOUT_MS = 30000;

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(path, {
      ...init,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...init?.headers,
      },
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        (data as { error?: string }).error || `Request failed (${res.status})`
      );
    }
    return data as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new Error("The server took too long to respond. Please try again.");
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export const api = {
  getItems(): Promise<{ items: Item[] }> {
    return USE_MOCK ? mockApi.getItems() : request("/api/items");
  },

  createItem(input: CreateItemInput): Promise<{ item: Item }> {
    return USE_MOCK
      ? mockApi.createItem(input)
      : request("/api/items", { method: "POST", body: JSON.stringify(input) });
  },

  updateItem(id: string, patch: UpdateItemInput): Promise<{ item: Item }> {
    return USE_MOCK
      ? mockApi.updateItem(id, patch)
      : request(`/api/items/${id}`, {
          method: "PATCH",
          body: JSON.stringify(patch),
        });
  },

  deleteItem(id: string): Promise<{ ok: true }> {
    return USE_MOCK
      ? mockApi.deleteItem(id)
      : request(`/api/items/${id}`, { method: "DELETE" });
  },

  markEaten(id: string): Promise<{ item: Item }> {
    return USE_MOCK
      ? mockApi.markEaten(id)
      : request(`/api/items/${id}/eaten`, { method: "POST" });
  },

  markWasted(id: string): Promise<{ item: Item }> {
    return USE_MOCK
      ? mockApi.markWasted(id)
      : request(`/api/items/${id}/wasted`, { method: "POST" });
  },

  getExpiringItems(
    days = 3,
    includeExpired = false
  ): Promise<{ items: ExpiringItem[] }> {
    const query = `days=${days}${includeExpired ? "&expired=true" : ""}`;
    return USE_MOCK
      ? mockApi.getExpiringItems(days, includeExpired)
      : request(`/api/items/expiring?${query}`);
  },

  estimateExpiry(req: EstimateRequest): Promise<{ estimate: EstimateResponse }> {
    return USE_MOCK
      ? mockApi.estimateExpiry(req)
      : request("/api/expiry/estimate", {
          method: "POST",
          body: JSON.stringify(req),
        });
  },

  subscribeNotifications(
    subscription: PushSubscriptionJSON
  ): Promise<{ ok: true }> {
    return USE_MOCK
      ? mockApi.subscribeNotifications(subscription)
      : request("/api/notifications/subscribe", {
          method: "POST",
          body: JSON.stringify({ subscription }),
        });
  },

  getStats(): Promise<{ stats: Stats }> {
    return USE_MOCK ? mockApi.getStats() : request("/api/stats");
  },

  getRecipes(
    inventory: Item[],
    preferences?: string[]
  ): Promise<{ recipes: Recipe[] }> {
    return USE_MOCK
      ? mockApi.getRecipes(inventory, preferences)
      : request("/api/ai/recipes", {
          method: "POST",
          body: JSON.stringify({ inventory, preferences }),
        });
  },

  getShoppingList(
    inventory: Item[],
    plannedRecipes: Recipe[]
  ): Promise<{ list: ShoppingListItem[] }> {
    return USE_MOCK
      ? mockApi.getShoppingList(inventory, plannedRecipes)
      : request("/api/ai/shopping-list", {
          method: "POST",
          body: JSON.stringify({ inventory, plannedRecipes }),
        });
  },
};