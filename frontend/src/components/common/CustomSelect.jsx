import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';
import './CustomSelect.css';

const normalizeOptions = (options = []) =>
  options.map((opt) =>
    typeof opt === 'string' || typeof opt === 'number'
      ? { value: String(opt), label: String(opt), disabled: false }
      : {
          value: opt.value == null ? '' : String(opt.value),
          label: opt.label == null ? String(opt.value ?? '') : String(opt.label),
          disabled: Boolean(opt.disabled),
        },
  );

export default function CustomSelect({
  options = [],
  value,
  defaultValue = '',
  onChange,
  placeholder = 'Chọn...',
  icon = null,
  id,
  name,
  required = false,
  disabled = false,
  ariaLabel,
  ariaInvalid = false,
  ariaDescribedBy,
  size = 'md',
  variant = 'default',
  pill = false,
  autoWidth = false,
  className = '',
  triggerClassName = '',
  menuMinWidth = 0,
  onBeforeOpen,
}) {
  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState(() =>
    defaultValue == null ? '' : String(defaultValue),
  );
  const currentValue = isControlled ? (value == null ? '' : String(value)) : internalValue;

  const normalizedOptions = useMemo(() => normalizeOptions(options), [options]);
  const selectedOption = useMemo(
    () => normalizedOptions.find((opt) => opt.value === currentValue) || null,
    [normalizedOptions, currentValue],
  );

  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [menuStyle, setMenuStyle] = useState(null);
  const [isUpward, setIsUpward] = useState(false);

  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const listboxId = useId();

  const updateMenuPosition = useCallback(() => {
    const triggerEl = triggerRef.current;
    if (!triggerEl) return;

    const rect = triggerEl.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const viewportWidth = window.innerWidth;
    const estimatedMenuHeight = Math.min(normalizedOptions.length * 36 + 16, 268);
    const spaceBelow = viewportHeight - rect.bottom - 10;
    const spaceAbove = rect.top - 10;
    const openUpward = spaceBelow < Math.min(estimatedMenuHeight, 180) && spaceAbove > spaceBelow;

    const width = Math.min(Math.max(rect.width, menuMinWidth || 160), viewportWidth - 16);
    const left = Math.max(8, Math.min(rect.left, viewportWidth - width - 8));

    setIsUpward(openUpward);
    if (openUpward) {
      setMenuStyle({
        left: `${left}px`,
        bottom: `${viewportHeight - rect.top + 6}px`,
        minWidth: `${width}px`,
        maxWidth: `${Math.min(Math.max(width, 320), viewportWidth - 16)}px`,
        maxHeight: `${Math.max(120, Math.min(268, spaceAbove - 6))}px`,
      });
    } else {
      setMenuStyle({
        left: `${left}px`,
        top: `${rect.bottom + 6}px`,
        minWidth: `${width}px`,
        maxWidth: `${Math.min(Math.max(width, 320), viewportWidth - 16)}px`,
        maxHeight: `${Math.max(120, Math.min(268, spaceBelow - 6))}px`,
      });
    }
  }, [menuMinWidth, normalizedOptions.length]);

  const openMenu = useCallback(
    (event) => {
      if (disabled) return;
      if (onBeforeOpen && onBeforeOpen(event) === false) return;
      const selectedIdx = normalizedOptions.findIndex(
        (opt) => opt.value === currentValue && !opt.disabled,
      );
      const firstEnabledIdx = normalizedOptions.findIndex((opt) => !opt.disabled);
      setHighlightedIndex(selectedIdx >= 0 ? selectedIdx : firstEnabledIdx);
      updateMenuPosition();
      setIsOpen(true);
    },
    [currentValue, disabled, normalizedOptions, onBeforeOpen, updateMenuPosition],
  );

  const closeMenu = useCallback(() => {
    setIsOpen(false);
    setHighlightedIndex(-1);
  }, []);

  const commitValue = useCallback(
    (nextValue) => {
      if (!isControlled) {
        setInternalValue(nextValue);
      }
      onChange?.(nextValue);
      closeMenu();
      triggerRef.current?.focus();
    },
    [closeMenu, isControlled, onChange],
  );

  useEffect(() => {
    if (!isOpen) return undefined;

    updateMenuPosition();

    const handlePointerDown = (event) => {
      if (
        triggerRef.current?.contains(event.target) ||
        menuRef.current?.contains(event.target)
      ) {
        return;
      }
      closeMenu();
    };

    const handleScroll = (event) => {
      if (menuRef.current && menuRef.current.contains(event.target)) {
        return;
      }
      updateMenuPosition();
    };

    const handleResize = () => updateMenuPosition();

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closeMenu();
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown, true);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('resize', handleResize);
    window.addEventListener('keydown', handleKeyDown, true);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [closeMenu, isOpen, updateMenuPosition]);

  useEffect(() => {
    if (!isOpen || highlightedIndex < 0 || !menuRef.current) return;
    const optionEl = menuRef.current.querySelector(`[data-option-index="${highlightedIndex}"]`);
    optionEl?.scrollIntoView({ block: 'nearest' });
  }, [highlightedIndex, isOpen]);

  const moveHighlight = (step) => {
    if (normalizedOptions.length === 0) return;
    let index = highlightedIndex;
    for (let attempt = 0; attempt < normalizedOptions.length; attempt += 1) {
      index = (index + step + normalizedOptions.length) % normalizedOptions.length;
      if (!normalizedOptions[index].disabled) {
        setHighlightedIndex(index);
        return;
      }
    }
  };

  const handleTriggerKeyDown = (event) => {
    if (disabled) return;

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!isOpen) {
        openMenu(event);
      } else {
        moveHighlight(event.key === 'ArrowDown' ? 1 : -1);
      }
      return;
    }

    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!isOpen) {
        openMenu(event);
      } else if (highlightedIndex >= 0 && !normalizedOptions[highlightedIndex]?.disabled) {
        commitValue(normalizedOptions[highlightedIndex].value);
      }
      return;
    }

    if (event.key === 'Tab' && isOpen) {
      closeMenu();
    }
  };

  const displayLabel = selectedOption ? selectedOption.label : placeholder;
  const isShowingPlaceholder = !selectedOption || (selectedOption.value === '' && required);

  const wrapperClasses = [
    'saf-select',
    size === 'sm' ? 'saf-select-sm' : size === 'lg' ? 'saf-select-lg' : '',
    variant === 'soft' ? 'saf-select-soft' : variant === 'white' ? 'saf-select-white' : '',
    pill ? 'saf-select-pill' : '',
    autoWidth ? 'saf-select-auto' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const triggerClasses = [
    'saf-select-trigger',
    isOpen ? 'is-open' : '',
    ariaInvalid ? 'is-invalid' : '',
    triggerClassName,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={wrapperClasses}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-controls={isOpen ? listboxId : undefined}
        aria-invalid={ariaInvalid || undefined}
        aria-describedby={ariaDescribedBy}
        disabled={disabled}
        className={triggerClasses}
        onClick={(event) => {
          if (isOpen) {
            closeMenu();
          } else {
            openMenu(event);
          }
        }}
        onKeyDown={handleTriggerKeyDown}
      >
        {icon && <span className="saf-select-leading">{icon}</span>}
        <span className={`saf-select-value${isShowingPlaceholder ? ' is-placeholder' : ''}`}>
          {displayLabel}
        </span>
        <span className="saf-select-chevron" aria-hidden="true">
          <ChevronDown size={size === 'sm' ? 14 : 15} />
        </span>
      </button>

      <select
        className="saf-select-native"
        tabIndex={-1}
        aria-hidden="true"
        name={name}
        required={required}
        disabled={disabled}
        value={currentValue}
        onChange={(event) => {
          const next = event.target.value;
          if (!isControlled) setInternalValue(next);
          onChange?.(next);
        }}
      >
        {!normalizedOptions.some((opt) => opt.value === '') && (
          <option value="" disabled={required}>
            {placeholder}
          </option>
        )}
        {normalizedOptions.map((opt) => (
          <option key={opt.value} value={opt.value} disabled={opt.disabled}>
            {opt.label}
          </option>
        ))}
      </select>

      {isOpen &&
        menuStyle &&
        createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            className={`saf-select-menu${size === 'sm' ? ' saf-select-menu-sm' : ''}${isUpward ? ' is-upward' : ''}`}
            style={menuStyle}
          >
            {normalizedOptions.length === 0 ? (
              <div className="saf-select-empty">Không có lựa chọn nào</div>
            ) : (
              normalizedOptions.map((opt, index) => {
                const isSelected = opt.value === currentValue;
                const isHighlighted = index === highlightedIndex;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    disabled={opt.disabled}
                    data-option-index={index}
                    className={`saf-select-option${isSelected ? ' is-selected' : ''}${isHighlighted ? ' is-highlighted' : ''}`}
                    onMouseEnter={() => {
                      if (!opt.disabled) setHighlightedIndex(index);
                    }}
                    onClick={() => {
                      if (!opt.disabled) commitValue(opt.value);
                    }}
                  >
                    <span className="saf-select-option-label">{opt.label}</span>
                    {isSelected && (
                      <span className="saf-select-check" aria-hidden="true">
                        <Check size={14} strokeWidth={2.5} />
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}
