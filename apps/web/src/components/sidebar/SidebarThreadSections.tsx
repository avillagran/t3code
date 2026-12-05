import * as Schema from "effect/Schema";
import { useGT } from "gt-react";
import type { CSSProperties, KeyboardEvent, PointerEvent, ReactNode, Ref } from "react";

import { cn } from "~/lib/utils";
import { useLocalStorage } from "../../hooks/useLocalStorage";
import { AnimatedHeight } from "../AnimatedHeight";
import { ScrollArea } from "../ui/scroll-area";

const shelfNames = ["input", "working", "snoozed"] as const;
type ShelfName = (typeof shelfNames)[number] | "settled";

const SHELF_HEIGHTS_KEY = "t3code:sidebar:shelf-heights";
const ShelfHeights = Schema.Record(Schema.String, Schema.Finite);
const NO_SHELF_HEIGHTS: Readonly<Record<string, number>> = {};
const MIN_SHELF_HEIGHT = 32;
const KEYBOARD_STEP = 24;

// A chosen height still yields to short windows, like the default caps.
const shelfMaxHeight = (height: number) => `max(0px, min(${height}px, calc(70cqh - 2rem)))`;

function ShelfResizeHandle({
  onCommit,
  onReset,
}: {
  onCommit: (height: number) => void;
  onReset: () => void;
}) {
  const gt = useGT();
  const elements = (handle: HTMLElement) => {
    const shelf = handle.parentElement;
    const scroll = shelf?.querySelector<HTMLElement>("[data-shelf-scroll]");
    const sections = handle.closest<HTMLElement>("[data-sidebar-sections]");
    if (!shelf || !scroll || !sections) return null;
    const max = Math.max(MIN_SHELF_HEIGHT, sections.clientHeight * 0.7 - 32);
    const clamp = (height: number) => Math.round(Math.max(MIN_SHELF_HEIGHT, Math.min(max, height)));
    return { shelf, scroll, clamp };
  };
  const onPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    const handle = event.currentTarget;
    const found = elements(handle);
    if (!found) return;
    const { shelf, scroll, clamp } = found;
    if (shelf.dataset.resizing !== undefined) return;
    const startY = event.clientY;
    const startHeight = scroll.getBoundingClientRect().height;
    const previousMaxHeight = scroll.style.maxHeight;
    let height = clamp(startHeight);
    let frame: number | null = null;
    let pendingY = startY;
    handle.setPointerCapture(event.pointerId);
    event.preventDefault();
    shelf.dataset.resizing = "";
    document.body.style.cursor = "row-resize";
    document.body.style.userSelect = "none";
    const apply = () => {
      frame = null;
      // The handle sits on the shelf's top edge, so dragging up grows it.
      height = clamp(startHeight + startY - pendingY);
      scroll.style.maxHeight = shelfMaxHeight(height);
    };
    const move = (moveEvent: globalThis.PointerEvent) => {
      if (moveEvent.pointerId !== event.pointerId) return;
      pendingY = moveEvent.clientY;
      if (frame === null) frame = requestAnimationFrame(apply);
    };
    const end = (endEvent: globalThis.PointerEvent) => {
      if (endEvent.pointerId !== event.pointerId) return;
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", end);
      handle.removeEventListener("pointercancel", end);
      handle.removeEventListener("lostpointercapture", end);
      if (frame !== null) cancelAnimationFrame(frame);
      delete shelf.dataset.resizing;
      document.body.style.removeProperty("cursor");
      document.body.style.removeProperty("user-select");
      if (endEvent.type !== "pointerup") {
        scroll.style.maxHeight = previousMaxHeight;
        return;
      }
      pendingY = endEvent.clientY;
      apply();
      if (Math.abs(pendingY - startY) > 2) onCommit(height);
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", end);
    handle.addEventListener("pointercancel", end);
    handle.addEventListener("lostpointercapture", end);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const direction = event.key === "ArrowUp" ? 1 : event.key === "ArrowDown" ? -1 : 0;
    if (direction === 0) return;
    const found = elements(event.currentTarget);
    if (!found) return;
    event.preventDefault();
    onCommit(found.clamp(found.scroll.getBoundingClientRect().height + direction * KEYBOARD_STEP));
  };
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label={gt`Resize section`}
      data-shelf-resize-handle=""
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
      onDoubleClick={onReset}
      className="absolute inset-x-0 -top-1 z-10 h-2 cursor-row-resize after:absolute after:inset-x-2 after:top-1/2 after:h-px after:bg-transparent after:transition-colors hover:after:bg-border focus-visible:outline-none focus-visible:after:bg-ring"
    />
  );
}

