const pageWidth = 595.28
const pageHeight = 841.89
const margin = 42
const right = pageWidth - margin
const contentWidth = pageWidth - margin * 2
const money = (value) => `$${Number(value).toLocaleString('en-US', { maximumFractionDigits: 2 })}`
const pdfText = (value) => String(value ?? '')
  .normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/[’‘]/g, "'")
  .replace(/[“”]/g, '"')
  .replace(/[–—]/g, '-')
  .replace(/[^\x20-\x7E]/g, ' ')

function escapePdfText(value) {
  return pdfText(value).replace(/[\\()]/g, '\\$&')
}

function wrapText(value, width, fontSize) {
  const maxCharacters = Math.max(1, Math.floor(width / (fontSize * 0.52)))
  const words = pdfText(value).split(/\s+/).filter(Boolean)
  const lines = []
  let line = ''

  for (const word of words) {
    if (word.length > maxCharacters) {
      if (line) {
        lines.push(line)
        line = ''
      }
      for (let index = 0; index < word.length; index += maxCharacters) {
        lines.push(word.slice(index, index + maxCharacters))
      }
      continue
    }

    const candidate = line ? `${line} ${word}` : word
    if (candidate.length > maxCharacters) {
      lines.push(line)
      line = word
    } else {
      line = candidate
    }
  }

  if (line) lines.push(line)
  return lines.length ? lines : ['']
}

export function createInvoicePdf({ order, user, paymentName }) {
  const pages = [[]]
  let commands = pages[0]
  let y

  const text = (value, x, top, {
    size = 9,
    bold = false,
    color = [52, 41, 31],
    align = 'left'
  } = {}) => {
    const label = escapePdfText(value)
    const estimatedWidth = label.length * size * 0.52
    const drawX = align === 'right' ? x - estimatedWidth : align === 'center' ? x - estimatedWidth / 2 : x
    const pdfY = pageHeight - top
    const fill = color.map((channel) => (channel / 255).toFixed(3)).join(' ')
    commands.push(`${fill} rg BT /${bold ? 'F2' : 'F1'} ${size} Tf 1 0 0 1 ${drawX.toFixed(2)} ${pdfY.toFixed(2)} Tm (${label}) Tj ET`)
  }

  const textLines = (lines, x, top, options) => {
    lines.forEach((line, index) => text(line, x, top + index * 12, options))
  }

  const line = (x1, top1, x2, top2, color = [232, 223, 215]) => {
    const stroke = color.map((channel) => (channel / 255).toFixed(3)).join(' ')
    commands.push(`${stroke} RG 0.7 w ${x1.toFixed(2)} ${(pageHeight - top1).toFixed(2)} m ${x2.toFixed(2)} ${(pageHeight - top2).toFixed(2)} l S`)
  }

  const rectangle = (x, top, width, height, color) => {
    const fill = color.map((channel) => (channel / 255).toFixed(3)).join(' ')
    commands.push(`${fill} rg ${x.toFixed(2)} ${(pageHeight - top - height).toFixed(2)} ${width.toFixed(2)} ${height.toFixed(2)} re f`)
  }

  const drawTableHeader = () => {
    rectangle(margin, y - 14, contentWidth, 24, [245, 238, 229])
    text('ITEM', margin + 2, y + 2, { size: 8, bold: true, color: [94, 81, 71] })
    text('QTY', 333, y + 2, { size: 8, bold: true, color: [94, 81, 71], align: 'center' })
    text('UNIT PRICE', 455, y + 2, { size: 8, bold: true, color: [94, 81, 71], align: 'right' })
    text('AMOUNT', right, y + 2, { size: 8, bold: true, color: [94, 81, 71], align: 'right' })
    y += 18
  }

  const drawContinuationHeader = () => {
    text('HOMEMATE', margin, 42, { size: 14, bold: true })
    text(`ORDER INVOICE  ${order.order_number}`, right, 42, {
      size: 9,
      bold: true,
      color: [164, 91, 62],
      align: 'right'
    })
    line(margin, 56, right, 56)
    y = 81
    drawTableHeader()
  }

  const startContinuationPage = () => {
    commands = []
    pages.push(commands)
    drawContinuationHeader()
  }

  const customerName = user.accountType === 'business'
    ? user.businessName
    : `${user.firstName || ''} ${user.lastName || ''}`.trim()
  const issuedDate = new Date(order.created_at || Date.now()).toLocaleDateString('en-ZW', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  })

  text('HOMEMATE', margin, 60, { size: 20, bold: true })
  text('WE DELIVER WHAT WE PROMISE', margin, 76, { size: 8, color: [121, 106, 95] })
  text('+263 775 072 639 | +263 788 704 849', margin, 90, { size: 8, color: [121, 106, 95] })
  text('ORDER INVOICE', right, 48, { size: 9, bold: true, color: [164, 91, 62], align: 'right' })
  text(order.order_number, right, 66, { size: 14, bold: true, align: 'right' })
  text(`Issued ${issuedDate}`, right, 82, { size: 8, color: [121, 106, 95], align: 'right' })
  line(margin, 104, right, 104)

  text('INVOICE TO', margin, 129, { size: 8, bold: true, color: [164, 91, 62] })
  text('PAYMENT', 317, 129, { size: 8, bold: true, color: [164, 91, 62] })
  const customerLines = [
    customerName || user.displayName || user.email,
    user.email,
    user.phone
  ].filter(Boolean)
  let customerY = 148
  for (const customerLine of customerLines) {
    const wrapped = wrapText(customerLine, 245, 9)
    textLines(wrapped, margin, customerY, { size: 9 })
    customerY += wrapped.length * 12
  }

  const paymentLines = wrapText(paymentName, 210, 9)
  textLines(paymentLines, 317, 148, { size: 9, bold: true })
  const paymentStatusY = 148 + paymentLines.length * 12
  text('Payment pending confirmation', 317, paymentStatusY, {
    size: 8,
    color: [164, 91, 62]
  })

  y = Math.max(207, customerY + 14, paymentStatusY + 24)
  drawTableHeader()

  for (const item of order.items) {
    const itemLines = wrapText(item.name, 265, 9)
    const rowHeight = Math.max(25, itemLines.length * 12 + 10)
    if (y + rowHeight > pageHeight - margin - 155) startContinuationPage()

    textLines(itemLines, margin + 2, y + 4, { size: 9 })
    text(Number(item.quantity), 333, y + 4, { size: 9, align: 'center' })
    text(money(Number(item.price)), 455, y + 4, { size: 9, align: 'right' })
    text(money(Number(item.price) * Number(item.quantity)), right, y + 4, { size: 9, align: 'right' })
    y += rowHeight
    line(margin, y, right, y, [238, 231, 223])
  }

  y += 20
  const totalsX = right - 200
  text('Subtotal', totalsX, y, { size: 9, color: [94, 81, 71] })
  text(money(order.subtotal), right, y, { size: 9, align: 'right' })
  text('Shipping', totalsX, y + 18, { size: 9, color: [94, 81, 71] })
  text('Free', right, y + 18, { size: 9, align: 'right' })
  line(totalsX, y + 29, right, y + 29, [217, 201, 187])
  text('Total due', totalsX, y + 47, { size: 10, bold: true })
  text(money(order.subtotal), right, y + 47, { size: 10, bold: true, align: 'right' })

  y += 75
  line(margin, y, right, y)
  text('Thank you for shopping with Homemate.', margin, y + 18, {
    size: 9,
    bold: true,
    color: [164, 91, 62]
  })
  const noteLines = wrapText(
    'Please keep this invoice for your records. Payment is not confirmed until acknowledged by our team.',
    contentWidth,
    8
  )
  textLines(noteLines, margin, y + 34, { size: 8, color: [121, 106, 95] })

  for (let pageIndex = 0; pageIndex < pages.length; pageIndex += 1) {
    commands = pages[pageIndex]
    text(`Page ${pageIndex + 1} of ${pages.length}`, right, pageHeight - 22, {
      size: 8,
      color: [121, 106, 95],
      align: 'right'
    })
  }

  return buildPdf(pages)
}

