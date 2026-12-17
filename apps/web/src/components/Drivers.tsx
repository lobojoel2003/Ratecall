import { formatUsdLarge, type RateCaseDetail } from '@ratecall/core';

const SHADES = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
];

/** Where the money would go, as one bar split by purpose and a list in plain words. */
export function Drivers({ detail }: { detail: RateCaseDetail }) {
  const total = detail.drivers.reduce((sum, d) => sum + d.amountUsd, 0) || 1;
  return (
    <div className="drivers">
      <div className="drivers__bar" role="img" aria-label="Share of the request by purpose">
        {detail.drivers.map((driver, i) => (
          <span
            key={driver.label}
            className="drivers__segment"
            style={{
              width: `${(driver.amountUsd / total) * 100}%`,
              background: SHADES[i % SHADES.length],
            }}
            title={`${driver.label}: ${formatUsdLarge(driver.amountUsd)}`}
          />
        ))}
      </div>
      <ul className="drivers__list">
        {detail.drivers.map((driver, i) => (
          <li key={driver.label} className="drivers__item">
            <span
              className="drivers__swatch"
              style={{ background: SHADES[i % SHADES.length] }}
              aria-hidden="true"
            />
            <div>
              <p className="drivers__head">
                <strong>{driver.label}</strong>
                <span className="drivers__amount">
                  {formatUsdLarge(driver.amountUsd)}
                  <span className="drivers__share">
                    {' '}
                    · {Math.round((driver.amountUsd / total) * 100)}%
                  </span>
                </span>
              </p>
              <p className="drivers__plain">{driver.plain}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
