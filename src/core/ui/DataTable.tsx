import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type Column,
  type ColumnDef,
  type ColumnMeta,
  type OnChangeFn,
  type PaginationState,
  type RowData,
  type RowSelectionState,
  type SortingState,
  type Table as TanstackTable,
  type VisibilityState,
} from '@tanstack/react-table';

declare module '@tanstack/react-table' {
  // oxlint-disable-next-line typescript/no-unused-vars
  interface ColumnMeta<TData extends RowData, TValue> {
    label?: string;
    align?: 'left' | 'center' | 'right';
    width?: CSSProperties['width'];
    className?: string;
    headerClassName?: string;
  }
}
import { ArrowDown, ArrowUp, ArrowUpDown, Check, SlidersHorizontal, X } from 'lucide-react';
import { cn } from '../utils/cn';
import { Badge } from './badge';
import { Button } from './button';
import { Checkbox } from './checkbox';
import { PageLoader } from './PageLoader';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './table';

export type { ColumnDef, RowSelectionState, SortingState, VisibilityState } from '@tanstack/react-table';

type Props<TData> = {
  /** TanStack 컬럼 정의. 정렬·너비·클래스·메뉴 이름은 meta: { align, width, className, headerClassName, label } */
  // oxlint-disable-next-line typescript/no-explicit-any -- TanStack 권장 형태 (컬럼마다 TValue 가 다름)
  columns: ColumnDef<TData, any>[];
  data: TData[];
  /** 행 식별자. selectedRowId / rowSelection 키로 쓰인다 (기본: 배열 인덱스) */
  getRowId?: (row: TData, index: number) => string;

  isLoading?: boolean;
  /** 이전 데이터를 보여주는 중(placeholderData) → 흐리게 */
  isStale?: boolean;
  emptyText?: ReactNode;

  /** 상세 패널 등으로 '보고 있는' 행 (getRowId 값과 비교) */
  selectedRowId?: string | null;
  onRowClick?: (row: TData) => void;
  /** 행(tr)에 붙일 Tailwind 클래스 */
  rowClassName?: (row: TData) => string | undefined;

  /** 정렬 (DataTableColumnHeader 를 쓴 컬럼). 기본 true */
  enableSorting?: boolean;
  initialSorting?: SortingState;
  /** 툴바에 '컬럼' 표시/숨김 메뉴 */
  enableColumnVisibility?: boolean;
  initialColumnVisibility?: VisibilityState;

  /** 맨 앞에 체크박스 열을 붙인다. rowSelection 을 넘기면 제어 모드 */
  enableRowSelection?: boolean;
  rowSelection?: RowSelectionState;
  onRowSelectionChange?: OnChangeFn<RowSelectionState>;
  /** 선택된 행이 있을 때 툴바에 보일 일괄 작업 버튼 */
  renderSelectionActions?: (selectedRows: TData[]) => ReactNode;

  /** 클라이언트 페이징: 정렬을 '전체 데이터' 에 적용한 뒤 이 페이지만 보여 준다. 서버 페이징이면 넘기지 않는다 */
  pagination?: PaginationState;

  toolbarLeft?: ReactNode;
  toolbarRight?: ReactNode;
  /** 툴바와 표 사이 (에러 메시지 등) */
  banner?: ReactNode;
  className?: string;
};

const EMPTY_SELECTION: RowSelectionState = {};

type ColumnAlign = NonNullable<ColumnMeta<unknown, unknown>['align']>;

/** meta.align → th/td 정렬 클래스 (헤더와 본문이 항상 같은 기준선을 쓰도록 한곳에서 정한다) */
const ALIGN_CLASS: Record<ColumnAlign, string> = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right',
};

/**
 * 정렬 버튼의 바깥 여백 상쇄 + 아이콘 위치.
 *  - left: 버튼 안쪽 여백만큼 왼쪽으로 당겨 제목 시작이 셀 본문 시작과 맞는다 (아이콘은 제목 뒤)
 *  - right: 오른쪽으로 당기고 아이콘을 제목 앞에 둬, 제목 끝이 숫자 끝과 맞는다
 *  - center: 여백 상쇄 없이 가운데
 */
const SORT_BUTTON_ALIGN_CLASS: Record<ColumnAlign, string> = {
  left: '-ml-2.5',
  center: '',
  right: '-mr-2.5 flex-row-reverse',
};

/**
 * shadcn/ui Data Table 패턴 (TanStack Table v8 + shadcn Table).
 * 컬럼 정의만 넘기면 정렬 / 컬럼 표시 토글 / 체크박스 선택 / 로딩 / 빈 목록 / 선택 행을 맡는다
 */
