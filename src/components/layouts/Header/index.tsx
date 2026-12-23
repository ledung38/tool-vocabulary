"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Menu, X } from "lucide-react";
import { ModeToggle } from "@/components/common/ModeToggle";
import { MENU_ITEMS } from "@/components/layouts/constants";
import { NavLink } from "@/components/layouts/Header/NavLink";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/Tooltip";
import { siteConfig, type NavItem } from "@/config/site";
import useDidUpdateEffect from "@/hooks/useDidUpdateEffect";
import { Routes } from "@/lib/enum/routes";
import { cn } from "@/lib/utils";

const MobileMenuItem = ({
  item,
  onClose,
}: {
  item: NavItem;
  onClose: () => void;
}) => {
  const hasSubTabs = Boolean(item.children && item.children.length > 0);
  const [openSubmenu, setOpenSubmenu] = useState(false);

  return (
    <div className="space-y-0">
      {hasSubTabs ? (
        <button
          type="button"
          onClick={() => setOpenSubmenu((prev) => !prev)}
          className="flex w-full items-center justify-between rounded-lg px-4 py-3 font-medium text-foreground transition-colors hover:bg-accent"
        >
          <span>{item.label}</span>
          <ChevronDown
            size={16}
            className={cn(
              "transition-transform duration-200",
              openSubmenu && "rotate-180",
            )}
          />
        </button>
      ) : (
        <Link
          href={item.key}
          onClick={onClose}
          className="block rounded-lg px-4 py-3 font-medium text-foreground transition-colors hover:bg-accent"
        >
          {item.label}
        </Link>
      )}

      {hasSubTabs && openSubmenu && item.children && (
        <div className="mt-1 space-y-1 pl-4">
          {item.children.map((subTab) => (
            <Link
              key={subTab.key}
              href={subTab.key}
              onClick={onClose}
              className="block rounded-lg px-4 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              {subTab.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};

export const Header = () => {
  const pathname = usePathname();
  const [active, setActive] = useState(() => {
    const firstSegment = `/${pathname.split("/")[1]}`;
    return firstSegment === "/" ? Routes.HOME : firstSegment;
  });
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  const toggleMobileMenu = useCallback(() => {
    setIsMobileMenuOpen((prev) => !prev);
  }, []);

  useDidUpdateEffect(() => {
    const firstSegment = `/${pathname.split("/")[1]}`;
    setActive(firstSegment === "/" ? Routes.HOME : firstSegment);
  }, [pathname]);

  useEffect(() => {
    document.body.style.overflow = isMobileMenuOpen ? "hidden" : "unset";
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isMobileMenuOpen]);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 10);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <>
      <header
        className={cn(
          "fixed top-0 left-0 right-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur-md transition-shadow duration-300",
          isScrolled && "shadow-sm",
        )}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            <Link
              href={Routes.HOME}
              aria-label={siteConfig.name}
              className="flex items-center gap-2 text-lg font-bold tracking-tight text-foreground"
            >
              {siteConfig.name}
            </Link>

            <nav className="hidden items-center gap-6 lg:flex">
              {MENU_ITEMS.map((item) => {
                const hasSubTabs = Boolean(
                  item.children && item.children.length > 0,
                );

                if (hasSubTabs && item.children) {
                  return (
                    <Tooltip key={item.key} delayDuration={100}>
                      <TooltipTrigger asChild>
                        <div className="relative">
                          <NavLink
                            href={item.key}
                            isActive={active === item.key}
                            isTextBlack
                          >
                            <span className="flex items-center gap-1">
                              {item.label}
                              <ChevronDown size={14} className="opacity-60" />
                            </span>
                          </NavLink>
                        </div>
                      </TooltipTrigger>
                      <TooltipContent
                        side="bottom"
                        sideOffset={12}
                        className="z-50 w-max rounded-lg border border-border bg-popover p-2 text-popover-foreground shadow-lg"
                      >
                        <div className="min-w-max py-1">
                          {item.children.map((subTab) => (
                            <Link
                              key={subTab.key}
                              href={subTab.key}
                              className="block whitespace-nowrap rounded-md px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
                              onClick={() => setIsMobileMenuOpen(false)}
                            >
                              {subTab.label}
                            </Link>
                          ))}
                        </div>
                      </TooltipContent>
                    </Tooltip>
                  );
                }

                return (
                  <NavLink
                    key={item.key}
                    href={item.key}
                    isActive={active === item.key}
                    isTextBlack
                  >
                    {item.label}
                  </NavLink>
                );
              })}
            </nav>

            <div className="flex items-center gap-2">
              <ModeToggle />
              <button
                type="button"
                aria-label="Toggle navigation menu"
                onClick={toggleMobileMenu}
                className="inline-flex items-center justify-center rounded-lg p-2 text-foreground transition-colors hover:bg-accent lg:hidden"
              >
                {isMobileMenuOpen ? (
                  <X className="h-5 w-5" />
                ) : (
                  <Menu className="h-5 w-5" />
                )}
              </button>
            </div>
          </div>
        </div>

        {isMobileMenuOpen && (
          <div className="border-t border-border bg-background lg:hidden">
            <div className="max-h-[calc(100vh-4rem)] space-y-1 overflow-y-auto px-4 py-4">
              {MENU_ITEMS.map((item) => (
                <MobileMenuItem
                  key={item.key}
                  item={item}
                  onClose={() => setIsMobileMenuOpen(false)}
                />
              ))}
            </div>
          </div>
        )}
      </header>

      <div className="h-16" />
    </>
  );
};
