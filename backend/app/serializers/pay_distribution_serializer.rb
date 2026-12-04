# The pay distribution as the API returns it. Amounts are two-decimal strings, null when
# nobody matches; the rate and its date go with the USD figures.
class PayDistributionSerializer
  include InsightsFormat

  def initialize(distribution)
    @distribution = distribution
  end

  def as_json(*)
    job_title, currency = @distribution.values_at(:job_title, :currency)
    {
      country: country(@distribution[:country], currency),
      job_title: job_title && { id: job_title.id, name: job_title.name },
      headcount: @distribution[:headcount],
      small_group: @distribution[:small_group],
      **rate(currency),
      local: figures(@distribution[:local]),
      usd: figures(@distribution[:usd])
    }
  end
end
