import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react';
import { createPortal } from 'react-dom';

type Choice = {
  value: string;
  label: string;
  keywords: string[];
  disabled: boolean;
  group: string;
  selected: boolean;
};

function optionGroup(option: HTMLOptionElement) {
  return option.parentElement?.tagName === 'OPTGROUP'
    ? (option.parentElement as HTMLOptGroupElement)
    : null;
}

function visibleOptions(select: HTMLSelectElement) {
  return Array.from(select.options).filter(
    (option) => !option.hidden && !optionGroup(option)?.hidden,
  );
}

function normalized(text: string) {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s._–—-]+/gu, '');
}

/** Keep native labels, form values and change events with a shared popup. */
const Select = forwardRef<
  HTMLSelectElement,
  SelectHTMLAttributes<HTMLSelectElement> & {
    searchPlaceholder?: string;
    actionTrigger?: ReactNode;
  }
>(function Select(
  { className, children, searchPlaceholder, actionTrigger, ...props },
  ref,
) {
  const control = useRef<HTMLSelectElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const search = useRef({ text: '', at: 0 });
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [items, setChoices] = useState<Choice[]>([]);
  const [filter, setFilter] = useState('');
  const choices = matched(filter);
  function matched(value: string) {
    const term = normalized(value);
    if (!term) return items;
    const exact: Choice[] = [],
      partial: Choice[] = [];
    for (const item of items) {
      if (item.keywords.includes(term)) exact.push(item);
      else if (
        item.keywords.some((word) => word.includes(term)) ||
        normalized(item.group).includes(term)
      )
        partial.push(item);
    }
    return [...exact, ...partial];
  }
  const [active, setActive] = useState(-1);
  useImperativeHandle(ref, () => control.current!);

  const custom = !props.multiple && !(props.size && props.size > 1);
  const visible = open && !props.disabled && custom;

  // Focusing a native select during a tap can open a second picker on iOS.
  // Keep the form control for its options and change events, never as the touch target.
  const actions = actionTrigger != null;
  const classes = [actions ? 'zoj-action-trigger' : 'zoj-select', className]
    .filter(Boolean)
    .join(' ');

  const syncLabel = useCallback(() => {
    const select = control.current;
    if (actions || !trigger.current || !select) return;
    const label = select.options[select.selectedIndex]?.label ?? '';
    if (trigger.current.textContent !== label)
      trigger.current.textContent = label;
  }, [actions]);

  useLayoutEffect(syncLabel);
  useEffect(() => {
    const form = control.current?.form;
    if (!custom || !form) return;
    const onReset = () => queueMicrotask(syncLabel);
    form.addEventListener('reset', onReset);
    return () => form.removeEventListener('reset', onReset);
  }, [custom, props.form, syncLabel]);

  function openMenu() {
    const select = control.current;
    if (!select || select.disabled || !custom) return;
    setFilter('');
    const items = visibleOptions(select).map((option) => ({
      keywords: searchPlaceholder
        ? [option.label, ...(option.dataset.keywords ?? '').split('|')].map(
            normalized,
          )
        : [],
      value: option.value,
      label: option.label,
      disabled: option.disabled || Boolean(optionGroup(option)?.disabled),
      group: optionGroup(option)?.label ?? '',
      selected: option.selected,
    }));
    setChoices(items);
    const selected = items.findIndex((item) => item.selected && !item.disabled);
    const displayed = items.findIndex(
      (item) =>
        item.label === select.options[select.selectedIndex]?.label &&
        !item.disabled,
    );
    setActive(
      selected >= 0
        ? selected
        : displayed >= 0
          ? displayed
          : items.findIndex((item) => !item.disabled),
    );
    setOpen(true);
  }

  function choose(index: number) {
    const select = control.current;
    const choice = choices[index];
    if (!select || select.disabled || !choice || choice.disabled) return;
    const option = Array.from(select.options).find(
      (item) => item.value === choice.value,
    );
    if (!option || option.disabled || optionGroup(option)?.disabled) {
      setOpen(false);
      return;
    }
    select.value = choice.value;
    select.dispatchEvent(
      new select.ownerDocument.defaultView!.Event('change', { bubbles: true }),
    );
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }

  function move(direction: number) {
    for (let step = 1; step <= choices.length; step++) {
      const index =
        (active + direction * step + choices.length) % choices.length;
      if (!choices[index].disabled) {
        setActive(index);
        break;
      }
    }
  }

  useLayoutEffect(() => {
    if (!visible) return;
    const select = trigger.current;
    const menu = popup.current;
    if (!select || !menu) return;
    function place() {
      if (!select || !menu) return;
      const rect = select.getBoundingClientRect();
      const below = window.innerHeight - rect.bottom - 12;
      const above = rect.top - 12;
      const upwards = below < 160 && above > below;
      const width = Math.min(
        Math.max(rect.width, searchPlaceholder ? 305 : 180),
        window.innerWidth - 24,
      );
      menu.style.width = `${width}px`;
      menu.style.left = `${Math.max(12, Math.min(actions ? rect.right - width : rect.left, window.innerWidth - width - 12))}px`;
      menu.style.maxHeight = `${Math.max(80, Math.min(304, upwards ? above : below))}px`;
      menu.style.top = upwards ? 'auto' : `${rect.bottom + 6}px`;
      menu.style.bottom = upwards
        ? `${window.innerHeight - rect.top + 6}px`
        : 'auto';
    }
    place();
    if (searchPlaceholder && !window.matchMedia?.('(pointer: coarse)').matches)
      menu.querySelector('input')?.focus({ preventScroll: true });
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [visible, searchPlaceholder, actions]);

  useEffect(() => {
    if (!visible) return;
    function outside(event: PointerEvent) {
      const target = event.target as Node;
      if (
        !trigger.current?.contains(target) &&
        !popup.current?.contains(target)
      )
        setOpen(false);
    }
    document.addEventListener('pointerdown', outside, true);
    return () => document.removeEventListener('pointerdown', outside, true);
  }, [visible]);

  useEffect(() => {
    if (visible)
      popup.current
        ?.querySelector(`[data-index="${active}"]`)
        ?.scrollIntoView?.({ block: 'nearest' });
  }, [active, visible, filter]);

  function handleKey(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'Tab') {
      setOpen(false);
      return;
    }
    if (event.key === 'Escape' && visible) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      return;
    }
    if (
      ['ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter', ' '].includes(event.key)
    ) {
      event.preventDefault();
      if (!visible) {
        openMenu();
        return;
      }
      if (event.key === 'Enter' || event.key === ' ') choose(active);
      else if (event.key === 'Home')
        setActive(choices.findIndex((choice) => !choice.disabled));
      else if (event.key === 'End')
        setActive(choices.findLastIndex((choice) => !choice.disabled));
      else move(event.key === 'ArrowDown' ? 1 : -1);
      return;
    }
    if (
      event.key.length === 1 &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey
    ) {
      event.preventDefault();
      const now = Date.now();
      search.current = {
        text:
          (now - search.current.at < 600 ? search.current.text : '') +
          event.key.toLocaleLowerCase(),
        at: now,
      };
      const items = visible
        ? choices
        : visibleOptions(control.current!).map((option) => ({
            label: option.label,
            disabled: option.disabled || Boolean(optionGroup(option)?.disabled),
          }));
      if (!visible) openMenu();
      const index = items.findIndex(
        (item) =>
          !item.disabled &&
          item.label.toLocaleLowerCase().startsWith(search.current.text),
      );
      if (index >= 0) setActive(index);
    }
  }

  const popupProps = {
    'data-open': visible,
    'aria-expanded': custom ? visible : undefined,
    'aria-controls': visible ? listId : undefined,
    'aria-activedescendant':
      visible && active >= 0 ? listId + '-' + active : undefined,
  };

  return (
    <>
      {custom && (
        <button
          type="button"
          role={actions ? undefined : 'combobox'}
          id={props.id}
          ref={trigger}
          className={classes}
          style={props.style}
          title={props.title}
          disabled={props.disabled}
          tabIndex={props.tabIndex}
          autoFocus={props.autoFocus}
          aria-label={props['aria-label']}
          aria-labelledby={props['aria-labelledby']}
          aria-describedby={props['aria-describedby']}
          aria-required={props.required}
          aria-invalid={props['aria-invalid']}
          aria-haspopup={actions ? 'menu' : 'listbox'}
          {...popupProps}
          onClick={(event) => {
            event.currentTarget.focus({ preventScroll: true });
            if (visible) setOpen(false);
            else openMenu();
          }}
          onBlur={(e) => {
            if (!popup.current?.contains(e.relatedTarget)) setOpen(false);
          }}
          onKeyDown={handleKey}
        >
          {actionTrigger}
        </button>
      )}
      <select
        {...props}
        ref={control}
        {...(custom
          ? {
              hidden: true,
              inert: true,
              id: undefined,
              autoFocus: false,
              tabIndex: -1,
              'aria-hidden': true,
              style: { display: 'none' },
            }
          : { className: classes })}
      >
        {children}
      </select>
      {visible &&
        control.current &&
        createPortal(
          <div
            ref={popup}
            className="zoj-select-menu"
            onPointerDown={(event) => {
              if (
                event.pointerType !== 'touch' &&
                (event.target as Element).tagName !== 'INPUT'
              )
                event.preventDefault();
            }}
            onMouseDown={(event) => {
              if ((event.target as Element).tagName !== 'INPUT')
                event.preventDefault();
            }}
          >
            {searchPlaceholder && (
              <div className="zoj-select-search">
                <input
                  type="search"
                  aria-label="항목 검색"
                  placeholder={searchPlaceholder}
                  role="combobox"
                  aria-controls={listId}
                  aria-expanded={visible}
                  aria-autocomplete="list"
                  aria-activedescendant={
                    active >= 0 ? listId + '-' + active : undefined
                  }
                  value={filter}
                  onChange={(event) => {
                    const value = event.target.value;
                    setFilter(value);
                    setActive(
                      matched(value).findIndex((choice) => !choice.disabled),
                    );
                    if (popup.current) popup.current.scrollTop = 0;
                  }}
                  onBlur={(event) => {
                    if (
                      event.relatedTarget !== trigger.current &&
                      !popup.current?.contains(event.relatedTarget)
                    )
                      setOpen(false);
                  }}
                  onKeyDown={(event) => {
                    if (event.nativeEvent.isComposing) return;
                    if (event.key === 'Tab') {
                      setOpen(false);
                      return;
                    }
                    if (
                      !['Enter', 'Escape', 'ArrowUp', 'ArrowDown'].includes(
                        event.key,
                      )
                    )
                      return;
                    event.preventDefault();
                    event.stopPropagation();
                    if (event.key === 'Escape') {
                      setOpen(false);
                      trigger.current?.focus({ preventScroll: true });
                    } else if (event.key === 'Enter') choose(active);
                    else move(event.key === 'ArrowUp' ? -1 : 1);
                  }}
                />
              </div>
            )}
            <div
              role={actions ? 'menu' : 'listbox'}
              id={listId}
              aria-label={props['aria-label'] || '선택 항목'}
            >
              {choices.map((choice, index) => (
                <div key={`${index}-${choice.value}`}>
                  {choice.group &&
                  (index === 0 || choices[index - 1].group !== choice.group) ? (
                    <div className="zoj-select-group">{choice.group}</div>
                  ) : null}
                  <div
                    role={actions ? 'menuitem' : 'option'}
                    id={`${listId}-${index}`}
                    data-index={index}
                    aria-selected={actions ? undefined : choice.selected}
                    aria-disabled={choice.disabled || undefined}
                    data-active={active === index}
                    className="zoj-select-option"
                    onPointerMove={(event) => {
                      if (event.pointerType === 'mouse' && !choice.disabled)
                        setActive(index);
                    }}
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      choose(index);
                    }}
                  >
                    <span>{choice.label}</span>
                  </div>
                </div>
              ))}
            </div>
            {searchPlaceholder && !choices.length && (
              <p className="zoj-select-empty" role="status">
                검색 결과가 없습니다.
              </p>
            )}
          </div>,
          control.current.closest('dialog') || document.body,
        )}
    </>
  );
});

export default Select;
