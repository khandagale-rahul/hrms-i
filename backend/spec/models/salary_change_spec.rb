require "rails_helper"

RSpec.describe SalaryChange, type: :model do
  it "is valid from the factory" do
    expect(build(:salary_change)).to be_valid
  end

  it "requires an employee, an amount and an effective date", :aggregate_failures do
    change = described_class.new

    expect(change).not_to be_valid
    expect(change.errors).to include(:employee, :amount, :effective_on)
  end

  it "requires a positive amount", :aggregate_failures do
    expect(build(:salary_change, amount: 0)).not_to be_valid
    expect(build(:salary_change, amount: -1)).not_to be_valid
  end

  it "rejects an amount too large for the column" do
    expect(build(:salary_change, amount: 10**10)).not_to be_valid
  end

  it "keeps the amount out of inspect output" do
    expect(build(:salary_change, amount: "85000").inspect).not_to include("85000")
  end

  it "keeps the amount to the cent" do
    change = create(:salary_change, amount: "123456.78")

    expect(change.reload.amount).to eq(BigDecimal("123456.78"))
  end

  it "allows one change per employee per day" do
    existing = create(:salary_change)

    expect(build(:salary_change, employee: existing.employee, effective_on: existing.effective_on)).not_to be_valid
  end

  it "allows the same day for different employees" do
    existing = create(:salary_change)

    expect(build(:salary_change, effective_on: existing.effective_on)).to be_valid
  end

  describe "database constraints" do
    let(:change) { create(:salary_change) }

    it "rejects a second change on the same day" do
      duplicate = change.attributes.slice("employee_id", "amount", "effective_on")

      expect { described_class.insert_all!([ duplicate ]) }.to raise_error(ActiveRecord::RecordNotUnique)
    end

    it "rejects a non-positive amount" do
      expect { change.update_column(:amount, 0) }.to raise_error(ActiveRecord::StatementInvalid, /salary_changes_amount_positive/)
    end
  end
end
