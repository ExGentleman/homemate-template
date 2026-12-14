import { jsPDF } from 'jspdf'

const margin = 15
const money = (value) => `$${Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 })}`
const pdfText = (value) => String(value ?? '').replace(/[^\x20-\xFF]/g, ' ').replace(/[\x7F-\x9F]/g, ' ')

export function createInvoicePdf({ order, user, paymentName }) {
  const doc = new jsPDF({ format: 'a4', unit: 'mm' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const right = pageWidth - margin
  const contentWidth = pageWidth - margin * 2
  const customerName = user.accountType === 'business'
    ? user.businessName
    : `${user.firstName || ''} ${user.lastName || ''}`.trim()
  const issuedDate = new Date(order.created_at || Date.now()).toLocaleDateString('en-ZW', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  })

  doc.setProperties({ title: `Homemate invoice ${pdfText(order.order_number)}` })
  doc.setTextColor(52, 41, 31)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(18)
  doc.text('HOMEMATE', margin, 20)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(121, 106, 95)
  doc.text('WE DELIVER WHAT WE PROMISE', margin, 26)
  doc.text('+263 775 072 639 | +263 788 704 849', margin, 31)

  doc.setTextColor(164, 91, 62)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.text('ORDER INVOICE', right, 16, { align: 'right' })
  doc.setTextColor(52, 41, 31)
  doc.setFontSize(13)
  doc.text(pdfText(order.order_number), right, 23, { align: 'right' })
  doc.setTextColor(121, 106, 95)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.text(`Issued ${issuedDate}`, right, 30, { align: 'right' })
  doc.setDrawColor(232, 223, 215)
  doc.line(margin, 37, right, 37)

  doc.setFont('helvetica', 'bold')
  doc.setTextColor(164, 91, 62)
  doc.setFontSize(8)
  doc.text('INVOICE TO', margin, 46)
  doc.text('PAYMENT', 112, 46)

  const customerLines = [
    customerName || user.displayName || user.email,
    user.email,
    user.phone
  ].filter(Boolean).map(pdfText)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(52, 41, 31)
  let customerY = 53
  customerLines.forEach((line) => {
    const wrappedLines = doc.splitTextToSize(line, 88)
    doc.text(wrappedLines, margin, customerY)
    customerY += wrappedLines.length * 5
  })
  const paymentLines = doc.splitTextToSize(pdfText(paymentName), 75)
  doc.setFont('helvetica', 'bold')
  doc.text(paymentLines, 112, 53)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(164, 91, 62)
  const paymentStatusY = 53 + paymentLines.length * 5
  doc.text('Payment pending confirmation', 112, paymentStatusY)

  let y = Math.max(75, customerY + 10, paymentStatusY + 10)
  const drawTableHeader = () => {
    doc.setFillColor(245, 238, 229)
    doc.rect(margin, y - 5, contentWidth, 9, 'F')
    doc.setTextColor(94, 81, 71)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.text('ITEM', margin + 1, y)
    doc.text('QTY', 124, y, { align: 'center' })
    doc.text('UNIT PRICE', 158, y, { align: 'right' })
    doc.text('AMOUNT', right, y, { align: 'right' })
    y += 10
  }
  drawTableHeader()

  for (const item of order.items) {
    const itemLines = doc.splitTextToSize(pdfText(item.name), 95)
    const rowHeight = Math.max(9, itemLines.length * 5 + 3)
    if (y + rowHeight > pageHeight - margin - 35) {
      doc.addPage()
      y = margin + 8
      drawTableHeader()
    }

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(52, 41, 31)
    doc.text(itemLines, margin + 1, y + 3)
    doc.text(String(Number(item.quantity)), 124, y + 3, { align: 'center' })
    doc.text(money(Number(item.price)), 158, y + 3, { align: 'right' })
    doc.text(money(Number(item.price) * Number(item.quantity)), right, y + 3, { align: 'right' })
    doc.setDrawColor(238, 231, 223)
    doc.line(margin, y + rowHeight, right, y + rowHeight)
    y += rowHeight
  }

  if (y + 35 > pageHeight - margin - 8) {
    doc.addPage()
    y = margin + 10
  } else {
    y += 7
  }
  const totalsX = right - 70
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(94, 81, 71)
  doc.text('Subtotal', totalsX, y)
  doc.text(money(order.subtotal), right, y, { align: 'right' })
  doc.text('Shipping', totalsX, y + 7)
  doc.text('Free', right, y + 7, { align: 'right' })
  doc.setDrawColor(217, 201, 187)
  doc.line(totalsX, y + 11, right, y + 11)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(52, 41, 31)
  doc.text('Total due', totalsX, y + 18)
  doc.text(money(order.subtotal), right, y + 18, { align: 'right' })

  y += 29
  if (y + 15 > pageHeight - margin - 8) {
    doc.addPage()
    y = margin + 12
  }
  doc.setDrawColor(232, 223, 215)
  doc.line(margin, y, right, y)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.setTextColor(164, 91, 62)
  doc.text('Thank you for shopping with Homemate.', margin, y + 6)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(121, 106, 95)
  doc.text(
    doc.splitTextToSize('Please keep this invoice for your records. Payment is not confirmed until acknowledged by our team.', contentWidth),
    margin,
    y + 12
  )

  const pageCount = doc.getNumberOfPages()
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(121, 106, 95)
    doc.text(`Page ${page} of ${pageCount}`, right, pageHeight - 8, { align: 'right' })
  }

  return doc
}

export function downloadInvoicePdf(invoice) {
  const doc = createInvoicePdf(invoice)
  const orderNumber = pdfText(invoice.order.order_number).replace(/[^A-Za-z0-9_-]/g, '-') || 'order'
  doc.save(`Homemate-invoice-${orderNumber}.pdf`)
}
