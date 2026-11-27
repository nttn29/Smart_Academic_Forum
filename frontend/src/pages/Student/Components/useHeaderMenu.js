import { useCallback, useEffect, useRef, useState } from 'react';

export default function useHeaderMenu(menuId, activeMenu, onActivate, onDeactivate) {
  const [isLocallyOpen, setIsLocallyOpen] = useState(false);
  const menuRef = useRef(null);
  const isOpen = isLocallyOpen && activeMenu === menuId;

  const closeMenu = useCallback(() => {
    setIsLocallyOpen(false);
    onDeactivate(menuId);
  }, [menuId, onDeactivate]);

  const toggleMenu = useCallback(() => {
    if (isOpen) {
      closeMenu();
      return;
    }

    setIsLocallyOpen(true);
    onActivate(menuId);
  }, [closeMenu, isOpen, menuId, onActivate]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) closeMenu();
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [closeMenu, isOpen]);

  return { isOpen, menuRef, toggleMenu, closeMenu };
}