function buildPdf(pages) {
  const firstPageId = 3
  const fontId = firstPageId + pages.length * 2
  const boldFontId = fontId + 1
  const objects = []
  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>'
  objects[2] = `<< /Type /Pages /Kids [${pages.map((_, index) => `${firstPageId + index * 2} 0 R`).join(' ')}] /Count ${pages.length} >>`

  pages.forEach((commands, index) => {
    const pageId = firstPageId + index * 2
    const streamId = pageId + 1
    const stream = commands.join('\n')
    objects[pageId] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 ${fontId} 0 R /F2 ${boldFontId} 0 R >> >> /Contents ${streamId} 0 R >>`
    objects[streamId] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`
  })

  objects[fontId] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'
  objects[boldFontId] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'

  let document = '%PDF-1.4\n'
  const offsets = [0]
  for (let id = 1; id < objects.length; id += 1) {
    offsets[id] = document.length
    document += `${id} 0 obj\n${objects[id]}\nendobj\n`
  }

  const xrefOffset = document.length
  document += `xref\n0 ${objects.length}\n0000000000 65535 f \n`
  for (let id = 1; id < objects.length; id += 1) {
    document += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`
  }
  document += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`
  return new TextEncoder().encode(document)
}

export function downloadInvoicePdf(invoice) {
  const pdf = createInvoicePdf(invoice)
  const orderNumber = pdfText(invoice.order.order_number).replace(/[^A-Za-z0-9_-]/g, '-') || 'order'
  const url = URL.createObjectURL(new Blob([pdf], { type: 'application/pdf' }))
  const link = document.createElement('a')
  link.style.display = 'none'
  link.href = url
  link.download = `Homemate-invoice-${orderNumber}.pdf`
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
