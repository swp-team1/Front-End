import { createContext } from 'react';

/** Phần tử trên thanh đầu trang, nơi PageHeader đặt <h1>. null = chưa có khung app. */
export const PageTitleSlotContext = createContext<HTMLElement | null>(null);
