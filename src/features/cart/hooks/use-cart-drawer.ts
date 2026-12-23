"use client";

import { useSyncExternalStore } from "react";

let drawerOpen = false;
let drawerEverOpened = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function openCartDrawer(): void {
  drawerEverOpened = true;
  if (drawerOpen) {
    emit();
    return;
  }
  drawerOpen = true;
  emit();
}

export function closeCartDrawer(): void {
  if (!drawerOpen) return;
  drawerOpen = false;
  emit();
}

/** Small shared UI store so header/drawer/PDP islands stay in sync. */
export function useCartDrawerOpen(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => drawerOpen,
    () => false,
  );
}

/** True after the first open so the drawer mounts its query content lazily. */
export function useCartDrawerEverOpened(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => drawerEverOpened,
    () => false,
  );
}
