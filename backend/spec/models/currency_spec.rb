require "rails_helper"

RSpec.describe Currency, type: :model do
  it "is valid from the factory" do
    expect(build(:currency)).to be_valid
  end

  it "normalises the code to upper case" do
    expect(described_class.new(code: " inr ").code).to eq("INR")
  end

  it "requires a code, a USD rate and a rate date", :aggregate_failures do
    currency = described_class.new

    expect(currency).not_to be_valid
    expect(currency.errors).to include(:code, :usd_rate, :rate_date)
  end

  it "requires a three-letter code" do
    expect(build(:currency, code: "EURO")).not_to be_valid
  end

  it "requires a unique code" do
    create(:currency, code: "INR")

    expect(build(:currency, code: "inr")).not_to be_valid
  end

  it "requires a positive USD rate", :aggregate_failures do
    expect(build(:currency, usd_rate: 0)).not_to be_valid
    expect(build(:currency, usd_rate: -1)).not_to be_valid
  end

  it "keeps ten decimal places of the rate" do
    currency = create(:currency, usd_rate: "0.0062550898")

    expect(currency.reload.usd_rate).to eq(BigDecimal("0.0062550898"))
  end

  it "rejects a non-positive rate in the database" do
    currency = create(:currency)

    expect { currency.update_column(:usd_rate, 0) }.to raise_error(ActiveRecord::StatementInvalid, /check/i)
  end

  context "when countries use it" do
    let!(:currency) { create(:country).currency }

    it "is not destroyed", :aggregate_failures do
      expect(currency.destroy).to be(false)
      expect(currency.errors[:base]).to be_present
    end

    it "cannot be deleted in the database" do
      expect { currency.delete }.to raise_error(ActiveRecord::InvalidForeignKey)
    end
  end
end
