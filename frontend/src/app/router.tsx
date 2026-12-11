import { createBrowserRouter } from 'react-router'
import { AppLayout } from '../components/layout/AppLayout'
import { HomePage } from '../pages/HomePage'
import { MixAndMatchPage } from '../pages/MixAndMatchPage'
import { ShopPage } from '../pages/ShopPage'
import { ProductDetailPage } from '../pages/ProductDetailPage'
import { StatusPage } from '../pages/StatusPage'
import { RouteErrorPage } from './RouteErrorPage'
import { AuthPage } from '../pages/AuthPage'
import { AccountPage } from '../pages/AccountPage'
import { AddressesPage } from '../pages/AddressesPage'
import { OrdersPage } from '../pages/OrdersPage'
import { CartPage } from '../pages/CartPage'
import { CheckoutPage } from '../pages/CheckoutPage'
import { CheckoutReceiptPage } from '../pages/CheckoutReceiptPage'
import { RequireAuth } from '../components/layout/RequireAuth'
import { AccountLayout } from '../components/layout/AccountLayout'
import { AdminLayout } from '../components/layout/AdminLayout'
import { AdminHomePage } from '../pages/AdminHomePage'
import { AdminProductsPage, AdminProductPage } from '../pages/AdminProductsPage'
import { AdminTaxonomyPage } from '../pages/AdminTaxonomyPage'
import { AdminInventoryPage } from '../pages/AdminInventoryPage'
import { AdminInventoryHistoryPage } from '../pages/AdminInventoryHistoryPage'
import { AdminOrdersPage } from '../pages/AdminOrdersPage'
import { AdminOrderDetailPage } from '../pages/AdminOrderDetailPage'
import { AdminCustomersPage, AdminCustomerDetailPage } from '../pages/AdminCustomersPage'
import { AdminStaffPage } from '../pages/AdminStaffPage'

export const router = createBrowserRouter([
  {
    path: 'admin',
    element: <RequireAuth roles={['ADMIN', 'STAFF']} />,
    errorElement: <RouteErrorPage />,
    children: [{ element: <AdminLayout />, children: [
      { index: true, element: <AdminHomePage /> },
      { path: 'products', element: <AdminProductsPage /> },
      { path: 'products/:id', element: <AdminProductPage /> },
      { path: 'inventory', element: <AdminInventoryPage /> },
      { path: 'inventory/transactions', element: <AdminInventoryHistoryPage /> },
      { path: 'orders', element: <AdminOrdersPage /> },
      { path: 'orders/:orderCode', element: <AdminOrderDetailPage /> },
      { path: 'customers', element: <AdminCustomersPage /> },
      { path: 'customers/:id', element: <AdminCustomerDetailPage /> },
      { element: <RequireAuth roles={['ADMIN']} />, children: [
        { path: 'products/new', element: <AdminProductPage create /> },
        { path: 'categories', element: <AdminTaxonomyPage key="categories" kind="categories" /> },
        { path: 'brands', element: <AdminTaxonomyPage key="brands" kind="brands" /> },
        { path: 'staff', element: <AdminStaffPage /> },
      ] },
      { path: '*', element: <StatusPage title="Không tìm thấy trang quản trị" message="Chọn chức năng trong menu quản trị để tiếp tục." /> },
    ] }],
  },
  {
    element: <AppLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'shop', element: <ShopPage /> },
      { path: 'mix-and-match', element: <MixAndMatchPage /> },
      { path: 'products/:id', element: <ProductDetailPage /> },
      { path: 'login', element: <AuthPage key="login" mode="login" /> },
      { path: 'register', element: <AuthPage key="register" mode="register" /> },
      { element: <RequireAuth roles={['CUSTOMER']} />, children: [
        { path: 'account', element: <AccountLayout />, children: [
          { index: true, element: <AccountPage mode="profile" /> },
          { path: 'password', element: <AccountPage mode="password" /> },
          { path: 'addresses', element: <AddressesPage /> },
          { path: 'orders', element: <OrdersPage /> },
          { path: 'orders/:orderCode', element: <CheckoutReceiptPage accountDetail /> },
        ] },
        { path: 'cart', element: <CartPage /> },
        { path: 'checkout', element: <CheckoutPage /> },
        { path: 'checkout/success/:orderCode', element: <CheckoutReceiptPage /> },
      ] },
      {
        path: 'forbidden',
        element: <StatusPage title="Bạn chưa có quyền truy cập" message="Vui lòng sử dụng tài khoản có quyền phù hợp." />,
      },
      {
        path: '*',
        element: <StatusPage title="Không tìm thấy trang" message="Đường dẫn này không tồn tại. Bạn có thể quay về trang chủ." />,
      },
    ],
  },
])
