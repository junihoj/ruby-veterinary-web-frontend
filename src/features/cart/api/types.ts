import type { components } from "@/types/api/openapi";

export type Cart = components["schemas"]["CartResponse"];
export type CartItem = components["schemas"]["CartItemResponse"];
export type CartItemComponent =
  components["schemas"]["CartItemComponentResponse"];

/** Nested component input sent on `POST /api/cart/items`. */
export interface CartItemComponentInput {
  slotId: string;
  productId: string;
  variantId: string;
  quantity: number;
}

/** Narrow owner-pet shape used for prescription line labels. */
export interface CartPet {
  id: string;
  name: string;
  species?: string;
}
