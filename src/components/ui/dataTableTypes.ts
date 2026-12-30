import {
  columnFilteringFeature,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFns,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  sortFns,
  tableFeatures,
  type CellData,
  type ColumnDef,
  type RowData,
} from '@tanstack/vue-table';

export interface UiDataTableColumnMeta {
  align?: 'left' | 'center' | 'right';
  numeric?: boolean;
  headerClass?: string;
  cellClass?: string;
  width?: string;
  getCellStyle?: (row: unknown) => Record<string, string> | undefined;
}

export const uiDataTableFeatures = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  rowPaginationFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  filterFns,
  sortFns,
  columnMeta: {} as UiDataTableColumnMeta,
});

export type UiDataTableFeatures = typeof uiDataTableFeatures;

export type UiDataTableColumn<
  TData extends RowData,
  TValue extends CellData = CellData,
> = ColumnDef<UiDataTableFeatures, TData, TValue>;
