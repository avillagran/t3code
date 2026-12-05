import { describe, expect, it, vi } from "vite-plus/test";

import { act, render } from "../../../test/render";
import { SidebarThreadSections } from "./SidebarThreadSections";

const STORAGE_KEY = "t3code:sidebar:shelf-heights";

function Sections() {
  const rows = Array.from({ length: 12 }, (_, index) => (
    <li key={index} style={{ height: 32 }}>
      Working {index}
    </li>
  ));
  return (
    <div style={{ display: "flex", flexDirection: "column", height: 800 }}>
      <SidebarThreadSections
        ref={null}
        main={<li>Active</li>}
        shelves={{
          input: [],
          working: [<li key="header">Working</li>, ...rows],
          snoozed: [],
          settled: [],
        }}
        settledMore={null}
        settledFixed={false}
        sweeping={false}
        dragging={false}
      />
    </div>
  );
}

describe("SidebarThreadSections", () => {
  it("resizes a docked shelf by dragging its top edge and resets on double-click", async () => {
    const previous = localStorage.getItem(STORAGE_KEY);
    localStorage.removeItem(STORAGE_KEY);
    try {
      // Only browser layout and storage are involved; no navigation.
      await using screen = await render(<Sections />, { router: false });
      const handle = screen.container.querySelector<HTMLElement>("[data-shelf-resize-handle]")!;
      const scroll = handle.parentElement!.querySelector<HTMLElement>("[data-shelf-scroll]")!;
      await vi.waitFor(() => expect(scroll.getBoundingClientRect().height).toBeGreaterThan(200));
      const startHeight = scroll.getBoundingClientRect().height;

      // Synthetic drag events have no active browser pointer to capture.
      using _capture = vi.spyOn(handle, "setPointerCapture").mockImplementation(() => {});
      const pointer = { bubbles: true, pointerId: 1, button: 0 };
      await act(() => {
        handle.dispatchEvent(new PointerEvent("pointerdown", { ...pointer, clientY: 300 }));
        handle.dispatchEvent(new PointerEvent("pointerup", { ...pointer, clientY: 400 }));
      });
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY)!) as Record<string, number>;
      // Dragging the top edge down shrinks the shelf.
      expect(stored.working).toBe(Math.round(startHeight - 100));
      await vi.waitFor(() =>
        expect(scroll.getBoundingClientRect().height).toBeCloseTo(startHeight - 100, 0),
      );

      await act(() => {
        handle.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
      });
      expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toEqual({});
      expect(scroll.style.maxHeight).toBe("");
    } finally {
      if (previous === null) localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, previous);
    }
  });
});
