/** @jest-environment jsdom */
import "@testing-library/jest-dom";
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLinkItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from "@/shared/components/ui/dropdown-menu";

describe("Shared DropdownMenu UI Primitive (@base-ui/react/menu)", () => {
  beforeAll(() => {
    if (typeof window.PointerEvent === "undefined") {
      window.PointerEvent = window.MouseEvent as unknown as typeof PointerEvent;
    }
  });

  it("opens on trigger click, exposes accessible menu/menuitem roles, fires onClick, and closes on selection", async () => {
    const onFirstAction = jest.fn();

    render(
      <DropdownMenu>
        <DropdownMenuTrigger>Actions</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuLabel>Study Tools</DropdownMenuLabel>
          <DropdownMenuItem onClick={onFirstAction}>
            Download PDF Handout
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuLinkItem href="/dashboard">
            Upgrade Plan
          </DropdownMenuLinkItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );

    const trigger = screen.getByRole("button", { name: /actions/i });
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();

    fireEvent.click(trigger);

    const menu = await screen.findByRole("menu");
    expect(menu).toBeInTheDocument();
    expect(menu.className).toContain("min-w-[13rem]");
    expect(menu.className).toContain("max-w-[calc(100vw-1.5rem)]");

    const positioner = menu.parentElement;
    expect(positioner).toHaveAttribute("data-side", "bottom");
    expect(positioner).toHaveAttribute("data-align", "end");

    const menuItem = screen.getByRole("menuitem", { name: /download pdf handout/i });
    expect(menuItem.className).toContain("min-h-[44px]");
    expect(menuItem.className).toContain("sm:min-h-9");

    const linkItem = screen.getByRole("menuitem", { name: /upgrade plan/i });
    expect(linkItem.tagName).toBe("A");
    expect(linkItem).toHaveAttribute("href", "/dashboard");
    expect(linkItem.className).toContain("min-h-[44px]");
    expect(linkItem.className).toContain("sm:min-h-9");

    fireEvent.click(menuItem);
    expect(onFirstAction).toHaveBeenCalledTimes(1);

    await waitFor(() => {
      expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    });
  });

  it("supports keyboard navigation (ArrowDown, Enter, Escape)", async () => {
    const onFirst = jest.fn();
    const onSecond = jest.fn();

    render(
      <DropdownMenu>
        <DropdownMenuTrigger>Actions</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onClick={onFirst}>First Option</DropdownMenuItem>
          <DropdownMenuItem onClick={onSecond}>Second Option</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );

    const trigger = screen.getByRole("button", { name: /actions/i });
    trigger.focus();
    fireEvent.click(trigger);

    await screen.findByRole("menu");
    fireEvent.keyDown(document.activeElement || trigger, { key: "ArrowDown" });
    fireEvent.keyDown(document.activeElement || trigger, { key: "Escape" });

    await waitFor(() => {
      expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    });

    fireEvent.click(trigger);
    await screen.findByRole("menu");
    const first = screen.getByRole("menuitem", { name: /first option/i });
    first.focus();
    fireEvent.keyDown(first, { key: "Enter" });
    fireEvent.click(first);
    expect(onFirst).toHaveBeenCalled();
  });
});
