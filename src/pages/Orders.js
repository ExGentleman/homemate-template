import { authStore } from '../stores/authStore.js'
import { renderInvoice } from './Cart.js'
import { escapeHtml } from '../utils/html.js'

const money = (value) => `$${Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 })}`
const paymentMethodNames = {
  ecocash: 'EcoCash',
  innbucks: 'InnBucks',
  card: 'Bank card',
  cash: 'Cash on delivery'
}
const orderStatusNames = {
  pending: 'Pending',
  pending_whatsapp: 'Pending',
  paid: 'Paid',
  confirmed: 'Paid',
  failed: 'Failed',
  cancelled: 'Cancelled'
}
const orderStatusClasses = {
  pending: 'pending',
  pending_whatsapp: 'pending',
  paid: 'paid',
  confirmed: 'paid',
  failed: 'failed',
  cancelled: 'cancelled'
}

function getInvoiceUser(order) {
  if (authStore.user.role !== 'admin') return authStore.user
  if (!order.customer) return null

  return {
    accountType: order.customer.account_type,
    businessName: order.customer.business_name,
    firstName: order.customer.first_name,
    lastName: order.customer.last_name,
    displayName: order.customer.display_name,
    email: order.customer.email,
    phone: order.customer.phone
  }
}

export function renderOrders(orders) {
  if (!authStore.user) {
    return `
      <section class="empty-state">
        <h1>Sign in to view orders</h1>
        <p>Your order history is available after you sign in.</p>
        <a class="primary-action" href="/login" data-nav>Sign in</a>
      </section>
    `
  }

  return `
    <section class="orders-page">
      <header class="orders-heading">
        <div>
          <p class="eyebrow">${authStore.user.role === 'admin' ? 'Store management' : 'Your account'}</p>
          <h1>${authStore.user.role === 'admin' ? 'Customer Orders' : 'My Orders'}</h1>
          <p>${orders.length ? 'Order references and WhatsApp handoff details.' : 'Orders you place will appear here.'}</p>
        </div>
        <a class="customer-dashboard-shop" href="/products" data-nav>Shop devices</a>
      </header>

      ${orders.length ? `
        <div class="orders-list">
          ${orders.map((order) => {
            const invoiceUser = getInvoiceUser(order)
            return `
            <article class="order-card">
              <header>
                <div>
                  <span class="order-label">Order reference</span>
                  <h2>${escapeHtml(order.order_number)}</h2>
                </div>
                <span class="order-status order-status-${orderStatusClasses[order.status] || 'pending'}">${escapeHtml(orderStatusNames[order.status] || order.status.replaceAll('_', ' '))}</span>
              </header>
              <p class="order-date">${escapeHtml(new Date(order.created_at).toLocaleString())} · ${escapeHtml(paymentMethodNames[order.payment_method] || order.payment_method)}</p>
              ${order.customer ? `<p class="order-customer">${escapeHtml(order.customer.display_name)}${order.customer.account_type === 'business' ? ` · Contact: ${escapeHtml(order.customer.phone)}` : ''} · ${escapeHtml(order.customer.email)}</p>` : ''}
              <ul>
                ${order.items.map((item) => `
                  <li>
                    <span>${escapeHtml(String(item.quantity))} × ${escapeHtml(item.name)}</span>
                    <strong>${money(Number(item.price) * Number(item.quantity))}</strong>
                  </li>
                `).join('')}
              </ul>
              <footer><span>Total · shipping free</span><strong>${money(order.subtotal)}</strong></footer>
              ${invoiceUser ? `
                <details class="order-invoice-details">
                  <summary>View invoice</summary>
                  <div class="invoice-container" data-invoice-container>
                    ${renderInvoice({
                      order,
                      user: invoiceUser,
                      paymentName: paymentMethodNames[order.payment_method] || order.payment_method
                    })}
                  </div>
                </details>
              ` : ''}
              ${authStore.user.role === 'admin' ? `
                <a class="admin-order-link" href="/admin/orders/${encodeURIComponent(order.order_number)}" data-nav>View order details</a>
              ` : ''}
              ${authStore.user.role === 'customer' && order.status === 'pending' ? `
                <div class="order-cancel-actions">
                  <button type="button" class="order-cancel-button" data-cancel-order="${escapeHtml(order.order_number)}">Cancel order</button>
                  <p data-order-cancel-status role="status" aria-live="polite"></p>
                </div>
              ` : ''}
            </article>
          `
          }).join('')}
        </div>
      ` : `
        <section class="empty-state">
          <h2>No orders yet</h2>
          <p>When you place an order, its reference and details will be saved here.</p>
          <a class="primary-action" href="/products" data-nav>Browse devices</a>
        </section>
      `}
    </section>
  `
}
