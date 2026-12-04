# Pay statistics for active employees in every country, optionally one job title, so countries
# can be compared in USD. Countries with nobody in the group are left out; the highest USD
# median comes first.
module Insights
  class CountryComparison
    def initialize(job_title: nil)
      @job_title = job_title
    end

    def call
      stats = PayStats.by_country(job_title_id: @job_title&.id)
      rows = Country.includes(:currency).where(id: stats.keys).map do |country|
        row(country, stats.fetch(country.id))
      end

      { job_title: @job_title, countries: rows.sort_by { [ -it[:usd][:median], it[:country].name ] } }
    end

    private
      def row(country, stats)
        {
          country:,
          currency: country.currency,
          headcount: stats[:headcount],
          small_group: PayStats.small_group?(stats[:headcount]),
          **PayStats.figures(stats[:exact], country.currency.usd_rate)
        }
      end
  end
end