export function SidebarThreadSections({
  ref,
  onKeyDown,
  main,
  shelves,
  settledMore,
  settledFixed,
  sweeping,
  dragReach,
}: {
  ref: Ref<HTMLDivElement>;
  onKeyDown?: (event: KeyboardEvent<HTMLDivElement>) => void;
  main: ReactNode;
  shelves: Record<ShelfName, readonly ReactNode[]>;
  settledMore: ReactNode;
  settledFixed: boolean;
  sweeping: boolean;
  dragReach: number | null;
}) {
  const [shelfHeights, setShelfHeights] = useLocalStorage(
    SHELF_HEIGHTS_KEY,
    NO_SHELF_HEIGHTS,
    ShelfHeights,
  );
  const setShelfHeight = (name: ShelfName, height: number | null) =>
    setShelfHeights((current) => {
      const rest = Object.fromEntries(Object.entries(current).filter(([key]) => key !== name));
      return height === null ? rest : { ...rest, [name]: height };
    });
  const [settledHeader, ...settledRows] = shelves.settled;
  const fixedShelves = settledFixed ? [...shelfNames, "settled" as const] : shelfNames;
  const crowded = fixedShelves.filter((name) => shelves[name][0]).length > 3;
  return (
    <div
      ref={ref}
      onKeyDown={onKeyDown}
      data-sidebar-sections=""
      className={cn(
        "flex min-h-0 flex-1 flex-col [container-type:size]",
        sweeping && "**:pointer-events-none",
      )}
    >
      <ScrollArea hideScrollbars viewportTabIndex={-1} className="min-h-16 flex-1">
        <ul
          data-sidebar-list="active"
          role="presentation"
          className={cn(
            "relative flex flex-col gap-px",
            // Projected drop hints must not shrink the scroll range under a held pointer.
            dragReach !== null &&
              "after:pointer-events-none after:absolute after:inset-x-0 after:-bottom-(--sidebar-drag-reach) after:h-px after:content-['']",
          )}
          style={
            dragReach === null
              ? undefined
              : ({ "--sidebar-drag-reach": `${dragReach}px` } as CSSProperties)
          }
        >
          {main}
        </ul>
        {!settledFixed ? (
          <>
            <ul role="presentation">{settledHeader}</ul>
            <AnimatedHeight>
              <ul
                data-sidebar-list="settled"
                role="presentation"
                className="relative flex flex-col gap-px"
              >
                {settledRows}
                {settledMore}
              </ul>
            </AnimatedHeight>
          </>
        ) : null}
      </ScrollArea>
      {fixedShelves.map((name) => {
        const [header, ...rows] = shelves[name];
        const height = shelfHeights[name];
        const hasRows = rows.length > 0 || (name === "settled" && settledMore !== null);
        return (
          <div
            key={name}
            hidden={!header}
            className="relative shrink-0 data-resizing:[&_[data-slot=animated-height]]:transition-none"
          >
            {hasRows ? (
              <ShelfResizeHandle
                onCommit={(next) => setShelfHeight(name, next)}
                onReset={() => setShelfHeight(name, null)}
              />
            ) : null}
            <AnimatedHeight>
              <ul role="presentation">{header}</ul>
              <ScrollArea
                hideScrollbars
                viewportTabIndex={-1}
                data-shelf-scroll=""
                style={height === undefined ? undefined : { maxHeight: shelfMaxHeight(height) }}
                className={cn(
                  "h-auto",
                  height === undefined &&
                    (crowded
                      ? "max-h-[max(0px,calc(20cqh-2rem))]"
                      : "max-h-[max(0px,calc(28cqh-2rem))]"),
                )}
              >
                <ul
                  data-sidebar-list={name}
                  role="presentation"
                  className="relative flex flex-col gap-px"
                >
                  {rows}
                  {name === "settled" ? settledMore : null}
                </ul>
              </ScrollArea>
            </AnimatedHeight>
          </div>
        );
      })}
    </div>
  );
}
