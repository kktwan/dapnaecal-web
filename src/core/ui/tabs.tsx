import {
  createContext,
  useCallback,
  useContext,
  useId,
  useMemo,
  useState,
  type ComponentProps,
  type KeyboardEvent,
} from 'react';
import { cn } from '../utils/cn';

type TabsContextValue = {
  value: string;
  select: (value: string) => void;
  baseId: string;
};

const TabsContext = createContext<TabsContextValue | null>(null);

const useTabs = () => {
  const ctx = useContext(TabsContext);
  if (!ctx) throw new Error('Tabs 하위 컴포넌트는 <Tabs> 안에서만 사용');
  return ctx;
};

const triggerId = (baseId: string, value: string) => `${baseId}-trigger-${value}`;
const contentId = (baseId: string, value: string) => `${baseId}-content-${value}`;

type TabsProps = Omit<ComponentProps<'div'>, 'defaultValue' | 'onChange'> & {
  /** 선택된 탭 (제어 모드). 없으면 defaultValue 로 시작해 내부에서 관리한다 */
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
};

/**
 * shadcn/ui Tabs 와 같은 사용법 (Radix 없이 구현).
 *
 *   <Tabs value={tab} onValueChange={setTab}>
 *     <TabsList aria-label="..."><TabsTrigger value="a">A</TabsTrigger>…</TabsList>
 *     <TabsContent value="a">…</TabsContent>
 *   </Tabs>
 *
 * 탭 목록에서 ←/→ · Home/End 로 이동하면 바로 그 탭이 선택된다.
 */
function Tabs({ value: valueProp, defaultValue = '', onValueChange, className, ...props }: TabsProps) {
  const [innerValue, setInnerValue] = useState(defaultValue);
  const controlled = valueProp !== undefined;
  const value = controlled ? valueProp : innerValue;
  const baseId = useId();

  const select = useCallback(
    (next: string) => {
      if (!controlled) setInnerValue(next);
      onValueChange?.(next);
    },
    [controlled, onValueChange],
  );

  const ctx = useMemo<TabsContextValue>(() => ({ value, select, baseId }), [value, select, baseId]);

  return (
    <TabsContext value={ctx}>
      <div data-slot="tabs" className={cn('flex flex-col gap-2', className)} {...props} />
    </TabsContext>
  );
}

/** 키 → 다음 탭 위치 (양 끝에서는 반대편으로 돈다) */
const nextTabIndex = (key: string, current: number, last: number): number | null => {
  switch (key) {
    case 'Home':
      return 0;
    case 'End':
      return last;
    case 'ArrowLeft':
      return current <= 0 ? last : current - 1;
    case 'ArrowRight':
      return current >= last ? 0 : current + 1;
    default:
      return null;
  }
};

function TabsList({ className, onKeyDown, ...props }: ComponentProps<'div'>) {
  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented) return;

    const tabs = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]:not(:disabled)'));
    const current = tabs.findIndex((t) => t === document.activeElement);
    const index = nextTabIndex(e.key, current, tabs.length - 1);
    if (index === null || tabs.length === 0) return;

    e.preventDefault();
    const next = tabs[index];
    next.focus();
    next.click(); // 포커스 이동 = 선택 (자동 활성화)
  };

  return (
    <div
      data-slot="tabs-list"
      role="tablist"
      aria-orientation="horizontal"
      className={cn('inline-flex w-fit items-center rounded-lg bg-muted p-1 text-muted-foreground', className)}
      onKeyDown={handleKeyDown}
      {...props}
    />
  );
}

type TabsTriggerProps = Omit<ComponentProps<'button'>, 'value'> & { value: string };

function TabsTrigger({ value, className, onClick, ...props }: TabsTriggerProps) {
  const ctx = useTabs();
  const active = ctx.value === value;

  return (
    <button
      data-slot="tabs-trigger"
      type="button"
      role="tab"
      id={triggerId(ctx.baseId, value)}
      aria-selected={active}
      aria-controls={contentId(ctx.baseId, value)}
      data-state={active ? 'active' : 'inactive'}
      tabIndex={active ? 0 : -1}
      className={cn(
        'inline-flex items-center justify-center gap-1.5 rounded-md px-4 py-1.5 text-sm font-medium whitespace-nowrap transition-colors outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-xs',
        className,
      )}
      onClick={(e) => {
        onClick?.(e);
        if (!e.defaultPrevented && !active) ctx.select(value);
      }}
      {...props}
    />
  );
}

type TabsContentProps = ComponentProps<'div'> & { value: string };

/** 선택된 탭의 내용만 그린다 */
function TabsContent({ value, className, ...props }: TabsContentProps) {
  const ctx = useTabs();
  if (ctx.value !== value) return null;

  return (
    <div
      data-slot="tabs-content"
      role="tabpanel"
      id={contentId(ctx.baseId, value)}
      aria-labelledby={triggerId(ctx.baseId, value)}
      tabIndex={0}
      className={cn('flex-1 outline-none', className)}
      {...props}
    />
  );
}

export { Tabs, TabsList, TabsTrigger, TabsContent };
