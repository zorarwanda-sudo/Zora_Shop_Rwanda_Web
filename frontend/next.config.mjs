/** @type {import('next').NextConfig} */
const BACKEND_URL = (process.env.BACKEND_URL || 'https://zora-shop-rwanda-web-backend.vercel.app').replace(/\/+$/, '');

const nextConfig = {
  reactStrictMode: false,
  images: {
    unoptimized: true,
  },
  experimental: {
    proxyClientMaxBodySize: '50mb',
    proxyTimeout: 120000,
  },
  async rewrites() {
    return [
      {
        source: '/uploads/:path*',
        destination: `${BACKEND_URL}/uploads/:path*`,
      },
      {
        source: '/api/:path*',
        destination: `${BACKEND_URL}/api/:path*`,
      },
    ];
  },
  async redirects() {
    return [
      // Storefront legacy PHP URLs -> Next.js routes
      { source: '/index.php', destination: '/', permanent: false },
      { source: '/shop.php', destination: '/shop', permanent: false },
      { source: '/cart_view.php', destination: '/cart', permanent: false },
      { source: '/checkout.php', destination: '/checkout', permanent: false },
      { source: '/favorites.php', destination: '/favorites', permanent: false },
      { source: '/login.php', destination: '/login', permanent: false },
      { source: '/forgot_password.php', destination: '/forgot-password', permanent: false },
      { source: '/reset_password.php', destination: '/reset-password', permanent: false },
      { source: '/order_track.php', destination: '/order-track', permanent: false },
      { source: '/order_success.php', destination: '/order-track', permanent: false },
      { source: '/print_order.php', destination: '/print-order', permanent: false },
      { source: '/user_panel.php', destination: '/user', permanent: false },
      { source: '/about.php', destination: '/about', permanent: false },
      { source: '/contact.php', destination: '/contact', permanent: false },
      { source: '/how_to_order.php', destination: '/how-to-order', permanent: false },
      { source: '/delivery_info.php', destination: '/delivery-info', permanent: false },
      { source: '/returns.php', destination: '/returns', permanent: false },
      { source: '/privacy.php', destination: '/privacy', permanent: false },
      { source: '/terms.php', destination: '/terms', permanent: false },
      { source: '/sitemap.php', destination: '/sitemap.xml', permanent: false },

      // Admin legacy PHP URLs -> Next.js routes
      { source: '/admin/login', destination: '/?auth=1', permanent: false },
      { source: '/admin/index.php', destination: '/admin', permanent: false },
      { source: '/admin/products.php', destination: '/admin/products', permanent: false },
      { source: '/admin/add_product.php', destination: '/admin/products/add', permanent: false },
      { source: '/admin/product_colors.php', destination: '/admin/products/colors', permanent: false },
      { source: '/admin/categories.php', destination: '/admin/categories', permanent: false },
      { source: '/admin/orders.php', destination: '/admin/orders', permanent: false },
      { source: '/admin/payments.php', destination: '/admin/payments', permanent: false },
      { source: '/admin/discounts.php', destination: '/admin/discounts', permanent: false },
      { source: '/admin/delivery_methods.php', destination: '/admin/delivery-methods', permanent: false },
      { source: '/admin/shipping.php', destination: '/admin/shipping', permanent: false },
      { source: '/admin/customers.php', destination: '/admin/customers', permanent: false },
      { source: '/admin/riders.php', destination: '/admin/riders', permanent: false },
      { source: '/admin/rider_dashboard.php', destination: '/rider', permanent: false },
      { source: '/admin/support.php', destination: '/admin/support', permanent: false },
      { source: '/admin/roles.php', destination: '/admin/roles', permanent: false },
      { source: '/admin/content.php', destination: '/admin/content', permanent: false },
      { source: '/admin/reports.php', destination: '/admin/reports', permanent: false },
      { source: '/admin/inventory.php', destination: '/admin/inventory', permanent: false },
      { source: '/admin/notifications.php', destination: '/admin/notifications', permanent: false },
      { source: '/admin/activity_log.php', destination: '/admin/activity-log', permanent: false },
      { source: '/admin/trash.php', destination: '/admin/trash', permanent: false },
      { source: '/admin/settings.php', destination: '/admin/settings', permanent: false },
    ];
  },
};

export default nextConfig;
