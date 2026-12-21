/* =========================================================
   gnx-aeat.mjs — Reglas de negocio GNX · perfil SPFE (JSON)
   Sustituye a GNX_AEAT.sch en el navegador: el JSON Schema valida la
   estructura y este módulo comprueba lo que el schema no puede expresar
   (cálculos de importes, relaciones entre grupos y fechas relativas).

   Contrato con validator.js:
     checkInvoice({ data | dom, submissionDate, readNumber, validateModel })
       → [{ path, message }]  (vacío = correcto)
       → { warning: true } en un elemento = "no comprobado", no es un error

   ⚠ Reconstruido a partir del texto del schema (BT-106…BT-115, LineTax,
     BR-ES-CO-10, $comment), NO a partir del .sch original. Los límites
     conocidos están marcados con "ponytail:".
   ========================================================= */

const TOL = 0.01 + 1e-6;                       // tolerancia de redondeo: 1 céntimo
const num = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : undefined);
const amt = (c) => num(c?.TotalAmount);        // AmountContainer → número
const arr = (x) => (Array.isArray(x) ? x : []);
const day = (s) => (typeof s === 'string' && /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : undefined);
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const near = (a, b) => Math.abs(a - b) <= TOL;
const f2 = (n) => n.toFixed(2);
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/* cuota = base × tipo / 100 (LineTax: "contrasta la cuota con la base declarada y el tipo") */
function taxMath(t, at, err) {
  if (!t) return;
  const base = amt(t.TaxableBase), rate = num(t.TaxRate), quota = amt(t.TaxAmount);
  if (base !== undefined && rate !== undefined && quota !== undefined && Math.abs(quota - base * rate / 100) > TOL) {
    err(`${at}.TaxAmount`, `la cuota (${f2(quota)}) no coincide con base × tipo: ${f2(base)} × ${rate}% = ${f2(base * rate / 100)}.`);
  }
  const sRate = num(t.EquivalenceSurchargeRate), sQuota = amt(t.EquivalenceSurchargeAmount);
  if (base !== undefined && sRate !== undefined && sQuota !== undefined && Math.abs(sQuota - base * sRate / 100) > TOL) {
    err(`${at}.EquivalenceSurchargeAmount`, `el recargo (${f2(sQuota)}) no coincide con base × tipo de recargo: ${f2(base)} × ${sRate}% = ${f2(base * sRate / 100)}.`);
  }
}

/* Clave de agrupación de un impuesto: categoría + tipo + porcentaje (BT-151/118/119) */
const taxKey = (t) => `${t.TaxTypeCode}|${t.TaxOperationType}|${t.TaxRate}`;

function checkDates(inv, submission, at, err) {
  const issue = day(inv.InvoiceIssueData?.IssueDate);
  if (issue && issue > submission) err(`${at}.InvoiceIssueData.IssueDate`, `la fecha de expedición (${issue}) es posterior a la fecha de envío (${submission}).`);
  const notAfterIssue = (value, path, label) => {
    const d = day(value);
    if (issue && d && d > issue) err(path, `${label} (${d}) es posterior a la fecha de expedición (${issue}).`);
  };
  notAfterIssue(inv.InvoiceIssueData?.PreviousInvoiceDate, `${at}.InvoiceIssueData.PreviousInvoiceDate`, 'la fecha de la factura anterior');
  notAfterIssue(inv.InvoiceHeader?.Corrective?.InvoiceIssueDate, `${at}.InvoiceHeader.Corrective.InvoiceIssueDate`, 'la fecha de la factura rectificada');
  arr(inv.InvoiceHeader?.AdditionalPrecedingInvoices).forEach((p, i) =>
    notAfterIssue(p?.InvoiceIssueDate, `${at}.InvoiceHeader.AdditionalPrecedingInvoices[${i}].InvoiceIssueDate`, 'la fecha de la factura precedente'));
  const period = (p, path) => {
    const s = day(p?.StartDate), e = day(p?.EndDate);
    if (s && e && e < s) err(path, `la fecha de fin (${e}) es anterior a la de inicio (${s}).`);
  };
  period(inv.InvoiceIssueData?.InvoicingPeriod, `${at}.InvoiceIssueData.InvoicingPeriod`);
  arr(inv.Items).forEach((it, i) => period(it?.InvoiceLine?.LineItemPeriod, `${at}.Items[${i}].InvoiceLine.LineItemPeriod`));
}

