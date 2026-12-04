# Pay statistics for active employees in one country, optionally one job title: headcount,
# min, quartiles, average and max, in local currency and USD (see PayStats).
module Insights
  class PayDistribution
    SMALL_GROUP = PayStats::SMALL_GROUP
    NOBODY = { headcount: 0, exact: PayStats::STATS.index_with { nil } }.freeze

    def initialize(country:, job_title: nil)
      @country = country
      @job_title = job_title
    end

    def call
      stats = PayStats.by_country(country_id: @country.id, job_title_id: @job_title&.id).fetch(@country.id, NOBODY)

      {
        country: @country,
        job_title: @job_title,
        currency: @country.currency,
        headcount: stats[:headcount],
        small_group: PayStats.small_group?(stats[:headcount]),
        **PayStats.figures(stats[:exact], @country.currency.usd_rate)
      }
    end
  end
end
