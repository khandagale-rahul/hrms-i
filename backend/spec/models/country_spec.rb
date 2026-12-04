require "rails_helper"

RSpec.describe Country, type: :model do
  it "is valid from the factory" do
    expect(build(:country)).to be_valid
  end

  it "normalises the code to upper case and strips the name", :aggregate_failures do
    country = described_class.new(code: " in ", name: " India ")

    expect(country.code).to eq("IN")
    expect(country.name).to eq("India")
  end

  it "requires a code, a name and a currency", :aggregate_failures do
    country = described_class.new

    expect(country).not_to be_valid
    expect(country.errors).to include(:code, :name, :currency)
  end

  it "requires a two-letter code" do
    expect(build(:country, code: "IND")).not_to be_valid
  end

  it "requires a unique code" do
    create(:country, code: "IN")

    expect(build(:country, code: "in")).not_to be_valid
  end

  context "when employees use it" do
    let!(:country) { create(:employee).country }

    it "is not destroyed", :aggregate_failures do
      expect(country.destroy).to be(false)
      expect(country.errors[:base]).to be_present
    end
  end
end
