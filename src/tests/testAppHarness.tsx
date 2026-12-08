import React, { useSyncExternalStore } from 'react';
import { AppProviders } from '@/app/providers';
import ProtectedLayout from '@/app/(protected)/layout';
import RootPage from '@/app/page';
import LoginRoutePage from '@/app/login/page';
import UnauthorizedRoutePage from '@/app/unauthorized/page';
import DashboardRoutePage from '@/app/(protected)/dashboard/page';
import ProcurementRedirectPage from '@/app/(protected)/procurement/page';
import PurchasesRoutePage from '@/app/(protected)/procurement/purchases/page';
import ShipmentsRoutePage from '@/app/(protected)/procurement/shipments/page';
import ReceivingRoutePage from '@/app/(protected)/procurement/receiving/page';
import StocksRoutePage from '@/app/(protected)/inventory/stocks/page';
import ProductionRoutePage from '@/app/(protected)/inventory/production/page';
import MutationsRoutePage from '@/app/(protected)/inventory/mutations/page';
import OrdersRoutePage from '@/app/(protected)/orders/page';
import OrderCreateRoutePage from '@/app/(protected)/orders/new/page';
import OrderDetailRoutePage from '@/app/(protected)/orders/[id]/page';
import PosRoutePage from '@/app/(protected)/pos/page';
import SalesHistoryRoutePage from '@/app/(protected)/sales/history/page';
import SalesReportRoutePage from '@/app/(protected)/reports/sales/page';
import ProcurementReportRoutePage from '@/app/(protected)/reports/procurement/page';
import StockReportRoutePage from '@/app/(protected)/reports/stock/page';
import DiscrepancyReportRoutePage from '@/app/(protected)/reports/discrepancy/page';

let currentPath = '/login';
const listeners = new Set<() => void>();

export function setTestPathname(nextPath: string): void {
  currentPath = nextPath;
  listeners.forEach((listener) => listener());
}

export function getTestPathname(): string {
  return currentPath;
}

export function subscribeTestRouter(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getTestParams(): Record<string, string> {
  const match = currentPath.match(/^\/orders\/([^/]+)$/);
  if (match && match[1] !== 'new') {
    return { id: match[1] };
  }
  return {};
}

function renderMatchedRoute(pathname: string): React.ReactNode {
  if (pathname === '/') return <RootPage />;
  if (pathname === '/login') return <LoginRoutePage />;
  if (pathname === '/unauthorized') return <UnauthorizedRoutePage />;

  let protectedContent: React.ReactNode = null;
  if (pathname === '/dashboard') protectedContent = <DashboardRoutePage />;
  else if (pathname === '/procurement') protectedContent = <ProcurementRedirectPage />;
  else if (pathname === '/procurement/purchases') protectedContent = <PurchasesRoutePage />;
  else if (pathname === '/procurement/shipments') protectedContent = <ShipmentsRoutePage />;
  else if (pathname === '/procurement/receiving') protectedContent = <ReceivingRoutePage />;
  else if (pathname === '/inventory/stocks') protectedContent = <StocksRoutePage />;
  else if (pathname === '/inventory/production') protectedContent = <ProductionRoutePage />;
  else if (pathname === '/inventory/mutations') protectedContent = <MutationsRoutePage />;
  else if (pathname === '/orders') protectedContent = <OrdersRoutePage />;
  else if (pathname === '/orders/new') protectedContent = <OrderCreateRoutePage />;
  else if (/^\/orders\/[^/]+$/.test(pathname)) protectedContent = <OrderDetailRoutePage />;
  else if (pathname === '/pos') protectedContent = <PosRoutePage />;
  else if (pathname === '/sales/history') protectedContent = <SalesHistoryRoutePage />;
  else if (pathname === '/reports/sales') protectedContent = <SalesReportRoutePage />;
  else if (pathname === '/reports/procurement') protectedContent = <ProcurementReportRoutePage />;
  else if (pathname === '/reports/stock') protectedContent = <StockReportRoutePage />;
  else if (pathname === '/reports/discrepancy') protectedContent = <DiscrepancyReportRoutePage />;
  else return <RootPage />;

  return <ProtectedLayout>{protectedContent}</ProtectedLayout>;
}

export function NextTestApp({ initialPath = '/login' }: { initialPath?: string }) {
  const pathname = useSyncExternalStore(subscribeTestRouter, getTestPathname, () => initialPath);
  return <AppProviders>{renderMatchedRoute(pathname)}</AppProviders>;
}