function checkLines(inv, at, err) {
  arr(inv.Items).forEach((it, i) => {
    const l = it?.InvoiceLine; if (!l) return;
    const p = `${at}.Items[${i}].InvoiceLine`;
    // BT-131 = BT-129 × BT-146 / BT-149. ponytail: con descuentos/cargos de línea el contrato no
    // aclara si TotalCost es antes o después de ellos, así que solo se comprueba sin ellos.
    const qty = num(l.Quantity), price = num(l.NetUnitPrice), net = num(l.TotalCost);
    if (qty !== undefined && price !== undefined && net !== undefined && !arr(l.Discounts).length && !arr(l.Charges).length) {
      const exp = qty * price / (num(l.PriceBaseQuantity) || 1);
      if (Math.abs(net - exp) > TOL) err(`${p}.TotalCost`, `el neto de la línea (${f2(net)}) no coincide con cantidad × precio neto: ${qty} × ${price} = ${f2(exp)}.`);
    }
    arr(l.TaxesOutputs).forEach((t, j) => taxMath(t?.Tax, `${p}.TaxesOutputs[${j}].Tax`, err));
  });
}

function checkTotals(inv, at, err) {
  const T = inv.InvoiceTotals; if (!T) return;
  const P = `${at}.InvoiceTotals`;
  const docTaxes = arr(inv.TaxesOutputs).map((t) => t?.Tax).filter(Boolean);
  docTaxes.forEach((t, i) => taxMath(t, `${at}.TaxesOutputs[${i}].Tax`, err));
  const must = (field, declared, expected, how) => {
    if (declared !== undefined && !near(declared, expected)) err(`${P}.${field}`, `${f2(declared)} no coincide con ${how} = ${f2(expected)}.`);
  };

  // BT-106: suma de los netos de línea
  const nets = arr(inv.Items).map((it) => num(it?.InvoiceLine?.TotalCost));
  if (nets.length && nets.every((n) => n !== undefined)) must('TotalNetAmount', num(T.TotalNetAmount), sum(nets), 'la suma de TotalCost de las líneas');

  // BT-107 / BT-108: suma de minoraciones y cargos del documento
  const discounts = arr(T.GeneralDiscounts).map((d) => num(d?.Discount?.DiscountAmount) ?? 0);
  const charges = arr(T.GeneralCharges).map((c) => num(c?.Charge?.ChargeAmount) ?? 0);
  if (T.TotalGeneralDiscounts !== undefined || discounts.length) must('TotalGeneralDiscounts', num(T.TotalGeneralDiscounts) ?? 0, sum(discounts), 'la suma de GeneralDiscounts');
  if (T.TotalGeneralCharges !== undefined || charges.length) must('TotalGeneralCharges', num(T.TotalGeneralCharges) ?? 0, sum(charges), 'la suma de GeneralCharges');

  // BT-109 = BT-106 − BT-107 + BT-108
  const net = num(T.TotalNetAmount), gross = num(T.TotalGrossAmount);
  if (net !== undefined) must('TotalGrossAmount', gross, net - (num(T.TotalGeneralDiscounts) ?? sum(discounts)) + (num(T.TotalGeneralCharges) ?? sum(charges)),
    'TotalNetAmount − TotalGeneralDiscounts + TotalGeneralCharges');

  // BT-110 = suma de cuotas del desglose. ponytail: REEQ es una cuota más en TaxesOutputs;
  // se admite el total con o sin ella porque el schema no dice si BT-110 la incluye.
  const all = sum(docTaxes.map((t) => amt(t.TaxAmount) ?? 0));
  const reeq = sum(docTaxes.filter((t) => t.TaxTypeCode === 'REEQ').map((t) => amt(t.TaxAmount) ?? 0));
  const tto = num(T.TotalTaxOutputs);
  if (tto !== undefined && docTaxes.length && !near(tto, all) && !near(tto, all - reeq))
    err(`${P}.TotalTaxOutputs`, `${f2(tto)} no coincide con la suma de las cuotas de TaxesOutputs = ${f2(all)}.`);

  // BT-112 = BT-109 + BT-110
  const total = num(T.InvoiceTotal);
  if (total !== undefined && gross !== undefined && tto !== undefined && !near(total, gross + tto) && !near(total, gross + tto + reeq))
    err(`${P}.InvoiceTotal`, `${f2(total)} no coincide con TotalGrossAmount + TotalTaxOutputs = ${f2(gross + tto)}.`);

  // Retenciones: cuota por impuesto y resumen
  const withheld = arr(inv.TaxesWithheld).map((t) => t?.Tax).filter(Boolean);
  withheld.forEach((t, i) => taxMath(t, `${at}.TaxesWithheld[${i}].Tax`, err));
  const wh = sum(withheld.map((t) => amt(t.TaxAmount) ?? 0));
  if (withheld.length && num(T.TotalTaxesWithheld) !== undefined) must('TotalTaxesWithheld', num(T.TotalTaxesWithheld), wh, 'la suma de TaxesWithheld');

  // BT-115 = BT-112 − BT-113 + BT-114. ponytail: el schema no dice si el pendiente descuenta
  // retenciones; se admiten ambas lecturas.
  const payable = num(T.TotalPayableAmount);
  if (payable !== undefined && total !== undefined) {
    const base = total - (num(T.TotalPayedAmount) ?? 0) + (num(T.PayableRoundingAmount) ?? 0);
    if (!near(payable, base) && !near(payable, base - wh))
      err(`${P}.TotalPayableAmount`, `${f2(payable)} no coincide con InvoiceTotal − TotalPayedAmount + PayableRoundingAmount = ${f2(base)}.`);
  }

  // BT-116: base del desglose = suma de las bases de línea de la misma categoría y tipo.
  // ponytail: solo sin minoraciones/cargos de documento (alterarían la base) y con un único
  // impuesto por línea (con 2 juegos REGI no se sabe si la base se repite o se reparte).
  const lineTaxes = arr(inv.Items).map((it) => arr(it?.InvoiceLine?.TaxesOutputs));
  if (!discounts.length && !charges.length && lineTaxes.length && lineTaxes.every((x) => x.length === 1)) {
    const by = (list) => list.reduce((m, t) => { const b = amt(t?.TaxableBase); if (b !== undefined) m.set(taxKey(t), (m.get(taxKey(t)) ?? 0) + b); return m; }, new Map());
    const fromLines = by(lineTaxes.map((x) => x[0].Tax).filter(Boolean));
    const fromDoc = by(docTaxes.filter((t) => t.TaxTypeCode !== 'REEQ'));
    for (const key of new Set([...fromLines.keys(), ...fromDoc.keys()])) {
      const a = fromDoc.get(key) ?? 0, b = fromLines.get(key) ?? 0;
      if (!near(a, b)) {
        const [type, op, rate] = key.split('|');
        err(`${at}.TaxesOutputs`, `la base imponible de ${type}/${op}/${rate}% en el desglose (${f2(a)}) no coincide con la suma de las líneas (${f2(b)}).`);
      }
    }
  }
}

