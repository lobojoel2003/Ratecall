/**
 * A fictional sample dataset. Every utility, docket number, hearing and amount
 * below is made up so Ratecall can be tried without a database or scrapers.
 * Dates are set relative to "now" so the countdowns always have something to
 * count down to. Real data comes from the scrapers and the ZIP import.
 */
import { COMMISSIONS } from './commissions.ts';
import { addDays, isoDay, zonedDateTime } from './time.ts';
import type { Filing, Hearing, RateCase, Tariff, Utility } from './types.ts';

export interface ServiceArea {
  utilityId: string;
  /** ZIP prefix; five digits for one ZIP, three for a whole area. */
  zipPrefix: string;
}

export interface Dataset {
  utilities: Utility[];
  serviceAreas: ServiceArea[];
  cases: RateCase[];
  filings: Filing[];
}

export const DEMO_UTILITIES: Utility[] = [
  {
    id: 'cedar-hollow-electric',
    name: 'Cedar Hollow Electric',
    shortName: 'Cedar Hollow',
    state: 'NC',
    services: ['electric'],
    residentialCustomers: 1_920_000,
  },
  {
    id: 'catskill-lantern',
    name: 'Catskill Lantern Gas & Electric',
    shortName: 'Catskill Lantern',
    state: 'NY',
    services: ['electric', 'gas'],
    residentialCustomers: 830_000,
  },
  {
    id: 'mesa-lumen',
    name: 'Mesa Lumen Energy',
    shortName: 'Mesa Lumen',
    state: 'AZ',
    services: ['electric'],
    residentialCustomers: 1_300_000,
  },
  {
    id: 'lone-prairie',
    name: 'Lone Prairie Power & Light',
    shortName: 'Lone Prairie',
    state: 'TX',
    services: ['electric'],
    residentialCustomers: 1_100_000,
  },
  {
    id: 'front-range-ember',
    name: 'Front Range Ember Gas',
    shortName: 'Ember Gas',
    state: 'CO',
    services: ['gas'],
    residentialCustomers: 540_000,
  },
  {
    id: 'larkspur-bay',
    name: 'Larkspur Bay Electric',
    shortName: 'Larkspur Bay',
    state: 'CA',
    services: ['electric'],
    residentialCustomers: 2_400_000,
  },
  {
    id: 'keystone-hearth',
    name: 'Keystone Hearth Gas',
    shortName: 'Keystone Hearth',
    state: 'PA',
    services: ['gas'],
    residentialCustomers: 310_000,
  },
];

const AREAS: Record<string, string[]> = {
  'cedar-hollow-electric': ['270', '271', '272', '273', '274', '275', '276', '277'],
  'catskill-lantern': ['120', '121', '122', '123', '124', '125', '126', '127', '128'],
  'mesa-lumen': ['850', '851', '852', '853', '855', '856', '857'],
  'lone-prairie': ['750', '751', '752', '753', '754', '760', '761', '762'],
  'front-range-ember': ['800', '801', '802', '803', '804', '805', '806', '808', '809'],
  'larkspur-bay': ['940', '941', '943', '944', '945', '946', '947', '948', '949', '950', '951'],
  'keystone-hearth': ['150', '151', '152', '153', '154', '160', '161', '170', '171'],
};

/** ZIP codes that show off the sample data, one per utility. */
export const DEMO_ZIPS: ReadonlyArray<{ zip: string; utilityId: string; place: string }> = [
  { zip: '27601', utilityId: 'cedar-hollow-electric', place: 'Raleigh, NC' },
  { zip: '12401', utilityId: 'catskill-lantern', place: 'Kingston, NY' },
  { zip: '85004', utilityId: 'mesa-lumen', place: 'Phoenix, AZ' },
  { zip: '75201', utilityId: 'lone-prairie', place: 'Dallas, TX' },
  { zip: '80202', utilityId: 'front-range-ember', place: 'Denver, CO' },
  { zip: '94110', utilityId: 'larkspur-bay', place: 'San Francisco, CA' },
  { zip: '15213', utilityId: 'keystone-hearth', place: 'Pittsburgh, PA' },
];

function residential(
  rateClass: string,
  label: string,
  aliases: string[],
  unit: Tariff['unit'],
  typical: number,
  current: Tariff['current'],
  proposed: Tariff['proposed'],
  note?: string,
): Tariff {
  return {
    rateClass,
    label,
    aliases,
    unit,
    typicalMonthlyUsage: typical,
    current,
    proposed,
    ...(note ? { note } : {}),
  };
}

