import { createContext, useContext, useLayoutEffect } from "react";
import type { NativeScrollEvent, NativeSyntheticEvent } from "react-native";

export const FabScrollContext = createContext<
  ((event: NativeSyntheticEvent<NativeScrollEvent>) => void) | undefined
>(undefined);

export function useFabScroll() {
  return useContext(FabScrollContext);
}

/** The New thread FAB's top edge, so the undo toast can sit above it instead of covering it. */
export const FabTopContext = createContext<number | undefined>(undefined);

export const FabSuppressionContext = createContext<(() => () => void) | undefined>(undefined);

export function useSuppressAndroidHomeFab(suppressed: boolean) {
  const acquire = useContext(FabSuppressionContext);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- holds a suppression lease on the enclosing AndroidHomeFabLayout while a descendant overlay owns the bottom slot
  useLayoutEffect(() => {
    if (!suppressed || !acquire) return;
    return acquire();
  }, [suppressed, acquire]);
}

/** Reports the height of content docked at the bottom of the home list, so the FAB floats above it. */
export const FabLiftContext = createContext<((height: number) => void) | undefined>(undefined);

export function useFabLift() {
  return useContext(FabLiftContext);
}
