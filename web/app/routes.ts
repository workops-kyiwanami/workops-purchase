import { type RouteConfig, index, layout, route } from "@react-router/dev/routes";

export default [
  route("login", "routes/login.tsx"),
  route("login/callback", "routes/login-callback.tsx"),
  route("logout", "routes/logout.tsx"),
  route("orders/:id/pdf", "routes/order-pdf.tsx"),
  route("orders/:id/quote-file", "routes/order-quote-file.tsx"),
  layout("routes/app-layout.tsx", [
    index("routes/home.tsx"),
    route("arrangements", "routes/arrangements.tsx"),
    route("orders", "routes/orders.tsx"),
    route("orders/new", "routes/order-new.tsx"),
    route("orders/:id", "routes/order-detail.tsx"),
    route("orders/:id/edit", "routes/order-edit.tsx"),
    route("orders/:id/receipts", "routes/order-receipts.tsx"),
    route("inspections", "routes/inspections.tsx"),
    route("suppliers", "routes/suppliers.tsx"),
  ]),
] satisfies RouteConfig;
