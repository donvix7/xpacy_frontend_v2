"use client"
import { cloneElement, createContext, useCallback, useContext, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';


const NavMenuContext = createContext();


const NavMenu = ({children}) => {
    const [isOpen, setIsOpen] = useState(false);
    const open = useCallback(() => setIsOpen(prev => !prev), []);
    const close = useCallback(() => setIsOpen(false), []);

    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e) => {
            if (e.key === "Escape") setIsOpen(false);
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [isOpen]);

    const value = {isOpen, open, close};
    return (
        <NavMenuContext.Provider value={value}>{children}</NavMenuContext.Provider>
    )
}


const Open = ({children}) => {
    const {open, isOpen} = useContext(NavMenuContext)
    return cloneElement(children, {open, isOpen})
}


const Window = ({children, isSidebar}) => {
    const {isOpen, open, close} = useContext(NavMenuContext);
    const [mounted, setMounted] = useState(false);
    const [isRendered, setIsRendered] = useState(false);
    const [isActive, setIsActive] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    useEffect(() => {
        if (!isSidebar) return;

        let raf1 = null;
        let raf2 = null;
        let closeTimer = null;

        if (isOpen) {
            setIsRendered(true);
            raf1 = window.requestAnimationFrame(() => {
                raf2 = window.requestAnimationFrame(() => {
                    setIsActive(true);
                });
            });
        } else {
            setIsActive(false);
            closeTimer = window.setTimeout(() => {
                setIsRendered(false);
            }, 320);
        }

        return () => {
            if (raf1 !== null) window.cancelAnimationFrame(raf1);
            if (raf2 !== null) window.cancelAnimationFrame(raf2);
            if (closeTimer !== null) window.clearTimeout(closeTimer);
        };
    }, [isSidebar, isOpen]);

    useEffect(() => {
        if (!isSidebar || !isOpen) return;

        const originalOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        const mediaQuery = window.matchMedia("(min-width: 1024px)");
        const handleMediaChange = (event) => {
            if (event.matches) close();
        };
        if (mediaQuery.matches) close();
        mediaQuery.addEventListener("change", handleMediaChange);

        return () => {
            document.body.style.overflow = originalOverflow;
            mediaQuery.removeEventListener("change", handleMediaChange);
        };
    }, [isSidebar, isOpen, close]);

    if (isSidebar) {
        if (!mounted || !isRendered) return null;

        return createPortal(
            <div
                role="dialog"
                aria-modal="true"
                aria-label="Dashboard navigation"
                onClick={close}
                style={{
                    position: "fixed",
                    inset: 0,
                    zIndex: 9999,
                    opacity: isActive ? 1 : 0,
                    pointerEvents: isActive ? "auto" : "none",
                    transition: "opacity 280ms cubic-bezier(0.22, 1, 0.36, 1)",
                }}
                className="flex bg-black/50 backdrop-blur-xs"
            >
                {cloneElement(children, {open, close, isOpen, isVisible: isActive})}
            </div>,
            document.body
        );
    }

    return (
        <div
            aria-hidden={!isOpen}
            className={`absolute top-full left-0 bg-card border-b border-line shadow-2xl p-5 text-ink w-full z-40 flex flex-col gap-3 text-center ${isOpen ? "translate-x-0 pointer-events-auto" : "-translate-x-[150%] pointer-events-none"} transition-transform duration-300 ease-in-out`}
        >
            <p className='text-xs font-semibold text-mute uppercase tracking-widest'>Menu</p>
            {cloneElement(children, {open, close, isOpen})}
        </div>
    )
}

NavMenu.Open = Open;
NavMenu.Window = Window;

export default NavMenu;