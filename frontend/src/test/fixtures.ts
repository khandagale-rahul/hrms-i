import type { Employee, EmployeesPage } from '../api/employees'
import type { CostBreakdown, CountryComparison, CountryPay, PayDistribution } from '../api/insights'
import type { ReferenceData } from '../api/referenceData'

let nextId = 1

// Ids match referenceData() below.
export function buildEmployee(overrides: Partial<Employee> = {}): Employee {
  const id = nextId++
  return {
    id,
    employee_code: `EMP-${String(id).padStart(5, '0')}`,
    full_name: `Employee ${id}`,
    email: `employee${id}@acme.example`,
    job_title: 'Software Engineer',
    job_title_id: 5,
    department: 'Engineering',
    department_id: 3,
    country: { code: 'GB', name: 'United Kingdom' },
    country_id: 2,
    currency: 'GBP',
    current_salary: '54000.00',
    status: 'active',
    hire_date: '2022-04-01',
    left_on: null,
    ...overrides,
  }
}

export function employeesPage(
  employees: Employee[],
  meta: Partial<EmployeesPage['meta']> = {},
): () => Response {
  return () =>
    Response.json({
      employees,
      meta: { page: 1, per_page: 25, total_count: employees.length, total_pages: 1, ...meta },
    })
}

export function referenceData(overrides: Partial<ReferenceData> = {}): () => Response {
  return () =>
    Response.json({
      countries: [
        { id: 1, code: 'IN', name: 'India', currency: 'INR' },
        { id: 2, code: 'GB', name: 'United Kingdom', currency: 'GBP' },
      ],
      departments: [
        { id: 3, name: 'Engineering' },
        { id: 4, name: 'Sales' },
      ],
      job_titles: [{ id: 5, name: 'Software Engineer' }],
      ...overrides,
    })
}

// Twelve employees in India, as GET /api/v1/insights/pay_distribution returns them.
export function payDistribution(overrides: Partial<PayDistribution> = {}): () => Response {
  return () =>
    Response.json({
      country: { id: 1, name: 'India', currency: 'INR' },
      job_title: null,
      headcount: 12,
      small_group: false,
      usd_rate: '0.0118',
      rate_date: '2026-12-01',
      local: {
        min: '1000000.00',
        p25: '1250000.13',
        median: '1500000.25',
        average: '1500000.25',
        p75: '1750000.38',
        max: '2000000.50',
      },
      usd: {
        min: '11800.00',
        p25: '14750.00',
        median: '17700.00',
        average: '17700.00',
        p75: '20650.00',
        max: '23600.01',
      },
      ...overrides,
    })
}

// One country's row in GET /api/v1/insights/country_comparison: twelve employees in India.
export function countryPay(overrides: Partial<CountryPay> = {}): CountryPay {
  return {
    country: { id: 1, name: 'India', currency: 'INR' },
    headcount: 12,
    small_group: false,
    usd_rate: '0.0118',
    rate_date: '2026-12-01',
    usd: { min: '11800.00', p25: '14750.00', median: '17700.00', average: '17700.00', p75: '20650.00', max: '23600.01' },
    ...overrides,
  }
}

export function countryComparison(overrides: Partial<CountryComparison> = {}): () => Response {
  return () => Response.json({ job_title: null, countries: [countryPay()], ...overrides })
}

// India (INR) and the United Kingdom (GBP), as GET /api/v1/insights/cost_breakdown returns them.
export function costBreakdown(overrides: Partial<CostBreakdown> = {}): () => Response {
  return () =>
    Response.json({
      headcount: 15,
      usd_total: '535400.02',
      by_country: [
        {
          country: { id: 2, name: 'United Kingdom', currency: 'GBP' },
          usd_rate: '1.25',
          rate_date: '2026-12-01',
          headcount: 3,
          local_total: '400000.00',
          usd_total: '500000.00',
        },
        {
          country: { id: 1, name: 'India', currency: 'INR' },
          usd_rate: '0.0118',
          rate_date: '2026-12-01',
          headcount: 12,
          local_total: '3000000.50',
          usd_total: '35400.01',
        },
      ],
      by_department: [
        { department: { id: 3, name: 'Engineering' }, headcount: 10, usd_total: '400000.01' },
        { department: { id: 4, name: 'Sales' }, headcount: 5, usd_total: '135400.00' },
      ],
      ...overrides,
    })
}
