# Exact (unrounded) pay statistics for active employees, per country, in local currency:
# headcount, min, quartiles, average and max. One query for any number of countries,
# optionally narrowed to one country and one job title.
#
# Quartiles interpolate like PostgreSQL's percentile_cont, but in numeric: percentile_cont
# works in double precision, and money stays decimal. Figures are rounded to the cent only
# after converting to USD, so a USD figure is never rounded twice. Everyone in a country
# shares one rate, so converting the figures equals converting every salary first.
module Insights
  class PayStats
    # Groups smaller than this are flagged, so their figures are read with care.
    SMALL_GROUP = 5
    STATS = %i[min p25 median average p75 max].freeze

    # pay: one row per country with the headcount, the average and the salaries sorted into an array.
    # quartiles: one row per country and fraction. A quartile sits at position
    # h = fraction * (headcount - 1) in the sorted amounts, counting from 0; between two amounts
    # it is interpolated: the amount below h, plus the part of h past it times the gap to the
    # next amount. SQL arrays count from 1, hence the + 1.
    #
    # Example: amounts 10, 20, 30, 40 (positions 0 to 3), so h = fraction * 3.
    #   median: h = 1.5,  halfway from 20 to 30   = 25
    #   P25:    h = 0.75, 3/4 of the way 10 to 20 = 17.5
    #   P75:    h = 2.25, 1/4 of the way 30 to 40 = 32.5
    # With an odd headcount the median lands on one amount: 10..50 gives h = 2, so 30.
    SQL = <<~SQL.freeze
      WITH pay AS (
        SELECT country_id,
               count(*) AS headcount,
               avg(current_salary) AS average,
               array_agg(current_salary ORDER BY current_salary) AS amounts
        FROM employees
        WHERE status = 'active'
          AND (:country_id IS NULL OR country_id = :country_id)
          AND (:job_title_id IS NULL OR job_title_id = :job_title_id)
        GROUP BY country_id
      ),
      quartiles AS (
        SELECT country_id,
               fraction,
               amounts[floor(h)::int + 1] + (h - floor(h)) * (amounts[ceil(h)::int + 1] - amounts[floor(h)::int + 1]) AS amount
        FROM pay,
             unnest(ARRAY[0.25, 0.5, 0.75]) AS fraction,
             LATERAL (SELECT fraction * (headcount - 1) AS h) AS position
      )
      SELECT country_id,
             headcount,
             amounts[1] AS min,
             (SELECT amount FROM quartiles q WHERE q.country_id = pay.country_id AND fraction = 0.25) AS p25,
             (SELECT amount FROM quartiles q WHERE q.country_id = pay.country_id AND fraction = 0.5) AS median,
             average,
             (SELECT amount FROM quartiles q WHERE q.country_id = pay.country_id AND fraction = 0.75) AS p75,
             amounts[headcount] AS max
      FROM pay
    SQL

    # { country_id => { headcount:, exact: { min:, p25:, median:, average:, p75:, max: } } },
    # with only the countries that have someone active in the group.
    def self.by_country(country_id: nil, job_title_id: nil)
      Employee.find_by_sql([ SQL, { country_id:, job_title_id: } ]).to_h do |row|
        [ row["country_id"], { headcount: row["headcount"], exact: STATS.index_with { row[it] } } ]
      end
    end

    # The exact figures rounded to the cent, in local currency and in USD at the given rate.
    def self.figures(exact, rate)
      {
        local: exact.transform_values { it&.round(2) },
        usd: exact.transform_values { it && (it * rate).round(2) }
      }
    end

    def self.small_group?(headcount) = headcount.between?(1, SMALL_GROUP - 1)
  end
end
