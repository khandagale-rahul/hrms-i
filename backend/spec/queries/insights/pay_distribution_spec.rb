require "rails_helper"

RSpec.describe Insights::PayDistribution do
  let(:currency) { create(:currency, usd_rate: "0.5") }
  let(:country) { create(:country, currency:) }

  def distribution(job_title: nil)
    described_class.new(country:, job_title:).call
  end

  def hire(*salaries, **attributes)
    salaries.each { create(:employee, country:, current_salary: it, **attributes) }
  end

  def stats(local)
    local.transform_values { it&.to_s("F") }
  end

  it "gives min, quartiles, average and max for an odd count" do
    hire("30000", "10000", "50000", "20000", "40000")

    expect(stats(distribution[:local])).to eq(
      min: "10000.0", p25: "20000.0", median: "30000.0", average: "30000.0", p75: "40000.0", max: "50000.0"
    )
  end

  it "interpolates between the middle values for an even count" do
    hire("10000", "20000", "30000", "40000")

    expect(stats(distribution[:local])).to eq(
      min: "10000.0", p25: "17500.0", median: "25000.0", average: "25000.0", p75: "32500.0", max: "40000.0"
    )
  end

  it "rounds half a cent up, as a decimal would (a float gives 100.00)" do
    hire("100.00", "100.01")

    expect(distribution[:local].values_at(:median, :average)).to eq([ BigDecimal("100.01"), BigDecimal("100.01") ])
  end

  it "gives one employee's salary for every figure" do
    hire("42000.50")

    expect(distribution[:local].values.uniq).to eq([ BigDecimal("42000.50") ])
  end

  context "with amounts that fall between cents" do
    before { hire("10000.01", "20000.03") }

    it "rounds the local figures to the cent" do
      expect(stats(distribution[:local])).to eq(
        min: "10000.01", p25: "12500.02", median: "15000.02", average: "15000.02", p75: "17500.03", max: "20000.03"
      )
    end

    # P75 is 17500.025 local: rounding that first (17500.03) would give 8750.02 USD, not 8750.01.
    it "converts the exact figures to USD at the country's rate, then rounds" do
      expect(stats(distribution[:usd])).to eq(
        min: "5000.01", p25: "6250.01", median: "7500.01", average: "7500.01", p75: "8750.01", max: "10000.02"
      )
    end
  end

  it "counts active employees in the country only" do
    hire("10000", "20000")
    create(:employee, :left, country:, current_salary: "90000")
    create(:employee, current_salary: "1000")

    expect(distribution).to include(headcount: 2, local: include(min: BigDecimal("10000"), max: BigDecimal("20000")))
  end

  it "narrows to one job title" do
    engineer = create(:job_title)
    hire("10000")
    hire("70000", job_title: engineer)

    expect(distribution(job_title: engineer)).to include(headcount: 1, job_title: engineer, local: include(max: BigDecimal("70000")))
  end

  it "gives no figures when nobody matches", :aggregate_failures do
    expect(distribution).to include(headcount: 0, small_group: false)
    expect(distribution.values_at(:local, :usd).flat_map(&:values)).to all(be_nil)
  end

  it "flags groups under #{described_class::SMALL_GROUP} as small", :aggregate_failures do
    hire(*Array.new(described_class::SMALL_GROUP - 1, "1000"))
    expect(distribution[:small_group]).to be(true)

    hire("1000")
    expect(distribution[:small_group]).to be(false)
  end

  it "returns the country and its currency" do
    expect(distribution).to include(country:, currency:, job_title: nil)
  end
end
