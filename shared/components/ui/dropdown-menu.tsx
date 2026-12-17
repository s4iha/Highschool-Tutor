"use client";

import * as React from "react";
import { Menu } from "@base-ui/react/menu";
import { cn } from "@/shared/utils/cn";

const DropdownMenu = Menu.Root;
const DropdownMenuGroup = Menu.Group;

type DropdownMenuTriggerProps = React.ComponentPropsWithoutRef<typeof Menu.Trigger> & {
  asChild?: boolean;
};

const DropdownMenuTrigger = React.forwardRef<
  HTMLButtonElement,
  DropdownMenuTriggerProps
>(({ asChild, children, className, render, ...props }, ref) => {
  if (asChild && React.isValidElement(children)) {
    return (
      <Menu.Trigger
        ref={ref}
        render={children}
        className={className}
        {...props}
      />
    );
  }

  return (
    <Menu.Trigger
      ref={ref}
      render={render}
      className={cn(
        "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50",
        className
      )}
      {...props}
    >
      {children}
    </Menu.Trigger>
  );
});
DropdownMenuTrigger.displayName = "DropdownMenuTrigger";

interface DropdownMenuContentProps
  extends React.ComponentPropsWithoutRef<typeof Menu.Popup> {
  align?: React.ComponentPropsWithoutRef<typeof Menu.Positioner>["align"];
  side?: React.ComponentPropsWithoutRef<typeof Menu.Positioner>["side"];
  sideOffset?: React.ComponentPropsWithoutRef<typeof Menu.Positioner>["sideOffset"];
  collisionPadding?: React.ComponentPropsWithoutRef<
    typeof Menu.Positioner
  >["collisionPadding"];
}

const DropdownMenuContent = React.forwardRef<
  HTMLDivElement,
  DropdownMenuContentProps
>(
  (
    {
      className,
      align = "end",
      side = "bottom",
      sideOffset = 6,
      collisionPadding = 12,
      children,
      ...props
    },
    ref
  ) => (
    <Menu.Portal>
      <Menu.Positioner
        align={align}
        side={side}
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        className="z-50 outline-none"
      >
        <Menu.Popup
          ref={ref}
          className={cn(
            "z-50 min-w-[13rem] max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-2xl border border-border/80 bg-popover p-1.5 text-popover-foreground shadow-xl outline-none data-[open]:animate-in data-[closed]:animate-out data-[closed]:fade-out-0 data-[open]:fade-in-0",
            className
          )}
          {...props}
        >
          {children}
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  )
);
DropdownMenuContent.displayName = "DropdownMenuContent";

const menuItemBaseClasses =
  "relative flex w-full min-h-[44px] sm:min-h-9 cursor-pointer select-none items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-foreground outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50";

const DropdownMenuItem = React.forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof Menu.Item>
>(({ className, closeOnClick = true, ...props }, ref) => (
  <Menu.Item
    ref={ref}
    closeOnClick={closeOnClick}
    className={cn(menuItemBaseClasses, className)}
    {...props}
  />
));
DropdownMenuItem.displayName = "DropdownMenuItem";

const DropdownMenuLinkItem = React.forwardRef<
  HTMLAnchorElement,
  React.ComponentPropsWithoutRef<typeof Menu.LinkItem>
>(({ className, closeOnClick = true, ...props }, ref) => (
  <Menu.LinkItem
    ref={ref}
    closeOnClick={closeOnClick}
    className={cn(menuItemBaseClasses, "no-underline", className)}
    {...props}
  />
));
DropdownMenuLinkItem.displayName = "DropdownMenuLinkItem";

const DropdownMenuSeparator = React.forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof Menu.Separator>
>(({ className, ...props }, ref) => (
  <Menu.Separator
    ref={ref}
    className={cn("-mx-1 my-1.5 h-px bg-border/70", className)}
    {...props}
  />
));
DropdownMenuSeparator.displayName = "DropdownMenuSeparator";

const DropdownMenuLabel = React.forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof Menu.GroupLabel>
>(({ className, ...props }, ref) => (
  <Menu.Group>
    <Menu.GroupLabel
      ref={ref}
      className={cn(
        "px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground",
        className
      )}
      {...props}
    />
  </Menu.Group>
));
DropdownMenuLabel.displayName = "DropdownMenuLabel";

export {
  DropdownMenu,
  DropdownMenuGroup,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLinkItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
};
