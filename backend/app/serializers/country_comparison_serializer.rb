# The country comparison as the API returns it: each country's figures in USD, with its rate.
class CountryComparisonSerializer
  include InsightsFormat

  def initialize(comparison)
    @comparison = comparison
  end

  def as_json(*)
    job_title = @comparison[:job_title]
    {
      job_title: job_title && { id: job_title.id, name: job_title.name },
      countries: @comparison[:countries].map do |row|
        {
          country: country(row[:country], row[:currency]),
          headcount: row[:headcount],
          small_group: row[:small_group],
          **rate(row[:currency]),
          usd: figures(row[:usd])
        }
      end
    }
  end
end
