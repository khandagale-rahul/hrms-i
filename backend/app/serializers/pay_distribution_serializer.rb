# The pay distribution as the API returns it. Amounts are two-decimal strings, null when
# nobody matches; the rate and its date go with the USD figures.
class PayDistributionSerializer
  def initialize(distribution)
    @distribution = distribution
  end

  def as_json(*)
    country, job_title, currency = @distribution.values_at(:country, :job_title, :currency)
    {
      country: { id: country.id, name: country.name, currency: currency.code },
      job_title: job_title && { id: job_title.id, name: job_title.name },
      headcount: @distribution[:headcount],
      small_group: @distribution[:small_group],
      usd_rate: ActiveSupport::NumberHelper.number_to_rounded(currency.usd_rate, precision: 10, strip_insignificant_zeros: true),
      rate_date: currency.rate_date,
      local: money(@distribution[:local]),
      usd: money(@distribution[:usd])
    }
  end

  private
    def money(figures)
      figures.transform_values { it && ActiveSupport::NumberHelper.number_to_rounded(it, precision: 2) }
    end
end