/* BR-ES-CO-10: el NIF nacional del vendedor debe ser igual a LegalRegistrationIdentifier (BT-30) */
function checkParties(parties, at, err) {
  const s = parties?.SellerParty; if (!s) return;
  const lri = s.LegalEntity?.LegalRegistrationIdentifier;
  const tin = s.TaxIdentification?.TaxIdentificationNumber;
  // ponytail: sin PartyIdentification solo se contrasta un NIF-IVA con prefijo ES; un NIF sin prefijo
  // puede ser extranjero y no se puede distinguir aquí.
  const national = s.PartyIdentification ?? (/^ES/i.test(tin ?? '') ? tin.slice(2) : undefined);
  if (lri && national && lri.trim().toUpperCase() !== national.trim().toUpperCase())
    err(`${at}.Parties.SellerParty.LegalEntity.LegalRegistrationIdentifier`, `BR-ES-CO-10: (${lri}) no coincide con el NIF nacional del vendedor (${national}).`);
}

export function checkInvoice({ data, dom, submissionDate } = {}) {
  const errors = [];
  const err = (path, message) => errors.push({ path, message });

  // ponytail: el XML no se convierte a modelo; los mismos cálculos habría que hacerlos sobre el DOM.
  if (!data && dom) return [{ warning: true, path: '(reglas de negocio)',
    message: 'Las reglas de negocio solo están implementadas para JSON; el XML se ha validado únicamente contra el XSD.' }];
  if (!data?.InvoiceGNX) return errors;

  const root = data.InvoiceGNX;
  const submission = day(root.FileHeader?.SubmissionDate) ?? day(typeof submissionDate === 'string' ? submissionDate : submissionDate?.toISOString?.()) ?? today();
  const invoices = arr(root.Invoices);

  const count = num(root.FileHeader?.Batch?.InvoicesCount);
  if (count !== undefined && count !== invoices.length)
    err('$.InvoiceGNX.FileHeader.Batch.InvoicesCount', `el lote declara ${count} factura(s) pero contiene ${invoices.length}.`);

  invoices.forEach((w, i) => {
    arr(w?.Invoice).forEach((inv, j) => {
      const at = `$.InvoiceGNX.Invoices[${i}].Invoice[${j}]`;
      checkDates(inv, submission, at, err);
      checkLines(inv, at, err);
      checkTotals(inv, at, err);
    });
    checkParties(w?.Parties, `$.InvoiceGNX.Invoices[${i}]`, err);
  });
  return errors;
}
