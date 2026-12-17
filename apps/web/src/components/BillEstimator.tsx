import { useEffect, useId, useMemo, useRef, useState, type DragEvent } from 'react';
import {
  estimateBillImpact,
  formatNumber,
  formatPercent,
  formatUsd,
  formatUsdChange,
  matchTariff,
  normalizeToMonthly,
  parseBillText,
  residentialTariff,
  type BillImpact,
  type ParsedBill,
  type RateCaseDetail,
} from '@ratecall/core';

type Status =
  | { kind: 'idle' }
  | { kind: 'reading'; name: string }
  | { kind: 'read'; name: string; bill: ParsedBill }
  | { kind: 'error'; message: string };

interface Props {
  detail: RateCaseDetail;
  onImpact?: (impact: BillImpact | undefined) => void;
  /** Injected in tests; defaults to pdf.js in the browser. */
  readPdf?: (data: ArrayBuffer) => Promise<string>;
}

const MAX_BYTES = 15 * 1024 * 1024;

/** Blob.arrayBuffer with a FileReader fallback for older browsers. */
function readBytes(file: Blob): Promise<ArrayBuffer> {
  if (typeof file.arrayBuffer === 'function') return file.arrayBuffer();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error ?? new Error('Could not read file'));
    reader.readAsArrayBuffer(file);
  });
}

async function defaultReadPdf(data: ArrayBuffer): Promise<string> {
  const { extractPdfText } = await import('../lib/pdf-text.ts');
  return extractPdfText(data);
}

