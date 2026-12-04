# The cost breakdown as the API returns it: totals as two-decimal strings, each country with
# its rate; departments in USD only.
class CostBreakdownSerializer
  include InsightsFormat

  def initialize(breakdown)
    @breakdown = breakdown
  end

  def as_json(*)
    {
      headcount: @breakdown[:headcount],
      usd_total: money(@breakdown[:usd_total]),
      by_country: @breakdown[:by_country].map do |row|
        {
          country: country(row[:country], row[:currency]),
          **rate(row[:currency]),
          headcount: row[:headcount],
          local_total: money(row[:local_total]),
          usd_total: money(row[:usd_total])
        }
      end,
      by_department: @breakdown[:by_department].map do |row|
        { department: { id: row[:department].id, name: row[:department].name }, headcount: row[:headcount], usd_total: money(row[:usd_total]) }
      end
    }
  end
end
