import { useState } from 'react';
import { useAccountDocument } from './accountDocument';

export const catalogPageSizes = [10, 20, 30, 50, 100] as const;
const defaultSize = 20;
const guestKey = 'zoj.problems.guest.catalogPageSize.v1';

function guestSize() {
  try {
    return Number(window.localStorage.getItem(guestKey));
  } catch {
    return defaultSize;
  }
}

type CatalogSettings = { revision: number; page_size: number };

export function useCatalogPageSize(token?: string) {
  const [initial] = useState(() => ({
    revision: 0,
    page_size: token ? defaultSize : guestSize(),
  }));
  const { value, status, update, retry, load } =
    useAccountDocument<CatalogSettings>({
      path: '/me/catalog-settings',
      token,
      initial,
      previous: () => undefined,
      delay: 150,
    });
  const pageSize =
    catalogPageSizes.find((size) => size === value.page_size) ?? defaultSize;

  function setPageSize(size: number) {
    if (
      !catalogPageSizes.some((choice) => choice === size) ||
      size === pageSize
    )
      return;
    update({ page_size: size });
    if (!token) {
      try {
        window.localStorage.setItem(guestKey, String(size));
      } catch {
        // Keep the new page size in memory even when browser storage is unavailable.
      }
    }
  }
  return { pageSize, setPageSize, status, retry, load };
}