/** Builds the sample dataset with dates relative to `now`. */
export function demoDataset(now: Date = new Date()): Dataset {
  const day = (offset: number) => isoDay(addDays(now, offset));
  const at = (offset: number, time: string, state: string) =>
    zonedDateTime(day(offset), time, COMMISSIONS[state]!.timeZone).toISOString();
  const hearing = (
    kind: Hearing['kind'],
    offset: number,
    time: string,
    state: string,
    location: string,
    notes?: string,
  ): Hearing => ({
    kind,
    startsAt: at(offset, time, state),
    location,
    ...(notes ? { notes } : {}),
  });
  const updatedAt = now.toISOString();

  const cases: RateCase[] = [
    {
      id: 'cedar-hollow-electric-2026',
      utilityId: 'cedar-hollow-electric',
      state: 'NC',
      service: 'electric',
      docketNumber: 'E-41, Sub 1187',
      title: 'Application for an increase in electric rates',
      status: 'hearings',
      summary:
        'Cedar Hollow Electric wants to collect $612 million more a year, phased in over three years. Most of the money would pay for grid upgrades and storm hardening, and for a higher profit rate: the company asks to earn 10.6% on its investment instead of 9.7%. It also wants the fixed charge on every home’s bill to rise from $14.00 to $19.50 a month.',
      requestedIncreaseUsd: 612_000_000,
      requestedPercent: 12.4,
      customersAffected: 1_920_000,
      filedOn: day(-62),
      hearings: [
        hearing(
          'public',
          12,
          '19:00',
          'NC',
          'Hollow Creek Community Center, 210 Main St.',
          'Sign up to speak at the door. Each speaker gets about three minutes.',
        ),
        hearing(
          'public',
          15,
          '18:30',
          'NC',
          'Online public hearing (join by phone or video)',
          'Register to speak by noon the day before.',
        ),
        hearing('evidentiary', 33, '09:30', 'NC', 'Commission hearing room'),
      ],
      commentDeadline: at(19, '17:00', 'NC'),
      decisionExpected: day(140),
      drivers: [
        {
          label: 'Grid upgrades and storm hardening',
          amountUsd: 248_000_000,
          plain:
            'Replacing old poles and lines, adding automated switches and moving some lines underground so storms knock out power less often.',
        },
        {
          label: 'Higher profit rate',
          amountUsd: 131_000_000,
          plain:
            'The return shareholders earn would rise from 9.7% to 10.6%. Regulators decide whether that is fair for a low-risk business.',
        },
        {
          label: 'Closing coal plants early',
          amountUsd: 97_000_000,
          plain:
            'Paying off the remaining cost of coal plants that will shut down sooner than planned.',
        },
        {
          label: 'New solar and batteries',
          amountUsd: 82_000_000,
          plain: 'Building utility-owned solar farms and battery storage.',
        },
        {
          label: 'Higher operating costs',
          amountUsd: 54_000_000,
          plain: 'Wages, tree trimming along lines, and other day-to-day costs.',
        },
      ],
      phases: [
        { label: 'Year 1', effective: day(170), amountUsd: 455_000_000 },
        { label: 'Year 2', effective: day(535), amountUsd: 96_000_000 },
        { label: 'Year 3', effective: day(900), amountUsd: 61_000_000 },
      ],
      tariffs: [
        residential(
          'RS',
          'Residential Service',
          ['Residential', 'RES', 'Schedule RS', 'Residential Service'],
          'kWh',
          1000,
          { customerCharge: 14, blocks: [{ upTo: null, rate: 0.118 }] },
          { customerCharge: 19.5, blocks: [{ upTo: null, rate: 0.129 }] },
        ),
        {
          rateClass: 'SGS',
          label: 'Small General Service',
          aliases: ['Small General Service', 'Small Commercial', 'Schedule SGS'],
          unit: 'kWh',
          typicalMonthlyUsage: 2500,
          current: { customerCharge: 22, blocks: [{ upTo: null, rate: 0.112 }] },
          proposed: { customerCharge: 28, blocks: [{ upTo: null, rate: 0.1225 }] },
        },
      ],
      isDemo: true,
      updatedAt,
    },
    {
      id: 'catskill-lantern-electric-2026',
      utilityId: 'catskill-lantern',
      state: 'NY',
      service: 'electric',
      docketNumber: '26-E-0418',
      title: 'Proceeding on motion to examine electric delivery rates',
      status: 'discovery',
      summary:
        'Catskill Lantern wants $298 million more a year for delivering electricity, a 9.8% rise in its delivery revenue. It says it needs the money to rebuild aging lines and substations and to prepare for more heat pumps and electric cars. It also asks to raise its profit rate from 9.2% to 10.25%. The price of the electricity itself, the supply charge, is not part of this case.',
      requestedIncreaseUsd: 298_000_000,
      requestedPercent: 9.8,
      customersAffected: 830_000,
      filedOn: day(-40),
      hearings: [
        hearing(
          'public',
          26,
          '18:00',
          'NY',
          'Lantern Valley Library, community room',
          'Public statement hearing. Anyone may speak; no sign-up needed in advance.',
        ),
        hearing('public', 27, '13:00', 'NY', 'Online public statement hearing'),
        hearing('evidentiary', 70, '10:00', 'NY', 'Commission hearing room'),
      ],
      commentDeadline: at(45, '23:59', 'NY'),
      decisionExpected: day(300),
      drivers: [
        {
          label: 'Rebuilding lines and substations',
          amountUsd: 121_000_000,
          plain: 'Replacing equipment that is reaching the end of its life.',
        },
        {
          label: 'Getting ready for electric heat and cars',
          amountUsd: 64_000_000,
          plain: 'Upgrading neighborhood circuits so more homes can add heat pumps and chargers.',
        },
        {
          label: 'Higher profit rate',
          amountUsd: 58_000_000,
          plain: 'The return for shareholders would rise from 9.2% to 10.25%.',
        },
        {
          label: 'Property taxes',
          amountUsd: 33_000_000,
          plain: 'Local taxes on the company’s poles, wires and buildings.',
        },
        {
          label: 'Storm reserve',
          amountUsd: 22_000_000,
          plain: 'Setting money aside to pay for repairs after major storms.',
        },
      ],
      phases: [{ label: 'Rate year 1', effective: day(330), amountUsd: 298_000_000 }],
      tariffs: [
        residential(
          'SC-1',
          'Residential',
          ['SC1', 'SC 1', 'Service Classification No. 1', 'Residential'],
          'kWh',
          600,
          { customerCharge: 19.84, blocks: [{ upTo: null, rate: 0.0921 }] },
          { customerCharge: 23.5, blocks: [{ upTo: null, rate: 0.1034 }] },
          'Delivery charges only. Your supply charge is billed separately.',
        ),
      ],
      isDemo: true,
      updatedAt,
    },
    {
      id: 'catskill-lantern-gas-2026',
      utilityId: 'catskill-lantern',
      state: 'NY',
      service: 'gas',
      docketNumber: '26-G-0419',
      title: 'Proceeding on motion to examine gas delivery rates',
      status: 'discovery',
      summary:
        'In a companion case, Catskill Lantern wants $104 million more a year for delivering natural gas, a 14.1% rise. Most of it would replace leak-prone gas pipes. The company also asks for a higher profit rate and to recover the cost of pipes faster, because it expects fewer gas customers in future.',
      requestedIncreaseUsd: 104_000_000,
      requestedPercent: 14.1,
      customersAffected: 260_000,
      filedOn: day(-40),
      hearings: [
        hearing(
          'public',
          26,
          '18:00',
          'NY',
          'Lantern Valley Library, community room',
          'Held jointly with the electric case.',
        ),
        hearing('evidentiary', 70, '10:00', 'NY', 'Commission hearing room'),
      ],
      commentDeadline: at(45, '23:59', 'NY'),
      decisionExpected: day(300),
      drivers: [
        {
          label: 'Replacing leak-prone pipe',
          amountUsd: 58_000_000,
          plain: 'Swapping old cast-iron and bare-steel mains for plastic pipe.',
        },
        {
          label: 'Higher profit rate',
          amountUsd: 21_000_000,
          plain: 'The return for shareholders would rise from 9.2% to 10.25%.',
        },
        {
          label: 'Paying off pipes faster',
          amountUsd: 15_000_000,
          plain: 'Shorter assumed pipe lifetimes, so today’s customers pay more of the cost now.',
        },
        {
          label: 'Higher operating costs',
          amountUsd: 10_000_000,
          plain: 'Leak surveys, staff and other day-to-day costs.',
        },
      ],
      phases: [{ label: 'Rate year 1', effective: day(330), amountUsd: 104_000_000 }],
      tariffs: [
        residential(
          'SC-1H',
          'Residential Heating',
          ['SC1 Heating', 'SC 1 Heating', 'Residential Heating', 'Residential'],
          'therm',
          75,
          { customerCharge: 22, blocks: [{ upTo: null, rate: 0.62 }] },
          { customerCharge: 26.5, blocks: [{ upTo: null, rate: 0.74 }] },
          'Delivery charges only. Gas supply is billed separately.',
        ),
      ],
      isDemo: true,
      updatedAt,
    },
    {
      id: 'mesa-lumen-2026',
      utilityId: 'mesa-lumen',
      state: 'AZ',
      service: 'electric',
      docketNumber: 'E-01977A-26-0112',
      title: 'Application for a rate increase and rate design changes',
      status: 'hearings',
      summary:
        'Mesa Lumen Energy wants $189 million more a year, about 7.9%. A large share would pay for new transmission lines and substations to serve growing demand, including new data centers. The company also proposes raising the fixed monthly charge from $13 to $20, so homes that use little electricity would see the largest percentage increase.',
      requestedIncreaseUsd: 189_000_000,
      requestedPercent: 7.9,
      customersAffected: 1_300_000,
      filedOn: day(-120),
      hearings: [
        hearing(
          'public',
          4,
          '18:00',
          'AZ',
          'Desert Bloom Community Center, 1500 W. Saguaro Rd.',
          'Public comment session before the evidentiary hearing begins.',
        ),
        hearing('evidentiary', 11, '10:00', 'AZ', 'Commission hearing room'),
      ],
      commentDeadline: at(9, '17:00', 'AZ'),
      decisionExpected: day(95),
      drivers: [
        {
          label: 'Transmission and substations for growth',
          amountUsd: 74_000_000,
          plain: 'New high-voltage lines and substations, much of it for large new customers.',
        },
        {
          label: 'Higher profit rate',
          amountUsd: 49_000_000,
          plain: 'The return for shareholders would rise from 9.55% to 10.7%.',
        },
        {
          label: 'Resetting fuel and power costs',
          amountUsd: 35_000_000,
          plain: 'Moving recent fuel and purchased-power costs into base rates.',
        },
        {
          label: 'Wildfire prevention',
          amountUsd: 31_000_000,
          plain: 'Clearing brush, inspecting lines and shutting off power on high-risk days.',
        },
      ],
      phases: [{ label: 'New rates', effective: day(120), amountUsd: 189_000_000 }],
      tariffs: [
        residential(
          'R-1',
          'Residential Basic',
          ['R1', 'R 1', 'Residential', 'Residential Basic', 'Residential Service'],
          'kWh',
          1050,
          {
            customerCharge: 13,
            blocks: [
              { upTo: 1000, rate: 0.115 },
              { upTo: null, rate: 0.138 },
            ],
          },
          {
            customerCharge: 20,
            blocks: [
              { upTo: 1000, rate: 0.118 },
              { upTo: null, rate: 0.142 },
            ],
          },
        ),
      ],
      isDemo: true,
      updatedAt,
    },
    {
      id: 'lone-prairie-2026',
      utilityId: 'lone-prairie',
      state: 'TX',
      service: 'electric',
      docketNumber: '58912',
      title: 'Application for authority to change rates',
      status: 'discovery',
      summary:
        'Lone Prairie Power & Light owns the poles and wires in its area. It wants $447 million more a year in delivery charges, an 11.2% increase, which your retail electricity provider passes through on your bill. The company points to fast population growth, new substations and a plan to harden the grid against storms. It also asks for a higher profit rate.',
      requestedIncreaseUsd: 447_000_000,
      requestedPercent: 11.2,
      customersAffected: 1_100_000,
      filedOn: day(-30),
      hearings: [hearing('evidentiary', 60, '09:00', 'TX', 'Commission hearing room')],
      commentDeadline: at(34, '15:00', 'TX'),
      decisionExpected: day(150),
      drivers: [
        {
          label: 'Growth and new substations',
          amountUsd: 182_000_000,
          plain: 'Connecting new neighborhoods and businesses in a fast-growing area.',
        },
        {
          label: 'Storm resilience plan',
          amountUsd: 121_000_000,
          plain: 'Stronger poles, flood-proof substations and more crews before storms.',
        },
        {
          label: 'Higher profit rate',
          amountUsd: 88_000_000,
          plain: 'The return for shareholders would rise from 9.4% to 10.5%.',
        },
        {
          label: 'Tree trimming and operations',
          amountUsd: 56_000_000,
          plain: 'Keeping branches away from lines and other day-to-day costs.',
        },
      ],
      phases: [{ label: 'New rates', effective: day(185), amountUsd: 447_000_000 }],
      tariffs: [
        residential(
          'RES',
          'Residential Service',
          ['Residential', 'RS', 'Residential Service'],
          'kWh',
          1200,
          { customerCharge: 3.42, blocks: [{ upTo: null, rate: 0.0452 }] },
          { customerCharge: 4.1, blocks: [{ upTo: null, rate: 0.0521 }] },
          'Delivery charges only. Your retail provider adds its own energy charges.',
        ),
      ],
      isDemo: true,
      updatedAt,
    },
    {
      id: 'front-range-ember-2026',
      utilityId: 'front-range-ember',
      state: 'CO',
      service: 'gas',
      docketNumber: '26AL-0347G',
      title: 'Advice letter proposing increased gas base rates',
      status: 'awaiting-decision',
      summary:
        'Front Range Ember Gas asked for $96 million more a year, about 8.6%, mostly to inspect and replace older pipelines and to raise its profit rate. Hearings are over and the window for written comments has closed. A judge has recommended a smaller increase; the commission’s decision is expected soon.',
      requestedIncreaseUsd: 96_000_000,
      requestedPercent: 8.6,
      customersAffected: 540_000,
      filedOn: day(-190),
      hearings: [
        hearing('public', -40, '18:00', 'CO', 'Online public comment hearing'),
        hearing('evidentiary', -25, '09:00', 'CO', 'Commission hearing room'),
      ],
      commentDeadline: at(-6, '17:00', 'CO'),
      decisionExpected: day(38),
      drivers: [
        {
          label: 'Pipeline safety and inspection',
          amountUsd: 41_000_000,
          plain: 'Inspecting and replacing older transmission and distribution pipelines.',
        },
        {
          label: 'Higher profit rate',
          amountUsd: 24_000_000,
          plain: 'The return for shareholders would rise from 9.3% to 10.25%.',
        },
        {
          label: 'Higher operating costs',
          amountUsd: 22_000_000,
          plain: 'Staff, leak response and other day-to-day costs.',
        },
        {
          label: 'Planning for fewer gas customers',
          amountUsd: 9_000_000,
          plain: 'Studies and programs required by state clean-heat rules.',
        },
      ],
      phases: [{ label: 'New rates', effective: day(60), amountUsd: 96_000_000 }],
      tariffs: [
        residential(
          'RG',
          'Residential Gas Service',
          ['RG', 'Residential', 'Residential Gas'],
          'therm',
          62,
          { customerCharge: 13.5, blocks: [{ upTo: null, rate: 0.229 }] },
          { customerCharge: 16.25, blocks: [{ upTo: null, rate: 0.262 }] },
        ),
      ],
      isDemo: true,
      updatedAt,
    },
    {
      id: 'larkspur-bay-2026',
      utilityId: 'larkspur-bay',
      state: 'CA',
      service: 'electric',
      docketNumber: 'A.26-05-014',
      title: 'General rate case application for test year 2027',
      status: 'discovery',
      summary:
        'Larkspur Bay Electric wants $1.21 billion more for 2027, about 8.9%, with further increases in 2028 and 2029. Close to half would pay for wildfire prevention, including burying power lines. The company also wants money to upgrade the grid for electric cars and heat pumps, and to keep its profit rate above 10%.',
      requestedIncreaseUsd: 1_210_000_000,
      requestedPercent: 8.9,
      customersAffected: 2_400_000,
      filedOn: day(-210),
      hearings: [
        hearing(
          'public',
          40,
          '18:00',
          'CA',
          'Larkspur Bay Civic Center, council chambers',
          'Public participation hearing. Interpretation available on request.',
        ),
        hearing('public', 41, '18:00', 'CA', 'Online public participation hearing'),
        hearing('evidentiary', 100, '10:00', 'CA', 'Commission hearing room'),
      ],
      commentDeadline: at(75, '17:00', 'CA'),
      decisionExpected: day(260),
      drivers: [
        {
          label: 'Wildfire prevention and undergrounding',
          amountUsd: 498_000_000,
          plain: 'Burying lines in high fire-risk areas, inspections and vegetation clearing.',
        },
        {
          label: 'Grid upgrades for electrification',
          amountUsd: 312_000_000,
          plain: 'Bigger transformers and circuits so homes can switch to electric heat and cars.',
        },
        {
          label: 'Higher profit rate',
          amountUsd: 214_000_000,
          plain: 'Keeping the return for shareholders at 10.3% rather than lowering it.',
        },
        {
          label: 'Higher operating costs',
          amountUsd: 186_000_000,
          plain: 'Insurance, wages and other day-to-day costs.',
        },
      ],
      phases: [
        { label: '2027 test year', effective: day(380), amountUsd: 1_210_000_000 },
        { label: '2028 step', effective: day(745), amountUsd: 380_000_000 },
        { label: '2029 step', effective: day(1110), amountUsd: 295_000_000 },
      ],
      tariffs: [
        residential(
          'E-1',
          'Residential',
          ['E1', 'E 1', 'Residential', 'Residential Service'],
          'kWh',
          500,
          {
            customerCharge: 24.15,
            blocks: [
              { upTo: 300, rate: 0.342 },
              { upTo: null, rate: 0.421 },
            ],
          },
          {
            customerCharge: 24.15,
            blocks: [
              { upTo: 300, rate: 0.371 },
              { upTo: null, rate: 0.453 },
            ],
          },
        ),
      ],
      isDemo: true,
      updatedAt,
    },
    {
      id: 'keystone-hearth-2026',
      utilityId: 'keystone-hearth',
      state: 'PA',
      service: 'gas',
      docketNumber: 'R-2026-3061275',
      title: 'General rate increase request for gas service',
      status: 'settlement',
      summary:
        'Keystone Hearth Gas asked for $71 million more a year, an 11.8% increase, mostly to replace old cast-iron and bare-steel gas mains. A settlement now proposes $49 million instead. The commission is taking comments on the settlement until the deadline below.',
      requestedIncreaseUsd: 71_000_000,
      requestedPercent: 11.8,
      customersAffected: 310_000,
      filedOn: day(-150),
      hearings: [
        hearing('public', -70, '13:00', 'PA', 'Public input hearing, county courthouse annex'),
        hearing('public', -70, '18:00', 'PA', 'Online public input hearing'),
      ],
      commentDeadline: at(5, '16:30', 'PA'),
      decisionExpected: day(45),
      drivers: [
        {
          label: 'Replacing old gas mains',
          amountUsd: 34_000_000,
          plain: 'Swapping cast-iron and bare-steel pipe that is prone to leaks.',
        },
        {
          label: 'Higher profit rate',
          amountUsd: 15_000_000,
          plain: 'The return for shareholders would rise from 9.6% to 10.95%.',
        },
        {
          label: 'Operations and rate case costs',
          amountUsd: 12_000_000,
          plain: 'Day-to-day costs, plus lawyers and consultants for this case.',
        },
        {
          label: 'New customer billing system',
          amountUsd: 10_000_000,
          plain: 'Replacing the system that produces bills and handles payments.',
        },
      ],
      phases: [{ label: 'New rates', effective: day(60), amountUsd: 71_000_000 }],
      tariffs: [
        residential(
          'RS',
          'Residential Service',
          ['Rate RS', 'RS', 'Residential Service', 'Residential'],
          'therm',
          70,
          { customerCharge: 16.75, blocks: [{ upTo: null, rate: 0.514 }] },
          { customerCharge: 19, blocks: [{ upTo: null, rate: 0.581 }] },
          'Shows the company’s original request. The settlement would raise bills less.',
        ),
      ],
      settlement: {
        filedOn: day(-8),
        amountUsd: 49_000_000,
        summary:
          'The company, the state consumer advocate and commission staff agreed to $49 million a year instead of $71 million, with the monthly customer charge rising to $18.00 instead of $19.00.',
      },
      isDemo: true,
      updatedAt,
    },
  ];

  const filing = (
    caseId: string,
    offset: number,
    kind: Filing['kind'],
    title: string,
    filer: string,
  ): Filing => ({
    id: `${caseId}-${offset < 0 ? 'm' : 'p'}${Math.abs(offset)}-${kind}`,
    caseId,
    filedOn: day(offset),
    title,
    filer,
    kind,
  });

  // prettier-ignore
  const filings: Filing[] = [
    filing('cedar-hollow-electric-2026', -62, 'application', 'Application for adjustment of rates and charges', 'Cedar Hollow Electric'),
    filing('cedar-hollow-electric-2026', -61, 'testimony', 'Direct testimony of 14 company witnesses', 'Cedar Hollow Electric'),
    filing('cedar-hollow-electric-2026', -40, 'notice', 'Order scheduling hearings and requiring public notice', 'Commission'),
    filing('cedar-hollow-electric-2026', -9, 'testimony', 'Consumer advocate testimony recommending a $391 million increase', 'State consumer advocate'),
    filing('cedar-hollow-electric-2026', -3, 'testimony', 'Testimony opposing the higher profit rate', 'State attorney general'),
    filing('catskill-lantern-electric-2026', -40, 'application', 'Tariff filing and supporting testimony, electric', 'Catskill Lantern Gas & Electric'),
    filing('catskill-lantern-electric-2026', -20, 'notice', 'Notice of public statement hearings', 'Commission'),
    filing('catskill-lantern-electric-2026', -5, 'other', 'Staff information requests, set 3', 'Commission staff'),
    filing('catskill-lantern-gas-2026', -40, 'application', 'Tariff filing and supporting testimony, gas', 'Catskill Lantern Gas & Electric'),
    filing('catskill-lantern-gas-2026', -20, 'notice', 'Notice of public statement hearings', 'Commission'),
    filing('mesa-lumen-2026', -120, 'application', 'Application for a rate increase', 'Mesa Lumen Energy'),
    filing('mesa-lumen-2026', -60, 'testimony', 'Staff direct testimony on revenue requirement', 'Commission staff'),
    filing('mesa-lumen-2026', -30, 'testimony', 'Residential consumer office recommends a $96 million increase', 'Residential utility consumer office'),
    filing('mesa-lumen-2026', -12, 'notice', 'Procedural order setting public comment session', 'Administrative law judge'),
    filing('lone-prairie-2026', -30, 'application', 'Application for authority to change rates', 'Lone Prairie Power & Light'),
    filing('lone-prairie-2026', -25, 'notice', 'Order requiring notice to customers and cities', 'Administrative law judge'),
    filing('lone-prairie-2026', -10, 'other', 'Order granting intervention to cities and consumer groups', 'Administrative law judge'),
    filing('front-range-ember-2026', -190, 'application', 'Advice letter and direct testimony', 'Front Range Ember Gas'),
    filing('front-range-ember-2026', -150, 'testimony', 'Answer testimony of commission staff', 'Commission staff'),
    filing('front-range-ember-2026', -40, 'hearing', 'Transcript of public comment hearing', 'Commission'),
    filing('front-range-ember-2026', -25, 'hearing', 'Evidentiary hearing held', 'Commission'),
    filing('front-range-ember-2026', -3, 'recommended-decision', 'Recommended decision approving a $61 million increase', 'Administrative law judge'),
    filing('larkspur-bay-2026', -210, 'application', 'General rate case application, test year 2027', 'Larkspur Bay Electric'),
    filing('larkspur-bay-2026', -150, 'notice', 'Scoping memo and ruling', 'Assigned commissioner'),
    filing('larkspur-bay-2026', -60, 'testimony', 'Public advocate testimony recommending a $604 million increase', 'Public advocate'),
    filing('larkspur-bay-2026', -20, 'testimony', 'Intervenor testimony on wildfire spending', 'Ratepayer coalition'),
    filing('keystone-hearth-2026', -150, 'application', 'Proposed tariff supplement and testimony', 'Keystone Hearth Gas'),
    filing('keystone-hearth-2026', -110, 'testimony', 'Direct testimony of the consumer advocate', 'State consumer advocate'),
    filing('keystone-hearth-2026', -70, 'hearing', 'Public input hearings held', 'Administrative law judge'),
    filing('keystone-hearth-2026', -8, 'settlement', 'Joint petition for approval of settlement ($49 million)', 'Settling parties'),
    filing('keystone-hearth-2026', -6, 'notice', 'Notice of comment period on the settlement', 'Administrative law judge'),
  ];

  const serviceAreas: ServiceArea[] = Object.entries(AREAS).flatMap(([utilityId, prefixes]) =>
    prefixes.map((zipPrefix) => ({ utilityId, zipPrefix })),
  );

  return { utilities: DEMO_UTILITIES, serviceAreas, cases, filings };
}
