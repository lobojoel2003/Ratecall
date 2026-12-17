import type { Commission } from './types.ts';

type Row = [
  state: string,
  stateName: string,
  name: string,
  shortName: string,
  url: string,
  tz: string,
];

// The regulator that sets retail electric and gas rates for investor-owned
// utilities in each state. Public power and cooperatives are often set by
// their own boards instead. Corrections are welcome as pull requests.
// prettier-ignore
const ROWS: Row[] = [
  ['AL', 'Alabama', 'Alabama Public Service Commission', 'APSC', 'https://psc.alabama.gov', 'America/Chicago'],
  ['AK', 'Alaska', 'Regulatory Commission of Alaska', 'RCA', 'https://rca.alaska.gov', 'America/Anchorage'],
  ['AZ', 'Arizona', 'Arizona Corporation Commission', 'ACC', 'https://azcc.gov', 'America/Phoenix'],
  ['AR', 'Arkansas', 'Arkansas Public Service Commission', 'APSC', 'https://apsc.arkansas.gov', 'America/Chicago'],
  ['CA', 'California', 'California Public Utilities Commission', 'CPUC', 'https://www.cpuc.ca.gov', 'America/Los_Angeles'],
  ['CO', 'Colorado', 'Colorado Public Utilities Commission', 'CPUC', 'https://puc.colorado.gov', 'America/Denver'],
  ['CT', 'Connecticut', 'Connecticut Public Utilities Regulatory Authority', 'PURA', 'https://portal.ct.gov/pura', 'America/New_York'],
  ['DE', 'Delaware', 'Delaware Public Service Commission', 'DPSC', 'https://depsc.delaware.gov', 'America/New_York'],
  ['DC', 'District of Columbia', 'Public Service Commission of the District of Columbia', 'DC PSC', 'https://dcpsc.org', 'America/New_York'],
  ['FL', 'Florida', 'Florida Public Service Commission', 'FPSC', 'https://www.floridapsc.com', 'America/New_York'],
  ['GA', 'Georgia', 'Georgia Public Service Commission', 'GPSC', 'https://psc.ga.gov', 'America/New_York'],
  ['HI', 'Hawaii', 'Hawaii Public Utilities Commission', 'HPUC', 'https://puc.hawaii.gov', 'Pacific/Honolulu'],
  ['ID', 'Idaho', 'Idaho Public Utilities Commission', 'IPUC', 'https://puc.idaho.gov', 'America/Boise'],
  ['IL', 'Illinois', 'Illinois Commerce Commission', 'ICC', 'https://www.icc.illinois.gov', 'America/Chicago'],
  ['IN', 'Indiana', 'Indiana Utility Regulatory Commission', 'IURC', 'https://www.in.gov/iurc', 'America/Indiana/Indianapolis'],
  ['IA', 'Iowa', 'Iowa Utilities Commission', 'IUC', 'https://iuc.iowa.gov', 'America/Chicago'],
  ['KS', 'Kansas', 'Kansas Corporation Commission', 'KCC', 'https://kcc.ks.gov', 'America/Chicago'],
  ['KY', 'Kentucky', 'Kentucky Public Service Commission', 'KYPSC', 'https://psc.ky.gov', 'America/New_York'],
  ['LA', 'Louisiana', 'Louisiana Public Service Commission', 'LPSC', 'https://lpsc.louisiana.gov', 'America/Chicago'],
  ['ME', 'Maine', 'Maine Public Utilities Commission', 'MPUC', 'https://www.maine.gov/mpuc', 'America/New_York'],
  ['MD', 'Maryland', 'Maryland Public Service Commission', 'MD PSC', 'https://www.psc.state.md.us', 'America/New_York'],
  ['MA', 'Massachusetts', 'Massachusetts Department of Public Utilities', 'DPU', 'https://www.mass.gov/orgs/department-of-public-utilities', 'America/New_York'],
  ['MI', 'Michigan', 'Michigan Public Service Commission', 'MPSC', 'https://www.michigan.gov/mpsc', 'America/Detroit'],
  ['MN', 'Minnesota', 'Minnesota Public Utilities Commission', 'MN PUC', 'https://mn.gov/puc', 'America/Chicago'],
  ['MS', 'Mississippi', 'Mississippi Public Service Commission', 'MPSC', 'https://www.psc.ms.gov', 'America/Chicago'],
  ['MO', 'Missouri', 'Missouri Public Service Commission', 'MO PSC', 'https://psc.mo.gov', 'America/Chicago'],
  ['MT', 'Montana', 'Montana Public Service Commission', 'MT PSC', 'https://psc.mt.gov', 'America/Denver'],
  ['NE', 'Nebraska', 'Nebraska Public Service Commission', 'NPSC', 'https://psc.nebraska.gov', 'America/Chicago'],
  ['NV', 'Nevada', 'Public Utilities Commission of Nevada', 'PUCN', 'https://puc.nv.gov', 'America/Los_Angeles'],
  ['NH', 'New Hampshire', 'New Hampshire Public Utilities Commission', 'NHPUC', 'https://www.puc.nh.gov', 'America/New_York'],
  ['NJ', 'New Jersey', 'New Jersey Board of Public Utilities', 'NJBPU', 'https://www.nj.gov/bpu', 'America/New_York'],
  ['NM', 'New Mexico', 'New Mexico Public Regulation Commission', 'NMPRC', 'https://www.prc.nm.gov', 'America/Denver'],
  ['NY', 'New York', 'New York State Public Service Commission', 'NY PSC', 'https://dps.ny.gov', 'America/New_York'],
  ['NC', 'North Carolina', 'North Carolina Utilities Commission', 'NCUC', 'https://www.ncuc.gov', 'America/New_York'],
  ['ND', 'North Dakota', 'North Dakota Public Service Commission', 'ND PSC', 'https://www.psc.nd.gov', 'America/Chicago'],
  ['OH', 'Ohio', 'Public Utilities Commission of Ohio', 'PUCO', 'https://puco.ohio.gov', 'America/New_York'],
  ['OK', 'Oklahoma', 'Oklahoma Corporation Commission', 'OCC', 'https://oklahoma.gov/occ', 'America/Chicago'],
  ['OR', 'Oregon', 'Oregon Public Utility Commission', 'OPUC', 'https://www.oregon.gov/puc', 'America/Los_Angeles'],
  ['PA', 'Pennsylvania', 'Pennsylvania Public Utility Commission', 'PA PUC', 'https://www.puc.pa.gov', 'America/New_York'],
  ['RI', 'Rhode Island', 'Rhode Island Public Utilities Commission', 'RIPUC', 'https://ripuc.ri.gov', 'America/New_York'],
  ['SC', 'South Carolina', 'Public Service Commission of South Carolina', 'SC PSC', 'https://psc.sc.gov', 'America/New_York'],
  ['SD', 'South Dakota', 'South Dakota Public Utilities Commission', 'SD PUC', 'https://puc.sd.gov', 'America/Chicago'],
  ['TN', 'Tennessee', 'Tennessee Public Utility Commission', 'TPUC', 'https://www.tn.gov/tpuc', 'America/Chicago'],
  ['TX', 'Texas', 'Public Utility Commission of Texas', 'PUCT', 'https://www.puc.texas.gov', 'America/Chicago'],
  ['UT', 'Utah', 'Public Service Commission of Utah', 'UT PSC', 'https://psc.utah.gov', 'America/Denver'],
  ['VT', 'Vermont', 'Vermont Public Utility Commission', 'VT PUC', 'https://puc.vermont.gov', 'America/New_York'],
  ['VA', 'Virginia', 'Virginia State Corporation Commission', 'SCC', 'https://www.scc.virginia.gov', 'America/New_York'],
  ['WA', 'Washington', 'Washington Utilities and Transportation Commission', 'UTC', 'https://www.utc.wa.gov', 'America/Los_Angeles'],
  ['WV', 'West Virginia', 'Public Service Commission of West Virginia', 'WV PSC', 'https://www.psc.state.wv.us', 'America/New_York'],
  ['WI', 'Wisconsin', 'Public Service Commission of Wisconsin', 'PSCW', 'https://psc.wi.gov', 'America/Chicago'],
  ['WY', 'Wyoming', 'Wyoming Public Service Commission', 'WY PSC', 'https://psc.wyo.gov', 'America/Denver'],
];

export const COMMISSIONS: Readonly<Record<string, Commission>> = Object.freeze(
  Object.fromEntries(
    ROWS.map(([state, stateName, name, shortName, url, timeZone]) => [
      state,
      { state, stateName, name, shortName, url, timeZone },
    ]),
  ),
);

export function commissionFor(state: string | undefined): Commission | undefined {
  return state ? COMMISSIONS[state.toUpperCase()] : undefined;
}
