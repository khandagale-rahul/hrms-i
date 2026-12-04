# Headcount and annual salary cost of active employees, by country (local currency and USD)
# and by department (USD only: a department spans currencies), with the overall total.
#
# Each salary is converted at its country's rate and summed exactly; totals are rounded to
# the cent once, at the end. So the total by country, by department and overall is the same
# exact sum, though rounded parts may not add up to the rounded total to the cent.
module Insights
  class CostBreakdown
    # One scan for all three groupings. GROUPING(...) tells them apart as a bitmask:
    # 1 = by country (department rolled up), 2 = by department, 3 = everyone.
    BY_COUNTRY = 1
    BY_DEPARTMENT = 2
    TOTAL = 3

    SQL = <<~SQL.freeze
      SELECT employees.country_id,
             employees.department_id,
             GROUPING(employees.country_id, employees.department_id) AS level,
             count(*) AS headcount,
             CASE WHEN GROUPING(employees.country_id) = 0 THEN sum(employees.current_salary) END AS local_total,
             sum(employees.current_salary * currencies.usd_rate) AS usd_total
      FROM employees
      JOIN countries ON countries.id = employees.country_id
      JOIN currencies ON currencies.id = countries.currency_id
      WHERE employees.status = 'active'
      GROUP BY GROUPING SETS ((employees.country_id), (employees.department_id), ())
    SQL

    def call
      rows = Employee.find_by_sql(SQL).group_by { it["level"] }
      total = rows.fetch(TOTAL, []).first

      {
        headcount: total ? total["headcount"] : 0,
        usd_total: total && total["usd_total"]&.round(2),
        by_country: by_country(rows.fetch(BY_COUNTRY, [])),
        by_department: by_department(rows.fetch(BY_DEPARTMENT, []))
      }
    end

    private
      def by_country(rows)
        countries = Country.includes(:currency).where(id: rows.map { it["country_id"] }).index_by(&:id)
        rows.map do |row|
          country = countries.fetch(row["country_id"])
          {
            country:,
            currency: country.currency,
            headcount: row["headcount"],
            local_total: row["local_total"].round(2),
            # From the rate the response shows: one rate per country, so this is the exact sum too.
            usd_total: (row["local_total"] * country.currency.usd_rate).round(2)
          }
        end.sort_by { [ -it[:usd_total], it[:country].name ] }
      end

      def by_department(rows)
        departments = Department.where(id: rows.map { it["department_id"] }).index_by(&:id)
        rows.map do |row|
          { department: departments.fetch(row["department_id"]), headcount: row["headcount"], usd_total: row["usd_total"].round(2) }
        end.sort_by { [ -it[:usd_total], it[:department].name ] }
      end
  end
end
