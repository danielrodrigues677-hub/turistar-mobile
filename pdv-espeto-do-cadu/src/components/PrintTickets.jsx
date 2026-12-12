import { PAYMENT_LABEL, formatBRL, formatDateTime, roundMoney } from '../domain';

function printSafe(text) {
  return String(text ?? '')
    .replace(/\u2014|\u2013/g, '-')
    .replace(/[àáâãä]/g, 'a')
    .replace(/[ÀÁÂÃÄ]/g, 'A')
    .replace(/[èéêë]/g, 'e')
    .replace(/[ÈÉÊË]/g, 'E')
    .replace(/[ìíîï]/g, 'i')
    .replace(/[ÌÍÎÏ]/g, 'I')
    .replace(/[òóôõö]/g, 'o')
    .replace(/[ÒÓÔÕÖ]/g, 'O')
    .replace(/[ùúûü]/g, 'u')
    .replace(/[ÙÚÛÜ]/g, 'U')
    .replace(/ç/g, 'c')
    .replace(/Ç/g, 'C');
}

function paperChars(width) {
  return width === 58 ? 32 : 42;
}

function center(text, width) {
  const t = printSafe(text).slice(0, width);
  const pad = Math.max(0, Math.floor((width - t.length) / 2));
  return `${' '.repeat(pad)}${t}`;
}

function rule(width) {
  return '-'.repeat(width);
}

function pair(left, right, width) {
  const L = printSafe(left);
  const R = printSafe(right);
  const gap = Math.max(1, width - L.length - R.length);
  return `${L}${' '.repeat(gap)}${R}`;
}

function itemLine(qty, name, money, width) {
  const maxLeft = Math.max(4, width - money.length - 1);
  let left = printSafe(`${qty}x ${name}`);
  if (left.length > maxLeft) left = left.slice(0, maxLeft);
  return pair(left, money, width);
}

function buildComandaText(order, paperWidth) {
  const width = paperChars(paperWidth);
  const items = order.items || [];
  const total = roundMoney(order.total ?? items.reduce((s, i) => s + i.preco * i.qty, 0));
  const payment = printSafe(PAYMENT_LABEL[order.pagamento] ?? order.pagamento);
  const lines = [
    center('ESPETO DO CADU - EVENTO DO CADU', width),
    center('COZINHA / ESPETOS E BEBIDAS', width),
    '',
    rule(width),
    '',
    `Pedido #${order.numero}`,
    formatDateTime(order.createdAt),
    `Pagamento: ${payment}`,
  ];
  if (order.operatorNome) lines.push(`Admin: ${printSafe(order.operatorNome)}`);
  if (order.pagamento === 'dinheiro' && order.valorRecebido != null) {
    lines.push(`Valor recebido: ${formatBRL(order.valorRecebido)}`);
  }
  if (order.pagamento === 'dinheiro' && order.troco != null && order.troco > 0) {
    lines.push(`Troco: ${formatBRL(order.troco)}`);
  }
  lines.push('', rule(width), '');
  for (const item of items) {
    lines.push(itemLine(item.qty, item.nome, formatBRL(item.preco * item.qty), width));
    lines.push('');
  }
  lines.push(
    rule(width),
    '',
    pair('TOTAL', formatBRL(total), width),
    '',
    center('Total geral da compra, incluindo chopp', width),
    center('Comanda interna - nao e documento fiscal', width),
    '',
    center('CORTE', width),
    '',
  );
  return lines.join('\n');
}

function isTotalLine(line) {
  return /^\s*TOTAL\b/.test(line);
}

function BoldReceipt({ text, testId }) {
  const lines = text.replace(/\n$/, '').split('\n');
  return (
    <article className="ticket-bold" data-testid={testId}>
      {lines.map((line, index) => (
        <div
          key={`${index}-${line.slice(0, 12)}`}
          className={`ticket-bold-line${isTotalLine(line) ? ' ticket-bold-total' : ''}`}
        >
          {line.length ? line : '\u00a0'}
        </div>
      ))}
    </article>
  );
}

export function PrintTickets({ order, close, paperWidth, testLabel }) {
  if (!order && !close && !testLabel) return null;
  const width = paperWidth === 58 ? 58 : 80;

  return (
    <div id="print-root" className="print-root" data-testid="print-root" data-width={width}>
      <style>{`
        @media print {
          @page { size: ${width}mm auto; margin: 2mm; }
          #print-root { width: ${width}mm; }
          .ticket-bold, .ticket-bold-line {
            color: #000 !important;
            font-weight: 700 !important;
            font-size: 12px !important;
            -webkit-text-stroke: 0 !important;
            text-shadow: none !important;
            print-color-adjust: exact !important;
            -webkit-print-color-adjust: exact !important;
          }
          .ticket-bold-total {
            font-weight: 800 !important;
          }
        }
      `}</style>

      {testLabel ? (
        <BoldReceipt
          testId="ticket-test"
          text={[
            center('ESPETO DO CADU - EVENTO DO CADU', paperChars(width)),
            center('TESTE DE IMPRESSORA', paperChars(width)),
            '',
            rule(paperChars(width)),
            '',
            printSafe(testLabel),
            `Papel: ${width}mm`,
            formatDateTime(new Date().toISOString()),
            '',
            center('Comanda interna - nao e documento fiscal', paperChars(width)),
            '',
            center('CORTE', paperChars(width)),
          ].join('\n')}
        />
      ) : null}

      {order?.items?.length ? (
        <BoldReceipt text={buildComandaText(order, width)} testId="ticket-comanda" />
      ) : null}

      {close ? (
        <article className="ticket-bold" data-testid="ticket-fechamento">
          <div className="ticket-bold-line">{center('ESPETO DO CADU - EVENTO DO CADU', paperChars(width))}</div>
          <div className="ticket-bold-line">{center(close.type === 'estoque' ? 'FECHAMENTO DE ESTOQUE' : 'FECHAMENTO DE CAIXA', paperChars(width))}</div>
          <div className="ticket-bold-line">{'\u00a0'}</div>
          <div className="ticket-bold-line ticket-bold-total">{pair('TOTAL', formatBRL(close.total), paperChars(width))}</div>
          <div className="ticket-bold-line">{'\u00a0'}</div>
          <div className="ticket-bold-line">{center('CORTE', paperChars(width))}</div>
        </article>
      ) : null}
    </div>
  );
}
