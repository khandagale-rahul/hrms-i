require "rails_helper"

RSpec.describe Insights::CountryComparison do
  let(:india) { create(:country, name: "India", currency: create(:currency, usd_rate: "0.5")) }
  let(:spain) { create(:country, name: "Spain", currency: create(:currency, usd_rate: "2")) }
  let(:engineer) { create(:job_title) }

  def hire(country, *salaries, **attributes)
    salaries.each { create(:employee, country:, current_salary: it, **attributes) }
  end

  def comparison(job_title: nil)
    described_class.new(job_title:).call
  end

  context "with employees in two countries" do
    before do
      hire(india, "10000", "20000", "30000", "40000")
      hire(spain, "10000", job_title: engineer)
      create(:employee, :left, country: spain, current_salary: "99999")
      create(:employee, :left, country: create(:country))
    end

    def india_usd
      { min: BigDecimal("5000"), p25: BigDecimal("8750"), median: BigDecimal("12500"),
        average: BigDecimal("12500"), p75: BigDecimal("16250"), max: BigDecimal("20000") }
    end

    it "gives each country's stats in USD at its own rate" do
      expect(comparison[:countries].find { it[:country] == india })
        .to include(currency: india.currency, headcount: 4, small_group: true, usd: india_usd)
    end

    it "lists countries with someone active by USD median, highest first, without leavers" do
      expect(comparison[:countries]).to match([
        include(country: spain, headcount: 1, usd: include(median: BigDecimal("20000"))),
        include(country: india, headcount: 4)
      ])
    end

    it "narrows every country to one job title" do
      expect(comparison(job_title: engineer)).to match(job_title: engineer, countries: [ include(country: spain) ])
    end
  end

  it "is empty when nobody is active" do
    expect(comparison).to eq(job_title: nil, countries: [])
  end
end