export function DataTable<TData>({
  columns,
  data,
  getRowId,
  isLoading,
  isStale,
  emptyText = '데이터가 없습니다.',
  selectedRowId,
  onRowClick,
  rowClassName,
  enableSorting = true,
  initialSorting = [],
  enableColumnVisibility,
  initialColumnVisibility = {},
  enableRowSelection,
  rowSelection: rowSelectionProp,
  onRowSelectionChange,
  renderSelectionActions,
  pagination,
  toolbarLeft,
  toolbarRight,
  banner,
  className,
}: Props<TData>) {
  const [sorting, setSorting] = useState<SortingState>(initialSorting);
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>(initialColumnVisibility);
  const [innerSelection, setInnerSelection] = useState<RowSelectionState>(EMPTY_SELECTION);
  const rowSelection = rowSelectionProp ?? innerSelection;

  const allColumns = useMemo(
    () => (enableRowSelection ? [selectColumn<TData>(), ...columns] : columns),
    [columns, enableRowSelection],
  );

  // TanStack Table 은 React Compiler 자동 메모이제이션과 맞지 않아 이 컴포넌트는 컴파일러가 건너뛴다 (동작에는 문제 없음)
  // oxlint-disable-next-line react/incompatible-library
  const table = useReactTable({
    data,
    columns: allColumns,
    getRowId,
    state: {
      sorting,
      columnVisibility,
      rowSelection,
      ...(pagination && { pagination }),
    },
    enableSorting,
    enableRowSelection: !!enableRowSelection,
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: onRowSelectionChange ?? setInnerSelection,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    ...(pagination && { getPaginationRowModel: getPaginationRowModel() }),
    // 페이지 번호는 바깥(Pagination + 주소)이 관리한다
    autoResetPageIndex: false,
  });

  const rows = table.getRowModel().rows;
  const colSpan = table.getVisibleLeafColumns().length || 1;
  const selectedRows = enableRowSelection ? table.getSelectedRowModel().rows : [];
  const showToolbar = toolbarLeft || toolbarRight || enableColumnVisibility || selectedRows.length > 0;

  return (
    <div data-slot="data-table" className={className}>
      {showToolbar && (
        <div className="flex flex-col gap-3 border-b px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {toolbarLeft}
            {selectedRows.length > 0 && (
              <span className="inline-flex items-center gap-1.5">
                <Badge variant="default" className="tabular-nums">
                  {selectedRows.length}개 선택
                </Badge>
                {renderSelectionActions?.(selectedRows.map((r) => r.original))}
                <Button variant="ghost" size="sm" onClick={() => table.resetRowSelection()}>
                  <X aria-hidden />
                  선택 해제
                </Button>
              </span>
            )}
          </div>
          {(toolbarRight || enableColumnVisibility) && (
            <div className="flex flex-wrap items-center gap-2">
              {toolbarRight}
              {enableColumnVisibility && <DataTableViewOptions table={table} />}
            </div>
          )}
        </div>
      )}
      {banner}

      <Table
        aria-busy={isLoading || undefined}
        className={cn('min-w-max table-fixed transition-opacity', isStale && 'opacity-60')}
      >
        <TableHeader className="bg-muted/40">
          {table.getHeaderGroups().map((hg) => (
            <TableRow key={hg.id} className="hover:bg-transparent">
              {hg.headers.map((header) => {
                const meta = header.column.columnDef.meta;
                const sorted = header.column.getIsSorted();
                return (
                  <TableHead
                    key={header.id}
                    style={meta?.width !== undefined ? { width: meta.width } : undefined}
                    className={cn(ALIGN_CLASS[meta?.align ?? 'left'], meta?.headerClassName)}
                    aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined}
                  >
                    {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                  </TableHead>
                );
              })}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {isLoading ? (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={colSpan} className="h-32 text-center text-muted-foreground">
                <PageLoader inline />
              </TableCell>
            </TableRow>
          ) : rows.length === 0 ? (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={colSpan} className="h-32 text-center text-muted-foreground">
                {emptyText}
              </TableCell>
            </TableRow>
          ) : (
            rows.map((row) => {
              const active = selectedRowId != null && row.id === selectedRowId;
              return (
                <TableRow
                  key={row.id}
                  data-state={active || row.getIsSelected() ? 'selected' : undefined}
                  aria-selected={selectedRowId !== undefined ? active : undefined}
                  className={cn(onRowClick && 'cursor-pointer', rowClassName?.(row.original))}
                  onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                >
                  {row.getVisibleCells().map((cell) => {
                    const meta = cell.column.columnDef.meta;
                    // 잘린 글자를 마우스를 올려 볼 수 있게 문자열 값은 title 로. 숫자는 셀의 서식(천 단위 등)과 달라 넣지 않는다
                    const raw = cell.getValue();
                    const title = typeof raw === 'string' && raw ? raw : undefined;
                    return (
                      <TableCell
                        key={cell.id}
                        title={title}
                        className={cn('truncate', ALIGN_CLASS[meta?.align ?? 'left'], meta?.className)}
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </TableCell>
                    );
                  })}
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>
    </div>
  );
}

/** 정렬 가능한 헤더. 컬럼 정의에서 한 줄로: header: ({ column }) => <DataTableColumnHeader column={column} title="이름" /> */
export function DataTableColumnHeader<TData, TValue>({
  column,
  title,
  className,
}: {
  column: Column<TData, TValue>;
  title: string;
  className?: string;
}) {
  if (!column.getCanSort()) return <span className={className}>{title}</span>;

  const sorted = column.getIsSorted();
  const Icon = sorted === 'asc' ? ArrowUp : sorted === 'desc' ? ArrowDown : ArrowUpDown;
  const next = column.getNextSortingOrder();
  const align = column.columnDef.meta?.align ?? 'left';

  return (
    <Button
      variant="ghost"
      size="sm"
      className={cn(
        'h-7 px-2.5 text-xs font-medium text-muted-foreground',
        SORT_BUTTON_ALIGN_CLASS[align],
        sorted && 'text-foreground',
        className,
      )}
      onClick={column.getToggleSortingHandler()}
      title={next === 'asc' ? '오름차순 정렬' : next === 'desc' ? '내림차순 정렬' : '정렬 해제'}
    >
      {title}
      <Icon className={cn('size-3.5', !sorted && 'opacity-50')} aria-hidden />
    </Button>
  );
}

/** 툴바의 '컬럼' 버튼: 컬럼 표시/숨김 메뉴 */
function DataTableViewOptions<TData>({ table }: { table: TanstackTable<TData> }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // 바깥 클릭 / Escape 로 닫기
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const hideable = table.getAllLeafColumns().filter((c) => c.getCanHide());

  return (
    <div ref={rootRef} className="relative">
      <Button
        ref={buttonRef}
        variant="outline"
        size="sm"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <SlidersHorizontal aria-hidden />
        컬럼
      </Button>
      {open && (
        <div
          role="menu"
          aria-label="표시할 컬럼"
          className="absolute right-0 z-50 mt-1 min-w-40 rounded-md border bg-popover p-1 text-popover-foreground shadow-md"
        >
          <p className="px-2 py-1.5 text-xs font-medium text-muted-foreground">표시할 컬럼</p>
          {hideable.map((c) => {
            const visible = c.getIsVisible();
            const header = c.columnDef.header;
            const label = c.columnDef.meta?.label ?? (typeof header === 'string' ? header : c.id);
            return (
              <button
                key={c.id}
                type="button"
                role="menuitemcheckbox"
                aria-checked={visible}
                className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm outline-none hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent"
                onClick={() => c.toggleVisibility(!visible)}
              >
                <span className="flex size-4 items-center justify-center">
                  {visible && <Check className="size-4" aria-hidden />}
                </span>
                {label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** enableRowSelection 일 때 맨 앞에 붙는 체크박스 열 (현재 페이지 전체 선택) */
function selectColumn<TData>(): ColumnDef<TData> {
  return {
    id: '__select',
    meta: { width: 44, className: 'overflow-visible', headerClassName: 'pr-0' },
    enableSorting: false,
    enableHiding: false,
    header: ({ table }) => (
      <Checkbox
        aria-label="현재 페이지 전체 선택"
        checked={table.getIsAllPageRowsSelected() ? true : table.getIsSomePageRowsSelected() ? 'indeterminate' : false}
        onCheckedChange={(v) => table.toggleAllPageRowsSelected(v)}
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        aria-label="행 선택"
        checked={row.getIsSelected()}
        disabled={!row.getCanSelect()}
        onCheckedChange={(v) => row.toggleSelected(v)}
        // 체크박스 클릭이 행 클릭(상세 열기 / 이동)으로 번지지 않게
        onClick={(e) => e.stopPropagation()}
      />
    ),
  };
}
