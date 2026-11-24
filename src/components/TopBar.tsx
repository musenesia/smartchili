import { ChevronLeft, ChevronRight, Lock, LogIn, User } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import { canAccessTab, getRoleLabel } from "../services/rbac";
import type { AppLanguage, AppTab } from "../types";
import { PWAInstallButton } from "./PWAInstallButton";

interface TopBarProps {
  activeTab: AppTab;
  language: AppLanguage;
  onSelectTab: (tab: AppTab) => void;
  onPrimaryAction: () => void;
  onOpenAuth?: () => void;
}

export function TopBar({
  activeTab,
  language,
  onSelectTab,
  onPrimaryAction,
  onOpenAuth,
}: TopBarProps) {
  const isEn = language === "en";
  const { user, can } = useAuth();
  const mobileNavRef = useRef<HTMLElement | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startScrollLeft: number;
    moved: boolean;
  }>({ active: false, startX: 0, startScrollLeft: 0, moved: false });
  const suppressNextClickRef = useRef(false);

  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const navItems: { id: AppTab; label: string }[] = isEn
    ? [
        { id: "market", label: "Price & Timing" },
        { id: "records", label: "Planting Log" },
        { id: "alerts", label: "Pest Alert" },
        { id: "pilot", label: "Pilot Study" },
        { id: "doctor", label: "Plant Doctor" },
        { id: "settings", label: "Settings" },
      ]
    : [
        { id: "market", label: "Harga & Tanam" },
        { id: "records", label: "Catatan Tanam" },
        { id: "alerts", label: "Peringatan Hama" },
        { id: "pilot", label: "Uji Pilot" },
        { id: "doctor", label: "Dokter Tanaman" },
        { id: "settings", label: "Pengaturan" },
      ];

  const visibleNavItems = user
    ? navItems.filter((item) => canAccessTab(user, item.id))
    : navItems;

  const canUseDoctorCta =
    !user || (canAccessTab(user, "doctor") && can("doctor:diagnose"));

  const updateMobileNavScrollState = useCallback(() => {
    const el = mobileNavRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(maxScroll - el.scrollLeft > 4);
  }, []);

  useEffect(() => {
    const el = mobileNavRef.current;
    if (!el) return;
    updateMobileNavScrollState();

    const rafId = window.requestAnimationFrame(updateMobileNavScrollState);
    const handleResize = () => updateMobileNavScrollState();
    window.addEventListener("resize", handleResize);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(updateMobileNavScrollState);
      observer.observe(el);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
      observer?.disconnect();
    };
  }, [language, visibleNavItems.length, updateMobileNavScrollState]);

  useEffect(() => {
    const el = mobileNavRef.current;
    if (!el) return;
    const activeBtn = el.querySelector<HTMLButtonElement>(
      `[data-nav-tab="${activeTab}"]`
    );
    if (activeBtn) {
      activeBtn.scrollIntoView({
        behavior: "smooth",
        inline: "nearest",
        block: "nearest",
      });
    }
    const timer = window.setTimeout(updateMobileNavScrollState, 220);
    return () => window.clearTimeout(timer);
  }, [activeTab, updateMobileNavScrollState]);

  const scrollMobileNavBy = (delta: number) => {
    const el = mobileNavRef.current;
    if (!el) return;
    el.scrollBy({ left: delta, behavior: "smooth" });
  };

  const handleMobileNavWheel = (e: React.WheelEvent<HTMLElement>) => {
    const el = mobileNavRef.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      el.scrollLeft += e.deltaY;
      updateMobileNavScrollState();
    }
  };

  const handleMobileNavPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    // Let touch devices use native inertial touch-pan-x scrolling
    if (e.pointerType === "touch") return;
    const el = mobileNavRef.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
      moved: false,
    };
  };

  const handleMobileNavPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!dragStateRef.current.active || e.pointerType === "touch") return;
    const el = mobileNavRef.current;
    if (!el) return;
    const dx = e.clientX - dragStateRef.current.startX;
    if (Math.abs(dx) > 5) {
      dragStateRef.current.moved = true;
    }
    if (dragStateRef.current.moved) {
      el.scrollLeft = dragStateRef.current.startScrollLeft - dx;
      updateMobileNavScrollState();
    }
  };

  const endMobileNavDrag = () => {
    if (dragStateRef.current.moved) {
      suppressNextClickRef.current = true;
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 60);
    }
    dragStateRef.current.active = false;
    dragStateRef.current.moved = false;
  };

  const shortRoleLabel = user
    ? user.role === "admin"
      ? "Admin"
      : user.role === "agronomist"
      ? isEn
        ? "Agronomist"
        : "Agronomis"
      : user.role === "farmer"
      ? isEn
        ? "Farmer"
        : "Petani"
      : isEn
      ? "Viewer"
      : "Pengamat"
    : "";

  return (
    <header className="sticky top-0 z-30 w-full border-b border-[#E2E6DF] bg-white/95 backdrop-blur-sm dark:border-[#263228] dark:bg-[#121813]/95">
      <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-2 px-3 py-2.5 sm:gap-8 sm:px-6 sm:py-3.5">
        <button
          type="button"
          onClick={() => onSelectTab("landing")}
          className="text-left font-display text-lg font-extrabold tracking-tight text-[#141A15] dark:text-[#EDF2EE] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#15803D] sm:text-xl"
        >
          SmartChilli
        </button>

        <nav
          aria-label={isEn ? "Primary navigation" : "Navigasi utama"}
          className="hidden lg:flex items-center gap-5 xl:gap-6 text-sm font-medium"
        >
          {visibleNavItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative inline-flex items-center gap-1.5 py-1.5 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#15803D] ${
                  isActive
                    ? "text-[#141A15] dark:text-[#EDF2EE] font-semibold"
                    : "text-[#576359] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
                }`}
              >
                {!user && (
                  <Lock className="h-3 w-3 opacity-60 shrink-0" aria-hidden="true" />
                )}
                <span>{item.label}</span>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute right-0 bottom-0 left-0 h-0.5 bg-[#15803D] dark:bg-[#4ADE80]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5 shrink-0 sm:gap-2.5">
          <PWAInstallButton language={language} />

          {onOpenAuth && (
            <button
              type="button"
              onClick={onOpenAuth}
              title={
                user
                  ? `${user.displayName} (${getRoleLabel(user.role, language)})`
                  : isEn
                  ? "Sign in with Google or Dev Demo"
                  : "Masuk dengan Google atau Akun Demo"
              }
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D7DDD4] bg-[#F8F9F7] px-2.5 py-1.5 text-xs font-semibold text-[#141A15] transition-colors hover:border-[#15803D] hover:text-[#15803D] whitespace-nowrap shrink-0 dark:border-[#2E3C30] dark:bg-[#0E120E] dark:text-[#EDF2EE] dark:hover:border-[#4ADE80] dark:hover:text-[#4ADE80] sm:min-h-[40px] sm:px-3 sm:py-2"
            >
              {user ? (
                <>
                  <User className="h-3.5 w-3.5 text-[#15803D] dark:text-[#4ADE80]" aria-hidden="true" />
                  <span className="max-w-[68px] truncate sm:max-w-[110px]">
                    {user.displayName.split(" ")[0]}
                  </span>
                  <span aria-hidden="true" className="hidden text-[#9BA59C] sm:inline">·</span>
                  <span className="hidden text-[#15803D] dark:text-[#4ADE80] sm:inline">
                    {user.authSource === "demo"
                      ? `Demo (${shortRoleLabel})`
                      : shortRoleLabel}
                  </span>
                </>
              ) : (
                <>
                  <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isEn ? "Sign In" : "Masuk"}</span>
                </>
              )}
            </button>
          )}

          {canUseDoctorCta && (
            <button
              type="button"
              onClick={onPrimaryAction}
              className="min-h-[38px] rounded-lg bg-[#15803D] px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#166534] dark:bg-[#149343] dark:hover:bg-[#137337] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] sm:min-h-[40px] sm:px-4 sm:py-2 sm:text-sm"
            >
              {isEn ? "Inspect Plant" : "Periksa Tanaman"}
            </button>
          )}
        </div>
      </div>

      <div className="relative flex w-full items-center border-t border-[#ECEFE9] dark:border-[#222D24] lg:hidden">
        {canScrollLeft && (
          <button
            type="button"
            onClick={() => scrollMobileNavBy(-160)}
            aria-label={isEn ? "Scroll navigation left" : "Geser menu ke kiri"}
            className="absolute top-0 bottom-0 left-0 z-10 flex w-9 items-center justify-start bg-gradient-to-r from-white via-white/95 to-transparent pl-1.5 text-[#465148] transition-colors hover:text-[#15803D] dark:from-[#121813] dark:via-[#121813]/95 dark:text-[#B8C4BA] dark:hover:text-[#4ADE80]"
          >
            <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        )}

        <nav
          ref={mobileNavRef}
          aria-label={isEn ? "Mobile navigation" : "Navigasi seluler"}
          onScroll={updateMobileNavScrollState}
          onWheel={handleMobileNavWheel}
          onPointerDown={handleMobileNavPointerDown}
          onPointerMove={handleMobileNavPointerMove}
          onPointerUp={endMobileNavDrag}
          onPointerCancel={endMobileNavDrag}
          onPointerLeave={endMobileNavDrag}
          className={`flex w-full min-w-0 items-center gap-4 overflow-x-auto overscroll-x-contain touch-pan-x select-none py-0.5 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden ${
            canScrollLeft ? "pl-8 sm:pl-9" : "pl-3 sm:pl-6"
          } ${canScrollRight ? "pr-9 sm:pr-10" : "pr-3 sm:pr-6"}`}
        >
          {visibleNavItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-nav-tab={item.id}
                onClick={() => {
                  if (suppressNextClickRef.current) return;
                  onSelectTab(item.id);
                }}
                className={`inline-flex min-h-[42px] shrink-0 items-center gap-1 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                  isActive
                    ? "border-b-2 border-[#15803D] font-semibold text-[#15803D] dark:border-[#4ADE80] dark:text-[#4ADE80]"
                    : "text-[#576359] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
                }`}
              >
                {!user && (
                  <Lock className="h-3 w-3 opacity-60 shrink-0" aria-hidden="true" />
                )}
                <span>{item.label}</span>
              </button>
            );
          })}
          <span className="w-2 shrink-0" aria-hidden="true" />
        </nav>

        {canScrollRight && (
          <button
            type="button"
            onClick={() => scrollMobileNavBy(160)}
            aria-label={isEn ? "Scroll navigation right" : "Geser menu ke kanan"}
            className="absolute top-0 right-0 bottom-0 z-10 flex w-9 items-center justify-end bg-gradient-to-l from-white via-white/95 to-transparent pr-1.5 text-[#465148] transition-colors hover:text-[#15803D] dark:from-[#121813] dark:via-[#121813]/95 dark:text-[#B8C4BA] dark:hover:text-[#4ADE80]"
          >
            <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        )}
      </div>
    </header>
  );
}
