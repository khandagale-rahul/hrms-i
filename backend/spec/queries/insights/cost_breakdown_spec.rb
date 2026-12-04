require "rails_helper"

RSpec.describe Insights::CostBreakdown do
  let(:india) { create(:country, name: "India", currency: create(:currency, usd_rate: "0.5")) }
  let(:spain) { create(:country, name: "Spain", currency: create(:currency, usd_rate: "2")) }
  let(:engineering) { create(:department, name: "Engineering") }
  let(:sales) { create(:department, name: "Sales") }

  def breakdown
    described_class.new.call
  end

  def hire(country, department, salary, *traits)
    create(:employee, *traits, country:, department:, current_salary: salary)
  end

  context "with active employees in two currencies" do
    before do
      hire(india, engineering, "1000")
      hire(india, sales, "3000")
      hire(spain, engineering, "100")
      hire(spain, sales, "99999", :left)
    end

    it "gives each country's headcount and cost in local currency and USD, highest USD first" do
      expect(breakdown[:by_country]).to eq([
        { country: india, currency: india.currency, headcount: 2, local_total: BigDecimal("4000"), usd_total: BigDecimal("2000") },
        { country: spain, currency: spain.currency, headcount: 1, local_total: BigDecimal("100"), usd_total: BigDecimal("200") }
      ])
    end

    it "gives each department's headcount and cost in USD, converting each salary at its country's rate" do
      expect(breakdown[:by_department]).to eq([
        { department: sales, headcount: 1, usd_total: BigDecimal("1500") },
        { department: engineering, headcount: 2, usd_total: BigDecimal("700") }
      ])
    end

    def totals(rows)
      [ rows.sum { it[:headcount] }, rows.sum { it[:usd_total] } ]
    end

    it "gives the same headcount and USD total by country, by department and overall" do
      result = breakdown

      expect([ totals(result[:by_country]), totals(result[:by_department]), result.values_at(:headcount, :usd_total) ])
        .to all(eq([ 3, BigDecimal("2200") ]))
    end
  end

  # Each salary is 0.005 USD: each department rounds to 0.01, but the total is 0.01, not 0.02.
  it "rounds the total once, from the exact sum" do
    hire(india, engineering, "0.01")
    hire(india, sales, "0.01")

    expect(breakdown).to include(usd_total: BigDecimal("0.01"), by_department: all(include(usd_total: BigDecimal("0.01"))))
  end

  it "gives a zero headcount and no total when nobody is active" do
    expect(breakdown).to eq(headcount: 0, usd_total: nil, by_country: [], by_department: [])
  end
end
