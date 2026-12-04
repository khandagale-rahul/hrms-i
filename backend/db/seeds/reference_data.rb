# Idempotent: upserts on each table's unique key.

# ECB euro reference rates of 1 December 2026
# (https://www.ecb.europa.eu/stats/eurofxref/), converted to USD per 1 unit:
# usd_rate = (USD per EUR) / (currency per EUR). USD is 1 by definition.
rate_date = Date.new(2026, 12, 1)

currencies = {
  "USD" => "1",
  "EUR" => "1.0907",       # 1 EUR = 1.0907 USD
  "GBP" => "1.3055552231", # 1.0907 / 0.83543
  "INR" => "0.0108104304", # 1.0907 / 100.8933
  "SGD" => "0.7743698971", # 1.0907 / 1.4085
  "JPY" => "0.0062550898", # 1.0907 / 174.37
  "CAD" => "0.7014147910", # 1.0907 / 1.555
  "AUD" => "0.6649393404"  # 1.0907 / 1.6403
}

Currency.upsert_all(
  currencies.map { |code, usd_rate| { code:, usd_rate:, rate_date: } },
  unique_by: :code
)

currency_ids = Currency.pluck(:code, :id).to_h

countries = [
  [ "US", "United States", "USD" ],
  [ "GB", "United Kingdom", "GBP" ],
  [ "DE", "Germany", "EUR" ],
  [ "FR", "France", "EUR" ],
  [ "NL", "Netherlands", "EUR" ],
  [ "IN", "India", "INR" ],
  [ "SG", "Singapore", "SGD" ],
  [ "JP", "Japan", "JPY" ],
  [ "CA", "Canada", "CAD" ],
  [ "AU", "Australia", "AUD" ]
]

Country.upsert_all(
  countries.map { |code, name, currency| { code:, name:, currency_id: currency_ids.fetch(currency) } },
  unique_by: :code
)

departments = [
  "Engineering", "Product", "Design", "Sales", "Marketing",
  "Customer Support", "Finance", "People"
]

Department.upsert_all(departments.map { |name| { name: } }, unique_by: :index_departments_on_lower_name)

job_titles = [
  "Software Engineer", "Senior Software Engineer", "Staff Engineer", "Engineering Manager",
  "Product Manager", "Product Designer", "Account Executive", "Sales Manager",
  "Marketing Specialist", "Support Specialist", "Support Lead", "Financial Analyst",
  "Accountant", "HR Business Partner", "Recruiter"
]

JobTitle.upsert_all(job_titles.map { |name| { name: } }, unique_by: :index_job_titles_on_lower_name)
