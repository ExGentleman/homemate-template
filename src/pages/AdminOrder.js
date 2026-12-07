import { authStore } from '../stores/authStore.js'
import { escapeHtml } from '../utils/html.js'

const money = (value) => `$${Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 })}`
const paymentMethodNames = {
  ecocash: 'EcoCash',
  innbucks: 'InnBucks',
  card: 'Bank card',
  cash: 'Cash on delivery'
}
const statusNames = {
  pending: 'Pending',
  pending_whatsapp: 'Pending',
  paid: 'Paid',
  confirmed: 'Paid',
  failed: 'Failed',
  cancelled: 'Cancelled'
}

export function renderAdminOrder(order, { loading = false, error = '', returnPath = '' } = {}) {
  if (authStore.user?.role !== 'admin') {
    return `
      <section class="empty-state">
        <h1>Administrator access required</h1>
        <p>This order link is only available to store administrators.</p>
        ${authStore.user ? '' : `<a class="primary-action" href="/login?next=${escapeHtml(encodeURIComponent(returnPath))}" data-nav>Sign in</a>`}
      </section>
    `
  }

  if (!order) {
    return `
      <section class="admin-order-page">
        <a class="admin-order-back" href="/orders" data-nav>← All orders</a>
        <section class="admin-order-panel" ${error ? 'role="alert"' : 'role="status"'}>
          <h1>${error ? 'Unable to open order' : 'Loading order'}</h1>
          <p>${escapeHtml(error || (loading ? 'Loading order details…' : 'Please wait…'))}</p>
        </section>
      </section>
    `
  }

  const customer = order.customer
  const selectedStatus = order.status === 'pending_whatsapp'
    ? 'pending'
    : order.status === 'confirmed'
      ? 'paid'
      : order.status
  const isCancelled = order.status === 'cancelled'
  const statusClass = selectedStatus
  const statusOptions = [
    ...(isCancelled ? ['<option value="cancelled" selected>Cancelled</option>'] : []),
    ...['pending', 'paid', 'failed'].map((status) =>
      `<option value="${status}" ${status === selectedStatus ? 'selected' : ''}>${statusNames[status]}</option>`
    )
  ].join('')

  return `
    <section class="admin-order-page">
      <a class="admin-order-back" href="/orders" data-nav>← All orders</a>
      <article class="admin-order-panel">
        <header class="admin-order-heading">
          <div>
            <p class="eyebrow">Store management</p>
            <h1>Order ${escapeHtml(order.order_number)}</h1>
            <p>${escapeHtml(new Date(order.created_at).toLocaleString())} · ${escapeHtml(paymentMethodNames[order.payment_method] || order.payment_method)}</p>
          </div>
          <span class="order-status order-status-${escapeHtml(statusClass)}" data-admin-order-status-label>${escapeHtml(statusNames[order.status] || order.status)}</span>
        </header>

        <section class="admin-order-customer">
          <h2>Customer</h2>
          ${customer ? `
            <strong>${escapeHtml(customer.display_name || customer.email)}</strong>
            <span>${escapeHtml(customer.email)}</span>
            ${customer.phone ? `<span>${escapeHtml(customer.phone)}</span>` : ''}
          ` : '<p>Customer details are unavailable.</p>'}
        </section>

        <div class="admin-order-items">
          <h2>Items</h2>
          <ul>
            ${order.items.map((item) => `
              <li>
                <span>${escapeHtml(String(item.quantity))} × ${escapeHtml(item.name)}${item.variant ? ` · ${escapeHtml(item.variant)}` : ''}</span>
                <strong>${money(Number(item.price) * Number(item.quantity))}</strong>
              </li>
            `).join('')}
          </ul>
          <p><span>Shipping</span><strong>Free</strong></p>
          <p class="admin-order-total"><span>Total</span><strong>${money(order.subtotal)}</strong></p>
        </div>

        <section class="admin-order-actions">
          <form data-admin-order-status-form data-order-number="${escapeHtml(order.order_number)}">
            <label for="admin-order-status">Payment status</label>
            <div>
              <select id="admin-order-status" name="status" ${isCancelled ? 'disabled' : ''}>${statusOptions}</select>
              <button type="submit" ${isCancelled ? 'disabled' : ''}>Save status</button>
            </div>
          </form>
          <button class="admin-order-delete" type="button" data-delete-order="${escapeHtml(order.order_number)}">Delete order</button>
          <p class="admin-order-action-status" data-admin-order-action-status role="status" aria-live="polite"></p>
          ${isCancelled ? '<p class="admin-order-cancelled-note">Cancelled orders cannot be marked paid or failed.</p>' : ''}
        </section>
      </article>
    </section>
  `
}
