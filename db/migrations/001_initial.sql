-- Ratecall schema, version 1.
-- Utilities, the ZIP codes they serve, their rate cases, docket filings,
-- the scrapers that watch dockets, and the people who asked to be told.

CREATE TABLE utilities (
  id                     text PRIMARY KEY,
  name                   text NOT NULL,
  short_name             text NOT NULL,
  state                  char(2) NOT NULL,
  services               text[] NOT NULL DEFAULT '{}',
  website                text,
  eia_id                 integer UNIQUE,
  residential_customers  integer CHECK (residential_customers >= 0),
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now()
);

-- A prefix of one to five digits: five for a single ZIP, fewer for an area.
CREATE TABLE service_areas (
  zip_prefix  varchar(5) NOT NULL CHECK (zip_prefix ~ '^[0-9]{1,5}$'),
  utility_id  text NOT NULL REFERENCES utilities (id) ON DELETE CASCADE,
  PRIMARY KEY (zip_prefix, utility_id)
);
CREATE INDEX service_areas_utility_idx ON service_areas (utility_id);

CREATE TABLE rate_cases (
  id                      text PRIMARY KEY,
  utility_id              text NOT NULL REFERENCES utilities (id) ON DELETE CASCADE,
  state                   char(2) NOT NULL,
  service                 text NOT NULL CHECK (service IN ('electric', 'gas')),
  docket_number           text NOT NULL,
  title                   text NOT NULL,
  status                  text NOT NULL CHECK (status IN (
                            'filed', 'discovery', 'hearings', 'settlement',
                            'awaiting-decision', 'decided', 'withdrawn')),
  summary                 text NOT NULL,
  requested_increase_usd  numeric(16, 2) NOT NULL CHECK (requested_increase_usd >= 0),
  requested_percent       numeric(6, 2),
  customers_affected      integer CHECK (customers_affected >= 0),
  filed_on                date NOT NULL,
  comment_deadline        timestamptz,
  comment_url             text,
  comment_email           text,
  docket_url              text,
  decision_expected       date,
  hearings                jsonb NOT NULL DEFAULT '[]',
  drivers                 jsonb NOT NULL DEFAULT '[]',
  phases                  jsonb NOT NULL DEFAULT '[]',
  tariffs                 jsonb NOT NULL DEFAULT '[]',
  settlement              jsonb,
  is_demo                 boolean NOT NULL DEFAULT false,
  updated_at              timestamptz NOT NULL DEFAULT now(),
  UNIQUE (state, docket_number, service)
);
CREATE INDEX rate_cases_utility_idx ON rate_cases (utility_id);
CREATE INDEX rate_cases_open_idx ON rate_cases (comment_deadline)
  WHERE status NOT IN ('decided', 'withdrawn');

CREATE TABLE filings (
  id             text PRIMARY KEY,
  case_id        text NOT NULL REFERENCES rate_cases (id) ON DELETE CASCADE,
  filed_on       date NOT NULL,
  title          text NOT NULL,
  filer          text,
  kind           text NOT NULL,
  url            text,
  fingerprint    text UNIQUE,
  discovered_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX filings_case_idx ON filings (case_id, filed_on DESC);

CREATE TABLE docket_sources (
  id               serial PRIMARY KEY,
  case_id          text NOT NULL REFERENCES rate_cases (id) ON DELETE CASCADE,
  adapter          text NOT NULL,
  docket           text NOT NULL,
  url              text NOT NULL,
  options          jsonb NOT NULL DEFAULT '{}',
  active           boolean NOT NULL DEFAULT true,
  last_checked_at  timestamptz,
  last_error       text,
  UNIQUE (case_id, url)
);

CREATE TABLE subscriptions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id          text NOT NULL REFERENCES rate_cases (id) ON DELETE CASCADE,
  email            text NOT NULL,
  token            text NOT NULL UNIQUE,
  created_at       timestamptz NOT NULL DEFAULT now(),
  confirmed_at     timestamptz,
  unsubscribed_at  timestamptz
);
CREATE UNIQUE INDEX subscriptions_active_idx
  ON subscriptions (case_id, lower(email))
  WHERE unsubscribed_at IS NULL;

CREATE TABLE notifications (
  subscription_id  uuid NOT NULL REFERENCES subscriptions (id) ON DELETE CASCADE,
  filing_id        text NOT NULL REFERENCES filings (id) ON DELETE CASCADE,
  sent_at          timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (subscription_id, filing_id)
);
