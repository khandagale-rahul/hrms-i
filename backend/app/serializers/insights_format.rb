# How insight serializers write figures: amounts as two-decimal strings (null when there is
# none), and a currency's USD rate with the date it was taken.
module InsightsFormat
  private
    def money(amount)
      amount && ActiveSupport::NumberHelper.number_to_rounded(amount, precision: 2)
    end

    def figures(figures)
      figures.transform_values { money(it) }
    end

    def country(country, currency)
      { id: country.id, name: country.name, currency: currency.code }
    end

    def rate(currency)
      {
        usd_rate: ActiveSupport::NumberHelper.number_to_rounded(currency.usd_rate, precision: 10, strip_insignificant_zeros: true),
        rate_date: currency.rate_date
      }
    end
end