export function BillEstimator({ detail, onImpact, readPdf = defaultReadPdf }: Props) {
  const id = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const defaultTariff = residentialTariff(detail);
  const [rateClass, setRateClass] = useState(defaultTariff?.rateClass ?? '');
  const tariff = detail.tariffs.find((t) => t.rateClass === rateClass) ?? defaultTariff;
  const [usageText, setUsageText] = useState(String(defaultTariff?.typicalMonthlyUsage ?? ''));
  const [billingDays, setBillingDays] = useState<number | undefined>(undefined);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [dragging, setDragging] = useState(false);

  const usage = Number(usageText.replace(/,/g, ''));
  const monthlyUsage = Number.isFinite(usage) ? normalizeToMonthly(usage, billingDays) : NaN;
  const impact = useMemo(
    () =>
      tariff && Number.isFinite(monthlyUsage) && monthlyUsage >= 0
        ? estimateBillImpact(tariff, monthlyUsage)
        : undefined,
    [tariff, monthlyUsage],
  );

  useEffect(() => {
    onImpact?.(impact);
  }, [impact, onImpact]);

  if (!tariff) return <p className="muted">No rate details are available for this case yet.</p>;

  const unitLabel = tariff.unit === 'therm' ? 'therms' : 'kWh';
  const sliderMax = Math.max(tariff.typicalMonthlyUsage * 3, Number.isFinite(usage) ? usage : 0);

  const applyText = (name: string, text: string) => {
    const bill = parseBillText(text, [detail.utility]);
    setStatus({ kind: 'read', name, bill });
    if (bill.usage) setUsageText(String(bill.usage.value));
    setBillingDays(bill.billingDays?.value);
    const matched = matchTariff(detail, bill.rateClass?.value);
    if (matched) setRateClass(matched.rateClass);
  };

  const readFile = async (file: File) => {
    if (file.size > MAX_BYTES) {
      setStatus({ kind: 'error', message: 'That file is larger than 15 MB. Is it a bill?' });
      return;
    }
    setStatus({ kind: 'reading', name: file.name });
    try {
      const data = await readBytes(file);
      const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
      const text = isPdf ? await readPdf(data) : new TextDecoder().decode(data);
      if (!text.trim()) {
        setStatus({
          kind: 'error',
          message: 'This PDF has no text we can read (it may be a scan). Type your usage instead.',
        });
        return;
      }
      applyText(file.name, text);
    } catch {
      setStatus({
        kind: 'error',
        message:
          'We could not read that file. Make sure it is a PDF bill, or type your usage instead.',
      });
    }
  };

  const trySample = async () => {
    const name = detail.service === 'gas' ? 'sample-gas-bill.pdf' : 'sample-electric-bill.pdf';
    setStatus({ kind: 'reading', name });
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}samples/${name}`);
      if (!response.ok) throw new Error(String(response.status));
      applyText(name, await readPdf(await response.arrayBuffer()));
    } catch {
      setStatus({ kind: 'error', message: 'The sample bill could not be loaded.' });
    }
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files[0];
    if (file) void readFile(file);
  };

  const bill = status.kind === 'read' ? status.bill : undefined;
  const wrongService = bill?.service && bill.service !== detail.service;
  const maxBar = impact ? Math.max(impact.current, impact.proposed, 1) : 1;

  return (
    <div className="estimator">
      <div className="estimator__inputs">
        <div
          className={`dropzone${dragging ? ' is-dragging' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
        >
          <p className="dropzone__title">Use your own bill</p>
          <p className="dropzone__hint">
            Drop a PDF bill here, or{' '}
            <button
              type="button"
              className="link-button"
              onClick={() => fileInput.current?.click()}
            >
              choose a file
            </button>
            .
          </p>
          <input
            ref={fileInput}
            id={`${id}-file`}
            className="visually-hidden"
            type="file"
            accept="application/pdf,.pdf,text/plain,.txt"
            aria-label="Upload a bill (PDF)"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void readFile(file);
              e.target.value = '';
            }}
          />
          <p className="privacy-note">
            <span aria-hidden="true">🔒</span> Read on this device. Your bill is never uploaded.
          </p>
          <button type="button" className="button button--ghost button--small" onClick={trySample}>
            Try a sample bill
          </button>
        </div>

        <div aria-live="polite" className="estimator__status">
          {status.kind === 'reading' && <p className="muted">Reading {status.name}…</p>}
          {status.kind === 'error' && (
            <p className="field-error" role="alert">
              {status.message}
            </p>
          )}
          {bill && (
            <div className="bill-readout">
              <p className="bill-readout__title">
                From <strong>{status.kind === 'read' ? status.name : ''}</strong>
              </p>
              <dl>
                {bill.usage && (
                  <div>
                    <dt>Energy used</dt>
                    <dd>
                      {formatNumber(bill.usage.value)} {bill.unit === 'therm' ? 'therms' : 'kWh'}
                      <q className="bill-readout__snippet">{bill.usage.snippet}</q>
                    </dd>
                  </div>
                )}
                {bill.billingDays && (
                  <div>
                    <dt>Billing period</dt>
                    <dd>{bill.billingDays.value} days</dd>
                  </div>
                )}
                {bill.rateClass && (
                  <div>
                    <dt>Rate on your bill</dt>
                    <dd>
                      {bill.rateClass.value}
                      <q className="bill-readout__snippet">{bill.rateClass.snippet}</q>
                    </dd>
                  </div>
                )}
              </dl>
              {wrongService && (
                <p className="field-warning">
                  This looks like {bill.service === 'electric' ? 'an electric' : 'a gas'} bill, but
                  this case is about {detail.service} rates.
                </p>
              )}
              {bill.warnings.map((w) => (
                <p key={w} className="field-warning">
                  {w}
                </p>
              ))}
            </div>
          )}
        </div>

        <div className="field">
          <label htmlFor={`${id}-usage`}>
            Energy used {billingDays ? `in ${billingDays} days` : 'in a month'} ({unitLabel})
          </label>
          <div className="usage-input">
            <input
              id={`${id}-usage`}
              inputMode="decimal"
              value={usageText}
              onChange={(e) => {
                setUsageText(e.target.value);
              }}
            />
            <input
              type="range"
              min={0}
              max={Math.ceil(sliderMax)}
              step={tariff.unit === 'therm' ? 1 : 10}
              value={Number.isFinite(usage) ? usage : 0}
              onChange={(e) => setUsageText(e.target.value)}
              aria-label={`Energy used, ${unitLabel}`}
            />
          </div>
          <p className="field-help">
            Typical home: {formatNumber(tariff.typicalMonthlyUsage)} {unitLabel} a month.{' '}
            {usageText !== String(tariff.typicalMonthlyUsage) && (
              <button
                type="button"
                className="link-button"
                onClick={() => {
                  setUsageText(String(tariff.typicalMonthlyUsage));
                  setBillingDays(undefined);
                }}
              >
                Reset
              </button>
            )}
          </p>
        </div>

        {detail.tariffs.length > 1 && (
          <div className="field">
            <label htmlFor={`${id}-class`}>Rate class</label>
            <select
              id={`${id}-class`}
              value={tariff.rateClass}
              onChange={(e) => setRateClass(e.target.value)}
            >
              {detail.tariffs.map((t) => (
                <option key={t.rateClass} value={t.rateClass}>
                  {t.label} ({t.rateClass})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="estimator__result" aria-live="polite">
        {impact ? (
          <>
            <p className="estimator__kicker">Your estimated change</p>
            <p className={`estimator__big${impact.monthlyChange < 0 ? ' is-decrease' : ''}`}>
              {formatUsdChange(impact.monthlyChange)}
              <span> a month</span>
            </p>
            <p className="estimator__year">
              {formatUsdChange(impact.annualChange)} a year
              {impact.percentChange !== null && (
                <> · {formatPercent(impact.percentChange)} on these charges</>
              )}
            </p>
            <div
              className="compare"
              role="img"
              aria-label={`Now ${formatUsd(impact.current)}, proposed ${formatUsd(impact.proposed)} a month`}
            >
              <div className="compare__row">
                <span className="compare__label">Now</span>
                <span className="compare__track">
                  <span
                    className="compare__bar compare__bar--now"
                    style={{ width: `${(impact.current / maxBar) * 100}%` }}
                  />
                </span>
                <span className="compare__value">{formatUsd(impact.current)}</span>
              </div>
              <div className="compare__row">
                <span className="compare__label">Proposed</span>
                <span className="compare__track">
                  <span
                    className="compare__bar compare__bar--new"
                    style={{ width: `${(impact.proposed / maxBar) * 100}%` }}
                  />
                </span>
                <span className="compare__value">{formatUsd(impact.proposed)}</span>
              </div>
            </div>
            {impact.fixedChargeChange > 0 && (
              <p className="estimator__note">
                {formatUsd(impact.fixedChargeChange)} of the change is a higher fixed monthly
                charge, which you pay even if you use less energy.
              </p>
            )}
            <p className="estimator__fine">
              Based on {formatNumber(impact.usage)} {unitLabel} a month on the {tariff.label} rate.{' '}
              {tariff.note ?? 'Taxes and separate fuel or supply charges are not included.'}
            </p>
          </>
        ) : (
          <p className="muted">Enter how much energy you use to see your estimate.</p>
        )}
      </div>
    </div>
  );
}
