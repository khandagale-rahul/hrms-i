require "rails_helper"

RSpec.describe Insights::PayStats do
  let(:india) { create(:country) }
  let(:spain) { create(:country) }
  let(:engineer) { create(:job_title) }

  def hire(country, *salaries, **attributes)
    salaries.each { create(:employee, country:, current_salary: it, **attributes) }
  end

  context "with employees in two countries" do
    before do
      hire(india, "10000", "20000", "30000", "40000")
      hire(india, "70000", job_title: engineer)
      hire(spain, "80000", job_title: engineer)
    end

    it "gives each country's stats from one query", :aggregate_failures do
      stats = described_class.by_country

      expect(stats.keys).to contain_exactly(india.id, spain.id)
      expect(stats[india.id]).to include(headcount: 5, exact: include(p25: BigDecimal("20000"), median: BigDecimal("30000")))
    end

    it "narrows to one country and one job title" do
      expect(described_class.by_country(country_id: india.id, job_title_id: engineer.id)).to eq(
        india.id => { headcount: 1, exact: described_class::STATS.index_with { BigDecimal("70000") } }
      )
    end
  end

  it "leaves out leavers and countries with nobody active" do
    create(:employee, :left, country: india)

    expect(described_class.by_country).to eq({})
  end

  # 17500.025 rounded first (17500.03) would give 8750.02 USD, not 8750.01.
  it "rounds the USD figures after converting the exact ones" do
    exact = { min: BigDecimal("17500.025"), max: nil }

    expect(described_class.figures(exact, BigDecimal("0.5"))).to eq(
      local: { min: BigDecimal("17500.03"), max: nil }, usd: { min: BigDecimal("8750.01"), max: nil }
    )
  end
end
